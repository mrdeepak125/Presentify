const express = require('express');
const Homework = require('../models/Homework');
const User = require('../models/User');
const auth = require('../middleware/auth');
const dotenv = require('dotenv');
dotenv.config();

const router = express.Router();

// Teacher: Assign homework
router.post('/', auth, async (req, res) => {
  try {
    const { title, description, dueDate, class: className, subject } = req.body;
    const assignedBy = req.userId;

    const newHomework = new Homework({
      title,
      description,
      subject: subject || 'General',
      dueDate: new Date(dueDate),
      class: className,
      assignedBy
    });

    await newHomework.save();
    res.status(201).json(newHomework);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Teacher: Get all homeworks assigned by them
router.get('/teacher', auth, async (req, res) => {
  try {
    const homeworks = await Homework.find({ assignedBy: req.userId })
      .populate('submissions.student', 'name profile.uniqueId')
      .sort({ createdAt: -1 });

    res.json(homeworks);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Student: Get all homeworks for their class
router.get('/student', auth, async (req, res) => {
  try {
    const student = await User.findById(req.userId);
    if (!student) {
      return res.status(404).json({ message: 'Student not found' });
    }

    const homeworks = await Homework.find({ class: req.query.class || student.class })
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

// Student: Submit / complete homework
router.post('/:id/submit', auth, auth.requireRole('student'), async (req, res) => {
  try {
    const { notes } = req.body;
    const hw = await Homework.findById(req.params.id);
    if (!hw) {
      return res.status(404).json({ message: 'Homework not found' });
    }

    const existingIdx = (hw.submissions || []).findIndex(
      (s) => s.student.toString() === req.userId
    );
    if (existingIdx >= 0) {
      hw.submissions[existingIdx].notes = notes || hw.submissions[existingIdx].notes;
      hw.submissions[existingIdx].submittedAt = new Date();
    } else {
      hw.submissions.push({
        student: req.userId,
        status: 'submitted',
        notes: notes || '',
        submittedAt: new Date()
      });
    }

    await hw.save();
    res.json({ message: 'Homework submitted successfully', homework: hw });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Teacher: Delete homework
router.delete('/:id', auth, async (req, res) => {
  try {
    const homework = await Homework.findById(req.params.id);
    if (!homework) {
      return res.status(404).json({ message: 'Homework not found' });
    }

    if (homework.assignedBy.toString() !== req.userId && req.userRole !== 'admin') {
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
