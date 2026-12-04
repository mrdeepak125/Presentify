const express = require('express');
const User = require('../models/User');
const Timetable = require('../models/Timetable');
const Course = require('../models/Course');
const auth = require('../middleware/auth');

const router = express.Router();

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const parseDurationHours = (startTime, endTime) => {
  try {
    const [sh, sm] = String(startTime || '09:00').split(':').map(Number);
    const [eh, em] = String(endTime || '10:00').split(':').map(Number);
    const diff = (eh * 60 + em - (sh * 60 + sm)) / 60;
    return diff > 0 && diff <= 6 ? Number(diff.toFixed(2)) : 1;
  } catch {
    return 1;
  }
};

const computeWorkloadData = async (teacherIdFilter = null) => {
  const teacherQuery = { role: 'teacher', isActive: true };
  if (teacherIdFilter) teacherQuery._id = teacherIdFilter;

  const [teachers, timetables, courses] = await Promise.all([
    User.find(teacherQuery).select('-password').sort({ name: 1 }),
    Timetable.find().populate('days.periods.teacher', 'name email'),
    Course.find({ isActive: true }).populate('assignedTeacher', 'name email')
  ]);

  // Keep latest timetable per class so historical duplicates don't inflate workload
  const latestTimetableByClass = new Map();
  timetables.forEach((tt) => {
    const existing = latestTimetableByClass.get(tt.class);
    if (!existing || new Date(tt.createdAt) > new Date(existing.createdAt)) {
      latestTimetableByClass.set(tt.class, tt);
    }
  });
  const activeTimetables = Array.from(latestTimetableByClass.values());

  const workloadList = teachers.map((teacher) => {
    const tId = teacher._id.toString();
    const dayBreakdown = DAYS.reduce((acc, d) => ({ ...acc, [d]: 0 }), {});
    const assignedClasses = new Set();
    const assignedSubjects = new Set(teacher.profile?.subjects || []);
    const scheduleSlots = [];

    let scheduledLectures = 0;
    let scheduledHours = 0;

    activeTimetables.forEach((tt) => {
      tt.days.forEach((dayObj) => {
        dayObj.periods.forEach((period) => {
          const pTeacherId = period.teacher?._id?.toString() || period.teacher?.toString();
          if (pTeacherId === tId) {
            const hrs = parseDurationHours(period.startTime, period.endTime);
            scheduledLectures += 1;
            scheduledHours += hrs;
            dayBreakdown[dayObj.day] = (dayBreakdown[dayObj.day] || 0) + 1;
            assignedClasses.add(tt.class);
            assignedSubjects.add(period.subject);
            scheduleSlots.push({
              class: tt.class,
              day: dayObj.day,
              periodNumber: period.periodNumber || 1,
              startTime: period.startTime,
              endTime: period.endTime,
              subject: period.subject,
              room: period.room || 'Room 101'
            });
          }
        });
      });
    });

    const teacherCourses = courses.filter(
      (c) => c.assignedTeacher && c.assignedTeacher._id.toString() === tId
    );
    teacherCourses.forEach((c) => {
      assignedSubjects.add(c.title);
      (c.sections || []).forEach((s) => assignedClasses.add(s));
    });

    const courseWeeklyHours = teacherCourses.reduce((sum, c) => sum + (c.weeklyLectures || 0), 0);
    const effectiveHours = scheduledHours > 0 ? Number(scheduledHours.toFixed(1)) : courseWeeklyHours;
    const maxWeeklyHours = teacher.maxWeeklyHours || 18;
    const utilizationPercent = maxWeeklyHours > 0
      ? Math.round((effectiveHours / maxWeeklyHours) * 100)
      : 0;

    let loadStatus = 'Optimal';
    if (utilizationPercent > 100) loadStatus = 'Overloaded';
    else if (utilizationPercent < 55) loadStatus = 'Underloaded';

    return {
      teacher: {
        _id: teacher._id,
        name: teacher.name,
        email: teacher.email,
        department: teacher.department || 'Computer Science',
        experience: teacher.profile?.experience || 0,
        photo: teacher.profile?.photo || '',
        subjects: teacher.profile?.subjects || []
      },
      weeklyLectures: scheduledLectures > 0 ? scheduledLectures : courseWeeklyHours,
      scheduledLectures,
      scheduledHours: Number(scheduledHours.toFixed(1)),
      courseAllocatedHours: courseWeeklyHours,
      effectiveHours,
      maxWeeklyHours,
      utilizationPercent,
      loadStatus,
      assignedClasses: Array.from(assignedClasses),
      assignedSubjects: Array.from(assignedSubjects),
      coursesAssigned: teacherCourses.map((c) => ({
        _id: c._id,
        code: c.code,
        title: c.title,
        semester: c.semester,
        weeklyLectures: c.weeklyLectures,
        sections: c.sections
      })),
      dayBreakdown,
      scheduleSlots
    };
  });

  const avgUtilization = workloadList.length > 0
    ? Math.round(workloadList.reduce((s, w) => s + w.utilizationPercent, 0) / workloadList.length)
    : 0;

  return {
    teachers: workloadList,
    summary: {
      totalFaculty: workloadList.length,
      avgUtilization,
      overloadedCount: workloadList.filter((w) => w.loadStatus === 'Overloaded').length,
      optimalCount: workloadList.filter((w) => w.loadStatus === 'Optimal').length,
      underloadedCount: workloadList.filter((w) => w.loadStatus === 'Underloaded').length,
      totalWeeklyLectures: workloadList.reduce((s, w) => s + w.weeklyLectures, 0)
    }
  };
};

// Admin / Teacher: Get faculty workload distribution
router.get('/', auth, auth.requireRole('admin', 'teacher'), async (req, res) => {
  try {
    const data = await computeWorkloadData();
    res.json(data);
  } catch (error) {
    console.error('Error computing faculty workload:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Teacher: Get own workload
router.get('/my', auth, auth.requireRole('teacher'), async (req, res) => {
  try {
    const data = await computeWorkloadData(req.userId);
    res.json(data.teachers[0] || null);
  } catch (error) {
    console.error('Error computing personal workload:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Admin: Update teacher max weekly hours capacity / subjects
router.patch('/teacher/:id/target', auth, auth.requireRole('admin'), async (req, res) => {
  try {
    const { maxWeeklyHours, subjects, department } = req.body;
    const teacher = await User.findById(req.params.id);
    if (!teacher || teacher.role !== 'teacher') {
      return res.status(404).json({ message: 'Teacher not found' });
    }

    if (maxWeeklyHours !== undefined) {
      teacher.maxWeeklyHours = Math.max(1, Math.min(40, Number(maxWeeklyHours)));
    }
    if (subjects !== undefined) {
      teacher.profile.subjects = Array.isArray(subjects)
        ? subjects
        : String(subjects).split(',').map((s) => s.trim()).filter(Boolean);
    }
    if (department) {
      teacher.department = department.trim();
    }

    await teacher.save();
    res.json({ message: 'Faculty workload capacity updated', maxWeeklyHours: teacher.maxWeeklyHours });
  } catch (error) {
    console.error('Error updating workload target:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
