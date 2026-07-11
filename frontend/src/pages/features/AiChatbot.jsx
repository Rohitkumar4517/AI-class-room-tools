import React, { useState, useRef, useEffect } from 'react';
import {
  Send, Bot, User, Loader2, Sparkles, Upload, FileText,
  X, Trash2, AlertCircle, BookOpen, MessageSquare, ChevronRight,
  CheckCircle2, Brain, Globe, File
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuth } from '../../context/AuthContext';

const API_BASE = import.meta.env.VITE_API_URL ?? (import.meta.env.DEV ? '' : 'http://localhost:8000');

// ─── Markdown-like renderer ───────────────────────────────────────────────────
const renderContent = (content) => {
  const lines = content.split('\n');
  return lines.map((line, i) => {
    // Bold **text**
    const boldLine = line.replace(/\*\*(.*?)\*\*/g, (_, t) => `<strong>${t}</strong>`);
    // Bullet points
    if (line.trimStart().startsWith('* ') || line.trimStart().startsWith('- ')) {
      return (
        <li key={i} className="ml-4 list-disc"
          dangerouslySetInnerHTML={{ __html: boldLine.replace(/^[\s*-]+/, '') }} />
      );
    }
    if (line.trim() === '') return <br key={i} />;
    return (
      <p key={i} className="leading-relaxed"
        dangerouslySetInnerHTML={{ __html: boldLine }} />
    );
  });
};

// ─── PDF Sidebar ──────────────────────────────────────────────────────────────
const PdfSidebar = ({ pdfSession, onUpload, onClear, uploading, uploadError }) => {
  const fileRef = useRef(null);

  return (
    <div className="w-72 shrink-0 flex flex-col border-r border-slate-100 bg-slate-50/80 backdrop-blur-sm">
      {/* Header */}
      <div className="p-4 border-b border-slate-100">
        <div className="flex items-center gap-2 mb-1">
          <div className="p-1.5 bg-indigo-100 rounded-lg">
            <Brain className="w-4 h-4 text-indigo-600" />
          </div>
          <h3 className="font-bold text-slate-800 text-sm">PDF RAG Mode</h3>
        </div>
        <p className="text-[11px] text-slate-500 leading-snug">
          Upload a PDF to ask questions directly from its content.
        </p>
      </div>

      <div className="flex-1 p-4 space-y-4 overflow-y-auto">
        {!pdfSession ? (
          /* Upload zone */
          <div>
            <button
              onClick={() => fileRef.current?.click()}
              disabled={uploading}
              className="w-full border-2 border-dashed border-indigo-200 rounded-2xl p-6 flex flex-col items-center gap-3 hover:border-indigo-400 hover:bg-indigo-50/50 transition-all duration-200 disabled:opacity-60 cursor-pointer group"
            >
              {uploading ? (
                <>
                  <Loader2 className="w-8 h-8 text-indigo-400 animate-spin" />
                  <span className="text-xs font-semibold text-indigo-500">Processing PDF…</span>
                </>
              ) : (
                <>
                  <div className="w-12 h-12 bg-indigo-100 rounded-xl flex items-center justify-center group-hover:bg-indigo-200 transition-colors">
                    <Upload className="w-6 h-6 text-indigo-500" />
                  </div>
                  <div className="text-center">
                    <p className="text-xs font-bold text-slate-700">Click to Upload PDF</p>
                    <p className="text-[10px] text-slate-400 mt-0.5">Max 20 MB · Text-based PDF</p>
                  </div>
                </>
              )}
            </button>
            <input
              ref={fileRef}
              type="file"
              accept=".pdf"
              className="hidden"
              onChange={(e) => e.target.files?.[0] && onUpload(e.target.files[0])}
            />

            {uploadError && (
              <div className="mt-3 p-3 bg-red-50 border border-red-100 rounded-xl flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
                <p className="text-xs text-red-600">{uploadError}</p>
              </div>
            )}

            {/* Info box */}
            <div className="mt-4 p-3 bg-indigo-50 border border-indigo-100 rounded-xl space-y-2">
              <p className="text-[11px] font-bold text-indigo-700">How it works</p>
              {[
                'Upload your study PDF',
                'AI reads and indexes it',
                'Ask questions about the PDF',
                'Get answers from the document',
              ].map((step, i) => (
                <div key={i} className="flex items-center gap-2">
                  <span className="w-4 h-4 rounded-full bg-indigo-500 text-white text-[9px] font-black flex items-center justify-center shrink-0">
                    {i + 1}
                  </span>
                  <span className="text-[11px] text-indigo-600">{step}</span>
                </div>
              ))}
            </div>
          </div>
        ) : (
          /* Active PDF session */
          <div className="space-y-3">
            {/* PDF card */}
            <div className="p-4 bg-white rounded-2xl border border-indigo-200 shadow-sm">
              <div className="flex items-start gap-3">
                <div className="p-2 bg-red-100 rounded-xl shrink-0">
                  <FileText className="w-5 h-5 text-red-500" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-bold text-slate-800 truncate">{pdfSession.filename}</p>
                  <div className="flex items-center gap-2 mt-1">
                    <span className="text-[10px] text-slate-500">{pdfSession.chunks} chunks</span>
                    <span className="text-[10px] text-slate-300">·</span>
                    <span className="text-[10px] text-slate-500">{pdfSession.word_count?.toLocaleString()} words</span>
                  </div>
                </div>
              </div>

              <div className="mt-3 flex items-center gap-1.5 px-2 py-1.5 bg-emerald-50 rounded-lg border border-emerald-100">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                <span className="text-[11px] font-semibold text-emerald-700">PDF loaded & ready</span>
              </div>
            </div>

            {/* Preview */}
            {pdfSession.preview && (
              <div className="p-3 bg-slate-100 rounded-xl">
                <p className="text-[10px] font-bold text-slate-500 mb-1 uppercase tracking-wide">Preview</p>
                <p className="text-[11px] text-slate-600 leading-relaxed line-clamp-5">{pdfSession.preview}</p>
              </div>
            )}

            {/* PDF mode badge */}
            <div className="p-3 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-xl text-white">
              <div className="flex items-center gap-2 mb-1">
                <Brain className="w-4 h-4" />
                <span className="text-xs font-bold">RAG Mode Active</span>
              </div>
              <p className="text-[11px] text-white/80 leading-snug">
                Answers are grounded strictly in your PDF. AI won't use outside knowledge.
              </p>
            </div>

            {/* Clear button */}
            <button
              onClick={onClear}
              className="w-full flex items-center justify-center gap-2 py-2.5 bg-red-50 text-red-500 hover:bg-red-100 font-semibold text-xs rounded-xl border border-red-100 transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Remove PDF & Switch to General Mode
            </button>
          </div>
        )}
      </div>

      {/* General mode footer */}
      {!pdfSession && (
        <div className="p-4 border-t border-slate-100">
          <div className="flex items-center gap-2 p-3 bg-white rounded-xl border border-slate-100">
            <Globe className="w-4 h-4 text-slate-400" />
            <div>
              <p className="text-[11px] font-bold text-slate-600">General Mode</p>
              <p className="text-[10px] text-slate-400">Powered by Gemini AI</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// ─── Message bubble ───────────────────────────────────────────────────────────
const MessageBubble = ({ msg, pdfMode }) => {
  const isUser = msg.role === 'user';
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className={`flex gap-3 max-w-3xl ${isUser ? 'ml-auto flex-row-reverse' : ''}`}
    >
      {/* Avatar */}
      <div className={`shrink-0 w-8 h-8 rounded-full flex items-center justify-center mt-1 shadow-sm ${
        isUser
          ? 'bg-slate-800 text-white'
          : pdfMode
            ? 'bg-gradient-to-br from-violet-500 to-purple-700 text-white'
            : 'bg-gradient-to-br from-indigo-500 to-violet-600 text-white'
      }`}>
        {isUser ? <User className="w-4 h-4" /> : <Bot className="w-4 h-4" />}
      </div>

      {/* Bubble */}
      <div className={`relative px-4 py-3 rounded-2xl text-[14px] leading-relaxed shadow-sm max-w-[80%] ${
        isUser
          ? 'bg-slate-800 text-white rounded-tr-none'
          : msg.isError
            ? 'bg-red-50 border border-red-100 text-red-700 rounded-tl-none'
            : pdfMode && !isUser
              ? 'bg-violet-50 border border-violet-100 text-slate-700 rounded-tl-none'
              : 'bg-white border border-slate-100 text-slate-700 rounded-tl-none'
      }`}>
        {/* PDF mode source tag */}
        {pdfMode && !isUser && !msg.isError && msg.pdfFile && (
          <div className="flex items-center gap-1.5 mb-2 pb-2 border-b border-violet-100">
            <FileText className="w-3 h-3 text-violet-500" />
            <span className="text-[10px] font-bold text-violet-500 truncate">{msg.pdfFile}</span>
          </div>
        )}
        <div className="space-y-1">
          {renderContent(msg.content)}
        </div>
      </div>
    </motion.div>
  );
};

// ─── Main Component ───────────────────────────────────────────────────────────
const AiChatbot = () => {
  const { token } = useAuth();

  // Chat state
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      content: 'Hello! I\'m your AI learning assistant. 👋\n\nI can help you in two ways:\n\n**📚 General Mode** – Ask me anything about any topic. I\'m powered by Gemini AI.\n\n**📄 PDF RAG Mode** – Upload a PDF (textbook, notes, research paper) and I\'ll answer questions strictly from that document.\n\nWhat would you like to do?',
    }
  ]);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [sessionId, setSessionId] = useState(null);
  const messagesEndRef = useRef(null);

  // PDF state
  const [pdfSession, setPdfSession] = useState(null);   // { pdf_session_id, filename, chunks, word_count, preview }
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState(null);
  const [showSidebar, setShowSidebar] = useState(true);

  // Language
  const [language, setLanguage] = useState('English');

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isTyping]);

  // ── Upload PDF ───────────────────────────────────────────────────────────────
  const handleUploadPdf = async (file) => {
    setUploading(true);
    setUploadError(null);
    const formData = new FormData();
    formData.append('file', file);

    try {
      const res = await fetch(`${API_BASE}/api/chat/upload-pdf`, {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || 'Upload failed');

      setPdfSession({
        pdf_session_id: data.pdf_session_id,
        filename: data.filename,
        chunks: data.chunks,
        word_count: data.word_count,
        preview: data.preview,
      });

      setMessages(prev => [
        ...prev,
        {
          role: 'assistant',
          content: `✅ **PDF Loaded: "${data.filename}"**\n\nI've read and indexed your document.\n\n📊 **${data.chunks} chunks** · **${data.word_count?.toLocaleString()} words**\n\nI'm now in **RAG Mode** — all my answers will be based strictly on this PDF. Go ahead and ask anything about it!`,
          pdfFile: data.filename,
        }
      ]);
      setSessionId(null); // fresh session
    } catch (err) {
      setUploadError(err.message || 'Failed to upload PDF. Please try again.');
    } finally {
      setUploading(false);
    }
  };

  // ── Clear PDF session ────────────────────────────────────────────────────────
  const handleClearPdf = async () => {
    if (pdfSession?.pdf_session_id) {
      try {
        await fetch(`${API_BASE}/api/chat/pdf-session/${pdfSession.pdf_session_id}`, { method: 'DELETE' });
      } catch (_) {}
    }
    setPdfSession(null);
    setUploadError(null);
    setMessages(prev => [
      ...prev,
      {
        role: 'assistant',
        content: '🔄 PDF removed. Switched back to **General Mode**. Ask me anything!',
      }
    ]);
    setSessionId(null);
  };

  // ── Send message ─────────────────────────────────────────────────────────────
  const handleSend = async () => {
    if (!input.trim() || isTyping) return;

    const userMessage = input.trim();
    setInput('');
    setMessages(prev => [...prev, { role: 'user', content: userMessage }]);
    setIsTyping(true);

    try {
      const headers = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const body = {
        message: userMessage,
        session_id: sessionId,
        language,
        ...(pdfSession ? { pdf_session_id: pdfSession.pdf_session_id } : {}),
      };

      const res = await fetch(`${API_BASE}/api/chat/query`, {
        method: 'POST',
        headers,
        body: JSON.stringify(body),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || 'Failed to get a response');

      setMessages(prev => [
        ...prev,
        {
          role: 'assistant',
          content: data.answer,
          pdfFile: data.pdf_filename || null,
        }
      ]);
      if (data.session_id) setSessionId(data.session_id);

    } catch (err) {
      const errMsg = err.message || 'Server unreachable. Please try again.';
      setMessages(prev => [
        ...prev,
        { role: 'assistant', content: `⚠️ ${errMsg}`, isError: true }
      ]);
    } finally {
      setIsTyping(false);
    }
  };

  const handleClearChat = () => {
    setMessages([{
      role: 'assistant',
      content: pdfSession
        ? `Chat cleared! Still in **PDF RAG Mode** — "${pdfSession.filename}" is loaded. Ask me anything about it.`
        : 'Chat cleared! Ask me anything — I\'m powered by Gemini AI.',
    }]);
    setSessionId(null);
  };

  const presetPrompts = pdfSession
    ? [
        'Summarise this document',
        'What are the key concepts?',
        'List the main topics covered',
        'Create study questions from this PDF',
      ]
    : [
        'Explain Quantum Computing simply',
        'What is machine learning?',
        'Solve: 2x + 5 = 11',
        'Difference between RAM and ROM',
      ];

  const isPdfMode = !!pdfSession;

  return (
    <div className="flex h-[calc(100vh-8rem)] bg-white rounded-3xl shadow-sm border border-slate-200/50 overflow-hidden max-w-6xl mx-auto">

      {/* ── PDF Sidebar ── */}
      <AnimatePresence>
        {showSidebar && (
          <motion.div
            initial={{ width: 0, opacity: 0 }}
            animate={{ width: 288, opacity: 1 }}
            exit={{ width: 0, opacity: 0 }}
            transition={{ duration: 0.25, ease: 'easeInOut' }}
            className="overflow-hidden shrink-0"
          >
            <PdfSidebar
              pdfSession={pdfSession}
              onUpload={handleUploadPdf}
              onClear={handleClearPdf}
              uploading={uploading}
              uploadError={uploadError}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Chat Panel ── */}
      <div className="flex flex-col flex-1 min-w-0">

        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 bg-white/90 backdrop-blur-md z-10 sticky top-0">
          <div className="flex items-center gap-3">
            {/* Sidebar toggle */}
            <button
              onClick={() => setShowSidebar(s => !s)}
              className="p-2 hover:bg-slate-100 rounded-xl transition-colors"
              title={showSidebar ? 'Hide sidebar' : 'Show PDF panel'}
            >
              <File className="w-4 h-4 text-slate-500" />
            </button>

            <div className={`w-9 h-9 rounded-full flex items-center justify-center shadow-lg ${
              isPdfMode
                ? 'bg-gradient-to-br from-violet-500 to-purple-700'
                : 'bg-gradient-to-br from-indigo-500 to-violet-600'
            }`}>
              {isPdfMode ? <Brain className="w-5 h-5 text-white" /> : <Bot className="w-5 h-5 text-white" />}
            </div>

            <div>
              <h2 className="font-bold text-slate-800 flex items-center gap-2 text-sm">
                {isPdfMode ? (
                  <>
                    PDF RAG Tutor
                    <span className="text-[10px] font-bold px-2 py-0.5 bg-violet-100 text-violet-600 rounded-full">RAG</span>
                  </>
                ) : (
                  <>
                    Tutor AI
                    <Sparkles className="w-3.5 h-3.5 text-indigo-500" />
                  </>
                )}
              </h2>
              <p className="text-[11px] text-slate-500 flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 inline-block animate-pulse" />
                {isPdfMode ? `Grounded in "${pdfSession.filename}"` : 'Powered by Gemini AI'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Language toggle */}
            <select
              value={language}
              onChange={e => setLanguage(e.target.value)}
              className="text-xs font-semibold bg-slate-100 border-none rounded-lg px-2.5 py-1.5 outline-none cursor-pointer text-slate-600"
            >
              <option value="English">🇬🇧 English</option>
              <option value="Hindi">🇮🇳 Hindi</option>
            </select>
            <button
              onClick={handleClearChat}
              className="px-3 py-1.5 text-xs font-semibold text-slate-600 bg-slate-100 rounded-full hover:bg-slate-200 transition-colors"
            >
              Clear Chat
            </button>
          </div>
        </div>

        {/* PDF mode banner */}
        {isPdfMode && (
          <div className="mx-4 mt-3 px-4 py-2.5 bg-violet-50 border border-violet-200 rounded-2xl flex items-center gap-2.5 text-xs">
            <Brain className="w-4 h-4 text-violet-500 shrink-0" />
            <div className="flex-1 min-w-0">
              <span className="font-bold text-violet-700">RAG Mode — </span>
              <span className="text-violet-600">Answers are grounded strictly in </span>
              <span className="font-semibold text-violet-700 truncate">"{pdfSession.filename}"</span>
            </div>
          </div>
        )}

        {/* Messages */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 space-y-5">
          <AnimatePresence>
            {messages.map((msg, idx) => (
              <MessageBubble key={idx} msg={msg} pdfMode={isPdfMode} />
            ))}
          </AnimatePresence>

          {/* Typing indicator */}
          {isTyping && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex gap-3">
              <div className={`shrink-0 w-8 h-8 rounded-full flex items-center justify-center shadow-sm ${
                isPdfMode ? 'bg-gradient-to-br from-violet-500 to-purple-700' : 'bg-gradient-to-br from-indigo-500 to-violet-600'
              } text-white`}>
                <Bot className="w-4 h-4" />
              </div>
              <div className="px-4 py-3.5 rounded-2xl bg-white border border-slate-100 rounded-tl-none flex items-center gap-1.5">
                {[0, 0.2, 0.4].map((delay, i) => (
                  <motion.span
                    key={i}
                    animate={{ y: [0, -5, 0] }}
                    transition={{ repeat: Infinity, duration: 0.6, delay }}
                    className={`w-2 h-2 rounded-full ${isPdfMode ? 'bg-violet-400' : 'bg-indigo-400'}`}
                  />
                ))}
              </div>
            </motion.div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Input area */}
        <div className="p-4 bg-white border-t border-slate-100">
          {/* Preset prompts — shown only on first message or after clear */}
          {messages.length <= 2 && !isTyping && (
            <div className="flex gap-2 mb-3 flex-wrap">
              {presetPrompts.map((prompt, i) => (
                <button
                  key={i}
                  onClick={() => setInput(prompt)}
                  className={`text-[11px] font-semibold px-3 py-1.5 rounded-full border transition-colors ${
                    isPdfMode
                      ? 'bg-violet-50 text-violet-600 border-violet-100 hover:bg-violet-100'
                      : 'bg-indigo-50 text-indigo-600 border-indigo-100 hover:bg-indigo-100'
                  }`}
                >
                  {prompt}
                </button>
              ))}
            </div>
          )}

          <div className={`flex items-end gap-2 bg-slate-50 border rounded-2xl shadow-sm transition-all focus-within:ring-2 focus-within:border-transparent ${
            isPdfMode
              ? 'focus-within:ring-violet-400/30 focus-within:border-violet-400 border-slate-200'
              : 'focus-within:ring-indigo-500/20 focus-within:border-indigo-400 border-slate-200'
          }`}>
            <textarea
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={e => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSend();
                }
              }}
              placeholder={isPdfMode
                ? `Ask anything about "${pdfSession.filename}"…`
                : 'Ask me anything — history, science, math, coding…'
              }
              rows={1}
              style={{ resize: 'none', minHeight: '44px', maxHeight: '140px' }}
              className="flex-1 bg-transparent border-none focus:ring-0 px-4 py-3 outline-none text-slate-700 text-sm placeholder-slate-400"
              onInput={e => {
                e.target.style.height = 'auto';
                e.target.style.height = Math.min(e.target.scrollHeight, 140) + 'px';
              }}
            />
            <button
              onClick={handleSend}
              disabled={!input.trim() || isTyping}
              className={`m-2 p-2.5 text-white rounded-xl disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-md active:scale-95 ${
                isPdfMode
                  ? 'bg-gradient-to-br from-violet-500 to-purple-700 hover:from-violet-600 hover:to-purple-800'
                  : 'bg-slate-900 hover:bg-slate-800'
              }`}
            >
              {isTyping ? <Loader2 className="w-5 h-5 animate-spin" /> : <Send className="w-5 h-5" />}
            </button>
          </div>

          <p className="text-center text-[10px] text-slate-400 mt-2">
            {isPdfMode
              ? '📄 RAG Mode — answers grounded in your PDF · Press Enter to send'
              : 'SmartClass AI can make mistakes. Verify important information · Press Enter to send'
            }
          </p>
        </div>
      </div>
    </div>
  );
};

export default AiChatbot;
