import React, { useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
import { UserPlus, Users } from 'lucide-react';
import api from '../../utils/api';
import ThemeCard from '../ui/ThemeCard';
import CountUp from '../reactbits/CountUp/CountUp';
import BlurText from '../reactbits/BlurText/BlurText';
import EnhancedAddTeacherForm from './EnhancedAddTeacherForm';
import EnhancedAddStudentForm from './EnhancedAddStudentForm';
import UserList from './UserList';
import { RevealSection } from '../ui/MotionPrimitives';

const EnhancedUserManagement = () => {
  const [activeForm, setActiveForm] = useState('list');
  const [stats, setStats] = useState({ totalStudents: 0, totalTeachers: 0, totalAdmins: 0 });

  const fetchStats = useCallback(async () => {
    try {
      const response = await api.get('/admin/stats');
      setStats(response.data);
    } catch (error) {
      console.error('Error fetching stats:', error);
    }
  }, []);

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  return (
    <div className="space-y-6">
      <RevealSection>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <span className="font-mono-num text-[11px] uppercase tracking-[0.18em] text-[#17b88b] font-semibold">
              Identity & Access Directory
            </span>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight mt-0.5">
              <BlurText text="User Management" delay={40} trigger="load" />
            </h2>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setActiveForm('list')}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold cursor-pointer ${
                activeForm === 'list'
                  ? 'bg-[#17b88b] text-white'
                  : 'border border-slate-200 bg-white text-slate-600 dark:border-white/10 dark:bg-[#202124] dark:text-slate-300'
              }`}
            >
              <Users className="h-3.5 w-3.5" />
              Directory
            </button>
            <button
              type="button"
              onClick={() => setActiveForm('teacher')}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold cursor-pointer ${
                activeForm === 'teacher'
                  ? 'bg-[#17b88b] text-white'
                  : 'border border-slate-200 bg-white text-slate-600 dark:border-white/10 dark:bg-[#202124] dark:text-slate-300'
              }`}
            >
              <UserPlus className="h-3.5 w-3.5" />
              Add Faculty
            </button>
            <button
              type="button"
              onClick={() => setActiveForm('student')}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold cursor-pointer ${
                activeForm === 'student'
                  ? 'bg-[#17b88b] text-white'
                  : 'border border-slate-200 bg-white text-slate-600 dark:border-white/10 dark:bg-[#202124] dark:text-slate-300'
              }`}
            >
              <UserPlus className="h-3.5 w-3.5" />
              Add Student
            </button>
          </div>
        </div>
      </RevealSection>

      <div className="grid grid-cols-3 gap-4">
        <ThemeCard className="!p-4">
          <div className="text-xs text-slate-500">Students</div>
          <div className="mt-1 text-2xl font-bold text-[#17b88b]">
            <CountUp to={stats.totalStudents || 0} trigger="load" />
          </div>
        </ThemeCard>
        <ThemeCard className="!p-4">
          <div className="text-xs text-slate-500">Faculty</div>
          <div className="mt-1 text-2xl font-bold">
            <CountUp to={stats.totalTeachers || 0} trigger="load" />
          </div>
        </ThemeCard>
        <ThemeCard className="!p-4">
          <div className="text-xs text-slate-500">Admins</div>
          <div className="mt-1 text-2xl font-bold">
            <CountUp to={stats.totalAdmins || 0} trigger="load" />
          </div>
        </ThemeCard>
      </div>

      {activeForm === 'teacher' ? (
        <EnhancedAddTeacherForm
          onSuccess={() => {
            fetchStats();
          }}
          onDone={() => setActiveForm('list')}
          onError={(err) => toast.error(typeof err === 'string' ? err : 'Failed to add faculty')}
        />
      ) : activeForm === 'student' ? (
        <EnhancedAddStudentForm
          onSuccess={() => {
            fetchStats();
          }}
          onDone={() => setActiveForm('list')}
          onError={(err) => toast.error(typeof err === 'string' ? err : 'Failed to add student')}
        />
      ) : (
        <UserList
          onUpdate={() => {
            toast.success('User directory updated');
            fetchStats();
          }}
          onError={(msg) => toast.error(msg || 'Operation failed')}
        />
      )}
    </div>
  );
};

export default EnhancedUserManagement;
