const express = require('express');
const Attendance = require('../models/Attendance');
const Timetable = require('../models/Timetable');
const Homework = require('../models/Homework');
const User = require('../models/User'); // Add this import
const auth = require('../middleware/auth');
const dotenv = require('dotenv');
dotenv.config();

const router = express.Router();

// Get student's attendance
router.get('/attendance', auth, async (req, res) => {
  try {
    const { month } = req.query;
    const studentId = req.userId;
    
    let startDate, endDate;
    if (month) {
      const year = parseInt(month.split('-')[0]);
      const monthNum = parseInt(month.split('-')[1]) - 1;
      startDate = new Date(year, monthNum, 1);
      endDate = new Date(year, monthNum + 1, 0);
    } else {
      // Default to current month
      const now = new Date();
      startDate = new Date(now.getFullYear(), now.getMonth(), 1);
      endDate = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    }
    
    const attendanceRecords = await Attendance.find({
      student: studentId,
      date: { $gte: startDate, $lte: endDate }
    }).sort({ date: -1 });
    
    // Calculate stats
    const stats = {
      present: attendanceRecords.filter(r => r.status === 'present').length,
      absent: attendanceRecords.filter(r => r.status === 'absent').length,
      leave: attendanceRecords.filter(r => r.status === 'leave').length,
      total: attendanceRecords.length
    };
    
    res.json({ records: attendanceRecords, stats });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Get student's timetable
router.get('/timetable', auth, async (req, res) => {
  try {
    // Get student's class from their profile
    const student = await User.findById(req.userId);
    if (!student) {
      return res.status(404).json({ message: 'Student not found' });
    }
    
    // Get current timetable for student's class
    const now = new Date();
    const timetable = await Timetable.findOne({
      class: student.class,
      effectiveFrom: { $lte: now },
      effectiveTo: { $gte: now }
    }).populate('days.periods.teacher', 'name');
    
    if (!timetable) {
      return res.status(404).json({ message: 'No timetable found for your class' });
    }
    
    res.json(timetable);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Get student's homeworks
router.get('/homework', auth, async (req, res) => {
  try {
    // Get student's class from their profile
    const student = await User.findById(req.userId);
    if (!student) {
      return res.status(404).json({ message: 'Student not found' });
    }
    
    const homeworks = await Homework.find({ 
      class: student.class 
    })
    .populate('assignedBy', 'name')
    .sort({ dueDate: 1 });
    
    res.json(homeworks);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;