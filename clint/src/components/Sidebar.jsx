import React, { useState, useEffect } from 'react';
import { 
  FaChartBar, 
  FaUsers, 
  FaCheckCircle, 
  FaBullhorn, 
  FaCalendarAlt,
  FaKey,
  FaBook,
  FaBars,
  FaChevronLeft,
  FaChevronRight
} from 'react-icons/fa';

const Sidebar = ({ userType, activeTab, setActiveTab }) => {
  const [isExpanded, setIsExpanded] = useState(true);
  const [isMobile, setIsMobile] = useState(false);

  const adminMenuItems = [
    { id: 'stats', label: 'Dashboard', icon: <FaChartBar className="text-lg" /> },
    { id: 'users', label: 'User Management', icon: <FaUsers className="text-lg" /> },
    { id: 'attendance', label: 'Attendance', icon: <FaCheckCircle className="text-lg" /> },
    { id: 'announcements', label: 'Announcements', icon: <FaBullhorn className="text-lg" /> },
    { id: 'timetable', label: 'Timetable', icon: <FaCalendarAlt className="text-lg" /> },
    { id: 'password', label: 'Change Password', icon: <FaKey className="text-lg" /> }
  ];

  const teacherMenuItems = [
    { id: 'attendance', label: 'Mark Attendance', icon: <FaCheckCircle className="text-lg" /> },
    { id: 'timetable', label: 'Timetable', icon: <FaCalendarAlt className="text-lg" /> },
    { id: 'homework', label: 'Homework', icon: <FaBook className="text-lg" /> },
    { id: 'announcements', label: 'Announcements', icon: <FaBullhorn className="text-lg" /> },
    { id: 'password', label: 'Change Password', icon: <FaKey className="text-lg" /> }
  ];

  const studentMenuItems = [
    { id: 'timetable', label: 'My Timetable', icon: <FaCalendarAlt className="text-lg" /> },
    { id: 'attendance', label: 'My Attendance', icon: <FaChartBar className="text-lg" /> },
    { id: 'homework', label: 'Homework', icon: <FaBook className="text-lg" /> },
    { id: 'announcements', label: 'Announcements', icon: <FaBullhorn className="text-lg" /> },
    { id: 'password', label: 'Change Password', icon: <FaKey className="text-lg" /> }
  ];

  const menuItems = userType === 'admin' 
    ? adminMenuItems 
    : userType === 'teacher' 
      ? teacherMenuItems 
      : studentMenuItems;

  // Check if device is mobile on initial render and resize
  useEffect(() => {
    const checkIfMobile = () => {
      setIsMobile(window.innerWidth <= 768);
      if (window.innerWidth <= 768) {
        setIsExpanded(false);
      } else {
        setIsExpanded(true);
      }
    };

    // Initial check
    checkIfMobile();

    // Add event listener for window resize
    window.addEventListener('resize', checkIfMobile);

    // Cleanup
    return () => window.removeEventListener('resize', checkIfMobile);
  }, []);

  const toggleSidebar = () => {
    setIsExpanded(!isExpanded);
  };

  return (
    <>
      {/* Mobile overlay */}
      {isMobile && isExpanded && (
        <div 
          className="fixed inset-0 bg-black bg-opacity-50 z-40 lg:hidden"
          onClick={() => setIsExpanded(false)}
        ></div>
      )}

      {/* Toggle button for mobile */}
      {isMobile && (
        <button
          onClick={toggleSidebar}
          className="fixed bottom-4 left-4 z-50 p-3 bg-blue-800 text-white rounded-full shadow-lg lg:hidden"
        >
          <FaBars className="text-xl" />
        </button>
      )}

      {/* Sidebar */}
      <div 
        className={`
          fixed lg:relative z-50 h-full bg-blue-800 text-white transition-all duration-300 ease-in-out
          ${isExpanded ? 'w-64' : 'w-16'}
          ${isMobile && !isExpanded ? 'hidden' : ''}
        `}
      >
        {/* Expand/Collapse button for desktop */}
        {!isMobile && (
          <button
            onClick={toggleSidebar}
            className="absolute -right-3 top-5 z-10 bg-blue-800 text-white p-1 rounded-full border-2 border-white shadow-md hover:bg-blue-700 transition-colors"
          >
            {isExpanded ? <FaChevronLeft /> : <FaChevronRight />}
          </button>
        )}

        <div className={`p-5 text-xl font-bold border-b border-blue-700 flex items-center ${!isExpanded && 'lg:justify-center lg:px-0'}`}>
          {isExpanded ? (
            userType === 'admin' ? 'Admin Portal' : userType === 'teacher' ? 'Teacher Portal' : 'Student Portal'
          ) : (
            <div className="lg:flex lg:justify-center">
              {userType === 'admin' ? 'A' : userType === 'teacher' ? 'T' : 'S'}
            </div>
          )}
        </div>
        
        <nav className="p-4 overflow-y-auto h-full">
          <ul className="space-y-2">
            {menuItems.map((item) => (
              <li key={item.id} className="group relative">
                <button
                  onClick={() => {
                    setActiveTab(item.id);
                    if (isMobile) setIsExpanded(false);
                  }}
                  className={`w-full flex items-center p-3 rounded-lg transition-colors ${
                    activeTab === item.id ? 'bg-blue-700 text-white' : 'text-blue-100 hover:bg-blue-700'
                  } ${!isExpanded ? 'lg:justify-center' : ''}`}
                >
                  <span className="flex items-center justify-center">
                    {item.icon}
                  </span>
                  {isExpanded && (
                    <span className="ml-3">
                      {item.label}
                    </span>
                  )}
                  
                  {/* Tooltip for collapsed sidebar */}
                  {!isExpanded && (
                    <span className="absolute left-full ml-3 px-2 py-1 bg-gray-900 text-white text-sm rounded shadow-lg opacity-0 group-hover:opacity-100 transition-opacity duration-300 whitespace-nowrap z-50">
                      {item.label}
                    </span>
                  )}
                </button>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </>
  );
};

export default Sidebar;