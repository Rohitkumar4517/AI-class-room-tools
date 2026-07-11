import React, { useState, useEffect } from 'react';
import { Award, BrainCircuit, CheckCircle2, XCircle, ChevronRight, PlayCircle, Sparkles, Loader2, BookOpen, AlertCircle, HelpCircle } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuth } from '../../context/AuthContext';
import toast from 'react-hot-toast';

const API_BASE = import.meta.env.VITE_API_URL ?? (import.meta.env.DEV ? '' : 'http://localhost:8000');

const Quiz = () => {
  const { token } = useAuth();
  const [activeTab, setActiveTab] = useState('generate'); // 'generate' | 'take' | 'result'
  
  // Generation state
  const [subject, setSubject] = useState('');
  const [chapter, setChapter] = useState('');
  const [contextText, setContextText] = useState('');
  const [difficulty, setDifficulty] = useState('Medium'); // 'Easy' | 'Medium' | 'Hard'
  const [numQuestions, setNumQuestions] = useState(10);
  const [isGenerating, setIsGenerating] = useState(false);
  const [quizSource, setQuizSource] = useState('ai'); // 'ai' | 'quiz_bank'

  // Active quiz state
  const [currentQuizId, setCurrentQuizId] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [currentQuestionIdx, setCurrentQuestionIdx] = useState(0);
  const [selectedAnswers, setSelectedAnswers] = useState({}); // { questionIdx: answerText }
  
  // Timer state
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [timerInterval, setTimerInterval] = useState(null);

  // Result state
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [quizResult, setQuizResult] = useState(null); // { score, total, score_percent, grade, graded_answers }

  // Clean up timer on unmount
  useEffect(() => {
    return () => {
      if (timerInterval) clearInterval(timerInterval);
    };
  }, [timerInterval]);

  const startTimer = (numQ) => {
    // 2 minutes per question
    const totalSeconds = numQ * 120;
    setSecondsLeft(totalSeconds);

    if (timerInterval) clearInterval(timerInterval);

    const interval = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          toast.error("Time's up! Submitting your answers.");
          handleSubmitQuiz();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    setTimerInterval(interval);
  };

  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const QUICK_TOPICS = [
    { label: '🐍 Python', subject: 'Python', chapter: 'Core Concepts' },
    { label: '☕ Java', subject: 'Java', chapter: 'Core Java & OOP' },
    { label: '💻 Coding', subject: 'Coding', chapter: 'Algorithms & Programming' },
    { label: '🌐 Web Dev', subject: 'Web Development', chapter: 'HTML, CSS & JavaScript' },
    { label: '🗂️ DSA', subject: 'Data Structures', chapter: 'Arrays, Trees & Graphs' },
  ];

  const handleGenerate = async (e) => {
    e.preventDefault();
    setIsGenerating(true);
    setQuizResult(null);
    setQuizSource('ai');

    try {
      const headers = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const res = await fetch(`${API_BASE}/api/quiz/generate`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          subject: subject.trim() || 'General Knowledge',
          chapter: chapter.trim() || 'AI Practice Quiz',
          difficulty: difficulty,
          num_questions: numQuestions,
          question_types: ['MCQ', 'True/False'],
          context_text: contextText.trim(),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.detail || 'Failed to generate quiz');
      }

      setQuizSource(data.source || 'ai');
      setCurrentQuizId(data.quiz_id);
      setQuestions(data.questions);
      setSelectedAnswers({});
      setCurrentQuestionIdx(0);
      setActiveTab('take');
      startTimer(data.questions.length);

      if (data.source === 'quiz_bank') {
        toast('📚 Loaded from our question bank (AI quota refreshes daily)', { icon: '⚡' });
      } else {
        toast.success('✨ AI Quiz generated successfully!');
      }
    } catch (err) {
      console.error('[Quiz Generation Error]', err);
      toast.error(err.message || 'Error generating quiz. Please try again.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleAnswerSelect = (optionText) => {
    setSelectedAnswers(prev => ({
      ...prev,
      [currentQuestionIdx]: optionText
    }));
  };

  const handleSubmitQuiz = async () => {
    if (timerInterval) {
      clearInterval(timerInterval);
      setTimerInterval(null);
    }

    setIsSubmitting(true);
    
    // Format answers: key might be letter or direct value
    const formattedAnswers = Object.entries(selectedAnswers).map(([idx, ans]) => {
      // Extract answer value (like "A. Options text" -> letter "A" or the text)
      // The backend accepts first letter for MCQs
      let studentAns = ans;
      if (ans.includes('.')) {
        studentAns = ans.split('.')[0].trim();
      }
      return {
        question_index: parseInt(idx),
        student_answer: studentAns
      };
    });

    // Make sure we have entries for all questions (even unanswered)
    const finalAnswers = questions.map((_, i) => {
      const found = formattedAnswers.find(a => a.question_index === i);
      return found || { question_index: i, student_answer: "" };
    });

    try {
      const headers = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const res = await fetch(`${API_BASE}/api/quiz/submit`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          quiz_id: currentQuizId,
          answers: finalAnswers
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.detail || 'Failed to submit quiz');
      }

      setQuizResult(data);
      setActiveTab('result');
      toast.success('Quiz graded!');
    } catch (err) {
      console.error('[Quiz Submission Error]', err);
      toast.error(err.message || 'Error submitting quiz.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const currentQuestion = questions[currentQuestionIdx];

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-12">
      <div>
        <h1 className="text-3xl font-extrabold text-slate-800 tracking-tight">Smart Quizzes</h1>
        <p className="text-slate-500 mt-1">Generate dynamic AI quizzes from study materials or general knowledge</p>
      </div>

      {/* Tabs */}
      <div className="bg-slate-200/50 p-1 rounded-xl inline-flex mb-4">
        <button
          onClick={() => setActiveTab('generate')}
          className={`px-6 py-2 rounded-lg text-sm font-semibold transition-all ${
            activeTab === 'generate' ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-500 hover:text-slate-700'
          }`}
        >
          Generate New
        </button>
        {questions.length > 0 && (
          <button
            onClick={() => setActiveTab(quizResult ? 'result' : 'take')}
            className={`px-6 py-2 rounded-lg text-sm font-semibold transition-all ${
              activeTab === 'take' || activeTab === 'result' ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            {quizResult ? 'View Result' : 'Resume Quiz'}
          </button>
        )}
      </div>

      <AnimatePresence mode="wait">
        {/* Tab 1: Configure & Generate */}
        {activeTab === 'generate' && (
          <motion.div 
            key="generate-tab"
            initial={{ opacity: 0, y: 10 }} 
            animate={{ opacity: 1, y: 0 }} 
            exit={{ opacity: 0 }}
            className="bg-white rounded-3xl border border-slate-200/50 shadow-sm p-8 max-w-2xl"
          >
            <div className="w-12 h-12 bg-indigo-50 border border-indigo-100 rounded-2xl flex items-center justify-center mb-6">
              <BrainCircuit className="w-6 h-6 text-indigo-600" />
            </div>
            <h3 className="text-xl font-bold text-slate-800 mb-2">Configure Your Quiz</h3>
            <p className="text-slate-500 text-sm mb-4">Enter topics to generate questions from Gemini AI, or optionally paste context notes.</p>

            {/* Quick Topic Presets */}
            <div className="mb-6">
              <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Quick Select Topic</label>
              <div className="flex flex-wrap gap-2">
                {QUICK_TOPICS.map((topic) => (
                  <button
                    key={topic.label}
                    type="button"
                    onClick={() => { setSubject(topic.subject); setChapter(topic.chapter); }}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all ${
                      subject === topic.subject
                        ? 'bg-indigo-600 text-white border-indigo-600 shadow-md shadow-indigo-200'
                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:border-indigo-400 hover:text-indigo-600'
                    }`}
                  >
                    {topic.label}
                  </button>
                ))}
              </div>
            </div>

            <form onSubmit={handleGenerate} className="space-y-5">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Subject</label>
                  <input
                    type="text"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder="e.g. Science, Biology"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-sm focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition-all"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Topic/Chapter</label>
                  <input
                    type="text"
                    value={chapter}
                    onChange={(e) => setChapter(e.target.value)}
                    placeholder="e.g. Cellular structures"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-sm focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition-all"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Reference Text / Context (Optional)</label>
                <textarea 
                  value={contextText}
                  onChange={(e) => setContextText(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl p-4 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition-all text-sm h-32 resize-none" 
                  placeholder="Paste textbook notes here to generate a specific quiz about those notes. Leave empty to use general AI knowledge."
                ></textarea>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Difficulty</label>
                  <select 
                    value={difficulty}
                    onChange={(e) => setDifficulty(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-sm focus:ring-2 focus:border-indigo-500 outline-none"
                  >
                    <option value="Easy">Beginner (Easy)</option>
                    <option value="Medium">Intermediate (Medium)</option>
                    <option value="Hard">University Level (Hard)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Question Count</label>
                  <select 
                    value={numQuestions}
                    onChange={(e) => setNumQuestions(parseInt(e.target.value))}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-sm focus:ring-2 focus:border-indigo-500 outline-none"
                  >
                    <option value={5}>5 Questions</option>
                    <option value={10}>10 Questions</option>
                    <option value={15}>15 Questions</option>
                  </select>
                </div>
              </div>

              <button 
                type="submit"
                disabled={isGenerating}
                className="w-full pt-4 mt-2"
              >
                <div className="w-full py-4 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-2xl transition-all shadow-lg shadow-slate-900/10 active:scale-[0.98] flex items-center justify-center gap-2">
                  {isGenerating ? <Loader2 className="w-5 h-5 animate-spin" /> : <Sparkles className="w-5 h-5" />}
                  {isGenerating ? "AI is generating quiz..." : "Generate AI Quiz"}
                </div>
              </button>
            </form>
          </motion.div>
        )}

        {/* Tab 2: Take Quiz */}
        {activeTab === 'take' && questions.length > 0 && currentQuestion && (
          <motion.div 
            key="take-tab"
            initial={{ opacity: 0, scale: 0.98 }} 
            animate={{ opacity: 1, scale: 1 }} 
            exit={{ opacity: 0 }}
            className="bg-white rounded-3xl border border-slate-200/50 shadow-sm p-8 max-w-3xl"
          >
            <div className="flex justify-between items-center mb-8 border-b border-slate-100 pb-6">
              <div>
                <h3 className="text-xl font-bold text-slate-800">{subject || 'General'} Quiz</h3>
                <p className="text-sm text-slate-500">Question {currentQuestionIdx + 1} of {questions.length}</p>
              </div>
              <div className="px-4 py-2 bg-indigo-50 text-indigo-600 rounded-xl font-mono font-bold text-sm flex items-center gap-2 border border-indigo-100">
                <PlayCircle className="w-4 h-4 animate-pulse" /> {formatTime(secondsLeft)}
              </div>
            </div>

            <div className="mb-8 min-h-[220px]">
              <h4 className="text-lg font-bold text-slate-800 mb-6 leading-relaxed flex items-start gap-2">
                <HelpCircle className="w-6 h-6 text-indigo-500 shrink-0 mt-0.5" />
                <span>{currentQuestion.question}</span>
              </h4>

              {/* Render MCQ Options */}
              {currentQuestion.options && currentQuestion.options.length > 0 ? (
                <div className="space-y-3 pl-8">
                  {currentQuestion.options.map((opt, i) => {
                    const isSelected = selectedAnswers[currentQuestionIdx] === opt;
                    return (
                      <label 
                        key={opt}
                        onClick={() => handleAnswerSelect(opt)}
                        className={`flex items-center gap-4 p-4 rounded-2xl border cursor-pointer transition-all ${
                          isSelected 
                            ? 'bg-indigo-50/50 border-indigo-500 shadow-sm text-indigo-900' 
                            : 'bg-slate-50/50 border-slate-200/70 hover:bg-slate-50 hover:border-slate-300 text-slate-700'
                        }`}
                      >
                        <input 
                          type="radio" 
                          name={`q-${currentQuestionIdx}`}
                          checked={isSelected}
                          onChange={() => {}}
                          className="w-5 h-5 text-indigo-600 focus:ring-indigo-500 border-slate-300" 
                        />
                        <span className="font-semibold text-sm">{opt}</span>
                      </label>
                    );
                  })}
                </div>
              ) : (
                // Fallback to True/False if options empty and type is True/False
                <div className="space-y-3 pl-8">
                  {["True", "False"].map((opt) => {
                    const isSelected = selectedAnswers[currentQuestionIdx] === opt;
                    return (
                      <label 
                        key={opt}
                        onClick={() => handleAnswerSelect(opt)}
                        className={`flex items-center gap-4 p-4 rounded-2xl border cursor-pointer transition-all ${
                          isSelected 
                            ? 'bg-indigo-50/50 border-indigo-500 shadow-sm text-indigo-900' 
                            : 'bg-slate-50/50 border-slate-200/70 hover:bg-slate-50 text-slate-700'
                        }`}
                      >
                        <input 
                          type="radio" 
                          name={`q-${currentQuestionIdx}`}
                          checked={isSelected}
                          onChange={() => {}}
                          className="w-5 h-5 text-indigo-600 focus:ring-indigo-500 border-slate-300" 
                        />
                        <span className="font-semibold text-sm">{opt}</span>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="flex justify-between items-center pt-6 border-t border-slate-100">
              <button 
                onClick={() => setCurrentQuestionIdx(i => Math.max(0, i - 1))}
                disabled={currentQuestionIdx === 0}
                className="px-6 py-2.5 text-sm font-bold text-slate-400 hover:text-slate-700 transition-colors disabled:opacity-40"
              >
                Previous
              </button>
              
              {currentQuestionIdx < questions.length - 1 ? (
                <button 
                  onClick={() => setCurrentQuestionIdx(i => i + 1)}
                  className="px-8 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold rounded-2xl transition-colors shadow-md shadow-indigo-600/10 flex items-center gap-2 active:scale-95"
                >
                  Next Question <ChevronRight className="w-4 h-4" />
                </button>
              ) : (
                <button 
                  onClick={handleSubmitQuiz}
                  disabled={isSubmitting}
                  className="px-8 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold rounded-2xl transition-colors shadow-md shadow-emerald-600/10 flex items-center gap-2 active:scale-95"
                >
                  {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                  Submit Quiz
                </button>
              )}
            </div>
          </motion.div>
        )}

        {/* Tab 3: Quiz Results */}
        {activeTab === 'result' && quizResult && (
          <motion.div 
            key="result-tab"
            initial={{ opacity: 0, scale: 0.98 }} 
            animate={{ opacity: 1, scale: 1 }} 
            exit={{ opacity: 0 }}
            className="space-y-6 max-w-4xl"
          >
            {/* Score Overview Card */}
            <div className="bg-white rounded-3xl border border-slate-200/50 shadow-sm p-8 flex flex-col md:flex-row items-center justify-between gap-8">
              <div className="space-y-3">
                <div className="inline-flex items-center gap-2 px-3 py-1 bg-indigo-50 border border-indigo-100 text-indigo-600 font-bold text-xs rounded-full">
                  <Award className="w-4 h-4" /> Quiz Performance
                </div>
                <h3 className="text-2xl font-black text-slate-800">Your Grade Card</h3>
                <p className="text-slate-500 text-sm max-w-md">Detailed breakdown of answers is listed below. Explanations generated by Gemini AI are available for each question.</p>
                <div className="flex gap-4 pt-2">
                  <button 
                    onClick={() => setActiveTab('generate')}
                    className="px-5 py-2.5 bg-slate-900 text-white text-xs font-bold rounded-xl shadow hover:bg-slate-800 transition-colors"
                  >
                    Take New Quiz
                  </button>
                </div>
              </div>

              {/* Radial Progress Ring */}
              <div className="flex items-center gap-6">
                <div className="relative w-32 h-32 flex items-center justify-center">
                  {/* Outer circle track */}
                  <svg className="w-full h-full transform -rotate-90">
                    <circle cx="64" cy="64" r="54" className="stroke-slate-100" strokeWidth="12" fill="transparent" />
                    <circle 
                      cx="64" 
                      cy="64" 
                      r="54" 
                      className={`stroke-indigo-600 transition-all duration-1000`} 
                      strokeWidth="12" 
                      fill="transparent" 
                      strokeDasharray="339.3"
                      strokeDashoffset={339.3 - (339.3 * quizResult.score_percent) / 100}
                      strokeLinecap="round"
                    />
                  </svg>
                  <div className="absolute flex flex-col items-center justify-center">
                    <span className="text-3xl font-black text-slate-800">{quizResult.score_percent}%</span>
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{quizResult.score}/{quizResult.total} Correct</span>
                  </div>
                </div>

                <div className="flex flex-col">
                  <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Letter Grade</span>
                  <span className="text-5xl font-black text-indigo-600 leading-none mt-1">{quizResult.grade}</span>
                </div>
              </div>
            </div>

            {/* Answer Key & Explanations */}
            <div className="space-y-4">
              <h4 className="text-sm font-bold text-slate-500 uppercase tracking-wider flex items-center gap-2">
                <BookOpen className="w-4 h-4" /> Explanations & Answers
              </h4>

              {quizResult.graded_answers.map((answer, i) => (
                <div key={i} className="bg-white rounded-2xl border border-slate-200/50 shadow-sm p-6 space-y-4">
                  <div className="flex items-start gap-4">
                    <div className={`p-2 rounded-xl shrink-0 mt-0.5 ${answer.is_correct ? 'bg-emerald-50 text-emerald-600 border border-emerald-100' : 'bg-red-50 text-red-600 border border-red-100'}`}>
                      {answer.is_correct ? <CheckCircle2 className="w-5 h-5" /> : <XCircle className="w-5 h-5" />}
                    </div>
                    
                    <div className="space-y-3 w-full">
                      <h5 className="font-bold text-slate-800 text-[15px]">{answer.question}</h5>
                      
                      <div className="grid sm:grid-cols-2 gap-3 text-xs font-semibold">
                        <div className="p-3 bg-slate-50 border border-slate-100 rounded-xl">
                          <span className="text-slate-400 block mb-0.5 uppercase tracking-wider text-[9px]">Your Answer</span>
                          <span className={answer.is_correct ? 'text-emerald-700' : 'text-red-700'}>
                            {answer.student_answer || "(No Answer Provided)"}
                          </span>
                        </div>
                        <div className="p-3 bg-slate-50 border border-slate-100 rounded-xl">
                          <span className="text-slate-400 block mb-0.5 uppercase tracking-wider text-[9px]">Correct Answer</span>
                          <span className="text-emerald-700">{answer.correct_answer}</span>
                        </div>
                      </div>

                      {answer.explanation && (
                        <div className="p-4 bg-indigo-50/20 border border-indigo-100/30 rounded-xl text-xs text-slate-600 leading-relaxed">
                          <span className="font-bold text-indigo-900 block mb-1 text-[10px] uppercase tracking-wider flex items-center gap-1.5">
                            <AlertCircle className="w-3.5 h-3.5" /> Explanation
                          </span>
                          {answer.explanation}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default Quiz;
