const express = require('express');
const Course = require('../models/Course');
const CourseRegistration = require('../models/CourseRegistration');
const auth = require('../middleware/auth');

const router = express.Router();

// Get all courses with enrollment counts
router.get('/', auth, async (req, res) => {
  try {
    const { semester, department, section, type } = req.query;
    const query = {};
    if (semester) query.semester = Number(semester);
    if (department) query.department = department;
    if (type) query.type = type;
    if (section) query.sections = section;

    const [courses, registrations] = await Promise.all([
      Course.find(query)
        .populate('assignedTeacher', 'name email profile.subjects')
        .sort({ semester: 1, code: 1 })
        .lean(),
      CourseRegistration.find().select('courses').lean()
    ]);

    const enrollmentMap = {};
    registrations.forEach((reg) => {
      reg.courses.forEach((cid) => {
        const key = cid.toString();
        enrollmentMap[key] = (enrollmentMap[key] || 0) + 1;
      });
    });

    const enriched = courses.map((c) => ({
      ...c,
      enrolledCount: enrollmentMap[c._id.toString()] || 0
    }));

    res.json(enriched);
  } catch (error) {
    console.error('Error fetching courses:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Admin: Create course
router.post('/', auth, auth.requireRole('admin'), async (req, res) => {
  try {
    const {
      code,
      title,
      department,
      semester,
      credits,
      type,
      weeklyLectures,
      assignedTeacher,
      sections,
      maxSeats,
      description
    } = req.body;

    if (!code || !title || !semester) {
      return res.status(400).json({ message: 'Course code, title, and semester are required' });
    }

    const existing = await Course.findOne({ code: code.trim().toUpperCase() });
    if (existing) {
      return res.status(400).json({ message: 'Course code already exists' });
    }

    const parsedSections = Array.isArray(sections)
      ? sections
      : String(sections || '')
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);

    const course = new Course({
      code: code.trim().toUpperCase(),
      title: title.trim(),
      department: department || 'Computer Science',
      semester: Number(semester),
      credits: Number(credits || 4),
      type: type || 'Core',
      weeklyLectures: Number(weeklyLectures || 4),
      assignedTeacher: assignedTeacher || null,
      sections: parsedSections,
      maxSeats: Number(maxSeats || 60),
      description: description || '',
      createdBy: req.userId
    });

    await course.save();
    const populated = await Course.findById(course._id).populate('assignedTeacher', 'name email');
    res.status(201).json(populated);
  } catch (error) {
    console.error('Error creating course:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Admin: Update course / assign faculty & sections
router.put('/:id', auth, auth.requireRole('admin'), async (req, res) => {
  try {
    const updates = { ...req.body };
    if (updates.sections && typeof updates.sections === 'string') {
      updates.sections = updates.sections.split(',').map((s) => s.trim()).filter(Boolean);
    }
    if (updates.assignedTeacher === '') {
      updates.assignedTeacher = null;
    }

    const course = await Course.findByIdAndUpdate(req.params.id, updates, { new: true })
      .populate('assignedTeacher', 'name email');

    if (!course) return res.status(404).json({ message: 'Course not found' });
    res.json(course);
  } catch (error) {
    console.error('Error updating course:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Admin: Delete course
router.delete('/:id', auth, auth.requireRole('admin'), async (req, res) => {
  try {
    const course = await Course.findByIdAndDelete(req.params.id);
    if (!course) return res.status(404).json({ message: 'Course not found' });
    res.json({ message: 'Course deleted successfully' });
  } catch (error) {
    console.error('Error deleting course:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Student: Get my registration & semester offerings
router.get('/my-registration', auth, auth.requireRole('student'), async (req, res) => {
  try {
    const semester = Number(req.query.semester || req.user.semester || 1);
    const [registration, availableCourses] = await Promise.all([
      CourseRegistration.findOne({
        student: req.userId,
        semester
      }).populate({
        path: 'courses',
        populate: { path: 'assignedTeacher', select: 'name email' }
      }),
      Course.find({
        isActive: true,
        $or: [{ semester }, { sections: req.user.class }]
      })
        .populate('assignedTeacher', 'name email')
        .sort({ type: 1, code: 1 })
    ]);

    res.json({
      semester,
      studentClass: req.user.class,
      registration,
      availableCourses
    });
  } catch (error) {
    console.error('Error fetching course registration:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Student: Register / update semester subjects
router.post('/register', auth, auth.requireRole('student'), async (req, res) => {
  try {
    const { semester, courseIds, academicYear } = req.body;
    const sem = Number(semester || req.user.semester || 1);

    if (!Array.isArray(courseIds) || courseIds.length === 0) {
      return res.status(400).json({ message: 'Please select at least one subject to register' });
    }

    const courses = await Course.find({ _id: { $in: courseIds }, isActive: true });
    if (courses.length === 0) {
      return res.status(400).json({ message: 'No valid active courses selected' });
    }

    const totalCredits = courses.reduce((sum, c) => sum + (c.credits || 0), 0);

    const registration = await CourseRegistration.findOneAndUpdate(
      { student: req.userId, semester: sem },
      {
        student: req.userId,
        semester: sem,
        class: req.user.class || '',
        academicYear: academicYear || '2026-27',
        courses: courses.map((c) => c._id),
        totalCredits,
        status: 'registered'
      },
      { upsert: true, new: true }
    ).populate({
      path: 'courses',
      populate: { path: 'assignedTeacher', select: 'name email' }
    });

    res.json({
      message: 'Course registration updated successfully',
      registration
    });
  } catch (error) {
    console.error('Error registering courses:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Admin/Teacher: View all student registrations
router.get('/registrations', auth, auth.requireRole('admin', 'teacher'), async (req, res) => {
  try {
    const registrations = await CourseRegistration.find()
      .populate('student', 'name email class profile.uniqueId semester')
      .populate('courses', 'code title credits type')
      .sort({ updatedAt: -1 })
      .lean();
    res.json(registrations);
  } catch (error) {
    console.error('Error fetching registrations:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Admin: Approve or lock a student course registration
router.patch('/registrations/:id/status', auth, auth.requireRole('admin'), async (req, res) => {
  try {
    const { status } = req.body || {};
    if (!['registered', 'approved', 'locked'].includes(status)) {
      return res.status(400).json({ message: 'Invalid registration status' });
    }
    const updated = await CourseRegistration.findByIdAndUpdate(
      req.params.id,
      { status },
      { new: true }
    );
    if (!updated) return res.status(404).json({ message: 'Registration not found' });
    res.json(updated);
  } catch (error) {
    console.error('Error updating registration status:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
