const express = require('express');
const Attendance = require('../models/Attendance');
const auth = require('../middleware/auth');
const dotenv = require('dotenv');
dotenv.config();

const router = express.Router();

// Mark attendance
router.post('/mark', auth, async (req, res) => {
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

    if (!date || !subject || !attendanceData) {
      return res.status(400).json({ message: 'Date, subject, and attendance data are required' });
    }

    if (!attendanceData.length) {
      return res.status(400).json({ message: 'Attendance data cannot be empty' });
    }

    if (!subject.trim()) {
      return res.status(400).json({ message: 'Subject cannot be empty' });
    }

    const attendanceDate = new Date(date);
    attendanceDate.setUTCHours(0, 0, 0, 0);

    const studentIds = attendanceData.map((a) => a.studentId);
    const existingRecords = await Attendance.find({
      student: { $in: studentIds },
      date: attendanceDate,
      subject: subject.trim()
    });

    if (existingRecords.length > 0) {
      return res.status(400).json({
        message: 'Attendance already marked for these students on this date and subject'
      });
    }

    const attendanceRecords = attendanceData.map((item) => ({
      student: item.studentId,
      date: attendanceDate,
      subject: subject.trim(),
      class: className.trim(),
      periodNumber: periodNumber ? Number(periodNumber) : null,
      startTime,
      endTime,
      status: item.status,
      source: 'manual',
      markedBy: teacherId
    }));

    await Attendance.insertMany(attendanceRecords);

    res.json({ message: 'Attendance marked successfully', count: attendanceRecords.length });
  } catch (error) {
    console.error('Attendance error:', error);

    if (error.name === 'ValidationError') {
      const errors = Object.values(error.errors).map((err) => err.message);
      return res.status(400).json({ message: 'Validation error', errors });
    }

    if (error.code === 11000) {
      return res.status(400).json({ message: 'Duplicate attendance record detected' });
    }

    res.status(500).json({ message: 'Server error' });
  }
});

// Get attendance records (for admin & teachers)
router.get('/admin', auth, async (req, res) => {
  try {
    const { date, class: className, subject, status } = req.query;

    const query = {};
    if (date) {
      const dStart = new Date(date);
      dStart.setUTCHours(0, 0, 0, 0);
      const dEnd = new Date(date);
      dEnd.setUTCHours(23, 59, 59, 999);
      query.date = { $gte: dStart, $lte: dEnd };
    }
    if (subject) query.subject = subject;
    if (status) query.status = status;

    const attendanceRecords = await Attendance.find(query)
      .populate('student', 'name profile.uniqueId profile.photo class')
      .populate('markedBy', 'name')
      .sort({ date: -1 });

    let filteredRecords = attendanceRecords;
    if (className) {
      filteredRecords = attendanceRecords.filter(
        (record) => record.student && record.student.class === className
      );
    }

    res.json(filteredRecords);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
