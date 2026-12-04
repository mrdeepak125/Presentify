const express = require('express');
const Attendance = require('../models/Attendance');
const Timetable = require('../models/Timetable');
const Homework = require('../models/Homework');
const User = require('../models/User');
const auth = require('../middleware/auth');
const dotenv = require('dotenv');
dotenv.config();

const router = express.Router();

// Get student's attendance
router.get('/attendance', auth, async (req, res) => {
  try {
    const { month } = req.query;
    const studentId = req.userId;

    const query = { student: studentId };
    if (month && month !== 'all') {
      const year = parseInt(month.split('-')[0], 10);
      const monthNum = parseInt(month.split('-')[1], 10) - 1;
      const startDate = new Date(Date.UTC(year, monthNum, 1));
      const endDate = new Date(Date.UTC(year, monthNum + 1, 0, 23, 59, 59, 999));
      query.date = { $gte: startDate, $lte: endDate };
    }

    const attendanceRecords = await Attendance.find(query).sort({ date: -1 });

    const present = attendanceRecords.filter((r) => r.status === 'present').length;
    const absent = attendanceRecords.filter((r) => r.status === 'absent').length;
    const leave = attendanceRecords.filter((r) => r.status === 'leave').length;
    const total = attendanceRecords.length;
    const percentage = total > 0 ? Number((((present + leave) / total) * 100).toFixed(1)) : 100;

    // Subject summary
    const subjectMap = {};
    attendanceRecords.forEach((rec) => {
      if (!subjectMap[rec.subject]) {
        subjectMap[rec.subject] = { subject: rec.subject, present: 0, absent: 0, leave: 0, total: 0 };
      }
      subjectMap[rec.subject].total += 1;
      subjectMap[rec.subject][rec.status] += 1;
    });

    const subjectBreakdown = Object.values(subjectMap).map((s) => ({
      ...s,
      percentage: s.total > 0 ? Number((((s.present + s.leave) / s.total) * 100).toFixed(1)) : 100
    }));

    res.json({
      records: attendanceRecords,
      stats: { present, absent, leave, total, percentage },
      subjectBreakdown
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Get student's timetable
router.get('/timetable', auth, async (req, res) => {
  try {
    const student = await User.findById(req.userId);
    if (!student) {
      return res.status(404).json({ message: 'Student not found' });
    }

    const now = new Date();
    let timetable = await Timetable.findOne({
      class: student.class,
      effectiveFrom: { $lte: now },
      effectiveTo: { $gte: now }
    })
      .populate('days.periods.teacher', 'name')
      .sort({ createdAt: -1 });

    if (!timetable) {
      timetable = await Timetable.findOne({ class: student.class })
        .populate('days.periods.teacher', 'name')
        .sort({ createdAt: -1 });
    }

    if (!timetable) {
      return res.status(404).json({ message: 'No timetable found for your class' });
    }

    res.json(timetable);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Get student's homeworks (with submission state)
router.get('/homework', auth, async (req, res) => {
  try {
    const student = await User.findById(req.userId);
    if (!student) {
      return res.status(404).json({ message: 'Student not found' });
    }

    const queryClass = req.query.class || student.class;
    const homeworks = await Homework.find({ class: queryClass })
      .populate('assignedBy', 'name')
      .sort({ dueDate: 1 });

    const enriched = homeworks.map((hw) => {
      const obj = hw.toObject();
      const mySub = (obj.submissions || []).find(
        (s) => s.student.toString() === req.userId
      );
      return {
        ...obj,
        isSubmitted: Boolean(mySub),
        mySubmission: mySub || null
      };
    });

    res.json(enriched);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
