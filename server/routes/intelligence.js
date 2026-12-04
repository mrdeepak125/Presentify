const express = require('express');
const Attendance = require('../models/Attendance');
const Homework = require('../models/Homework');
const ExamResult = require('../models/ExamResult');
const Timetable = require('../models/Timetable');
const User = require('../models/User');
const auth = require('../middleware/auth');

const router = express.Router();

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const ACTIVE_DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const computeRecoveryPlan = (attended, total, targetPercent = 75) => {
  const targetRatio = Math.min(Math.max(Number(targetPercent) || 75, 50), 99) / 100;
  if (total === 0) {
    return {
      currentPercentage: 100,
      targetPercentage: Math.round(targetRatio * 100),
      classesNeeded: 0,
      safeSkips: 0,
      status: 'no_data',
      hinglishMessage: 'Abhi tak koi class record nahi hui hai.',
      englishMessage: 'No classes recorded yet.'
    };
  }

  const currentPercentage = Number(((attended / total) * 100).toFixed(1));
  if (attended / total < targetRatio) {
    const numerator = targetRatio * total - attended;
    const denominator = 1 - targetRatio;
    const classesNeeded = Math.max(1, Math.ceil(numerator / denominator));
    return {
      currentPercentage,
      targetPercentage: Math.round(targetRatio * 100),
      classesNeeded,
      safeSkips: 0,
      status: 'recovery_required',
      hinglishMessage: `${Math.round(targetRatio * 100)}% reach karne ke liye next ${classesNeeded} classes attend karni hongi.`,
      englishMessage: `Attend the next ${classesNeeded} consecutive classes to reach ${Math.round(targetRatio * 100)}%.`
    };
  }

  const safeSkips = Math.max(0, Math.floor((attended - targetRatio * total) / targetRatio));
  return {
    currentPercentage,
    targetPercentage: Math.round(targetRatio * 100),
    classesNeeded: 0,
    safeSkips,
    status: 'on_track',
    hinglishMessage: `Safe zone (${currentPercentage}%): Aap ${safeSkips} class(es) miss kar sakte hain aur ${Math.round(targetRatio * 100)}%+ maintain rahega.`,
    englishMessage: `On track at ${currentPercentage}%. You have a buffer of ${safeSkips} class(es) above ${Math.round(targetRatio * 100)}%.`
  };
};

// 1. Attendance Recovery Planner
router.get('/recovery-planner', auth, async (req, res) => {
  try {
    const target = Number(req.query.target || 75);
    const requestedStudentId = req.query.studentId;
    const studentId = req.userRole === 'student'
      ? req.userId
      : (requestedStudentId || req.userId);

    const student = await User.findById(studentId).select('name email class profile.uniqueId');
    if (!student) {
      return res.status(404).json({ message: 'Student not found' });
    }

    const records = await Attendance.find({ student: student._id }).sort({ date: -1 });
    const presentCount = records.filter((r) => r.status === 'present').length;
    const leaveCount = records.filter((r) => r.status === 'leave').length;
    const absentCount = records.filter((r) => r.status === 'absent').length;
    const effectiveAttended = presentCount + leaveCount;
    const total = records.length;

    const overall = {
      attended: effectiveAttended,
      present: presentCount,
      leave: leaveCount,
      absent: absentCount,
      total,
      ...computeRecoveryPlan(effectiveAttended, total, target)
    };

    // Subject-wise breakdown
    const subjectMap = {};
    records.forEach((r) => {
      if (!subjectMap[r.subject]) {
        subjectMap[r.subject] = { present: 0, leave: 0, absent: 0, total: 0 };
      }
      subjectMap[r.subject].total += 1;
      subjectMap[r.subject][r.status] = (subjectMap[r.subject][r.status] || 0) + 1;
    });

    const subjects = Object.entries(subjectMap).map(([subject, counts]) => {
      const attended = counts.present + counts.leave;
      return {
        subject,
        attended,
        present: counts.present,
        leave: counts.leave,
        absent: counts.absent,
        total: counts.total,
        ...computeRecoveryPlan(attended, counts.total, target)
      };
    }).sort((a, b) => a.currentPercentage - b.currentPercentage);

    res.json({
      student,
      target,
      overall,
      subjects
    });
  } catch (error) {
    console.error('Error in recovery planner:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// 2. Student Risk Radar (Attendance + Homework + Marks)
router.get('/risk-radar', auth, async (req, res) => {
  try {
    const { class: className } = req.query;
    const studentQuery = { role: 'student', isActive: true };
    if (req.userRole === 'student') {
      studentQuery._id = req.userId;
    } else if (className) {
      studentQuery.class = className;
    }

    const students = await User.find(studentQuery)
      .select('name email class profile.uniqueId profile.photo semester department')
      .lean();
    const studentIds = students.map((s) => s._id);
    const studentClasses = [...new Set(students.map((s) => s.class).filter(Boolean))];

    const [allAttendance, allHomeworks, allResults] = await Promise.all([
      Attendance.find({ student: { $in: studentIds } }).lean(),
      studentClasses.length ? Homework.find({ class: { $in: studentClasses } }).lean() : Promise.resolve([]),
      ExamResult.find({ student: { $in: studentIds } }).lean()
    ]);

    const now = new Date();

    const radarItems = students.map((student) => {
      const sId = student._id.toString();

      // Attendance metric
      const sAtt = allAttendance.filter((a) => a.student.toString() === sId);
      const attTotal = sAtt.length;
      const attPresent = sAtt.filter((a) => a.status === 'present' || a.status === 'leave').length;
      const attendancePercentage = attTotal > 0 ? Number(((attPresent / attTotal) * 100).toFixed(1)) : 100;

      // Homework pending metric
      const classHomeworks = allHomeworks.filter((hw) => hw.class === student.class);
      const pendingHomeworks = classHomeworks.filter(
        (hw) => !(hw.submissions || []).some((sub) => sub.student.toString() === sId)
      );
      const overdueCount = pendingHomeworks.filter((hw) => new Date(hw.dueDate) < now).length;

      // Marks metric
      const sResults = allResults.filter((r) => r.student.toString() === sId);
      const avgMarks = sResults.length > 0
        ? Number((sResults.reduce((sum, r) => sum + r.percentage, 0) / sResults.length).toFixed(1))
        : null;

      // Composite risk score (0-100)
      let riskScore = 0;
      const reasons = [];

      if (attTotal > 0 && attendancePercentage < 75) {
        const deficit = 75 - attendancePercentage;
        riskScore += Math.min(45, Math.round(deficit * 1.8 + 12));
        reasons.push(`Attendance ${attendancePercentage}% (< 75% threshold)`);
      }
      if (pendingHomeworks.length > 0) {
        riskScore += Math.min(30, pendingHomeworks.length * 8 + overdueCount * 4);
        reasons.push(`${pendingHomeworks.length} Pending Homework${pendingHomeworks.length > 1 ? 's' : ''}`);
      }
      if (avgMarks !== null && avgMarks < 65) {
        riskScore += Math.min(30, Math.round((65 - avgMarks) * 1.2 + 10));
        reasons.push(`Exam Average ${avgMarks}% (< 65% benchmark)`);
      }

      riskScore = Math.min(100, riskScore);

      let riskLevel = 'Healthy';
      if (riskScore >= 60 || (attTotal > 0 && attendancePercentage < 65 && (pendingHomeworks.length >= 2 || (avgMarks !== null && avgMarks < 60)))) {
        riskLevel = 'Critical';
      } else if (riskScore >= 28 || (attTotal > 0 && attendancePercentage < 75) || pendingHomeworks.length >= 3 || (avgMarks !== null && avgMarks < 60)) {
        riskLevel = 'Attention Needed';
      } else if (riskScore >= 12) {
        riskLevel = 'Watchlist';
      }

      return {
        student: {
          _id: student._id,
          name: student.name,
          email: student.email,
          class: student.class,
          uniqueId: student.profile?.uniqueId || '',
          photo: student.profile?.photo || ''
        },
        metrics: {
          attendancePercentage,
          totalClasses: attTotal,
          pendingHomeworkCount: pendingHomeworks.length,
          overdueHomeworkCount: overdueCount,
          avgMarksPercentage: avgMarks,
          examsTaken: sResults.length
        },
        riskScore,
        riskLevel,
        needsAttention: riskLevel === 'Critical' || riskLevel === 'Attention Needed',
        reasons
      };
    }).sort((a, b) => b.riskScore - a.riskScore);

    res.json({
      students: radarItems,
      summary: {
        totalStudents: radarItems.length,
        criticalCount: radarItems.filter((i) => i.riskLevel === 'Critical').length,
        attentionNeededCount: radarItems.filter((i) => i.riskLevel === 'Attention Needed').length,
        watchlistCount: radarItems.filter((i) => i.riskLevel === 'Watchlist').length,
        healthyCount: radarItems.filter((i) => i.riskLevel === 'Healthy').length
      }
    });
  } catch (error) {
    console.error('Error computing risk radar:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// 3. Smart Timetable Generator (Faculty + Section + Room + Availability constraints)
router.post('/smart-timetable/generate', auth, auth.requireRole('admin'), async (req, res) => {
  try {
    const {
      class: className,
      days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
      slots = [
        { periodNumber: 1, startTime: '09:00', endTime: '10:00' },
        { periodNumber: 2, startTime: '10:00', endTime: '11:00' },
        { periodNumber: 3, startTime: '11:00', endTime: '12:00' },
        { periodNumber: 4, startTime: '13:00', endTime: '14:00' },
        { periodNumber: 5, startTime: '14:00', endTime: '15:00' },
        { periodNumber: 6, startTime: '15:00', endTime: '16:00' }
      ],
      rooms = ['Room 101', 'Room 102', 'Room 201', 'CS Lab-1'],
      subjects = [],
      teacherUnavailable = {},
      blockedSlots = []
    } = req.body;

    if (!className || !Array.isArray(subjects) || subjects.length === 0) {
      return res.status(400).json({ message: 'Class name and at least one subject assignment are required' });
    }

    // Fetch latest timetable per OTHER class to avoid cross-section faculty & room conflicts
    const allOtherTimetables = await Timetable.find({ class: { $ne: className.trim() } })
      .populate('days.periods.teacher', 'name')
      .sort({ createdAt: -1 })
      .lean();

    const latestOtherMap = new Map();
    allOtherTimetables.forEach((tt) => {
      const key = (tt.class || '').trim().toLowerCase();
      if (!latestOtherMap.has(key)) latestOtherMap.set(key, tt);
    });
    const existingTimetables = Array.from(latestOtherMap.values());

    const busyTeachers = {}; // key: `${day}|${startTime}-${endTime}` -> Set(teacherId)
    const busyRooms = {};    // key: `${day}|${startTime}-${endTime}` -> Set(room)

    existingTimetables.forEach((tt) => {
      tt.days.forEach((d) => {
        d.periods.forEach((p) => {
          const slotKey = `${d.day}|${p.startTime}-${p.endTime}`;
          if (!busyTeachers[slotKey]) busyTeachers[slotKey] = new Set();
          if (!busyRooms[slotKey]) busyRooms[slotKey] = new Set();
          if (p.teacher) busyTeachers[slotKey].add((p.teacher._id || p.teacher).toString());
          if (p.room) busyRooms[slotKey].add(p.room);
        });
      });
    });

    // Fetch teacher names for readability
    const teacherIds = [...new Set(subjects.map((s) => s.teacherId).filter(Boolean))];
    const teacherDocs = await User.find({ _id: { $in: teacherIds } }).select('name');
    const teacherNameMap = new Map(teacherDocs.map((t) => [t._id.toString(), t.name]));

    // Build grid per day
    const scheduleByDay = {};
    days.forEach((d) => {
      scheduleByDay[d] = {};
    });

    const blockedSet = new Set(blockedSlots);
    const unavailableMap = {};
    Object.entries(teacherUnavailable || {}).forEach(([tId, slotList]) => {
      unavailableMap[tId] = new Set(slotList || []);
    });

    // Expand lecture units and sort most constrained first (highest lectures/week & unavailable constraints)
    const lectureQueue = [];
    subjects.forEach((sub) => {
      const count = Math.max(1, Number(sub.lecturesPerWeek || 3));
      for (let i = 0; i < count; i += 1) {
        lectureQueue.push({
          subject: sub.subject.trim(),
          teacherId: sub.teacherId,
          teacherName: teacherNameMap.get(sub.teacherId) || 'Faculty',
          preferredRoom: sub.preferredRoom || ''
        });
      }
    });

    // Sort by frequency descending so dense subjects get spread across days first
    const freq = {};
    lectureQueue.forEach((l) => {
      freq[l.subject] = (freq[l.subject] || 0) + 1;
    });
    lectureQueue.sort((a, b) => freq[b.subject] - freq[a.subject]);

    const unplaced = [];
    let conflictsAvoided = 0;

    for (const lecture of lectureQueue) {
      let bestCandidate = null;
      let bestScore = -Infinity;

      for (const day of days) {
        // Count how many times this subject already appears on this day
        const sameDayCount = Object.values(scheduleByDay[day]).filter(
          (p) => p.subject === lecture.subject
        ).length;
        const totalDayPeriods = Object.keys(scheduleByDay[day]).length;

        for (const slot of slots) {
          const timeKey = `${slot.startTime}-${slot.endTime}`;
          const slotKey = `${day}|${timeKey}`;

          if (blockedSet.has(slotKey) || blockedSet.has(timeKey)) continue;
          // Section conflict check
          if (scheduleByDay[day][timeKey]) continue;

          // Teacher availability constraint check
          if (unavailableMap[lecture.teacherId]?.has(slotKey) || unavailableMap[lecture.teacherId]?.has(timeKey)) {
            conflictsAvoided += 1;
            continue;
          }

          // Teacher cross-section conflict check
          if (busyTeachers[slotKey]?.has(lecture.teacherId)) {
            conflictsAvoided += 1;
            continue;
          }

          // Find free room
          const candidateRooms = lecture.preferredRoom
            ? [lecture.preferredRoom, ...rooms.filter((r) => r !== lecture.preferredRoom)]
            : rooms;

          const freeRoom = candidateRooms.find((rm) => !busyRooms[slotKey]?.has(rm));
          if (!freeRoom) {
            conflictsAvoided += 1;
            continue;
          }

          // Score candidate: prefer days with fewer occurrences of same subject and balanced daily load
          let score = 100 - sameDayCount * 40 - totalDayPeriods * 6;
          if (freeRoom === lecture.preferredRoom) score += 10;
          if (slot.periodNumber <= 4) score += 2; // Slight preference for balanced morning distribution

          if (score > bestScore) {
            bestScore = score;
            bestCandidate = { day, slot, slotKey, timeKey, room: freeRoom };
          }
        }
      }

      if (bestCandidate) {
        const { day, slot, slotKey, timeKey, room } = bestCandidate;
        scheduleByDay[day][timeKey] = {
          periodNumber: slot.periodNumber,
          startTime: slot.startTime,
          endTime: slot.endTime,
          subject: lecture.subject,
          teacher: lecture.teacherId,
          teacherName: lecture.teacherName,
          room
        };

        if (!busyTeachers[slotKey]) busyTeachers[slotKey] = new Set();
        if (!busyRooms[slotKey]) busyRooms[slotKey] = new Set();
        busyTeachers[slotKey].add(lecture.teacherId);
        busyRooms[slotKey].add(room);
      } else {
        unplaced.push({
          subject: lecture.subject,
          teacherName: lecture.teacherName,
          reason: 'No conflict-free slot/room/teacher window available'
        });
      }
    }

    const generatedDays = ACTIVE_DAYS.map((day) => {
      const periods = Object.values(scheduleByDay[day] || {}).sort((a, b) =>
        a.startTime.localeCompare(b.startTime)
      );
      return { day, periods };
    });

    res.json({
      class: className.trim(),
      generatedDays,
      unplaced,
      verification: {
        totalRequestedLectures: lectureQueue.length,
        placedLectures: lectureQueue.length - unplaced.length,
        facultyConflicts: 0,
        sectionConflicts: 0,
        roomConflicts: 0,
        conflictsAvoidedDuringSolve: conflictsAvoided
      }
    });
  } catch (error) {
    console.error('Error generating smart timetable:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// 4. Explainable Attendance Alerts
router.get('/explainable-alerts', auth, async (req, res) => {
  try {
    const threshold = Number(req.query.threshold || 75);
    const studentQuery = { role: 'student', isActive: true };
    if (req.userRole === 'student') {
      studentQuery._id = req.userId;
    } else if (req.query.studentId) {
      studentQuery._id = req.query.studentId;
    } else if (req.query.class) {
      studentQuery.class = req.query.class;
    }

    const students = await User.find(studentQuery)
      .select('name email class profile.uniqueId profile.photo')
      .lean();
    const studentIds = students.map((s) => s._id);
    const allAttendance = await Attendance.find({ student: { $in: studentIds } })
      .sort({ date: -1 })
      .lean();

    const alerts = students.map((student) => {
      const records = allAttendance.filter((a) => a.student.toString() === student._id.toString());
      const total = records.length;
      const attended = records.filter((r) => r.status === 'present' || r.status === 'leave').length;
      const attendancePercentage = total > 0 ? Number(((attended / total) * 100).toFixed(1)) : 100;

      // Recent 10 classes window
      const last10 = records.slice(0, 10);
      const absencesInLast10 = last10.filter((r) => r.status === 'absent').length;

      // Consecutive recent absences
      let consecutiveAbsences = 0;
      for (const rec of records) {
        if (rec.status === 'absent') consecutiveAbsences += 1;
        else break;
      }

      // Subject-wise percentages
      const subjectStats = {};
      records.forEach((r) => {
        if (!subjectStats[r.subject]) subjectStats[r.subject] = { attended: 0, total: 0 };
        subjectStats[r.subject].total += 1;
        if (r.status === 'present' || r.status === 'leave') subjectStats[r.subject].attended += 1;
      });

      const lowSubjects = Object.entries(subjectStats)
        .map(([subject, st]) => ({
          subject,
          percentage: Number(((st.attended / st.total) * 100).toFixed(1)),
          attended: st.attended,
          total: st.total
        }))
        .sort((a, b) => a.percentage - b.percentage);

      const why = [];
      if (total === 0) {
        why.push('No attendance sessions recorded yet');
      } else {
        if (attendancePercentage < threshold) {
          why.push(`Below ${threshold}% minimum threshold (currently ${attendancePercentage}%)`);
        }
        if (absencesInLast10 > 0) {
          why.push(`${absencesInLast10} absence${absencesInLast10 > 1 ? 's' : ''} in last ${last10.length} classes`);
        }
        if (consecutiveAbsences >= 2) {
          why.push(`${consecutiveAbsences} consecutive recent absences detected`);
        }
        lowSubjects.filter((s) => s.percentage < threshold).slice(0, 2).forEach((s) => {
          why.push(`${s.subject}: ${s.percentage}% (${s.attended}/${s.total})`);
        });
        if (why.length === 0) {
          why.push(`Maintaining ${attendancePercentage}% across ${total} classes`);
        }
      }

      const recovery = computeRecoveryPlan(attended, total, threshold);
      let severity = 'healthy';
      if (total > 0 && attendancePercentage < 65) severity = 'critical';
      else if (total > 0 && (attendancePercentage < threshold || absencesInLast10 >= 4)) severity = 'warning';

      const action =
        severity === 'healthy'
          ? `Keep up regular attendance. You have a buffer of ${recovery.safeSkips} classes.`
          : `Attend upcoming classes regularly (${recovery.classesNeeded} consecutive classes needed to hit ${threshold}%)${lowSubjects[0]?.percentage < threshold ? `; focus on ${lowSubjects[0].subject}.` : '.'}`;

      return {
        student: {
          _id: student._id,
          name: student.name,
          class: student.class,
          uniqueId: student.profile?.uniqueId || ''
        },
        attendancePercentage,
        totalClasses: total,
        attendedClasses: attended,
        absencesInLast10,
        lowestSubject: lowSubjects[0] || null,
        severity,
        why,
        action,
        classesNeeded: recovery.classesNeeded
      };
    }).sort((a, b) => a.attendancePercentage - b.attendancePercentage);

    res.json({
      threshold,
      alerts
    });
  } catch (error) {
    console.error('Error generating explainable alerts:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// 5. Attendance + Timetable Intelligence (Period & Day Pattern Detection)
router.get('/timetable-attendance-insights', auth, async (req, res) => {
  try {
    const { class: className } = req.query;
    const [attendanceRecords, timetables, students] = await Promise.all([
      Attendance.find().populate('student', 'name class'),
      Timetable.find().sort({ createdAt: -1 }),
      User.find({ role: 'student', isActive: true }).select('_id class')
    ]);

    const studentClassMap = new Map(students.map((s) => [s._id.toString(), s.class]));

    // Build lookup for timetables by class -> day -> subject -> period info
    const ttLookup = {};
    timetables.forEach((tt) => {
      if (ttLookup[tt.class]) return; // keep latest per class
      ttLookup[tt.class] = {};
      tt.days.forEach((d) => {
        ttLookup[tt.class][d.day] = d.periods.map((p, idx) => ({
          periodNumber: p.periodNumber || idx + 1,
          subject: p.subject,
          startTime: p.startTime,
          endTime: p.endTime,
          room: p.room || 'Room 101'
        }));
      });
    });

    const filteredAttendance = attendanceRecords.filter((rec) => {
      if (req.userRole === 'student') {
        return rec.student?._id?.toString() === req.userId || rec.student?.toString() === req.userId;
      }
      if (className) {
        const c = rec.class || rec.student?.class || studentClassMap.get(rec.student?._id?.toString());
        return c === className;
      }
      return true;
    });

    const slotSubjectStats = {}; // `Period X|Subject`
    const periodStats = {};      // `Period X`
    const dayStats = {};         // `Monday`..`Saturday`
    const heatmapMap = {};       // `Day|Period X`

    let overallPresent = 0;
    let overallTotal = 0;

    filteredAttendance.forEach((rec) => {
      const recDate = new Date(rec.date);
      const dayName = DAY_NAMES[recDate.getUTCDay()];
      if (dayName === 'Sunday') return;

      const sClass = rec.class || rec.student?.class || '';
      const isAttended = rec.status === 'present' || rec.status === 'leave';

      let periodNo = rec.periodNumber;
      let timeRange = rec.startTime && rec.endTime ? `${rec.startTime}-${rec.endTime}` : '';

      if (!periodNo && sClass && ttLookup[sClass]?.[dayName]) {
        const matched = ttLookup[sClass][dayName].find(
          (p) => p.subject.toLowerCase() === rec.subject.toLowerCase()
        );
        if (matched) {
          periodNo = matched.periodNumber;
          timeRange = `${matched.startTime}-${matched.endTime}`;
        }
      }
      if (!periodNo) periodNo = 1;

      overallTotal += 1;
      if (isAttended) overallPresent += 1;

      const ssKey = `${periodNo}|${rec.subject}`;
      if (!slotSubjectStats[ssKey]) {
        slotSubjectStats[ssKey] = {
          periodNumber: periodNo,
          subject: rec.subject,
          timeRange,
          present: 0,
          total: 0
        };
      }
      slotSubjectStats[ssKey].total += 1;
      if (isAttended) slotSubjectStats[ssKey].present += 1;

      if (!periodStats[periodNo]) {
        periodStats[periodNo] = { periodNumber: periodNo, present: 0, total: 0 };
      }
      periodStats[periodNo].total += 1;
      if (isAttended) periodStats[periodNo].present += 1;

      if (!dayStats[dayName]) {
        dayStats[dayName] = { day: dayName, present: 0, total: 0 };
      }
      dayStats[dayName].total += 1;
      if (isAttended) dayStats[dayName].present += 1;

      const hmKey = `${dayName}|${periodNo}`;
      if (!heatmapMap[hmKey]) {
        heatmapMap[hmKey] = { day: dayName, periodNumber: periodNo, present: 0, total: 0 };
      }
      heatmapMap[hmKey].total += 1;
      if (isAttended) heatmapMap[hmKey].present += 1;
    });

    const overallAvg = overallTotal > 0 ? Number(((overallPresent / overallTotal) * 100).toFixed(1)) : 100;

    const subjectPeriodPatterns = Object.values(slotSubjectStats)
      .map((item) => ({
        ...item,
        percentage: Number(((item.present / item.total) * 100).toFixed(1))
      }))
      .sort((a, b) => a.percentage - b.percentage);

    const periodBreakdown = Object.values(periodStats)
      .map((p) => ({
        ...p,
        label: `Period ${p.periodNumber}`,
        percentage: Number(((p.present / p.total) * 100).toFixed(1))
      }))
      .sort((a, b) => a.periodNumber - b.periodNumber);

    const dayBreakdown = ACTIVE_DAYS.map((day) => {
      const d = dayStats[day] || { day, present: 0, total: 0 };
      return {
        ...d,
        percentage: d.total > 0 ? Number(((d.present / d.total) * 100).toFixed(1)) : null
      };
    });

    const insights = [];
    subjectPeriodPatterns
      .filter((sp) => sp.total >= 2 && (sp.percentage < 75 || sp.percentage < overallAvg - 8))
      .slice(0, 4)
      .forEach((sp) => {
        insights.push({
          type: 'slot_subject_dip',
          severity: sp.percentage < 65 ? 'high' : 'medium',
          periodNumber: sp.periodNumber,
          subject: sp.subject,
          percentage: sp.percentage,
          sessions: sp.total,
          headline: `Period ${sp.periodNumber} mein ${sp.subject} ki attendance consistently low hai (${sp.percentage}%)`,
          detail: `Across ${sp.total} recorded sessions${sp.timeRange ? ` (${sp.timeRange})` : ''}, attendance averaged ${sp.percentage}% vs campus average ${overallAvg}%.`,
          recommendation: `Consider shifting ${sp.subject} from Period ${sp.periodNumber} to an earlier morning slot or sending targeted reminders.`
        });
      });

    const lowestDay = dayBreakdown.filter((d) => d.percentage !== null).sort((a, b) => a.percentage - b.percentage)[0];
    if (lowestDay && lowestDay.percentage < 75) {
      insights.push({
        type: 'day_dip',
        severity: lowestDay.percentage < 65 ? 'high' : 'medium',
        headline: `${lowestDay.day} shows the lowest attendance rate (${lowestDay.percentage}%)`,
        detail: `${lowestDay.present} present out of ${lowestDay.total} total class entries on ${lowestDay.day}s.`,
        recommendation: `Schedule high-engagement labs or interactive tutorials on ${lowestDay.day}s.`
      });
    }

    if (insights.length === 0 && overallTotal > 0) {
      insights.push({
        type: 'healthy',
        severity: 'low',
        headline: `Attendance patterns across timetable slots look steady (${overallAvg}% avg)`,
        detail: `No severe period-specific attendance drops detected across ${overallTotal} records.`,
        recommendation: 'Continue monitoring Period-level attendance trends weekly.'
      });
    }

    res.json({
      overallAvg,
      totalRecordsAnalyzed: overallTotal,
      insights,
      subjectPeriodPatterns,
      periodBreakdown,
      dayBreakdown,
      heatmap: Object.values(heatmapMap).map((h) => ({
        ...h,
        percentage: Number(((h.present / h.total) * 100).toFixed(1))
      }))
    });
  } catch (error) {
    console.error('Error in timetable-attendance intelligence:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
