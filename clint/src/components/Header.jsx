import React from 'react';
import toast from 'react-hot-toast';

const Header = ({ userType }) => {
  const user = JSON.parse(localStorage.getItem('user'));

  const handleLogout = () => {
    localStorage.removeItem('user');
    localStorage.removeItem('token');
    toast.success('Logged out successfully!');
    setTimeout(() => {
      window.location.href = '/login';
    }, 1000);
  };

  return (
    <header className="bg-white shadow-md py-4 px-6 flex justify-between items-center">
      <h1 className="text-xl font-semibold text-gray-800">
        Automated Attendance System
      </h1>
      <div className="flex items-center space-x-4">
        <span className="text-gray-700">
          Welcome, {user?.name} ({userType})
        </span>
        <button
          onClick={handleLogout}
          className="bg-red-500 hover:bg-red-600 text-white px-4 py-2 rounded-md"
        >
          Logout
        </button>
      </div>
    </header>
  );
};

export default Header;