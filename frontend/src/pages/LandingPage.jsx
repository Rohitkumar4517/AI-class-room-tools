import React from 'react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { Bot, Sparkles, BrainCircuit, ShieldCheck, ChevronRight, Play } from 'lucide-react';

const LandingPage = () => {
  const navigate = useNavigate();

  const features = [
    { icon: <Bot className="w-6 h-6 text-indigo-500" />, title: "AI Notes Generator", desc: "Instantly summarize lectures into bite-sized actionable notes." },
    { icon: <BrainCircuit className="w-6 h-6 text-purple-500" />, title: "Smart Quizzes", desc: "Auto-generate flashcards and quizzes from uploaded PDFs." },
    { icon: <ShieldCheck className="w-6 h-6 text-emerald-500" />, title: "Smart Attendance", desc: "Frictionless AI facial recognition for instant check-ins." },
  ];

  return (
    <div className="min-h-screen bg-slate-50 font-sans overflow-hidden">
      {/* Decorative Blobs */}
      <div className="absolute top-0 left-0 w-full h-full overflow-hidden pointer-events-none">
        <div className="absolute top-[-10%] left-[-10%] w-96 h-96 bg-indigo-400/20 rounded-full mix-blend-multiply filter blur-3xl opacity-70 animate-blob"></div>
        <div className="absolute top-[20%] right-[-10%] w-96 h-96 bg-purple-400/20 rounded-full mix-blend-multiply filter blur-3xl opacity-70 animate-blob animation-delay-2000"></div>
        <div className="absolute bottom-[-20%] left-[20%] w-96 h-96 bg-pink-400/20 rounded-full mix-blend-multiply filter blur-3xl opacity-70 animate-blob animation-delay-4000"></div>
      </div>

      {/* Navigation */}
      <nav className="relative z-10 max-w-7xl mx-auto px-6 py-6 flex justify-between items-center">
        <div className="flex items-center gap-2">
          <div className="w-10 h-10 rounded-xl bg-gradient-primary flex items-center justify-center shadow-lg shadow-indigo-500/30">
            <Sparkles className="w-5 h-5 text-white" />
          </div>
          <span className="text-xl font-bold text-slate-800 tracking-tight">SmartClass<span className="text-indigo-600">.ai</span></span>
        </div>
        <div className="flex gap-4 items-center">
          <button onClick={() => navigate('/student-dashboard')} className="text-slate-600 hover:text-slate-900 font-medium transition-colors">Sign In</button>
          <button onClick={() => navigate('/student-dashboard')} className="px-5 py-2.5 rounded-full bg-slate-900 text-white font-medium hover:bg-slate-800 transition-all hover:shadow-lg hover:shadow-slate-900/20">
            Get Started
          </button>
        </div>
      </nav>

      {/* Hero Section */}
      <main className="relative z-10 max-w-7xl mx-auto px-6 pt-20 pb-32 text-center">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="max-w-4xl mx-auto"
        >
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full glass-card text-indigo-600 font-medium text-sm mb-8 border-indigo-100/50">
            <Sparkles className="w-4 h-4" />
            <span>The Future of Education is Here</span>
          </div>
          
          <h1 className="text-6xl md:text-7xl font-extrabold text-slate-900 tracking-tight mb-8 leading-tight">
            Learn Smarter with <br/>
            <span className="text-gradient">Artificial Intelligence</span>
          </h1>
          
          <p className="text-xl text-slate-500 mb-12 max-w-2xl mx-auto leading-relaxed">
            Empower your learning journey with intelligent classroom tools. From automated notes to smart attendance and personalized quizzes, we handle the heavy lifting.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <button 
              onClick={() => navigate('/student-dashboard')}
              className="group px-8 py-4 rounded-full bg-gradient-primary shadow-xl shadow-indigo-500/25 flex items-center gap-2 hover:scale-105 transition-all text-lg font-medium"
            >
              Open Dashboard
              <ChevronRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
            </button>
            <button className="px-8 py-4 rounded-full glass flex items-center gap-2 hover:bg-white/80 transition-all text-lg font-medium text-slate-700">
              <Play className="w-5 h-5 text-indigo-500" />
              Watch Demo
            </button>
          </div>
        </motion.div>

        {/* Feature Cards */}
        <motion.div 
          initial={{ opacity: 0, y: 40 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.2 }}
          className="grid md:grid-cols-3 gap-6 mt-32 max-w-5xl mx-auto"
        >
          {features.map((feature, idx) => (
            <div key={idx} className="glass-card p-8 rounded-3xl text-left border-white/60 relative overflow-hidden group">
              <div className="absolute top-0 right-0 w-32 h-32 bg-gradient-to-br from-indigo-100 to-purple-50 opacity-0 group-hover:opacity-100 transition-opacity rounded-full blur-3xl -mr-10 -mt-10"></div>
              <div className="w-14 h-14 rounded-2xl bg-white shadow-sm border border-slate-100 flex items-center justify-center mb-6 relative z-10 group-hover:scale-110 transition-transform">
                {feature.icon}
              </div>
              <h3 className="text-xl font-bold text-slate-800 mb-3 relative z-10">{feature.title}</h3>
              <p className="text-slate-500 leading-relaxed relative z-10">{feature.desc}</p>
            </div>
          ))}
        </motion.div>
      </main>
    </div>
  );
};

export default LandingPage;
