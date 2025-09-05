import React from 'react';

const Sidebar = ({ userType, activeTab, setActiveTab }) => {
  const adminMenuItems = [
    { id: 'stats', label: 'Dashboard', icon: '📊' },
    { id: 'users', label: 'User Management', icon: '👥' },
    { id: 'attendance', label: 'Attendance', icon: '✓' },
    { id: 'announcements', label: 'Announcements', icon: '📢' },
    { id: 'timetable', label: 'Timetable', icon: '📅' },
    { id: 'password', label: 'Change Password', icon: '🔒' }
  ];

  const teacherMenuItems = [
    { id: 'attendance', label: 'Mark Attendance', icon: '✓' },
    { id: 'timetable', label: 'Timetable', icon: '📅' },
    { id: 'homework', label: 'Homework', icon: '📚' },
    { id: 'announcements', label: 'Announcements', icon: '📢' },
    { id: 'password', label: 'Change Password', icon: '🔒' }
  ];

  const studentMenuItems = [
    { id: 'timetable', label: 'My Timetable', icon: '📅' },
    { id: 'attendance', label: 'My Attendance', icon: '📊' },
    { id: 'homework', label: 'Homework', icon: '📚' },
    { id: 'announcements', label: 'Announcements', icon: '📢' },
    { id: 'password', label: 'Change Password', icon: '🔒' }
  ];

  const menuItems = userType === 'admin' 
    ? adminMenuItems 
    : userType === 'teacher' 
      ? teacherMenuItems 
      : studentMenuItems;

  return (
    <div className="w-64 bg-blue-800 text-white h-full">
      <div className="p-5 text-xl font-bold border-b border-blue-700">
        {userType === 'admin' ? 'Admin Portal' : userType === 'teacher' ? 'Teacher Portal' : 'Student Portal'}
      </div>
      <nav className="p-4">
        <ul className="space-y-2">
          {menuItems.map((item) => (
            <li key={item.id}>
              <button
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center p-3 rounded-lg transition-colors ${
                  activeTab === item.id ? 'bg-blue-700 text-white' : 'text-blue-100 hover:bg-blue-700'
                }`}
              >
                <span className="mr-3 text-lg">{item.icon}</span>
                <span>{item.label}</span>
              </button>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
};

export default Sidebar;