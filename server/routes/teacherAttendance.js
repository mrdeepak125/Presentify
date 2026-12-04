const express = require('express');
const TeacherAttendance = require('../models/TeacherAttendance');
const User = require('../models/User');
const auth = require('../middleware/auth');

const router = express.Router();

const VALID_STATUSES = ['present', 'absent', 'late', 'half-day', 'leave'];

const normalizeUtcDate = (input) => {
  if (!input) {
    const now = new Date();
    return new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0));
  }
  if (typeof input === 'string' && /^\d{4}-\d{2}-\d{2}/.test(input)) {
    const [y, m, d] = input.slice(0, 10).split('-').map(Number);
    return new Date(Date.UTC(y, m - 1, d, 0, 0, 0, 0));
  }
  const d = new Date(input);
  if (Number.isNaN(d.getTime())) return null;
  d.setUTCHours(0, 0, 0, 0);
  return d;
};

const formatTimeNow = () => {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
};

// Admin: Get all active teachers with their real attendance status (null if unmarked!)
router.get('/', auth, auth.requireRole('admin'), async (req, res) => {
  try {
    const targetDate = normalizeUtcDate(req.query.date);
    if (!targetDate) {
      return res.status(400).json({ message: 'Invalid date format' });
    }

    const [teachers, records] = await Promise.all([
      User.find({ role: 'teacher', isActive: true })
        .select('name email department profile.photo profile.uniqueId profile.subjects')
        .sort({ name: 1 })
        .lean(),
      TeacherAttendance.find({ date: targetDate })
        .populate('markedBy', 'name role')
        .lean()
    ]);

    const recordMap = new Map(records.map((r) => [r.teacher.toString(), r]));

    const roster = teachers.map((t) => {
      const rec = recordMap.get(t._id.toString()) || null;
      return {
        teacher: t,
        record: rec,
        status: rec ? rec.status : null,
        checkInTime: rec?.checkInTime || '',
        checkOutTime: rec?.checkOutTime || '',
        remarks: rec?.remarks || ''
      };
    });

    const summary = {
      total: roster.length,
      marked: records.length,
      unmarked: roster.length - records.length,
      present: records.filter((r) => r.status === 'present').length,
      absent: records.filter((r) => r.status === 'absent').length,
      late: records.filter((r) => r.status === 'late').length,
      halfDay: records.filter((r) => r.status === 'half-day').length,
      leave: records.filter((r) => r.status === 'leave').length
    };

    res.json({
      date: targetDate.toISOString().split('T')[0],
      roster,
      summary
    });
  } catch (error) {
    console.error('Error loading teacher attendance register:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Admin: Mark or override bulk teacher attendance for a date (skips unmarked rows cleanly)
router.post('/mark', auth, auth.requireRole('admin'), async (req, res) => {
  try {
    const { date, attendance } = req.body || {};
    const targetDate = normalizeUtcDate(date);
    if (!targetDate || !Array.isArray(attendance) || attendance.length === 0) {
      return res.status(400).json({ message: 'Date and attendance entries are required' });
    }

    const ops = [];
    for (const item of attendance) {
      if (!item?.teacherId || !VALID_STATUSES.includes(item.status)) continue;
      ops.push({
        updateOne: {
          filter: { teacher: item.teacherId, date: targetDate },
          update: {
            $set: {
              teacher: item.teacherId,
              date: targetDate,
              status: item.status,
              checkInTime: String(item.checkInTime || '').trim(),
              checkOutTime: String(item.checkOutTime || '').trim(),
              remarks: String(item.remarks || '').trim(),
              source: 'admin',
              markedBy: req.userId
            }
          },
          upsert: true
        }
      });
    }

    if (ops.length === 0) {
      return res.status(400).json({ message: 'Select status for at least one teacher before saving' });
    }

    const result = await TeacherAttendance.bulkWrite(ops);
    res.json({
      message: `Saved attendance for ${ops.length} faculty member(s)`,
      upsertedCount: result.upsertedCount || 0,
      modifiedCount: result.modifiedCount || 0
    });
  } catch (error) {
    console.error('Error marking teacher attendance:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Admin: Instant 1-click override for a single teacher (e.g. if teacher checked in & left early)
router.patch('/override', auth, auth.requireRole('admin'), async (req, res) => {
  try {
    const { teacherId, date, status, remarks = '' } = req.body || {};
    const targetDate = normalizeUtcDate(date);
    if (!teacherId || !targetDate || !VALID_STATUSES.includes(status)) {
      return res.status(400).json({ message: 'Teacher ID, date, and valid status are required' });
    }

    const doc = await TeacherAttendance.findOneAndUpdate(
      { teacher: teacherId, date: targetDate },
      {
        $set: {
          teacher: teacherId,
          date: targetDate,
          status,
          remarks: String(remarks || '').trim() || `Marked ${status} by Admin`,
          source: 'admin',
          markedBy: req.userId
        }
      },
      { upsert: true, new: true }
    ).lean();

    res.json({ message: `Updated status to ${status}`, record: doc });
  } catch (error) {
    console.error('Error overriding teacher attendance:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Admin: Historical teacher attendance logs + monthly summary
router.get('/logs', auth, auth.requireRole('admin'), async (req, res) => {
  try {
    const { month, teacherId, status } = req.query;
    const query = {};
    if (teacherId) query.teacher = teacherId;
    if (status) query.status = status;

    if (month && month !== 'all') {
      const [yStr, mStr] = month.split('-');
      const year = parseInt(yStr, 10);
      const monthNum = parseInt(mStr, 10) - 1;
      if (Number.isFinite(year) && Number.isFinite(monthNum)) {
        const startDate = new Date(Date.UTC(year, monthNum, 1));
        const endDate = new Date(Date.UTC(year, monthNum + 1, 0, 23, 59, 59, 999));
        query.date = { $gte: startDate, $lte: endDate };
      }
    }

    const logs = await TeacherAttendance.find(query)
      .populate('teacher', 'name email department profile.uniqueId profile.photo')
      .populate('markedBy', 'name')
      .sort({ date: -1 })
      .limit(500)
      .lean();

    const perTeacherMap = {};
    logs.forEach((rec) => {
      const tId = rec.teacher?._id?.toString();
      if (!tId) return;
      if (!perTeacherMap[tId]) {
        perTeacherMap[tId] = {
          teacher: rec.teacher,
          present: 0,
          absent: 0,
          late: 0,
          halfDay: 0,
          leave: 0,
          total: 0
        };
      }
      perTeacherMap[tId].total += 1;
      if (rec.status === 'half-day') perTeacherMap[tId].halfDay += 1;
      else if (perTeacherMap[tId][rec.status] !== undefined) perTeacherMap[tId][rec.status] += 1;
    });

    const teacherSummaries = Object.values(perTeacherMap).map((item) => {
      const effective = item.present + item.late + item.leave + item.halfDay * 0.5;
      return {
        ...item,
        attendanceRate: item.total > 0 ? Number(((effective / item.total) * 100).toFixed(1)) : 100
      };
    });

    res.json({ logs, teacherSummaries });
  } catch (error) {
    console.error('Error fetching teacher attendance logs:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Teacher: Get own attendance records & today's check-in state
router.get('/my', auth, auth.requireRole('teacher', 'admin'), async (req, res) => {
  try {
    const { month } = req.query;
    const query = { teacher: req.userId };

    if (month && month !== 'all') {
      const [yStr, mStr] = month.split('-');
      const year = parseInt(yStr, 10);
      const monthNum = parseInt(mStr, 10) - 1;
      if (Number.isFinite(year) && Number.isFinite(monthNum)) {
        const startDate = new Date(Date.UTC(year, monthNum, 1));
        const endDate = new Date(Date.UTC(year, monthNum + 1, 0, 23, 59, 59, 999));
        query.date = { $gte: startDate, $lte: endDate };
      }
    }

    const todayDate = normalizeUtcDate(null);
    const [records, todayRecord] = await Promise.all([
      TeacherAttendance.find(query).populate('markedBy', 'name role').sort({ date: -1 }).lean(),
      TeacherAttendance.findOne({ teacher: req.userId, date: todayDate }).populate('markedBy', 'name role').lean()
    ]);

    const present = records.filter((r) => r.status === 'present').length;
    const late = records.filter((r) => r.status === 'late').length;
    const halfDay = records.filter((r) => r.status === 'half-day').length;
    const leave = records.filter((r) => r.status === 'leave').length;
    const absent = records.filter((r) => r.status === 'absent').length;
    const total = records.length;
    const effective = present + late + leave + halfDay * 0.5;
    const percentage = total > 0 ? Number(((effective / total) * 100).toFixed(1)) : 100;

    res.json({
      records,
      todayRecord,
      stats: { present, late, halfDay, leave, absent, total, percentage }
    });
  } catch (error) {
    console.error('Error fetching own teacher attendance:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Teacher: Daily self check-in / check-out (cannot overwrite an explicit Admin absent override!)
router.post('/check-in', auth, auth.requireRole('teacher'), async (req, res) => {
  try {
    const { action = 'checkin', remarks = '' } = req.body || {};
    const todayDate = normalizeUtcDate(null);
    const timeNow = formatTimeNow();

    const existing = await TeacherAttendance.findOne({ teacher: req.userId, date: todayDate });

    if (action === 'checkout') {
      if (!existing) {
        return res.status(400).json({ message: 'Please check in first before checking out' });
      }
      existing.checkOutTime = timeNow;
      if (remarks.trim()) existing.remarks = remarks.trim();
      await existing.save();
      return res.json({ message: `Checked out at ${timeNow}`, record: existing });
    }

    if (existing) {
      if (existing.source === 'admin' && existing.status === 'absent') {
        return res.status(403).json({
          message: 'Admin marked you Absent for today. Contact Admin if this was in error.'
        });
      }
      if (!existing.checkInTime) existing.checkInTime = timeNow;
      if (remarks.trim()) existing.remarks = remarks.trim();
      await existing.save();
      return res.json({ message: 'Today attendance already recorded', record: existing });
    }

    const record = await TeacherAttendance.create({
      teacher: req.userId,
      date: todayDate,
      status: 'present',
      checkInTime: timeNow,
      remarks: remarks.trim() || 'Campus check-in via Faculty Portal',
      source: 'self_checkin',
      markedBy: req.userId
    });

    res.status(201).json({ message: `Checked in Present at ${timeNow}`, record });
  } catch (error) {
    console.error('Error during faculty check-in:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
