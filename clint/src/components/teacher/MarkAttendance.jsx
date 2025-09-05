import React, { useState, useEffect } from 'react';
import axios from 'axios';

const MarkAttendance = () => {
  const [students, setStudents] = useState([]);
  const [attendance, setAttendance] = useState({});
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    fetchStudents();
  }, []);

  const fetchStudents = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get(
        `${import.meta.env.VITE_API_BASE_URL}/teacher/students`,
        {
          headers: { Authorization: `Bearer ${token}` }
        }
      );
      setStudents(response.data);
      
      // Initialize attendance state
      const initialAttendance = {};
      response.data.forEach(student => {
        initialAttendance[student._id] = 'present';
      });
      setAttendance(initialAttendance);
    } catch (error) {
      console.error('Error fetching students:', error);
      setError('Failed to load students');
    }
  };

  const handleAttendanceChange = (studentId, status) => {
    setAttendance(prev => ({
      ...prev,
      [studentId]: status
    }));
  };

  const submitAttendance = async () => {
    // Validate inputs
    if (!subject.trim()) {
      setError('Please enter a subject');
      return;
    }

    if (!date) {
      setError('Please select a date');
      return;
    }

    setError('');
    setMessage('');

    try {
      const token = localStorage.getItem('token');
      await axios.post(
        `${import.meta.env.VITE_API_BASE_URL}/attendance/mark`,
        {
          date,
          subject: subject.trim(),
          attendance: Object.keys(attendance).map(studentId => ({
            studentId,
            status: attendance[studentId]
          }))
        },
        {
          headers: { Authorization: `Bearer ${token}` }
        }
      );
      
      setMessage('Attendance marked successfully!');
      setTimeout(() => setMessage(''), 3000);
      
      // Reset form
      setSubject('');
    } catch (error) {
      console.error('Error marking attendance:', error);
      const errorMsg = error.response?.data?.message || 'Error marking attendance';
      setError(errorMsg);
    }
  };

  return (
    <div className="bg-white p-6 rounded-lg shadow-md">
      <h2 className="text-xl font-bold mb-4">Mark Attendance</h2>
      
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
      
      <div className="mb-4 flex space-x-4">
        <div className="flex-1">
          <label className="block text-sm font-medium text-gray-700">Date</label>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="mt-1 block w-full border border-gray-300 rounded-md py-2 px-3"
            required
          />
        </div>
        
        <div className="flex-1">
          <label className="block text-sm font-medium text-gray-700">Subject *</label>
          <input
            type="text"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="Enter subject (e.g., Mathematics)"
            className="mt-1 block w-full border border-gray-300 rounded-md py-2 px-3"
            required
          />
        </div>
      </div>
      
      {students.length > 0 ? (
        <>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Student Name
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Unique ID
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Status
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {students.map((student) => (
                  <tr key={student._id}>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center">
                        <div className="h-10 w-10 flex-shrink-0">
                          <img
                            className="h-10 w-10 rounded-full"
                            src={student.profile?.photo || 'https://api.dicebear.com/6.x/thumbs/svg?seed=student'}
                            alt={student.name}
                            onError={(e) => {
                              e.target.src = 'https://api.dicebear.com/6.x/thumbs/svg?seed=student';
                            }}
                          />
                        </div>
                        <div className="ml-4">
                          <div className="text-sm font-medium text-gray-900">
                            {student.name}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {student.profile?.uniqueId || 'N/A'}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <select
                        value={attendance[student._id] || 'present'}
                        onChange={(e) => handleAttendanceChange(student._id, e.target.value)}
                        className="border border-gray-300 rounded-md py-1 px-2"
                      >
                        <option value="present">Present</option>
                        <option value="absent">Absent</option>
                        <option value="leave">Leave</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          
          <div className="mt-6">
            <button
              onClick={submitAttendance}
              disabled={!subject.trim()}
              className="bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Submit Attendance
            </button>
          </div>
          
          <div className="mt-4 flex justify-between">
            <div>
              <span className="font-semibold">Total Students:</span> {students.length}
            </div>
            <div>
              <span className="font-semibold">Present:</span> {
                Object.values(attendance).filter(status => status === 'present').length
              }
            </div>
            <div>
              <span className="font-semibold">Absent:</span> {
                Object.values(attendance).filter(status => status === 'absent').length
              }
            </div>
            <div>
              <span className="font-semibold">Leave:</span> {
                Object.values(attendance).filter(status => status === 'leave').length
              }
            </div>
          </div>
        </>
      ) : (
        <div className="text-center py-8 text-gray-500">
          No students found
        </div>
      )}
    </div>
  );
};

export default MarkAttendance;