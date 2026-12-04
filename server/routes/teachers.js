const express = require('express');
const User = require('../models/User');
const Timetable = require('../models/Timetable');
const Homework = require('../models/Homework');
const auth = require('../middleware/auth');
const { buildClassRegex } = require('../utils/feeSync');
const dotenv = require('dotenv');
dotenv.config();

const router = express.Router();

// Get all students for attendance (with optional case-insensitive class filtering)
router.get('/students', auth, async (req, res) => {
  try {
    const { class: className } = req.query;
    const query = { role: 'student', isActive: true };
    if (className && className.trim()) {
      query.class = buildClassRegex(className.trim());
    }

    const students = await User.find(query)
      .select('name email profile.uniqueId profile.photo class semester department section')
      .sort({ name: 1 })
      .lean();

    res.json(students);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Get teacher's timetable across all classes (merged + per-class)
router.get('/timetable', auth, async (req, res) => {
  try {
    const teacherId = req.userId;
    const timetables = await Timetable.find()
      .populate('days.periods.teacher', 'name')
      .sort({ createdAt: -1 });

    // Keep latest timetable per class
    const latestByClass = new Map();
    timetables.forEach((tt) => {
      const key = (tt.class || '').trim().toLowerCase();
      if (!latestByClass.has(key)) {
        latestByClass.set(key, tt);
      }
    });

    const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const mergedDays = DAYS.map((dayName) => ({ day: dayName, periods: [] }));
    const classesSet = new Set();

    Array.from(latestByClass.values()).forEach((tt) => {
      tt.days.forEach((d) => {
        const targetDay = mergedDays.find((md) => md.day === d.day);
        if (!targetDay) return;
        d.periods.forEach((p) => {
          const pTeacherId = (p.teacher?._id || p.teacher)?.toString();
          if (pTeacherId && pTeacherId === teacherId) {
            classesSet.add(tt.class);
            targetDay.periods.push({
              ...p.toObject(),
              class: tt.class
            });
          }
        });
      });
    });

    mergedDays.forEach((d) => {
      d.periods.sort((a, b) => a.startTime.localeCompare(b.startTime));
    });

    const totalPeriods = mergedDays.reduce((acc, d) => acc + d.periods.length, 0);
    if (totalPeriods === 0) {
      return res.json({
        class: Array.from(classesSet).join(', ') || 'No assigned classes',
        classes: [],
        days: mergedDays,
        effectiveFrom: new Date(),
        effectiveTo: new Date()
      });
    }

    res.json({
      class: Array.from(classesSet).join(', '),
      classes: Array.from(classesSet),
      days: mergedDays,
      effectiveFrom: timetables[0]?.effectiveFrom || new Date(),
      effectiveTo: timetables[0]?.effectiveTo || new Date()
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Legacy alias support for /api/teacher/homework
router.get('/homework', auth, async (req, res) => {
  try {
    const homeworks = await Homework.find({ assignedBy: req.userId }).sort({ createdAt: -1 }).lean();
    res.json(homeworks);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

router.post('/homework', auth, async (req, res) => {
  try {
    const { title, description, dueDate, class: className, subject } = req.body;
    const newHomework = new Homework({
      title,
      description,
      subject: subject || 'General',
      dueDate: new Date(dueDate),
      class: className,
      assignedBy: req.userId
    });
    await newHomework.save();
    res.status(201).json(newHomework);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

router.delete('/homework/:id', auth, async (req, res) => {
  try {
    const hw = await Homework.findById(req.params.id);
    if (!hw) return res.status(404).json({ message: 'Homework not found' });
    if (hw.assignedBy.toString() !== req.userId && req.userRole !== 'admin') {
      return res.status(403).json({ message: 'Not authorized' });
    }
    await Homework.findByIdAndDelete(req.params.id);
    res.json({ message: 'Homework deleted successfully' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
