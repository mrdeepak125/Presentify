import React, { useState } from 'react';
import toast from 'react-hot-toast';
import { Copy } from 'lucide-react';
import api from '../../utils/api';
import ThemeCard from '../ui/ThemeCard';

const INITIAL_TEACHER_FORM = {
  name: '',
  email: '',
  password: '',
  gender: '',
  dob: '',
  mobileNo: '',
  subjects: '',
  experience: '',
  department: 'Computer Science',
  maxWeeklyHours: 18,
};

const DEPARTMENTS = [
  'Computer Science',
  'Information Technology',
  'Mathematics',
  'Electronics',
  'Electrical',
  'Mechanical',
  'Civil',
  'Business Administration',
];

const EnhancedAddTeacherForm = ({ onSuccess, onDone, onError }) => {
  const [formData, setFormData] = useState(INITIAL_TEACHER_FORM);
  const [photo, setPhoto] = useState(null);
  const [uploadedPhotoUrl, setUploadedPhotoUrl] = useState('');
  const [photoPreview, setPhotoPreview] = useState('');
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [createdTeacher, setCreatedTeacher] = useState(null);

  const handleChange = (e) => {
    setFormData((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handlePhotoChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      toast.error('File size must be less than 10MB');
      return;
    }
    if (!file.type.startsWith('image/')) {
      toast.error('Only image files are allowed');
      return;
    }
    setPhoto(file);
    setUploadedPhotoUrl('');
    const reader = new FileReader();
    reader.onload = (ev) => setPhotoPreview(ev.target.result);
    reader.readAsDataURL(file);
  };

  const uploadPhoto = async () => {
    if (!photo) return '';
    if (uploadedPhotoUrl) return uploadedPhotoUrl;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('photo', photo);
      const response = await api.post('/admin/upload-photo', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setUploadedPhotoUrl(response.data.photoUrl);
      return response.data.photoUrl;
    } catch {
      toast.error('Photo upload skipped; creating account without photo');
      return '';
    } finally {
      setUploading(false);
    }
  };

  const handleReset = () => {
    setFormData(INITIAL_TEACHER_FORM);
    setPhoto(null);
    setUploadedPhotoUrl('');
    setPhotoPreview('');
    setCreatedTeacher(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.name.trim() || !formData.email.trim()) {
      toast.error('Name and email are required');
      return;
    }
    if (formData.password && formData.password.trim().length < 6) {
      toast.error('Password must be at least 6 characters (or leave blank to auto-generate)');
      return;
    }
    setSubmitting(true);
    try {
      let photoUrl = uploadedPhotoUrl || '';
      if (photo && !photoUrl) {
        photoUrl = await uploadPhoto();
      }
      const response = await api.post('/admin/add-teacher', {
        ...formData,
        photo: photoUrl || '',
      });
      setCreatedTeacher({
        name: formData.name,
        email: formData.email,
        password: response.data.password,
      });
      toast.success('Faculty member added!');
      if (onSuccess) onSuccess(response.data.teacher);
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to add teacher';
      toast.error(msg);
      if (onError) onError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const copyCredentials = () => {
    if (!createdTeacher) return;
    navigator.clipboard?.writeText(
      `Email: ${createdTeacher.email}\nPassword: ${createdTeacher.password}`
    );
    toast.success('Credentials copied!');
  };

  return (
    <ThemeCard>
      <h3 className="font-display text-lg font-bold mb-4">Add Faculty Member</h3>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[
            ['name', 'Full Name *', 'text', true, 'Dr. Ananya Verma'],
            ['email', 'Email *', 'email', true, 'ananya@presentify.edu'],
            ['password', 'Password (optional — leave blank to auto-generate)', 'text', false, 'Min 6 chars or leave blank'],
            ['subjects', 'Subjects (comma separated)', 'text', false, 'Mathematics, DBMS'],
            ['experience', 'Experience (years)', 'number', false, '5'],
            ['maxWeeklyHours', 'Max Weekly Hours', 'number', false, '18'],
            ['mobileNo', 'Mobile Number', 'tel', false, '9876543210'],
            ['dob', 'Date of Birth', 'date', false, ''],
          ].map(([name, label, type, req, placeholder]) => (
            <div key={name}>
              <label className="block text-xs font-semibold text-slate-500 mb-1">{label}</label>
              <input
                type={type}
                name={name}
                value={formData[name]}
                onChange={handleChange}
                required={req}
                placeholder={placeholder}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-white/10 dark:bg-[#181818]"
              />
            </div>
          ))}

          <div>
            <label className="block text-xs font-semibold text-slate-500 mb-1">Department</label>
            <select
              name="department"
              value={formData.department}
              onChange={handleChange}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-white/10 dark:bg-[#181818]"
            >
              {DEPARTMENTS.map((dept) => (
                <option key={dept} value={dept}>
                  {dept}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-500 mb-1">Gender</label>
            <select
              name="gender"
              value={formData.gender}
              onChange={handleChange}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-white/10 dark:bg-[#181818]"
            >
              <option value="">Select Gender</option>
              <option value="male">Male</option>
              <option value="female">Female</option>
              <option value="other">Other</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-500 mb-1">Profile Photo</label>
            <input
              type="file"
              accept="image/*"
              onChange={handlePhotoChange}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs dark:border-white/10 dark:bg-[#181818]"
            />
            {photoPreview && (
              <img src={photoPreview} alt="Preview" className="mt-2 h-16 w-16 rounded-xl object-cover" />
            )}
          </div>
        </div>

        {createdTeacher && (
          <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-4 text-xs space-y-2">
            <div className="font-semibold text-emerald-700 dark:text-emerald-300">
              Faculty Added: {createdTeacher.name} ({createdTeacher.email})
            </div>
            <div>
              Login password:{' '}
              <strong className="font-mono-num">{createdTeacher.password}</strong>
            </div>
            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                onClick={copyCredentials}
                className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/30 bg-white px-3 py-1.5 text-xs font-semibold text-emerald-700 dark:bg-white/10 dark:text-emerald-300 cursor-pointer"
              >
                <Copy className="h-3.5 w-3.5" />
                Copy Credentials
              </button>
              <button
                type="button"
                onClick={handleReset}
                className="rounded-lg bg-[#17b88b] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#149e77] cursor-pointer"
              >
                Add Another Faculty
              </button>
              {onDone && (
                <button
                  type="button"
                  onClick={onDone}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 dark:border-white/15 dark:bg-white/5 dark:text-slate-200 cursor-pointer"
                >
                  View Directory
                </button>
              )}
            </div>
          </div>
        )}

        <button
          type="submit"
          disabled={uploading || submitting}
          className="rounded-xl bg-[#17b88b] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#149e77] disabled:opacity-50 cursor-pointer"
        >
          {uploading ? 'Uploading Photo...' : submitting ? 'Saving Faculty...' : 'Create Faculty Account'}
        </button>
      </form>
    </ThemeCard>
  );
};

export default EnhancedAddTeacherForm;
