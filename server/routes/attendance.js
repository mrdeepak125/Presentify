const express = require('express');
const Attendance = require('../models/Attendance');
const auth = require('../middleware/auth');
const dotenv = require('dotenv');
dotenv.config();

const router = express.Router();

// Mark attendance
router.post('/mark', auth, async (req, res) => {
  try {
    const { date, subject, attendance: attendanceData } = req.body;
    const teacherId = req.userId;

    // Validate required fields
    if (!date || !subject || !attendanceData) {
      return res.status(400).json({ message: 'Date, subject, and attendance data are required' });
    }

    if (!attendanceData.length) {
      return res.status(400).json({ message: 'Attendance data cannot be empty' });
    }

    // Validate subject is not empty
    if (!subject.trim()) {
      return res.status(400).json({ message: 'Subject cannot be empty' });
    }

    const attendanceDate = new Date(date);
    
    // Check if attendance already marked for this date and subject
    const existingRecords = await Attendance.find({
      date: attendanceDate,
      subject: subject.trim(),
      markedBy: teacherId
    });

    if (existingRecords.length > 0) {
      return res.status(400).json({ message: 'Attendance already marked for this date and subject' });
    }

    // Create attendance records
    const attendanceRecords = attendanceData.map(item => ({
      student: item.studentId,
      date: attendanceDate,
      subject: subject.trim(),
      status: item.status,
      markedBy: teacherId
    }));

    await Attendance.insertMany(attendanceRecords);

    res.json({ message: 'Attendance marked successfully' });
  } catch (error) {
    console.error('Attendance error:', error);
    
    if (error.name === 'ValidationError') {
      const errors = Object.values(error.errors).map(err => err.message);
      return res.status(400).json({ message: 'Validation error', errors });
    }
    
    if (error.code === 11000) {
      return res.status(400).json({ message: 'Duplicate attendance record detected' });
    }
    
    res.status(500).json({ message: 'Server error' });
  }
});

// Get attendance records (for admin)
router.get('/admin', auth, async (req, res) => {
  try {
    const { date, class: className } = req.query;
    
    let query = {};
    if (date) {
      query.date = new Date(date);
    }
    
    const attendanceRecords = await Attendance.find(query)
      .populate('student', 'name profile.uniqueId profile.photo class')
      .populate('markedBy', 'name')
      .sort({ date: -1 });
    
    // Filter by class if provided
    let filteredRecords = attendanceRecords;
    if (className) {
      filteredRecords = attendanceRecords.filter(record => 
        record.student && record.student.class === className
      );
    }
    
    res.json(filteredRecords);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;