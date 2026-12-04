const express = require('express');
const fs = require('fs');
const path = require('path');
const Homework = require('../models/Homework');
const User = require('../models/User');
const auth = require('../middleware/auth');
const { buildClassRegex } = require('../utils/feeSync');
const cloudinary = require('cloudinary').v2;
const streamifier = require('streamifier');
const dotenv = require('dotenv');
dotenv.config();

const router = express.Router();

const uploadHomeworkFile = async (fileObj) => {
  if (!fileObj) return { fileUrl: '', fileName: '', fileType: '' };
  const cleanName = path.basename(fileObj.name || 'submission.pdf').replace(/[^a-zA-Z0-9._-]/g, '_');

  if (
    process.env.CLOUDINARY_CLOUD_NAME &&
    process.env.CLOUDINARY_API_KEY &&
    process.env.CLOUDINARY_API_SECRET
  ) {
    for (const rType of ['auto', 'raw']) {
      try {
        const uploaded = await new Promise((resolve, reject) => {
          const stream = cloudinary.uploader.upload_stream(
            {
              folder: 'presentify-homework',
              resource_type: rType,
              public_id: `hw_${Date.now()}_${cleanName}`
            },
            (err, result) => {
              if (err) reject(err);
              else resolve(result);
            }
          );
          streamifier.createReadStream(fileObj.data).pipe(stream);
        });
        if (uploaded?.secure_url) {
          return {
            fileUrl: uploaded.secure_url,
            fileName: fileObj.name || cleanName,
            fileType: fileObj.mimetype || ''
          };
        }
      } catch (err) {
        console.warn(`Homework Cloudinary (${rType}) warning:`, err.message);
      }
    }
  }

  const baseUploads = process.env.VERCEL ? '/tmp/uploads' : path.join(__dirname, '..', 'uploads');
  const dir = path.join(baseUploads, 'homework');
  fs.mkdirSync(dir, { recursive: true });
  const storedName = `${Date.now()}_${cleanName}`;
  fs.writeFileSync(path.join(dir, storedName), fileObj.data);
  return {
    fileUrl: `/uploads/homework/${storedName}`,
    fileName: fileObj.name || cleanName,
    fileType: fileObj.mimetype || ''
  };
};

// Teacher / Admin: Assign homework
router.post('/', auth, auth.requireRole('teacher', 'admin'), async (req, res) => {
  try {
    const { title, description, dueDate, class: className, subject } = req.body;
    const assignedBy = req.userId;

    if (!title || !description || !dueDate || !className) {
      return res.status(400).json({ message: 'Title, class, due date, and instructions are required' });
    }

    const newHomework = new Homework({
      title: title.trim(),
      description: description.trim(),
      subject: (subject || 'General').trim(),
      dueDate: new Date(dueDate),
      class: className.trim(),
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
    const query = req.userRole === 'admin' ? {} : { assignedBy: req.userId };
    const homeworks = await Homework.find(query)
      .populate('submissions.student', 'name email profile.uniqueId')
      .sort({ createdAt: -1 })
      .lean();

    res.json(homeworks);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Student: Get all homeworks for their class
router.get('/student', auth, async (req, res) => {
  try {
    const student = await User.findById(req.userId).lean();
    if (!student) {
      return res.status(404).json({ message: 'Student not found' });
    }

    const targetClass = req.query.class || student.class;
    if (!targetClass) return res.json([]);

    const homeworks = await Homework.find({ class: buildClassRegex(targetClass) })
      .populate('assignedBy', 'name')
      .sort({ dueDate: 1 })
      .lean();

    const enriched = homeworks.map((hw) => {
      const mySub = (hw.submissions || []).find(
        (s) => s.student.toString() === req.userId
      );
      return {
        ...hw,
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

// Student: Submit / complete homework (supports PDF/Document/Image file upload + Drive link + Notes)
router.post('/:id/submit', auth, auth.requireRole('student'), async (req, res) => {
  try {
    const { notes = '', driveLink = '' } = req.body || {};
    const hw = await Homework.findById(req.params.id);
    if (!hw) {
      return res.status(404).json({ message: 'Homework not found' });
    }

    let uploaded = { fileUrl: '', fileName: '', fileType: '' };
    if (req.files?.file) {
      if (req.files.file.size > 10 * 1024 * 1024) {
        return res.status(400).json({ message: 'File must be smaller than 10MB' });
      }
      uploaded = await uploadHomeworkFile(req.files.file);
    }

    const existingIdx = (hw.submissions || []).findIndex(
      (s) => s.student.toString() === req.userId
    );
    if (existingIdx >= 0) {
      if (notes) hw.submissions[existingIdx].notes = String(notes).trim();
      if (driveLink) hw.submissions[existingIdx].driveLink = String(driveLink).trim();
      if (uploaded.fileUrl) {
        hw.submissions[existingIdx].fileUrl = uploaded.fileUrl;
        hw.submissions[existingIdx].fileName = uploaded.fileName;
        hw.submissions[existingIdx].fileType = uploaded.fileType;
      }
      hw.submissions[existingIdx].submittedAt = new Date();
    } else {
      hw.submissions.push({
        student: req.userId,
        status: 'submitted',
        notes: String(notes || '').trim(),
        driveLink: String(driveLink || '').trim(),
        fileUrl: uploaded.fileUrl,
        fileName: uploaded.fileName,
        fileType: uploaded.fileType,
        submittedAt: new Date()
      });
    }

    await hw.save();
    res.json({ message: 'Homework submitted successfully', homework: hw });
  } catch (error) {
    console.error('Homework submit error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Teacher / Admin: Grade a student's homework submission
router.patch('/:id/submissions/:studentId/grade', auth, auth.requireRole('teacher', 'admin'), async (req, res) => {
  try {
    const { score, feedback = '' } = req.body || {};
    const hw = await Homework.findById(req.params.id);
    if (!hw) {
      return res.status(404).json({ message: 'Homework not found' });
    }

    const sub = (hw.submissions || []).find(
      (s) => s.student.toString() === req.params.studentId
    );
    if (!sub) {
      return res.status(404).json({ message: 'Student submission not found' });
    }

    sub.status = 'graded';
    if (score !== undefined && score !== '') sub.score = Number(score);
    sub.feedback = String(feedback || '').trim();

    await hw.save();
    res.json({ message: 'Submission graded successfully', homework: hw });
  } catch (error) {
    console.error('Error grading homework:', error);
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
