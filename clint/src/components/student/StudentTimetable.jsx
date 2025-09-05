import React, { useState, useEffect } from 'react';
import axios from 'axios';

const StudentTimetable = () => {
  const [timetable, setTimetable] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchStudentTimetable();
  }, []);

  const fetchStudentTimetable = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get(
        `${import.meta.env.VITE_API_BASE_URL}/student/timetable`,
        {
          headers: { Authorization: `Bearer ${token}` }
        }
      );
      
      setTimetable(response.data);
    } catch (error) {
      console.error('Error fetching student timetable:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="bg-white p-6 rounded-lg shadow-md">
        <h2 className="text-xl font-bold mb-4">My Timetable</h2>
        <div className="text-center py-4">Loading timetable...</div>
      </div>
    );
  }

  if (!timetable) {
    return (
      <div className="bg-white p-6 rounded-lg shadow-md">
        <h2 className="text-xl font-bold mb-4">My Timetable</h2>
        <div className="text-center py-4 text-gray-500">No timetable assigned yet.</div>
      </div>
    );
  }

  const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

  return (
    <div className="bg-white p-6 rounded-lg shadow-md">
      <h2 className="text-xl font-bold mb-4">My Timetable</h2>
      
      <div className="mb-4">
        <p className="text-gray-600">
          <span className="font-semibold">Class:</span> {timetable.class}
        </p>
        <p className="text-gray-600">
          <span className="font-semibold">Effective:</span> {new Date(timetable.effectiveFrom).toLocaleDateString()} - {new Date(timetable.effectiveTo).toLocaleDateString()}
        </p>
      </div>
      
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Time
              </th>
              {days.map(day => (
                <th key={day} className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  {day}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {/* Generate time slots from 8 AM to 4 PM */}
            {Array.from({ length: 9 }, (_, i) => {
              const hour = 8 + i;
              const timeSlot = `${hour}:00 - ${hour + 1}:00`;
              
              return (
                <tr key={i}>
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                    {timeSlot}
                  </td>
                  {days.map(day => {
                    const daySchedule = timetable.days.find(d => d.day === day);
                    const period = daySchedule?.periods.find(p => {
                      const startHour = parseInt(p.startTime.split(':')[0]);
                      return startHour === hour;
                    });
                    
                    return (
                      <td key={day} className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        {period ? (
                          <div>
                            <div className="font-semibold">{period.subject}</div>
                            <div className="text-xs">Teacher: {period.teacher?.name || 'TBA'}</div>
                          </div>
                        ) : (
                          '-'
                        )}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default StudentTimetable;