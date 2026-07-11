import React, { useState } from 'react';
import { Search, Bell, Menu } from 'lucide-react';
import { motion } from 'framer-motion';
import { useAuth } from '../../context/AuthContext';

const PROFILE_NAME = 'Rohit Kumar';
const PROFILE_IMAGE = '/profile.jpg';

const TopNav = ({ toggleSidebar }) => {
  const { user } = useAuth();
  const [imgError, setImgError] = useState(false);

  const displayName = PROFILE_NAME;
  const displayRole = user?.role
    ? user.role.charAt(0).toUpperCase() + user.role.slice(1)
    : 'Student';

  // Initials fallback
  const initials = displayName
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .substring(0, 2);

  // Color map based on role
  const avatarGradient = user?.role === 'teacher'
    ? 'from-indigo-500 to-purple-600'
    : 'from-emerald-500 to-teal-600';

  return (
    <header className="sticky top-0 z-40 bg-white/70 backdrop-blur-md border-b border-slate-200/60 h-16 flex items-center justify-between px-4 sm:px-6 shadow-sm shadow-indigo-500/5">
      <div className="flex items-center gap-4">
        <button
          onClick={toggleSidebar}
          className="lg:hidden p-2 rounded-lg text-slate-500 hover:bg-slate-100 transition-colors"
        >
          <Menu className="w-5 h-5" />
        </button>

        {/* Search Bar */}
        <div className="hidden sm:flex items-center relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3" />
          <input
            type="text"
            placeholder="Search classes, notes, or students..."
            className="pl-10 pr-4 py-2 w-72 bg-slate-100/80 border-none rounded-full text-sm focus:ring-2 focus:ring-indigo-500/50 transition-all focus:bg-white outline-none"
          />
        </div>
      </div>

      <div className="flex items-center gap-4">
        <motion.button whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }} className="relative p-2 text-slate-500 hover:bg-slate-100 rounded-full transition-colors">
          <Bell className="w-5 h-5" />
          <span className="absolute top-1.5 right-2 w-2 h-2 bg-pink-500 rounded-full border-2 border-white"></span>
        </motion.button>

        <div className="h-8 w-px bg-slate-200 mx-1"></div>

        <div className="flex items-center gap-2.5 hover:bg-slate-100 p-1.5 pr-3 rounded-full transition-colors border border-transparent hover:border-slate-200 cursor-pointer">
          {/* Profile photo circle */}
          <div className="w-9 h-9 rounded-full overflow-hidden border-2 border-indigo-200 shadow-sm shrink-0">
            {!imgError ? (
              <img
                src={PROFILE_IMAGE}
                alt={displayName}
                className="w-full h-full object-cover object-top"
                onError={() => setImgError(true)}
              />
            ) : (
              <div className={`w-full h-full bg-gradient-to-br ${avatarGradient} flex items-center justify-center`}>
                <span className="text-white text-xs font-extrabold tracking-wide">{initials}</span>
              </div>
            )}
          </div>
          <div className="hidden md:block text-left">
            <p className="text-sm font-semibold text-slate-800 leading-tight">{displayName}</p>
            {displayRole && (
              <p className="text-[10px] font-medium text-slate-400 leading-tight capitalize">{displayRole}</p>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};

export default TopNav;
