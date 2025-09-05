import React, { useState, useEffect } from 'react';
import axios from 'axios';

const HomeworkSection = () => {
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    dueDate: '',
    class: ''
  });
  const [homeworks, setHomeworks] = useState([]);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    fetchHomeworks();
  }, []);

  const fetchHomeworks = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get(
        `${import.meta.env.VITE_API_BASE_URL}/teacher/homework`,
        {
          headers: { Authorization: `Bearer ${token}` }
        }
      );
      
      setHomeworks(response.data);
    } catch (error) {
      console.error('Error fetching homeworks:', error);
    }
  };

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMessage('');
    setError('');

    try {
      const token = localStorage.getItem('token');
      await axios.post(
        `${import.meta.env.VITE_API_BASE_URL}/teacher/homework`,
        formData,
        {
          headers: { Authorization: `Bearer ${token}` }
        }
      );

      setMessage('Homework assigned successfully!');
      setFormData({
        title: '',
        description: '',
        dueDate: '',
        class: ''
      });
      
      fetchHomeworks();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to assign homework');
    }
  };

  const deleteHomework = async (id) => {
    try {
      const token = localStorage.getItem('token');
      await axios.delete(
        `${import.meta.env.VITE_API_BASE_URL}/teacher/homework/${id}`,
        {
          headers: { Authorization: `Bearer ${token}` }
        }
      );
      
      setMessage('Homework deleted successfully!');
      fetchHomeworks();
    } catch (error) {
      setError('Failed to delete homework');
      console.log(error);
    }
  };

  return (
    <div className="bg-white p-6 rounded-lg shadow-md">
      <h2 className="text-xl font-bold mb-4">Homework Section</h2>
      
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
      
      <form onSubmit={handleSubmit} className="mb-8">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700">Title</label>
            <input
              type="text"
              name="title"
              value={formData.title}
              onChange={handleChange}
              required
              className="mt-1 block w-full border border-gray-300 rounded-md py-2 px-3 focus:outline-none focus:ring-blue-500 focus:border-blue-500"
            />
          </div>
          
          <div>
            <label className="block text-sm font-medium text-gray-700">Class</label>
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
            <label className="block text-sm font-medium text-gray-700">Due Date</label>
            <input
              type="date"
              name="dueDate"
              value={formData.dueDate}
              onChange={handleChange}
              required
              className="mt-1 block w-full border border-gray-300 rounded-md py-2 px-3 focus:outline-none focus:ring-blue-500 focus:border-blue-500"
            />
          </div>
        </div>
        
        <div className="mt-4">
          <label className="block text-sm font-medium text-gray-700">Description</label>
          <textarea
            name="description"
            value={formData.description}
            onChange={handleChange}
            required
            rows="4"
            className="mt-1 block w-full border border-gray-300 rounded-md py-2 px-3 focus:outline-none focus:ring-blue-500 focus:border-blue-500"
          ></textarea>
        </div>
        
        <div className="mt-4">
          <button
            type="submit"
            className="bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
          >
            Assign Homework
          </button>
        </div>
      </form>
      
      <div>
        <h3 className="text-lg font-medium mb-4">Assigned Homeworks</h3>
        
        {homeworks.length === 0 ? (
          <p className="text-gray-500">No homeworks assigned yet.</p>
        ) : (
          <div className="space-y-4">
            {homeworks.map((homework) => (
              <div key={homework._id} className="border border-gray-200 rounded-lg p-4">
                <div className="flex justify-between items-start">
                  <div>
                    <h4 className="font-semibold">{homework.title}</h4>
                    <p className="text-sm text-gray-500 mt-1">
                      For: {homework.class} • Due: {new Date(homework.dueDate).toLocaleDateString()} • 
                      Assigned: {new Date(homework.createdAt).toLocaleDateString()}
                    </p>
                    <p className="mt-2">{homework.description}</p>
                  </div>
                  
                  <button
                    onClick={() => deleteHomework(homework._id)}
                    className="text-red-600 hover:text-red-800"
                  >
                    Delete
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

export default HomeworkSection;