import React, { useState } from 'react';
import { NavLink } from 'react-router-dom';
import { 
  LayoutDashboard, 
  BookOpen, 
  CheckSquare, 
  MessageSquare, 
  Sparkles,
  Award,
  Settings, 
  LogOut 
} from 'lucide-react';
import clsx from 'clsx';
import { useAuth } from '../../context/AuthContext';

// ─── Profile card in sidebar (separate component to safely use hooks) ──────────
const SidebarProfile = ({ role }) => {
  const [imgErr, setImgErr] = useState(false);
  return (
    <div className="flex items-center gap-3 px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-100">
      {/* Profile photo or initials fallback */}
      <div className="w-9 h-9 rounded-xl overflow-hidden shrink-0 shadow-sm border border-slate-200">
        {!imgErr ? (
          <img
            src="/profile.jpg"
            alt="Rohit Kumar"
            className="w-full h-full object-cover object-top"
            onError={() => setImgErr(true)}
          />
        ) : (
          <div className={`w-full h-full flex items-center justify-center text-xs font-extrabold text-white ${
            role === 'teacher'
              ? 'bg-gradient-to-br from-indigo-500 to-purple-600'
              : 'bg-gradient-to-br from-emerald-500 to-teal-600'
          }`}>
            RK
          </div>
        )}
      </div>
      <div className="min-w-0">
        <p className="text-sm font-bold text-slate-800 truncate leading-tight">Rohit Kumar</p>
        <p className="text-[10px] font-medium text-slate-400 capitalize leading-tight">{role || 'Student'}</p>
      </div>
    </div>
  );
};

const Sidebar = ({ isOpen, setOpen }) => {
  const { user, logout } = useAuth();
  const isTeacher = user?.role === 'teacher';

  const navItems = [
    { 
      name: 'Overview', 
      path: isTeacher ? '/teacher-dashboard' : '/student-dashboard', 
      icon: LayoutDashboard 
    },
    { name: 'Fast Attendance', path: '/attendance', icon: CheckSquare },
    { name: 'AI Summarizer', path: '/notes', icon: BookOpen },
    { name: 'Quiz Prep', path: '/quiz', icon: Award },
    { name: 'Class Chatbot', path: '/chat', icon: MessageSquare },
    { name: 'Preferences', path: '/settings', icon: Settings },
  ];

  return (
    <>
      {/* Mobile Backdrop */}
      {isOpen && (
        <div 
          className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-40 lg:hidden"
          onClick={() => setOpen(false)}
        />
      )}

      {/* Sidebar Core */}
      <aside className={clsx(
        "fixed lg:static top-0 left-0 h-screen w-64 glass lg:bg-white/80 border-r border-slate-200/50 flex flex-col z-50 transition-transform duration-300 shadow-xl lg:shadow-none lg:translate-x-0",
        isOpen ? "translate-x-0" : "-translate-x-full"
      )}>
        
        {/* Logo Area */}
        <div className="p-6 border-b border-slate-200/50 flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-gradient-primary flex items-center justify-center shadow-lg shadow-indigo-500/30">
             <Sparkles className="text-white w-4 h-4" />
          </div>
          <h1 className="text-xl font-extrabold text-slate-800 tracking-tight">SmartClass</h1>
        </div>
        
        {/* Navigation Links */}
        <nav className="flex-1 px-4 py-6 space-y-1 overflow-y-auto">
          <div className="text-xs font-semibold text-slate-400 uppercase tracking-widest mb-4 px-3">Menu</div>
          {navItems.map((item) => (
            <NavLink
              key={item.name}
              to={item.path}
              onClick={() => setOpen(false)}
              className={({ isActive }) => clsx(
                "group flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all duration-300 font-medium",
                isActive 
                  ? "bg-slate-900 text-white shadow-md shadow-slate-900/10" 
                  : "text-slate-500 hover:bg-slate-100/80 hover:text-slate-800"
              )}
            >
              {({ isActive }) => (
                <>
                  <item.icon className={clsx("w-5 h-5 transition-transform group-hover:scale-110 duration-300", isActive ? "text-indigo-400" : "text-slate-400 group-hover:text-indigo-500")} />
                  {item.name}
                </>
              )}
            </NavLink>
          ))}
        </nav>

        {/* Premium Upgrade Ad or Footer Space */}
        <div className="p-5 mx-4 mb-4 rounded-2xl bg-gradient-to-br from-indigo-50 to-purple-50 border border-indigo-100 relative overflow-hidden">
           <div className="relative z-10">
             <h4 className="text-sm font-bold text-slate-800 mb-1">Pro Features</h4>
             <p className="text-xs text-slate-500 mb-3">Unlock advanced AI analysis.</p>
             <button className="text-xs font-semibold text-white bg-slate-900 px-3 py-1.5 rounded-lg w-full hover:bg-slate-800 transition-colors">Upgrade</button>
           </div>
           <Sparkles className="w-24 h-24 text-indigo-200/50 absolute -bottom-6 -right-6 pointer-events-none" />
        </div>

        {/* User Profile + Logout */}
        <div className="p-4 border-t border-slate-200/50 space-y-3">
          <SidebarProfile role={user?.role} />
          <button
            onClick={logout}
            className="flex w-full items-center gap-3 px-3 py-2.5 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded-xl transition-colors font-medium group"
          >
            <LogOut className="w-5 h-5 group-hover:-translate-x-1 transition-transform" />
            Logout
          </button>
        </div>

      </aside>
    </>
  );
};

export default Sidebar;
