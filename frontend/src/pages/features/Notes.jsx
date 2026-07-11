import React, { useState, useRef } from 'react';
import {
  UploadCloud, FileText, Sparkles, Download, CheckCircle2, Loader2,
  BookOpen, Layers, Video, X, Link, Film,
  FileSpreadsheet, Presentation
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuth } from '../../context/AuthContext';
import toast from 'react-hot-toast';

// Custom YouTube Icon (since it's not exported by lucide-react brand set)
const Youtube = (props) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width="24"
    height="24"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    {...props}
  >
    <path d="M2.5 17a24.12 24.12 0 0 1 0-10 2 2 0 0 1 1.4-1.4 49.56 49.56 0 0 1 16.2 0A2 2 0 0 1 21.5 7a24.12 24.12 0 0 1 0 10 2 2 0 0 1-1.4 1.4 49.55 49.55 0 0 1-16.2 0A2 2 0 0 1 2.5 17" />
    <polygon points="10 15 15 12 10 9" />
  </svg>
);

const API_BASE = import.meta.env.VITE_API_URL ?? (import.meta.env.DEV ? '' : 'http://localhost:8000');

// ── Upload type configs ──────────────────────────────────────────
const UPLOAD_MODES = [
  {
    id: 'document',
    label: 'Document',
    icon: FileText,
    color: 'indigo',
    accept: '.pdf,.doc,.docx,.ppt,.pptx,.txt,.md',
    maxMB: 20,
    description: 'PDF, DOCX, PPTX, TXT',
    gradient: 'from-indigo-500 to-violet-600',
    bg: 'bg-indigo-50',
    border: 'border-indigo-200',
    iconColor: 'text-indigo-600',
    pill: 'bg-indigo-100 text-indigo-700',
  },
  {
    id: 'video',
    label: 'Video',
    icon: Film,
    color: 'rose',
    accept: '.mp4,.mov,.avi,.mpeg',
    maxMB: 200,
    description: 'MP4, MOV, AVI',
    gradient: 'from-rose-500 to-pink-600',
    bg: 'bg-rose-50',
    border: 'border-rose-200',
    iconColor: 'text-rose-600',
    pill: 'bg-rose-100 text-rose-700',
  },
  {
    id: 'youtube',
    label: 'YouTube',
    icon: Youtube,
    color: 'red',
    accept: null,
    maxMB: null,
    description: 'Paste a YouTube link',
    gradient: 'from-red-500 to-orange-500',
    bg: 'bg-red-50',
    border: 'border-red-200',
    iconColor: 'text-red-600',
    pill: 'bg-red-100 text-red-700',
  },
];

// ── Simple markdown renderer ──────────────────────────────────────
const renderMarkdown = (text) => {
  if (!text) return null;
  const lines = text.split('\n');
  const elements = [];
  let key = 0;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line.startsWith('## ')) {
      elements.push(
        <h2 key={key++} className="text-base font-bold text-slate-800 mt-5 mb-1.5 flex items-center gap-2">
          <span className="w-1 h-4 rounded-full bg-indigo-500 inline-block shrink-0" />
          {line.slice(3)}
        </h2>
      );
    } else if (line.startsWith('### ')) {
      elements.push(
        <h3 key={key++} className="text-sm font-semibold text-slate-700 mt-3 mb-1">{line.slice(4)}</h3>
      );
    } else if (line.startsWith('> [!TIP]')) {
      elements.push(
        <div key={key++} className="my-3 p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-800 font-medium" />
      );
    } else if (line.startsWith('> **')) {
      const stripped = line.replace(/^>\s*\*\*(.*?)\*\*:?\s*/, '⚡ $1: ');
      elements.push(
        <div key={key++} className="px-3 py-2 bg-amber-50 border-l-2 border-amber-400 rounded-r-xl text-xs text-amber-800 font-semibold -mt-2 mb-2">{stripped}</div>
      );
    } else if (line.startsWith('> ')) {
      elements.push(
        <div key={key++} className="px-3 py-1.5 bg-amber-50 text-xs text-amber-700 italic -mt-1">{line.slice(2)}</div>
      );
    } else if (line.startsWith('- **')) {
      const match = line.match(/^-\s\*\*(.*?)\*\*:?\s*(.*)/);
      if (match) {
        elements.push(
          <div key={key++} className="flex gap-2 py-0.5 text-sm">
            <span className="text-indigo-400 mt-0.5 shrink-0">•</span>
            <span><span className="font-semibold text-slate-800">{match[1]}:</span> <span className="text-slate-600">{match[2]}</span></span>
          </div>
        );
      }
    } else if (line.startsWith('- ')) {
      elements.push(
        <div key={key++} className="flex gap-2 py-0.5 text-sm">
          <span className="text-slate-400 mt-0.5 shrink-0">•</span>
          <span className="text-slate-600">{line.slice(2)}</span>
        </div>
      );
    } else if (/^\d+\.\s/.test(line)) {
      const num = line.match(/^(\d+)\.\s(.*)/);
      if (num) {
        elements.push(
          <div key={key++} className="flex gap-2.5 py-0.5 text-sm">
            <span className="w-5 h-5 rounded-full bg-indigo-100 text-indigo-600 text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">{num[1]}</span>
            <span className="text-slate-600">{num[2]}</span>
          </div>
        );
      }
    } else if (line.startsWith('```')) {
      const codeLines = [];
      i++;
      while (i < lines.length && !lines[i].startsWith('```')) {
        codeLines.push(lines[i]);
        i++;
      }
      elements.push(
        <pre key={key++} className="my-2 p-3 bg-slate-900 text-emerald-400 text-xs rounded-xl overflow-x-auto font-mono">
          {codeLines.join('\n')}
        </pre>
      );
    } else if (line.startsWith('`') && line.endsWith('`')) {
      elements.push(
        <div key={key++} className="my-1 px-2 py-1 bg-slate-100 text-slate-700 text-xs rounded-lg font-mono inline-block">{line.slice(1, -1)}</div>
      );
    } else if (line.trim() === '---') {
      elements.push(<hr key={key++} className="my-3 border-slate-200" />);
    } else if (line.trim()) {
      elements.push(
        <p key={key++} className="text-sm text-slate-600 leading-relaxed py-0.5">{line}</p>
      );
    }
  }
  return elements;
};


const Notes = () => {
  const { token } = useAuth();
  const fileInputRef = useRef(null);

  const [uploadMode, setUploadMode] = useState('document'); // 'document' | 'video' | 'youtube'
  const [file, setFile] = useState(null);
  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [language, setLanguage] = useState('English');
  const [detail, setDetail] = useState('exam-focused');

  const [isUploading, setIsUploading] = useState(false);
  const [isSummarizing, setIsSummarizing] = useState(false);
  const [isGeneratingFlashcards, setIsGeneratingFlashcards] = useState(false);

  const [noteId, setNoteId] = useState(null);
  const [summary, setSummary] = useState('');
  const [flashcards, setFlashcards] = useState([]);
  const [activeResultTab, setActiveResultTab] = useState('summary');
  const [currentCardIndex, setCurrentCardIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  const mode = UPLOAD_MODES.find(m => m.id === uploadMode);

  const resetResults = () => {
    setNoteId(null);
    setSummary('');
    setFlashcards([]);
    setActiveResultTab('summary');
    setCurrentCardIndex(0);
    setIsFlipped(false);
  };

  const handleModeChange = (newMode) => {
    setUploadMode(newMode);
    setFile(null);
    setYoutubeUrl('');
    resetResults();
  };

  const handleFileChange = (selectedFile) => {
    if (!selectedFile) return;
    setFile(selectedFile);
    resetResults();
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    const dropped = e.dataTransfer.files[0];
    if (dropped) handleFileChange(dropped);
  };

  const handleGenerateNotes = async () => {
    const isYouTube = uploadMode === 'youtube';
    if (!isYouTube && !file) return;
    if (isYouTube && !youtubeUrl.trim()) return;

    setIsUploading(true);
    setSummary('');
    setFlashcards([]);

    try {
      const headers = {};
      if (token) headers['Authorization'] = `Bearer ${token}`;
      let newNoteId;

      if (isYouTube) {
        // YouTube transcript extraction
        headers['Content-Type'] = 'application/json';
        const res = await fetch(`${API_BASE}/api/notes/upload-youtube`, {
          method: 'POST',
          headers,
          body: JSON.stringify({ url: youtubeUrl.trim(), language }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.detail || 'Failed to extract YouTube transcript');
        newNoteId = data.note_id;
      } else {
        // File upload (document or video)
        const formData = new FormData();
        formData.append('file', file);
        const res = await fetch(`${API_BASE}/api/notes/upload?language=${language}`, {
          method: 'POST',
          headers: token ? { Authorization: `Bearer ${token}` } : {},
          body: formData,
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.detail || 'Upload failed');
        newNoteId = data.note_id;
      }

      setNoteId(newNoteId);
      setIsUploading(false);
      setIsSummarizing(true);

      // Summarize
      const sumRes = await fetch(`${API_BASE}/api/notes/summarize/${newNoteId}?detail=${detail}`, {
        method: 'POST',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      const sumData = await sumRes.json();
      if (!sumRes.ok) throw new Error(sumData.detail || 'Summarization failed');

      setSummary(sumData.summary);
      toast.success('Smart Notes generated successfully!');
    } catch (err) {
      console.error('[Generate Notes Error]', err);
      toast.error(err.message || 'Failed to generate notes. Please try again.');
      setSummary('');
    } finally {
      setIsUploading(false);
      setIsSummarizing(false);
    }
  };

  const handleGenerateFlashcards = async () => {
    if (!noteId) return;
    setIsGeneratingFlashcards(true);
    try {
      const headers = token ? { Authorization: `Bearer ${token}` } : {};
      const res = await fetch(`${API_BASE}/api/notes/flashcards/${noteId}?num_cards=10`, {
        method: 'POST', headers,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || 'Failed to generate flashcards');
      setFlashcards(data.flashcards);
      setCurrentCardIndex(0);
      setIsFlipped(false);
      setActiveResultTab('flashcards');
      toast.success('Flashcards generated successfully!');
    } catch (err) {
      toast.error(err.message || 'Failed to generate flashcards.');
    } finally {
      setIsGeneratingFlashcards(false);
    }
  };

  const handleDownload = () => {
    if (!summary) return;
    const el = document.createElement('a');
    el.href = URL.createObjectURL(new Blob([summary], { type: 'text/plain' }));
    el.download = `${(file?.name || 'notes').split('.')[0]}_summary.md`;
    el.click();
  };

  const canGenerate = uploadMode === 'youtube' ? !!youtubeUrl.trim() : !!file;
  const isLoading = isUploading || isSummarizing;

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-12">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-extrabold text-slate-800 tracking-tight">AI Notes Summarizer</h1>
        <p className="text-slate-500 mt-1">Upload documents, videos, or paste a YouTube link to generate AI-powered study notes</p>
      </div>

      <div className="grid lg:grid-cols-2 gap-8">
        {/* ── Left Panel ─────────────────────────────────────── */}
        <div className="space-y-5">

          {/* Upload mode tabs */}
          <div className="bg-white rounded-2xl p-1.5 border border-slate-200/60 shadow-sm flex gap-1">
            {UPLOAD_MODES.map((m) => {
              const Icon = m.icon;
              const active = uploadMode === m.id;
              return (
                <button
                  key={m.id}
                  onClick={() => handleModeChange(m.id)}
                  className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-sm font-semibold transition-all ${
                    active
                      ? `bg-gradient-to-r ${m.gradient} text-white shadow-md`
                      : 'text-slate-500 hover:text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {m.label}
                </button>
              );
            })}
          </div>

          {/* Upload area */}
          <div className="bg-white rounded-3xl p-7 border border-slate-200/50 shadow-sm space-y-5">
            <h3 className="font-bold text-slate-800 flex items-center gap-2">
              {React.createElement(mode.icon, { className: `w-5 h-5 ${mode.iconColor}` })}
              {uploadMode === 'document' && 'Upload Document'}
              {uploadMode === 'video' && 'Upload Video'}
              {uploadMode === 'youtube' && 'YouTube Link'}
            </h3>

            <AnimatePresence mode="wait">
              {/* Document / Video drop zone */}
              {(uploadMode === 'document' || uploadMode === 'video') && (
                <motion.div key="file-upload" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                  <div
                    onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
                    onDragLeave={() => setIsDragging(false)}
                    onDrop={handleDrop}
                    onClick={() => fileInputRef.current?.click()}
                    className={`relative flex flex-col items-center justify-center w-full h-52 border-2 ${
                      isDragging ? `${mode.border} bg-${mode.color}-50/50 scale-[1.01]` : `${mode.border} border-dashed`
                    } rounded-2xl cursor-pointer transition-all group hover:bg-slate-50/50 overflow-hidden`}
                  >
                    <div className={`absolute inset-0 bg-gradient-to-br ${mode.gradient} opacity-0 group-hover:opacity-[0.03] transition-opacity`} />
                    <div className="flex flex-col items-center">
                      <div className={`w-14 h-14 ${mode.bg} rounded-2xl flex items-center justify-center mb-3 group-hover:scale-110 transition-transform shadow-sm border border-white`}>
                        {React.createElement(mode.icon, { className: `w-7 h-7 ${mode.iconColor}` })}
                      </div>
                      <p className="text-sm font-semibold text-slate-600 mb-1">
                        <span className={mode.iconColor}>Click to upload</span> or drag & drop
                      </p>
                      <span className={`text-xs font-medium px-3 py-1 rounded-full ${mode.pill}`}>
                        {mode.description} · Max {mode.maxMB} MB
                      </span>
                    </div>
                    <input
                      ref={fileInputRef}
                      type="file"
                      className="hidden"
                      accept={mode.accept}
                      onChange={(e) => handleFileChange(e.target.files[0])}
                    />
                  </div>

                  {file && (
                    <motion.div
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="mt-3 p-3.5 bg-slate-50 border border-slate-100 rounded-2xl flex items-center justify-between"
                    >
                      <div className="flex items-center gap-3 overflow-hidden">
                        <div className={`p-2 ${mode.bg} ${mode.iconColor} rounded-xl shrink-0`}>
                          {React.createElement(mode.icon, { className: 'w-5 h-5' })}
                        </div>
                        <div className="overflow-hidden">
                          <p className="text-sm font-semibold text-slate-800 truncate">{file.name}</p>
                          <p className="text-xs text-slate-400">{(file.size / 1024 / 1024).toFixed(2)} MB</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                        <button onClick={(e) => { e.stopPropagation(); setFile(null); resetResults(); }} className="p-1 hover:bg-slate-200 rounded-lg transition-colors">
                          <X className="w-4 h-4 text-slate-400" />
                        </button>
                      </div>
                    </motion.div>
                  )}
                </motion.div>
              )}

              {/* YouTube input */}
              {uploadMode === 'youtube' && (
                <motion.div key="youtube-input" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="space-y-3">
                  <div className="relative">
                    <div className="absolute left-4 top-1/2 -translate-y-1/2">
                      <Youtube className="w-5 h-5 text-red-500" />
                    </div>
                    <input
                      type="url"
                      value={youtubeUrl}
                      onChange={(e) => setYoutubeUrl(e.target.value)}
                      placeholder="https://www.youtube.com/watch?v=..."
                      className="w-full pl-12 pr-10 py-3.5 bg-red-50/50 border border-red-200 rounded-2xl text-sm text-slate-700 font-medium placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-red-300 focus:border-red-400 transition-all"
                    />
                    {youtubeUrl && (
                      <button onClick={() => setYoutubeUrl('')} className="absolute right-3 top-1/2 -translate-y-1/2 p-1 hover:bg-red-100 rounded-lg transition-colors">
                        <X className="w-4 h-4 text-slate-400" />
                      </button>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {['youtube.com/watch', 'youtu.be/', 'youtube.com/shorts/'].map(ex => (
                      <span key={ex} className="text-[10px] px-2 py-0.5 bg-slate-100 text-slate-500 rounded-full font-mono">{ex}</span>
                    ))}
                  </div>
                  <div className="p-3 bg-amber-50 border border-amber-100 rounded-xl text-xs text-amber-700">
                    <span className="font-bold">Note:</span> The video must have English captions or auto-generated subtitles enabled.
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Options */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Language</label>
                <select
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-sm font-medium text-slate-700 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none"
                >
                  <option value="English">English</option>
                  <option value="Hindi">Hindi</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Detail Level</label>
                <select
                  value={detail}
                  onChange={(e) => setDetail(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-sm font-medium text-slate-700 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none"
                >
                  <option value="exam-focused">Exam-focused</option>
                  <option value="detailed">Detailed Summary</option>
                  <option value="concise">Concise Outline</option>
                </select>
              </div>
            </div>

            <button
              onClick={handleGenerateNotes}
              disabled={!canGenerate || isLoading}
              className={`w-full py-3.5 text-white rounded-2xl font-bold disabled:opacity-50 transition-all flex items-center justify-center gap-2 shadow-lg active:scale-[0.98] bg-gradient-to-r ${mode.gradient}`}
            >
              {isLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Sparkles className="w-5 h-5" />}
              {isUploading
                ? (uploadMode === 'youtube' ? 'Fetching transcript…' : 'Uploading file…')
                : isSummarizing ? 'AI is summarizing…'
                : 'Generate Smart Notes'}
            </button>
          </div>

          {/* Flashcards CTA */}
          {noteId && summary && (
            <motion.div
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              className={`bg-gradient-to-br ${mode.gradient} rounded-3xl p-6 text-white shadow-md relative overflow-hidden`}
            >
              <div className="absolute right-0 bottom-0 w-32 h-32 bg-white/10 rounded-full blur-2xl -mr-8 -mb-8" />
              <h4 className="font-bold text-lg mb-1.5 flex items-center gap-2">
                <Layers className="w-5 h-5" /> Flashcards ready
              </h4>
              <p className="text-white/80 text-sm mb-4">Generate 10 interactive study flashcards from your notes.</p>
              <button
                onClick={handleGenerateFlashcards}
                disabled={isGeneratingFlashcards}
                className="px-5 py-2.5 bg-white/90 hover:bg-white text-slate-800 font-bold rounded-xl text-sm flex items-center gap-2 disabled:opacity-70 transition-all"
              >
                {isGeneratingFlashcards ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                Generate Flashcards
              </button>
            </motion.div>
          )}
        </div>

        {/* ── Right Panel – Results ────────────────────────────── */}
        <div className="bg-white rounded-3xl p-7 border border-slate-200/50 shadow-sm flex flex-col relative overflow-hidden min-h-[500px]">
          <div className="absolute top-0 right-0 w-48 h-48 bg-gradient-to-br from-indigo-100 to-purple-50 rounded-full blur-3xl opacity-40 -mr-20 -mt-20" />

          {/* Tab bar */}
          <div className="flex justify-between items-center mb-5 relative z-10 border-b border-slate-100 pb-4">
            <div className="flex gap-4">
              <button
                onClick={() => setActiveResultTab('summary')}
                className={`font-bold pb-1 text-sm transition-all border-b-2 flex items-center gap-1.5 ${activeResultTab === 'summary' ? 'text-slate-800 border-indigo-600' : 'text-slate-400 border-transparent hover:text-slate-600'}`}
              >
                <BookOpen className="w-4 h-4" /> Summary
              </button>
              {flashcards.length > 0 && (
                <button
                  onClick={() => setActiveResultTab('flashcards')}
                  className={`font-bold pb-1 text-sm transition-all border-b-2 flex items-center gap-1.5 ${activeResultTab === 'flashcards' ? 'text-slate-800 border-indigo-600' : 'text-slate-400 border-transparent hover:text-slate-600'}`}
                >
                  <Layers className="w-4 h-4" /> Flashcards ({flashcards.length})
                </button>
              )}
            </div>
            {summary && activeResultTab === 'summary' && (
              <button
                onClick={handleDownload}
                className="text-slate-500 hover:text-indigo-600 transition-colors p-2 bg-slate-50 rounded-full border border-slate-100"
                title="Download as Markdown"
              >
                <Download className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="flex-1 bg-slate-50/50 border border-slate-100/50 rounded-2xl p-5 relative z-10 overflow-y-auto max-h-[520px]">
            <AnimatePresence mode="wait">

              {/* Empty */}
              {!summary && !isLoading && (
                <motion.div key="empty" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                  className="h-full flex flex-col items-center justify-center text-center py-16 text-slate-400"
                >
                  <div className="w-16 h-16 rounded-2xl bg-slate-100 flex items-center justify-center mb-4">
                    <FileText className="w-8 h-8 text-slate-300" />
                  </div>
                  <p className="text-sm font-semibold">Your smart notes will appear here</p>
                  <p className="text-xs mt-1 max-w-xs text-slate-400">
                    Upload a PDF, video, or paste a YouTube link to start
                  </p>
                  {/* Format badges */}
                  <div className="flex flex-wrap gap-2 mt-5 justify-center">
                    {['📄 PDF', '📝 DOCX', '📊 PPTX', '🎬 MP4', '▶️ YouTube'].map(f => (
                      <span key={f} className="px-3 py-1 bg-white border border-slate-200 rounded-full text-xs font-medium text-slate-600 shadow-sm">{f}</span>
                    ))}
                  </div>
                </motion.div>
              )}

              {/* Loading skeleton */}
              {isLoading && (
                <motion.div key="loading" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="space-y-4 py-4">
                  <div className="flex items-center gap-3 mb-4">
                    <Loader2 className={`w-5 h-5 animate-spin ${mode.iconColor}`} />
                    <span className="text-sm font-semibold text-slate-600">
                      {isUploading
                        ? (uploadMode === 'youtube' ? 'Extracting YouTube transcript…' : uploadMode === 'video' ? 'Transcribing video with Whisper AI…' : 'Uploading & extracting text…')
                        : 'Generating AI smart notes…'
                      }
                    </span>
                  </div>
                  {[75, 100, 90, 60, 80].map((w, i) => (
                    <div key={i} className={`h-3.5 bg-slate-200 rounded-full animate-pulse`} style={{ width: `${w}%`, animationDelay: `${i * 150}ms` }} />
                  ))}
                  <div className="mt-4 space-y-2">
                    {[100, 85, 70].map((w, i) => (
                      <div key={i} className={`h-3 bg-slate-100 rounded-full animate-pulse`} style={{ width: `${w}%`, animationDelay: `${i * 100}ms` }} />
                    ))}
                  </div>
                </motion.div>
              )}

              {/* Summary */}
              {summary && activeResultTab === 'summary' && !isSummarizing && (
                <motion.div key="summary" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="space-y-1">
                  {renderMarkdown(summary)}
                </motion.div>
              )}

              {/* Flashcards */}
              {activeResultTab === 'flashcards' && flashcards.length > 0 && (
                <motion.div key="flashcards" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                  className="flex flex-col items-center justify-center min-h-[300px] py-4"
                >
                  {/* 3D card */}
                  <div
                    onClick={() => setIsFlipped(!isFlipped)}
                    className="w-full max-w-md h-52 cursor-pointer relative select-none"
                    style={{ perspective: '1000px' }}
                  >
                    <div className="relative w-full h-full transition-transform duration-500"
                      style={{ transformStyle: 'preserve-3d', transform: isFlipped ? 'rotateY(180deg)' : 'rotateY(0deg)' }}
                    >
                      {/* Front */}
                      <div className="absolute inset-0 bg-white border border-slate-200 rounded-2xl shadow-md p-6 flex flex-col justify-between"
                        style={{ backfaceVisibility: 'hidden' }}>
                        <span className="text-[10px] font-bold text-indigo-500 uppercase tracking-widest">Term / Question</span>
                        <div className="flex-1 flex items-center justify-center text-center font-bold text-slate-800 text-base leading-relaxed">
                          {flashcards[currentCardIndex]?.front}
                        </div>
                        <span className="text-[10px] text-center text-slate-400">Click to reveal answer</span>
                      </div>
                      {/* Back */}
                      <div className="absolute inset-0 bg-slate-900 rounded-2xl shadow-md p-6 flex flex-col justify-between"
                        style={{ backfaceVisibility: 'hidden', transform: 'rotateY(180deg)' }}>
                        <span className="text-[10px] font-bold text-indigo-400 uppercase tracking-widest">Answer</span>
                        <div className="flex-1 flex items-center justify-center text-center font-medium text-white text-sm leading-relaxed overflow-y-auto">
                          {flashcards[currentCardIndex]?.back}
                        </div>
                        <span className="text-[10px] text-center text-slate-500">Click to flip back</span>
                      </div>
                    </div>
                  </div>

                  {/* Navigation */}
                  <div className="flex items-center gap-5 mt-6">
                    <button
                      onClick={() => { setCurrentCardIndex(i => (i - 1 + flashcards.length) % flashcards.length); setIsFlipped(false); }}
                      className="px-4 py-2 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50 transition-all"
                    >← Previous</button>
                    <span className="text-slate-500 font-semibold text-xs">{currentCardIndex + 1} / {flashcards.length}</span>
                    <button
                      onClick={() => { setCurrentCardIndex(i => (i + 1) % flashcards.length); setIsFlipped(false); }}
                      className="px-4 py-2 bg-slate-900 rounded-xl text-xs font-semibold text-white shadow-sm hover:bg-slate-800 transition-all"
                    >Next →</button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Notes;
