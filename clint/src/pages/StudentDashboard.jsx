import React, { useState } from 'react';
import Sidebar from '../components/Sidebar';
import { MENU_CONFIG } from '../constants/menuConfig';
import Header from '../components/Header';
import AuroraBackground from '../components/ui/AuroraBackground';
import { PageTransition } from '../components/ui/MotionPrimitives';
import StudentOverview from '../components/student/StudentOverview';
import StudentTimetable from '../components/student/StudentTimetable';
import StudentAttendance from '../components/student/StudentAttendance';
import StudentHomework from '../components/student/StudentHomework';
import Announcements from '../components/Announcements';
import ChangePassword from '../components/ChangePassword';
import CourseManagement from '../components/features/CourseManagement';
import ExamResultManagement from '../components/features/ExamResultManagement';
import LeaveManagement from '../components/features/LeaveManagement';
import FeeManagement from '../components/features/FeeManagement';
import FeedbackIssueReporting from '../components/features/FeedbackIssueReporting';
import AttendanceRecoveryPlanner from '../components/intelligence/AttendanceRecoveryPlanner';
import ExplainableAttendanceAlerts from '../components/intelligence/ExplainableAttendanceAlerts';
import AttendanceTimetableIntelligence from '../components/intelligence/AttendanceTimetableIntelligence';

const StudentDashboard = () => {
  const [activeTab, setActiveTab] = useState('overview');
  const [mobileOpen, setMobileOpen] = useState(false);

  const activeTitle =
    MENU_CONFIG.student.flatMap((g) => g.items).find((i) => i.id === activeTab)?.label ||
    'Student Hub';

  const renderContent = () => {
    switch (activeTab) {
      case 'overview':
        return <StudentOverview setActiveTab={setActiveTab} />;
      case 'timetable':
        return <StudentTimetable />;
      case 'attendance':
        return <StudentAttendance setActiveTab={setActiveTab} />;
      case 'recovery':
        return <AttendanceRecoveryPlanner userType="student" />;
      case 'alerts':
        return <ExplainableAttendanceAlerts userType="student" />;
      case 'intelligence':
        return <AttendanceTimetableIntelligence />;
      case 'courses':
        return <CourseManagement userType="student" />;
      case 'homework':
        return <StudentHomework />;
      case 'exams':
        return <ExamResultManagement userType="student" />;
      case 'leaves':
        return <LeaveManagement userType="student" />;
      case 'fees':
        return <FeeManagement userType="student" />;
      case 'feedback':
        return <FeedbackIssueReporting userType="student" />;
      case 'announcements':
        return <Announcements userType="student" />;
      case 'password':
        return <ChangePassword userType="student" />;
      default:
        return <StudentOverview setActiveTab={setActiveTab} />;
    }
  };

  return (
    <AuroraBackground className="flex h-screen overflow-hidden">
      <Sidebar
        userType="student"
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        mobileOpen={mobileOpen}
        setMobileOpen={setMobileOpen}
      />
      <div className="flex flex-1 flex-col min-w-0 overflow-hidden">
        <Header
          userType="student"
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

export default StudentDashboard;
