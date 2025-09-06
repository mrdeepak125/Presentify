import React, { useState } from 'react';
import Sidebar from '../components/Sidebar';
import Header from '../components/Header';
import EnhancedUserManagement from '../components/admin/EnhancedUserManagement';
import AttendanceManagement from '../components/admin/AttendanceManagement';
import Announcements from '../components/Announcements';
import TimetableManagement from '../components/admin/TimetableManagement';
import ChangePassword from '../components/ChangePassword';
import AdminStats from '../components/admin/AdminStats';

const AdminDashboard = () => {
  const [activeTab, setActiveTab] = useState('stats');

  const renderContent = () => {
    switch (activeTab) {
      case 'stats':
        return <AdminStats setActiveTab={setActiveTab} />;
      case 'users':
        return <EnhancedUserManagement />;
      case 'attendance':
        return <AttendanceManagement />;
      case 'announcements':
        return <Announcements userType="admin" />; // Pass userType prop
      case 'timetable':
        return <TimetableManagement />;
      case 'password':
        return <ChangePassword userType="admin" />;
      default:
        return <AdminStats setActiveTab={setActiveTab} />;
    }
  };

  return (
    <div className="flex h-screen bg-gray-100">
      <Sidebar 
        userType="admin" 
        activeTab={activeTab} 
        setActiveTab={setActiveTab} 
      />
      <div className="flex-1 flex flex-col overflow-hidden">
        <Header userType="admin" />
        <main className="flex-1 overflow-x-hidden overflow-y-auto p-6">
          {renderContent()}
        </main>
      </div>
    </div>
  );
};

export default AdminDashboard;