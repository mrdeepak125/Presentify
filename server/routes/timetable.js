const express = require('express');
const Timetable = require('../models/Timetable');
const auth = require('../middleware/auth');
const dotenv = require('dotenv');
dotenv.config();

const router = express.Router();

const sanitizeDays = (days) => {
  if (!Array.isArray(days)) return [];
  return days.map((d) => ({
    day: d.day,
    periods: Array.isArray(d.periods)
      ? d.periods
          .filter((p) => p && p.subject && p.subject.trim() && p.teacher)
          .map((p, idx) => ({
            periodNumber: Number(p.periodNumber) || idx + 1,
            startTime: p.startTime || '09:00',
            endTime: p.endTime || '10:00',
            subject: String(p.subject).trim(),
            room: String(p.room || 'Room 101').trim(),
            teacher: p.teacher?._id || p.teacher
          }))
      : []
  }));
};

// Create timetable (supports optional replaceExisting)
router.post('/', auth, auth.requireRole('admin'), async (req, res) => {
  try {
    const {
      class: className,
      semester,
      section,
      effectiveFrom,
      effectiveTo,
      days,
      generatedByAI,
      replaceExisting
    } = req.body;
    const createdBy = req.userId;

    if (!className || !effectiveFrom || !effectiveTo || !Array.isArray(days)) {
      return res.status(400).json({ message: 'Class, effective dates, and schedule days are required' });
    }

    const cleanedDays = sanitizeDays(days);
    const hasAnyPeriod = cleanedDays.some((d) => d.periods.length > 0);
    if (!hasAnyPeriod) {
      return res.status(400).json({
        message: 'Each scheduled period must include both a subject and an assigned teacher'
      });
    }

    if (replaceExisting) {
      await Timetable.deleteMany({ class: className.trim() });
    }

    const newTimetable = new Timetable({
      class: className.trim(),
      semester: semester ? Number(semester) : null,
      section: section || '',
      effectiveFrom: new Date(effectiveFrom),
      effectiveTo: new Date(effectiveTo),
      days: cleanedDays,
      generatedByAI: Boolean(generatedByAI),
      createdBy
    });

    await newTimetable.save();
    const populated = await Timetable.findById(newTimetable._id)
      .populate('createdBy', 'name')
      .populate('days.periods.teacher', 'name email department');

    res.status(201).json(populated);
  } catch (error) {
    console.error('Timetable create error:', error);
    if (error.name === 'ValidationError' || error.name === 'CastError') {
      return res.status(400).json({ message: error.message });
    }
    res.status(500).json({ message: 'Server error' });
  }
});

// Update existing timetable
router.put('/:id', auth, auth.requireRole('admin'), async (req, res) => {
  try {
    const { class: className, semester, section, effectiveFrom, effectiveTo, days } = req.body;
    const timetable = await Timetable.findById(req.params.id);
    if (!timetable) {
      return res.status(404).json({ message: 'Timetable not found' });
    }

    if (className) timetable.class = className.trim();
    if (semester !== undefined) timetable.semester = semester ? Number(semester) : null;
    if (section !== undefined) timetable.section = section;
    if (effectiveFrom) timetable.effectiveFrom = new Date(effectiveFrom);
    if (effectiveTo) timetable.effectiveTo = new Date(effectiveTo);
    if (Array.isArray(days)) {
      const cleanedDays = sanitizeDays(days);
      if (!cleanedDays.some((d) => d.periods.length > 0)) {
        return res.status(400).json({
          message: 'Each scheduled period must include both a subject and an assigned teacher'
        });
      }
      timetable.days = cleanedDays;
    }

    await timetable.save();
    const populated = await Timetable.findById(timetable._id)
      .populate('createdBy', 'name')
      .populate('days.periods.teacher', 'name email department');

    res.json(populated);
  } catch (error) {
    console.error('Timetable update error:', error);
    if (error.name === 'ValidationError' || error.name === 'CastError') {
      return res.status(400).json({ message: error.message });
    }
    res.status(500).json({ message: 'Server error' });
  }
});

// Get all timetables (with populated teacher names)
router.get('/', auth, async (req, res) => {
  try {
    const timetables = await Timetable.find()
      .populate('createdBy', 'name')
      .populate('days.periods.teacher', 'name email department')
      .sort({ createdAt: -1 })
      .lean();

    res.json(timetables);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Get current timetable
router.get('/current', auth, async (req, res) => {
  try {
    const now = new Date();
    const query = {
      effectiveFrom: { $lte: now },
      effectiveTo: { $gte: now }
    };
    if (req.query.class) query.class = req.query.class;

    let timetable = await Timetable.findOne(query)
      .populate('days.periods.teacher', 'name')
      .sort({ createdAt: -1 });

    if (!timetable && req.query.class) {
      timetable = await Timetable.findOne({ class: req.query.class })
        .populate('days.periods.teacher', 'name')
        .sort({ createdAt: -1 });
    }

    if (!timetable) {
      return res.status(404).json({ message: 'No current timetable found' });
    }

    res.json(timetable);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Delete timetable
router.delete('/:id', auth, async (req, res) => {
  try {
    const timetable = await Timetable.findById(req.params.id);
    if (!timetable) {
      return res.status(404).json({ message: 'Timetable not found' });
    }

    if (timetable.createdBy.toString() !== req.userId && req.userRole !== 'admin') {
      return res.status(403).json({ message: 'Not authorized' });
    }

    await Timetable.findByIdAndDelete(req.params.id);
    res.json({ message: 'Timetable deleted successfully' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
