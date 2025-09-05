import React, { useState, useEffect } from 'react';
import axios from 'axios';

const AnnouncementSection = () => {
  const [formData, setFormData] = useState({
    title: '',
    content: '',
    target: 'all'
  });
  const [announcements, setAnnouncements] = useState([]);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetchAnnouncements();
  }, []);

  const fetchAnnouncements = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get(
        `${import.meta.env.VITE_API_BASE_URL}/announcement`,
        {
          headers: { Authorization: `Bearer ${token}` }
        }
      );
      
      setAnnouncements(response.data);
    } catch (error) {
      console.error('Error fetching announcements:', error);
      setError('Failed to load announcements');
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
    setLoading(true);

    try {
      const token = localStorage.getItem('token');
      await axios.post(
        `${import.meta.env.VITE_API_BASE_URL}/announcement`,
        formData,
        {
          headers: { Authorization: `Bearer ${token}` }
        }
      );

      setMessage('Announcement created successfully!');
      setFormData({
        title: '',
        content: '',
        target: 'all'
      });
      
      fetchAnnouncements();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to create announcement');
    } finally {
      setLoading(false);
    }
  };

  const deleteAnnouncement = async (id) => {
    try {
      const token = localStorage.getItem('token');
      await axios.delete(
        `${import.meta.env.VITE_API_BASE_URL}/announcement/${id}`,
        {
          headers: { Authorization: `Bearer ${token}` }
        }
      );
      
      setMessage('Announcement deleted successfully!');
      fetchAnnouncements();
    } catch (error) {
      setError('Failed to delete announcement');
      console.error('Error deleting announcement:', error);
    }
  };

  return (
    <div className="bg-white p-6 rounded-lg shadow-md">
      <h2 className="text-xl font-bold mb-4">Announcement Section</h2>
      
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
        <div className="grid grid-cols-1 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700">Title *</label>
            <input
              type="text"
              name="title"
              value={formData.title}
              onChange={handleChange}
              required
              className="mt-1 block w-full border border-gray-300 rounded-md py-2 px-3"
            />
          </div>
          
          <div>
            <label className="block text-sm font-medium text-gray-700">Content *</label>
            <textarea
              name="content"
              value={formData.content}
              onChange={handleChange}
              required
              rows="4"
              className="mt-1 block w-full border border-gray-300 rounded-md py-2 px-3"
            ></textarea>
          </div>
          
          <div>
            <label className="block text-sm font-medium text-gray-700">Target Audience *</label>
            <select
              name="target"
              value={formData.target}
              onChange={handleChange}
              required
              className="mt-1 block w-full border border-gray-300 rounded-md py-2 px-3"
            >
              <option value="all">All Members</option>
              <option value="teachers">Teachers Only</option>
              <option value="students">Students Only</option>
            </select>
          </div>
        </div>
        
        <div className="mt-4">
          <button
            type="submit"
            disabled={loading}
            className="bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700 disabled:opacity-50"
          >
            {loading ? 'Creating...' : 'Create Announcement'}
          </button>
        </div>
      </form>
      
      <div>
        <h3 className="text-lg font-medium mb-4">Recent Announcements</h3>
        
        {announcements.length === 0 ? (
          <p className="text-gray-500">No announcements yet.</p>
        ) : (
          <div className="space-y-4">
            {announcements.map((announcement) => (
              <div key={announcement._id} className="border border-gray-200 rounded-lg p-4">
                <div className="flex justify-between items-start">
                  <div>
                    <h4 className="font-semibold">{announcement.title}</h4>
                    <p className="text-sm text-gray-500 mt-1">
                      {new Date(announcement.createdAt).toLocaleString()} • 
                      Target: {announcement.target}
                    </p>
                    <p className="mt-2">{announcement.content}</p>
                  </div>
                  
                  <button
                    onClick={() => deleteAnnouncement(announcement._id)}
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

export default AnnouncementSection;