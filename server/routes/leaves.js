const express = require('express');
const Leave = require('../models/Leave');
const Attendance = require('../models/Attendance');
const Timetable = require('../models/Timetable');
const auth = require('../middleware/auth');

const router = express.Router();

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

// Student submits leave request
router.post('/', auth, auth.requireRole('student'), async (req, res) => {
  try {
    const { leaveType, startDate, endDate, reason } = req.body;
    if (!startDate || !endDate || !reason || !reason.trim()) {
      return res.status(400).json({ message: 'Start date, end date, and reason are required' });
    }

    const start = new Date(startDate);
    const end = new Date(endDate);
    start.setHours(0, 0, 0, 0);
    end.setHours(0, 0, 0, 0);

    if (end < start) {
      return res.status(400).json({ message: 'End date cannot be before start date' });
    }

    const diffMs = end.getTime() - start.getTime();
    const totalDays = Math.floor(diffMs / (1000 * 60 * 60 * 24)) + 1;

    const leave = new Leave({
      student: req.userId,
      class: req.user.class || '',
      leaveType: leaveType || 'Personal',
      startDate: start,
      endDate: end,
      totalDays,
      reason: reason.trim()
    });

    await leave.save();
    const populated = await Leave.findById(leave._id).populate('student', 'name email class profile.uniqueId');
    res.status(201).json(populated);
  } catch (error) {
    console.error('Error submitting leave:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Student fetches own leave requests
router.get('/my', auth, auth.requireRole('student'), async (req, res) => {
  try {
    const leaves = await Leave.find({ student: req.userId })
      .populate('reviewedBy', 'name role')
      .sort({ createdAt: -1 });
    res.json(leaves);
  } catch (error) {
    console.error('Error fetching student leaves:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Admin / Teacher fetches leave requests
router.get('/', auth, auth.requireRole('admin', 'teacher'), async (req, res) => {
  try {
    const { status, class: className, leaveType } = req.query;
    const query = {};
    if (status) query.status = status;
    if (className) query.class = className;
    if (leaveType) query.leaveType = leaveType;

    const leaves = await Leave.find(query)
      .populate('student', 'name email class profile.uniqueId profile.photo')
      .populate('reviewedBy', 'name role')
      .sort({ createdAt: -1 });

    res.json(leaves);
  } catch (error) {
    console.error('Error fetching leaves:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Admin / Teacher approves or rejects leave & integrates approved leave with Attendance
router.patch('/:id/review', auth, auth.requireRole('admin', 'teacher'), async (req, res) => {
  try {
    const { status, reviewRemarks } = req.body;
    if (!['approved', 'rejected'].includes(status)) {
      return res.status(400).json({ message: 'Status must be approved or rejected' });
    }

    const leave = await Leave.findById(req.params.id).populate('student', 'name class');
    if (!leave) {
      return res.status(404).json({ message: 'Leave request not found' });
    }

    leave.status = status;
    leave.reviewedBy = req.userId;
    leave.reviewRemarks = reviewRemarks || '';
    leave.reviewedAt = new Date();

    let syncedCount = 0;

    if (status === 'approved') {
      const studentClass = leave.class || leave.student?.class || '';
      const timetable = studentClass
        ? await Timetable.findOne({ class: studentClass }).sort({ createdAt: -1 })
        : null;

      const cursor = new Date(leave.startDate);
      const end = new Date(leave.endDate);
      cursor.setUTCHours(0, 0, 0, 0);
      end.setUTCHours(0, 0, 0, 0);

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

          const dayStart = new Date(cursor);
          const dayEnd = new Date(cursor);
          dayEnd.setUTCHours(23, 59, 59, 999);

          for (const slot of subjectsToMark) {
            const existing = await Attendance.findOne({
              student: leave.student._id,
              subject: slot.subject,
              date: { $gte: dayStart, $lte: dayEnd }
            });

            if (existing) {
              if (existing.status === 'absent') {
                existing.status = 'leave';
                existing.source = 'leave_sync';
                await existing.save();
                syncedCount += 1;
              }
            } else {
              await Attendance.create({
                student: leave.student._id,
                date: new Date(dayStart),
                subject: slot.subject,
                class: studentClass,
                periodNumber: slot.periodNumber,
                startTime: slot.startTime,
                endTime: slot.endTime,
                status: 'leave',
                source: 'leave_sync',
                markedBy: req.userId
              });
              syncedCount += 1;
            }
          }
        }
        cursor.setUTCDate(cursor.getUTCDate() + 1);
      }

      leave.attendanceSynced = true;
      leave.syncedCount = syncedCount;
    }

    await leave.save();

    const updated = await Leave.findById(leave._id)
      .populate('student', 'name email class profile.uniqueId profile.photo')
      .populate('reviewedBy', 'name role');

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
