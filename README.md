# Attendance System

A comprehensive school management platform for administrators, teachers, and students.

---

## ✅ Admin Portal

- **User Management:** Add, edit, and manage teachers and students
- **Attendance Tracking:** View and export attendance records
- **Announcement System:** Send notifications to all users, teachers only, or students only
- **Timetable Management:** Create and manage class schedules
- **Dashboard Analytics:** View statistics on users and attendance
- **Password Management:** Reset passwords for users

## ✅ Teacher Portal

- **Class-based Attendance:** Mark attendance by class and subject
- **Timetable View:** Access personal teaching schedule
- **Homework Management:** Assign and manage homework
- **Announcement Access:** Receive and view announcements
- **Password Change:** Update personal password

## ✅ Student Portal

- **Personal Timetable:** View class schedule
- **Attendance Records:** Check personal attendance history
- **Homework Access:** View assigned homework
- **Announcement Access:** Receive school announcements
- **Password Change:** Update personal password

## ✅ Technical Features

- **Role-based Access Control:** Secure access for admin, teachers, and students
- **Cloudinary Integration:** Secure image storage for user profiles
- **Email Notifications:** Automated email announcements
- **RESTful API:** Clean and well-documented backend API
- **Responsive Design:** Works on desktop, tablet, and mobile devices
- **JWT Authentication:** Secure login system
- **Data Export:** CSV export functionality for attendance records

---

## 🚀 Quick Start

### Prerequisites

- Node.js (v14 or higher)
- MongoDB (v4.4 or higher)
- npm or yarn

### Installation

Clone the repository:

```bash
git clone https://github.com/yourusername/attendance-system.git
cd attendance-system
```

#### Backend Setup

```bash
cd backend
npm install
```

#### Frontend Setup

```bash
cd frontend
npm install
```

### Environment Configuration

Copy `.env.example` to `.env` in both backend and frontend directories.

Configure your environment variables:

- MongoDB connection string
- JWT secret key
- Cloudinary credentials (for image uploads)
- Email service credentials (for notifications)

### Start the Application

```bash
# Start backend (from backend directory)
npm run dev

# Start frontend (from frontend directory)
npm run dev
```

### Access the Application

- **Frontend:** http://localhost:3000
- **Backend API:** http://localhost:5000

---

## 📁 Project Structure

```
attendance-system/
├── backend/
│   ├── models/          # MongoDB models
│   ├── routes/          # API routes
│   ├── middleware/      # Custom middleware
│   ├── utils/           # Utility functions
│   └── server.js        # Main server file
├── frontend/
│   ├── src/
│   │   ├── components/  # Reusable components
│   │   ├── pages/       # Page components
│   │   ├── hooks/       # Custom React hooks
│   │   └── utils/       # Utility functions
│   └── public/          # Static assets
└── README.md
```

---

## 🔧 Configuration

### Environment Variables

#### Backend (`.env`)

```env
MONGODB_URI=mongodb://localhost:27017/attendance_system
PORT=5000
JWT_SECRET=your_jwt_secret_here
CLOUDINARY_CLOUD_NAME=your_cloudinary_name
CLOUDINARY_API_KEY=your_cloudinary_api_key
CLOUDINARY_API_SECRET=your_cloudinary_api_secret
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_USER=your.email@gmail.com
EMAIL_PASS=your_app_password
```

#### Frontend (`.env`)

```env
VITE_API_BASE_URL=http://localhost:5000/api
```

---

## 🎯 Usage

### For Administrators

- Login with admin credentials
- Add teachers and students through the user management system
- Create class timetables
- Send announcements to specific user groups
- Monitor attendance records and export data

### For Teachers

- Login with assigned credentials
- View teaching timetable
- Mark attendance for assigned classes
- Assign homework to students
- Receive school announcements

### For Students

- Login with student ID and password
- View personal timetable
- Check attendance records
- Access assigned homework
- Receive announcements

---

## 📊 API Documentation

The system provides a comprehensive REST API:

### Authentication Endpoints

- `POST /api/auth/login` - User login
- `POST /api/auth/change-password` - Password change

### Admin Endpoints

- `GET /api/admin/stats` - Get dashboard statistics
- `GET /api/admin/users` - Get all users
- `POST /api/admin/add-teacher` - Add new teacher
- `POST /api/admin/add-student` - Add new student
- `PUT /api/admin/user/:id` - Update user
- `POST /api/admin/reset-password/:id` - Reset user password

### Attendance Endpoints

- `POST /api/attendance/mark` - Mark attendance
- `GET /api/attendance/admin` - Get attendance records

### Announcement Endpoints

- `POST /api/announcement` - Create announcement
- `GET /api/announcement` - Get announcements
- `DELETE /api/announcement/:id` - Delete announcement

---

## 🛠️ Technology Stack

### Frontend

- React.js - UI framework
- Vite - Build tool
- Tailwind CSS - Styling
- Axios - HTTP client

### Backend

- Node.js - Runtime environment
- Express.js - Web framework
- MongoDB - Database
- Mongoose - ODM
- JWT - Authentication
- Cloudinary - Image storage
- Nodemailer - Email service

---

## 🤝 Contributing

We welcome contributions! Please follow these steps:

1. Fork the project
2. Create your feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit your changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to the branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

---

## 📝 License

This project is licensed under the MIT License - see the LICENSE file for details.

---

## 🙏 Acknowledgments

- Government of Punjab - Department of Higher Education
- ASER 2024 Report for highlighting administrative challenges in rural schools
- Open source community for various libraries and tools

---

## 📞 Support

For support, please email your support team or create an issue in the GitHub repository.

---

## 🗺️ Roadmap

- Mobile app development
- Offline functionality
- SMS notifications
- Multi-language support
- Advanced reporting features
- Integration with government portals
