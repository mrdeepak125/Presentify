const express = require('express');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const Attendance = require('../models/Attendance'); // Add this import
const Announcement = require('../models/Announcement'); // Add this import
const auth = require('../middleware/auth');
const { uploadToCloudinary } = require('../utils/cloudinary');
const dotenv = require('dotenv');
dotenv.config();

const router = express.Router();

// Get dashboard statistics
router.get('/stats', auth, async (req, res) => {
  try {
    const totalStudents = await User.countDocuments({ role: 'student', isActive: true });
    const totalTeachers = await User.countDocuments({ role: 'teacher', isActive: true });
    const totalAdmins = await User.countDocuments({ role: 'admin', isActive: true });
    
    // Get today's attendance count
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);
    
    const totalAttendance = await Attendance.countDocuments({
      date: { $gte: today, $lt: tomorrow },
      status: 'present'
    });
    
    res.json({
      totalStudents,
      totalTeachers,
      totalAdmins,
      totalAttendance
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Get all users with filtering
router.get('/users', auth, async (req, res) => {
  try {
    const { role, isActive } = req.query;
    let query = {};
    
    if (role) query.role = role;
    if (isActive !== undefined) query.isActive = isActive === 'true';
    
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
      .select('name profile.subjects');
    
    res.json(teachers);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Add teacher with Cloudinary
router.post('/add-teacher', auth, async (req, res) => {
  try {
    const { name, email, gender, dob, mobileNo, subjects, experience } = req.body;

    // Check if user already exists
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({ message: 'User already exists' });
    }

    // Generate random password
    const randomPassword = Math.random().toString(36).slice(-8);
    const hashedPassword = await bcrypt.hash(randomPassword, 12);

    // Create new teacher
    const newTeacher = new User({
      name,
      email,
      password: hashedPassword,
      role: 'teacher',
      profile: {
        gender,
        dob,
        mobileNo,
        subjects: subjects ? subjects.split(',').map(s => s.trim()) : [],
        experience: experience ? parseInt(experience) : 0
      }
    });

    await newTeacher.save();

    // In a real application, you would send the password via email
    console.log(`Teacher ${email} created with password: ${randomPassword}`);

    res.status(201).json({ 
      message: 'Teacher added successfully',
      password: randomPassword // Only for development, remove in production
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Add student with Cloudinary
router.post('/add-student', auth, async (req, res) => {
  try {
    const { name, email, gender, dob, mobileNo, aadharNo, className } = req.body;

    // Check if user already exists
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({ message: 'User already exists' });
    }

    // Generate unique ID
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

    // Generate random password
    const randomPassword = Math.random().toString(36).slice(-8);
    const hashedPassword = await bcrypt.hash(randomPassword, 12);

    // Create new student
    const newStudent = new User({
      name,
      email,
      password: hashedPassword,
      role: 'student',
      class: className || '',
      profile: {
        gender,
        dob,
        mobileNo,
        aadharNo,
        uniqueId
      }
    });

    await newStudent.save();

    // In a real application, you would send the password via email
    console.log(`Student ${email} created with password: ${randomPassword}`);

    res.status(201).json({ 
      message: 'Student added successfully',
      uniqueId,
      password: randomPassword // Only for development, remove in production
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Upload photo to Cloudinary
router.post('/upload-photo', auth, async (req, res) => {
  try {
    if (!req.files || !req.files.photo) {
      return res.status(400).json({ message: 'No photo uploaded' });
    }

    const photo = req.files.photo;

    // Check file size (10MB limit)
    if (photo.size > 10 * 1024 * 1024) {
      return res.status(400).json({ message: 'File size must be less than 10MB' });
    }

    // Check file type
    if (!photo.mimetype.startsWith('image/')) {
      return res.status(400).json({ message: 'Only image files are allowed' });
    }

    // Upload to Cloudinary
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
    const { name, email, gender, dob, mobileNo, subjects, experience, aadharNo, className, isActive } = req.body;
    const userId = req.params.id;

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    // Update fields
    if (name) user.name = name;
    if (email) user.email = email;
    if (isActive !== undefined) user.isActive = isActive;

    // Update profile fields
    if (user.role === 'teacher') {
      if (gender) user.profile.gender = gender;
      if (dob) user.profile.dob = dob;
      if (mobileNo) user.profile.mobileNo = mobileNo;
      if (subjects) user.profile.subjects = subjects.split(',').map(s => s.trim());
      if (experience) user.profile.experience = parseInt(experience);
    } else if (user.role === 'student') {
      if (gender) user.profile.gender = gender;
      if (dob) user.profile.dob = dob;
      if (mobileNo) user.profile.mobileNo = mobileNo;
      if (aadharNo) user.profile.aadharNo = aadharNo;
      if (className) user.class = className;
    }

    await user.save();

    res.json({ message: 'User updated successfully' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Reset user password
router.post('/reset-password/:id', auth, async (req, res) => {
  try {
    const userId = req.params.id;

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    // Generate random password
    const randomPassword = Math.random().toString(36).slice(-8);
    const hashedPassword = await bcrypt.hash(randomPassword, 12);

    user.password = hashedPassword;
    await user.save();

    res.json({ 
      message: 'Password reset successfully',
      newPassword: randomPassword // Only for development, remove in production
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
    let startDate = new Date();
    
    switch (range) {
      case 'week':
        startDate.setDate(startDate.getDate() - 7);
        break;
      case 'month':
        startDate.setMonth(startDate.getMonth() - 1);
        break;
      default: // today
        startDate.setHours(0, 0, 0, 0);
    }
    
    // Get recent attendance records
    const recentAttendance = await Attendance.find({
      date: { $gte: startDate }
    })
    .populate('student', 'name')
    .populate('markedBy', 'name')
    .sort({ date: -1 })
    .limit(5);
    
    // Get recent user creations
    const recentUsers = await User.find({
      createdAt: { $gte: startDate }
    })
    .sort({ createdAt: -1 })
    .limit(5);
    
    // Get recent announcements
    const recentAnnouncements = await Announcement.find({
      createdAt: { $gte: startDate }
    })
    .populate('createdBy', 'name')
    .sort({ createdAt: -1 })
    .limit(5);
    
    // Combine and format activities
    const activities = [
      ...recentAttendance.map(att => ({
        type: 'attendance',
        message: `${att.markedBy?.name || 'Teacher'} marked ${att.student?.name || 'Student'} as ${att.status} for ${att.subject}`,
        timestamp: att.date
      })),
      ...recentUsers.map(user => ({
        type: 'user',
        message: `New ${user.role} created: ${user.name}`,
        timestamp: user.createdAt
      })),
      ...recentAnnouncements.map(ann => ({
        type: 'announcement',
        message: `${ann.createdBy?.name || 'Admin'} created announcement: ${ann.title}`,
        timestamp: ann.createdAt
      }))
    ];
    
    // Sort by timestamp and limit to 10 most recent
    activities.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
    
    res.json(activities.slice(0, 10));
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;