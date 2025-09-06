import React, { useState, useEffect } from 'react';
import axios from 'axios';
import toast from 'react-hot-toast';

const Announcements = ({ userType }) => {
  const [formData, setFormData] = useState({
    title: '',
    content: '',
    target: 'all'
  });
  const [announcements, setAnnouncements] = useState([]);
  const [loading, setLoading] = useState(false);
  const [emailTest, setEmailTest] = useState({
    email: '',
    testing: false,
    result: ''
  });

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
      toast.error('Failed to load announcements');
    }
  };

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  const handleEmailTestChange = (e) => {
    setEmailTest({
      ...emailTest,
      [e.target.name]: e.target.value
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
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

      toast.success('Announcement sent successfully with email notifications!');
      setFormData({
        title: '',
        content: '',
        target: 'all'
      });
      
      fetchAnnouncements();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to send announcement');
    } finally {
      setLoading(false);
    }
  };

  const testEmail = async () => {
    if (!emailTest.email) {
      setEmailTest(prev => ({ ...prev, result: 'Please enter an email address' }));
      return;
    }

    setEmailTest(prev => ({ ...prev, testing: true, result: '' }));

    try {
      const token = localStorage.getItem('token');
      await axios.post(
        `${import.meta.env.VITE_API_BASE_URL}/announcement/test-email`,
        { email: emailTest.email },
        {
          headers: { Authorization: `Bearer ${token}` }
        }
      );

      setEmailTest(prev => ({ 
        ...prev, 
        testing: false, 
        result: 'Test email sent successfully! Check your inbox.' 
      }));
    } catch (error) {
      setEmailTest(prev => ({ 
        ...prev, 
        testing: false, 
        result: error.response?.data?.message || 'Failed to send test email' 
      }));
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
      
      toast.success('Announcement deleted successfully!');
      fetchAnnouncements();
    } catch (error) {
      console.error('Error deleting announcement:', error);
      toast.error('Failed to delete announcement');
    }
  };

  // Check if user is admin to show form
  const isAdmin = userType === 'admin';

  return (
    <div className="bg-white p-6 rounded-lg shadow-md">
      <h2 className="text-xl font-bold mb-4">
        {isAdmin ? 'Announcement Management' : 'Announcements'}
      </h2>
      
      {/* Admin-only: Email Test Section */}
      {isAdmin && (
        <div className="mb-6 p-4 bg-blue-50 rounded-lg">
          <h3 className="text-lg font-semibold mb-3 text-blue-800">Email Test</h3>
          <div className="flex items-end space-x-2">
            <div className="flex-1">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Test Email Address
              </label>
              <input
                type="email"
                name="email"
                value={emailTest.email}
                onChange={handleEmailTestChange}
                placeholder="Enter email to test"
                className="mt-1 block w-full border border-gray-300 rounded-md py-2 px-3"
              />
            </div>
            <button
              onClick={testEmail}
              disabled={emailTest.testing}
              className="bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700 disabled:opacity-50"
            >
              {emailTest.testing ? 'Testing...' : 'Test Email'}
            </button>
          </div>
          {emailTest.result && (
            <p className={`mt-2 text-sm ${
              emailTest.result.includes('successfully') 
                ? 'text-green-600' 
                : 'text-red-600'
            }`}>
              {emailTest.result}
            </p>
          )}
          <p className="text-xs text-gray-500 mt-2">
            Test your email configuration before sending announcements
          </p>
        </div>
      )}
      
      {/* Admin-only: Announcement Form */}
      {isAdmin && (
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
                className="mt-1 block w-full border border-gray-300 rounded-md py-2 px-3 focus:outline-none focus:ring-blue-500 focus:border-blue-500"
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
                placeholder="Enter your announcement content here..."
                className="mt-1 block w-full border border-gray-300 rounded-md py-2 px-3 focus:outline-none focus:ring-blue-500 focus:border-blue-500"
              ></textarea>
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700">Target Audience *</label>
              <select
                name="target"
                value={formData.target}
                onChange={handleChange}
                required
                className="mt-1 block w-full border border-gray-300 rounded-md py-2 px-3 focus:outline-none focus:ring-blue-500 focus:border-blue-500"
              >
                <option value="all">All Members (Students + Teachers)</option>
                <option value="teachers">Teachers Only</option>
                <option value="students">Students Only</option>
              </select>
            </div>
          </div>
          
          <div className="mt-4">
            <button
              type="submit"
              disabled={loading}
              className="bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:opacity-50"
            >
              {loading ? 'Sending...' : 'Send Announcement with Email'}
            </button>
          </div>
        </form>
      )}
      
      {/* Announcements List (Visible to all users) */}
      <div>
        <h3 className="text-lg font-medium mb-4">
          {isAdmin ? 'Recent Announcements' : 'All Announcements'}
        </h3>
        
        {announcements.length === 0 ? (
          <p className="text-gray-500">No announcements yet.</p>
        ) : (
          <div className="space-y-4">
            {announcements.map((announcement) => (
              <div key={announcement._id} className="border border-gray-200 rounded-lg p-4">
                <div className="flex justify-between items-start">
                  <div className="flex-1">
                    <h4 className="font-semibold text-lg text-blue-800">{announcement.title}</h4>
                    <p className="text-sm text-gray-500 mt-1">
                      {new Date(announcement.createdAt).toLocaleString()} • 
                      Target: <span className="capitalize">{announcement.target}</span> • 
                      {isAdmin && ' Sent via: Email + System Notification'}
                    </p>
                    <p className="mt-3 text-gray-700 leading-relaxed">{announcement.content}</p>
                    {announcement.createdBy && (
                      <p className="text-sm text-gray-500 mt-2">
                        By: {announcement.createdBy.name}
                      </p>
                    )}
                  </div>
                  
                  {/* Admin-only: Delete button */}
                  {isAdmin && (
                    <button
                      onClick={() => deleteAnnouncement(announcement._id)}
                      className="text-red-600 hover:text-red-800 ml-4 flex-shrink-0"
                      title="Delete announcement"
                    >
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path>
                      </svg>
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default Announcements;