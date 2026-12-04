import React, { useState, useEffect, useCallback } from 'react';
import { Download, RefreshCw, ClipboardList } from 'lucide-react';
import api from '../../utils/api';
import ThemeCard from '../ui/ThemeCard';
import BlurText from '../reactbits/BlurText/BlurText';
import { EmptyState, RevealSection, StatusPill } from '../ui/MotionPrimitives';

const AttendanceManagement = () => {
  const [attendanceRecords, setAttendanceRecords] = useState([]);
  const [filterDate, setFilterDate] = useState('');
  const [filterClass, setFilterClass] = useState('');
  const [loading, setLoading] = useState(false);

  const fetchAttendanceRecords = useCallback(async () => {
    setLoading(true);
    try {
      const params = {};
      if (filterDate) params.date = filterDate;
      if (filterClass) params.class = filterClass;

      const response = await api.get('/attendance/admin', { params });
      setAttendanceRecords(response.data || []);
    } catch (error) {
      console.error('Error fetching attendance records:', error);
    } finally {
      setLoading(false);
    }
  }, [filterDate, filterClass]);

  useEffect(() => {
    fetchAttendanceRecords();
  }, [fetchAttendanceRecords]);

  const exportToCSV = () => {
    const headers = ['Date', 'Class', 'Student Name', 'Student ID', 'Status', 'Subject', 'Marked By'];
    const csvData = attendanceRecords.map((record) => [
      new Date(record.date).toLocaleDateString(),
      record.student?.class || 'N/A',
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
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#17b88b] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#149e77] cursor-pointer"
          >
            <Download className="h-4 w-4" />
            Export CSV
          </button>
        </div>
      </RevealSection>

      <ThemeCard className="!p-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
          <div>
            <label className="block text-xs font-semibold text-slate-500 mb-1">Filter by Date</label>
            <input
              type="date"
              value={filterDate}
              onChange={(e) => setFilterDate(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-white/10 dark:bg-[#181818]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-500 mb-1">Filter by Class</label>
            <input
              type="text"
              value={filterClass}
              onChange={(e) => setFilterClass(e.target.value)}
              placeholder="e.g., CSE-4A"
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-white/10 dark:bg-[#181818]"
            />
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
            {(filterDate || filterClass) && (
              <button
                type="button"
                onClick={() => {
                  setFilterDate('');
                  setFilterClass('');
                }}
                className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-500 dark:border-white/10"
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
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Marked By</th>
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
                      <StatusPill
                        status={
                          record.status === 'present'
                            ? 'success'
                            : record.status === 'absent'
                            ? 'danger'
                            : 'warning'
                        }
                      >
                        {record.status}
                      </StatusPill>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">
                      {record.markedBy?.name || 'System'}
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
