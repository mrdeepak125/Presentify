import React, { useState } from 'react';
import Sidebar from '../components/Sidebar';
import Header from '../components/Header';
import ClassAttendance from '../components/teacher/ClassAttendance';
import TeacherTimetable from '../components/teacher/TeacherTimetable';
import HomeworkSection from '../components/teacher/HomeworkSection';
import Announcements from '../components/Announcements';
import ChangePassword from '../components/ChangePassword';

const TeacherDashboard = () => {
  const [activeTab, setActiveTab] = useState('attendance');

  const renderContent = () => {
    switch (activeTab) {
      case 'attendance':
        return <ClassAttendance />;
      case 'timetable':
        return <TeacherTimetable />;
      case 'homework':
        return <HomeworkSection />;
      case 'announcements':
        return <Announcements userType="teacher" />; // Pass userType prop
      case 'password':
        return <ChangePassword userType="teacher" />;
      default:
        return <ClassAttendance />;
    }
  };

  return (
    <div className="flex h-screen bg-gray-100">
      <Sidebar 
        userType="teacher" 
        activeTab={activeTab} 
        setActiveTab={setActiveTab} 
      />
      <div className="flex-1 flex flex-col overflow-hidden">
        <Header userType="teacher" />
        <main className="flex-1 overflow-x-hidden overflow-y-auto p-6">
          {renderContent()}
        </main>
      </div>
    </div>
  );
};

export default TeacherDashboard;