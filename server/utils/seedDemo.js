const bcrypt = require('bcryptjs');
const User = require('../models/User');
const Course = require('../models/Course');
const CourseRegistration = require('../models/CourseRegistration');
const Timetable = require('../models/Timetable');
const Attendance = require('../models/Attendance');
const Homework = require('../models/Homework');
const Exam = require('../models/Exam');
const ExamResult = require('../models/ExamResult');
const Leave = require('../models/Leave');
const FeeStructure = require('../models/FeeStructure');
const FeeRecord = require('../models/FeeRecord');
const Feedback = require('../models/Feedback');
const Announcement = require('../models/Announcement');

const seedDemoData = async (adminUserId = null) => {
  const passwordHash = await bcrypt.hash('demo1234', 10);

  let adminUser = adminUserId ? await User.findById(adminUserId) : await User.findOne({ role: 'admin' });
  if (!adminUser) {
    adminUser = await User.findOneAndUpdate(
      { email: 'admin@presentify.edu' },
      {
        $setOnInsert: {
          name: 'Dr. Arvind Deshmukh',
          email: 'admin@presentify.edu',
          password: passwordHash,
          role: 'admin',
          department: 'Administration',
          profile: { gender: 'male', uniqueId: 'ADM001' }
        }
      },
      { upsert: true, new: true }
    );
  }

  // Faculty
  const facultySpecs = [
    {
      name: 'Dr. Ananya Verma',
      email: 'ananya.verma@presentify.edu',
      department: 'Mathematics',
      maxWeeklyHours: 16,
      subjects: ['Mathematics', 'Discrete Mathematics'],
      experience: 9,
      uniqueId: 'FAC101'
    },
    {
      name: 'Prof. Vikram Mehta',
      email: 'vikram.mehta@presentify.edu',
      department: 'Computer Science',
      maxWeeklyHours: 18,
      subjects: ['Data Structures', 'DBMS'],
      experience: 7,
      uniqueId: 'FAC102'
    },
    {
      name: 'Dr. Priya Nair',
      email: 'priya.nair@presentify.edu',
      department: 'Computer Science',
      maxWeeklyHours: 16,
      subjects: ['Operating Systems', 'Artificial Intelligence'],
      experience: 11,
      uniqueId: 'FAC103'
    },
    {
      name: 'Prof. Rohan Kulkarni',
      email: 'rohan.kulkarni@presentify.edu',
      department: 'Computer Science',
      maxWeeklyHours: 18,
      subjects: ['Computer Networks', 'Software Engineering'],
      experience: 5,
      uniqueId: 'FAC104'
    }
  ];

  const teachers = [];
  for (const spec of facultySpecs) {
    const t = await User.findOneAndUpdate(
      { email: spec.email },
      {
        $setOnInsert: {
          name: spec.name,
          email: spec.email,
          password: passwordHash,
          role: 'teacher',
          department: spec.department,
          maxWeeklyHours: spec.maxWeeklyHours,
          profile: {
            gender: 'other',
            subjects: spec.subjects,
            experience: spec.experience,
            uniqueId: spec.uniqueId
          }
        }
      },
      { upsert: true, new: true }
    );
    teachers.push(t);
  }

  // Students (including Rahul Sharma in CSE-4A)
  const studentSpecs = [
    { name: 'Rahul Sharma', email: 'rahul.sharma@presentify.edu', class: 'CSE-4A', semester: 4, section: 'A', uniqueId: '24011' },
    { name: 'Aditi Patel', email: 'aditi.patel@presentify.edu', class: 'CSE-4A', semester: 4, section: 'A', uniqueId: '24012' },
    { name: 'Kabir Malhotra', email: 'kabir.malhotra@presentify.edu', class: 'CSE-4A', semester: 4, section: 'A', uniqueId: '24013' },
    { name: 'Sneha Reddy', email: 'sneha.reddy@presentify.edu', class: 'CSE-4A', semester: 4, section: 'A', uniqueId: '24014' },
    { name: 'Arjun Joshi', email: 'arjun.joshi@presentify.edu', class: 'CSE-4B', semester: 4, section: 'B', uniqueId: '24021' },
    { name: 'Meera Iyer', email: 'meera.iyer@presentify.edu', class: 'CSE-4B', semester: 4, section: 'B', uniqueId: '24022' }
  ];

  const students = [];
  for (const spec of studentSpecs) {
    const st = await User.findOneAndUpdate(
      { email: spec.email },
      {
        $setOnInsert: {
          name: spec.name,
          email: spec.email,
          password: passwordHash,
          role: 'student',
          class: spec.class,
          department: 'Computer Science',
          semester: spec.semester,
          section: spec.section,
          profile: {
            gender: 'other',
            uniqueId: spec.uniqueId
          }
        }
      },
      { upsert: true, new: true }
    );
    students.push(st);
  }

  // Courses
  const courseSpecs = [
    { code: 'MA401', title: 'Mathematics', department: 'Mathematics', semester: 4, credits: 4, type: 'Core', weeklyLectures: 5, teacherIdx: 0, sections: ['CSE-4A', 'CSE-4B'] },
    { code: 'CS402', title: 'Data Structures', department: 'Computer Science', semester: 4, credits: 4, type: 'Core', weeklyLectures: 5, teacherIdx: 1, sections: ['CSE-4A', 'CSE-4B'] },
    { code: 'CS403', title: 'Operating Systems', department: 'Computer Science', semester: 4, credits: 4, type: 'Core', weeklyLectures: 4, teacherIdx: 2, sections: ['CSE-4A', 'CSE-4B'] },
    { code: 'CS404', title: 'Computer Networks', department: 'Computer Science', semester: 4, credits: 3, type: 'Core', weeklyLectures: 4, teacherIdx: 3, sections: ['CSE-4A', 'CSE-4B'] },
    { code: 'CS405', title: 'Artificial Intelligence', department: 'Computer Science', semester: 4, credits: 3, type: 'Elective', weeklyLectures: 3, teacherIdx: 2, sections: ['CSE-4A', 'CSE-4B'] }
  ];

  const courses = [];
  for (const c of courseSpecs) {
    const doc = await Course.findOneAndUpdate(
      { code: c.code },
      {
        $setOnInsert: {
          code: c.code,
          title: c.title,
          department: c.department,
          semester: c.semester,
          credits: c.credits,
          type: c.type,
          weeklyLectures: c.weeklyLectures,
          assignedTeacher: teachers[c.teacherIdx]._id,
          sections: c.sections,
          createdBy: adminUser._id
        }
      },
      { upsert: true, new: true }
    );
    courses.push(doc);
  }

  // Course registration for Rahul & peers
  for (const st of students) {
    await CourseRegistration.findOneAndUpdate(
      { student: st._id, semester: 4 },
      {
        $setOnInsert: {
          student: st._id,
          semester: 4,
          class: st.class,
          courses: courses.map((c) => c._id),
          totalCredits: courses.reduce((s, c) => s + c.credits, 0),
          status: 'registered'
        }
      },
      { upsert: true }
    );
  }

  // Timetable for CSE-4A
  const existingTT = await Timetable.findOne({ class: 'CSE-4A' });
  if (!existingTT) {
    const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'].map((day) => ({
      day,
      periods: [
        { periodNumber: 1, startTime: '09:00', endTime: '10:00', subject: 'Data Structures', room: 'Room 201', teacher: teachers[1]._id },
        { periodNumber: 2, startTime: '10:00', endTime: '11:00', subject: 'Operating Systems', room: 'Room 201', teacher: teachers[2]._id },
        { periodNumber: 3, startTime: '11:00', endTime: '12:00', subject: 'Mathematics', room: 'Room 202', teacher: teachers[0]._id },
        { periodNumber: 4, startTime: '13:00', endTime: '14:00', subject: 'Computer Networks', room: 'CS Lab-1', teacher: teachers[3]._id }
      ]
    }));

    const effectiveFrom = new Date();
    effectiveFrom.setMonth(effectiveFrom.getMonth() - 1);
    const effectiveTo = new Date();
    effectiveTo.setMonth(effectiveTo.getMonth() + 4);

    await Timetable.create({
      class: 'CSE-4A',
      semester: 4,
      section: 'A',
      effectiveFrom,
      effectiveTo,
      days,
      generatedByAI: true,
      createdBy: adminUser._id
    });
  }

  // Attendance records if none exist for Rahul Sharma (creates realistic ~68% overall, ~61% Math, Period 3 dip)
  const rahul = students[0];
  const rahulAttCount = await Attendance.countDocuments({ student: rahul._id });
  if (rahulAttCount === 0) {
    const subjectsList = [
      { subject: 'Data Structures', periodNumber: 1, startTime: '09:00', endTime: '10:00', teacher: teachers[1]._id },
      { subject: 'Operating Systems', periodNumber: 2, startTime: '10:00', endTime: '11:00', teacher: teachers[2]._id },
      { subject: 'Mathematics', periodNumber: 3, startTime: '11:00', endTime: '12:00', teacher: teachers[0]._id },
      { subject: 'Computer Networks', periodNumber: 4, startTime: '13:00', endTime: '14:00', teacher: teachers[3]._id }
    ];

    const recordsToInsert = [];
    // Generate 14 class days back from yesterday
    let daysAdded = 0;
    let offset = 1;
    while (daysAdded < 14) {
      const dt = new Date();
      dt.setUTCDate(dt.getUTCDate() - offset);
      dt.setUTCHours(0, 0, 0, 0);
      offset += 1;
      if (dt.getUTCDay() === 0) continue; // skip Sunday

      subjectsList.forEach((sub, subIdx) => {
        // Skip half the sessions so total is ~28 sessions for Rahul (~19/28 = 67.9% -> 8 classes needed!)
        if ((daysAdded + subIdx) % 2 !== 0) return;

        // Rahul: Mathematics (period 3) low attendance, plus recent 4 absences in last 10 classes
        let rahulStatus = 'present';
        if (sub.subject === 'Mathematics' && daysAdded % 3 !== 0) {
          rahulStatus = 'absent';
        } else if (daysAdded <= 3 && subIdx === 1) {
          rahulStatus = 'absent';
        } else if (daysAdded === 6 && subIdx === 3) {
          rahulStatus = 'absent';
        }

        recordsToInsert.push({
          student: rahul._id,
          date: new Date(dt),
          subject: sub.subject,
          class: 'CSE-4A',
          periodNumber: sub.periodNumber,
          startTime: sub.startTime,
          endTime: sub.endTime,
          status: rahulStatus,
          markedBy: sub.teacher
        });

        // Other CSE-4A students (Aditi high ~92%, Kabir ~71%, Sneha ~85%) with Period 3 Math dip across class!
        students.slice(1, 4).forEach((st, stIdx) => {
          let stStatus = 'present';
          if (sub.periodNumber === 3 && sub.subject === 'Mathematics' && (daysAdded + stIdx) % 2 === 0) {
            stStatus = 'absent'; // creates Period 3 Mathematics low attendance pattern!
          } else if (stIdx === 1 && daysAdded % 4 === 0) {
            stStatus = 'absent';
          }
          recordsToInsert.push({
            student: st._id,
            date: new Date(dt),
            subject: sub.subject,
            class: 'CSE-4A',
            periodNumber: sub.periodNumber,
            startTime: sub.startTime,
            endTime: sub.endTime,
            status: stStatus,
            markedBy: sub.teacher
          });
        });
      });

      daysAdded += 1;
    }

    await Attendance.insertMany(recordsToInsert, { ordered: false }).catch(() => {});
  }

  // Homework (3 pending for Rahul Sharma)
  const hwCount = await Homework.countDocuments({ class: 'CSE-4A' });
  if (hwCount === 0) {
    const dueSoon = new Date();
    dueSoon.setDate(dueSoon.getDate() + 3);
    const duePast = new Date();
    duePast.setDate(duePast.getDate() - 2);

    const hws = await Homework.insertMany([
      {
        title: 'Linear Algebra Eigenvalue Problem Set',
        description: 'Solve exercises 4.1 through 4.4 and submit PDF proofs.',
        subject: 'Mathematics',
        dueDate: duePast,
        class: 'CSE-4A',
        assignedBy: teachers[0]._id,
        submissions: [{ student: students[1]._id, status: 'submitted', notes: 'Completed all proofs' }]
      },
      {
        title: 'AVL Tree Balancing Implementation',
        description: 'Implement insertion and rotation operations in C++/Java with test cases.',
        subject: 'Data Structures',
        dueDate: dueSoon,
        class: 'CSE-4A',
        assignedBy: teachers[1]._id,
        submissions: [
          { student: students[1]._id, status: 'submitted' },
          { student: students[3]._id, status: 'submitted' }
        ]
      },
      {
        title: 'CPU Scheduling Simulator Lab',
        description: 'Compare FCFS, SJF, and Round Robin turnaround time metrics.',
        subject: 'Operating Systems',
        dueDate: dueSoon,
        class: 'CSE-4A',
        assignedBy: teachers[2]._id,
        submissions: [{ student: students[1]._id, status: 'submitted' }]
      }
    ]);
    void hws;
  }

  // Exam & Results (Rahul ~58% average!)
  const examCount = await Exam.countDocuments({ class: 'CSE-4A' });
  if (examCount === 0) {
    const start = new Date();
    start.setDate(start.getDate() - 10);
    const end = new Date();
    end.setDate(end.getDate() - 5);

    const exam = await Exam.create({
      title: 'Mid-Semester Assessment 2026',
      examType: 'Midterm',
      class: 'CSE-4A',
      semester: 4,
      department: 'Computer Science',
      startDate: start,
      endDate: end,
      status: 'published',
      subjects: [
        { subjectName: 'Mathematics', subjectCode: 'MA401', maxMarks: 100, passingMarks: 40 },
        { subjectName: 'Data Structures', subjectCode: 'CS402', maxMarks: 100, passingMarks: 40 },
        { subjectName: 'Operating Systems', subjectCode: 'CS403', maxMarks: 100, passingMarks: 40 },
        { subjectName: 'Computer Networks', subjectCode: 'CS404', maxMarks: 100, passingMarks: 40 }
      ],
      createdBy: adminUser._id
    });

    const sampleScores = [
      { student: rahul, scores: [52, 60, 58, 62] }, // 232/400 = 58%
      { student: students[1], scores: [91, 88, 94, 87] }, // 90%
      { student: students[2], scores: [64, 68, 70, 62] }, // 66%
      { student: students[3], scores: [82, 85, 79, 86] }  // 83%
    ];

    for (const item of sampleScores) {
      const marks = exam.subjects.map((sub, idx) => {
        const sc = item.scores[idx];
        const grade = sc >= 90 ? 'A+' : sc >= 80 ? 'A' : sc >= 70 ? 'B+' : sc >= 60 ? 'B' : sc >= 50 ? 'C' : 'D';
        return {
          subjectName: sub.subjectName,
          obtainedMarks: sc,
          maxMarks: 100,
          passingMarks: 40,
          percentage: sc,
          grade,
          status: sc >= 40 ? 'Pass' : 'Fail'
        };
      });
      const totalObtained = marks.reduce((s, m) => s + m.obtainedMarks, 0);
      const pct = Number(((totalObtained / 400) * 100).toFixed(2));
      const overallGrade = pct >= 90 ? 'A+' : pct >= 80 ? 'A' : pct >= 70 ? 'B+' : pct >= 60 ? 'B' : pct >= 50 ? 'C' : 'D';

      await ExamResult.create({
        exam: exam._id,
        student: item.student._id,
        class: 'CSE-4A',
        marks,
        totalObtained,
        totalMax: 400,
        percentage: pct,
        grade: overallGrade,
        sgpa: Number((pct / 10).toFixed(2)),
        resultStatus: 'Pass',
        enteredBy: teachers[1]._id
      });
    }
  }

  // Leave Requests
  const leaveCount = await Leave.countDocuments();
  if (leaveCount === 0) {
    const d1 = new Date();
    d1.setDate(d1.getDate() + 2);
    const d2 = new Date();
    d2.setDate(d2.getDate() + 3);
    await Leave.create([
      {
        student: rahul._id,
        class: 'CSE-4A',
        leaveType: 'Medical',
        startDate: d1,
        endDate: d2,
        totalDays: 2,
        reason: 'Viral fever recovery — medical certificate attached at department office.',
        status: 'pending'
      },
      {
        student: students[1]._id,
        class: 'CSE-4A',
        leaveType: 'Academic/OD',
        startDate: d1,
        endDate: d1,
        totalDays: 1,
        reason: 'Representing college at Smart India Hackathon zonal round.',
        status: 'approved',
        reviewedBy: adminUser._id,
        reviewRemarks: 'Approved on duty.',
        reviewedAt: new Date(),
        attendanceSynced: true,
        syncedCount: 4
      }
    ]);
  }

  // Fee Structure & Records
  const feeCount = await FeeStructure.countDocuments();
  if (feeCount === 0) {
    const due = new Date();
    due.setDate(due.getDate() + 18);
    const fs = await FeeStructure.create({
      title: 'B.Tech CSE Semester 4 Academic Fee',
      semester: 4,
      class: 'CSE-4A',
      academicYear: '2026-27',
      tuitionFee: 45000,
      labFee: 6500,
      libraryFee: 2000,
      examFee: 2500,
      miscFee: 1500,
      totalAmount: 57500,
      dueDate: due,
      description: 'Includes tuition, high-performance computing lab access, digital library, and end-semester exam fee.',
      createdBy: adminUser._id
    });

    const cse4aStudents = students.filter((s) => s.class === 'CSE-4A');
    for (let i = 0; i < cse4aStudents.length; i += 1) {
      const st = cse4aStudents[i];
      const paidAmount = i === 0 ? 30000 : i === 1 ? 57500 : 0;
      const pendingAmount = 57500 - paidAmount;
      await FeeRecord.create({
        student: st._id,
        feeStructure: fs._id,
        class: 'CSE-4A',
        semester: 4,
        totalAmount: 57500,
        paidAmount,
        pendingAmount,
        dueDate: due,
        status: pendingAmount === 0 ? 'paid' : paidAmount > 0 ? 'partial' : 'pending',
        payments: paidAmount > 0
          ? [{
              receiptNo: `RCPT-2026-4010${i + 1}`,
              amount: paidAmount,
              method: 'UPI',
              transactionRef: `UPI2604${i + 1}982`,
              paidAt: new Date(),
              recordedBy: adminUser._id,
              note: i === 0 ? 'First installment' : 'Full semester payment'
            }]
          : []
      });
    }
  }

  // Feedback & Issue Reporting
  const fbCount = await Feedback.countDocuments();
  if (fbCount === 0) {
    await Feedback.insertMany([
      {
        submittedBy: rahul._id,
        submitterRole: 'student',
        category: 'Technical Issues',
        title: 'Projector flickering in Room 202 during Period 3',
        description: 'The HDMI projector in Room 202 loses signal every 10 minutes during Mathematics lecture.',
        targetRef: 'Room 202 Projector',
        priority: 'High',
        isAnonymous: false,
        status: 'In Progress',
        adminResponse: 'IT maintenance team assigned to replace HDMI splitter today.'
      },
      {
        submittedBy: students[2]._id,
        submitterRole: 'student',
        category: 'Timetable',
        title: 'Period 3 Mathematics slot clash with lab prep',
        description: 'Students coming from CS Lab block reach Period 3 Mathematics 10 minutes late.',
        targetRef: 'Period 3 Mathematics',
        priority: 'Medium',
        isAnonymous: true,
        status: 'Pending'
      },
      {
        submittedBy: students[1]._id,
        submitterRole: 'student',
        category: 'Infrastructure',
        title: 'High-speed Wi-Fi dead zone in Library 2nd Floor',
        description: 'Wi-Fi drops frequently near the quiet reading bays on floor 2.',
        targetRef: 'Library Wi-Fi',
        priority: 'Medium',
        isAnonymous: true,
        status: 'Resolved',
        adminResponse: 'Installed new Wi-Fi 6 access point in East reading wing.',
        resolvedAt: new Date()
      },
      {
        submittedBy: students[3]._id,
        submitterRole: 'student',
        category: 'Classroom',
        title: 'Room 202 AC cooling issue in afternoon',
        description: 'Ventilation feels low between 11 AM and 2 PM.',
        targetRef: 'Room 202',
        priority: 'Low',
        isAnonymous: false,
        status: 'Pending'
      }
    ]);
  }

  // Announcement
  const annCount = await Announcement.countDocuments();
  if (annCount === 0) {
    await Announcement.create({
      title: 'Mid-Semester Results & Recovery Mentoring Open',
      content: 'Students below 75% attendance are advised to consult their Attendance Recovery Planner and meet faculty mentors this week.',
      target: 'all',
      createdBy: adminUser._id
    });
  }

  return {
    message: 'Demo college dataset loaded successfully',
    credentials: {
      admin: 'admin@presentify.edu / demo1234',
      teacher: 'ananya.verma@presentify.edu / demo1234',
      student: 'rahul.sharma@presentify.edu / demo1234'
    }
  };
};

module.exports = seedDemoData;
