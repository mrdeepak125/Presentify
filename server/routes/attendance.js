const express = require('express');
const Attendance = require('../models/Attendance');
const auth = require('../middleware/auth');
const { escapeRegex } = require('../utils/feeSync');
const dotenv = require('dotenv');
dotenv.config();

const router = express.Router();

const VALID_STATUSES = ['present', 'absent', 'leave'];

// Get existing attendance for a specific slot/date/subject/period (used by ClassAttendance to prefill & edit)
router.get('/slot', auth, auth.requireRole('admin', 'teacher'), async (req, res) => {
  try {
    const { date, subject, periodNumber } = req.query;
    if (!date || !subject) {
      return res.status(400).json({ message: 'Date and subject are required' });
    }

    const dStart = new Date(date);
    if (Number.isNaN(dStart.getTime())) {
      return res.status(400).json({ message: 'Invalid date' });
    }
    dStart.setUTCHours(0, 0, 0, 0);
    const dEnd = new Date(dStart);
    dEnd.setUTCHours(23, 59, 59, 999);

    const filter = {
      date: { $gte: dStart, $lte: dEnd },
      subject: new RegExp(`^${escapeRegex(subject.trim())}$`, 'i')
    };
    if (periodNumber !== undefined && periodNumber !== '' && periodNumber !== 'null') {
      filter.periodNumber = Number(periodNumber);
    }

    const records = await Attendance.find(filter)
      .select('student status source periodNumber')
      .lean();

    res.json({
      exists: records.length > 0,
      records
    });
  } catch (error) {
    console.error('Error fetching slot attendance:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Mark or update attendance per date + subject + periodNumber (keeps each day & period independent)
router.post('/mark', auth, auth.requireRole('admin', 'teacher'), async (req, res) => {
  try {
    const {
      date,
      subject,
      class: className = '',
      periodNumber = null,
      startTime = '',
      endTime = '',
      attendance: attendanceData
    } = req.body;
    const teacherId = req.userId;

    if (!date || !subject || !Array.isArray(attendanceData)) {
      return res.status(400).json({ message: 'Date, subject, and attendance data are required' });
    }

    if (!attendanceData.length) {
      return res.status(400).json({ message: 'Attendance data cannot be empty' });
    }

    if (!subject.trim()) {
      return res.status(400).json({ message: 'Subject cannot be empty' });
    }

    const attendanceDate = new Date(date);
    if (Number.isNaN(attendanceDate.getTime())) {
      return res.status(400).json({ message: 'Invalid attendance date' });
    }
    attendanceDate.setUTCHours(0, 0, 0, 0);

    const cleanSubject = subject.trim();
    const cleanClass = String(className || '').trim();
    const pNum = periodNumber !== null && periodNumber !== undefined && periodNumber !== ''
      ? Number(periodNumber)
      : null;

    const ops = [];
    for (const item of attendanceData) {
      if (!item?.studentId || !VALID_STATUSES.includes(item.status)) continue;
      ops.push({
        updateOne: {
          filter: {
            student: item.studentId,
            date: attendanceDate,
            subject: cleanSubject,
            periodNumber: pNum
          },
          update: {
            $set: {
              student: item.studentId,
              date: attendanceDate,
              subject: cleanSubject,
              class: cleanClass,
              periodNumber: pNum,
              startTime: startTime || '',
              endTime: endTime || '',
              status: item.status,
              source: 'manual',
              markedBy: teacherId
            }
          },
          upsert: true
        }
      });
    }

    if (ops.length === 0) {
      return res.status(400).json({ message: 'No valid student attendance records provided' });
    }

    const result = await Attendance.bulkWrite(ops);
    const created = result.upsertedCount || 0;
    const updated = result.modifiedCount || 0;

    res.json({
      message:
        updated > 0 && created === 0
          ? `Attendance updated for ${ops.length} student(s) on ${date}`
          : `Attendance marked for ${ops.length} student(s) on ${date}`,
      count: ops.length,
      created,
      updated
    });
  } catch (error) {
    console.error('Attendance error:', error);

    if (error.name === 'ValidationError') {
      const errors = Object.values(error.errors).map((err) => err.message);
      return res.status(400).json({ message: 'Validation error', errors });
    }

    res.status(500).json({ message: 'Server error' });
  }
});

// Get attendance records (for admin & teachers)
router.get('/admin', auth, auth.requireRole('admin', 'teacher'), async (req, res) => {
  try {
    const { date, class: className, subject, status } = req.query;

    const query = {};
    if (date) {
      const dStart = new Date(date);
      if (!Number.isNaN(dStart.getTime())) {
        dStart.setUTCHours(0, 0, 0, 0);
        const dEnd = new Date(date);
        dEnd.setUTCHours(23, 59, 59, 999);
        query.date = { $gte: dStart, $lte: dEnd };
      }
    }
    if (subject) query.subject = new RegExp(escapeRegex(subject.trim()), 'i');
    if (status) query.status = status;

    const attendanceRecords = await Attendance.find(query)
      .populate('student', 'name profile.uniqueId profile.photo class')
      .populate('markedBy', 'name')
      .sort({ date: -1, createdAt: -1 })
      .limit(500)
      .lean();

    let filteredRecords = attendanceRecords;
    if (className) {
      const targetLower = className.trim().toLowerCase();
      filteredRecords = attendanceRecords.filter((record) => {
        const c = (record.student?.class || record.class || '').trim().toLowerCase();
        return c === targetLower;
      });
    }

    res.json(filteredRecords);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Admin / Teacher: Update single attendance record status
router.patch('/:id', auth, auth.requireRole('admin', 'teacher'), async (req, res) => {
  try {
    const { status } = req.body || {};
    if (!VALID_STATUSES.includes(status)) {
      return res.status(400).json({ message: 'Invalid status' });
    }
    const updated = await Attendance.findByIdAndUpdate(
      req.params.id,
      { status, source: 'manual', markedBy: req.userId },
      { new: true }
    )
      .populate('student', 'name profile.uniqueId profile.photo class')
      .populate('markedBy', 'name');

    if (!updated) {
      return res.status(404).json({ message: 'Attendance record not found' });
    }
    res.json(updated);
  } catch (error) {
    console.error('Error updating attendance record:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Admin: Delete single attendance record
router.delete('/:id', auth, auth.requireRole('admin'), async (req, res) => {
  try {
    const deleted = await Attendance.findByIdAndDelete(req.params.id);
    if (!deleted) {
      return res.status(404).json({ message: 'Attendance record not found' });
    }
    res.json({ message: 'Attendance record deleted' });
  } catch (error) {
    console.error('Error deleting attendance record:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
