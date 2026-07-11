import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  AreaChart, Area, BarChart, Bar, LineChart, Line,
  XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip,
  ResponsiveContainer, PieChart, Pie, Cell
} from 'recharts';
import {
  Calendar, Clock, Sparkles, MessageCircle, BookOpen,
  FileText, BarChart2, AlertTriangle, RefreshCw, ChevronRight, Award,
  Flame, Brain, CheckCircle2, TrendingUp, TrendingDown, Target, Zap,
  Clock3, UploadCloud, UserCheck, Trophy, ArrowRight, Bell, Moon, Sun, X, Info
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

// ─── Count-up Number Animation ────────────────────────────────────────────────
const AnimatedNumber = ({ value, duration = 800 }) => {
  const [count, setCount] = useState(value);

  useEffect(() => {
    let start = 0;
    const end = parseFloat(value) || 0;
    if (end === 0) {
      setCount(value);
      return;
    }
    const isPercent = typeof value === 'string' && value.endsWith('%');
    const isHours = typeof value === 'string' && value.endsWith('h');
    const cleanEnd = isPercent || isHours ? parseFloat(value.toString().replace(/[%h]/g, '')) : end;

    const startTime = performance.now();

    const updateCount = (currentTime) => {
      const elapsedTime = currentTime - startTime;
      const progress = Math.min(elapsedTime / duration, 1);
      const easedProgress = progress * (2 - progress); // easeOutQuad
      const currentVal = easedProgress * cleanEnd;

      if (isHours) {
        setCount(currentVal.toFixed(1) + 'h');
      } else if (isPercent) {
        setCount(Math.round(currentVal) + '%');
      } else {
        setCount(Math.round(currentVal));
      }

      if (progress < 1) {
        requestAnimationFrame(updateCount);
      } else {
        setCount(value);
      }
    };

    requestAnimationFrame(updateCount);
  }, [value, duration]);

  return <span>{count}</span>;
};

// ─── Premium KPI Card Component ───────────────────────────────────────────────
const PremiumKPICard = ({ title, value, icon: Icon, themeColor, trend, trendType, sub, progressVal, darkMode }) => {
  const isPositive = trendType === 'up' || trendType === 'good';
  
  // Theme color maps for background glows and border accents
  const colors = {
    green: {
      text: 'text-emerald-500',
      bg: 'bg-emerald-500/10',
      glow: 'group-hover:shadow-emerald-500/10',
      bar: 'from-emerald-400 to-teal-500',
      border: 'hover:border-emerald-500/30'
    },
    blue: {
      text: 'text-blue-500',
      bg: 'bg-blue-500/10',
      glow: 'group-hover:shadow-blue-500/10',
      bar: 'from-blue-400 to-indigo-500',
      border: 'hover:border-blue-500/30'
    },
    amber: {
      text: 'text-amber-500',
      bg: 'bg-amber-500/10',
      glow: 'group-hover:shadow-amber-500/10',
      bar: 'from-amber-400 to-orange-500',
      border: 'hover:border-amber-500/30'
    },
    purple: {
      text: 'text-purple-500',
      bg: 'bg-purple-500/10',
      glow: 'group-hover:shadow-purple-500/10',
      bar: 'from-purple-400 to-fuchsia-500',
      border: 'hover:border-purple-500/30'
    },
    orange: {
      text: 'text-orange-500',
      bg: 'bg-orange-500/10',
      glow: 'group-hover:shadow-orange-500/10',
      bar: 'from-orange-400 to-red-500',
      border: 'hover:border-orange-500/30'
    },
    cyan: {
      text: 'text-cyan-500',
      bg: 'bg-cyan-500/10',
      glow: 'group-hover:shadow-cyan-500/10',
      bar: 'from-cyan-400 to-teal-500',
      border: 'hover:border-cyan-500/30'
    }
  }[themeColor] || {
    text: 'text-indigo-500',
    bg: 'bg-indigo-500/10',
    glow: 'group-hover:shadow-indigo-500/10',
    bar: 'from-indigo-400 to-violet-500',
    border: 'hover:border-indigo-500/30'
  };

  return (
    <motion.div
      whileHover={{ y: -6 }}
      transition={{ type: 'spring', stiffness: 300, damping: 20 }}
      className={`relative p-5 rounded-3xl overflow-hidden group transition-all duration-300 ${
        darkMode
          ? 'bg-[#131b2e]/80 border border-slate-800/80 shadow-[0_4px_30px_rgba(0,0,0,0.2)]'
          : 'bg-white border border-slate-200/50 shadow-[0_8px_30px_rgba(0,0,0,0.02)]'
      } ${colors.border} hover:shadow-xl ${colors.glow}`}
    >
      {/* Decorative top-right glowing blob */}
      <div className={`absolute -right-8 -top-8 w-20 h-20 rounded-full blur-2xl opacity-10 transition-opacity duration-300 group-hover:opacity-25 ${colors.bg}`} />

      <div className="flex items-center justify-between">
        <div className={`p-3 rounded-2xl ${colors.bg} ${colors.text} shrink-0 transition-transform duration-300 group-hover:scale-110`}>
          <Icon className="w-5 h-5" />
        </div>
        {trend && (
          <span className={`text-[10px] font-black px-2.5 py-1 rounded-full flex items-center gap-1 ${
            isPositive
              ? 'bg-emerald-500/10 text-emerald-500'
              : 'bg-amber-500/10 text-amber-500'
          }`}>
            {isPositive ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
            {trend}
          </span>
        )}
      </div>

      <div className="mt-4">
        <p className={`text-[10px] font-black uppercase tracking-wider ${darkMode ? 'text-slate-400' : 'text-slate-400'}`}>
          {title}
        </p>
        <h4 className={`text-2xl font-black mt-1 tracking-tight ${darkMode ? 'text-white' : 'text-slate-800'}`}>
          <AnimatedNumber value={value} />
        </h4>
        {sub && <p className="text-[10px] text-slate-500 font-semibold mt-1">{sub}</p>}
      </div>

      {progressVal !== undefined && (
        <div className="mt-4 w-full">
          <div className={`w-full rounded-full h-1.5 overflow-hidden ${darkMode ? 'bg-slate-800' : 'bg-slate-100'}`}>
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${progressVal}%` }}
              transition={{ duration: 1, ease: 'easeOut' }}
              className={`h-full rounded-full bg-gradient-to-r ${colors.bar}`}
            />
          </div>
        </div>
      )}
    </motion.div>
  );
};

// ─── Circular Progress SVG Dials ──────────────────────────────────────────────
const CircularProgressDial = ({ value, label, size = 70, strokeWidth = 6, colorClass, darkMode }) => {
  const radius = (size - strokeWidth) / 2;
  const circumference = radius * 2 * Math.PI;
  const strokeDashoffset = circumference - (value / 100) * circumference;

  return (
    <div className="flex flex-col items-center justify-center space-y-1.5">
      <div className="relative" style={{ width: size, height: size }}>
        <svg className="transform -rotate-90 w-full h-full">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            className={`${darkMode ? 'stroke-slate-800' : 'stroke-slate-100'}`}
            strokeWidth={strokeWidth}
            fill="transparent"
          />
          <motion.circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            className={`stroke-current ${colorClass}`}
            strokeWidth={strokeWidth}
            fill="transparent"
            strokeDasharray={circumference}
            initial={{ strokeDashoffset: circumference }}
            animate={{ strokeDashoffset }}
            transition={{ duration: 1, ease: 'easeOut' }}
            strokeLinecap="round"
          />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center">
          <span className={`text-[11px] font-black ${darkMode ? 'text-white' : 'text-slate-800'}`}>
            {value}%
          </span>
        </div>
      </div>
      <span className={`text-[10px] font-bold text-center block ${darkMode ? 'text-slate-400' : 'text-slate-600'}`}>
        {label}
      </span>
    </div>
  );
};

// ─── Recruiter Carousel Empty State ───────────────────────────────────────────
const CarouselEmptyState = ({ darkMode }) => {
  const [index, setIndex] = useState(0);

  const slides = [
    {
      title: "No quiz data available yet",
      desc: "Practice quizzes generated automatically by the AI analyzer from study syllabus files. Test your skills on topics.",
      actionLabel: "Generate a Mock Quiz",
      icon: BarChart2,
      color: "text-orange-500",
      bg: "bg-orange-500/10"
    },
    {
      title: "Upload your first study PDF",
      desc: "Our AI Summarizer parses textbooks, study notes, and syllabuses to build customized question lists and dynamic flashcards.",
      actionLabel: "Launch Note Helper",
      icon: UploadCloud,
      color: "text-blue-500",
      bg: "bg-blue-500/10"
    },
    {
      title: "Begin your AI tutor conversation",
      desc: "Interact with the RAG chatbot to ask deep conceptual questions, clarify attendance policies, or verify coding problems.",
      actionLabel: "Launch AI Chatbot",
      icon: Sparkles,
      color: "text-purple-500",
      bg: "bg-purple-500/10"
    }
  ];

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.97 }}
      animate={{ opacity: 1, scale: 1 }}
      className={`p-8 rounded-3xl border text-center max-w-2xl mx-auto my-8 relative overflow-hidden ${
        darkMode
          ? 'bg-[#131b2e] border-slate-800 text-white'
          : 'bg-white border-slate-200 text-slate-800 shadow-[0_8px_30px_rgba(0,0,0,0.02)]'
      }`}
    >
      <div className="absolute top-2 right-4 flex gap-1.5">
        {slides.map((_, i) => (
          <button
            key={i}
            onClick={() => setIndex(i)}
            className={`w-2.5 h-2.5 rounded-full transition-all ${
              index === i ? 'bg-indigo-500 w-5' : 'bg-slate-300 dark:bg-slate-700'
            }`}
          />
        ))}
      </div>

      <div className="space-y-6 py-4">
        <div className="flex justify-center">
          <div className={`p-5 rounded-full ${slides[index].bg} ${slides[index].color} animate-pulse`}>
            {React.createElement(slides[index].icon, { className: "w-12 h-12" })}
          </div>
        </div>

        <div className="space-y-2">
          <h3 className={`text-xl font-black tracking-tight ${darkMode ? 'text-white' : 'text-slate-800'}`}>
            {slides[index].title}
          </h3>
          <p className={`text-sm max-w-md mx-auto leading-relaxed ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
            {slides[index].desc}
          </p>
        </div>

        <div className="flex justify-center pt-2">
          <Link
            to="/chat"
            className="px-6 py-3 bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 text-white font-bold rounded-2xl hover:opacity-90 transition-all text-xs shadow-lg"
          >
            {slides[index].actionLabel}
          </Link>
        </div>
      </div>
    </motion.div>
  );
};

// ─── Main Student Dashboard Component ──────────────────────────────────────────
const StudentDashboard = () => {
  const { user, token, API_URL } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  // Recruiter Dashboard States
  const [darkMode, setDarkMode] = useState(true);
  const [demoEmpty, setDemoEmpty] = useState(false);
  const [chartMetric, setChartMetric] = useState('Study Hours'); // 'Study Hours' | 'Quiz Score' | 'Attendance' | 'AI Usage'
  const [timeframe, setTimeframe] = useState('weekly'); // 'weekly' | 'monthly' | 'semester'
  const [currentTime, setCurrentTime] = useState(new Date());
  
  // Slide-over Notification Center Draw State
  const [showNotifications, setShowNotifications] = useState(false);

  // Profile data values (hardcoded as requested)
  const profileName = 'Rohit Kumar';
  const profileEmail = user?.email || 'rohit.kumar@university.edu';
  const profileImage = '/profile.jpg';
  const branchName = 'Computer Science & Engineering';
  const semesterName = 'Semester 4';
  const rollNumberVal = '240101120080';
  const [imgError, setImgError] = useState(false);

  const initials = profileName
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .substring(0, 2);

  // Live ticking clock
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const fetchDashboardData = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);

    if (!token) {
      setLoading(false);
      setRefreshing(false);
      return;
    }

    try {
      const response = await fetch(`${API_URL}/dashboard/student`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      if (!response.ok) {
        throw new Error('Failed to fetch student statistics');
      }

      const resData = await response.json();
      setData(resData);
    } catch (err) {
      console.error(err);
      setError('Could not establish real-time socket. Using cached assets.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [token, API_URL]);

  useEffect(() => {
    fetchDashboardData();
  }, [fetchDashboardData]);

  // Fallbacks / calculation constants
  const quizScores = data?.quiz_score_trend || [72, 85, 78, 92, 88];
  const averageQuizScore = Math.round(quizScores.reduce((a, b) => a + b, 0) / quizScores.length);
  const attendanceRate = data?.attendance_percentage || 78;
  const studyHours = data?.study_hours || 12.5;
  const notesCount = data?.notes_count || 3;
  const questionsCount = data?.questions_count || 14;
  const quizCount = data?.quiz_count || 5;

  // Custom multi-metric analytics timelines
  const weeklyAnalyticsData = [
    { day: 'Mon', 'Study Hours': 2.5, 'Quiz Score': 75, Attendance: 100, 'AI Usage': 4 },
    { day: 'Tue', 'Study Hours': 4.0, 'Quiz Score': 80, Attendance: 100, 'AI Usage': 8 },
    { day: 'Wed', 'Study Hours': 3.5, 'Quiz Score': 82, Attendance: 100, 'AI Usage': 5 },
    { day: 'Thu', 'Study Hours': 5.0, 'Quiz Score': 85, Attendance: 100, 'AI Usage': 9 },
    { day: 'Fri', 'Study Hours': 4.5, 'Quiz Score': 90, Attendance: 100, 'AI Usage': 12 },
    { day: 'Sat', 'Study Hours': 2.0, 'Quiz Score': 88, Attendance: 0, 'AI Usage': 2 },
    { day: 'Sun', 'Study Hours': 1.5, 'Quiz Score': 92, Attendance: 0, 'AI Usage': 3 }
  ];

  const monthlyAnalyticsData = [
    { day: 'Wk 1', 'Study Hours': 14.5, 'Quiz Score': 78, Attendance: 92, 'AI Usage': 24 },
    { day: 'Wk 2', 'Study Hours': 18.0, 'Quiz Score': 82, Attendance: 95, 'AI Usage': 32 },
    { day: 'Wk 3', 'Study Hours': 16.5, 'Quiz Score': 80, Attendance: 90, 'AI Usage': 28 },
    { day: 'Wk 4', 'Study Hours': studyHours, 'Quiz Score': averageQuizScore, Attendance: attendanceRate, 'AI Usage': questionsCount }
  ];

  const semesterAnalyticsData = [
    { day: 'Month 1', 'Study Hours': 62.0, 'Quiz Score': 76, Attendance: 88, 'AI Usage': 94 },
    { day: 'Month 2', 'Study Hours': 78.5, 'Quiz Score': 81, Attendance: 91, 'AI Usage': 110 },
    { day: 'Month 3', 'Study Hours': 84.0, 'Quiz Score': 84, Attendance: 94, 'AI Usage': 124 },
    { day: 'Month 4', 'Study Hours': 92.5, 'Quiz Score': averageQuizScore, Attendance: attendanceRate, 'AI Usage': questionsCount * 4 }
  ];

  const activeChartData = {
    weekly: weeklyAnalyticsData,
    monthly: monthlyAnalyticsData,
    semester: semesterAnalyticsData
  }[timeframe];

  // Specific themes per selected chart parameter
  const getChartConfig = () => {
    return {
      'Study Hours': { color: '#3b82f6', label: 'Study Hours (h)' },
      'Quiz Score': { color: '#f97316', label: 'Quiz Score (%)' },
      'Attendance': { color: '#10b981', label: 'Attendance Rate (%)' },
      'AI Usage': { color: '#8b5cf6', label: 'Questions Asked' }
    }[chartMetric];
  };

  const chartTheme = getChartConfig();

  // Smart Notifications Data (Simulating a premium control pane)
  const notificationsList = [
    { id: 1, type: 'red', title: 'Quiz Tomorrow', desc: 'DSA Recursion & Trees Quiz scheduled at 10:00 AM', time: 'In 9 hours' },
    { id: 2, type: 'orange', title: 'Attendance Alert', desc: 'Kotlin attendance rate dropped to 71% (Critical limit is 75%)', time: '1 hour ago' },
    { id: 3, type: 'green', title: 'New Notes Ready', desc: 'AI Summarizer successfully processed "OS_Syllabus.pdf"', time: '2 hours ago' },
    { id: 4, type: 'blue', title: 'AI Recommendation', desc: 'Ask AI Tutor to test your Java Multithreading memory metrics', time: '3 hours ago' },
    { id: 5, type: 'blue', title: 'Upcoming Deadline', desc: 'B.Tech DBMS Indexing submission file is due in 2 days', time: '1 day ago' }
  ];

  // Quick Action Buttons
  const quickActions = [
    { label: 'Upload PDF', icon: UploadCloud, href: '/notes', theme: 'from-blue-500 to-indigo-600 shadow-blue-500/20' },
    { label: 'Open AI Tutor', icon: Sparkles, href: '/chat', theme: 'from-purple-500 to-violet-600 shadow-purple-500/20' },
    { label: 'Mark Attendance', icon: UserCheck, href: '/attendance', theme: 'from-emerald-500 to-teal-600 shadow-emerald-500/20' },
    { label: 'Start Quiz', icon: BarChart2, href: '/quiz', theme: 'from-orange-500 to-amber-600 shadow-orange-500/20' },
    { label: 'Generate Notes', icon: FileText, href: '/notes', theme: 'from-yellow-500 to-amber-600 shadow-yellow-500/20' },
    { label: 'View Notifications', icon: Bell, action: () => setShowNotifications(true), theme: 'from-red-500 to-rose-600 shadow-red-500/20' },
  ];

  return (
    <div className={`min-h-screen transition-colors duration-300 p-6 md:p-8 ${
      darkMode ? 'bg-[#0B0F19] text-slate-100' : 'bg-slate-50 text-slate-900'
    }`}>
      
      {/* ── Smart Slide-Over Notification Drawer ── */}
      <AnimatePresence>
        {showNotifications && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.5 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowNotifications(false)}
              className="fixed inset-0 bg-black z-40"
            />
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className={`fixed right-0 top-0 bottom-0 w-full max-w-md z-50 p-6 shadow-2xl flex flex-col justify-between ${
                darkMode ? 'bg-[#131b2e] border-l border-slate-800' : 'bg-white border-l border-slate-200'
              }`}
            >
              <div>
                <div className="flex items-center justify-between border-b pb-4 mb-6 dark:border-slate-800 border-slate-200">
                  <div className="flex items-center gap-2">
                    <Bell className="w-5 h-5 text-red-500" />
                    <h3 className="text-base font-black tracking-tight">Smart Notification Center</h3>
                  </div>
                  <button
                    onClick={() => setShowNotifications(false)}
                    className="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800 transition-colors"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="space-y-4">
                  {notificationsList.map((notif) => {
                    const colorMap = {
                      red: 'border-red-500/40 bg-red-500/5 text-red-400 icon-red',
                      orange: 'border-orange-500/40 bg-orange-500/5 text-orange-400 icon-orange',
                      green: 'border-emerald-500/40 bg-emerald-500/5 text-emerald-400 icon-emerald',
                      blue: 'border-blue-500/40 bg-blue-500/5 text-blue-400 icon-blue'
                    }[notif.type];

                    return (
                      <div
                        key={notif.id}
                        className={`p-4 border rounded-2xl flex items-start gap-3 transition-transform hover:scale-[1.01] ${colorMap}`}
                      >
                        <div className="p-2 rounded-xl bg-black/10 shrink-0">
                          {notif.type === 'red' && <AlertTriangle className="w-4 h-4 text-red-500" />}
                          {notif.type === 'orange' && <Target className="w-4 h-4 text-orange-500" />}
                          {notif.type === 'green' && <CheckCircle2 className="w-4 h-4 text-emerald-500" />}
                          {notif.type === 'blue' && <Info className="w-4 h-4 text-blue-500" />}
                        </div>
                        <div className="space-y-0.5">
                          <h4 className="text-xs font-black tracking-tight">{notif.title}</h4>
                          <p className="text-[11px] font-medium leading-relaxed opacity-80">{notif.desc}</p>
                          <span className="text-[9px] font-bold block pt-1 opacity-60">{notif.time}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <button
                onClick={() => setShowNotifications(false)}
                className="w-full py-3 text-center bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-2xl shadow transition-colors"
              >
                Close Panel
              </button>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      <div className="max-w-7xl mx-auto space-y-6">

        {/* ── SaaS Style Developer Command Toggle Bar ── */}
        <div className={`flex flex-wrap justify-between items-center px-4 py-2.5 rounded-2xl text-xs font-semibold shadow-sm border transition-colors ${
          darkMode
            ? 'bg-[#131b2e]/60 border-slate-800/80 text-slate-400'
            : 'bg-white border-slate-200 text-slate-700'
        }`}>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-gradient-to-r from-purple-500 to-indigo-500 animate-pulse" />
            <span>Developer Sandbox / Recruiter View Console</span>
          </div>

          <div className="flex items-center gap-3">
            {/* Empty state toggler */}
            <button
              onClick={() => setDemoEmpty(!demoEmpty)}
              className={`px-3 py-1 rounded-lg transition-all ${
                demoEmpty ? 'bg-indigo-600 text-white shadow-sm' : 'bg-transparent border border-slate-300 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {demoEmpty ? 'Active State Active' : 'Simulate Empty State'}
            </button>

            {/* Dark mode switcher toggle */}
            <button
              onClick={() => setDarkMode(!darkMode)}
              className={`p-1.5 rounded-lg border transition-all ${
                darkMode ? 'border-slate-800 text-yellow-400 hover:bg-slate-800' : 'border-slate-200 text-slate-700 hover:bg-slate-150'
              }`}
              title="Toggle Theme System"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {/* Notification bell block with flashing counter */}
            <button
              onClick={() => setShowNotifications(true)}
              className="relative p-1.5 rounded-lg border border-slate-300 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
            >
              <Bell className="w-4 h-4 text-red-500" />
              <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-red-600 rounded-full animate-ping" />
            </button>
          </div>
        </div>

        {/* ── Conditional State Rendering ── */}
        <AnimatePresence mode="wait">
          {demoEmpty ? (
            <CarouselEmptyState key="empty-state" darkMode={darkMode} />
          ) : (
            <motion.div
              key="active-state"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="space-y-6"
            >
              
              {/* 🚀 SECTION 1 – PREMIUM HERO AREA ── */}
              <motion.div
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-gradient-to-br from-purple-800 via-blue-900 to-indigo-950 rounded-3xl p-6 md:p-8 text-white shadow-2xl relative overflow-hidden"
              >
                {/* Floating particle overlays using simple inline positions */}
                <div className="absolute top-10 left-10 w-2 h-2 bg-indigo-400 rounded-full animate-ping opacity-60" />
                <div className="absolute bottom-10 right-20 w-3 h-3 bg-purple-400 rounded-full animate-bounce opacity-40" />
                <div className="absolute top-1/2 right-10 w-2 h-2 bg-cyan-400 rounded-full animate-pulse opacity-50" />
                
                <div className="absolute -right-12 -top-12 w-96 h-96 bg-purple-500/10 rounded-full blur-3xl pointer-events-none" />
                <div className="absolute -left-12 -bottom-12 w-64 h-64 bg-indigo-500/10 rounded-full blur-2xl pointer-events-none" />

                <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                  
                  {/* Left Side: Avatar Details Grid */}
                  <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5">
                    <div className="relative group shrink-0">
                      <div className="absolute -inset-1 bg-gradient-to-r from-cyan-400 via-purple-500 to-orange-500 rounded-3xl blur-md opacity-70 group-hover:opacity-100 transition duration-300" />
                      <div className="relative w-24 h-24 rounded-3xl overflow-hidden shadow-2xl border-2 border-white/20 bg-indigo-950">
                        {!imgError ? (
                          <img
                            src={profileImage}
                            alt={profileName}
                            className="w-full h-full object-cover object-top scale-[1.05]"
                            onError={() => setImgError(true)}
                          />
                        ) : (
                          <div className="w-full h-full bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-white text-3xl font-extrabold tracking-wider">
                            {initials}
                          </div>
                        )}
                      </div>
                      <span className="absolute bottom-0 right-0 w-4 h-4 bg-emerald-500 border-2 border-indigo-900 rounded-full animate-pulse" />
                    </div>

                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[9px] font-black uppercase tracking-widest bg-cyan-500/20 text-cyan-200 px-3 py-1 rounded-full border border-cyan-500/30">
                          {branchName}
                        </span>
                        <span className="text-[9px] font-black uppercase tracking-widest bg-purple-500/20 text-purple-200 px-3 py-1 rounded-full border border-purple-500/30">
                          {semesterName}
                        </span>
                      </div>
                      <h1 className="text-2xl md:text-3xl font-black tracking-tight mt-1">
                        {profileName}
                      </h1>
                      <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs text-white/70 font-semibold pt-1">
                        <p>Roll No: <span className="text-white">{rollNumberVal}</span></p>
                        <p>Batch: <span className="text-white">2024-28</span></p>
                      </div>
                    </div>
                  </div>

                  {/* Right Side: Status Badges Grid */}
                  <div className="flex flex-col sm:flex-row lg:flex-col sm:items-center lg:items-end gap-4 border-t border-white/10 lg:border-t-0 pt-4 lg:pt-0">
                    
                    {/* Live Ticking Clock and Date */}
                    <div className="flex items-center gap-2 text-white/80">
                      <Clock className="w-4 h-4 text-cyan-400" />
                      <div>
                        <p className="text-xs font-black">
                          {currentTime.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}
                        </p>
                        <p className="text-[9px] text-white/50 font-bold tracking-wider">
                          {currentTime.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                        </p>
                      </div>
                    </div>

                    {/* KPI Badges */}
                    <div className="flex flex-wrap gap-2">
                      {/* Attendance */}
                      <div className="flex items-center gap-1.5 bg-emerald-500/20 border border-emerald-500/30 px-3 py-1.5 rounded-xl">
                        <UserCheck className="w-3.5 h-3.5 text-emerald-400" />
                        <span className="text-[10px] font-black text-emerald-300">Attendance: {attendanceRate}%</span>
                      </div>
                      {/* Streak */}
                      <div className="flex items-center gap-1.5 bg-orange-500/20 border border-orange-500/30 px-3 py-1.5 rounded-xl">
                        <Flame className="w-3.5 h-3.5 text-orange-400 animate-bounce" />
                        <span className="text-[10px] font-black text-orange-300">Streak: 12 Days</span>
                      </div>
                      {/* Learning Score */}
                      <div className="flex items-center gap-1.5 bg-purple-500/20 border border-purple-500/30 px-3 py-1.5 rounded-xl">
                        <Brain className="w-3.5 h-3.5 text-purple-400" />
                        <span className="text-[10px] font-black text-purple-300">AI Score: 92/100</span>
                      </div>
                    </div>

                  </div>

                </div>

                {/* AI Study Recommendation Strip */}
                <div className="mt-6 p-3.5 bg-white/5 border border-white/10 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 backdrop-blur-md">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-yellow-400 shrink-0" />
                    <p className="text-xs font-bold leading-relaxed">
                      <span className="text-purple-300 font-extrabold uppercase text-[10px] mr-1.5">AI Recommendation:</span>
                      Practice Graph Algorithms today to prepare for class quiz.
                    </p>
                  </div>
                  <Link
                    to="/chat"
                    className="px-4 py-1.5 bg-indigo-500 hover:bg-indigo-600 text-white font-extrabold text-[10px] rounded-lg shadow-md transition-colors self-start sm:self-auto"
                  >
                    Discuss on AI Tutor
                  </Link>
                </div>

              </motion.div>

              {/* 🚀 SECTION 2 – QUICK ACTION CENTER ── */}
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
                {quickActions.map((action, idx) => {
                  const content = (
                    <div className="flex flex-col items-center text-center justify-center space-y-2.5">
                      <div className="p-3.5 rounded-2xl bg-white/10 transition-transform duration-300 group-hover:scale-110 group-hover:rotate-6">
                        <action.icon className="w-6 h-6 text-white" />
                      </div>
                      <span className="text-xs font-black text-white tracking-tight">{action.label}</span>
                    </div>
                  );

                  const commonStyle = `relative p-5 rounded-3xl bg-gradient-to-br ${action.theme} border border-white/10 shadow-lg cursor-pointer transition-all duration-300 group hover:-translate-y-1 hover:shadow-xl`;

                  if (action.action) {
                    return (
                      <button key={idx} onClick={action.action} className={commonStyle}>
                        {content}
                      </button>
                    );
                  }
                  return (
                    <Link key={idx} to={action.href} className={commonStyle}>
                      {content}
                    </Link>
                  );
                })}
              </div>

              {/* 🚀 SECTION 3 – ADVANCED KPI CARDS ── */}
              <div className="grid grid-cols-2 lg:grid-cols-6 gap-4">
                <PremiumKPICard
                  title="Attendance Rate"
                  value={`${attendanceRate}%`}
                  icon={Calendar}
                  themeColor="green"
                  trend="+1.5%"
                  trendType="up"
                  sub={attendanceRate >= 75 ? "Criteria Met ✅" : "Needs Class Log ⚠️"}
                  progressVal={attendanceRate}
                  darkMode={darkMode}
                />
                <PremiumKPICard
                  title="Study Hours"
                  value={`${studyHours}h`}
                  icon={Clock}
                  themeColor="blue"
                  trend="+4.2h"
                  trendType="up"
                  sub="Session platform activity"
                  progressVal={Math.min(100, (studyHours / 40) * 100)}
                  darkMode={darkMode}
                />
                <PremiumKPICard
                  title="Notes Generated"
                  value={notesCount}
                  icon={FileText}
                  themeColor="amber"
                  trend="+3 new"
                  trendType="up"
                  sub="AI Syllabus Guides"
                  progressVal={Math.min(100, (notesCount / 10) * 100)}
                  darkMode={darkMode}
                />
                <PremiumKPICard
                  title="AI Questions"
                  value={questionsCount}
                  icon={MessageCircle}
                  themeColor="purple"
                  trend="+8 today"
                  trendType="good"
                  sub="Conversational queries"
                  progressVal={Math.min(100, (questionsCount / 50) * 100)}
                  darkMode={darkMode}
                />
                <PremiumKPICard
                  title="Quizzes Taken"
                  value={quizCount}
                  icon={BarChart2}
                  themeColor="orange"
                  trend="All submitted"
                  trendType="good"
                  sub="Assessed syllabus topics"
                  progressVal={Math.min(100, (quizCount / 10) * 100)}
                  darkMode={darkMode}
                />
                <PremiumKPICard
                  title="Average Score"
                  value={`${averageQuizScore}%`}
                  icon={Award}
                  themeColor="cyan"
                  trend="+4.5%"
                  trendType="up"
                  sub="Syllabus average grade"
                  progressVal={averageQuizScore}
                  darkMode={darkMode}
                />
              </div>

              {/* 🚀 SECTION 4 – AI STUDY COACH & SECTION 7 – AI INSIGHTS PANEL (Side-by-Side) ── */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                
                {/* AI Study Coach */}
                <motion.div
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  className={`p-6 rounded-3xl border flex flex-col justify-between ${
                    darkMode
                      ? 'bg-[#131b2e]/80 border-purple-500/20 shadow-[0_8px_30px_rgba(0,0,0,0.3)]'
                      : 'bg-white border-slate-200/60 shadow-[0_8px_30px_rgba(0,0,0,0.02)]'
                  }`}
                >
                  <div className="space-y-4">
                    <div className="flex items-center gap-2.5">
                      <div className="p-2.5 bg-purple-500/10 text-purple-400 rounded-2xl">
                        <Brain className="w-5 h-5" />
                      </div>
                      <div>
                        <h3 className="text-base font-black tracking-tight">AI Study Coach Panel</h3>
                        <p className="text-[9px] text-slate-400 font-bold uppercase tracking-wider mt-0.5">Automated Learning Coach</p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {/* Strengths */}
                      <div>
                        <span className="text-[10px] font-black uppercase text-indigo-400 tracking-wider">Strong Subjects</span>
                        <div className="flex flex-wrap gap-1.5 mt-2">
                          {['Python', 'DSA', 'DBMS'].map((sub, i) => (
                            <span key={i} className="text-[10px] font-extrabold bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 px-2.5 py-1 rounded-full">
                              {sub}
                            </span>
                          ))}
                        </div>
                      </div>

                      {/* Weaknesses */}
                      <div>
                        <span className="text-[10px] font-black uppercase text-orange-400 tracking-wider">Weak Subjects</span>
                        <div className="flex flex-wrap gap-1.5 mt-2">
                          {['Kotlin', 'C Programming'].map((sub, i) => (
                            <span key={i} className="text-[10px] font-extrabold bg-orange-500/10 text-orange-400 border border-orange-500/20 px-2.5 py-1 rounded-full flex items-center gap-1">
                              <Target className="w-3 h-3 text-orange-500" />
                              {sub}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="pt-2 border-t border-slate-100/5 dark:border-slate-800/80 space-y-3">
                      <div>
                        <p className="text-[10px] font-black uppercase text-slate-400 tracking-wider">Today's Topic Target</p>
                        <p className="text-xs font-semibold mt-1">
                          "Complete Graph Traversal algorithms to increase quiz accuracy."
                        </p>
                      </div>

                      {/* Goal progress */}
                      <div>
                        <div className="flex justify-between items-center text-[10px] font-bold text-slate-400 mb-1">
                          <span>Weekly Study Goal Completion</span>
                          <span>4h / 5h</span>
                        </div>
                        <div className="w-full bg-slate-800 rounded-full h-1.5 overflow-hidden">
                          <div className="h-full bg-gradient-to-r from-blue-400 to-purple-500 w-[80%] rounded-full" />
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between border-t border-slate-100/5 dark:border-slate-800/80 pt-4 mt-6">
                    <span className="text-[10px] font-black uppercase text-cyan-400 tracking-wider">Estimated Readiness</span>
                    <span className="text-sm font-black text-cyan-400 bg-cyan-400/10 px-3 py-1 rounded-lg border border-cyan-400/20">
                      87% Exam Ready
                    </span>
                  </div>
                </motion.div>

                {/* AI Insights Panel */}
                <motion.div
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  className={`p-6 rounded-3xl border flex flex-col justify-between ${
                    darkMode
                      ? 'bg-[#131b2e]/80 border-indigo-500/20 shadow-[0_8px_30px_rgba(0,0,0,0.3)]'
                      : 'bg-white border-slate-200/60 shadow-[0_8px_30px_rgba(0,0,0,0.02)]'
                  }`}
                >
                  <div className="space-y-4">
                    <div className="flex items-center gap-2.5">
                      <div className="p-2.5 bg-indigo-500/10 text-indigo-400 rounded-2xl">
                        <Sparkles className="w-5 h-5" />
                      </div>
                      <div>
                        <h3 className="text-base font-black tracking-tight">AI Insights & Verification</h3>
                        <p className="text-[9px] text-slate-400 font-bold uppercase tracking-wider mt-0.5">Recruiter-Grade Confidence Verification</p>
                      </div>
                    </div>

                    <div className="space-y-3.5">
                      {/* Insight 1 */}
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                          <span className="text-xs font-semibold">Excellent Quiz Consistency</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <span className="text-[10px] font-bold text-emerald-500">96% Conf.</span>
                          <div className="w-12 bg-slate-800 rounded-full h-1">
                            <div className="h-full bg-emerald-500 w-[96%] rounded-full" />
                          </div>
                        </div>
                      </div>

                      {/* Insight 2 */}
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                          <span className="text-xs font-semibold">Attendance Velocity Improving</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <span className="text-[10px] font-bold text-emerald-500">91% Conf.</span>
                          <div className="w-12 bg-slate-800 rounded-full h-1">
                            <div className="h-full bg-emerald-500 w-[91%] rounded-full" />
                          </div>
                        </div>
                      </div>

                      {/* Insight 3 */}
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <AlertTriangle className="w-4 h-4 text-orange-500 shrink-0" />
                          <span className="text-xs font-semibold text-orange-400">Kotlin mastery requires attention</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <span className="text-[10px] font-bold text-orange-400">82% Conf.</span>
                          <div className="w-12 bg-slate-800 rounded-full h-1">
                            <div className="h-full bg-orange-500 w-[82%] rounded-full" />
                          </div>
                        </div>
                      </div>

                      {/* Insight 4 */}
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <CheckCircle2 className="w-4 h-4 text-purple-500 shrink-0" />
                          <span className="text-xs font-semibold">AI Tutor interaction rate is high</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <span className="text-[10px] font-bold text-purple-500">98% Conf.</span>
                          <div className="w-12 bg-slate-800 rounded-full h-1">
                            <div className="h-full bg-purple-500 w-[98%] rounded-full" />
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="pt-4 border-t border-slate-100/5 dark:border-slate-800/80 mt-6">
                    <p className="text-[9px] text-slate-400 font-bold uppercase tracking-wider text-center">
                      Analysis computed using BSON log submission histories.
                    </p>
                  </div>
                </motion.div>

              </div>

              {/* 🚀 SECTION 5 – ADVANCED ANALYTICS ── */}
              <motion.div
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                className={`p-6 rounded-3xl border ${
                  darkMode ? 'bg-[#131b2e]/80 border-slate-850' : 'bg-white border-slate-200/50 shadow-[0_8px_30px_rgba(0,0,0,0.015)]'
                }`}
              >
                <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 mb-6">
                  <div>
                    <h3 className="text-base font-black tracking-tight">Advanced Platform Analytics</h3>
                    <p className="text-xs text-slate-400 font-semibold mt-0.5">Toggle parameter timelines across learning assets</p>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    {/* Timeframe switchers */}
                    <div className="flex p-1 bg-slate-800/50 rounded-xl border border-slate-700/30">
                      {['weekly', 'monthly', 'semester'].map((t) => (
                        <button
                          key={t}
                          onClick={() => setTimeframe(t)}
                          className={`px-3.5 py-1.5 text-xs font-black capitalize rounded-lg transition-all ${
                            timeframe === t
                              ? 'bg-indigo-600 text-white shadow-sm'
                              : 'text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          {t}
                        </button>
                      ))}
                    </div>

                    {/* Metric switchers */}
                    <div className="flex p-1 bg-slate-800/50 rounded-xl border border-slate-700/30">
                      {['Study Hours', 'Quiz Score', 'Attendance', 'AI Usage'].map((metric) => (
                        <button
                          key={metric}
                          onClick={() => setChartMetric(metric)}
                          className={`px-3 py-1.5 text-xs font-black rounded-lg transition-all ${
                            chartMetric === metric
                              ? 'bg-indigo-600 text-white shadow-sm'
                              : 'text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          {metric}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Graph display tailored to selected parameter */}
                <div className="h-72 mt-4">
                  <ResponsiveContainer width="100%" height="100%">
                    {chartMetric === 'Study Hours' ? (
                      <BarChart data={activeChartData} margin={{ top: 10, right: 10, left: -25, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#334155/20" vertical={false} />
                        <XAxis dataKey="day" stroke="#94a3b8" tickLine={false} axisLine={false} tick={{ fontSize: 11, fontWeight: 700 }} />
                        <YAxis stroke="#94a3b8" tickLine={false} axisLine={false} tick={{ fontSize: 11 }} />
                        <RechartsTooltip contentStyle={{ backgroundColor: '#0f172a', border: 'none', borderRadius: '16px', color: '#fff', fontSize: '12px' }} />
                        <Bar dataKey="Study Hours" fill="#3b82f6" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    ) : chartMetric === 'Quiz Score' ? (
                      <LineChart data={activeChartData} margin={{ top: 10, right: 10, left: -25, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#334155/20" vertical={false} />
                        <XAxis dataKey="day" stroke="#94a3b8" tickLine={false} axisLine={false} tick={{ fontSize: 11, fontWeight: 700 }} />
                        <YAxis stroke="#94a3b8" tickLine={false} axisLine={false} tick={{ fontSize: 11 }} />
                        <RechartsTooltip contentStyle={{ backgroundColor: '#0f172a', border: 'none', borderRadius: '16px', color: '#fff', fontSize: '12px' }} />
                        <Line type="monotone" dataKey="Quiz Score" stroke="#f97316" strokeWidth={3} dot={{ fill: '#f97316', r: 4 }} />
                      </LineChart>
                    ) : chartMetric === 'Attendance' ? (
                      <AreaChart data={activeChartData} margin={{ top: 10, right: 10, left: -25, bottom: 0 }}>
                        <defs>
                          <linearGradient id="colorGreen" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                            <stop offset="95%" stopColor="#10b981" stopOpacity={0.0} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="#334155/20" vertical={false} />
                        <XAxis dataKey="day" stroke="#94a3b8" tickLine={false} axisLine={false} tick={{ fontSize: 11, fontWeight: 700 }} />
                        <YAxis stroke="#94a3b8" tickLine={false} axisLine={false} tick={{ fontSize: 11 }} />
                        <RechartsTooltip contentStyle={{ backgroundColor: '#0f172a', border: 'none', borderRadius: '16px', color: '#fff', fontSize: '12px' }} />
                        <Area type="monotone" dataKey="Attendance" stroke="#10b981" strokeWidth={3} fillOpacity={1} fill="url(#colorGreen)" />
                      </AreaChart>
                    ) : (
                      <AreaChart data={activeChartData} margin={{ top: 10, right: 10, left: -25, bottom: 0 }}>
                        <defs>
                          <linearGradient id="colorPurple" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.3} />
                            <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0.0} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="#334155/20" vertical={false} />
                        <XAxis dataKey="day" stroke="#94a3b8" tickLine={false} axisLine={false} tick={{ fontSize: 11, fontWeight: 700 }} />
                        <YAxis stroke="#94a3b8" tickLine={false} axisLine={false} tick={{ fontSize: 11 }} />
                        <RechartsTooltip contentStyle={{ backgroundColor: '#0f172a', border: 'none', borderRadius: '16px', color: '#fff', fontSize: '12px' }} />
                        <Area type="monotone" dataKey="AI Usage" stroke="#8b5cf6" strokeWidth={3} fillOpacity={1} fill="url(#colorPurple)" />
                      </AreaChart>
                    )}
                  </ResponsiveContainer>
                </div>
              </motion.div>

              {/* 🚀 SECTION 6 – LEARNING PROGRESS HUB ── */}
              <div className={`p-6 rounded-3xl border ${
                darkMode ? 'bg-[#131b2e]/80 border-slate-800/80 shadow-[0_8px_30px_rgba(0,0,0,0.2)]' : 'bg-white border-slate-200 shadow-[0_8px_30px_rgba(0,0,0,0.015)]'
              }`}>
                <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4 mb-6">
                  <div>
                    <h3 className="text-base font-black tracking-tight">Syllabus Progress Tracker</h3>
                    <p className="text-xs text-slate-400 font-semibold mt-0.5">Mastery values and syllabus tracking status</p>
                  </div>
                  <span className="text-xs font-black text-cyan-400 bg-cyan-400/10 border border-cyan-400/20 px-3 py-1 rounded-xl">
                    Learning Path: CSE Sem-6
                  </span>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                  {/* Linear progress metric */}
                  <div className="space-y-4 lg:col-span-2 justify-center flex flex-col">
                    <div>
                      <div className="flex justify-between items-center text-xs font-bold text-slate-400 mb-1.5">
                        <span>Overall Syllabus Completion</span>
                        <span className="text-white font-extrabold">74% Complete</span>
                      </div>
                      <div className="w-full bg-slate-800 rounded-full h-3.5 overflow-hidden p-0.5 border border-slate-700/50">
                        <div className="h-full bg-gradient-to-r from-cyan-400 via-blue-500 to-indigo-500 rounded-full w-[74%]" />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4 text-xs font-semibold pt-1">
                      <div className="p-3 bg-slate-800/30 rounded-2xl border border-slate-700/20">
                        <span className="text-slate-400 text-[10px] block font-black uppercase">Completed Topics</span>
                        <span className="text-base font-black text-indigo-400 mt-1 block">38 Topics</span>
                      </div>
                      <div className="p-3 bg-slate-800/30 rounded-2xl border border-slate-700/20">
                        <span className="text-slate-400 text-[10px] block font-black uppercase">Remaining Syllabus</span>
                        <span className="text-base font-black text-orange-400 mt-1 block">14 Topics</span>
                      </div>
                    </div>
                  </div>

                  {/* Circular mastery progress dials */}
                  <div className="flex justify-around items-center bg-slate-800/20 border border-slate-700/20 rounded-2xl p-4">
                    <CircularProgressDial value={94} label="Python" colorClass="text-indigo-500" darkMode={darkMode} />
                    <CircularProgressDial value={92} label="DSA" colorClass="text-blue-500" darkMode={darkMode} />
                    <CircularProgressDial value={58} label="C Lang" colorClass="text-orange-500" darkMode={darkMode} />
                  </div>
                </div>
              </div>

              {/* 🚀 SECTION 8 – ACTIVITY TIMELINE & SECTION 9 – ACHIEVEMENTS (Side-by-Side) ── */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

                {/* Timeline */}
                <motion.div
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  className={`p-6 rounded-3xl border ${
                    darkMode ? 'bg-[#131b2e]/80 border-slate-850' : 'bg-white border-slate-200'
                  }`}
                >
                  <div className="flex items-center gap-2 mb-6">
                    <div className="p-2.5 bg-blue-500/10 text-blue-400 rounded-xl">
                      <Clock3 className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-base font-black tracking-tight">Activity Log Feed</h3>
                      <p className="text-xs text-slate-400 font-semibold mt-0.5">Chronology of learning milestones</p>
                    </div>
                  </div>

                  {/* Vertical Timeline */}
                  <div className="relative border-l border-slate-800/80 pl-6 ml-3 space-y-6">
                    
                    {/* Item 1: Quiz */}
                    <div className="relative">
                      <span className="absolute -left-[31px] top-0.5 p-1 bg-orange-500/20 border-2 border-orange-500 text-orange-400 rounded-full">
                        <BarChart2 className="w-3.5 h-3.5" />
                      </span>
                      <div>
                        <div className="flex justify-between items-center gap-2">
                          <span className="text-[10px] font-black text-slate-400 uppercase">Today • 10:15 AM</span>
                          <span className="text-[9px] font-black uppercase px-2 py-0.5 bg-orange-500/20 text-orange-400 rounded-md">Quiz</span>
                        </div>
                        <span className="text-xs font-bold text-slate-200 mt-1 block">Completed Python OOP Quiz</span>
                        <p className="text-[11px] text-slate-500 mt-0.5">Scored 92% (Grade A+) • Uploaded score logs.</p>
                      </div>
                    </div>

                    {/* Item 2: Attendance */}
                    <div className="relative">
                      <span className="absolute -left-[31px] top-0.5 p-1 bg-emerald-500/20 border-2 border-emerald-500 text-emerald-400 rounded-full">
                        <UserCheck className="w-3.5 h-3.5" />
                      </span>
                      <div>
                        <div className="flex justify-between items-center gap-2">
                          <span className="text-[10px] font-black text-slate-400 uppercase">Yesterday • 09:30 AM</span>
                          <span className="text-[9px] font-black uppercase px-2 py-0.5 bg-emerald-500/20 text-emerald-400 rounded-md">Attendance</span>
                        </div>
                        <span className="text-xs font-bold text-slate-200 mt-1 block">Marked Present for DSA Lecture</span>
                        <p className="text-[11px] text-slate-500 mt-0.5">Registered session successfully via Geolocation code.</p>
                      </div>
                    </div>

                    {/* Item 3: Notes */}
                    <div className="relative">
                      <span className="absolute -left-[31px] top-0.5 p-1 bg-amber-500/20 border-2 border-amber-500 text-amber-400 rounded-full">
                        <FileText className="w-3.5 h-3.5" />
                      </span>
                      <div>
                        <div className="flex justify-between items-center gap-2">
                          <span className="text-[10px] font-black text-slate-400 uppercase">Yesterday • 02:00 PM</span>
                          <span className="text-[9px] font-black uppercase px-2 py-0.5 bg-amber-500/20 text-amber-400 rounded-md">Notes</span>
                        </div>
                        <span className="text-xs font-bold text-slate-200 mt-1 block">Generated guide for DBMS Indexing</span>
                        <p className="text-[11px] text-slate-500 mt-0.5">AI compiled study assets for B-Trees and Hash Indexes.</p>
                      </div>
                    </div>

                    {/* Item 4: PDF Upload */}
                    <div className="relative">
                      <span className="absolute -left-[31px] top-0.5 p-1 bg-blue-500/20 border-2 border-blue-500 text-blue-400 rounded-full">
                        <UploadCloud className="w-3.5 h-3.5" />
                      </span>
                      <div>
                        <div className="flex justify-between items-center gap-2">
                          <span className="text-[10px] font-black text-slate-400 uppercase">May 31 • 11:00 AM</span>
                          <span className="text-[9px] font-black uppercase px-2 py-0.5 bg-blue-500/20 text-blue-400 rounded-md">PDF Upload</span>
                        </div>
                        <span className="text-xs font-bold text-slate-200 mt-1 block">Uploaded "Graph_Theory_Syllabus.pdf"</span>
                        <p className="text-[11px] text-slate-500 mt-0.5">Syllabus processed and mapped to RAG database.</p>
                      </div>
                    </div>

                  </div>
                </motion.div>

                {/* Achievements Badges */}
                <motion.div
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  className={`p-6 rounded-3xl border flex flex-col justify-between ${
                    darkMode ? 'bg-[#131b2e]/80 border-slate-850' : 'bg-white border-slate-200'
                  }`}
                >
                  <div className="space-y-4">
                    <div className="flex items-center gap-2.5">
                      <div className="p-2.5 bg-pink-500/10 text-pink-400 rounded-xl">
                        <Trophy className="w-5 h-5" />
                      </div>
                      <div>
                        <h3 className="text-base font-black tracking-tight">Academic Badge Showcase</h3>
                        <p className="text-xs text-slate-400 font-semibold mt-0.5">Earn badges by completing syllabus topics</p>
                      </div>
                    </div>

                    {/* Badges Grid */}
                    <div className="grid grid-cols-2 gap-4 pt-2">
                      
                      {/* Attendance Hero */}
                      <motion.div
                        whileHover={{ scale: 1.03 }}
                        className="p-4 bg-gradient-to-br from-emerald-500/5 to-teal-500/5 border border-emerald-500/20 rounded-2xl flex flex-col items-center text-center justify-center space-y-2 relative overflow-hidden group"
                      >
                        <div className="p-3 bg-emerald-500/10 text-emerald-400 rounded-full group-hover:rotate-12 transition-transform duration-300">
                          <UserCheck className="w-6 h-6" />
                        </div>
                        <div>
                          <h4 className="text-xs font-black">Attendance Hero</h4>
                          <p className="text-[9px] text-slate-500 mt-0.5">Over 78% attendance</p>
                        </div>
                        <span className="text-[8px] font-black uppercase bg-emerald-600 text-white px-2.5 py-0.5 rounded-full mt-2">
                          Unlocked
                        </span>
                      </motion.div>

                      {/* Study Streak */}
                      <motion.div
                        whileHover={{ scale: 1.03 }}
                        className="p-4 bg-gradient-to-br from-orange-500/5 to-red-500/5 border border-orange-500/20 rounded-2xl flex flex-col items-center text-center justify-center space-y-2 relative overflow-hidden group"
                      >
                        <div className="p-3 bg-orange-500/10 text-orange-400 rounded-full group-hover:-rotate-12 transition-transform duration-300">
                          <Flame className="w-6 h-6" />
                        </div>
                        <div>
                          <h4 className="text-xs font-black">Streak Master</h4>
                          <p className="text-[9px] text-slate-500 mt-0.5">12-Day Study Streak active</p>
                        </div>
                        <span className="text-[8px] font-black uppercase bg-orange-600 text-white px-2.5 py-0.5 rounded-full mt-2">
                          Unlocked
                        </span>
                      </motion.div>

                      {/* Quiz Champion */}
                      <motion.div
                        whileHover={{ scale: 1.03 }}
                        className="p-4 bg-gradient-to-br from-cyan-500/5 to-blue-500/5 border border-cyan-500/20 rounded-2xl flex flex-col items-center text-center justify-center space-y-2 relative overflow-hidden group"
                      >
                        <div className="p-3 bg-cyan-500/10 text-cyan-400 rounded-full group-hover:scale-110 transition-transform duration-300">
                          <Award className="w-6 h-6" />
                        </div>
                        <div>
                          <h4 className="text-xs font-black">Quiz Champion</h4>
                          <p className="text-[9px] text-slate-500 mt-0.5">Avg Score above 85%</p>
                        </div>
                        <span className="text-[8px] font-black uppercase bg-cyan-600 text-white px-2.5 py-0.5 rounded-full mt-2">
                          Unlocked
                        </span>
                      </motion.div>

                      {/* AI Explorer */}
                      <motion.div
                        whileHover={{ scale: 1.03 }}
                        className="p-4 bg-gradient-to-br from-purple-500/5 to-pink-500/5 border border-purple-500/20 rounded-2xl flex flex-col items-center text-center justify-center space-y-2 relative overflow-hidden group"
                      >
                        <div className="p-3 bg-purple-500/10 text-purple-400 rounded-full group-hover:translate-y-[-2px] transition-transform duration-300">
                          <Zap className="w-6 h-6" />
                        </div>
                        <div>
                          <h4 className="text-xs font-black">AI Explorer</h4>
                          <p className="text-[9px] text-slate-500 mt-0.5">Asked 30+ questions</p>
                        </div>
                        <span className="text-[8px] font-black uppercase bg-purple-600 text-white px-2.5 py-0.5 rounded-full mt-2">
                          Unlocked
                        </span>
                      </motion.div>

                    </div>
                  </div>

                  <div className="border-t border-slate-800/80 pt-4 mt-6 text-center">
                    <span className="text-[9px] text-slate-500 font-bold uppercase tracking-wider">
                      Earn "Fast Learner" by generating 2 summaries tomorrow.
                    </span>
                  </div>
                </motion.div>

              </div>

            </motion.div>
          )}
        </AnimatePresence>

      </div>
    </div>
  );
};

export default StudentDashboard;
