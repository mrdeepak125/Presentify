import React, { useState } from 'react';
import Sidebar from '../components/Sidebar';
import { MENU_CONFIG } from '../constants/menuConfig';
import Header from '../components/Header';
import AuroraBackground from '../components/ui/AuroraBackground';
import { PageTransition } from '../components/ui/MotionPrimitives';
import ClassAttendance from '../components/teacher/ClassAttendance';
import TeacherSelfAttendance from '../components/teacher/TeacherSelfAttendance';
import TeacherTimetable from '../components/teacher/TeacherTimetable';
import HomeworkSection from '../components/teacher/HomeworkSection';
import Announcements from '../components/Announcements';
import ChangePassword from '../components/ChangePassword';
import CourseManagement from '../components/features/CourseManagement';
import FacultyWorkloadManagement from '../components/features/FacultyWorkloadManagement';
import SalaryManagement from '../components/features/SalaryManagement';
import ExamResultManagement from '../components/features/ExamResultManagement';
import LeaveManagement from '../components/features/LeaveManagement';
import FeedbackIssueReporting from '../components/features/FeedbackIssueReporting';
import StudentRiskRadar from '../components/intelligence/StudentRiskRadar';
import ExplainableAttendanceAlerts from '../components/intelligence/ExplainableAttendanceAlerts';
import AttendanceTimetableIntelligence from '../components/intelligence/AttendanceTimetableIntelligence';

const TeacherDashboard = () => {
  const [activeTab, setActiveTab] = useState('attendance');
  const [mobileOpen, setMobileOpen] = useState(false);

  const activeTitle =
    MENU_CONFIG.teacher.flatMap((g) => g.items).find((i) => i.id === activeTab)?.label ||
    'Mark Attendance';

  const renderContent = () => {
    switch (activeTab) {
      case 'attendance':
        return <ClassAttendance />;
      case 'my-attendance':
        return <TeacherSelfAttendance />;
      case 'timetable':
        return <TeacherTimetable />;
      case 'homework':
        return <HomeworkSection />;
      case 'courses':
        return <CourseManagement userType="teacher" />;
      case 'workload':
        return <FacultyWorkloadManagement userType="teacher" />;
      case 'salary':
        return <SalaryManagement userType="teacher" />;
      case 'exams':
        return <ExamResultManagement userType="teacher" />;
      case 'leaves':
        return <LeaveManagement userType="teacher" />;
      case 'risk':
        return <StudentRiskRadar />;
      case 'alerts':
        return <ExplainableAttendanceAlerts userType="teacher" />;
      case 'intelligence':
        return <AttendanceTimetableIntelligence />;
      case 'feedback':
        return <FeedbackIssueReporting userType="teacher" />;
      case 'announcements':
        return <Announcements userType="teacher" />;
      case 'password':
        return <ChangePassword userType="teacher" />;
      default:
        return <ClassAttendance />;
    }
  };

  return (
    <AuroraBackground className="flex h-screen overflow-hidden">
      <Sidebar
        userType="teacher"
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        mobileOpen={mobileOpen}
        setMobileOpen={setMobileOpen}
      />
      <div className="flex flex-1 flex-col min-w-0 overflow-hidden">
        <Header
          userType="teacher"
          activeTitle={activeTitle}
          onOpenMobileNav={() => setMobileOpen(true)}
        />
        <main className="flex-1 overflow-y-auto px-4 py-6 pb-28 sm:px-6 lg:px-8 lg:pb-10">
          <div className="mx-auto max-w-7xl">
            <PageTransition activeKey={activeTab}>{renderContent()}</PageTransition>
          </div>
        </main>
      </div>
    </AuroraBackground>
  );
};

export default TeacherDashboard;
