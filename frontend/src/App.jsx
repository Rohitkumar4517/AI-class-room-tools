import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider } from './context/AuthContext';

import LandingPage from './pages/LandingPage';
import Login from './pages/auth/Login';
import SignUp from './pages/auth/SignUp';

import DashboardLayout from './components/layout/DashboardLayout';
import StudentDashboard from './pages/dashboard/StudentDashboard';
import TeacherDashboard from './pages/dashboard/TeacherDashboard';
import Preferences from './pages/dashboard/Preferences';
import Attendance from './pages/features/Attendance';
import Notes from './pages/features/Notes';
import AiChatbot from './pages/features/AiChatbot';
import Quiz from './pages/features/Quiz';

function App() {
  return (
    <AuthProvider>
      <Toaster position="top-right" />
      <Router>
        <Routes>
          {/* Public Routes */}
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<SignUp />} />
          {/* Dashboard and feature routes are now public */}
          <Route element={<DashboardLayout />}>
            <Route path="/student-dashboard" element={<StudentDashboard />} />
            <Route path="/teacher-dashboard" element={<TeacherDashboard />} />
            <Route path="/attendance" element={<Attendance />} />
            <Route path="/notes" element={<Notes />} />
            <Route path="/chat" element={<AiChatbot />} />
            <Route path="/quiz" element={<Quiz />} />
            <Route path="/settings" element={<Preferences />} />
          </Route>
          {/* Catch All */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Router>
    </AuthProvider>
  );
}

export default App;
