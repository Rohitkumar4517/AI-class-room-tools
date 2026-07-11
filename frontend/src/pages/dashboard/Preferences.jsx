import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  User, Shield, Moon, Sun, Bell, Brain, BookOpen, Trophy, 
  CreditCard, Sparkles, Upload, Key, Smartphone, Monitor, Layout, 
  ChevronRight, Save, Eye, EyeOff, Check, Heart, Settings, Trash, AlertTriangle
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../../context/AuthContext';

const Preferences = () => {
  const { user, token, API_URL } = useAuth();
  const [activeTab, setActiveTab] = useState('profile'); // 'profile' | 'appearance' | 'notifications' | 'ai' | 'security' | 'billing'
  const [darkMode, setDarkMode] = useState(true);

  // ─── Save Loading States ───────────────────────────────────────────────────
  const [saving, setSaving] = useState(false);

  // ─── Profile Settings State ─────────────────────────────────────────────────
  const [profileData, setProfileData] = useState({
    name: 'Rohit Kumar',
    email: user?.email || 'rohit.kumar@university.edu',
    rollNumber: '240101120080',
    batch: '2024-28',
    branch: 'Computer Science & Engineering',
    semester: 'Semester 4',
    bio: 'Aspiring software engineer and AI enthusiast. Building intelligent systems.'
  });

  const [profilePreview, setProfilePreview] = useState('/profile.jpg');
  const [selectedFile, setSelectedFile] = useState(null);
  
  const handleProfileImageChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setSelectedFile(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setProfilePreview(reader.result);
        toast.success('Avatar preview loaded! Save details to register face.');
      };
      reader.readAsDataURL(file);
    }
  };

  const handleProfileSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (selectedFile) {
        const formData = new FormData();
        formData.append('file', selectedFile);

        const res = await fetch(`${API_URL}/attendance/register_face`, {
          method: 'POST',
          headers: token ? { 'Authorization': `Bearer ${token}` } : {},
          body: formData,
        });

        if (!res.ok) {
          let errorData;
          try {
            errorData = await res.json();
          } catch {
            errorData = { detail: `Server error (HTTP ${res.status})` };
          }
          throw new Error(errorData.detail || 'Face registration failed');
        }

        const data = await res.json();
        toast.success(data.message || 'Face registered successfully!');
        setSelectedFile(null);
      } else {
        toast.success('Profile settings updated successfully!');
      }
    } catch (err) {
      console.error(err);
      toast.error(err.message || 'Failed to update profile settings');
    } finally {
      setSaving(false);
    }
  };

  // ─── Security Password State ───────────────────────────────────────────────
  const [showPassword, setShowPassword] = useState({ current: false, new: false, confirm: false });
  const [passwordData, setPasswordData] = useState({ current: '', new: '', confirm: '' });

  const handlePasswordSave = (e) => {
    e.preventDefault();
    if (passwordData.new !== passwordData.confirm) {
      toast.error('New passwords do not match!');
      return;
    }
    setSaving(true);
    setTimeout(() => {
      setSaving(false);
      setPasswordData({ current: '', new: '', confirm: '' });
      toast.success('Password updated successfully!');
    }, 1200);
  };

  // ─── AI Preferences State ───────────────────────────────────────────────────
  const [aiSettings, setAiSettings] = useState({
    model: 'SmartClass Coach V2 (Default)',
    temperature: 0.5,
    responseLength: 'detailed', // 'concise' | 'detailed'
    autoSummarize: true,
    suggestFlashcards: true
  });

  const handleAiSave = () => {
    setSaving(true);
    setTimeout(() => {
      setSaving(false);
      toast.success('AI preferences saved successfully!');
    }, 1000);
  };

  // ─── Learning Preferences State ──────────────────────────────────────────────
  const [learningSettings, setLearningSettings] = useState({
    targetHours: 10,
    focusAreas: ['Data Structures', 'Machine Learning'],
    examPrepMode: true
  });

  const handleFocusAreaToggle = (area) => {
    if (learningSettings.focusAreas.includes(area)) {
      setLearningSettings({
        ...learningSettings,
        focusAreas: learningSettings.focusAreas.filter(a => a !== area)
      });
    } else {
      setLearningSettings({
        ...learningSettings,
        focusAreas: [...learningSettings.focusAreas, area]
      });
    }
  };

  // ─── Appearance State ──────────────────────────────────────────────────────
  const [appearanceSettings, setAppearanceSettings] = useState({
    theme: 'dark',
    sidebarLayout: 'glassmorphic', // 'glassmorphic' | 'minimal'
    animationsEnabled: true,
    emptyStatesDemo: false
  });

  const handleAppearanceSave = () => {
    setSaving(true);
    setTimeout(() => {
      setSaving(false);
      toast.success('Appearance settings saved!');
    }, 800);
  };

  // ─── Notifications State ───────────────────────────────────────────────────
  const [notificationsSettings, setNotificationsSettings] = useState({
    emailQuizReminders: true,
    emailDailyInsights: false,
    pushAttendanceWarnings: true,
    pushAiCoachAlerts: true
  });

  const handleNotificationsSave = () => {
    setSaving(true);
    setTimeout(() => {
      setSaving(false);
      toast.success('Notifications layout saved!');
    }, 800);
  };

  // Tabs for navigation
  const tabs = [
    { id: 'profile', label: 'Profile & Security', icon: User },
    { id: 'appearance', label: 'Appearance & UI', icon: Moon },
    { id: 'notifications', label: 'Notifications', icon: Bell },
    { id: 'ai', label: 'AI & Learning', icon: Brain },
    { id: 'billing', label: 'Premium billing', icon: Trophy }
  ];

  return (
    <div className={`min-h-screen transition-colors duration-300 p-6 md:p-8 ${
      darkMode ? 'bg-[#0B0F19] text-slate-100' : 'bg-slate-50 text-slate-900'
    }`}>
      <div className="max-w-6xl mx-auto space-y-6">

        {/* ── Header ── */}
        <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4">
          <div>
            <h1 className="text-2xl md:text-3xl font-black tracking-tight flex items-center gap-2">
              Account Preferences <Settings className="w-6 h-6 text-indigo-500 animate-spin" style={{ animationDuration: '6s' }} />
            </h1>
            <p className="text-xs text-slate-400 font-semibold mt-1">
              Configure profile metrics, security settings, AI models, and theme systems
            </p>
          </div>

          {/* Quick theme toggle */}
          <button
            onClick={() => setDarkMode(!darkMode)}
            className={`p-2.5 rounded-xl border flex items-center gap-2 text-xs font-bold transition-all ${
              darkMode ? 'bg-[#131b2e] border-slate-800 text-yellow-400' : 'bg-white border-slate-200 text-slate-700 shadow-sm'
            }`}
          >
            {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            {darkMode ? 'Light Theme' : 'Dark Theme'}
          </button>
        </div>

        {/* ── Main Panel Grid ── */}
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">

          {/* Sidebar Tabs */}
          <div className="lg:col-span-1 space-y-2">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`w-full flex items-center gap-3 px-4 py-3 rounded-2xl text-xs font-black tracking-tight text-left transition-all ${
                    isActive
                      ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/10'
                      : darkMode 
                        ? 'text-slate-400 hover:bg-[#131b2e]/60 hover:text-slate-200' 
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <Icon className="w-4.5 h-4.5 shrink-0" />
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Content Pane */}
          <div className="lg:col-span-3">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeTab}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.2 }}
                className={`p-6 md:p-8 rounded-3xl border ${
                  darkMode ? 'bg-[#131b2e]/90 border-slate-800/80 shadow-[0_8px_30px_rgba(0,0,0,0.2)]' : 'bg-white border-slate-200/50 shadow-[0_8px_30px_rgba(0,0,0,0.02)]'
                }`}
              >

                {/* ── TAB 1: Profile & Security ── */}
                {activeTab === 'profile' && (
                  <div className="space-y-8">
                    
                    {/* Sub-heading */}
                    <div>
                      <h3 className="text-base font-black tracking-tight">Profile Settings</h3>
                      <p className="text-xs text-slate-400 font-semibold mt-0.5">Manage your personal metrics and contact details</p>
                    </div>

                    {/* Image Upload Block */}
                    <div className="flex flex-col sm:flex-row items-center gap-5">
                      <div className="relative group shrink-0">
                        <div className="absolute -inset-1 bg-gradient-to-r from-indigo-500 to-purple-500 rounded-full blur-sm opacity-60" />
                        <div className="relative w-20 h-20 rounded-full overflow-hidden border-2 border-white/20">
                          <img src={profilePreview} alt="Avatar" className="w-full h-full object-cover object-top" />
                        </div>
                      </div>
                      <div className="space-y-1.5 text-center sm:text-left">
                        <p className="text-xs font-bold">Profile Avatar Image</p>
                        <p className="text-[10px] text-slate-400 font-semibold">JPG, PNG or GIF. Max size 2MB</p>
                        <label className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-[10px] font-black uppercase rounded-lg cursor-pointer transition-colors shadow">
                          <Upload className="w-3.5 h-3.5" />
                          Upload Image
                          <input type="file" accept="image/*" className="hidden" onChange={handleProfileImageChange} />
                        </label>
                      </div>
                    </div>

                    {/* Profile Fields Form */}
                    <form onSubmit={handleProfileSave} className="space-y-4">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="space-y-1">
                          <label className="text-[10px] font-black uppercase text-slate-400 tracking-wider">Full Name</label>
                          <input
                            type="text"
                            value={profileData.name}
                            onChange={(e) => setProfileData({ ...profileData, name: e.target.value })}
                            className={`w-full p-3 text-xs rounded-xl font-semibold border focus:outline-none focus:ring-1 focus:ring-indigo-500 ${
                              darkMode ? 'bg-[#0B0F19] border-slate-800 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                            }`}
                            required
                          />
                        </div>

                        <div className="space-y-1">
                          <label className="text-[10px] font-black uppercase text-slate-400 tracking-wider">Email Address</label>
                          <input
                            type="email"
                            value={profileData.email}
                            onChange={(e) => setProfileData({ ...profileData, email: e.target.value })}
                            className={`w-full p-3 text-xs rounded-xl font-semibold border focus:outline-none focus:ring-1 focus:ring-indigo-500 ${
                              darkMode ? 'bg-[#0B0F19] border-slate-800 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                            }`}
                            required
                          />
                        </div>

                        <div className="space-y-1">
                          <label className="text-[10px] font-black uppercase text-slate-400 tracking-wider">Roll Number</label>
                          <input
                            type="text"
                            value={profileData.rollNumber}
                            onChange={(e) => setProfileData({ ...profileData, rollNumber: e.target.value })}
                            className={`w-full p-3 text-xs rounded-xl font-semibold border focus:outline-none focus:ring-1 focus:ring-indigo-500 ${
                              darkMode ? 'bg-[#0B0F19] border-slate-800 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                            }`}
                            required
                          />
                        </div>

                        <div className="space-y-1">
                          <label className="text-[10px] font-black uppercase text-slate-400 tracking-wider">Batch Period</label>
                          <input
                            type="text"
                            value={profileData.batch}
                            onChange={(e) => setProfileData({ ...profileData, batch: e.target.value })}
                            className={`w-full p-3 text-xs rounded-xl font-semibold border focus:outline-none focus:ring-1 focus:ring-indigo-500 ${
                              darkMode ? 'bg-[#0B0F19] border-slate-800 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                            }`}
                            required
                          />
                        </div>

                        <div className="space-y-1">
                          <label className="text-[10px] font-black uppercase text-slate-400 tracking-wider">Branch/Department</label>
                          <input
                            type="text"
                            value={profileData.branch}
                            onChange={(e) => setProfileData({ ...profileData, branch: e.target.value })}
                            className={`w-full p-3 text-xs rounded-xl font-semibold border focus:outline-none focus:ring-1 focus:ring-indigo-500 ${
                              darkMode ? 'bg-[#0B0F19] border-slate-800 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                            }`}
                            required
                          />
                        </div>

                        <div className="space-y-1">
                          <label className="text-[10px] font-black uppercase text-slate-400 tracking-wider">Semester</label>
                          <input
                            type="text"
                            value={profileData.semester}
                            onChange={(e) => setProfileData({ ...profileData, semester: e.target.value })}
                            className={`w-full p-3 text-xs rounded-xl font-semibold border focus:outline-none focus:ring-1 focus:ring-indigo-500 ${
                              darkMode ? 'bg-[#0B0F19] border-slate-800 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                            }`}
                            required
                          />
                        </div>
                      </div>

                      <div className="space-y-1">
                        <label className="text-[10px] font-black uppercase text-slate-400 tracking-wider">Biography</label>
                        <textarea
                          rows={3}
                          value={profileData.bio}
                          onChange={(e) => setProfileData({ ...profileData, bio: e.target.value })}
                          className={`w-full p-3 text-xs rounded-xl font-semibold border focus:outline-none focus:ring-1 focus:ring-indigo-500 ${
                            darkMode ? 'bg-[#0B0F19] border-slate-800 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                          }`}
                        />
                      </div>

                      <div className="flex justify-end pt-2">
                        <button
                          type="submit"
                          disabled={saving}
                          className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black uppercase rounded-xl transition-all shadow flex items-center gap-2"
                        >
                          <Save className="w-4 h-4" />
                          {saving ? 'Saving changes...' : 'Save Profile Details'}
                        </button>
                      </div>
                    </form>

                    {/* Password reset sub-section */}
                    <div className="border-t border-slate-100/5 dark:border-slate-800/80 pt-6 space-y-4">
                      <div>
                        <h3 className="text-base font-black tracking-tight">Security Credentials</h3>
                        <p className="text-xs text-slate-400 font-semibold mt-0.5">Update password and configure authentication parameters</p>
                      </div>

                      <form onSubmit={handlePasswordSave} className="space-y-4">
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                          <div className="space-y-1">
                            <label className="text-[10px] font-black uppercase text-slate-400 tracking-wider">Current Password</label>
                            <div className="relative">
                              <input
                                type={showPassword.current ? 'text' : 'password'}
                                value={passwordData.current}
                                onChange={(e) => setPasswordData({ ...passwordData, current: e.target.value })}
                                className={`w-full p-3 pr-10 text-xs rounded-xl font-semibold border focus:outline-none ${
                                  darkMode ? 'bg-[#0B0F19] border-slate-800 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                                }`}
                                required
                              />
                              <button
                                type="button"
                                onClick={() => setShowPassword({ ...showPassword, current: !showPassword.current })}
                                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
                              >
                                {showPassword.current ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                              </button>
                            </div>
                          </div>

                          <div className="space-y-1">
                            <label className="text-[10px] font-black uppercase text-slate-400 tracking-wider">New Password</label>
                            <div className="relative">
                              <input
                                type={showPassword.new ? 'text' : 'password'}
                                value={passwordData.new}
                                onChange={(e) => setPasswordData({ ...passwordData, new: e.target.value })}
                                className={`w-full p-3 pr-10 text-xs rounded-xl font-semibold border focus:outline-none ${
                                  darkMode ? 'bg-[#0B0F19] border-slate-800 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                                }`}
                                required
                              />
                              <button
                                type="button"
                                onClick={() => setShowPassword({ ...showPassword, new: !showPassword.new })}
                                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
                              >
                                {showPassword.new ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                              </button>
                            </div>
                          </div>

                          <div className="space-y-1">
                            <label className="text-[10px] font-black uppercase text-slate-400 tracking-wider">Confirm Password</label>
                            <div className="relative">
                              <input
                                type={showPassword.confirm ? 'text' : 'password'}
                                value={passwordData.confirm}
                                onChange={(e) => setPasswordData({ ...passwordData, confirm: e.target.value })}
                                className={`w-full p-3 pr-10 text-xs rounded-xl font-semibold border focus:outline-none ${
                                  darkMode ? 'bg-[#0B0F19] border-slate-800 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                                }`}
                                required
                              />
                              <button
                                type="button"
                                onClick={() => setShowPassword({ ...showPassword, confirm: !showPassword.confirm })}
                                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
                              >
                                {showPassword.confirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                              </button>
                            </div>
                          </div>
                        </div>

                        <div className="flex justify-end pt-2">
                          <button
                            type="submit"
                            className="px-6 py-2.5 bg-slate-950 hover:bg-slate-900 dark:bg-white dark:hover:bg-slate-250 dark:text-slate-900 text-white text-xs font-black uppercase rounded-xl transition-all shadow flex items-center gap-2"
                          >
                            <Key className="w-4 h-4" />
                            Update Password
                          </button>
                        </div>
                      </form>
                    </div>

                    {/* Active Sessions list */}
                    <div className="border-t border-slate-100/5 dark:border-slate-800/80 pt-6 space-y-4">
                      <div>
                        <h4 className="text-xs font-black uppercase text-slate-400 tracking-wider">Active Device Sessions</h4>
                        <p className="text-[10px] text-slate-500 mt-0.5">Manage authenticated browsers currently logged in</p>
                      </div>

                      <div className="space-y-3">
                        <div className="flex items-center justify-between p-3.5 bg-slate-800/20 border border-slate-800/50 rounded-2xl">
                          <div className="flex items-center gap-3">
                            <Monitor className="w-5 h-5 text-indigo-400" />
                            <div>
                              <p className="text-xs font-bold">Chrome Browser on macOS (10.15)</p>
                              <span className="text-[9px] font-black uppercase text-emerald-500 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20 mt-1 inline-block">
                                Current Session
                              </span>
                            </div>
                          </div>
                          <span className="text-[10px] text-slate-500 font-bold">Active Now</span>
                        </div>

                        <div className="flex items-center justify-between p-3.5 bg-slate-800/20 border border-slate-800/50 rounded-2xl opacity-60">
                          <div className="flex items-center gap-3">
                            <Smartphone className="w-5 h-5 text-slate-400" />
                            <div>
                              <p className="text-xs font-bold">iPhone 14 Pro (Safari)</p>
                              <span className="text-[9px] text-slate-400 block font-semibold mt-0.5">IP: 192.168.1.18</span>
                            </div>
                          </div>
                          <button
                            onClick={() => toast.success('Session terminated')}
                            className="text-[10px] font-black text-rose-500 uppercase hover:underline cursor-pointer"
                          >
                            Revoke
                          </button>
                        </div>
                      </div>
                    </div>

                  </div>
                )}

                {/* ── TAB 2: Appearance & UI ── */}
                {activeTab === 'appearance' && (
                  <div className="space-y-8">
                    <div>
                      <h3 className="text-base font-black tracking-tight">Appearance & Theme Settings</h3>
                      <p className="text-xs text-slate-400 font-semibold mt-0.5">Manage UI layouts, dark mode parameters, and layout spacing</p>
                    </div>

                    {/* Dark/Light mode cards */}
                    <div className="grid grid-cols-2 gap-4">
                      <button
                        onClick={() => setDarkMode(false)}
                        className={`p-4 rounded-2xl border text-left transition-all ${
                          !darkMode 
                            ? 'border-indigo-600 bg-indigo-50/10' 
                            : 'border-slate-800 bg-[#0B0F19]/40 hover:border-slate-700'
                        }`}
                      >
                        <Sun className="w-5 h-5 text-yellow-500 mb-2" />
                        <h4 className="text-xs font-black">Light Mode</h4>
                        <p className="text-[10px] text-slate-500 mt-0.5">Clean, daylight styling with soft borders</p>
                      </button>

                      <button
                        onClick={() => setDarkMode(true)}
                        className={`p-4 rounded-2xl border text-left transition-all ${
                          darkMode 
                            ? 'border-indigo-600 bg-indigo-600/5' 
                            : 'border-slate-200 bg-white hover:border-slate-300'
                        }`}
                      >
                        <Moon className="w-5 h-5 text-purple-400 mb-2" />
                        <h4 className="text-xs font-black">Dark Mode</h4>
                        <p className="text-[10px] text-slate-500 mt-0.5">Futuristic Vercel/Linear dark styling</p>
                      </button>
                    </div>

                    {/* Sidebar layout selection */}
                    <div className="space-y-3 pt-2">
                      <span className="text-[10px] font-black uppercase text-slate-400 tracking-wider">Sidebar Styling</span>
                      <div className="grid grid-cols-2 gap-4">
                        <button
                          onClick={() => setAppearanceSettings({ ...appearanceSettings, sidebarLayout: 'glassmorphic' })}
                          className={`p-3.5 border rounded-2xl text-xs font-bold transition-all ${
                            appearanceSettings.sidebarLayout === 'glassmorphic'
                              ? 'border-indigo-600 bg-indigo-500/5'
                              : 'border-slate-800'
                          }`}
                        >
                          Glassmorphism Blur
                        </button>
                        <button
                          onClick={() => setAppearanceSettings({ ...appearanceSettings, sidebarLayout: 'minimal' })}
                          className={`p-3.5 border rounded-2xl text-xs font-bold transition-all ${
                            appearanceSettings.sidebarLayout === 'minimal'
                              ? 'border-indigo-600 bg-indigo-500/5'
                              : 'border-slate-800'
                          }`}
                        >
                          Minimal Clean Solid
                        </button>
                      </div>
                    </div>

                    {/* Micro-interaction Toggles */}
                    <div className="space-y-4 pt-2 border-t border-slate-100/5 dark:border-slate-800/80 pt-6">
                      <h4 className="text-xs font-black uppercase text-slate-400 tracking-wider">Micro Interactions</h4>

                      {/* Toggle 1: Animations */}
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-xs font-bold">Enable Dashboard Motion Animations</p>
                          <p className="text-[10px] text-slate-500">Enable fade-ins, card lifts, and progress line expansions</p>
                        </div>
                        <button
                          onClick={() => setAppearanceSettings({ ...appearanceSettings, animationsEnabled: !appearanceSettings.animationsEnabled })}
                          className={`w-11 h-6 rounded-full transition-colors relative ${
                            appearanceSettings.animationsEnabled ? 'bg-indigo-600' : 'bg-slate-800'
                          }`}
                        >
                          <div className={`w-4 h-4 bg-white rounded-full absolute top-1 transition-all ${
                            appearanceSettings.animationsEnabled ? 'right-1' : 'left-1'
                          }`} />
                        </button>
                      </div>

                      {/* Toggle 2: Empty states */}
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-xs font-bold">Simulate Empty States by Default</p>
                          <p className="text-[10px] text-slate-500">Forces dashboard grids to display recruiter empty state layouts</p>
                        </div>
                        <button
                          onClick={() => setAppearanceSettings({ ...appearanceSettings, emptyStatesDemo: !appearanceSettings.emptyStatesDemo })}
                          className={`w-11 h-6 rounded-full transition-colors relative ${
                            appearanceSettings.emptyStatesDemo ? 'bg-indigo-600' : 'bg-slate-800'
                          }`}
                        >
                          <div className={`w-4 h-4 bg-white rounded-full absolute top-1 transition-all ${
                            appearanceSettings.emptyStatesDemo ? 'right-1' : 'left-1'
                          }`} />
                        </button>
                      </div>
                    </div>

                    <div className="flex justify-end pt-4">
                      <button
                        onClick={handleAppearanceSave}
                        className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black uppercase rounded-xl transition-all shadow"
                      >
                        Save Appearance Config
                      </button>
                    </div>

                  </div>
                )}

                {/* ── TAB 3: Notifications ── */}
                {activeTab === 'notifications' && (
                  <div className="space-y-8">
                    <div>
                      <h3 className="text-base font-black tracking-tight">Notification Settings</h3>
                      <p className="text-xs text-slate-400 font-semibold mt-0.5">Control how and when SmartClass alerts you of academic milestones</p>
                    </div>

                    <div className="space-y-4">
                      {/* Email quiz notifications */}
                      <div className="flex items-center justify-between p-3.5 bg-slate-800/10 border border-slate-800/40 rounded-2xl">
                        <div>
                          <p className="text-xs font-bold">Email Quiz Reminders</p>
                          <p className="text-[10px] text-slate-500 mt-0.5">Receive email alerts 12 hours before scheduled quizzes</p>
                        </div>
                        <button
                          onClick={() => setNotificationsSettings({ ...notificationsSettings, emailQuizReminders: !notificationsSettings.emailQuizReminders })}
                          className={`w-11 h-6 rounded-full transition-colors relative ${
                            notificationsSettings.emailQuizReminders ? 'bg-emerald-600' : 'bg-slate-800'
                          }`}
                        >
                          <div className={`w-4 h-4 bg-white rounded-full absolute top-1 transition-all ${
                            notificationsSettings.emailQuizReminders ? 'right-1' : 'left-1'
                          }`} />
                        </button>
                      </div>

                      {/* Daily AI email summaries */}
                      <div className="flex items-center justify-between p-3.5 bg-slate-800/10 border border-slate-800/40 rounded-2xl">
                        <div>
                          <p className="text-xs font-bold">Daily AI Insights Reports</p>
                          <p className="text-[10px] text-slate-500 mt-0.5">Get a nightly summary email detailing study hour progress</p>
                        </div>
                        <button
                          onClick={() => setNotificationsSettings({ ...notificationsSettings, emailDailyInsights: !notificationsSettings.emailDailyInsights })}
                          className={`w-11 h-6 rounded-full transition-colors relative ${
                            notificationsSettings.emailDailyInsights ? 'bg-emerald-600' : 'bg-slate-800'
                          }`}
                        >
                          <div className={`w-4 h-4 bg-white rounded-full absolute top-1 transition-all ${
                            notificationsSettings.emailDailyInsights ? 'right-1' : 'left-1'
                          }`} />
                        </button>
                      </div>

                      {/* Attendance critical warning alerts */}
                      <div className="flex items-center justify-between p-3.5 bg-slate-800/10 border border-slate-800/40 rounded-2xl">
                        <div>
                          <p className="text-xs font-bold">Critical Attendance Warn Indicators</p>
                          <p className="text-[10px] text-slate-500 mt-0.5">Get real-time browser alerts if attendance drops below 75%</p>
                        </div>
                        <button
                          onClick={() => setNotificationsSettings({ ...notificationsSettings, pushAttendanceWarnings: !notificationsSettings.pushAttendanceWarnings })}
                          className={`w-11 h-6 rounded-full transition-colors relative ${
                            notificationsSettings.pushAttendanceWarnings ? 'bg-emerald-600' : 'bg-slate-800'
                          }`}
                        >
                          <div className={`w-4 h-4 bg-white rounded-full absolute top-1 transition-all ${
                            notificationsSettings.pushAttendanceWarnings ? 'right-1' : 'left-1'
                          }`} />
                        </button>
                      </div>

                      {/* AI coach updates */}
                      <div className="flex items-center justify-between p-3.5 bg-slate-800/10 border border-slate-800/40 rounded-2xl">
                        <div>
                          <p className="text-xs font-bold">AI Study Coach Push Alerts</p>
                          <p className="text-[10px] text-slate-500 mt-0.5">Notify when subject strengths or weaknesses change metrics</p>
                        </div>
                        <button
                          onClick={() => setNotificationsSettings({ ...notificationsSettings, pushAiCoachAlerts: !notificationsSettings.pushAiCoachAlerts })}
                          className={`w-11 h-6 rounded-full transition-colors relative ${
                            notificationsSettings.pushAiCoachAlerts ? 'bg-emerald-600' : 'bg-slate-800'
                          }`}
                        >
                          <div className={`w-4 h-4 bg-white rounded-full absolute top-1 transition-all ${
                            notificationsSettings.pushAiCoachAlerts ? 'right-1' : 'left-1'
                          }`} />
                        </button>
                      </div>
                    </div>

                    <div className="flex justify-end pt-4 border-t border-slate-100/5 dark:border-slate-800/80 mt-6">
                      <button
                        onClick={handleNotificationsSave}
                        className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black uppercase rounded-xl transition-all shadow"
                      >
                        Save Notification Layout
                      </button>
                    </div>

                  </div>
                )}

                {/* ── TAB 4: AI & Learning ── */}
                {activeTab === 'ai' && (
                  <div className="space-y-8">
                    <div>
                      <h3 className="text-base font-black tracking-tight">AI & Learning Target Preferences</h3>
                      <p className="text-xs text-slate-400 font-semibold mt-0.5">Configure chatbot reasoning layers, weekly study metrics and focus subjects</p>
                    </div>

                    {/* AI Model selection */}
                    <div className="space-y-2">
                      <label className="text-[10px] font-black uppercase text-slate-400 tracking-wider">AI Reasoning Model Engine</label>
                      <select
                        value={aiSettings.model}
                        onChange={(e) => setAiSettings({ ...aiSettings, model: e.target.value })}
                        className={`w-full p-3.5 text-xs rounded-xl font-bold border focus:outline-none ${
                          darkMode ? 'bg-[#0B0F19] border-slate-800 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                        }`}
                      >
                        <option>SmartClass Coach V2 (Default)</option>
                        <option>Claude 3.5 Sonnet Integration (Academic Focus)</option>
                        <option>Gemini 1.5 Pro (Deep Reasoning & RAG)</option>
                      </select>
                      <p className="text-[10px] text-slate-500 font-semibold">
                        *Models process notes text using localized embeddings configurations.
                      </p>
                    </div>

                    {/* Temperature creativity slider */}
                    <div className="space-y-2 pt-2">
                      <div className="flex justify-between items-center text-[10px] font-black uppercase text-slate-400 tracking-wider">
                        <span>AI Tutor Temperature (Creativity)</span>
                        <span className="text-indigo-400 font-black">{aiSettings.temperature}</span>
                      </div>
                      <input
                        type="range"
                        min="0.1"
                        max="1.0"
                        step="0.1"
                        value={aiSettings.temperature}
                        onChange={(e) => setAiSettings({ ...aiSettings, temperature: parseFloat(e.target.value) })}
                        className="w-full h-1 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-indigo-500"
                      />
                      <div className="flex justify-between text-[9px] text-slate-500 font-bold">
                        <span>Strict & Academic (0.1)</span>
                        <span>Balanced Coach (0.5)</span>
                        <span>Creative Brainstorm (1.0)</span>
                      </div>
                    </div>

                    {/* Weekly study hours target */}
                    <div className="space-y-2 pt-4 border-t border-slate-100/5 dark:border-slate-800/80 mt-6">
                      <div className="flex justify-between items-center text-[10px] font-black uppercase text-slate-400 tracking-wider">
                        <span>Weekly Study Target Hours</span>
                        <span className="text-cyan-400 font-black">{learningSettings.targetHours} Hours</span>
                      </div>
                      <select
                        value={learningSettings.targetHours}
                        onChange={(e) => setLearningSettings({ ...learningSettings, targetHours: parseInt(e.target.value) })}
                        className={`w-full p-3.5 text-xs rounded-xl font-bold border focus:outline-none ${
                          darkMode ? 'bg-[#0B0F19] border-slate-800 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                        }`}
                      >
                        <option value={5}>5 Hours (Minimal Maintain)</option>
                        <option value={10}>10 Hours (Balanced Scholar)</option>
                        <option value={15}>15 Hours (Core Intensive)</option>
                        <option value={20}>20 Hours (Grandmaster Scholar)</option>
                      </select>
                    </div>

                    {/* Focus subjects (Multi-select pills) */}
                    <div className="space-y-3 pt-2">
                      <span className="text-[10px] font-black uppercase text-slate-400 tracking-wider block">Core Syllabus Focus Areas</span>
                      <div className="flex flex-wrap gap-2">
                        {['Data Structures', 'Machine Learning', 'Web Development', 'Mobile Dev (Kotlin)', 'DBMS SQL'].map((area) => {
                          const isSelected = learningSettings.focusAreas.includes(area);
                          return (
                            <button
                              key={area}
                              type="button"
                              onClick={() => handleFocusAreaToggle(area)}
                              className={`px-4 py-2 text-xs font-bold rounded-xl border transition-all ${
                                isSelected
                                  ? 'bg-indigo-600/10 border-indigo-600 text-indigo-400 shadow-sm'
                                  : 'border-slate-800 hover:border-slate-700 bg-transparent text-slate-400'
                              }`}
                            >
                              {area} {isSelected && '✓'}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="flex justify-end pt-4 border-t border-slate-100/5 dark:border-slate-800/80 mt-6">
                      <button
                        onClick={handleAiSave}
                        className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black uppercase rounded-xl transition-all shadow"
                      >
                        Save Learning Framework
                      </button>
                    </div>

                  </div>
                )}

                {/* ── TAB 5: Premium billing ── */}
                {activeTab === 'billing' && (
                  <div className="space-y-8">
                    <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4">
                      <div>
                        <h3 className="text-base font-black tracking-tight">Premium Subscriptions</h3>
                        <p className="text-xs text-slate-400 font-semibold mt-0.5">Manage licenses, billing histories, and active pricing grids</p>
                      </div>
                      <span className="text-[10px] font-black uppercase px-3 py-1.5 bg-gradient-to-r from-yellow-500 to-amber-600 text-white rounded-xl shadow">
                        Active License: Student Pro
                      </span>
                    </div>

                    {/* Subscription billing details card */}
                    <div className="p-5 rounded-3xl bg-gradient-to-br from-indigo-900/60 to-purple-950/60 border border-indigo-500/20 text-white relative overflow-hidden">
                      <div className="absolute right-0 bottom-0 opacity-10">
                        <Trophy className="w-48 h-48 translate-x-10 translate-y-10" />
                      </div>
                      <div className="space-y-4 relative z-10">
                        <div>
                          <p className="text-[10px] font-black uppercase text-indigo-300 tracking-wider">Current Bill Cycle Plan</p>
                          <h4 className="text-xl font-black mt-1">SmartClass B.Tech Pro License</h4>
                        </div>
                        <div className="flex justify-between items-center text-xs font-semibold text-white/80 pt-2 border-t border-white/10">
                          <p>Billing Rate: <span className="text-white font-extrabold">$8.99/mo (Student Discount)</span></p>
                          <p>Renewal Date: <span className="text-white font-extrabold">June 24, 2027</span></p>
                        </div>
                      </div>
                    </div>

                    {/* Mock card info */}
                    <div className="space-y-3 pt-2">
                      <span className="text-[10px] font-black uppercase text-slate-400 tracking-wider block font-black">Linked Payment Method</span>
                      <div className="flex items-center justify-between p-4 bg-slate-800/20 border border-slate-800/60 rounded-2xl">
                        <div className="flex items-center gap-3">
                          <CreditCard className="w-5 h-5 text-indigo-400" />
                          <div>
                            <p className="text-xs font-bold">Visa ending in 4819</p>
                            <p className="text-[10px] text-slate-500 font-semibold mt-0.5">Expires 12/28</p>
                          </div>
                        </div>
                        <button
                          onClick={() => toast.success('Billing update pane opened (Simulated)')}
                          className="text-[10px] font-black text-indigo-400 uppercase hover:underline"
                        >
                          Change Card
                        </button>
                      </div>
                    </div>

                    {/* Premium pricing comparison table */}
                    <div className="border-t border-slate-100/5 dark:border-slate-800/80 pt-6 space-y-4">
                      <h4 className="text-xs font-black uppercase text-slate-400 tracking-wider">Premium Feature Set</h4>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="p-4 bg-slate-800/10 border border-slate-800/50 rounded-2xl space-y-2">
                          <span className="text-xs font-black text-slate-300">Basic Syllabus License (Free)</span>
                          <ul className="text-[11px] text-slate-500 space-y-1.5 font-semibold">
                            <li>• 3 PDF Summaries per month limit</li>
                            <li>• Basic Quiz Engine evaluations</li>
                            <li>• Shared AI model responses</li>
                          </ul>
                        </div>
                        
                        <div className="p-4 bg-indigo-500/5 border border-indigo-500/20 rounded-2xl space-y-2">
                          <div className="flex justify-between items-center">
                            <span className="text-xs font-black text-indigo-400">SmartClass Student Pro (Active)</span>
                            <span className="text-[8px] font-black uppercase bg-indigo-600 text-white px-2 py-0.5 rounded-full">Active</span>
                          </div>
                          <ul className="text-[11px] text-indigo-300 space-y-1.5 font-semibold">
                            <li>• Unlimited PDF upload RAG processing</li>
                            <li>• Unlimited advanced AI Quiz mock generation</li>
                            <li>• Dedicated Claude & Gemini reasoning models</li>
                            <li>• Real-time progress radar dashboard logs</li>
                          </ul>
                        </div>
                      </div>
                    </div>

                  </div>
                )}

              </motion.div>
            </AnimatePresence>
          </div>

        </div>

      </div>
    </div>
  );
};

export default Preferences;
