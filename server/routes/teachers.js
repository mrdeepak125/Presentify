const express = require('express');
const User = require('../models/User');
const Timetable = require('../models/Timetable');
const auth = require('../middleware/auth');
const dotenv = require('dotenv');
dotenv.config();

const router = express.Router();

// Get all students for attendance (with class filtering)
router.get('/students', auth, async (req, res) => {
  try {
    const { class: className } = req.query;
    let query = { role: 'student', isActive: true };
    
    if (className) {
      query.class = className;
    }
    
    const students = await User.find(query)
      .select('name profile.uniqueId profile.photo class');
    
    res.json(students);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Get teacher's timetable
router.get('/timetable', auth, async (req, res) => {
  try {
    const teacherId = req.userId;
    
    // Get current timetable
    const now = new Date();
    const timetable = await Timetable.findOne({
      effectiveFrom: { $lte: now },
      effectiveTo: { $gte: now }
    }).populate('days.periods.teacher', 'name');
    
    if (!timetable) {
      return res.status(404).json({ message: 'No timetable found' });
    }
    
    // Filter periods to only include those taught by this teacher
    const filteredTimetable = {
      ...timetable.toObject(),
      days: timetable.days.map(day => ({
        ...day,
        periods: day.periods.filter(period => 
          period.teacher && period.teacher._id.toString() === teacherId
        )
      }))
    };
    
    res.json(filteredTimetable);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;