const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true
  },
  email: {
    type: String,
    required: true,
    unique: true,
    trim: true,
    lowercase: true
  },
  password: {
    type: String,
    required: true
  },
  role: {
    type: String,
    enum: ['admin', 'teacher', 'student'],
    required: true
  },
  class: {
    type: String,
    default: '',
    trim: true
  },
  department: {
    type: String,
    default: 'Computer Science',
    trim: true
  },
  semester: {
    type: Number,
    default: 1
  },
  section: {
    type: String,
    default: 'A',
    trim: true
  },
  maxWeeklyHours: {
    type: Number,
    default: 18
  },
  baseSalary: {
    type: Number,
    default: 45000
  },
  profile: {
    gender: {
      type: String,
      enum: ['male', 'female', 'other'],
      default: 'other'
    },
    dob: {
      type: Date,
      default: null
    },
    mobileNo: {
      type: String,
      default: ''
    },
    photo: {
      type: String,
      default: ''
    },
    aadharNo: {
      type: String,
      default: ''
    },
    uniqueId: {
      type: String,
      default: ''
    },
    subjects: {
      type: [String],
      default: []
    },
    experience: {
      type: Number,
      default: 0
    }
  },
  isActive: {
    type: Boolean,
    default: true
  }
}, {
  timestamps: true
});

userSchema.index({ email: 1 });
userSchema.index({ role: 1 });
userSchema.index({ class: 1 });
userSchema.index({ department: 1, semester: 1 });

module.exports = mongoose.model('User', userSchema);
