const express = require('express');
const Leave = require('../models/Leave');
const Attendance = require('../models/Attendance');
const TeacherAttendance = require('../models/TeacherAttendance');
const Timetable = require('../models/Timetable');
const auth = require('../middleware/auth');
const { buildClassRegex } = require('../utils/feeSync');

const router = express.Router();

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const parseUtcDate = (str) => {
  const d = new Date(str);
  if (Number.isNaN(d.getTime())) return null;
  // Normalize yyyy-mm-dd cleanly in UTC without local timezone shift
  if (typeof str === 'string' && /^\d{4}-\d{2}-\d{2}/.test(str)) {
    const [y, m, day] = str.slice(0, 10).split('-').map(Number);
    return new Date(Date.UTC(y, m - 1, day, 0, 0, 0, 0));
  }
  d.setUTCHours(0, 0, 0, 0);
  return d;
};

// Student or Teacher submits leave request
router.post('/', auth, auth.requireRole('student', 'teacher'), async (req, res) => {
  try {
    const { leaveType, startDate, endDate, reason } = req.body;
    if (!startDate || !endDate || !reason || !reason.trim()) {
      return res.status(400).json({ message: 'Start date, end date, and reason are required' });
    }

    const start = parseUtcDate(startDate);
    const end = parseUtcDate(endDate);
    if (!start || !end) {
      return res.status(400).json({ message: 'Invalid date format' });
    }
    if (end < start) {
      return res.status(400).json({ message: 'End date cannot be before start date' });
    }

    const diffMs = end.getTime() - start.getTime();
    const totalDays = Math.floor(diffMs / (1000 * 60 * 60 * 24)) + 1;

    const leave = new Leave({
      student: req.userId,
      applicantRole: req.userRole === 'teacher' ? 'teacher' : 'student',
      class: req.user.class || req.user.department || '',
      leaveType: leaveType || 'Personal',
      startDate: start,
      endDate: end,
      totalDays,
      reason: reason.trim()
    });

    await leave.save();
    const populated = await Leave.findById(leave._id)
      .populate('student', 'name email class department role profile.uniqueId')
      .lean();
    res.status(201).json(populated);
  } catch (error) {
    console.error('Error submitting leave:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Student or Teacher fetches own leave requests
router.get('/my', auth, auth.requireRole('student', 'teacher'), async (req, res) => {
  try {
    const leaves = await Leave.find({ student: req.userId })
      .populate('reviewedBy', 'name role')
      .sort({ createdAt: -1 })
      .lean();
    res.json(leaves);
  } catch (error) {
    console.error('Error fetching own leaves:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Admin / Teacher fetches leave requests (teachers see student leaves; admin sees all)
router.get('/', auth, auth.requireRole('admin', 'teacher'), async (req, res) => {
  try {
    const { status, class: className, leaveType, applicantRole } = req.query;
    const query = {};
    if (status) query.status = status;
    if (className) query.class = className;
    if (leaveType) query.leaveType = leaveType;
    if (req.userRole === 'teacher') {
      // Teachers review student leaves (and can also see their own via /my)
      query.applicantRole = { $ne: 'teacher' };
    } else if (applicantRole) {
      query.applicantRole = applicantRole;
    }

    const leaves = await Leave.find(query)
      .populate('student', 'name email class department role profile.uniqueId profile.photo')
      .populate('reviewedBy', 'name role')
      .sort({ createdAt: -1 })
      .lean();

    res.json(leaves);
  } catch (error) {
    console.error('Error fetching leaves:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Admin / Teacher approves or rejects leave & bulk-syncs approved leave with Attendance (~50ms)
router.patch('/:id/review', auth, auth.requireRole('admin', 'teacher'), async (req, res) => {
  try {
    const { status, reviewRemarks } = req.body;
    if (!['approved', 'rejected'].includes(status)) {
      return res.status(400).json({ message: 'Status must be approved or rejected' });
    }

    const leave = await Leave.findById(req.params.id).populate('student', 'name class role department');
    if (!leave) {
      return res.status(404).json({ message: 'Leave request not found' });
    }

    const isTeacherLeave = leave.applicantRole === 'teacher' || leave.student?.role === 'teacher';
    if (isTeacherLeave && req.userRole !== 'admin') {
      return res.status(403).json({ message: 'Only Admin can review faculty leave requests' });
    }

    leave.status = status;
    leave.reviewedBy = req.userId;
    leave.reviewRemarks = reviewRemarks || '';
    leave.reviewedAt = new Date();

    let syncedCount = 0;

    if (status === 'approved' && leave.student) {
      const cursor = new Date(leave.startDate);
      const end = new Date(leave.endDate);
      cursor.setUTCHours(0, 0, 0, 0);
      end.setUTCHours(0, 0, 0, 0);

      if (isTeacherLeave) {
        const ops = [];
        while (cursor <= end) {
          const dayName = DAY_NAMES[cursor.getUTCDay()];
          if (dayName !== 'Sunday') {
            const dt = new Date(cursor);
            ops.push({
              updateOne: {
                filter: { teacher: leave.student._id, date: dt },
                update: {
                  $set: {
                    teacher: leave.student._id,
                    date: dt,
                    status: 'leave',
                    remarks: `Approved Leave: ${leave.leaveType}`,
                    source: 'admin',
                    markedBy: req.userId
                  }
                },
                upsert: true
              }
            });
          }
          cursor.setUTCDate(cursor.getUTCDate() + 1);
        }
        if (ops.length > 0) {
          await TeacherAttendance.bulkWrite(ops);
          syncedCount = ops.length;
        }
      } else {
        const studentClass = leave.class || leave.student?.class || '';
        const timetable = studentClass
          ? await Timetable.findOne({ class: buildClassRegex(studentClass) }).sort({ createdAt: -1 }).lean()
          : null;

        const ops = [];
        const seenKeys = new Set();

        while (cursor <= end) {
          const dayName = DAY_NAMES[cursor.getUTCDay()];
          if (dayName !== 'Sunday') {
            const daySchedule = timetable?.days?.find((d) => d.day === dayName);
            const subjectsToMark =
              daySchedule && daySchedule.periods.length > 0
                ? daySchedule.periods.map((p) => ({
                    subject: p.subject,
                    periodNumber: p.periodNumber || null,
                    startTime: p.startTime || '',
                    endTime: p.endTime || ''
                  }))
                : [{ subject: 'General', periodNumber: null, startTime: '', endTime: '' }];

            const dayDate = new Date(cursor);

            for (const slot of subjectsToMark) {
              const dedupKey = `${dayDate.toISOString()}::${slot.subject}::${slot.periodNumber}`;
              if (seenKeys.has(dedupKey)) continue;
              seenKeys.add(dedupKey);

              ops.push({
                updateOne: {
                  filter: {
                    student: leave.student._id,
                    date: dayDate,
                    subject: slot.subject,
                    periodNumber: slot.periodNumber
                  },
                  update: {
                    $set: {
                      student: leave.student._id,
                      date: dayDate,
                      subject: slot.subject,
                      class: studentClass,
                      periodNumber: slot.periodNumber,
                      startTime: slot.startTime,
                      endTime: slot.endTime,
                      status: 'leave',
                      source: 'leave_sync',
                      markedBy: req.userId
                    }
                  },
                  upsert: true
                }
              });
            }
          }
          cursor.setUTCDate(cursor.getUTCDate() + 1);
        }

        if (ops.length > 0) {
          await Attendance.bulkWrite(ops);
          syncedCount = ops.length;
        }
      }

      leave.attendanceSynced = true;
      leave.syncedCount = syncedCount;
    }

    await leave.save();

    const updated = await Leave.findById(leave._id)
      .populate('student', 'name email class department role profile.uniqueId profile.photo')
      .populate('reviewedBy', 'name role')
      .lean();

    res.json({
      message: status === 'approved'
        ? `Leave approved and synced ${syncedCount} attendance record(s)`
        : 'Leave request rejected',
      leave: updated
    });
  } catch (error) {
    console.error('Error reviewing leave:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
