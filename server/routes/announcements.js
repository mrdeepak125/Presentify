const express = require('express');
const Announcement = require('../models/Announcement');
const User = require('../models/User');
const auth = require('../middleware/auth');
const nodemailer = require('nodemailer');
const dotenv = require('dotenv');
dotenv.config();

const router = express.Router();

const createTransporter = () => {
  return nodemailer.createTransport({
    host: process.env.EMAIL_HOST,
    port: Number(process.env.EMAIL_PORT) || 587,
    secure: false,
    connectionTimeout: 5000,
    greetingTimeout: 5000,
    socketTimeout: 10000,
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS,
    },
  });
};

const dispatchAnnouncementEmails = async ({ title, content, target }) => {
  try {
    if (!process.env.EMAIL_HOST || !process.env.EMAIL_USER || !process.env.EMAIL_PASS) return;

    const userQuery = { isActive: true };
    if (target === 'teachers') userQuery.role = 'teacher';
    else if (target === 'students') userQuery.role = 'student';
    else if (target !== 'all') userQuery.role = target;

    const users = await User.find(userQuery).select('email name').lean();
    if (!users.length) return;

    const transporter = createTransporter();
    const htmlBody = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #17b88b;">New Campus Announcement</h2>
        <div style="background-color: #f3f4f6; padding: 20px; border-radius: 8px;">
          <h3 style="color: #1f2937; margin-top: 0;">${title}</h3>
          <p style="color: #4b5563; line-height: 1.6;">${String(content || '').replace(/\n/g, '<br>')}</p>
        </div>
        <p style="color: #6b7280; font-size: 13px; margin-top: 16px;">
          Sent to ${target === 'all' ? 'all campus members' : target}.
        </p>
      </div>
    `;

    const batchSize = 15;
    for (let i = 0; i < users.length; i += batchSize) {
      const batchEmails = users.slice(i, i + batchSize).map((u) => u.email).filter(Boolean);
      if (!batchEmails.length) continue;
      await transporter.sendMail({
        from: `"Presentify Administration" <${process.env.EMAIL_USER}>`,
        to: batchEmails.join(', '),
        subject: `Announcement: ${title}`,
        html: htmlBody
      });
    }
  } catch (emailError) {
    console.warn('Background announcement email dispatch warning:', emailError.message);
  }
};

router.post('/', auth, auth.requireRole('admin'), async (req, res) => {
  try {
    const { title, content, target } = req.body;
    const createdBy = req.userId;

    if (!title || !content) {
      return res.status(400).json({ message: 'Title and message are required' });
    }

    const newAnnouncement = new Announcement({
      title: title.trim(),
      content: content.trim(),
      target: target || 'all',
      createdBy
    });

    await newAnnouncement.save();

    // Dispatch emails asynchronously so the UI never hangs on SMTP latency
    setImmediate(() => {
      dispatchAnnouncementEmails({
        title: newAnnouncement.title,
        content: newAnnouncement.content,
        target: newAnnouncement.target
      });
    });

    res.status(201).json(newAnnouncement);
  } catch (error) {
    console.error('Error creating announcement:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

router.get('/', auth, async (req, res) => {
  try {
    const user = req.user || await User.findById(req.userId).lean();

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    let query = {};
    if (user.role === 'teacher') {
      query = { $or: [{ target: 'all' }, { target: 'teachers' }] };
    } else if (user.role === 'student') {
      query = { $or: [{ target: 'all' }, { target: 'students' }] };
    }

    const announcements = await Announcement.find(query)
      .populate('createdBy', 'name')
      .sort({ createdAt: -1 })
      .lean();

    res.json(announcements);
  } catch (error) {
    console.error('Error fetching announcements:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

router.delete('/:id', auth, async (req, res) => {
  try {
    const announcement = await Announcement.findById(req.params.id);

    if (!announcement) {
      return res.status(404).json({ message: 'Announcement not found' });
    }

    if (announcement.createdBy.toString() !== req.userId && req.userRole !== 'admin') {
      return res.status(403).json({ message: 'Not authorized' });
    }

    await Announcement.findByIdAndDelete(req.params.id);
    res.json({ message: 'Announcement deleted successfully' });
  } catch (error) {
    console.error('Error deleting announcement:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

router.post('/test-email', auth, auth.requireRole('admin'), async (req, res) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({ message: 'Email is required' });
    }

    if (!process.env.EMAIL_HOST || !process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
      return res.status(400).json({
        message: 'Email configuration is not set up. Please check your environment variables.'
      });
    }

    const transporter = createTransporter();

    await transporter.sendMail({
      from: `"Presentify Administration" <${process.env.EMAIL_USER}>`,
      to: email,
      subject: 'Test Email - Presentify Campus OS',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #17b88b;">Test Email Successful</h2>
          <div style="background-color: #f3f4f6; padding: 20px; border-radius: 8px;">
            <p style="color: #4b5563; line-height: 1.6;">
              This is a test email from Presentify Campus OS. Your SMTP configuration is working properly.
            </p>
          </div>
          <p style="color: #6b7280; font-size: 14px; margin-top: 20px;">
            Sent at: ${new Date().toLocaleString()}
          </p>
        </div>
      `
    });

    res.json({ message: 'Test email sent successfully' });
  } catch (error) {
    console.error('Test email failed:', error);
    res.status(500).json({ message: 'Failed to send test email: ' + error.message });
  }
});

module.exports = router;
