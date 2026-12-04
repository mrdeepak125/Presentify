import React, { useState } from 'react';
import Sidebar from '../components/Sidebar';
import { MENU_CONFIG } from '../constants/menuConfig';
import Header from '../components/Header';
import AuroraBackground from '../components/ui/AuroraBackground';
import { PageTransition } from '../components/ui/MotionPrimitives';
import AdminStats from '../components/admin/AdminStats';
import EnhancedUserManagement from '../components/admin/EnhancedUserManagement';
import AttendanceManagement from '../components/admin/AttendanceManagement';
import TeacherAttendanceManagement from '../components/admin/TeacherAttendanceManagement';
import Announcements from '../components/Announcements';
import TimetableManagement from '../components/admin/TimetableManagement';
import ChangePassword from '../components/ChangePassword';
import ExamResultManagement from '../components/features/ExamResultManagement';
import LeaveManagement from '../components/features/LeaveManagement';
import FeeManagement from '../components/features/FeeManagement';
import SalaryManagement from '../components/features/SalaryManagement';
import CourseManagement from '../components/features/CourseManagement';
import FacultyWorkloadManagement from '../components/features/FacultyWorkloadManagement';
import FeedbackIssueReporting from '../components/features/FeedbackIssueReporting';
import StudentRiskRadar from '../components/intelligence/StudentRiskRadar';
import ExplainableAttendanceAlerts from '../components/intelligence/ExplainableAttendanceAlerts';
import AttendanceTimetableIntelligence from '../components/intelligence/AttendanceTimetableIntelligence';
import AttendanceRecoveryPlanner from '../components/intelligence/AttendanceRecoveryPlanner';

const AdminDashboard = () => {
  const [activeTab, setActiveTab] = useState('stats');
  const [mobileOpen, setMobileOpen] = useState(false);

  const activeTitle =
    MENU_CONFIG.admin.flatMap((g) => g.items).find((i) => i.id === activeTab)?.label ||
    'Command Center';

  const renderContent = () => {
    switch (activeTab) {
      case 'stats':
        return <AdminStats setActiveTab={setActiveTab} />;
      case 'users':
        return <EnhancedUserManagement />;
      case 'courses':
        return <CourseManagement userType="admin" />;
      case 'workload':
        return <FacultyWorkloadManagement userType="admin" />;
      case 'timetable':
        return <TimetableManagement />;
      case 'attendance':
        return <AttendanceManagement />;
      case 'teacher-attendance':
        return <TeacherAttendanceManagement />;
      case 'leaves':
        return <LeaveManagement userType="admin" />;
      case 'exams':
        return <ExamResultManagement userType="admin" />;
      case 'fees':
        return <FeeManagement userType="admin" />;
      case 'salary':
        return <SalaryManagement userType="admin" />;
      case 'feedback':
        return <FeedbackIssueReporting userType="admin" />;
      case 'announcements':
        return <Announcements userType="admin" />;
      case 'risk':
        return <StudentRiskRadar />;
      case 'alerts':
        return <ExplainableAttendanceAlerts userType="admin" />;
      case 'intelligence':
        return <AttendanceTimetableIntelligence />;
      case 'recovery':
        return <AttendanceRecoveryPlanner userType="admin" />;
      case 'password':
        return <ChangePassword userType="admin" />;
      default:
        return <AdminStats setActiveTab={setActiveTab} />;
    }
  };

  return (
    <AuroraBackground className="flex h-screen overflow-hidden">
      <Sidebar
        userType="admin"
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        mobileOpen={mobileOpen}
        setMobileOpen={setMobileOpen}
      />
      <div className="flex flex-1 flex-col min-w-0 overflow-hidden">
        <Header
          userType="admin"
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

export default AdminDashboard;
