const express = require('express');
const Exam = require('../models/Exam');
const ExamResult = require('../models/ExamResult');
const User = require('../models/User');
const auth = require('../middleware/auth');
const { buildClassRegex } = require('../utils/feeSync');

const router = express.Router();

const calculateGrade = (pct) => {
  if (pct >= 90) return { grade: 'A+', points: 10 };
  if (pct >= 80) return { grade: 'A', points: 9 };
  if (pct >= 70) return { grade: 'B+', points: 8 };
  if (pct >= 60) return { grade: 'B', points: 7 };
  if (pct >= 50) return { grade: 'C', points: 6 };
  if (pct >= 40) return { grade: 'D', points: 5 };
  return { grade: 'F', points: 0 };
};

// Get all exams (filtered)
router.get('/', auth, async (req, res) => {
  try {
    const { class: className, status, semester } = req.query;
    const query = {};

    if (req.userRole === 'student') {
      if (req.user.class) query.class = buildClassRegex(req.user.class);
    } else {
      if (className) query.class = buildClassRegex(className);
    }
    if (status) query.status = status;
    if (semester) query.semester = Number(semester);

    const exams = await Exam.find(query)
      .populate('createdBy', 'name role')
      .sort({ startDate: -1 });

    res.json(exams);
  } catch (error) {
    console.error('Error fetching exams:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Create exam (Admin or Teacher)
router.post('/', auth, auth.requireRole('admin', 'teacher'), async (req, res) => {
  try {
    const {
      title,
      examType,
      class: className,
      semester,
      department,
      academicYear,
      startDate,
      endDate,
      status,
      subjects
    } = req.body;

    if (!title || !className || !startDate || !endDate || !subjects || !subjects.length) {
      return res.status(400).json({ message: 'Title, class, dates, and at least one subject are required' });
    }

    const exam = new Exam({
      title,
      examType: examType || 'Midterm',
      class: className.trim(),
      semester: semester ? Number(semester) : 1,
      department: department || 'Computer Science',
      academicYear: academicYear || '2026-27',
      startDate: new Date(startDate),
      endDate: new Date(endDate),
      status: status || 'scheduled',
      subjects,
      createdBy: req.userId
    });

    await exam.save();
    res.status(201).json(exam);
  } catch (error) {
    console.error('Error creating exam:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Update exam status
router.patch('/:id/status', auth, auth.requireRole('admin', 'teacher'), async (req, res) => {
  try {
    const { status } = req.body;
    if (!['scheduled', 'ongoing', 'published'].includes(status)) {
      return res.status(400).json({ message: 'Invalid exam status' });
    }
    const exam = await Exam.findByIdAndUpdate(
      req.params.id,
      { status },
      { new: true }
    );
    if (!exam) return res.status(404).json({ message: 'Exam not found' });
    res.json(exam);
  } catch (error) {
    console.error('Error updating exam status:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Delete exam
router.delete('/:id', auth, auth.requireRole('admin', 'teacher'), async (req, res) => {
  try {
    const exam = await Exam.findById(req.params.id);
    if (!exam) return res.status(404).json({ message: 'Exam not found' });

    await ExamResult.deleteMany({ exam: exam._id });
    await Exam.findByIdAndDelete(req.params.id);
    res.json({ message: 'Exam and associated results deleted successfully' });
  } catch (error) {
    console.error('Error deleting exam:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Enter / update student marks for an exam
router.post('/:id/results', auth, auth.requireRole('admin', 'teacher'), async (req, res) => {
  try {
    const exam = await Exam.findById(req.params.id);
    if (!exam) return res.status(404).json({ message: 'Exam not found' });

    const { studentId, marks, remarks } = req.body;
    if (!studentId || !Array.isArray(marks) || marks.length === 0) {
      return res.status(400).json({ message: 'Student ID and subject marks are required' });
    }

    const student = await User.findById(studentId);
    if (!student || student.role !== 'student') {
      return res.status(404).json({ message: 'Student not found' });
    }

    let totalObtained = 0;
    let totalMax = 0;
    let allPassed = true;
    let gradePointsSum = 0;

    const processedMarks = marks.map((m) => {
      const examSub = exam.subjects.find(
        (s) => s.subjectName.toLowerCase() === String(m.subjectName).toLowerCase()
      );
      const maxMarks = Number(m.maxMarks || examSub?.maxMarks || 100);
      const passingMarks = Number(m.passingMarks || examSub?.passingMarks || Math.round(maxMarks * 0.4));
      const obtainedMarks = Math.min(Math.max(Number(m.obtainedMarks || 0), 0), maxMarks);
      const pct = maxMarks > 0 ? Number(((obtainedMarks / maxMarks) * 100).toFixed(2)) : 0;
      const { grade, points } = calculateGrade(pct);
      const status = obtainedMarks >= passingMarks ? 'Pass' : 'Fail';

      if (status === 'Fail') allPassed = false;
      totalObtained += obtainedMarks;
      totalMax += maxMarks;
      gradePointsSum += points;

      return {
        subjectName: m.subjectName,
        obtainedMarks,
        maxMarks,
        passingMarks,
        percentage: pct,
        grade,
        status,
        remarks: m.remarks || ''
      };
    });

    const overallPercentage = totalMax > 0 ? Number(((totalObtained / totalMax) * 100).toFixed(2)) : 0;
    const overallGradeInfo = calculateGrade(overallPercentage);
    const sgpa = processedMarks.length > 0
      ? Number((gradePointsSum / processedMarks.length).toFixed(2))
      : 0;

    const result = await ExamResult.findOneAndUpdate(
      { exam: exam._id, student: studentId },
      {
        exam: exam._id,
        student: studentId,
        class: student.class || exam.class,
        marks: processedMarks,
        totalObtained,
        totalMax,
        percentage: overallPercentage,
        grade: allPassed ? overallGradeInfo.grade : 'F',
        sgpa: allPassed ? sgpa : 0,
        resultStatus: allPassed ? 'Pass' : 'Fail',
        remarks: remarks || '',
        enteredBy: req.userId
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    ).populate('student', 'name email class profile.uniqueId profile.photo');

    res.json(result);
  } catch (error) {
    console.error('Error saving exam result:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Get results for a specific exam (with analytics)
router.get('/:id/results', auth, async (req, res) => {
  try {
    const exam = await Exam.findById(req.params.id);
    if (!exam) return res.status(404).json({ message: 'Exam not found' });

    const query = { exam: exam._id };
    if (req.userRole === 'student') {
      query.student = req.userId;
    }

    const results = await ExamResult.find(query)
      .populate('student', 'name email class profile.uniqueId profile.photo department semester')
      .populate('enteredBy', 'name')
      .sort({ percentage: -1 });

    const passCount = results.filter((r) => r.resultStatus === 'Pass').length;
    const avgPercentage = results.length > 0
      ? Number((results.reduce((acc, r) => acc + r.percentage, 0) / results.length).toFixed(2))
      : 0;

    res.json({
      exam,
      results,
      summary: {
        totalAppeared: results.length,
        passCount,
        failCount: results.length - passCount,
        passRate: results.length > 0 ? Number(((passCount / results.length) * 100).toFixed(1)) : 0,
        avgPercentage,
        topScore: results.length > 0 ? results[0].percentage : 0
      }
    });
  } catch (error) {
    console.error('Error fetching exam results:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Student: Get all my exam results / report cards
router.get('/student/my-results', auth, async (req, res) => {
  try {
    const results = await ExamResult.find({ student: req.userId })
      .populate('exam', 'title examType class semester department academicYear startDate endDate status')
      .sort({ createdAt: -1 });

    const avgPercentage = results.length > 0
      ? Number((results.reduce((sum, r) => sum + r.percentage, 0) / results.length).toFixed(2))
      : 0;
    const avgSgpa = results.length > 0
      ? Number((results.reduce((sum, r) => sum + (r.sgpa || 0), 0) / results.length).toFixed(2))
      : 0;

    res.json({
      results,
      overview: {
        totalExams: results.length,
        passedExams: results.filter((r) => r.resultStatus === 'Pass').length,
        avgPercentage,
        cgpa: avgSgpa
      }
    });
  } catch (error) {
    console.error('Error fetching student results:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
