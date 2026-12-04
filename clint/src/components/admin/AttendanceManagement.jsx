import React, { useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
import { Download, RefreshCw, ClipboardList, Trash2 } from 'lucide-react';
import api from '../../utils/api';
import ThemeCard from '../ui/ThemeCard';
import BlurText from '../reactbits/BlurText/BlurText';
import { EmptyState, RevealSection } from '../ui/MotionPrimitives';

const AttendanceManagement = () => {
  const [attendanceRecords, setAttendanceRecords] = useState([]);
  const [classes, setClasses] = useState([]);
  const [filterDate, setFilterDate] = useState('');
  const [filterClass, setFilterClass] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [filterSubject, setFilterSubject] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    api.get('/admin/classes').then((r) => setClasses(r.data || [])).catch(() => {});
  }, []);

  const fetchAttendanceRecords = useCallback(async () => {
    setLoading(true);
    try {
      const params = {};
      if (filterDate) params.date = filterDate;
      if (filterClass) params.class = filterClass;
      if (filterStatus) params.status = filterStatus;
      if (filterSubject) params.subject = filterSubject;

      const response = await api.get('/attendance/admin', { params });
      setAttendanceRecords(response.data || []);
    } catch (error) {
      console.error('Error fetching attendance records:', error);
      toast.error('Failed to load attendance logs');
    } finally {
      setLoading(false);
    }
  }, [filterDate, filterClass, filterStatus, filterSubject]);

  useEffect(() => {
    fetchAttendanceRecords();
  }, [fetchAttendanceRecords]);

  const updateRecordStatus = async (id, status) => {
    try {
      await api.patch(`/attendance/${id}`, { status });
      toast.success(`Updated status to ${status}`);
      setAttendanceRecords((prev) =>
        prev.map((r) => (r._id === id ? { ...r, status } : r))
      );
    } catch {
      toast.error('Failed to update status');
    }
  };

  const deleteRecord = async (id) => {
    if (!window.confirm('Delete this attendance entry?')) return;
    try {
      await api.delete(`/attendance/${id}`);
      toast.success('Attendance entry deleted');
      setAttendanceRecords((prev) => prev.filter((r) => r._id !== id));
    } catch {
      toast.error('Failed to delete entry');
    }
  };

  const exportToCSV = () => {
    const headers = ['Date', 'Class', 'Student Name', 'Student ID', 'Status', 'Subject', 'Marked By'];
    const csvData = attendanceRecords.map((record) => [
      new Date(record.date).toLocaleDateString(),
      record.student?.class || record.class || 'N/A',
      record.student?.name || 'Unknown',
      record.student?.profile?.uniqueId || 'N/A',
      record.status,
      record.subject,
      record.markedBy?.name || 'Unknown',
    ]);

    const csvContent = [headers.join(','), ...csvData.map((row) => row.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `attendance_${filterDate || 'all'}.csv`;
    link.click();
  };

  const presentCount = attendanceRecords.filter((r) => r.status === 'present').length;
  const absentCount = attendanceRecords.filter((r) => r.status === 'absent').length;
  const leaveCount = attendanceRecords.filter((r) => r.status === 'leave').length;

  return (
    <div className="space-y-6">
      <RevealSection>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <span className="font-mono-num text-[11px] uppercase tracking-[0.18em] text-[#17b88b] font-semibold">
              Institution Audit Ledger
            </span>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight mt-0.5">
              <BlurText text="Attendance Logs & Export" delay={40} trigger="load" />
            </h2>
          </div>

          <button
            type="button"
            onClick={exportToCSV}
            disabled={attendanceRecords.length === 0}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#17b88b] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#149e77] disabled:opacity-50 cursor-pointer"
          >
            <Download className="h-4 w-4" />
            Export CSV
          </button>
        </div>
      </RevealSection>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <ThemeCard className="!p-3.5">
          <div className="text-xs text-slate-500">Total Records</div>
          <div className="mt-1 font-mono-num text-xl font-bold">{attendanceRecords.length}</div>
        </ThemeCard>
        <ThemeCard className="!p-3.5">
          <div className="text-xs text-slate-500">Present</div>
          <div className="mt-1 font-mono-num text-xl font-bold text-[#17b88b]">{presentCount}</div>
        </ThemeCard>
        <ThemeCard className="!p-3.5">
          <div className="text-xs text-slate-500">Absent</div>
          <div className="mt-1 font-mono-num text-xl font-bold text-rose-500">{absentCount}</div>
        </ThemeCard>
        <ThemeCard className="!p-3.5">
          <div className="text-xs text-slate-500">Leave</div>
          <div className="mt-1 font-mono-num text-xl font-bold text-amber-500">{leaveCount}</div>
        </ThemeCard>
      </div>

      <ThemeCard className="!p-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
          <div>
            <label className="block text-xs font-semibold text-slate-500 mb-1">Date</label>
            <input
              type="date"
              value={filterDate}
              onChange={(e) => setFilterDate(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-white/10 dark:bg-[#181818]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-500 mb-1">Class</label>
            <input
              type="text"
              list="admin-att-classes"
              value={filterClass}
              onChange={(e) => setFilterClass(e.target.value)}
              placeholder="e.g., CSE-4A"
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-white/10 dark:bg-[#181818]"
            />
            <datalist id="admin-att-classes">
              {classes.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-500 mb-1">Subject</label>
            <input
              type="text"
              value={filterSubject}
              onChange={(e) => setFilterSubject(e.target.value)}
              placeholder="Mathematics..."
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-white/10 dark:bg-[#181818]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-500 mb-1">Status</label>
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-white/10 dark:bg-[#181818]"
            >
              <option value="">All Status</option>
              <option value="present">Present</option>
              <option value="absent">Absent</option>
              <option value="leave">Leave</option>
            </select>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={fetchAttendanceRecords}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold hover:border-[#17b88b] dark:border-white/10 dark:bg-white/5 cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </button>
            {(filterDate || filterClass || filterStatus || filterSubject) && (
              <button
                type="button"
                onClick={() => {
                  setFilterDate('');
                  setFilterClass('');
                  setFilterStatus('');
                  setFilterSubject('');
                }}
                className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-500 dark:border-white/10 cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>
        </div>
      </ThemeCard>

      {loading ? (
        <div className="py-12 text-center text-sm text-slate-500">Loading attendance logs...</div>
      ) : attendanceRecords.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title="No attendance records found"
          description="Try clearing filters or mark attendance from the Faculty portal."
        />
      ) : (
        <ThemeCard className="!p-0 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-left text-xs uppercase text-slate-500 dark:border-white/10 dark:bg-white/5">
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Student</th>
                  <th className="px-4 py-3">Class</th>
                  <th className="px-4 py-3">Subject</th>
                  <th className="px-4 py-3">Status (Editable)</th>
                  <th className="px-4 py-3">Marked By</th>
                  <th className="px-4 py-3">Del</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                {attendanceRecords.map((record) => (
                  <tr key={record._id}>
                    <td className="px-4 py-3 font-mono-num text-xs text-slate-500 whitespace-nowrap">
                      {new Date(record.date).toLocaleDateString()}
                    </td>
                    <td className="px-4 py-3 font-medium">
                      {record.student?.name || 'Unknown'}
                      <span className="ml-2 font-mono-num text-xs text-slate-400">
                        #{record.student?.profile?.uniqueId || 'N/A'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs">{record.student?.class || record.class || 'N/A'}</td>
                    <td className="px-4 py-3 text-xs font-medium">
                      {record.subject}
                      {record.periodNumber ? ` (P${record.periodNumber})` : ''}
                    </td>
                    <td className="px-4 py-3">
                      <select
                        value={record.status}
                        onChange={(e) => updateRecordStatus(record._id, e.target.value)}
                        className={`rounded-lg border px-2 py-1 text-xs font-semibold capitalize cursor-pointer ${
                          record.status === 'present'
                            ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                            : record.status === 'absent'
                            ? 'border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300'
                            : 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300'
                        }`}
                      >
                        <option value="present" className="text-slate-900">present</option>
                        <option value="absent" className="text-slate-900">absent</option>
                        <option value="leave" className="text-slate-900">leave</option>
                      </select>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">
                      {record.markedBy?.name || 'System'}
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => deleteRecord(record._id)}
                        className="rounded-lg p-1 text-slate-400 hover:bg-rose-500/10 hover:text-rose-500 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </ThemeCard>
      )}
    </div>
  );
};

export default AttendanceManagement;
