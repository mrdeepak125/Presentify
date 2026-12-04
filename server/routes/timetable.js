const express = require('express');
const Timetable = require('../models/Timetable');
const auth = require('../middleware/auth');
const dotenv = require('dotenv');
dotenv.config();

const router = express.Router();

// Create timetable (supports optional replaceExisting for smart AI timetables)
router.post('/', auth, async (req, res) => {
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

    if (replaceExisting) {
      await Timetable.deleteMany({ class: className.trim() });
    }

    const newTimetable = new Timetable({
      class: className.trim(),
      semester: semester ? Number(semester) : null,
      section: section || '',
      effectiveFrom: new Date(effectiveFrom),
      effectiveTo: new Date(effectiveTo),
      days,
      generatedByAI: Boolean(generatedByAI),
      createdBy
    });

    await newTimetable.save();
    const populated = await Timetable.findById(newTimetable._id)
      .populate('createdBy', 'name')
      .populate('days.periods.teacher', 'name email');

    res.status(201).json(populated);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Get all timetables (with populated teacher names)
router.get('/', auth, async (req, res) => {
  try {
    const timetables = await Timetable.find()
      .populate('createdBy', 'name')
      .populate('days.periods.teacher', 'name email')
      .sort({ createdAt: -1 });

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
