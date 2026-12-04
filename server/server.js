const express = require('express');
const fs = require('fs');
const cors = require('cors');
const dotenv = require('dotenv');
const path = require('path');
const fileUpload = require('express-fileupload');

dotenv.config();

const { connectDB, ensureDatabaseReady, getDbStatus } = require('./config/db');
const { startGmailObserver } = require('./services/youpiEmailObserver');

const app = express();
app.set('trust proxy', 1);
const PORT = process.env.PORT || 5000;

// CORS configuration supporting Vite dev server, Vercel frontend, and Authorization headers
const allowedOrigins = (process.env.CORS_ORIGINS || '')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

const corsOptions = {
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.length === 0 || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    return callback(new Error(`Origin ${origin} not allowed by CORS`), false);
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
};

// Middleware
app.use(cors(corsOptions));
app.options('*', cors(corsOptions));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(fileUpload({
  limits: { fileSize: 10 * 1024 * 1024 },
  abortOnLimit: true,
}));

const uploadsDir = process.env.VERCEL ? '/tmp/uploads' : path.join(__dirname, 'uploads');
try {
  fs.mkdirSync(uploadsDir, { recursive: true });
} catch {
  // Serverless environments can have read-only filesystems
}
app.use('/uploads', express.static(uploadsDir));

// Health check endpoint (lazily triggers DB connection on serverless cold starts)
app.get('/api/health', async (req, res) => {
  if (getDbStatus().readyState === 0 && process.env.MONGODB_URI) {
    try {
      await connectDB({ autoSeed: false });
    } catch {
      // Status reported below as DEGRADED
    }
  }
  const db = getDbStatus();
  res.status(db.readyState === 1 ? 200 : 503).json({
    status: db.readyState === 1 ? 'OK' : 'DEGRADED',
    message: 'Intelligent College Management & Attendance Server is running',
    database: db,
    timestamp: new Date().toISOString(),
  });
});

// Ensure MongoDB connection is ready before serving database-backed routes
app.use('/api', ensureDatabaseReady);

// Import routes
const authRoutes = require('./routes/auth');
const adminRoutes = require('./routes/admin');
const teacherRoutes = require('./routes/teachers');
const studentRoutes = require('./routes/students');
const attendanceRoutes = require('./routes/attendance');
const teacherAttendanceRoutes = require('./routes/teacherAttendance');
const announcementRoutes = require('./routes/announcements');
const timetableRoutes = require('./routes/timetable');
const homeworkRoutes = require('./routes/homework');
const examRoutes = require('./routes/exams');
const leaveRoutes = require('./routes/leaves');
const feeRoutes = require('./routes/fees');
const salaryRoutes = require('./routes/salary');
const courseRoutes = require('./routes/courses');
const workloadRoutes = require('./routes/workload');
const feedbackRoutes = require('./routes/feedback');
const intelligenceRoutes = require('./routes/intelligence');

// Use routes
app.use('/api/auth', authRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/teacher', teacherRoutes);
app.use('/api/student', studentRoutes);
app.use('/api/attendance', attendanceRoutes);
app.use('/api/teacher-attendance', teacherAttendanceRoutes);
app.use('/api/announcement', announcementRoutes);
app.use('/api/timetable', timetableRoutes);
app.use('/api/homework', homeworkRoutes);
app.use('/api/exams', examRoutes);
app.use('/api/leaves', leaveRoutes);
app.use('/api/fees', feeRoutes);
app.use('/api/salary', salaryRoutes);
app.use('/api/courses', courseRoutes);
app.use('/api/workload', workloadRoutes);
app.use('/api/feedback', feedbackRoutes);
app.use('/api/intelligence', intelligenceRoutes);

// Error handling middleware
app.use((error, req, res, next) => {
  console.error('Error:', error);
  res.status(error.status || 500).json({
    message: error.message || 'Internal server error',
    error: process.env.NODE_ENV === 'development' ? error.message : 'Something went wrong',
  });
});

// 404 handler for undefined routes
app.use('*', (req, res) => {
  res.status(404).json({ message: 'Route not found' });
});

async function startServer() {
  if (process.env.MONGODB_URI) {
    try {
      await connectDB({ autoSeed: true });
    } catch (err) {
      console.error('Initial MongoDB connection failed (background retry active):', err.message);
    }
  } else {
    console.warn('MONGODB_URI is not defined in environment variables');
  }

  app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
    console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
    startGmailObserver();
  });
}

if (require.main === module) {
  startServer();
}

module.exports = app;
