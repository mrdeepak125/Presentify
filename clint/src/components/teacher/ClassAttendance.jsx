import React, { useState, useEffect } from 'react';
import axios from 'axios';

const ClassAttendance = () => {
  const [timetable, setTimetable] = useState(null);
  const [selectedSlot, setSelectedSlot] = useState(null);
  const [students, setStudents] = useState([]);
  const [attendance, setAttendance] = useState({});
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    fetchTeacherTimetable();
  }, []);

  const fetchTeacherTimetable = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get(
        `${import.meta.env.VITE_API_BASE_URL}/teacher/timetable`,
        {
          headers: { Authorization: `Bearer ${token}` }
        }
      );
      
      setTimetable(response.data);
    } catch (error) {
      console.error('Error fetching teacher timetable:', error);
    }
  };

  const fetchClassStudents = async (className) => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get(
        `${import.meta.env.VITE_API_BASE_URL}/teacher/students`,
        {
          headers: { Authorization: `Bearer ${token}` },
          params: { class: className }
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
      console.error('Error fetching class students:', error);
      setError('Failed to load students');
    }
  };

  const handleSlotClick = (day, period, className) => {
    setSelectedSlot({ day, period, className });
    fetchClassStudents(className);
  };

  const handleAttendanceChange = (studentId, status) => {
    setAttendance(prev => ({
      ...prev,
      [studentId]: status
    }));
  };

  const submitAttendance = async () => {
    if (!selectedSlot) return;

    try {
      const token = localStorage.getItem('token');
      await axios.post(
        `${import.meta.env.VITE_API_BASE_URL}/attendance/mark`,
        {
          date: new Date().toISOString().split('T')[0],
          subject: selectedSlot.period.subject,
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
      setTimeout(() => {
        setMessage('');
        setSelectedSlot(null);
      }, 3000);
    } catch (error) {
      console.error('Error marking attendance:', error);
      setError('Error marking attendance');
    }
  };

  if (!timetable) {
    return (
      <div className="bg-white p-6 rounded-lg shadow-md">
        <h2 className="text-xl font-bold mb-4">Class Attendance</h2>
        <div className="text-center py-4">Loading timetable...</div>
      </div>
    );
  }

  return (
    <div className="bg-white p-6 rounded-lg shadow-md">
      <h2 className="text-xl font-bold mb-4">Class Attendance</h2>
      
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
      
      {!selectedSlot ? (
        <div>
          <h3 className="text-lg font-semibold mb-4">Your Timetable for {timetable.class}</h3>
          
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {timetable.days.map(day => (
              <div key={day.day} className="border border-gray-200 rounded-lg p-4">
                <h4 className="font-semibold mb-3 text-blue-600">{day.day}</h4>
                
                {day.periods.length > 0 ? (
                  <div className="space-y-2">
                    {day.periods.map((period, index) => (
                      <button
                        key={index}
                        onClick={() => handleSlotClick(day.day, period, timetable.class)}
                        className="w-full text-left p-3 bg-blue-50 hover:bg-blue-100 rounded-md transition-colors"
                      >
                        <div className="font-medium">{period.subject}</div>
                        <div className="text-sm text-gray-600">
                          {period.startTime} - {period.endTime}
                        </div>
                        <div className="text-sm text-gray-500">Click to mark attendance</div>
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="text-gray-500 text-sm">No classes scheduled</p>
                )}
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div>
          <div className="flex items-center mb-4">
            <button
              onClick={() => setSelectedSlot(null)}
              className="text-blue-600 hover:text-blue-800 mr-2"
            >
              ← Back to Timetable
            </button>
            <h3 className="text-lg font-semibold">
              Marking Attendance for {selectedSlot.period.subject} ({selectedSlot.day})
            </h3>
          </div>
          
          <div className="mb-4 p-3 bg-gray-50 rounded-md">
            <p><strong>Class:</strong> {selectedSlot.class}</p>
            <p><strong>Time:</strong> {selectedSlot.period.startTime} - {selectedSlot.period.endTime}</p>
            <p><strong>Date:</strong> {new Date().toLocaleDateString()}</p>
          </div>
          
          {students.length > 0 ? (
            <>
              <div className="overflow-x-auto mb-4">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Student
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        ID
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
              
              <div className="flex justify-between items-center mb-4">
                <div className="space-x-4">
                  <span className="font-semibold">Total: {students.length}</span>
                  <span className="text-green-600">Present: {
                    Object.values(attendance).filter(status => status === 'present').length
                  }</span>
                  <span className="text-red-600">Absent: {
                    Object.values(attendance).filter(status => status === 'absent').length
                  }</span>
                  <span className="text-yellow-600">Leave: {
                    Object.values(attendance).filter(status => status === 'leave').length
                  }</span>
                </div>
                
                <button
                  onClick={submitAttendance}
                  className="bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700"
                >
                  Submit Attendance
                </button>
              </div>
            </>
          ) : (
            <div className="text-center py-8 text-gray-500">
              No students found in this class
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default ClassAttendance;