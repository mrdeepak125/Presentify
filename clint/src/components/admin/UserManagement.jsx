import React, { useState } from 'react';
import AddTeacherForm from './AddTeacherForm';
import AddStudentForm from './AddStudentForm';

const UserManagement = () => {
  const [activeForm, setActiveForm] = useState('teacher');

  return (
    <div className="container mx-auto px-4 py-8">
      <h2 className="text-2xl font-bold mb-6">User Management</h2>
      
      <div className="flex space-x-4 mb-6">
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

      {activeForm === 'teacher' ? <AddTeacherForm /> : <AddStudentForm />}
    </div>
  );
};

export default UserManagement;