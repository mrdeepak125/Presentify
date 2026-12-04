import React, { useState, useEffect, useCallback, useRef } from 'react';
import toast from 'react-hot-toast';
import {
  Award,
  BookOpen,
  Calendar,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Plus,
  Printer,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import api from '../../utils/api';
import ThemeCard from '../ui/ThemeCard';
import CountUp from '../reactbits/CountUp/CountUp';
import BlurText from '../reactbits/BlurText/BlurText';
import { EmptyState, RevealSection, StatusPill } from '../ui/MotionPrimitives';

const ExamResultManagement = ({ userType }) => {
  const isStaff = userType === 'admin' || userType === 'teacher';
  const [exams, setExams] = useState([]);
  const [myResults, setMyResults] = useState({ results: [], overview: {} });
  const [selectedExam, setSelectedExam] = useState(null);
  const [examDetails, setExamDetails] = useState({ results: [], summary: {} });
  const [students, setStudents] = useState([]);
  const [classes, setClasses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [reportModal, setReportModal] = useState(null);
  const [pendingExamModal, setPendingExamModal] = useState(null);
  const panelRef = useRef(null);

  const [examForm, setExamForm] = useState({
    title: '',
    examType: 'Midterm',
    class: '',
    semester: 4,
    department: 'Computer Science',
    startDate: '',
    endDate: '',
    subjects: [{ subjectName: 'Mathematics', subjectCode: 'MA401', maxMarks: 100, passingMarks: 40 }],
  });

  const [marksForm, setMarksForm] = useState({
    studentId: '',
    marks: [],
    remarks: '',
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [examsRes, clsRes] = await Promise.all([
        api.get('/exams'),
        isStaff ? api.get('/admin/classes').catch(() => ({ data: [] })) : Promise.resolve({ data: [] }),
      ]);
      setExams(examsRes.data || []);
      setClasses(clsRes.data || []);

      if (!isStaff) {
        const res = await api.get('/exams/student/my-results');
        setMyResults(res.data || { results: [], overview: {} });
      }
    } catch (err) {
      console.error(err);
      toast.error('Failed to load examination data');
    } finally {
      setLoading(false);
    }
  }, [isStaff]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openExamPanel = async (exam) => {
    if (!isStaff) {
      const existingMine = (myResults.results || []).find(
        (r) => String(r.exam?._id || r.exam) === String(exam._id)
      );
      if (existingMine) {
        setReportModal({ ...existingMine, exam });
        return;
      }
      try {
        const resDetails = await api.get(`/exams/${exam._id}/results`);
        const firstResult = resDetails.data?.results?.[0];
        if (firstResult) {
          setReportModal({ ...firstResult, exam });
        } else {
          setPendingExamModal(exam);
        }
      } catch (err) {
        console.error(err);
        toast.error('Failed to load exam result');
      }
      return;
    }

    setSelectedExam(exam);
    setTimeout(() => {
      panelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 80);
    try {
      const [resDetails, stuRes] = await Promise.all([
        api.get(`/exams/${exam._id}/results`),
        api.get('/teacher/students', { params: { class: exam.class } }),
      ]);
      setExamDetails(resDetails.data);
      setStudents(stuRes.data || []);
      const firstStudentId = stuRes.data?.[0]?._id || '';
      const existingRes = (resDetails.data?.results || []).find(
        (r) => (r.student?._id || r.student) === firstStudentId
      );
      setMarksForm({
        studentId: firstStudentId,
        marks: (exam.subjects || []).map((s) => {
          const prevMark = existingRes?.marks?.find(
            (m) => m.subjectName.toLowerCase() === s.subjectName.toLowerCase()
          );
          return {
            subjectName: s.subjectName,
            obtainedMarks: prevMark ? prevMark.obtainedMarks : '',
            maxMarks: s.maxMarks,
            passingMarks: s.passingMarks,
          };
        }),
        remarks: existingRes?.remarks || '',
      });
    } catch (err) {
      console.error(err);
      toast.error('Failed to load exam results');
    }
  };

  const addSubjectRow = () => {
    setExamForm((prev) => ({
      ...prev,
      subjects: [...prev.subjects, { subjectName: '', subjectCode: '', maxMarks: 100, passingMarks: 40 }],
    }));
  };

  const removeSubjectRow = (idx) => {
    setExamForm((prev) => ({
      ...prev,
      subjects: prev.subjects.filter((_, i) => i !== idx),
    }));
  };

  const handleSubjectChange = (idx, field, val) => {
    setExamForm((prev) => {
      const next = [...prev.subjects];
      next[idx] = { ...next[idx], [field]: val };
      return { ...prev, subjects: next };
    });
  };

  const createExam = async (e) => {
    e.preventDefault();
    try {
      await api.post('/exams', examForm);
      toast.success('Examination created successfully');
      setShowCreate(false);
      setExamForm({
        title: '',
        examType: 'Midterm',
        class: '',
        semester: 4,
        department: 'Computer Science',
        startDate: '',
        endDate: '',
        subjects: [{ subjectName: '', subjectCode: '', maxMarks: 100, passingMarks: 40 }],
      });
      loadData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to create exam');
    }
  };

  const updateExamStatus = async (examId, status) => {
    try {
      await api.patch(`/exams/${examId}/status`, { status });
      toast.success(`Exam marked as ${status}`);
      loadData();
      if (selectedExam?._id === examId) {
        setSelectedExam((prev) => ({ ...prev, status }));
      }
    } catch {
      toast.error('Failed to update status');
    }
  };

  const deleteExam = async (examId) => {
    if (!window.confirm('Delete this examination and all its results?')) return;
    try {
      await api.delete(`/exams/${examId}`);
      toast.success('Exam deleted');
      if (selectedExam?._id === examId) setSelectedExam(null);
      loadData();
    } catch {
      toast.error('Failed to delete exam');
    }
  };

  const submitStudentMarks = async (e) => {
    e.preventDefault();
    if (!marksForm.studentId) {
      toast.error('Select a student');
      return;
    }
    try {
      await api.post(`/exams/${selectedExam._id}/results`, {
        studentId: marksForm.studentId,
        marks: marksForm.marks.map((m) => ({
          ...m,
          obtainedMarks: Number(m.obtainedMarks || 0),
        })),
        remarks: marksForm.remarks,
      });
      toast.success('Marks saved & GPA calculated!');
      openExamPanel(selectedExam);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save marks');
    }
  };

  const exportResultsCSV = () => {
    if (!examDetails.results?.length) return;
    const headers = ['Student Name', 'ID', 'Class', 'Obtained', 'Max', 'Percentage', 'Grade', 'SGPA', 'Status'];
    const rows = examDetails.results.map((r) => [
      r.student?.name || 'Student',
      r.student?.profile?.uniqueId || '',
      r.class,
      r.totalObtained,
      r.totalMax,
      `${r.percentage}%`,
      r.grade,
      r.sgpa,
      r.resultStatus,
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${selectedExam.title.replace(/\s+/g, '_')}_results.csv`;
    a.click();
  };

  return (
    <div className="space-y-6">
      <RevealSection>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <span className="font-mono-num text-[11px] uppercase tracking-[0.18em] text-[#17b88b] font-semibold">
              Academic Evaluation
            </span>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight mt-0.5">
              <BlurText text="Examination & Result Management" delay={40} trigger="load" />
            </h2>
          </div>

          {isStaff && (
            <button
              type="button"
              onClick={() => setShowCreate((v) => !v)}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#17b88b] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#149e77] cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              {showCreate ? 'Close Builder' : 'Create Examination'}
            </button>
          )}
        </div>
      </RevealSection>

      {/* Student Overview KPIs */}
      {!isStaff && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <ThemeCard className="!p-4">
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Exams Taken</div>
            <div className="mt-1 text-2xl font-bold">
              <CountUp to={myResults.overview?.totalExams || 0} trigger="load" />
            </div>
          </ThemeCard>
          <ThemeCard className="!p-4">
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Exams Passed</div>
            <div className="mt-1 text-2xl font-bold text-[#17b88b]">
              <CountUp to={myResults.overview?.passedExams || 0} trigger="load" />
            </div>
          </ThemeCard>
          <ThemeCard className="!p-4">
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Average Score</div>
            <div className="mt-1 text-2xl font-bold">
              <CountUp to={myResults.overview?.avgPercentage || 0} decimals={1} suffix="%" trigger="load" />
            </div>
          </ThemeCard>
          <ThemeCard className="!p-4">
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Cumulative GPA</div>
            <div className="mt-1 text-2xl font-bold text-sky-600 dark:text-sky-400">
              <CountUp to={myResults.overview?.cgpa || 0} decimals={2} trigger="load" />
            </div>
          </ThemeCard>
        </div>
      )}

      {/* Staff Exam Creator */}
      {isStaff && showCreate && (
        <RevealSection>
          <ThemeCard>
            <h3 className="font-display text-lg font-bold mb-4">Schedule New Examination</h3>
            <form onSubmit={createExam} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
                    Exam Title *
                  </label>
                  <input
                    type="text"
                    required
                    value={examForm.title}
                    onChange={(e) => setExamForm({ ...examForm, title: e.target.value })}
                    placeholder="e.g., End-Semester Fall 2026"
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-[#17b88b] dark:border-white/10 dark:bg-[#181818]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
                    Exam Type
                  </label>
                  <select
                    value={examForm.examType}
                    onChange={(e) => setExamForm({ ...examForm, examType: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-[#17b88b] dark:border-white/10 dark:bg-[#181818]"
                  >
                    {['Midterm', 'Final', 'Internal', 'Quiz', 'Practical'].map((t) => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
                    Class / Section *
                  </label>
                  <input
                    type="text"
                    required
                    list="exam-classes-list"
                    value={examForm.class}
                    onChange={(e) => setExamForm({ ...examForm, class: e.target.value })}
                    placeholder="e.g., CSE-4A"
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-[#17b88b] dark:border-white/10 dark:bg-[#181818]"
                  />
                  <datalist id="exam-classes-list">
                    {classes.map((c) => (
                      <option key={c} value={c} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
                    Semester
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="12"
                    value={examForm.semester}
                    onChange={(e) => setExamForm({ ...examForm, semester: Number(e.target.value) })}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-[#17b88b] dark:border-white/10 dark:bg-[#181818]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
                    Start Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={examForm.startDate}
                    onChange={(e) => setExamForm({ ...examForm, startDate: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-[#17b88b] dark:border-white/10 dark:bg-[#181818]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
                    End Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={examForm.endDate}
                    onChange={(e) => setExamForm({ ...examForm, endDate: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-[#17b88b] dark:border-white/10 dark:bg-[#181818]"
                  />
                </div>
              </div>

              <div className="border-t border-slate-200/80 pt-4 dark:border-white/10">
                <div className="flex items-center justify-between mb-3">
                  <h4 className="text-sm font-semibold">Subject Papers</h4>
                  <button
                    type="button"
                    onClick={addSubjectRow}
                    className="text-xs font-semibold text-[#17b88b] hover:underline cursor-pointer"
                  >
                    + Add Subject
                  </button>
                </div>
                <div className="space-y-2.5">
                  {examForm.subjects.map((sub, idx) => (
                    <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center">
                      <input
                        type="text"
                        required
                        placeholder="Subject Name"
                        value={sub.subjectName}
                        onChange={(e) => handleSubjectChange(idx, 'subjectName', e.target.value)}
                        className="sm:col-span-5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-[#17b88b] dark:border-white/10 dark:bg-[#181818]"
                      />
                      <input
                        type="text"
                        placeholder="Code (MA401)"
                        value={sub.subjectCode}
                        onChange={(e) => handleSubjectChange(idx, 'subjectCode', e.target.value)}
                        className="sm:col-span-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-[#17b88b] dark:border-white/10 dark:bg-[#181818]"
                      />
                      <input
                        type="number"
                        placeholder="Max"
                        value={sub.maxMarks}
                        onChange={(e) => handleSubjectChange(idx, 'maxMarks', Number(e.target.value))}
                        className="sm:col-span-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-[#17b88b] dark:border-white/10 dark:bg-[#181818]"
                      />
                      <input
                        type="number"
                        placeholder="Pass"
                        value={sub.passingMarks}
                        onChange={(e) => handleSubjectChange(idx, 'passingMarks', Number(e.target.value))}
                        className="sm:col-span-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-[#17b88b] dark:border-white/10 dark:bg-[#181818]"
                      />
                      {examForm.subjects.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeSubjectRow(idx)}
                          className="sm:col-span-1 flex items-center justify-center rounded-xl p-2 text-rose-500 hover:bg-rose-500/10"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  className="rounded-xl bg-[#17b88b] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#149e77] cursor-pointer"
                >
                  Save Examination
                </button>
              </div>
            </form>
          </ThemeCard>
        </RevealSection>
      )}

      {/* Exams List */}
      {loading ? (
        <div className="py-12 text-center text-sm text-slate-500">Loading examinations...</div>
      ) : exams.length === 0 ? (
        <EmptyState
          icon={Award}
          title="No examinations scheduled yet"
          description={
            isStaff
              ? 'Create your first examination to enter subject-wise marks and auto-generate report cards.'
              : 'Your upcoming examinations and published report cards will appear here.'
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {exams.map((exam) => (
            <ThemeCard key={exam._id} className="flex flex-col justify-between">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <StatusPill
                      status={
                        exam.status === 'published'
                          ? 'success'
                          : exam.status === 'ongoing'
                          ? 'warning'
                          : 'info'
                      }
                    >
                      {exam.status}
                    </StatusPill>
                    <h3 className="mt-2 font-display text-lg font-bold">{exam.title}</h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {exam.examType} • {exam.class} • Sem {exam.semester}
                    </p>
                  </div>

                  {isStaff && (
                    <button
                      type="button"
                      onClick={() => deleteExam(exam._id)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/10 hover:text-rose-500"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>

                <div className="mt-4 flex flex-wrap gap-1.5">
                  {(exam.subjects || []).map((s, i) => (
                    <span
                      key={i}
                      className="rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-700 dark:bg-white/5 dark:text-slate-300"
                    >
                      {s.subjectName} ({s.maxMarks})
                    </span>
                  ))}
                </div>
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/70 pt-3 dark:border-white/10">
                <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
                  <Calendar className="h-3.5 w-3.5" />
                  {new Date(exam.startDate).toLocaleDateString()}
                </span>

                <div className="flex items-center gap-2">
                  {isStaff && (
                    <select
                      value={exam.status}
                      onChange={(e) => updateExamStatus(exam._id, e.target.value)}
                      className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-medium dark:border-white/10 dark:bg-[#181818]"
                    >
                      <option value="scheduled">Scheduled</option>
                      <option value="ongoing">Ongoing</option>
                      <option value="published">Published</option>
                    </select>
                  )}
                  <button
                    type="button"
                    onClick={() => openExamPanel(exam)}
                    className="rounded-lg bg-[#17b88b]/12 px-3 py-1.5 text-xs font-semibold text-[#17b88b] hover:bg-[#17b88b]/20 cursor-pointer"
                  >
                    {isStaff ? 'Marks & Results' : 'View Result'}
                  </button>
                </div>
              </div>
            </ThemeCard>
          ))}
        </div>
      )}

      {/* Student My Results / Report Cards */}
      {!isStaff && myResults.results?.length > 0 && (
        <ThemeCard>
          <h3 className="font-display text-lg font-bold mb-4 flex items-center gap-2">
            <FileSpreadsheet className="h-5 w-5 text-[#17b88b]" />
            My Official Report Cards
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {myResults.results.map((res) => (
              <div
                key={res._id}
                className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-4 dark:border-white/10 dark:bg-white/5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="font-semibold text-sm">{res.exam?.title}</div>
                    <div className="text-xs text-slate-500">
                      {res.exam?.examType} • {res.class} • SGPA {res.sgpa}
                    </div>
                  </div>
                  <StatusPill status={res.resultStatus === 'Pass' ? 'success' : 'danger'}>
                    {res.grade} • {res.percentage}%
                  </StatusPill>
                </div>

                <div className="mt-3 space-y-1.5">
                  {res.marks.map((m, i) => (
                    <div key={i} className="flex items-center justify-between text-xs">
                      <span className="text-slate-600 dark:text-slate-300">{m.subjectName}</span>
                      <span className="font-mono-num font-semibold">
                        {m.obtainedMarks}/{m.maxMarks} ({m.grade})
                      </span>
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => setReportModal(res)}
                  className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[#17b88b] hover:underline cursor-pointer"
                >
                  <Printer className="h-3.5 w-3.5" />
                  Open Printable Marksheet
                </button>
              </div>
            ))}
          </div>
        </ThemeCard>
      )}

      {/* Selected Exam Results & Marks Entry Drawer/Panel */}
      {selectedExam && (
        <div ref={panelRef}>
          <ThemeCard>
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-5 border-b border-slate-200/70 pb-4 dark:border-white/10">
            <div>
              <h3 className="font-display text-xl font-bold">{selectedExam.title}</h3>
              <p className="text-xs text-slate-500">
                {selectedExam.class} • Pass Rate: {examDetails.summary?.passRate || 0}% • Class Avg:{' '}
                {examDetails.summary?.avgPercentage || 0}%
              </p>
            </div>
            <div className="flex items-center gap-2">
              {examDetails.results?.length > 0 && (
                <button
                  type="button"
                  onClick={exportResultsCSV}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold hover:border-[#17b88b] dark:border-white/10 cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  Export CSV
                </button>
              )}
              <button
                type="button"
                onClick={() => setSelectedExam(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {isStaff && (
            <form
              onSubmit={submitStudentMarks}
              className="mb-6 rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 dark:border-white/10 dark:bg-white/5"
            >
              <h4 className="text-sm font-bold mb-3 flex items-center gap-2">
                <BookOpen className="h-4 w-4 text-[#17b88b]" />
                Enter / Update Subject-Wise Marks
              </h4>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1">Student</label>
                  <select
                    value={marksForm.studentId}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      const existingRes = (examDetails.results || []).find(
                        (r) => (r.student?._id || r.student) === nextId
                      );
                      setMarksForm({
                        studentId: nextId,
                        marks: (selectedExam.subjects || []).map((s) => {
                          const prevMark = existingRes?.marks?.find(
                            (m) => m.subjectName.toLowerCase() === s.subjectName.toLowerCase()
                          );
                          return {
                            subjectName: s.subjectName,
                            obtainedMarks: prevMark ? prevMark.obtainedMarks : '',
                            maxMarks: s.maxMarks,
                            passingMarks: s.passingMarks,
                          };
                        }),
                        remarks: existingRes?.remarks || '',
                      });
                    }}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-white/10 dark:bg-[#181818]"
                  >
                    <option value="">Select student...</option>
                    {students.map((st) => (
                      <option key={st._id} value={st._id}>
                        {st.name} ({st.profile?.uniqueId || st.email})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1">Remarks (Optional)</label>
                  <input
                    type="text"
                    value={marksForm.remarks}
                    onChange={(e) => setMarksForm({ ...marksForm, remarks: e.target.value })}
                    placeholder="e.g., Consistent performance"
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-white/10 dark:bg-[#181818]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
                {marksForm.marks.map((m, idx) => (
                  <div
                    key={m.subjectName}
                    className="rounded-xl border border-slate-200 bg-white p-3 dark:border-white/10 dark:bg-[#181818]"
                  >
                    <div className="text-xs font-semibold truncate">{m.subjectName}</div>
                    <div className="text-[11px] text-slate-400 mb-1.5">
                      Max {m.maxMarks} • Pass {m.passingMarks}
                    </div>
                    <input
                      type="number"
                      min="0"
                      max={m.maxMarks}
                      required
                      value={m.obtainedMarks}
                      onChange={(e) => {
                        const updated = [...marksForm.marks];
                        updated[idx] = { ...updated[idx], obtainedMarks: e.target.value };
                        setMarksForm({ ...marksForm, marks: updated });
                      }}
                      placeholder="Score"
                      className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm font-mono-num dark:border-white/10 dark:bg-[#202124]"
                    />
                  </div>
                ))}
              </div>

              <button
                type="submit"
                className="rounded-xl bg-[#17b88b] px-4 py-2 text-xs font-semibold text-white hover:bg-[#149e77] cursor-pointer"
              >
                Save & Calculate Grade
              </button>
            </form>
          )}

          {/* Results Table / Cards */}
          {examDetails.results?.length === 0 ? (
            <p className="text-sm text-slate-500 py-6 text-center">No results entered yet for this exam.</p>
          ) : (
            <div className="space-y-3">
              {examDetails.results.map((r) => (
                <div
                  key={r._id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-slate-200/80 p-4 dark:border-white/10"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-sm">{r.student?.name}</span>
                      <span className="font-mono-num text-xs text-slate-400">
                        #{r.student?.profile?.uniqueId || 'N/A'}
                      </span>
                      <StatusPill status={r.resultStatus === 'Pass' ? 'success' : 'danger'}>
                        {r.resultStatus === 'Pass' ? (
                          <CheckCircle2 className="h-3 w-3" />
                        ) : (
                          <XCircle className="h-3 w-3" />
                        )}
                        {r.resultStatus}
                      </StatusPill>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {r.marks.map((m, i) => (
                        <span
                          key={i}
                          className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-mono-num dark:bg-white/5"
                        >
                          {m.subjectName}: {m.obtainedMarks}/{m.maxMarks} ({m.grade})
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center gap-4 shrink-0">
                    <div className="text-right">
                      <div className="font-mono-num text-lg font-bold text-[#17b88b]">
                        {r.percentage}%
                      </div>
                      <div className="text-xs text-slate-500">
                        Grade {r.grade} • SGPA {r.sgpa}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setReportModal({ ...r, exam: selectedExam })}
                      className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold hover:border-[#17b88b] dark:border-white/10 cursor-pointer"
                    >
                      Report
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
          </ThemeCard>
        </div>
      )}

      {/* Pending Result Modal (when faculty hasn't graded/published marks yet) */}
      {pendingExamModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-white/10 dark:bg-[#202124] space-y-4">
            <div className="flex items-start justify-between border-b border-slate-200 pb-3 dark:border-white/10">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-amber-500">
                  Evaluation In Progress
                </div>
                <h3 className="font-display text-lg font-bold mt-0.5">{pendingExamModal.title}</h3>
                <p className="text-xs text-slate-500">
                  {pendingExamModal.examType} • {pendingExamModal.class} • Sem {pendingExamModal.semester}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPendingExamModal(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="rounded-xl border border-amber-500/20 bg-amber-500/8 p-3.5 text-xs text-amber-700 dark:text-amber-300">
              Your marks for this assessment have not been uploaded/graded by faculty yet. Once entered, your official report card and SGPA will appear here automatically.
            </div>

            <div>
              <div className="text-xs font-semibold text-slate-500 mb-2">Exam Subjects & Passing Criteria</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {(pendingExamModal.subjects || []).map((s, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between rounded-lg border border-slate-200/80 px-3 py-2 text-xs dark:border-white/10"
                  >
                    <span className="font-semibold">{s.subjectName}</span>
                    <span className="font-mono-num text-slate-500">
                      Pass {s.passingMarks}/{s.maxMarks}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setPendingExamModal(null)}
                className="rounded-xl bg-[#17b88b] px-4 py-2 text-xs font-semibold text-white hover:bg-[#149e77] cursor-pointer"
              >
                Got It
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Formal Printable Marksheet Modal */}
      {reportModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-2xl rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-white/10 dark:bg-[#202124]">
            <div className="flex items-start justify-between border-b border-slate-200 pb-4 dark:border-white/10">
              <div>
                <div className="text-xs font-bold uppercase tracking-widest text-[#17b88b]">
                  Presentify College Statement of Marks
                </div>
                <h3 className="mt-1 font-display text-xl font-bold">{reportModal.exam?.title}</h3>
                <p className="text-xs text-slate-500">
                  Student: {reportModal.student?.name || JSON.parse(localStorage.getItem('user') || '{}').name} • Class{' '}
                  {reportModal.class}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReportModal(null)}
                className="no-print rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="my-5 overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-left text-xs uppercase text-slate-500 dark:border-white/10">
                    <th className="py-2">Subject</th>
                    <th className="py-2">Obtained</th>
                    <th className="py-2">Max</th>
                    <th className="py-2">Grade</th>
                    <th className="py-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                  {reportModal.marks.map((m, i) => (
                    <tr key={i}>
                      <td className="py-2.5 font-medium">{m.subjectName}</td>
                      <td className="py-2.5 font-mono-num">{m.obtainedMarks}</td>
                      <td className="py-2.5 font-mono-num">{m.maxMarks}</td>
                      <td className="py-2.5 font-semibold">{m.grade}</td>
                      <td className="py-2.5">
                        <StatusPill status={m.status === 'Pass' ? 'success' : 'danger'}>
                          {m.status}
                        </StatusPill>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl bg-slate-50 p-4 dark:bg-white/5">
              <div>
                <div className="text-xs text-slate-500">Grand Total</div>
                <div className="font-mono-num text-lg font-bold">
                  {reportModal.totalObtained} / {reportModal.totalMax}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Percentage</div>
                <div className="font-mono-num text-lg font-bold text-[#17b88b]">
                  {reportModal.percentage}%
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Grade / SGPA</div>
                <div className="font-mono-num text-lg font-bold">
                  {reportModal.grade} ({reportModal.sgpa})
                </div>
              </div>
              <button
                type="button"
                onClick={() => window.print()}
                className="no-print inline-flex items-center gap-1.5 rounded-xl bg-[#17b88b] px-4 py-2 text-xs font-semibold text-white hover:bg-[#149e77] cursor-pointer"
              >
                <Printer className="h-3.5 w-3.5" />
                Print Report Card
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ExamResultManagement;
