import React, { useState, useEffect } from 'react';
import axios from 'axios';
import EnhancedAddTeacherForm from './EnhancedAddTeacherForm';
import EnhancedAddStudentForm from './EnhancedAddStudentForm';
import UserList from './UserList';

const EnhancedUserManagement = () => {
  const [activeForm, setActiveForm] = useState('list');
  const [stats, setStats] = useState({ totalStudents: 0, totalTeachers: 0, totalAdmins: 0 });
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    fetchStats();
  }, []);

  const fetchStats = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get(
        `${import.meta.env.VITE_API_BASE_URL}/admin/stats`,
        {
          headers: { Authorization: `Bearer ${token}` }
        }
      );
      
      setStats(response.data);
    } catch (error) {
      console.error('Error fetching stats:', error);
    }
  };

  return (
    <div className="bg-white p-6 rounded-lg shadow-md">
      <h2 className="text-2xl font-bold mb-6 text-blue-800">User Management</h2>
      
      {message && (
        <div className="bg-green-100 border border-green-400 text-green-700 px-4 py-3 rounded mb-4">
          {message}
        </div>
      )}
      
      {error && (
        <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-4">
          {error}
        </div>
      )}
      
      {/* Statistics */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <div className="bg-blue-50 p-4 rounded-lg text-center">
          <h3 className="text-2xl font-bold text-blue-700">{stats.totalStudents}</h3>
          <p className="text-blue-600">Total Students</p>
        </div>
        <div className="bg-green-50 p-4 rounded-lg text-center">
          <h3 className="text-2xl font-bold text-green-700">{stats.totalTeachers}</h3>
          <p className="text-green-600">Total Teachers</p>
        </div>
        <div className="bg-purple-50 p-4 rounded-lg text-center">
          <h3 className="text-2xl font-bold text-purple-700">{stats.totalAdmins}</h3>
          <p className="text-purple-600">Total Admins</p>
        </div>
      </div>
      
      <div className="flex space-x-4 mb-6">
        <button
          className={`px-4 py-2 rounded-md ${
            activeForm === 'list' 
              ? 'bg-blue-600 text-white' 
              : 'bg-gray-200 text-gray-700'
          }`}
          onClick={() => setActiveForm('list')}
        >
          View All Users
        </button>
        <button
          className={`px-4 py-2 rounded-md ${
            activeForm === 'teacher' 
              ? 'bg-blue-600 text-white' 
              : 'bg-gray-200 text-gray-700'
          }`}
          onClick={() => setActiveForm('teacher')}
        >
          Add Teacher
        </button>
        <button
          className={`px-4 py-2 rounded-md ${
            activeForm === 'student' 
              ? 'bg-blue-600 text-white' 
              : 'bg-gray-200 text-gray-700'
          }`}
          onClick={() => setActiveForm('student')}
        >
          Add Student
        </button>
      </div>

      {activeForm === 'teacher' ? (
        <EnhancedAddTeacherForm 
          onSuccess={() => {
            setMessage('Teacher added successfully!');
            setActiveForm('list');
            fetchStats();
          }}
          onError={(error) => setError(error)}
        />
      ) : activeForm === 'student' ? (
        <EnhancedAddStudentForm 
          onSuccess={() => {
            setMessage('Student added successfully!');
            setActiveForm('list');
            fetchStats();
          }}
          onError={(error) => setError(error)}
        />
      ) : (
        <UserList 
          onUpdate={() => {
            setMessage('User updated successfully!');
            fetchStats();
          }}
          onError={(error) => setError(error)}
        />
      )}
    </div>
  );
};

export default EnhancedUserManagement;