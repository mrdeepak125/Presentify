import {
  Activity,
  AlertTriangle,
  Award,
  BookOpen,
  Briefcase,
  Calendar,
  CalendarCheck,
  ClipboardCheck,
  CreditCard,
  FileCheck,
  GraduationCap,
  KeyRound,
  LayoutDashboard,
  Megaphone,
  MessageSquareWarning,
  Radar,
  Sparkles,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react';

export const MENU_CONFIG = {
  admin: [
    {
      section: 'Overview',
      items: [
        { id: 'stats', label: 'Command Center', shortLabel: 'Home', icon: LayoutDashboard },
        { id: 'users', label: 'User Directory', shortLabel: 'Users', icon: Users },
      ],
    },
    {
      section: 'Academics',
      items: [
        { id: 'courses', label: 'Courses & Sections', shortLabel: 'Courses', icon: BookOpen },
        { id: 'timetable', label: 'Smart Timetable', shortLabel: 'Schedule', icon: Calendar },
        { id: 'attendance', label: 'Attendance Logs', shortLabel: 'Attend', icon: ClipboardCheck },
        { id: 'teacher-attendance', label: 'Teacher Attendance', shortLabel: 'Faculty Att', icon: CalendarCheck },
        { id: 'exams', label: 'Exams & Results', shortLabel: 'Exams', icon: Award },
      ],
    },
    {
      section: 'Campus Ops',
      items: [
        { id: 'workload', label: 'Faculty Workload', shortLabel: 'Workload', icon: Briefcase },
        { id: 'leaves', label: 'Leave Approvals', shortLabel: 'Leaves', icon: FileCheck },
        { id: 'fees', label: 'Fee Management', shortLabel: 'Fees', icon: CreditCard },
        { id: 'salary', label: 'Faculty Payroll', shortLabel: 'Salary', icon: Wallet },
        { id: 'feedback', label: 'Feedback & Issues', shortLabel: 'Issues', icon: MessageSquareWarning },
        { id: 'announcements', label: 'Announcements', shortLabel: 'Notices', icon: Megaphone },
      ],
    },
    {
      section: 'AI Intelligence',
      items: [
        { id: 'risk', label: 'Student Risk Radar', shortLabel: 'Radar', icon: Radar },
        { id: 'alerts', label: 'Explainable Alerts', shortLabel: 'Alerts', icon: AlertTriangle },
        { id: 'intelligence', label: 'Timetable Insights', shortLabel: 'Insights', icon: Activity },
        { id: 'recovery', label: 'Recovery Planner', shortLabel: 'Recover', icon: TrendingUp },
      ],
    },
    {
      section: 'Account',
      items: [{ id: 'password', label: 'Security & Password', shortLabel: 'Security', icon: KeyRound }],
    },
  ],
  teacher: [
    {
      section: 'Teaching',
      items: [
        { id: 'attendance', label: 'Mark Attendance', shortLabel: 'Attend', icon: ClipboardCheck },
        { id: 'my-attendance', label: 'My Attendance', shortLabel: 'Self Att', icon: CalendarCheck },
        { id: 'timetable', label: 'My Timetable', shortLabel: 'Schedule', icon: Calendar },
        { id: 'homework', label: 'Homework Manager', shortLabel: 'Homework', icon: BookOpen },
        { id: 'courses', label: 'Assigned Courses', shortLabel: 'Courses', icon: GraduationCap },
        { id: 'workload', label: 'My Workload', shortLabel: 'Workload', icon: Briefcase },
        { id: 'salary', label: 'My Salary', shortLabel: 'Salary', icon: Wallet },
      ],
    },
    {
      section: 'Academics & Ops',
      items: [
        { id: 'exams', label: 'Exams & Marks', shortLabel: 'Exams', icon: Award },
        { id: 'leaves', label: 'Leave Approvals', shortLabel: 'Leaves', icon: FileCheck },
        { id: 'feedback', label: 'Campus Issues', shortLabel: 'Issues', icon: MessageSquareWarning },
        { id: 'announcements', label: 'Announcements', shortLabel: 'Notices', icon: Megaphone },
      ],
    },
    {
      section: 'AI Intelligence',
      items: [
        { id: 'risk', label: 'Student Risk Radar', shortLabel: 'Radar', icon: Radar },
        { id: 'alerts', label: 'Explainable Alerts', shortLabel: 'Alerts', icon: AlertTriangle },
        { id: 'intelligence', label: 'Timetable Insights', shortLabel: 'Insights', icon: Activity },
      ],
    },
    {
      section: 'Account',
      items: [{ id: 'password', label: 'Security & Password', shortLabel: 'Security', icon: KeyRound }],
    },
  ],
  student: [
    {
      section: 'Overview',
      items: [
        { id: 'overview', label: 'Student Hub', shortLabel: 'Home', icon: LayoutDashboard },
        { id: 'timetable', label: 'My Timetable', shortLabel: 'Schedule', icon: Calendar },
        { id: 'attendance', label: 'My Attendance', shortLabel: 'Attend', icon: CalendarCheck },
      ],
    },
    {
      section: 'AI Intelligence',
      items: [
        { id: 'recovery', label: 'Recovery Planner', shortLabel: 'Recover', icon: TrendingUp },
        { id: 'alerts', label: 'Explainable Alerts', shortLabel: 'Alerts', icon: AlertTriangle },
        { id: 'intelligence', label: 'Timetable Insights', shortLabel: 'Insights', icon: Sparkles },
      ],
    },
    {
      section: 'Academics & Campus',
      items: [
        { id: 'courses', label: 'Course Registration', shortLabel: 'Courses', icon: BookOpen },
        { id: 'homework', label: 'My Homework', shortLabel: 'Homework', icon: ClipboardCheck },
        { id: 'exams', label: 'Exams & Marksheet', shortLabel: 'Results', icon: Award },
        { id: 'leaves', label: 'Leave Requests', shortLabel: 'Leaves', icon: FileCheck },
        { id: 'fees', label: 'Semester Fees', shortLabel: 'Fees', icon: CreditCard },
        { id: 'feedback', label: 'Feedback & Issues', shortLabel: 'Feedback', icon: MessageSquareWarning },
        { id: 'announcements', label: 'Announcements', shortLabel: 'Notices', icon: Megaphone },
      ],
    },
    {
      section: 'Account',
      items: [{ id: 'password', label: 'Security & Password', shortLabel: 'Security', icon: KeyRound }],
    },
  ],
};
