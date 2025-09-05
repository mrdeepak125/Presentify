import React, { useState, useEffect } from 'react';
import axios from 'axios';

const TimetableManagement = () => {
  const [timetables, setTimetables] = useState([]);
  const [formData, setFormData] = useState({
    class: '',
    effectiveFrom: '',
    effectiveTo: '',
    days: [
      { day: 'Monday', periods: [] },
      { day: 'Tuesday', periods: [] },
      { day: 'Wednesday', periods: [] },
      { day: 'Thursday', periods: [] },
      { day: 'Friday', periods: [] },
      { day: 'Saturday', periods: [] }
    ]
  });
  const [teachers, setTeachers] = useState([]);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [activeDay, setActiveDay] = useState(0);

  useEffect(() => {
    fetchTimetables();
    fetchTeachers();
  }, []);

  const fetchTimetables = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get(
        `${import.meta.env.VITE_API_BASE_URL}/timetable`,
        {
          headers: { Authorization: `Bearer ${token}` }
        }
      );
      
      setTimetables(response.data);
    } catch (error) {
      console.error('Error fetching timetables:', error);
      setError('Failed to load timetables');
    }
  };

  const fetchTeachers = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get(
        `${import.meta.env.VITE_API_BASE_URL}/admin/teachers`, // Fixed endpoint
        {
          headers: { Authorization: `Bearer ${token}` }
        }
      );
      
      setTeachers(response.data);
    } catch (error) {
      console.error('Error fetching teachers:', error);
      setError('Failed to load teachers');
    }
  };

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  const addPeriod = (dayIndex) => {
    const updatedDays = [...formData.days];
    updatedDays[dayIndex].periods.push({
      startTime: '08:00',
      endTime: '09:00',
      subject: '',
      teacher: ''
    });
    
    setFormData({
      ...formData,
      days: updatedDays
    });
  };

  const removePeriod = (dayIndex, periodIndex) => {
    const updatedDays = [...formData.days];
    updatedDays[dayIndex].periods.splice(periodIndex, 1);
    
    setFormData({
      ...formData,
      days: updatedDays
    });
  };

  const handlePeriodChange = (dayIndex, periodIndex, field, value) => {
    const updatedDays = [...formData.days];
    updatedDays[dayIndex].periods[periodIndex][field] = value;
    
    setFormData({
      ...formData,
      days: updatedDays
    });
  };

  const validateTimetable = () => {
    if (!formData.class.trim()) {
      setError('Class name is required');
      return false;
    }

    if (!formData.effectiveFrom || !formData.effectiveTo) {
      setError('Effective dates are required');
      return false;
    }

    if (new Date(formData.effectiveFrom) > new Date(formData.effectiveTo)) {
      setError('Effective From date must be before Effective To date');
      return false;
    }

    // Check if at least one period is added
    const hasPeriods = formData.days.some(day => day.periods.length > 0);
    if (!hasPeriods) {
      setError('Please add at least one period to the timetable');
      return false;
    }

    // Validate each period
    for (const day of formData.days) {
      for (const period of day.periods) {
        if (!period.startTime || !period.endTime) {
          setError('All periods must have start and end times');
          return false;
        }

        if (!period.subject.trim()) {
          setError('All periods must have a subject');
          return false;
        }

        if (!period.teacher) {
          setError('All periods must have a teacher assigned');
          return false;
        }

        // Check if start time is before end time
        const start = new Date(`2000-01-01T${period.startTime}`);
        const end = new Date(`2000-01-01T${period.endTime}`);
        if (start >= end) {
          setError('Start time must be before end time for all periods');
          return false;
        }
      }
    }

    return true;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMessage('');
    setError('');

    if (!validateTimetable()) {
      return;
    }

    try {
      const token = localStorage.getItem('token');
      await axios.post(
        `${import.meta.env.VITE_API_BASE_URL}/timetable`,
        formData,
        {
          headers: { Authorization: `Bearer ${token}` }
        }
      );

      setMessage('Timetable created successfully!');
      setFormData({
        class: '',
        effectiveFrom: '',
        effectiveTo: '',
        days: [
          { day: 'Monday', periods: [] },
          { day: 'Tuesday', periods: [] },
          { day: 'Wednesday', periods: [] },
          { day: 'Thursday', periods: [] },
          { day: 'Friday', periods: [] },
          { day: 'Saturday', periods: [] }
        ]
      });
      
      fetchTimetables();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to create timetable');
    }
  };

  const deleteTimetable = async (id) => {
    if (!window.confirm('Are you sure you want to delete this timetable?')) {
      return;
    }

    try {
      const token = localStorage.getItem('token');
      await axios.delete(
        `${import.meta.env.VITE_API_BASE_URL}/timetable/${id}`,
        {
          headers: { Authorization: `Bearer ${token}` }
        }
      );
      
      setMessage('Timetable deleted successfully!');
      fetchTimetables();
    } catch (error) {
      console.log(error);
      
      setError('Failed to delete timetable');
    }
  };

  return (
    <div className="bg-white p-6 rounded-lg shadow-md">
      <h2 className="text-2xl font-bold mb-6 text-blue-800">Timetable Management</h2>
      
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
      
      {/* Create New Timetable Form */}
      <div className="mb-8 bg-gray-50 p-6 rounded-lg">
        <h3 className="text-xl font-semibold mb-4 text-blue-700">Create New Timetable</h3>
        
        <form onSubmit={handleSubmit} className="mb-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Class Name *
              </label>
              <input
                type="text"
                name="class"
                value={formData.class}
                onChange={handleChange}
                required
                placeholder="e.g., Class 10A"
                className="mt-1 block w-full border border-gray-300 rounded-md py-2 px-3 focus:outline-none focus:ring-blue-500 focus:border-blue-500"
              />
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Effective From *
              </label>
              <input
                type="date"
                name="effectiveFrom"
                value={formData.effectiveFrom}
                onChange={handleChange}
                required
                className="mt-1 block w-full border border-gray-300 rounded-md py-2 px-3 focus:outline-none focus:ring-blue-500 focus:border-blue-500"
              />
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Effective To *
              </label>
              <input
                type="date"
                name="effectiveTo"
                value={formData.effectiveTo}
                onChange={handleChange}
                required
                className="mt-1 block w-full border border-gray-300 rounded-md py-2 px-3 focus:outline-none focus:ring-blue-500 focus:border-blue-500"
              />
            </div>
          </div>
          
          {/* Weekly Schedule */}
          <div className="mb-6">
            <h4 className="text-lg font-medium mb-4 text-blue-600">Weekly Schedule</h4>
            
            <div className="space-y-4">
              {formData.days.map((day, dayIndex) => (
                <div key={day.day} className="border border-gray-200 rounded-lg p-4">
                  <div className="flex justify-between items-center mb-3">
                    <h5 className="font-semibold text-blue-600">{day.day}</h5>
                    <button
                      type="button"
                      onClick={() => setActiveDay(activeDay === dayIndex ? -1 : dayIndex)}
                      className="text-blue-600 hover:text-blue-800 text-sm font-medium"
                    >
                      {activeDay === dayIndex ? 'Collapse' : 'Expand'}
                    </button>
                  </div>
                  
                  {activeDay === dayIndex && (
                    <>
                      {day.periods.map((period, periodIndex) => (
                        <div key={periodIndex} className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-3 items-end p-3 bg-blue-50 rounded">
                          <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">Start Time</label>
                            <input
                              type="time"
                              value={period.startTime}
                              onChange={(e) => handlePeriodChange(dayIndex, periodIndex, 'startTime', e.target.value)}
                              required
                              className="block w-full border border-gray-300 rounded-md py-2 px-3 focus:outline-none focus:ring-blue-500 focus:border-blue-500"
                            />
                          </div>
                          
                          <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">End Time</label>
                            <input
                              type="time"
                              value={period.endTime}
                              onChange={(e) => handlePeriodChange(dayIndex, periodIndex, 'endTime', e.target.value)}
                              required
                              className="block w-full border border-gray-300 rounded-md py-2 px-3 focus:outline-none focus:ring-blue-500 focus:border-blue-500"
                            />
                          </div>
                          
                          <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">Subject</label>
                            <input
                              type="text"
                              value={period.subject}
                              onChange={(e) => handlePeriodChange(dayIndex, periodIndex, 'subject', e.target.value)}
                              required
                              placeholder="e.g., Mathematics"
                              className="block w-full border border-gray-300 rounded-md py-2 px-3 focus:outline-none focus:ring-blue-500 focus:border-blue-500"
                            />
                          </div>
                          
                          <div className="flex items-end space-x-2">
                            <div className="flex-1">
                              <label className="block text-sm font-medium text-gray-700 mb-1">Teacher</label>
                              <select
                                value={period.teacher}
                                onChange={(e) => handlePeriodChange(dayIndex, periodIndex, 'teacher', e.target.value)}
                                required
                                className="block w-full border border-gray-300 rounded-md py-2 px-3 focus:outline-none focus:ring-blue-500 focus:border-blue-500"
                              >
                                <option value="">Select Teacher</option>
                                {teachers.map(teacher => (
                                  <option key={teacher._id} value={teacher._id}>
                                    {teacher.name} ({teacher.profile?.subjects?.join(', ') || 'No subjects'})
                                  </option>
                                ))}
                              </select>
                            </div>
                            
                            <button
                              type="button"
                              onClick={() => removePeriod(dayIndex, periodIndex)}
                              className="bg-red-500 text-white p-2 rounded-md hover:bg-red-600"
                              title="Remove period"
                            >
                              ✕
                            </button>
                          </div>
                        </div>
                      ))}
                      
                      <button
                        type="button"
                        onClick={() => addPeriod(dayIndex)}
                        className="bg-blue-100 text-blue-700 px-3 py-2 rounded-md hover:bg-blue-200 text-sm font-medium"
                      >
                        + Add Period
                      </button>
                    </>
                  )}
                </div>
              ))}
            </div>
          </div>
          
          <div className="mt-4">
            <button
              type="submit"
              className="bg-blue-600 text-white px-6 py-3 rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 font-medium"
            >
              Create Timetable
            </button>
          </div>
        </form>
      </div>
      
      {/* Existing Timetables */}
      <div>
        <h3 className="text-xl font-semibold mb-4 text-blue-700">Existing Timetables</h3>
        
        {timetables.length === 0 ? (
          <p className="text-gray-500 text-center py-8">No timetables created yet.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {timetables.map((timetable) => (
              <div key={timetable._id} className="border border-gray-200 rounded-lg p-4 bg-white shadow-sm">
                <div className="flex justify-between items-start mb-3">
                  <div>
                    <h4 className="font-semibold text-lg text-blue-800">{timetable.class}</h4>
                    <p className="text-sm text-gray-500 mt-1">
                      Effective: {new Date(timetable.effectiveFrom).toLocaleDateString()} - {new Date(timetable.effectiveTo).toLocaleDateString()}
                    </p>
                    <p className="text-sm text-gray-500">
                      Created by: {timetable.createdBy?.name || 'Unknown'}
                    </p>
                  </div>
                  
                  <button
                    onClick={() => deleteTimetable(timetable._id)}
                    className="text-red-600 hover:text-red-800 text-sm font-medium"
                    title="Delete timetable"
                  >
                    Delete
                  </button>
                </div>
                
                <div className="mt-3">
                  <h5 className="font-medium text-gray-700 mb-2">Schedule Overview:</h5>
                  <div className="text-sm text-gray-600 space-y-1">
                    {timetable.days.map(day => (
                      <div key={day.day} className="flex justify-between">
                        <span className="font-medium">{day.day}:</span>
                        <span>{day.periods.length} periods</span>
                      </div>
                    ))}
                  </div>
                </div>
                
                <div className="mt-4">
                  <button
                    onClick={() => {
                      // You can implement a preview modal here
                      alert(`Preview for ${timetable.class} timetable`);
                    }}
                    className="text-blue-600 hover:text-blue-800 text-sm font-medium"
                  >
                    View Full Schedule
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default TimetableManagement;