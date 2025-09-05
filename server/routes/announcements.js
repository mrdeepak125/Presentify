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
    port: process.env.EMAIL_PORT,
    secure: false,
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS,
    },
  });
};

router.post('/', auth, async (req, res) => {
  try {
    const { title, content, target } = req.body;
    const createdBy = req.userId;

    const newAnnouncement = new Announcement({
      title,
      content,
      target,
      createdBy
    });

    await newAnnouncement.save();

    try {
      let userQuery = { isActive: true };
      if (target !== 'all') {
        userQuery.role = target;
      }

      const users = await User.find(userQuery).select('email name');
      
      if (users.length > 0 && process.env.EMAIL_HOST && process.env.EMAIL_USER && process.env.EMAIL_PASS) {
        const transporter = createTransporter();

        const mailOptions = {
          from: `"School Administration" <${process.env.EMAIL_USER}>`,
          subject: `Announcement: ${title}`,
          html: `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
              <h2 style="color: #2563eb;">New Announcement</h2>
              <div style="background-color: #f3f4f6; padding: 20px; border-radius: 8px;">
                <h3 style="color: #1f2937; margin-top: 0;">${title}</h3>
                <p style="color: #4b5563; line-height: 1.6;">${content.replace(/\n/g, '<br>')}</p>
              </div>
              <p style="color: #6b7280; font-size: 14px; margin-top: 20px;">
                This announcement was sent to ${target === 'all' ? 'all users' : target}.
              </p>
              <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 20px 0;">
              <p style="color: #9ca3af; font-size: 12px;">
                This is an automated message. Please do not reply to this email.
              </p>
            </div>
          `
        };

        const batchSize = 10;
        for (let i = 0; i < users.length; i += batchSize) {
          const batch = users.slice(i, i + batchSize);
          const batchEmails = batch.map(user => user.email);
          
          mailOptions.to = batchEmails.join(', ');
          mailOptions.bcc = process.env.EMAIL_USER;
          
          await transporter.sendMail(mailOptions);
          console.log(`Sent announcement to batch ${i/batchSize + 1}: ${batchEmails.length} users`);

          if (i + batchSize < users.length) {
            await new Promise(resolve => setTimeout(resolve, 1000));
          }
        }

        console.log(`Announcement sent successfully to ${users.length} users`);
      } else if (users.length > 0) {
        console.log('Email configuration missing. Would send to:', users.map(u => u.email).join(', '));
      }
    } catch (emailError) {
      console.error('Email sending failed:', emailError);
    }

    res.status(201).json(newAnnouncement);
  } catch (error) {
    console.error('Error creating announcement:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

router.get('/', auth, async (req, res) => {
  try {
    const user = await User.findById(req.userId);
    
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    
    let query = { $or: [{ target: 'all' }] };
    
    if (user.role === 'teacher') {
      query.$or.push({ target: 'teachers' });
    } else if (user.role === 'student') {
      query.$or.push({ target: 'students' });
    }
    
    const announcements = await Announcement.find(query)
      .populate('createdBy', 'name')
      .sort({ createdAt: -1 });
    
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

    if (announcement.createdBy.toString() !== req.userId) {
      return res.status(403).json({ message: 'Not authorized' });
    }
    
    await Announcement.findByIdAndDelete(req.params.id);
    res.json({ message: 'Announcement deleted successfully' });
  } catch (error) {
    console.error('Error deleting announcement:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

router.post('/test-email', auth, async (req, res) => {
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
    
    const mailOptions = {
      from: `"School Administration" <${process.env.EMAIL_USER}>`,
      to: email,
      subject: 'Test Email - School Announcement System',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #2563eb;">Test Email Successful</h2>
          <div style="background-color: #f3f4f6; padding: 20px; border-radius: 8px;">
            <p style="color: #4b5563; line-height: 1.6;">
              This is a test email from the School Announcement System. 
              If you received this email, the email configuration is working correctly.
            </p>
          </div>
          <p style="color: #6b7280; font-size: 14px; margin-top: 20px;">
            Sent at: ${new Date().toLocaleString()}
          </p>
        </div>
      `
    };

    await transporter.sendMail(mailOptions);
    res.json({ message: 'Test email sent successfully' });
  } catch (error) {
    console.error('Test email failed:', error);
    res.status(500).json({ message: 'Failed to send test email: ' + error.message });
  }
});

module.exports = router;