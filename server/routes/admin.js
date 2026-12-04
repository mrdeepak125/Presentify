const express = require('express');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const Attendance = require('../models/Attendance');
const Announcement = require('../models/Announcement');
const Leave = require('../models/Leave');
const Feedback = require('../models/Feedback');
const Course = require('../models/Course');
const Exam = require('../models/Exam');
const FeeRecord = require('../models/FeeRecord');
const Timetable = require('../models/Timetable');
const auth = require('../middleware/auth');
const { uploadToCloudinary } = require('../utils/cloudinary');
const seedDemoData = require('../utils/seedDemo');
const dotenv = require('dotenv');
dotenv.config();

const router = express.Router();

const VALID_GENDERS = ['male', 'female', 'other'];

const normalizeGender = (gender) => {
  const g = String(gender || '').trim().toLowerCase();
  return VALID_GENDERS.includes(g) ? g : 'other';
};

const parseOptionalDate = (value) => {
  if (!value) return null;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

const parsePositiveInt = (value, fallback) => {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : fallback;
};

const handleAdminRouteError = (res, error, fallbackMessage = 'Server error') => {
  console.error('Admin route error:', error);
  if (error?.code === 11000) {
    const fields = Object.keys(error.keyPattern || {}).join(', ') || 'field';
    return res.status(400).json({ message: `Duplicate value for ${fields}` });
  }
  if (error?.name === 'ValidationError' || error?.name === 'CastError') {
    return res.status(400).json({ message: error.message });
  }
  return res.status(500).json({
    message: process.env.NODE_ENV === 'production' ? fallbackMessage : error?.message || fallbackMessage,
  });
};

// Get dashboard statistics
router.get('/stats', auth, async (req, res) => {
  try {
    const [
      totalStudents,
      totalTeachers,
      totalAdmins,
      pendingLeaves,
      openFeedback,
      totalCourses,
      totalExams,
      feeRecords
    ] = await Promise.all([
      User.countDocuments({ role: 'student', isActive: true }),
      User.countDocuments({ role: 'teacher', isActive: true }),
      User.countDocuments({ role: 'admin', isActive: true }),
      Leave.countDocuments({ status: 'pending' }),
      Feedback.countDocuments({ status: { $ne: 'Resolved' } }),
      Course.countDocuments({ isActive: true }),
      Exam.countDocuments(),
      FeeRecord.find().select('paidAmount pendingAmount')
    ]);

    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);

    const totalAttendance = await Attendance.countDocuments({
      date: { $gte: today, $lt: tomorrow },
      status: 'present'
    });

    const feeCollected = feeRecords.reduce((s, f) => s + (f.paidAmount || 0), 0);
    const feePending = feeRecords.reduce((s, f) => s + (f.pendingAmount || 0), 0);

    res.json({
      totalStudents,
      totalTeachers,
      totalAdmins,
      totalAttendance,
      pendingLeaves,
      openFeedback,
      totalCourses,
      totalExams,
      feeCollected,
      feePending
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Get distinct classes across the institution
router.get('/classes', auth, async (req, res) => {
  try {
    const [userClasses, ttClasses, courseSections] = await Promise.all([
      User.distinct('class', { role: 'student', class: { $ne: '' } }),
      Timetable.distinct('class'),
      Course.distinct('sections')
    ]);

    const merged = Array.from(
      new Set([...userClasses, ...ttClasses, ...courseSections].filter(Boolean))
    ).sort();

    res.json(merged);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Get all users with filtering
router.get('/users', auth, async (req, res) => {
  try {
    const { role, isActive, class: className } = req.query;
    const query = {};

    if (role) query.role = role;
    if (isActive !== undefined) query.isActive = isActive === 'true';
    if (className) query.class = className;

    const users = await User.find(query)
      .select('-password')
      .sort({ createdAt: -1 });

    res.json(users);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Get all teachers
router.get('/teachers', auth, async (req, res) => {
  try {
    const teachers = await User.find({ role: 'teacher', isActive: true })
      .select('name email department maxWeeklyHours profile.subjects profile.photo');

    res.json(teachers);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Add teacher
router.post('/add-teacher', auth, async (req, res) => {
  try {
    const {
      name,
      email,
      gender,
      dob,
      mobileNo,
      subjects,
      experience,
      photo,
      department,
      maxWeeklyHours
    } = req.body || {};

    const cleanName = String(name || '').trim();
    const cleanEmail = String(email || '').trim().toLowerCase();
    if (!cleanName || !cleanEmail) {
      return res.status(400).json({ message: 'Name and email are required' });
    }

    const existingUser = await User.findOne({ email: cleanEmail });
    if (existingUser) {
      return res.status(400).json({ message: 'User with this email already exists' });
    }

    const randomPassword = Math.random().toString(36).slice(-8);
    const hashedPassword = await bcrypt.hash(randomPassword, 12);
    const expNum = Number(experience);

    const newTeacher = new User({
      name: cleanName,
      email: cleanEmail,
      password: hashedPassword,
      role: 'teacher',
      department: String(department || '').trim() || 'Computer Science',
      maxWeeklyHours: parsePositiveInt(maxWeeklyHours, 18),
      profile: {
        gender: normalizeGender(gender),
        dob: parseOptionalDate(dob),
        mobileNo: String(mobileNo || '').trim(),
        photo: photo || '',
        subjects: subjects ? String(subjects).split(',').map((s) => s.trim()).filter(Boolean) : [],
        experience: Number.isFinite(expNum) && expNum >= 0 ? Math.floor(expNum) : 0
      }
    });

    await newTeacher.save();

    res.status(201).json({
      message: 'Teacher added successfully',
      password: randomPassword
    });
  } catch (error) {
    handleAdminRouteError(res, error, 'Failed to create teacher account');
  }
});

// Add student
router.post('/add-student', auth, async (req, res) => {
  try {
    const {
      name,
      email,
      gender,
      dob,
      mobileNo,
      aadharNo,
      className,
      photo,
      department,
      semester,
      section
    } = req.body || {};

    const cleanName = String(name || '').trim();
    const cleanEmail = String(email || '').trim().toLowerCase();
    const cleanClass = String(className || '').trim();

    if (!cleanName || !cleanEmail || !cleanClass) {
      return res.status(400).json({ message: 'Name, email, and class are required' });
    }

    const existingUser = await User.findOne({ email: cleanEmail });
    if (existingUser) {
      return res.status(400).json({ message: 'A user with this email already exists' });
    }

    const generateUniqueId = async () => {
      let uniqueId;
      let isUnique = false;
      while (!isUnique) {
        uniqueId = Math.floor(10000 + Math.random() * 90000).toString();
        const existingStudent = await User.findOne({ 'profile.uniqueId': uniqueId });
        if (!existingStudent) isUnique = true;
      }
      return uniqueId;
    };

    const uniqueId = await generateUniqueId();
    const randomPassword = Math.random().toString(36).slice(-8);
    const hashedPassword = await bcrypt.hash(randomPassword, 12);

    const newStudent = new User({
      name: cleanName,
      email: cleanEmail,
      password: hashedPassword,
      role: 'student',
      class: cleanClass,
      department: String(department || '').trim() || 'Computer Science',
      semester: parsePositiveInt(semester, 1),
      section: String(section || '').trim().toUpperCase() || 'A',
      profile: {
        gender: normalizeGender(gender),
        dob: parseOptionalDate(dob),
        mobileNo: String(mobileNo || '').trim(),
        photo: photo || '',
        aadharNo: String(aadharNo || '').trim(),
        uniqueId
      }
    });

    await newStudent.save();

    res.status(201).json({
      message: 'Student added successfully',
      uniqueId,
      password: randomPassword
    });
  } catch (error) {
    handleAdminRouteError(res, error, 'Failed to create student account');
  }
});

// Upload photo to Cloudinary
router.post('/upload-photo', auth, async (req, res) => {
  try {
    if (!req.files || !req.files.photo) {
      return res.status(400).json({ message: 'No photo uploaded' });
    }

    const photo = req.files.photo;
    if (photo.size > 10 * 1024 * 1024) {
      return res.status(400).json({ message: 'File size must be less than 10MB' });
    }
    if (!photo.mimetype.startsWith('image/')) {
      return res.status(400).json({ message: 'Only image files are allowed' });
    }

    const result = await uploadToCloudinary(photo.data);
    res.json({
      message: 'Photo uploaded successfully',
      photoUrl: result.secure_url,
      publicId: result.public_id
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Update user
router.put('/user/:id', auth, async (req, res) => {
  try {
    const {
      name,
      email,
      gender,
      dob,
      mobileNo,
      subjects,
      experience,
      aadharNo,
      className,
      isActive,
      department,
      semester,
      section,
      maxWeeklyHours
    } = req.body;
    const userId = req.params.id;

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    if (name) user.name = String(name).trim();
    if (email) user.email = String(email).trim().toLowerCase();
    if (isActive !== undefined) user.isActive = isActive;
    if (department) user.department = String(department).trim();
    if (semester) user.semester = parsePositiveInt(semester, user.semester || 1);
    if (section) user.section = String(section).trim().toUpperCase();
    if (maxWeeklyHours !== undefined) {
      user.maxWeeklyHours = parsePositiveInt(maxWeeklyHours, user.maxWeeklyHours || 18);
    }

    if (user.role === 'teacher') {
      if (gender) user.profile.gender = normalizeGender(gender);
      if (dob) user.profile.dob = parseOptionalDate(dob);
      if (mobileNo !== undefined) user.profile.mobileNo = String(mobileNo).trim();
      if (subjects !== undefined) {
        user.profile.subjects = String(subjects).split(',').map((s) => s.trim()).filter(Boolean);
      }
      if (experience !== undefined && experience !== '') {
        const exp = Number(experience);
        if (Number.isFinite(exp) && exp >= 0) user.profile.experience = Math.floor(exp);
      }
    } else if (user.role === 'student') {
      if (gender) user.profile.gender = normalizeGender(gender);
      if (dob) user.profile.dob = parseOptionalDate(dob);
      if (mobileNo !== undefined) user.profile.mobileNo = String(mobileNo).trim();
      if (aadharNo !== undefined) user.profile.aadharNo = String(aadharNo).trim();
      if (className !== undefined) user.class = String(className).trim();
    }

    await user.save();
    res.json({ message: 'User updated successfully' });
  } catch (error) {
    handleAdminRouteError(res, error, 'Failed to update user');
  }
});

// Reset user password
router.post('/reset-password/:id', auth, async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    const randomPassword = Math.random().toString(36).slice(-8);
    const hashedPassword = await bcrypt.hash(randomPassword, 12);

    user.password = hashedPassword;
    await user.save();

    res.json({
      message: 'Password reset successfully',
      newPassword: randomPassword
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Get recent activity
router.get('/recent-activity', auth, async (req, res) => {
  try {
    const { range = 'today' } = req.query;
    const startDate = new Date();

    switch (range) {
      case 'week':
        startDate.setDate(startDate.getDate() - 7);
        break;
      case 'month':
        startDate.setMonth(startDate.getMonth() - 1);
        break;
      default:
        startDate.setHours(0, 0, 0, 0);
    }

    const [recentAttendance, recentUsers, recentAnnouncements, recentLeaves, recentFeedback] = await Promise.all([
      Attendance.find({ date: { $gte: startDate } })
        .populate('student', 'name')
        .populate('markedBy', 'name')
        .sort({ date: -1 })
        .limit(5),
      User.find({ createdAt: { $gte: startDate } }).sort({ createdAt: -1 }).limit(5),
      Announcement.find({ createdAt: { $gte: startDate } })
        .populate('createdBy', 'name')
        .sort({ createdAt: -1 })
        .limit(5),
      Leave.find({ createdAt: { $gte: startDate } })
        .populate('student', 'name')
        .sort({ createdAt: -1 })
        .limit(4),
      Feedback.find({ createdAt: { $gte: startDate } })
        .sort({ createdAt: -1 })
        .limit(4)
    ]);

    const activities = [
      ...recentAttendance.map((att) => ({
        type: 'attendance',
        message: `${att.markedBy?.name || 'System'} marked ${att.student?.name || 'Student'} as ${att.status} for ${att.subject}`,
        timestamp: att.date
      })),
      ...recentUsers.map((user) => ({
        type: 'user',
        message: `New ${user.role} created: ${user.name}`,
        timestamp: user.createdAt
      })),
      ...recentAnnouncements.map((ann) => ({
        type: 'announcement',
        message: `${ann.createdBy?.name || 'Admin'} posted announcement: ${ann.title}`,
        timestamp: ann.createdAt
      })),
      ...recentLeaves.map((lv) => ({
        type: 'leave',
        message: `${lv.student?.name || 'Student'} requested ${lv.leaveType} leave (${lv.status})`,
        timestamp: lv.createdAt
      })),
      ...recentFeedback.map((fb) => ({
        type: 'feedback',
        message: `New ${fb.category} issue reported: ${fb.title}`,
        timestamp: fb.createdAt
      }))
    ];

    activities.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
    res.json(activities.slice(0, 12));
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Seed realistic sample college dataset (idempotent, Admin only)
router.post('/seed-demo', auth, auth.requireRole('admin'), async (req, res) => {
  try {
    const result = await seedDemoData(req.userId);
    res.json(result);
  } catch (error) {
    console.error('Error seeding demo data:', error);
    res.status(500).json({ message: 'Failed to load demo dataset' });
  }
});

module.exports = router;
