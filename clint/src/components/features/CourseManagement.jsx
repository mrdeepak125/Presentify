import React, { useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
import { BookOpen, Check, Layers, Plus, Trash2, UserCheck, UserPlus, Users } from 'lucide-react';
import api from '../../utils/api';
import ThemeCard from '../ui/ThemeCard';
import BlurText from '../reactbits/BlurText/BlurText';
import CountUp from '../reactbits/CountUp/CountUp';
import QuickAddTeacherModal from '../admin/QuickAddTeacherModal';
import { EmptyState, RevealSection, StatusPill } from '../ui/MotionPrimitives';

const CourseManagement = ({ userType }) => {
  const isAdmin = userType === 'admin';
  const isStudent = userType === 'student';
  const user = JSON.parse(localStorage.getItem('user') || '{}');

  const [courses, setCourses] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [registrations, setRegistrations] = useState([]);
  const [myReg, setMyReg] = useState({ availableCourses: [], registration: null, semester: user.semester || 4 });
  const [selectedIds, setSelectedIds] = useState([]);
  const [selectedSem, setSelectedSem] = useState(user.semester || 4);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [showQuickTeacher, setShowQuickTeacher] = useState(false);

  const [form, setForm] = useState({
    code: '',
    title: '',
    department: 'Computer Science',
    semester: 4,
    credits: 4,
    type: 'Core',
    weeklyLectures: 4,
    assignedTeacher: '',
    sections: 'CSE-4A',
    maxSeats: 60,
    description: '',
  });

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      if (isStudent) {
        const res = await api.get('/courses/my-registration', { params: { semester: selectedSem } });
        setMyReg(res.data);
        const existingIds = (res.data?.registration?.courses || []).map((c) => c._id);
        setSelectedIds(existingIds);
      } else {
        const [cRes, tRes, rRes] = await Promise.allSettled([
          api.get('/courses'),
          isAdmin ? api.get('/admin/teachers') : Promise.resolve({ data: [] }),
          api.get('/courses/registrations'),
        ]);
        const list = cRes.status === 'fulfilled' ? cRes.value.data || [] : [];
        setCourses(
          userType === 'teacher'
            ? list.filter((c) => c.assignedTeacher?._id === user.id || c.assignedTeacher === user.id)
            : list
        );
        setTeachers(tRes.status === 'fulfilled' ? tRes.value.data || [] : []);
        setRegistrations(rRes.status === 'fulfilled' ? rRes.value.data || [] : []);
        if (cRes.status !== 'fulfilled') {
          toast.error('Failed to load courses');
        }
      }
    } catch {
      toast.error('Failed to load courses');
    } finally {
      setLoading(false);
    }
  }, [isAdmin, isStudent, selectedSem, user.id, userType]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  const createCourse = async (e) => {
    e.preventDefault();
    try {
      await api.post('/courses', form);
      toast.success('Course created');
      setShowCreate(false);
      setForm({
        code: '',
        title: '',
        department: 'Computer Science',
        semester: 4,
        credits: 4,
        type: 'Core',
        weeklyLectures: 4,
        assignedTeacher: '',
        sections: 'CSE-4A',
        maxSeats: 60,
        description: '',
      });
      fetchAll();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to create course');
    }
  };

  const assignFaculty = async (courseId, assignedTeacher) => {
    try {
      await api.put(`/courses/${courseId}`, { assignedTeacher });
      toast.success('Faculty assignment updated');
      fetchAll();
    } catch {
      toast.error('Failed to assign faculty');
    }
  };

  const deleteCourse = async (id) => {
    if (!window.confirm('Delete this course?')) return;
    try {
      await api.delete(`/courses/${id}`);
      toast.success('Course removed');
      fetchAll();
    } catch {
      toast.error('Delete failed');
    }
  };

  const toggleSelect = (courseId) => {
    setSelectedIds((prev) =>
      prev.includes(courseId) ? prev.filter((id) => id !== courseId) : [...prev, courseId]
    );
  };

  const submitRegistration = async () => {
    if (selectedIds.length === 0) {
      toast.error('Select at least one subject');
      return;
    }
    try {
      await api.post('/courses/register', { semester: selectedSem, courseIds: selectedIds });
      toast.success('Semester subject registration saved!');
      fetchAll();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Registration failed');
    }
  };

  const selectedCredits = (myReg.availableCourses || [])
    .filter((c) => selectedIds.includes(c._id))
    .reduce((s, c) => s + (c.credits || 0), 0);

  return (
    <div className="space-y-6">
      <RevealSection>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <span className="font-mono-num text-[11px] uppercase tracking-[0.18em] text-[#17b88b] font-semibold">
              Curriculum & Enrollment
            </span>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight mt-0.5">
              <BlurText
                text={isStudent ? 'Semester Subject Registration' : 'Course & Section Management'}
                delay={40}
                trigger="load"
              />
            </h2>
          </div>

          {isAdmin && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowQuickTeacher(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/35 bg-[#17b88b]/10 px-3.5 py-2.5 text-xs font-semibold text-[#17b88b] hover:bg-[#17b88b] hover:text-white cursor-pointer"
              >
                <UserPlus className="h-4 w-4" />
                Add Faculty
              </button>
              <button
                type="button"
                onClick={() => setShowCreate((v) => !v)}
                className="inline-flex items-center gap-2 rounded-xl bg-[#17b88b] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#149e77] cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                {showCreate ? 'Close Builder' : 'Add Course'}
              </button>
            </div>
          )}

          {isStudent && (
            <div className="flex items-center gap-2">
              <label className="text-xs font-semibold text-slate-500">Semester:</label>
              <select
                value={selectedSem}
                onChange={(e) => setSelectedSem(Number(e.target.value))}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold dark:border-white/10 dark:bg-[#202124]"
              >
                {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                  <option key={s} value={s}>Semester {s}</option>
                ))}
              </select>
            </div>
          )}
        </div>
      </RevealSection>

      {/* Admin Course Creation Form */}
      {isAdmin && showCreate && (
        <RevealSection>
          <ThemeCard>
            <h3 className="font-display text-lg font-bold mb-4">Create Course / Subject</h3>
            <form onSubmit={createCourse} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1">Course Code *</label>
                  <input
                    type="text"
                    required
                    value={form.code}
                    onChange={(e) => setForm({ ...form, code: e.target.value })}
                    placeholder="CS406"
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm uppercase dark:border-white/10 dark:bg-[#181818]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-500 mb-1">Subject Title *</label>
                  <input
                    type="text"
                    required
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    placeholder="Database Management Systems"
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-white/10 dark:bg-[#181818]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1">Type</label>
                  <select
                    value={form.type}
                    onChange={(e) => setForm({ ...form, type: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-white/10 dark:bg-[#181818]"
                  >
                    {['Core', 'Elective', 'Lab', 'Project'].map((t) => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1">Semester</label>
                  <input
                    type="number"
                    min="1"
                    max="8"
                    value={form.semester}
                    onChange={(e) => setForm({ ...form, semester: Number(e.target.value) })}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-white/10 dark:bg-[#181818]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1">Credits</label>
                  <input
                    type="number"
                    min="1"
                    max="10"
                    value={form.credits}
                    onChange={(e) => setForm({ ...form, credits: Number(e.target.value) })}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-white/10 dark:bg-[#181818]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1">Weekly Lectures</label>
                  <input
                    type="number"
                    min="1"
                    max="15"
                    value={form.weeklyLectures}
                    onChange={(e) => setForm({ ...form, weeklyLectures: Number(e.target.value) })}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-white/10 dark:bg-[#181818]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1">Assign Faculty</label>
                  <select
                    value={form.assignedTeacher}
                    onChange={(e) => setForm({ ...form, assignedTeacher: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-white/10 dark:bg-[#181818]"
                  >
                    <option value="">Unassigned</option>
                    {teachers.map((t) => (
                      <option key={t._id} value={t._id}>{t.name}</option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-500 mb-1">
                    Sections / Classes (comma separated)
                  </label>
                  <input
                    type="text"
                    value={form.sections}
                    onChange={(e) => setForm({ ...form, sections: e.target.value })}
                    placeholder="CSE-4A, CSE-4B"
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-white/10 dark:bg-[#181818]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-500 mb-1">Department</label>
                  <input
                    type="text"
                    value={form.department}
                    onChange={(e) => setForm({ ...form, department: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-white/10 dark:bg-[#181818]"
                  />
                </div>
              </div>
              <button
                type="submit"
                className="rounded-xl bg-[#17b88b] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#149e77] cursor-pointer"
              >
                Create Course
              </button>
            </form>
          </ThemeCard>
        </RevealSection>
      )}

      {/* Student Subject Registration View */}
      {isStudent ? (
        loading ? (
          <div className="py-12 text-center text-sm text-slate-500">Loading semester subjects...</div>
        ) : (
          <div className="space-y-5">
            <ThemeCard className="!p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-4">
                <div>
                  <div className="text-xs text-slate-500">Selected Subjects</div>
                  <div className="text-xl font-bold font-mono-num">
                    <CountUp to={selectedIds.length} trigger="load" />
                  </div>
                </div>
                <div className="h-8 w-px bg-slate-200 dark:bg-white/10" />
                <div>
                  <div className="text-xs text-slate-500">Total Credits</div>
                  <div className="text-xl font-bold font-mono-num text-[#17b88b]">
                    <CountUp to={selectedCredits} trigger="load" />
                  </div>
                </div>
                {myReg.registration && (
                  <StatusPill status="success">Registered ({myReg.registration.courses?.length} courses)</StatusPill>
                )}
              </div>

              <button
                type="button"
                onClick={submitRegistration}
                className="rounded-xl bg-[#17b88b] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#149e77] cursor-pointer"
              >
                Save Course Registration
              </button>
            </ThemeCard>

            {(myReg.availableCourses || []).length === 0 ? (
              <EmptyState
                icon={BookOpen}
                title={`No subjects offered for Semester ${selectedSem}`}
                description="Ask your administrator to add semester courses."
              />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {myReg.availableCourses.map((course) => {
                  const checked = selectedIds.includes(course._id);
                  return (
                    <ThemeCard
                      key={course._id}
                      onClick={() => toggleSelect(course._id)}
                      className={`cursor-pointer transition ${
                        checked ? '!border-[#17b88b] ring-2 ring-[#17b88b]/20' : ''
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="font-mono-num text-xs font-bold text-[#17b88b]">
                            {course.code}
                          </span>
                          <h3 className="font-display text-base font-bold mt-0.5">{course.title}</h3>
                        </div>
                        <div
                          className={`flex h-6 w-6 items-center justify-center rounded-lg border transition ${
                            checked
                              ? 'border-[#17b88b] bg-[#17b88b] text-white'
                              : 'border-slate-300 dark:border-white/20'
                          }`}
                        >
                          {checked && <Check className="h-3.5 w-3.5" />}
                        </div>
                      </div>

                      <div className="mt-3 flex flex-wrap gap-1.5">
                        <StatusPill status={course.type === 'Core' ? 'info' : 'warning'}>
                          {course.type}
                        </StatusPill>
                        <StatusPill status="neutral">{course.credits} Credits</StatusPill>
                        <StatusPill status="neutral">{course.weeklyLectures} hrs/wk</StatusPill>
                      </div>

                      <div className="mt-3 text-xs text-slate-500">
                        Faculty: {course.assignedTeacher?.name || 'TBA'}
                      </div>
                    </ThemeCard>
                  );
                })}
              </div>
            )}
          </div>
        )
      ) : (
        /* Admin / Teacher Course Directory */
        <>
          {loading ? (
            <div className="py-12 text-center text-sm text-slate-500">Loading courses...</div>
          ) : courses.length === 0 ? (
            <EmptyState
              icon={Layers}
              title="No courses configured"
              description="Add semester-wise courses and assign faculty and sections."
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {courses.map((c) => (
                <ThemeCard key={c._id}>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="font-mono-num text-xs font-bold text-[#17b88b]">
                        {c.code} • Sem {c.semester}
                      </span>
                      <h3 className="font-display text-lg font-bold mt-0.5">{c.title}</h3>
                      <p className="text-xs text-slate-500">{c.department}</p>
                    </div>
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => deleteCourse(c._id)}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/10 hover:text-rose-500"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>

                  <div className="mt-3 flex flex-wrap gap-1.5">
                    <StatusPill status={c.type === 'Core' ? 'info' : 'warning'}>{c.type}</StatusPill>
                    <StatusPill status="neutral">{c.credits} Credits</StatusPill>
                    <StatusPill status="success">
                      <Users className="h-3 w-3" />
                      {c.enrolledCount || 0}/{c.maxSeats}
                    </StatusPill>
                  </div>

                  <div className="mt-4 space-y-2 border-t border-slate-200/70 pt-3 text-xs dark:border-white/10">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-500">Sections:</span>
                      <span className="font-semibold">{(c.sections || []).join(', ') || 'All'}</span>
                    </div>
                    {isAdmin ? (
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-500 flex items-center gap-1">
                          <UserCheck className="h-3.5 w-3.5" /> Faculty:
                        </span>
                        <select
                          value={c.assignedTeacher?._id || ''}
                          onChange={(e) => assignFaculty(c._id, e.target.value)}
                          className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs dark:border-white/10 dark:bg-[#181818]"
                        >
                          <option value="">Unassigned</option>
                          {teachers.map((t) => (
                            <option key={t._id} value={t._id}>{t.name}</option>
                          ))}
                        </select>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between">
                        <span className="text-slate-500">Weekly Lectures:</span>
                        <span className="font-mono-num font-bold">{c.weeklyLectures} hrs</span>
                      </div>
                    )}
                  </div>
                </ThemeCard>
              ))}
            </div>
          )}

          {isAdmin && registrations.length > 0 && (
            <ThemeCard>
              <h3 className="font-display text-lg font-bold mb-3">
                Student Course Registrations ({registrations.length})
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-left text-xs uppercase text-slate-500 dark:border-white/10">
                      <th className="py-2 pr-4">Student</th>
                      <th className="py-2 pr-4">Class / Sem</th>
                      <th className="py-2 pr-4">Registered Subjects</th>
                      <th className="py-2">Credits</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                    {registrations.map((reg) => (
                      <tr key={reg._id}>
                        <td className="py-2.5 pr-4 font-medium">{reg.student?.name}</td>
                        <td className="py-2.5 pr-4 text-xs text-slate-500">
                          {reg.class} • Sem {reg.semester}
                        </td>
                        <td className="py-2.5 pr-4">
                          <div className="flex flex-wrap gap-1">
                            {(reg.courses || []).map((c) => (
                              <span
                                key={c._id}
                                className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-mono-num dark:bg-white/10"
                              >
                                {c.code}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="py-2.5 font-mono-num font-bold text-[#17b88b]">
                          {reg.totalCredits}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </ThemeCard>
          )}
        </>
      )}

      <QuickAddTeacherModal
        open={showQuickTeacher}
        onClose={() => setShowQuickTeacher(false)}
        onCreated={(newTeacher) => {
          if (newTeacher) {
            setTeachers((prev) =>
              [...prev, newTeacher].sort((a, b) => a.name.localeCompare(b.name))
            );
          } else {
            fetchAll();
          }
        }}
      />
    </div>
  );
};

export default CourseManagement;
