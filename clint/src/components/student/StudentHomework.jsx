import React, { useState, useEffect } from 'react';
import axios from 'axios';

const StudentHomework = () => {
  const [homeworks, setHomeworks] = useState([]);
  const [filterClass, setFilterClass] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetchHomeworks();
  }, [filterClass]);

  const fetchHomeworks = async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem('token');
      const params = {};
      
      if (filterClass) params.class = filterClass;
      
      const response = await axios.get(
        `${import.meta.env.VITE_API_BASE_URL}/student/homework`,
        {
          headers: { Authorization: `Bearer ${token}` },
          params
        }
      );
      
      setHomeworks(response.data);
    } catch (error) {
      console.error('Error fetching homeworks:', error);
    } finally {
      setLoading(false);
    }
  };

  const isOverdue = (dueDate) => {
    return new Date(dueDate) < new Date();
  };

  return (
    <div className="bg-white p-6 rounded-lg shadow-md">
      <h2 className="text-xl font-bold mb-4">My Homework</h2>
      
      <div className="mb-6">
        <label className="block text-sm font-medium text-gray-700">Filter by Class</label>
        <input
          type="text"
          value={filterClass}
          onChange={(e) => setFilterClass(e.target.value)}
          placeholder="e.g., Class 10A"
          className="mt-1 block w-full md:w-1/3 border border-gray-300 rounded-md py-2 px-3"
        />
      </div>
      
      {loading ? (
        <div className="text-center py-4">Loading homeworks...</div>
      ) : (
        <div className="space-y-4">
          {homeworks.map((homework) => (
            <div key={homework._id} className={`border rounded-lg p-4 ${
              isOverdue(homework.dueDate) ? 'border-red-300 bg-red-50' : 'border-gray-200'
            }`}>
              <div className="flex justify-between items-start">
                <div>
                  <h4 className="font-semibold">{homework.title}</h4>
                  <p className="text-sm text-gray-500 mt-1">
                    For: {homework.class} • Due: {new Date(homework.dueDate).toLocaleDateString()} • 
                    Assigned: {new Date(homework.createdAt).toLocaleDateString()}
                    {isOverdue(homework.dueDate) && (
                      <span className="ml-2 text-red-600 font-semibold">(Overdue)</span>
                    )}
                  </p>
                  <p className="mt-2">{homework.description}</p>
                </div>
                
                <div className="text-right">
                  <span className={`px-2 py-1 text-xs font-semibold rounded-full ${
                    isOverdue(homework.dueDate) 
                      ? 'bg-red-100 text-red-800' 
                      : 'bg-green-100 text-green-800'
                  }`}>
                    {isOverdue(homework.dueDate) ? 'Overdue' : 'Pending'}
                  </span>
                </div>
              </div>
            </div>
          ))}
          
          {homeworks.length === 0 && (
            <div className="text-center py-8 text-gray-500">
              No homework assignments found
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default StudentHomework;