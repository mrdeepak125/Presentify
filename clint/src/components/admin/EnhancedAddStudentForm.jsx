import React, { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import { Copy } from 'lucide-react';
import api from '../../utils/api';
import ThemeCard from '../ui/ThemeCard';

const DEPT_PREFIX = {
  'Computer Science': 'CSE',
  'Information Technology': 'IT',
  Mathematics: 'MTH',
  Electronics: 'ECE',
  Electrical: 'EEE',
  Mechanical: 'ME',
  Civil: 'CE',
  'Business Administration': 'BBA',
};

const buildClassCode = (department, semester, section) => {
  const prefix =
    DEPT_PREFIX[department] ||
    String(department || 'GEN')
      .trim()
      .slice(0, 3)
      .toUpperCase();
  return `${prefix}-${semester || 1}${String(section || 'A').toUpperCase()}`;
};

const INITIAL_STUDENT_FORM = {
  name: '',
  email: '',
  password: '',
  gender: '',
  dob: '',
  mobileNo: '',
  aadharNo: '',
  department: 'Computer Science',
  semester: 1,
  section: 'A',
  className: 'CSE-1A',
};

const EnhancedAddStudentForm = ({ onSuccess, onDone, onError }) => {
  const [formData, setFormData] = useState(INITIAL_STUDENT_FORM);
  const [classes, setClasses] = useState([]);
  const [classManuallyEdited, setClassManuallyEdited] = useState(false);
  const [photo, setPhoto] = useState(null);
  const [uploadedPhotoUrl, setUploadedPhotoUrl] = useState('');
  const [photoPreview, setPhotoPreview] = useState('');
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [createdCredentials, setCreatedCredentials] = useState(null);

  useEffect(() => {
    api.get('/admin/classes').then((r) => setClasses(r.data || [])).catch(() => {});
  }, []);

  const handleChange = (e) => {
    const { name, value } = e.target;
    if (name === 'className') {
      setClassManuallyEdited(true);
      setFormData((prev) => ({ ...prev, className: value }));
      return;
    }

    setFormData((prev) => {
      const next = { ...prev, [name]: value };
      if (!classManuallyEdited && (name === 'department' || name === 'semester' || name === 'section')) {
        next.className = buildClassCode(next.department, next.semester, next.section);
      }
      return next;
    });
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

  const handleResetForm = () => {
    setFormData(INITIAL_STUDENT_FORM);
    setClassManuallyEdited(false);
    setPhoto(null);
    setUploadedPhotoUrl('');
    setPhotoPreview('');
    setCreatedCredentials(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.name.trim() || !formData.email.trim() || !formData.className.trim()) {
      toast.error('Name, email, and class code are required');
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
      const response = await api.post('/admin/add-student', {
        ...formData,
        semester: Number(formData.semester) || 1,
        photo: photoUrl || '',
      });
      setCreatedCredentials({
        name: formData.name,
        email: formData.email,
        className: formData.className,
        uniqueId: response.data.uniqueId,
        password: response.data.password,
      });
      toast.success('Student account created & fee ledgers synced!');
      if (onSuccess) onSuccess(response.data.student);
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to add student';
      toast.error(msg);
      if (onError) onError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const copyCredentials = () => {
    if (!createdCredentials) return;
    navigator.clipboard?.writeText(
      `Email: ${createdCredentials.email}\nPassword: ${createdCredentials.password}\nStudent ID: ${createdCredentials.uniqueId}`
    );
    toast.success('Credentials copied!');
  };

  return (
    <ThemeCard>
      <h3 className="font-display text-lg font-bold mb-1">Enroll New Student</h3>
      <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
        Select department, semester, and section. Class code auto-fills (e.g., CSE-1A) and fee ledgers auto-assign.
      </p>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-500 mb-1">Full Name *</label>
            <input
              type="text"
              name="name"
              value={formData.name}
              onChange={handleChange}
              required
              placeholder="Student full name"
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-white/10 dark:bg-[#181818]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-500 mb-1">Email *</label>
            <input
              type="email"
              name="email"
              value={formData.email}
              onChange={handleChange}
              required
              placeholder="student@presentify.edu"
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-white/10 dark:bg-[#181818]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-500 mb-1">
              Password (optional — auto-generated if blank)
            </label>
            <input
              type="text"
              name="password"
              value={formData.password}
              onChange={handleChange}
              placeholder="Min 6 chars or leave blank"
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-white/10 dark:bg-[#181818]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-500 mb-1">Department</label>
            <select
              name="department"
              value={formData.department}
              onChange={handleChange}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-white/10 dark:bg-[#181818]"
            >
              {Object.keys(DEPT_PREFIX).map((dept) => (
                <option key={dept} value={dept}>
                  {dept}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1">Semester *</label>
              <select
                name="semester"
                value={formData.semester}
                onChange={handleChange}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-white/10 dark:bg-[#181818]"
              >
                {[1, 2, 3, 4, 5, 6, 7, 8].map((sem) => (
                  <option key={sem} value={sem}>
                    Semester {sem}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1">Section *</label>
              <select
                name="section"
                value={formData.section}
                onChange={handleChange}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-white/10 dark:bg-[#181818]"
              >
                {['A', 'B', 'C', 'D'].map((sec) => (
                  <option key={sec} value={sec}>
                    Section {sec}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-500 mb-1">
              Class / Batch Code *
            </label>
            <input
              type="text"
              name="className"
              list="student-existing-classes"
              value={formData.className}
              onChange={handleChange}
              required
              placeholder="e.g., CSE-4A"
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-white/10 dark:bg-[#181818]"
            />
            <datalist id="student-existing-classes">
              {classes.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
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
            <label className="block text-xs font-semibold text-slate-500 mb-1">Mobile Number</label>
            <input
              type="tel"
              name="mobileNo"
              value={formData.mobileNo}
              onChange={handleChange}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-white/10 dark:bg-[#181818]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-500 mb-1">Aadhar Number</label>
            <input
              type="text"
              name="aadharNo"
              value={formData.aadharNo}
              onChange={handleChange}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-white/10 dark:bg-[#181818]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-500 mb-1">Date of Birth</label>
            <input
              type="date"
              name="dob"
              value={formData.dob}
              onChange={handleChange}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-white/10 dark:bg-[#181818]"
            />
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

        {createdCredentials && (
          <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-4 text-xs space-y-2">
            <div className="font-semibold text-emerald-700 dark:text-emerald-300">
              Student Enrolled: {createdCredentials.name} ({createdCredentials.className})
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div>
                Student ID: <strong className="font-mono-num">{createdCredentials.uniqueId}</strong>
              </div>
              <div>
                Login Password:{' '}
                <strong className="font-mono-num">{createdCredentials.password}</strong>
              </div>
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
                onClick={handleResetForm}
                className="rounded-lg bg-[#17b88b] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#149e77] cursor-pointer"
              >
                Add Another Student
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
          {uploading ? 'Uploading Photo...' : submitting ? 'Saving Student...' : 'Create Student Account'}
        </button>
      </form>
    </ThemeCard>
  );
};

export default EnhancedAddStudentForm;
