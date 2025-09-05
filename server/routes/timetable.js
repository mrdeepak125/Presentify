const express = require('express');
const Timetable = require('../models/Timetable');
const auth = require('../middleware/auth');
const dotenv = require('dotenv');
dotenv.config();

const router = express.Router();

// Create timetable
router.post('/', auth, async (req, res) => {
  try {
    const { class: className, effectiveFrom, effectiveTo, days } = req.body;
    const createdBy = req.userId;

    const newTimetable = new Timetable({
      class: className,
      effectiveFrom: new Date(effectiveFrom),
      effectiveTo: new Date(effectiveTo),
      days,
      createdBy
    });

    await newTimetable.save();
    res.status(201).json(newTimetable);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Get all timetables
router.get('/', auth, async (req, res) => {
  try {
    const timetables = await Timetable.find()
      .populate('createdBy', 'name')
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
    
    const timetable = await Timetable.findOne({
      effectiveFrom: { $lte: now },
      effectiveTo: { $gte: now }
    }).populate('days.periods.teacher', 'name');
    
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
    
    // Check if the user is the one who created the timetable
    if (timetable.createdBy.toString() !== req.userId) {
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