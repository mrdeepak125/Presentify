import React, { useState } from 'react';
import Sidebar from '../components/Sidebar';
import Header from '../components/Header';
import StudentTimetable from '../components/student/StudentTimetable';
import StudentAttendance from '../components/student/StudentAttendance';
import StudentHomework from '../components/student/StudentHomework';
import Announcements from '../components/Announcements';
import ChangePassword from '../components/ChangePassword';

const StudentDashboard = () => {
  const [activeTab, setActiveTab] = useState('timetable');

  const renderContent = () => {
    switch (activeTab) {
      case 'timetable':
        return <StudentTimetable />;
      case 'attendance':
        return <StudentAttendance />;
      case 'homework':
        return <StudentHomework />;
      case 'announcements':
        return <Announcements userType="student" />; // Pass userType prop
      case 'password':
        return <ChangePassword userType="student" />;
      default:
        return <StudentTimetable />;
    }
  };

  return (
    <div className="flex h-screen bg-gray-100">
      <Sidebar 
        userType="student" 
        activeTab={activeTab} 
        setActiveTab={setActiveTab} 
      />
      <div className="flex-1 flex flex-col overflow-hidden">
        <Header userType="student" />
        <main className="flex-1 overflow-x-hidden overflow-y-auto p-6">
          {renderContent()}
        </main>
      </div>
    </div>
  );
};

export default StudentDashboard;