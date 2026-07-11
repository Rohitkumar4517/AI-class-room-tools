import React, { useState, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer
} from 'recharts';
import {
  Users, Award, BookOpen, ShieldCheck, TrendingUp, Sparkles, RefreshCw, AlertTriangle, ChevronRight, GraduationCap
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

// ─── Stat Card Component ───────────────────────────────────────────────────────
const StatCard = ({ title, value, icon: Icon, color, bg, sub, loading }) => {
  if (loading) {
    return (
      <div className="animate-pulse bg-white/60 backdrop-blur-md border border-slate-100 rounded-3xl p-5 shadow-sm space-y-3">
        <div className="w-10 h-10 bg-slate-200 rounded-2xl" />
        <div className="h-4 bg-slate-200 rounded w-1/2" />
        <div className="h-6 bg-slate-200 rounded w-3/4" />
      </div>
    );
  }
  return (
    <motion.div
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      className="glass-card p-5 rounded-3xl border border-slate-100 flex items-center gap-4 hover:-translate-y-1 hover:shadow-md transition-all duration-300"
    >
      <div className={`p-3 rounded-2xl ${bg} ${color} shrink-0`}>
        <Icon className="w-6 h-6" />
      </div>
      <div className="min-w-0">
        <p className="text-xs font-semibold text-slate-400 truncate">{title}</p>
        <h4 className="text-xl font-black text-slate-800 mt-0.5 tracking-tight truncate">{value}</h4>
        {sub && <p className="text-[10px] text-slate-500 font-medium mt-0.5 truncate">{sub}</p>}
      </div>
    </motion.div>
  );
};

// ─── Subject Progress Card Component ───────────────────────────────────────────
const SubjectProgressCard = ({ subject, average, high, low, attendance = 90, loading }) => {
  if (loading) {
    return (
      <div className="animate-pulse bg-white/60 backdrop-blur-md border border-slate-100 rounded-2xl p-4 space-y-3">
        <div className="h-4 bg-slate-200 rounded w-1/3" />
        <div className="h-2 bg-slate-200 rounded w-full" />
        <div className="h-3 bg-slate-200 rounded w-2/3" />
      </div>
    );
  }

  // Color mapping based on performance/attendance rate
  const getColorScheme = (score) => {
    if (score >= 90) return { progress: 'bg-gradient-to-r from-emerald-400 to-teal-500', text: 'text-emerald-600', bg: 'bg-emerald-50' };
    if (score >= 80) return { progress: 'bg-gradient-to-r from-indigo-400 to-purple-500', text: 'text-indigo-600', bg: 'bg-indigo-50' };
    return { progress: 'bg-gradient-to-r from-amber-400 to-orange-500', text: 'text-amber-600', bg: 'bg-amber-50' };
  };

  const scheme = getColorScheme(attendance);

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      className="bg-white/80 border border-slate-100 p-5 rounded-2xl shadow-sm hover:shadow-md transition-all duration-300"
    >
      <div className="flex justify-between items-start mb-2">
        <div>
          <h4 className="text-sm font-bold text-slate-800 tracking-tight">{subject}</h4>
          <span className="text-[10px] text-slate-400 font-semibold mt-0.5 block">Avg Grade: {average}%</span>
        </div>
        <span className={`text-[10px] font-extrabold px-2.5 py-0.5 rounded-full ${scheme.bg} ${scheme.text}`}>
          Attendance: {attendance}%
        </span>
      </div>
      
      {/* Progress Bar (representing Attendance) */}
      <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden mb-3">
        <div 
          className={`h-full ${scheme.progress} transition-all duration-1000`} 
          style={{ width: `${attendance}%` }}
        />
      </div>

      <div className="flex justify-between text-[10px] text-slate-400 font-semibold">
        <span>Min Grade: {low}%</span>
        <span>Max Grade: {high}%</span>
      </div>
    </motion.div>
  );
};

// ─── Main Component ────────────────────────────────────────────────────────────
const TeacherDashboard = () => {
  const { user, token, API_URL } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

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
      const response = await fetch(`${API_URL}/dashboard/teacher`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      if (!response.ok) {
        throw new Error('Failed to fetch teacher dashboard stats');
      }

      const resData = await response.json();
      setData(resData);
    } catch (err) {
      console.error(err);
      setError('Failed to load dashboard insights. Please try again.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [token, API_URL]);

  useEffect(() => {
    fetchDashboardData();
  }, [fetchDashboardData]);

  // Profile – always show Rohit Kumar
  const professorName = 'Rohit Kumar';
  const professorEmail = user?.email || 'rohit.kumar@university.edu';
  const profileImage = '/profile.jpg';
  const [imgError, setImgError] = React.useState(false);
  
  // Initials for avatar fallback
  const initials = professorName
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .substring(0, 2);

  // Fallbacks in case loading or error
  const totalStudents = data?.total_students || 48;
  const attendanceRate = data?.attendance_rate || 92.4;
  const gradeAverage = data?.grade_average || 82.5;
  const totalQuizzes = data?.total_quizzes || 4;
  const totalNotes = data?.total_notes || 36;

  const attendanceTrendData = data?.attendance_trend?.map(item => ({
    name: item.day,
    Rate: item.rate,
    Average: item.avg
  })) || [
    { name: 'Mon', Rate: 92, Average: 88 },
    { name: 'Tue', Rate: 94, Average: 88 },
    { name: 'Wed', Rate: 89, Average: 88 },
    { name: 'Thu', Rate: 91, Average: 88 },
    { name: 'Fri', Rate: 96, Average: 88 },
  ];

  const subjectPerformance = data?.subject_performance || [
    { subject: 'JAVA', average: 82, high: 98, low: 55 },
    { subject: 'C Lang', average: 76, high: 95, low: 48 },
    { subject: 'Python', average: 88, high: 100, low: 62 },
    { subject: 'Kotlin', average: 84, high: 97, low: 59 },
    { subject: 'DSA', average: 79, high: 92, low: 51 }
  ];

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="p-6 space-y-6 max-w-7xl mx-auto"
    >
      {/* ── Error Banner ── */}
      {error && (
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="p-4 bg-amber-50 border border-amber-200 text-amber-800 rounded-3xl flex items-center justify-between shadow-sm"
        >
          <div className="flex items-center gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
            <p className="text-sm font-semibold">{error}</p>
          </div>
          <button
            onClick={() => fetchDashboardData()}
            className="px-4 py-1.5 bg-amber-600 text-white font-bold text-xs rounded-xl hover:bg-amber-700 transition-colors shadow"
          >
            Retry
          </button>
        </motion.div>
      )}

      {/* ── Header Banner with Profile Image & Info ── */}
      <motion.div
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 rounded-3xl p-6 md:p-8 text-white shadow-xl relative overflow-hidden"
      >
        <div className="absolute top-0 right-0 w-80 h-80 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none -mr-20 -mt-20" />
        <div className="absolute bottom-0 left-0 w-48 h-48 bg-purple-500/10 rounded-full blur-2xl pointer-events-none -ml-10 -mb-10" />
        
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-center gap-5">
            {/* Profile Photo Avatar */}
            <div className="relative group shrink-0">
              <div className="absolute -inset-1 bg-gradient-to-r from-indigo-500 to-purple-600 rounded-2xl blur-sm opacity-50 group-hover:opacity-80 transition duration-300" />
              <div className="relative w-20 h-20 rounded-2xl overflow-hidden shadow-xl border-2 border-white/20">
                {!imgError ? (
                  <img
                    src={profileImage}
                    alt={professorName}
                    className="w-full h-full object-cover object-top"
                    onError={() => setImgError(true)}
                  />
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-white text-2xl font-extrabold tracking-wider">
                    {initials}
                  </div>
                )}
              </div>
            </div>
            
            <div>
              <p className="text-white/60 text-xs font-semibold uppercase tracking-wider">Welcome Back 👋</p>
              <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight mt-0.5">{professorName}</h1>
              <p className="text-white/60 text-xs mt-1">{professorEmail} • Academic Educator</p>
            </div>
          </div>
          <div className="flex gap-3">
            <button
              onClick={() => fetchDashboardData(true)}
              disabled={refreshing || loading}
              className="p-3 bg-white/10 border border-white/20 text-white rounded-xl hover:bg-white/20 transition-all shadow disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
            </button>
            <div className="px-5 py-2.5 bg-white/10 border border-white/20 text-white font-bold rounded-xl text-sm flex items-center gap-2">
              <GraduationCap className="w-4 h-4 text-indigo-400" /> Faculty Portal
            </div>
          </div>
        </div>
      </motion.div>

      {/* ── Stats Grid ── */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <StatCard
          title="Total Students"
          value={totalStudents}
          icon={Users}
          color="text-indigo-500"
          bg="bg-indigo-50"
          sub="Enrolled list"
          loading={loading}
        />
        <StatCard
          title="Quizzes Created"
          value={totalQuizzes}
          icon={Award}
          color="text-amber-500"
          bg="bg-amber-50"
          sub="Active quizzes"
          loading={loading}
        />
        <StatCard
          title="Notes Uploaded"
          value={totalNotes}
          icon={BookOpen}
          color="text-purple-500"
          bg="bg-purple-50"
          sub="Class resources"
          loading={loading}
        />
        <StatCard
          title="Class Attendance"
          value={`${attendanceRate}%`}
          icon={ShieldCheck}
          color="text-emerald-500"
          bg="bg-emerald-50"
          sub="Overall average"
          loading={loading}
        />
        <StatCard
          title="Grade Average"
          value={`${gradeAverage}%`}
          icon={TrendingUp}
          color="text-rose-500"
          bg="bg-rose-50"
          sub="Exam analytics"
          loading={loading}
        />
      </div>

      {/* ── Visualizations and Subject Stats Grid ── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Weekly Attendance Trend Graph */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="lg:col-span-2 glass-card p-6 rounded-3xl border border-slate-100 flex flex-col justify-between"
        >
          <div className="mb-6">
            <h3 className="text-base font-bold text-slate-800">Weekly Class Attendance</h3>
            <p className="text-xs text-slate-500 mt-0.5 font-medium">Daily attendance rate compared with target baseline</p>
          </div>

          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={attendanceTrendData} margin={{ top: 10, right: 5, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorRate" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.2}/>
                    <stop offset="95%" stopColor="#4f46e5" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#94a3b8', fontSize: 11, fontWeight: 600 }} dy={8} />
                <YAxis domain={[60, 100]} axisLine={false} tickLine={false} tick={{ fill: '#94a3b8', fontSize: 11 }} />
                <RechartsTooltip contentStyle={{ borderRadius: '12px', border: '1px solid #e2e8f0', fontSize: 12 }} />
                <Area
                  type="monotone"
                  dataKey="Rate"
                  stroke="#4f46e5"
                  strokeWidth={2.5}
                  fillOpacity={1}
                  fill="url(#colorRate)"
                  dot={{ fill: '#4f46e5', r: 4, strokeWidth: 0 }}
                  activeDot={{ r: 6, fill: '#4f46e5', strokeWidth: 0 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </motion.div>

        {/* Subject-wise Attendance & Grades Panel */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass-card p-6 rounded-3xl border border-slate-100 flex flex-col justify-between bg-gradient-to-br from-indigo-50/50 to-purple-50/20"
        >
          <div className="mb-4">
            <div className="flex items-center gap-2 mb-2">
              <div className="p-2 bg-indigo-100 text-indigo-600 rounded-xl">
                <Sparkles className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-slate-800">Subject-wise Analytics</h3>
            </div>
            <p className="text-xs text-slate-500 font-medium">Class average grades across subjects</p>
          </div>

          <div className="space-y-4 max-h-[300px] overflow-y-auto pr-1">
            {subjectPerformance.map((subject, idx) => (
              <SubjectProgressCard
                key={idx}
                subject={subject.subject}
                average={subject.average}
                high={subject.high}
                low={subject.low}
                attendance={subject.attendance}
                loading={loading}
              />
            ))}
          </div>
        </motion.div>

      </div>

    </motion.div>
  );
};

export default TeacherDashboard;
