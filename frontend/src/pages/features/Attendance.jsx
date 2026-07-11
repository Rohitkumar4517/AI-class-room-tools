import React, { useRef, useState, useCallback, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Camera, CheckCircle2, XCircle, AlertTriangle, RefreshCw,
  User, Clock, Calendar, ShieldCheck, Loader2, Eye, Activity,
  ChevronRight, UserCheck, Database, Timer, PlayCircle, AlertCircle,
  Zap, Phone, Settings, Key, Compass, Mail, MapPin, Users, Bug, Info
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import toast from 'react-hot-toast';

/* ─── helpers ────────────────────────────────────────────────────── */
const API_BASE = import.meta.env.VITE_API_URL ?? (import.meta.env.DEV ? '' : 'http://localhost:8000');

const formatDate = (d) =>
  d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });

const formatTime = (d) =>
  d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });

const getDistanceMeters = (lat1, lon1, lat2, lon2) => {
  const R = 6371e3; // meters
  const phi1 = lat1 * Math.PI / 180;
  const phi2 = lat2 * Math.PI / 180;
  const deltaPhi = (lat2 - lat1) * Math.PI / 180;
  const deltaLambda = (lon2 - lon1) * Math.PI / 180;

  const a = Math.sin(deltaPhi / 2) * Math.sin(deltaPhi / 2) +
            Math.cos(phi1) * Math.cos(phi2) *
            Math.sin(deltaLambda / 2) * Math.sin(deltaLambda / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return R * c;
};

const ConfidenceDial = ({ confidenceVal }) => {
  const val = parseFloat(confidenceVal) || 0;
  const radius = 24;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (val / 100) * circumference;

  return (
    <div className="flex flex-col items-center gap-1 bg-slate-900/40 p-2.5 rounded-2xl border border-slate-800/60 w-24">
      <div className="relative w-12 h-12 flex items-center justify-center">
        <svg className="w-full h-full transform -rotate-90">
          <circle
            cx="24"
            cy="24"
            r={radius}
            className="text-slate-800 stroke-slate-800"
            strokeWidth="3"
            fill="transparent"
          />
          <circle
            cx="24"
            cy="24"
            r={radius}
            className="text-indigo-500 stroke-indigo-500"
            strokeWidth="3"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            strokeLinecap="round"
            fill="transparent"
          />
        </svg>
        <span className="absolute text-[10px] font-mono font-bold text-white">{val}%</span>
      </div>
      <span className="text-[8px] font-bold text-slate-400 uppercase tracking-wider text-center">Face Match</span>
    </div>
  );
};

/* ─── liveness hint cycle ─────────────────────────────────────────── */
const HINTS = [
  { icon: <Eye className="w-5 h-5" />, text: 'Please BLINK twice' },
  { icon: <Activity className="w-5 h-5" />, text: 'Slowly turn head LEFT then RIGHT' },
  { icon: <ShieldCheck className="w-5 h-5" />, text: 'Hold still & look at camera' },
];

/* ─── main component ─────────────────────────────────────────────── */
const Attendance = () => {
  const { user, token } = useAuth();
  const isTeacher = user?.role === 'teacher' || user?.role === 'admin';
  const [viewMode, setViewMode] = useState(isTeacher ? 'console' : 'camera');

  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);

  const [phase, setPhase] = useState('idle'); // idle | starting | live | capturing | processing | result
  const [capturedImage, setCapturedImage] = useState(null);
  const [result, setResult] = useState(null); // { success, name, date, time, status, message, confidence }
  const [error, setError] = useState(null);
  const [hintIdx, setHintIdx] = useState(0);
  const [cameraError, setCameraError] = useState(false);
  const [history, setHistory] = useState([]);
  const [elapsedTime, setElapsedTime] = useState('0.00');
  const [stages, setStages] = useState({
    capturing: 'pending',
    liveness: 'pending',
    matching: 'pending',
    saving: 'pending'
  });

  // Setup Form States
  const [studentName, setStudentName] = useState('');
  const [parentName, setParentName] = useState('');
  const [parentPhone, setParentPhone] = useState('');
  const [parentEmail, setParentEmail] = useState('');
  const [formSaving, setFormSaving] = useState(false);

  // Student Face Registration States
  const [studentTab, setStudentTab] = useState('mark'); // 'mark' | 'register'
  const [regName, setRegName] = useState('');
  const [regRoll, setRegRoll] = useState('');
  const [regParentName, setRegParentName] = useState('');
  const [regParentPhone, setRegParentPhone] = useState('');
  const [regDept, setRegDept] = useState('');
  const [regSem, setRegSem] = useState('');
  const [regCapturedImage, setRegCapturedImage] = useState(null);
  const [regCamLive, setRegCamLive] = useState(false);
  const [registering, setRegistering] = useState(false);

  // SMS Settings Admin States
  const [smsProvider, setSmsProvider] = useState('twilio');
  const [smsSid, setSmsSid] = useState('');
  const [smsToken, setSmsToken] = useState('');
  const [smsFrom, setSmsFrom] = useState('');
  const [smsLoading, setSmsLoading] = useState(false);
  const [testPhone, setTestPhone] = useState('');
  const [testMessage, setTestMessage] = useState('This is a test notification from AI Attendance System.');
  const [testLoading, setTestLoading] = useState(false);

  // GPS Geolocation States
  const [gpsCoords, setGpsCoords] = useState(null);
  const [gpsStatus, setGpsStatus] = useState('retrieving'); // retrieving | success | failed

  // Liveness Multi-Step Challenge States
  const [livenessStep, setLivenessStep] = useState('none'); // none | baseline_countdown | action_countdown
  const [currentChallenge, setCurrentChallenge] = useState(null);
  const [stepSeconds, setStepSeconds] = useState(3);
  const [baselineBlob, setBaselineBlob] = useState(null);

  // Manual Marking States
  const [manualStudent, setManualStudent] = useState('');
  const [manualStatus, setManualStatus] = useState('present');
  const [manualMarking, setManualMarking] = useState(false);

  // Data lists
  const [setupsList, setSetupsList] = useState([]);
  const [notificationsList, setNotificationsList] = useState([]);
  const [fullHistory, setFullHistory] = useState([]);
  const [loadingData, setLoadingData] = useState(false);
  const [activeTableTab, setActiveTableTab] = useState('history'); // 'history' | 'notifications' | 'setups'

  // Session States
  const [className, setClassName] = useState('');
  const [windowSeconds, setWindowSeconds] = useState(10);
  const [activeSession, setActiveSession] = useState(null);
  const [countdown, setCountdown] = useState(0);
  const [sessionLoading, setSessionLoading] = useState(false);
  const [simulateStudent, setSimulateStudent] = useState('');
  const [simulating, setSimulating] = useState(false);

  // 5-minute (300s) Verification Countdown & Status States
  const [verifyCountdown, setVerifyCountdown] = useState(300);
  const [verifyCountdownActive, setVerifyCountdownActive] = useState(false);
  const [autoCaptured, setAutoCaptured] = useState(false);
  const [attendanceStatus, setAttendanceStatus] = useState('Verification Pending');
  const [verificationTime, setVerificationTime] = useState('');
  const verifyAbortControllerRef = useRef(null);

  // Face Debug Panel States
  const [faceDebugInfo, setFaceDebugInfo] = useState(null);
  const [loadingDebug, setLoadingDebug] = useState(false);
  const [lastVerifyScore, setLastVerifyScore] = useState(null); // { confidence, success, reason }

  // Format seconds as MM:SS for the 5-minute countdown display
  const formatVerifyTimer = (secs) => {
    const m = Math.floor(secs / 60).toString().padStart(2, '0');
    const s = (secs % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };


  // Fetch Face Debug info from backend
  const fetchFaceDebugInfo = useCallback(async (rollNumber = '') => {
    setLoadingDebug(true);
    try {
      let url = `${API_BASE}/api/attendance/face_debug`;
      const params = new URLSearchParams();
      if (rollNumber) params.set('roll_number', rollNumber);
      else if (user?.roll_number) params.set('roll_number', user.roll_number);
      if (params.toString()) url += `?${params.toString()}`;

      const headers = {};
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const res = await fetch(url, { headers });
      if (res.ok) {
        const data = await res.json();
        setFaceDebugInfo(data);
      }
    } catch (err) {
      console.error('Face debug fetch error:', err);
    } finally {
      setLoadingDebug(false);
    }
  }, [token, user]);

  // Fetch setups and history for teachers
  const fetchTeacherData = useCallback(async () => {
    if (!token || !isTeacher) return;
    setLoadingData(true);
    try {
      // 1. Fetch setups
      const setupsRes = await fetch(`${API_BASE}/api/attendance/setup`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (setupsRes.ok) {
        const d = await setupsRes.json();
        setSetupsList(d.data || []);
      }

      // 2. Fetch history
      const historyRes = await fetch(`${API_BASE}/api/attendance/history`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (historyRes.ok) {
        const d = await historyRes.json();
        setFullHistory(d.data || []);
      }

      // 3. Fetch notifications
      const notifsRes = await fetch(`${API_BASE}/api/attendance/notifications`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (notifsRes.ok) {
        const d = await notifsRes.json();
        setNotificationsList(d.data || []);
      }
    } catch (err) {
      console.error("Error loading teacher attendance data:", err);
    } finally {
      setLoadingData(false);
    }
  }, [token, isTeacher]);

  useEffect(() => {
    if (isTeacher) {
      fetchTeacherData();
    }
  }, [isTeacher, fetchTeacherData]);

  // Auto-fetch debug info for student view
  useEffect(() => {
    if (!isTeacher && studentTab === 'mark') {
      fetchFaceDebugInfo();
    }
  }, [isTeacher, studentTab, fetchFaceDebugInfo]);

  // Fetch active session
  const fetchActiveSession = useCallback(async () => {
    if (!token) return;
    try {
      const res = await fetch(`${API_BASE}/api/attendance/session/active`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const d = await res.json();
        setActiveSession(d.session);
        if (d.session && !d.session.is_expired) {
          setCountdown(d.session.remaining_seconds);
        } else if (d.session && d.session.is_expired) {
          setCountdown(0);
        }
      }
    } catch (err) {
      console.error('Error fetching session:', err);
    }
  }, [token]);

  useEffect(() => {
    if (isTeacher) fetchActiveSession();
  }, [isTeacher, fetchActiveSession]);

  // Countdown timer effect
  useEffect(() => {
    if (countdown <= 0 || !activeSession) return;
    const interval = setInterval(() => {
      setCountdown(prev => {
        if (prev <= 1) {
          clearInterval(interval);
          // Auto-trigger expiry check
          handleCheckExpired();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [countdown, activeSession]);

  const formatCountdown = (secs) => {
    const m = Math.floor(secs / 60).toString().padStart(2, '0');
    const s = (secs % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  // Create session handler
  const handleCreateSession = async (e) => {
    e.preventDefault();
    if (!className.trim()) {
      toast.error('Please enter a class name.');
      return;
    }
    setSessionLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/attendance/session`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          class_name: className.trim(),
          attendance_window_seconds: windowSeconds
        })
      });
      const data = await res.json();
      if (res.ok && data.status === 'success') {
        toast.success(data.message);
        setClassName('');
        setCountdown(windowSeconds);
        fetchActiveSession();
      } else {
        toast.error(data.detail || 'Failed to create session.');
      }
    } catch (err) {
      toast.error('Connection error creating session.');
    } finally {
      setSessionLoading(false);
    }
  };

  // Check expired handler
  const handleCheckExpired = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/attendance/session/check_expired`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        }
      });
      const data = await res.json();
      if (res.ok && data.status === 'success') {
        if (data.marked_absent && data.marked_absent.length > 0) {
          toast.success(`${data.marked_absent.length} student(s) auto-marked absent.`);
        } else {
          toast('Session ended. All students accounted for.', { icon: '✅' });
        }
        fetchTeacherData();
        fetchActiveSession();
      }
    } catch (err) {
      console.error('Error checking expired sessions:', err);
    }
  };

  // Simulate absence handler
  const handleSimulateAbsence = async () => {
    if (!simulateStudent) {
      toast.error('Please select a student to simulate absence.');
      return;
    }
    setSimulating(true);
    try {
      const res = await fetch(`${API_BASE}/api/attendance/simulate_absence`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ student_name: simulateStudent })
      });
      const data = await res.json();
      if (res.ok && data.status === 'success') {
        toast.success(data.message);
        setSimulateStudent('');
        fetchTeacherData();
      } else {
        toast.error(data.detail || 'Simulation failed.');
      }
    } catch (err) {
      toast.error('Connection error simulating absence.');
    } finally {
      setSimulating(false);
    }
  };

  // Client-side validations
  const validateFields = () => {
    if (!studentName.trim() || !parentPhone.trim()) {
      toast.error('Student Name and Parent Phone Number are required.');
      return false;
    }

    // Phone number regex validation (Indian format — 9 or 10 digits)
    const phoneRegex = /^(\+91|91|0)?[6-9]\d{8,9}$/;
    if (!phoneRegex.test(parentPhone.trim())) {
      toast.error('Please enter a valid Indian phone number (e.g. +91970903630).');
      return false;
    }

    // Email is optional — only validate if provided
    if (parentEmail.trim()) {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(parentEmail.trim())) {
        toast.error('Please enter a valid email address.');
        return false;
      }
    }

    // Prevent duplicate entries (local check first, backend will double-check)
    const exists = setupsList.some(
      (s) => s.student_name.toLowerCase() === studentName.trim().toLowerCase()
    );
    if (exists) {
      toast.error(`Student '${studentName.trim()}' is already registered under Parent Setup.`);
      return false;
    }

    return true;
  };

  const handleSetupSubmit = async (e) => {
    e.preventDefault();
    if (!validateFields()) return;

    setFormSaving(true);
    try {
      const res = await fetch(`${API_BASE}/api/attendance/setup`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          student_name: studentName.trim(),
          parent_name: parentName.trim(),
          parent_phone: parentPhone.trim(),
          parent_email: parentEmail.trim(),
        })
      });

      let data;
      try {
        data = await res.json();
      } catch {
        data = { detail: `Server error (HTTP ${res.status})` };
      }

      if (res.ok && data.status === 'success') {
        toast.success(data.message || 'Parent info registered successfully!');
        setStudentName('');
        setParentName('');
        setParentPhone('');
        setParentEmail('');
        fetchTeacherData();
      } else {
        toast.error(data.detail || 'Registration failed.');
      }
    } catch (err) {
      console.error(err);
      toast.error('Connection error registering parent details.');
    } finally {
      setFormSaving(false);
    }
  };

  const handleManualMarkSubmit = async (e) => {
    e.preventDefault();
    if (!manualStudent) {
      toast.error('Please select a student.');
      return;
    }

    setManualMarking(true);
    try {
      const res = await fetch(`${API_BASE}/api/attendance/mark_manual`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          student_name: manualStudent,
          status: manualStatus
        })
      });

      let data;
      try {
        data = await res.json();
      } catch {
        data = { detail: `Server error (HTTP ${res.status})` };
      }

      if (res.ok && data.status === 'success') {
        toast.success(data.message || 'Attendance marked manually!');
        setManualStudent('');
        fetchTeacherData();
      } else {
        toast.error(data.detail || 'Manual marking failed.');
      }
    } catch (err) {
      toast.error('Connection error marking attendance manually.');
    } finally {
      setManualMarking(false);
    }
  };

  /* rotate liveness hints while camera is live */
  useEffect(() => {
    if (phase !== 'live') return;
    const id = setInterval(() => setHintIdx((i) => (i + 1) % HINTS.length), 2500);
    return () => clearInterval(id);
  }, [phase]);

  // Fetch SMS Configuration settings
  const fetchSmsSettings = useCallback(async () => {
    if (!token || !isTeacher) return;
    try {
      const res = await fetch(`${API_BASE}/api/attendance/sms_settings`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const d = await res.json();
        if (d.status === 'success' && d.settings) {
          setSmsProvider(d.settings.provider || 'twilio');
          setSmsSid(d.settings.account_sid || '');
          setSmsToken(d.settings.api_key || '');
          setSmsFrom(d.settings.sender_id || '');
        }
      }
    } catch (err) {
      console.error("Error fetching SMS settings:", err);
    }
  }, [token, isTeacher]);

  useEffect(() => {
    if (isTeacher) {
      fetchSmsSettings();
    }
  }, [isTeacher, fetchSmsSettings]);

  // Save SMS configuration settings
  const handleSaveSmsSettings = async (e) => {
    e.preventDefault();
    if (!smsToken.trim() || !smsFrom.trim()) {
      toast.error('API Key and Sender ID are required.');
      return;
    }
    if (smsProvider === 'twilio' && !smsSid.trim()) {
      toast.error('Account SID is required for Twilio.');
      return;
    }
    setSmsLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/attendance/sms_settings`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          provider: smsProvider,
          api_key: smsToken.trim(),
          sender_id: smsFrom.trim(),
          account_sid: smsSid.trim()
        })
      });
      const d = await res.json();
      if (res.ok && d.status === 'success') {
        toast.success(d.message || 'SMS settings saved successfully.');
        fetchSmsSettings();
      } else {
        toast.error(d.detail || 'Failed to save SMS settings.');
      }
    } catch (err) {
      toast.error('Connection error saving SMS settings.');
    } finally {
      setSmsLoading(false);
    }
  };

  // Send a test SMS to check config
  const handleSendTestSms = async (e) => {
    e.preventDefault();
    if (!testPhone.trim()) {
      toast.error('Please enter a test parent phone number.');
      return;
    }
    setTestLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/attendance/send_test_sms`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          to_phone: testPhone.trim(),
          message: testMessage.trim()
        })
      });
      const d = await res.json();
      if (res.ok && d.status === 'success') {
        toast.success(d.message || 'Test SMS sent successfully.');
      } else {
        toast.error(d.detail || 'Test SMS failed.');
      }
    } catch (err) {
      toast.error('Connection error sending test SMS.');
    } finally {
      setTestLoading(false);
    }
  };

  // Get GPS Geolocation coordinates
  const getGeolocation = useCallback(() => {
    if (!navigator.geolocation) {
      setGpsStatus('failed');
      return;
    }
    setGpsStatus('retrieving');
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setGpsCoords({
          lat: position.coords.latitude,
          lng: position.coords.longitude
        });
        setGpsStatus('success');
      },
      (error) => {
        console.error("GPS location error:", error);
        setGpsStatus('failed');
      },
      { enableHighAccuracy: true, timeout: 5000, maximumAge: 0 }
    );
  }, []);


  /* ── start camera ────────────────────────────────────────────────── */
  const startCamera = useCallback(async () => {
    setPhase('starting');
    setCameraError(false);
    setError(null);
    setResult(null);
    setCapturedImage(null);
    getGeolocation(); // Retrieve geolocation
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' },
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.onloadedmetadata = () => {
          videoRef.current.play();
          setPhase('live');
        };
      }
    } catch (err) {
      setCameraError(true);
      setPhase('idle');
    }
  }, [getGeolocation]);

  /* ── stop camera ─────────────────────────────────────────────────── */
  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }, []);

  const captureFrameToBlob = useCallback(() => {
    if (!videoRef.current || !canvasRef.current) return null;
    const video = videoRef.current;
    const canvas = canvasRef.current;
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    
    ctx.translate(canvas.width, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    
    const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
    setCapturedImage(dataUrl);

    // convert dataURI to blob
    const byteString = atob(dataUrl.split(',')[1]);
    const mimeString = dataUrl.split(',')[0].split(':')[1].split(';')[0];
    const ab = new ArrayBuffer(byteString.length);
    const ia = new Uint8Array(ab);
    for (let i = 0; i < byteString.length; i++) {
      ia[i] = byteString.charCodeAt(i);
    }
    return new Blob([ab], { type: mimeString });
  }, []);

  // Mark absent on timeout or failure
  const handleVerificationTimeout = useCallback(async (customMessage = 'Attendance Window Expired - Marked Absent') => {
    setVerifyCountdownActive(false);
    stopCamera();

    // Abort pending face recognition request if active
    if (verifyAbortControllerRef.current) {
      verifyAbortControllerRef.current.abort();
      verifyAbortControllerRef.current = null;
    }

    setAttendanceStatus('Absent');
    setVerificationTime('Failed');
    setPhase('processing');

    try {
      const headers = { 'Content-Type': 'application/json' };
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }

      const payload = {};
      if (user && user.role === 'student') {
        payload.student_name = user.name;
        payload.roll_number = user.roll_number;
      }

      const res = await fetch(`${API_BASE}/api/attendance/mark_absent_timeout`, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload)
      });

      let data = {};
      if (res.ok) {
        data = await res.json();
      }

      const now = new Date();
      const record = {
        id: Date.now(),
        name: data.student_name || user?.name || 'Rohit Kumar',
        date: formatDate(now),
        time: formatTime(now),
        status: 'absent',
        confidence: '0%',
        gps: 'N/A',
        liveness: 'Failed',
        sms: data.sms_status || 'sent',
        verification_time: 'Failed'
      };

      setResult({
        success: false,
        name: record.name,
        roll: data.roll_number || user?.roll_number || '240101120080',
        date: record.date,
        time: record.time,
        status: 'absent',
        message: customMessage,
        sms: record.sms,
        verification_time: 'Failed'
      });

      setHistory((h) => [record, ...h.slice(0, 9)]);
    } catch (err) {
      console.error("Timeout absent API failed:", err);
      const now = new Date();
      setResult({
        success: false,
        name: user?.name || 'Rohit Kumar',
        roll: user?.roll_number || '240101120080',
        date: formatDate(now),
        time: formatTime(now),
        status: 'absent',
        message: customMessage,
        sms: 'failed',
        verification_time: 'Failed'
      });
    }
    setPhase('result');
  }, [token, user, stopCamera]);

  const uploadAndVerify = useCallback(async (baseBlob, actBlob, challengeKey) => {
    setPhase('processing');
    setStages({
      capturing: 'success',
      liveness: 'active',
      matching: 'pending',
      saving: 'pending'
    });
    setElapsedTime('0.00');

    const startT = Date.now();
    const timer = setInterval(() => {
      setElapsedTime(((Date.now() - startT) / 1000).toFixed(2));
    }, 40);

    const livenessTimeout = setTimeout(() => {
      setStages(s => s.liveness === 'active' ? { ...s, liveness: 'success', matching: 'active' } : s);
    }, 500);

    const matchingTimeout = setTimeout(() => {
      setStages(s => s.matching === 'active' ? { ...s, matching: 'success', saving: 'active' } : s);
    }, 1000);

    const controller = new AbortController();
    verifyAbortControllerRef.current = controller;
    const timeoutId = setTimeout(() => {
      controller.abort();
    }, 15000);

    try {
      const headers = {};
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }

      const formData = new FormData();
      formData.append('file', baseBlob, 'selfie.jpg');
      if (actBlob) {
        formData.append('action_file', actBlob, 'action.jpg');
      }
      if (challengeKey) {
        formData.append('challenge_type', challengeKey);
      }
      
      if (gpsCoords) {
        formData.append('gps_lat', gpsCoords.lat);
        formData.append('gps_lng', gpsCoords.lng);
      }

      const res = await fetch(`${API_BASE}/api/attendance/mark`, {
        method: 'POST',
        headers,
        body: formData,
        signal: controller.signal
      });

      clearTimeout(timeoutId);
      clearInterval(timer);
      const finalTime = ((Date.now() - startT) / 1000).toFixed(2);
      setElapsedTime(finalTime);
      clearTimeout(livenessTimeout);
      clearTimeout(matchingTimeout);
      verifyAbortControllerRef.current = null;

      let data;
      try {
        data = await res.json();
      } catch {
        const rawText = await res.text().catch(() => '');
        data = { detail: rawText || `Server error (HTTP ${res.status})` };
      }

      if (res.ok && data.status === 'success') {
        setStages({
          capturing: 'success',
          liveness: 'success',
          matching: 'success',
          saving: 'success'
        });

        const now = new Date();
        const record = {
          id: Date.now(),
          name: data.student_name || 'Student',
          date: formatDate(now),
          time: formatTime(now),
          status: data.status || 'present',
          confidence: data.confidence ? `${Math.round(data.confidence * 100)}%` : '—',
          gps: data.gps_location || 'Inside Campus',
          liveness: 'Passed',
          sms: 'N/A',
          verification_time: `${finalTime}s`
        };

        setResult({
          success: true,
          ...record,
          message: 'Attendance Marked Successfully',
          gps_coords: data.gps_coordinates,
          timings: {
            ...data.timings,
            total_frontend: finalTime
          }
        });

        stopCamera();
        setVerifyCountdownActive(false);
        setAttendanceStatus('Present');
        setVerificationTime(`${finalTime}s`);

        setHistory((h) => [record, ...h.slice(0, 9)]);
        
        if (isTeacher) {
          fetchTeacherData();
        }
      } else if (res.ok && data.status === 'already_recorded') {
        // Duplicate attendance — show previous record details
        setStages({
          capturing: 'success',
          liveness: 'success',
          matching: 'success',
          saving: 'success'
        });
        const statusVal = data.attendance_status || 'present';
        setResult({
          success: 'duplicate',
          name: data.student_name || 'Student',
          roll: data.roll_number || 'N/A',
          department: data.department || 'N/A',
          date: data.date || '—',
          time: data.time || '—',
          status: statusVal,
          gps: data.gps_location || 'N/A',
          confidence: data.confidence ? `${Math.round(data.confidence * 100)}%` : '—',
          message: 'Attendance Marked Successfully (Already Recorded)',
        });
        stopCamera();
        setVerifyCountdownActive(false);
        setAttendanceStatus(statusVal.toLowerCase() === 'absent' ? 'Absent' : 'Present');
      } else if (res.ok && data.status === 'cutoff_reached') {
        setStages({
          capturing: 'success',
          liveness: 'success',
          matching: 'success',
          saving: 'success'
        });
        setResult({
          success: false,
          name: data.student_name || 'Student',
          roll: data.roll_number || 'N/A',
          date: data.date || '—',
          time: data.time || '—',
          status: 'absent',
          message: 'Attendance Cutoff Reached (10:00 AM) - Marked Absent',
        });
        stopCamera();
        setVerifyCountdownActive(false);
        setAttendanceStatus('Absent');
        setVerificationTime('Cutoff Reached');

        const now = new Date();
        const record = {
          id: Date.now(),
          name: data.student_name || 'Student',
          date: formatDate(now),
          time: formatTime(now),
          status: 'absent',
          confidence: data.confidence ? `${Math.round(data.confidence * 100)}%` : '0%',
          gps: 'N/A',
          liveness: 'Passed',
          sms: 'sent',
          verification_time: 'Cutoff Reached'
        };
        setHistory((h) => [record, ...h.slice(0, 9)]);
      } else {
        const detail = data.detail || data.message || 'Face verification failed. Please try again.';
        const errorText = String(detail).toLowerCase();

        setStages(s => ({
          ...s,
          liveness: errorText.includes('liveness') || errorText.includes('spoofing') ? 'failed' : s.liveness,
          matching: errorText.includes('face verification') || errorText.includes('no face detected') || errorText.includes('confidence') || errorText.includes('mismatch') || errorText.includes('dummy') ? 'failed' : s.matching,
          saving: 'pending'
        }));

        // Extract confidence from detail string if present
        const confMatch = detail.match(/(\d+)%/);
        const extractedConf = confMatch ? parseInt(confMatch[1]) : 0;
        setLastVerifyScore({ confidence: extractedConf, success: false, reason: detail });

        setResult({
          success: false,
          message: detail,
          debugDetail: detail,
        });

        // Refresh debug info to reflect current state
        fetchFaceDebugInfo();
        setPhase('result');
      }
    } catch (err) {
      clearInterval(timer);
      clearTimeout(timeoutId);
      clearTimeout(livenessTimeout);
      clearTimeout(matchingTimeout);
      verifyAbortControllerRef.current = null;

      if (err.name === 'AbortError') {
        handleVerificationTimeout('Verification timed out after 15 seconds. The server may be busy — please try again.');
      } else {
        handleVerificationTimeout(`Connection error: ${err.message || 'Could not reach server.'}`);
      }
    }
    setPhase('result');
  }, [token, gpsCoords, isTeacher, fetchTeacherData, stopCamera, handleVerificationTimeout]);

  // ── 3-Second Countdown & Timeout Verification Helpers ────────────────────────
  
  // Auto-open camera upon mount or studentTab changes
  useEffect(() => {
    if (viewMode === 'camera' && studentTab === 'mark' && phase === 'idle' && !result && !error) {
      startCamera();
    }
  }, [viewMode, studentTab, phase, startCamera, result, error]);

  // Reset/Initialize 5-minute countdown when camera goes live
  useEffect(() => {
    if (phase === 'live' && studentTab === 'mark') {
      setVerifyCountdown(300);
      setVerifyCountdownActive(true);
      setAutoCaptured(false);
      setAttendanceStatus('Verification Pending');
      setVerificationTime('');
    }
  }, [phase, studentTab]);

  // Trigger snapshot auto-capture
  const triggerAutoCapture = useCallback(() => {
    const blob = captureFrameToBlob();
    if (!blob) return;

    // Show captured image preview during processing
    const reader = new FileReader();
    reader.onloadend = () => {
      setCapturedImage(reader.result);
    };
    reader.readAsDataURL(blob);

    uploadAndVerify(blob, null, null);
  }, [captureFrameToBlob, uploadAndVerify]);



  // Countdown timer tick interval
  useEffect(() => {
    if (!verifyCountdownActive) return;

    const interval = setInterval(() => {
      setVerifyCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          handleVerificationTimeout('Attendance Window Expired - Marked Absent');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [verifyCountdownActive, handleVerificationTimeout]);



  // Liveness countdown effect
  useEffect(() => {
    if (livenessStep === 'none') return;
    
    const timer = setInterval(() => {
      setStepSeconds((prev) => {
        if (prev <= 1) {
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    
    return () => clearInterval(timer);
  }, [livenessStep]);

  // Step complete handler when timer hits 0
  useEffect(() => {
    if (livenessStep === 'none' || stepSeconds > 0) return;
    
    if (livenessStep === 'baseline_countdown') {
      const blob = captureFrameToBlob();
      if (!blob) {
        toast.error("Failed to capture frame. Please restart camera.");
        setLivenessStep('none');
        setPhase('live');
        return;
      }
      setBaselineBlob(blob);
      setLivenessStep('action_countdown');
      setStepSeconds(3);
    } else if (livenessStep === 'action_countdown') {
      const actionBlob = captureFrameToBlob();
      if (!actionBlob) {
        toast.error("Failed to capture action frame. Please restart camera.");
        setLivenessStep('none');
        setPhase('live');
        return;
      }
      
      stopCamera();
      setLivenessStep('none');
      if (currentChallenge) {
        uploadAndVerify(baselineBlob, actionBlob, currentChallenge.key);
      }
    }
  }, [stepSeconds, livenessStep, baselineBlob, currentChallenge, captureFrameToBlob, stopCamera, uploadAndVerify]);

  const startVerification = () => {
    const CHALLENGES = [
      { key: 'blink', label: 'Blink twice', hint: 'Close your eyes for 1 second when prompted' },
      { key: 'smile', label: 'Smile for the camera', hint: 'Show a clear, big smile' },
      { key: 'turn_left', label: 'Turn head left', hint: 'Turn your face slightly left' },
      { key: 'turn_right', label: 'Turn head right', hint: 'Turn your face slightly right' }
    ];
    
    const rand = CHALLENGES[Math.floor(Math.random() * CHALLENGES.length)];
    setCurrentChallenge(rand);
    setLivenessStep('baseline_countdown');
    setStepSeconds(3);
  };

  const cancelLivenessFlow = () => {
    setLivenessStep('none');
    setStepSeconds(3);
    setBaselineBlob(null);
    setPhase('live');
  };

  /* ── student face registration handlers ─────────────────────────── */
  const startRegCamera = useCallback(async () => {
    setCameraError(false);
    setError(null);
    setRegCapturedImage(null);
    setRegCamLive(false);
    setPhase('starting');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' },
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.onloadedmetadata = () => {
          videoRef.current.play();
          setRegCamLive(true);
          setPhase('idle'); // keep phase neutral so idle overlay is hidden by regCamLive check
        };
      }
    } catch (err) {
      setCameraError(true);
      setPhase('idle');
      toast.error("Camera access failed. Please allow camera access and try again.");
    }
  }, []);

  const captureRegPhoto = useCallback(() => {
    if (!videoRef.current || !canvasRef.current) {
      toast.error('Camera not ready. Please open the webcam first.');
      return;
    }
    const video = videoRef.current;
    const canvas = canvasRef.current;
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;
    const ctx = canvas.getContext('2d');

    ctx.translate(canvas.width, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
    setRegCapturedImage(dataUrl);
    setRegCamLive(false);
    stopCamera();
  }, [stopCamera]);

  const handleRegisterFaceSubmit = async (e) => {
    e.preventDefault();
    if (!regName.trim() || !regRoll.trim() || !regParentPhone.trim() || !regDept.trim() || !regSem.trim()) {
      toast.error('All registration details (except optionally parent name) are required.');
      return;
    }
    if (!regCapturedImage) {
      toast.error('Please capture a photo first.');
      return;
    }

    const phoneRegex = /^(\+91|91|0)?[6-9]\d{8,9}$/;
    if (!phoneRegex.test(regParentPhone.trim())) {
      toast.error('Please enter a valid Indian parent phone number (e.g. +91970903630).');
      return;
    }

    setRegistering(true);
    try {
      const response = await fetch(regCapturedImage);
      const blob = await response.blob();

      const formData = new FormData();
      formData.append('student_name', regName.trim());
      formData.append('roll_number', regRoll.trim());
      formData.append('parent_name', regParentName.trim() || 'Parent');
      formData.append('parent_phone', regParentPhone.trim());
      formData.append('department', regDept.trim());
      formData.append('semester', regSem.trim());
      formData.append('file', blob, 'face_reg.jpg');

      const headers = {};
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }

      const res = await fetch(`${API_BASE}/api/attendance/register_face`, {
        method: 'POST',
        headers,
        body: formData
      });

      let d;
      try {
        d = await res.json();
      } catch {
        d = { detail: 'Server error parsing response.' };
      }

      if (res.ok && d.status === 'success') {
        toast.success('Face Registered Successfully');
        // Refresh the debug panel with the newly registered roll number
        fetchFaceDebugInfo(regRoll.trim());
        setRegName('');
        setRegRoll('');
        setRegParentName('');
        setRegParentPhone('');
        setRegDept('');
        setRegSem('');
        setRegCapturedImage(null);
        // Auto-switch to Mark Attendance tab after successful registration
        handleStudentTabChange('mark');
      } else if (res.status === 409) {
        // Face already registered — redirect to Mark Attendance tab
        toast('Face already registered. Redirecting to Mark Attendance...', {
          icon: 'ℹ️',
          duration: 4000,
        });
        setTimeout(() => handleStudentTabChange('mark'), 1500);
      } else {
        toast.error(d.detail || 'Registration failed.');
      }
    } catch (err) {
      toast.error('Connection error registering face.');
    } finally {
      setRegistering(false);
    }
  };

  const handleStudentTabChange = (tab) => {
    stopCamera();
    setPhase('idle');
    setLivenessStep('none');
    setBaselineBlob(null);
    setRegCapturedImage(null);
    setRegCamLive(false);
    setResult(null);
    setStudentTab(tab);
  };

  /* ── retry ────────────────────────────────────────────────────────── */
  const retry = () => {
    setCapturedImage(null);
    setResult(null);
    setError(null);
    setRegCapturedImage(null);
    setRegCamLive(false);
    if (studentTab === 'register') {
      startRegCamera();
    } else {
      startCamera();
    }
  };

  const isLive = phase === 'live';
  const isProcessing = phase === 'processing' || phase === 'capturing';

  // Calculate live stats for stats cards
  const todayStr = new Date().toISOString().split('T')[0];
  const presentToday = fullHistory.filter(h => h.date === todayStr && h.status === 'present').length;
  const absentToday = fullHistory.filter(h => h.date === todayStr && (h.status === 'absent' || h.status === 'Absent')).length;
  const lateToday = fullHistory.filter(h => h.date === todayStr && h.status === 'late').length;
  const totalStudents = setupsList.length;

  return (
    <div className="space-y-6 p-1">

      {/* ── Header ─────────────────────────────────────────────────── */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-3">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-800 tracking-tight flex items-center gap-2">
            <Camera className="w-7 h-7 text-indigo-600" /> Smart Attendance
          </h1>
          <p className="text-slate-500 mt-1 text-sm">
            AI‑powered real-time facial recognition · Liveness verification · Twilio SMS Parent Notifications
          </p>
        </div>
        
        <div className="flex items-center gap-2">
          {isTeacher && (
            <button
              onClick={() => setViewMode(viewMode === 'console' ? 'camera' : 'console')}
              className="flex items-center gap-2 px-5 py-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold rounded-full border border-indigo-200 transition-all text-xs cursor-pointer"
            >
              {viewMode === 'console' ? 'Switch to Selfie Camera' : 'Switch to Teacher Console'}
            </button>
          )}

          {viewMode === 'camera' && phase === 'idle' && !cameraError && !regCamLive && !regCapturedImage && (
            <motion.button
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.97 }}
              onClick={studentTab === 'register' ? startRegCamera : startCamera}
              id="start-camera-btn"
              className="flex items-center gap-2 px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-full shadow-lg shadow-indigo-200 transition-colors text-xs"
            >
              <Camera className="w-4 h-4" /> Open Camera
            </motion.button>
          )}
          {viewMode === 'camera' && phase === 'result' && (
            <motion.button
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.97 }}
              onClick={retry}
              id="retry-btn"
              className="flex items-center gap-2 px-6 py-2.5 bg-slate-800 hover:bg-slate-700 text-white font-semibold rounded-full shadow transition-colors text-xs"
            >
              <RefreshCw className="w-4 h-4" /> Try Again
            </motion.button>
          )}
        </div>
      </div>

      {viewMode === 'console' ? (
        <div className="space-y-6">
          {/* Real-time Live Stats Row */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-3xl p-5 shadow-sm flex items-center gap-4">
              <div className="p-3.5 bg-indigo-50 text-indigo-600 rounded-2xl">
                <Users className="w-6 h-6" />
              </div>
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Total Registered</div>
                <div className="text-2xl font-extrabold text-slate-800">{totalStudents}</div>
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-3xl p-5 shadow-sm flex items-center gap-4">
              <div className="p-3.5 bg-emerald-50 text-emerald-600 rounded-2xl">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Present Today</div>
                <div className="text-2xl font-extrabold text-emerald-600">{presentToday}</div>
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-3xl p-5 shadow-sm flex items-center gap-4">
              <div className="p-3.5 bg-rose-50 text-rose-600 rounded-2xl">
                <XCircle className="w-6 h-6" />
              </div>
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Absent Today</div>
                <div className="text-2xl font-extrabold text-rose-600">{absentToday}</div>
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-3xl p-5 shadow-sm flex items-center gap-4">
              <div className="p-3.5 bg-amber-50 text-amber-600 rounded-2xl">
                <Clock className="w-6 h-6" />
              </div>
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Late Today</div>
                <div className="text-2xl font-extrabold text-amber-600">{lateToday}</div>
              </div>
            </div>
          </div>

          {/* Session Control + Countdown + Simulate Absence */}
          <div className="grid md:grid-cols-3 gap-5">
            {/* Card: Start Session */}
            <div className="bg-white border border-slate-200 rounded-3xl shadow-sm p-5 space-y-3">
              <div>
                <h2 className="text-base font-bold text-slate-800 flex items-center gap-2">
                  <PlayCircle className="w-4 h-4 text-indigo-600" /> Start Attendance Session
                </h2>
                <p className="text-[10px] text-slate-500 font-medium mt-0.5">Create a timed window for selfie attendance</p>
              </div>
              <form onSubmit={handleCreateSession} className="space-y-2">
                <div>
                  <label className="text-[10px] font-bold uppercase text-slate-400 tracking-wider">Class / Subject Name</label>
                  <input
                    type="text"
                    placeholder="e.g. Data Structures"
                    value={className}
                    onChange={(e) => setClassName(e.target.value)}
                    className="w-full p-2.5 text-xs rounded-xl font-semibold border bg-slate-50 focus:outline-none focus:ring-1 focus:ring-indigo-500 text-slate-800"
                    required
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold uppercase text-slate-400 tracking-wider">Attendance Window (seconds)</label>
                  <input
                    type="number"
                    min="1"
                    max="3600"
                    value={windowSeconds}
                    onChange={(e) => setWindowSeconds(parseInt(e.target.value) || 10)}
                    className="w-full p-2.5 text-xs rounded-xl font-semibold border bg-slate-50 focus:outline-none focus:ring-1 focus:ring-indigo-500 text-slate-800"
                  />
                </div>
                <button
                  type="submit"
                  disabled={sessionLoading}
                  className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl shadow-lg shadow-indigo-100 flex items-center justify-center gap-2 transition-all text-xs cursor-pointer"
                >
                  {sessionLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <><PlayCircle className="w-4 h-4" /> Start Session</>}
                </button>
              </form>
            </div>

            {/* Card: Live Countdown */}
            <div className={`border rounded-3xl shadow-sm p-5 flex flex-col items-center justify-center text-center ${
              activeSession && !activeSession.is_expired
                ? 'bg-gradient-to-br from-emerald-50 to-teal-50 border-emerald-200'
                : activeSession && activeSession.is_expired
                  ? 'bg-gradient-to-br from-rose-50 to-red-50 border-rose-200'
                  : 'bg-white border-slate-200'
            }`}>
              {activeSession ? (
                <>
                  <div className="text-[10px] font-bold uppercase tracking-widest text-slate-400 mb-1">Live Session</div>
                  <p className="text-sm font-bold text-slate-700 mb-2">{activeSession.class_name}</p>
                  {countdown > 0 ? (
                    <>
                      <div className="text-4xl font-extrabold font-mono text-emerald-600 tracking-tight mb-1">
                        {formatCountdown(countdown)}
                      </div>
                      <p className="text-[10px] font-semibold text-emerald-500 flex items-center gap-1">
                        <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse inline-block" />
                        Attendance closes in {formatCountdown(countdown)}
                      </p>

                      {/* Real-time student status */}
                      <div className="mt-3 flex gap-2 flex-wrap justify-center">
                        <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-amber-100 text-amber-700 border border-amber-200">
                          Waiting: {Math.max(0, setupsList.length - fullHistory.filter(h => h.date === todayStr).length)}
                        </span>
                        <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-emerald-100 text-emerald-700 border border-emerald-200">
                          Present: {fullHistory.filter(h => h.date === todayStr && h.status === 'present').length}
                        </span>
                        <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-sky-100 text-sky-700 border border-sky-200">
                          Late: {fullHistory.filter(h => h.date === todayStr && h.status === 'late').length}
                        </span>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="text-3xl font-extrabold text-rose-500 mb-1">00:00</div>
                      <p className="text-[10px] font-semibold text-rose-500 flex items-center gap-1">
                        <AlertCircle className="w-3 h-3" /> Session Expired
                      </p>
                    </>
                  )}
                </>
              ) : (
                <div className="text-slate-400">
                  <Timer className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                  <p className="text-xs font-medium">No active session</p>
                  <p className="text-[10px]">Start a session to enable auto-attendance</p>
                </div>
              )}
            </div>

            {/* Card: Simulate Absence */}
            <div className="bg-white border border-rose-200 rounded-3xl shadow-sm p-5 space-y-3">
              <div>
                <h2 className="text-base font-bold text-slate-800 flex items-center gap-2">
                  <Zap className="w-4 h-4 text-rose-500" /> Simulate Absence
                </h2>
                <p className="text-[10px] text-slate-500 font-medium mt-0.5">Admin testing — mark student absent instantly</p>
              </div>
              <div>
                <label className="text-[10px] font-bold uppercase text-slate-400 tracking-wider">Select Student</label>
                <select
                  value={simulateStudent}
                  onChange={(e) => setSimulateStudent(e.target.value)}
                  className="w-full p-2.5 text-xs rounded-xl font-semibold border bg-slate-50 focus:outline-none focus:ring-1 focus:ring-rose-500 text-slate-800"
                >
                  <option value="">-- Choose Student --</option>
                  {setupsList.map((s) => (
                    <option key={s._id} value={s.student_name}>
                      {s.student_name}
                    </option>
                  ))}
                </select>
              </div>
              <button
                onClick={handleSimulateAbsence}
                disabled={simulating}
                className="w-full py-2.5 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-xl shadow-lg shadow-rose-100 flex items-center justify-center gap-2 transition-all text-xs cursor-pointer"
              >
                {simulating ? <Loader2 className="w-4 h-4 animate-spin" /> : <><Zap className="w-4 h-4" /> Simulate Absence</>}
              </button>
            </div>
          </div>

          {/* Teacher Action Forms Grid */}
          <div className="grid md:grid-cols-3 gap-6">
            {/* Card 1: Setup Parent Info Form */}
            <div className="bg-white border border-slate-200 rounded-3xl shadow-sm p-6 space-y-4">
              <div>
                <h2 className="text-base font-bold text-slate-800 flex items-center gap-2">
                  <User className="w-4 h-4 text-indigo-600" /> Register Parent Info
                </h2>
                <p className="text-xs text-slate-500 font-medium font-sans">Add parent details for alerts</p>
              </div>
              
              <form onSubmit={handleSetupSubmit} className="space-y-3">
                <div>
                  <label className="text-[10px] font-bold uppercase text-slate-400 tracking-wider">Student Full Name</label>
                  <input
                    type="text"
                    placeholder="e.g. Rohit Kumar"
                    value={studentName}
                    onChange={(e) => setStudentName(e.target.value)}
                    className="w-full p-2.5 text-xs rounded-xl font-semibold border bg-slate-50 focus:outline-none focus:ring-1 focus:ring-indigo-500 text-slate-800"
                    required
                  />
                </div>

                <div>
                  <label className="text-[10px] font-bold uppercase text-slate-400 tracking-wider">Parent Full Name</label>
                  <input
                    type="text"
                    placeholder="e.g. Ramesh Kumar"
                    value={parentName}
                    onChange={(e) => setParentName(e.target.value)}
                    className="w-full p-2.5 text-xs rounded-xl font-semibold border bg-slate-50 focus:outline-none focus:ring-1 focus:ring-indigo-500 text-slate-800"
                  />
                </div>

                <div>
                  <label className="text-[10px] font-bold uppercase text-slate-400 tracking-wider">Parent Phone (India)</label>
                  <input
                    type="tel"
                    placeholder="e.g. +91970903630"
                    value={parentPhone}
                    onChange={(e) => setParentPhone(e.target.value)}
                    className="w-full p-2.5 text-xs rounded-xl font-semibold border bg-slate-50 focus:outline-none focus:ring-1 focus:ring-indigo-500 text-slate-800"
                    required
                  />
                </div>

                <div>
                  <label className="text-[10px] font-bold uppercase text-slate-400 tracking-wider">Parent Email</label>
                  <input
                    type="text"
                    placeholder="parent@example.com"
                    value={parentEmail}
                    onChange={(e) => setParentEmail(e.target.value)}
                    className="w-full p-2.5 text-xs rounded-xl font-semibold border bg-slate-50 focus:outline-none focus:ring-1 focus:ring-indigo-500 text-slate-800"
                  />
                </div>

                <button
                  type="submit"
                  disabled={formSaving}
                  className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl shadow-sm flex items-center justify-center gap-2 transition-all text-xs cursor-pointer"
                >
                  {formSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Save Setup Details'}
                </button>
              </form>
            </div>

            {/* Card 2: Manual Mark Form */}
            <div className="bg-white border border-slate-200 rounded-3xl shadow-sm p-6 space-y-4">
              <div>
                <h2 className="text-base font-bold text-slate-800 flex items-center gap-2">
                  <UserCheck className="w-4 h-4 text-indigo-600" /> Mark Attendance
                </h2>
                <p className="text-xs text-slate-500 font-medium font-sans">Directly override status & alert</p>
              </div>
              
              <form onSubmit={handleManualMarkSubmit} className="space-y-4">
                <div>
                  <label className="text-[10px] font-bold uppercase text-slate-400 tracking-wider">Select Student</label>
                  <select
                    value={manualStudent}
                    onChange={(e) => setManualStudent(e.target.value)}
                    className="w-full p-3 text-xs rounded-xl font-semibold border bg-slate-50 focus:outline-none focus:ring-1 focus:ring-indigo-500 text-slate-800"
                    required
                  >
                    <option value="">-- Choose Student --</option>
                    {setupsList.map((s) => (
                      <option key={s._id} value={s.student_name}>
                        {s.student_name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-[10px] font-bold uppercase text-slate-400 tracking-wider">Attendance Status</label>
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => setManualStatus('present')}
                      className={`py-3 text-xs font-bold rounded-xl border transition-all cursor-pointer ${
                        manualStatus === 'present'
                          ? 'border-emerald-600 bg-emerald-50 text-emerald-700 shadow-sm'
                          : 'border-slate-200 hover:border-slate-300 text-slate-500 bg-slate-50'
                      }`}
                    >
                      Present ✅
                    </button>
                    <button
                      type="button"
                      onClick={() => setManualStatus('absent')}
                      className={`py-3 text-xs font-bold rounded-xl border transition-all cursor-pointer ${
                        manualStatus === 'absent'
                          ? 'border-rose-600 bg-rose-50 text-rose-700 shadow-sm'
                          : 'border-slate-200 hover:border-slate-300 text-slate-500 bg-slate-50'
                      }`}
                    >
                      Absent ❌
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={manualMarking}
                  className="w-full py-3 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-xl shadow-lg flex items-center justify-center gap-2 transition-all text-xs cursor-pointer"
                >
                  {manualMarking ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Mark Attendance & Notify'}
                </button>
              </form>
            </div>

            {/* Card 3: SMS Gateway Configuration */}
            <div className="bg-white border border-slate-200 rounded-3xl shadow-sm p-6 space-y-4 flex flex-col justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-800 flex items-center gap-2">
                  <Settings className="w-4 h-4 text-indigo-600" /> SMS Gateway Settings
                </h2>
                <p className="text-xs text-slate-500 font-medium font-sans">Configure credentials for SMS parent alerts</p>
              </div>

              <form onSubmit={handleSaveSmsSettings} className="space-y-2">
                <div>
                  <label className="text-[9px] font-bold uppercase text-slate-400 tracking-wider">SMS Provider</label>
                  <select
                    value={smsProvider}
                    onChange={(e) => setSmsProvider(e.target.value)}
                    className="w-full p-2 text-xs rounded-xl font-semibold border bg-slate-50 focus:outline-none focus:ring-1 focus:ring-indigo-500 text-slate-800"
                  >
                    <option value="twilio">Twilio SMS</option>
                    <option value="msg91">MSG91 SMS</option>
                  </select>
                </div>

                <div>
                  <label className="text-[9px] font-bold uppercase text-slate-400 tracking-wider">
                    {smsProvider === 'twilio' ? 'Account SID' : 'Flow / Template ID'}
                  </label>
                  <input
                    type="text"
                    placeholder={smsProvider === 'twilio' ? 'ACxxxxxxxxxxxxxxxxxxxxxxxx' : 'Enter MSG91 Template ID'}
                    value={smsSid}
                    onChange={(e) => setSmsSid(e.target.value)}
                    className="w-full p-2 text-xs rounded-xl font-semibold border bg-slate-50 focus:outline-none focus:ring-1 focus:ring-indigo-500 text-slate-800"
                    required={smsProvider === 'twilio'}
                  />
                </div>

                <div>
                  <label className="text-[9px] font-bold uppercase text-slate-400 tracking-wider">
                    {smsProvider === 'twilio' ? 'Auth Token' : 'Authkey / API Key'}
                  </label>
                  <input
                    type="password"
                    placeholder={smsProvider === 'twilio' ? 'Enter Twilio Token' : 'Enter MSG91 Authkey'}
                    value={smsToken}
                    onChange={(e) => setSmsToken(e.target.value)}
                    className="w-full p-2 text-xs rounded-xl font-semibold border bg-slate-50 focus:outline-none focus:ring-1 focus:ring-indigo-500 text-slate-800"
                    required
                  />
                </div>

                <div>
                  <label className="text-[9px] font-bold uppercase text-slate-400 tracking-wider">
                    {smsProvider === 'twilio' ? 'Twilio Phone Number' : 'Sender ID'}
                  </label>
                  <input
                    type="text"
                    placeholder={smsProvider === 'twilio' ? 'e.g. +18554448888' : 'e.g. SENDER'}
                    value={smsFrom}
                    onChange={(e) => setSmsFrom(e.target.value)}
                    className="w-full p-2 text-xs rounded-xl font-semibold border bg-slate-50 focus:outline-none focus:ring-1 focus:ring-indigo-500 text-slate-800"
                    required
                  />
                </div>

                <button
                  type="submit"
                  disabled={smsLoading}
                  className="w-full py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-xl shadow-sm flex items-center justify-center gap-1.5 transition-all text-xs cursor-pointer"
                >
                  {smsLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : 'Save Config'}
                </button>
              </form>

              <hr className="border-slate-100 my-1" />

              <div className="space-y-2">
                <h3 className="text-xs font-bold text-slate-700 flex items-center gap-1"><Phone className="w-3 h-3 text-indigo-500" /> Send Test SMS</h3>
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Phone: +91970903630"
                    value={testPhone}
                    onChange={(e) => setTestPhone(e.target.value)}
                    className="flex-1 p-2 text-xs rounded-xl font-semibold border bg-slate-50 focus:outline-none focus:ring-1 focus:ring-indigo-500 text-slate-800"
                  />
                  <button
                    onClick={handleSendTestSms}
                    disabled={testLoading}
                    className="px-3 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold rounded-xl border border-indigo-200 transition-all text-xs cursor-pointer"
                  >
                    {testLoading ? <Loader2 className="w-3 h-3 animate-spin" /> : 'Send'}
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Tables section */}
          <div className="bg-white border border-slate-200 rounded-3xl shadow-sm overflow-hidden">
            {/* Tabs */}
            <div className="flex border-b border-slate-200 bg-slate-50/50">
              <button
                onClick={() => setActiveTableTab('history')}
                className={`flex-1 py-4 text-xs font-bold text-center border-b-2 transition-all cursor-pointer ${
                  activeTableTab === 'history'
                    ? 'border-indigo-600 text-indigo-700 bg-white'
                    : 'border-transparent text-slate-500 hover:text-slate-700'
                }`}
              >
                Attendance History ({fullHistory.length})
              </button>
              <button
                onClick={() => setActiveTableTab('notifications')}
                className={`flex-1 py-4 text-xs font-bold text-center border-b-2 transition-all cursor-pointer ${
                  activeTableTab === 'notifications'
                    ? 'border-indigo-600 text-indigo-700 bg-white'
                    : 'border-transparent text-slate-500 hover:text-slate-700'
                }`}
              >
                SMS Notifications ({notificationsList.length})
              </button>
              <button
                onClick={() => setActiveTableTab('setups')}
                className={`flex-1 py-4 text-xs font-bold text-center border-b-2 transition-all cursor-pointer ${
                  activeTableTab === 'setups'
                    ? 'border-indigo-600 text-indigo-700 bg-white'
                    : 'border-transparent text-slate-500 hover:text-slate-700'
                }`}
              >
                Parent Contact Setups ({setupsList.length})
              </button>
            </div>

            <div className="p-6">
              {activeTableTab === 'history' && (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 text-[10px] font-bold uppercase text-slate-400">
                        <th className="pb-3">Student Name</th>
                        <th className="pb-3">Parent Phone</th>
                        <th className="pb-3">Status</th>
                        <th className="pb-3">Confidence</th>
                        <th className="pb-3">GPS Location</th>
                        <th className="pb-3">Liveness</th>
                        <th className="pb-3">SMS Alert</th>
                        <th className="pb-3">Date &amp; Time</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-xs font-semibold text-slate-700">
                      {fullHistory.length === 0 ? (
                        <tr>
                          <td colSpan="8" className="text-center py-6 text-slate-400 font-medium">No attendance logs available.</td>
                        </tr>
                      ) : (
                        fullHistory.map((rec, index) => (
                          <tr key={index} className="hover:bg-slate-50/50">
                            <td className="py-3.5 font-semibold">{rec.student_name}</td>
                            <td className="py-3.5">{rec.parent_phone || 'N/A'}</td>
                            <td className="py-3.5">
                              <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                                rec.status === 'present'
                                  ? 'bg-emerald-100 text-emerald-700 border border-emerald-200'
                                  : rec.status === 'late'
                                    ? 'bg-amber-100 text-amber-700 border border-amber-200'
                                    : 'bg-rose-100 text-rose-700 border border-rose-200'
                              }`}>
                                {rec.status === 'present' ? 'Present' : rec.status === 'late' ? 'Late' : 'Absent'}
                              </span>
                            </td>
                            <td className="py-3.5 font-mono font-bold">
                              {rec.confidence ? `${Math.round(rec.confidence * 100)}%` : '—'}
                            </td>
                            <td className="py-3.5">
                              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                rec.gps_location === 'Inside Campus' ? 'bg-emerald-50 text-emerald-700 border border-emerald-100'
                                  : rec.gps_location === 'Outside Campus' ? 'bg-amber-50 text-amber-700 border border-amber-100'
                                  : 'bg-slate-100 text-slate-500 border border-slate-200'
                              }`}>
                                {rec.gps_location || 'N/A'}
                              </span>
                            </td>
                            <td className="py-3.5">
                              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                rec.liveness_passed || rec.liveness_result?.toLowerCase().includes('pass')
                                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-100'
                                  : rec.liveness_result?.toLowerCase().includes('fail')
                                    ? 'bg-rose-50 text-rose-700 border border-rose-100'
                                    : 'bg-slate-100 text-slate-500 border border-slate-200'
                              }`}>
                                {rec.liveness_result || (rec.liveness_passed ? 'Passed' : 'N/A')}
                              </span>
                            </td>
                            <td className="py-3.5">
                              {(() => {
                                const smsStatus = rec.sms_sent_status || rec.notification_status || 'not_applicable';
                                const cfg = {
                                  sent:           { cls: 'bg-emerald-100 text-emerald-700 border-emerald-200', label: '✓ Sent' },
                                  failed:         { cls: 'bg-rose-100 text-rose-700 border-rose-200',         label: '✗ Failed' },
                                  pending:        { cls: 'bg-sky-100 text-sky-700 border-sky-200',             label: '⏳ Pending' },
                                  simulated_sent: { cls: 'bg-violet-100 text-violet-700 border-violet-200',   label: '✓ Simulated' },
                                  not_applicable: { cls: 'bg-slate-100 text-slate-400 border-slate-200',      label: 'N/A' },
                                }[smsStatus] || { cls: 'bg-slate-100 text-slate-400 border-slate-200', label: smsStatus };
                                return (
                                  <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${cfg.cls}`}>
                                    {cfg.label}
                                  </span>
                                );
                              })()}
                            </td>
                            <td className="py-3.5 text-slate-400">
                              {rec.timestamp ? new Date(rec.timestamp).toLocaleString('en-IN') : (rec.date || 'N/A')}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              )}

              {activeTableTab === 'notifications' && (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 text-[10px] font-bold uppercase text-slate-400">
                        <th className="pb-3">Student</th>
                        <th className="pb-3">Parent Phone</th>
                        <th className="pb-3">Date</th>
                        <th className="pb-3">Status</th>
                        <th className="pb-3">SMS Status</th>
                        <th className="pb-3 min-w-[240px]">Message Sent</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-xs font-semibold text-slate-700">
                      {notificationsList.length === 0 ? (
                        <tr>
                          <td colSpan="6" className="text-center py-10 text-slate-400 font-medium">
                            <Phone className="w-8 h-8 mx-auto mb-2 text-slate-200" />
                            No SMS notifications yet. They appear when students are marked absent.
                          </td>
                        </tr>
                      ) : (
                        notificationsList.map((notif, index) => {
                          const smsStatus = notif.notification_status || notif.status || 'failed';
                          const smsCfg = {
                            sent:           { cls: 'bg-emerald-100 text-emerald-700 border-emerald-200', label: '✓ Sent via Twilio' },
                            failed:         { cls: 'bg-rose-100 text-rose-700 border-rose-200',         label: '✗ Failed' },
                            pending:        { cls: 'bg-sky-100 text-sky-700 border-sky-200',             label: '⏳ Pending' },
                            simulated_sent: { cls: 'bg-violet-100 text-violet-700 border-violet-200',   label: '✓ Simulated' },
                          }[smsStatus] || { cls: 'bg-slate-100 text-slate-400 border-slate-200', label: smsStatus };
                          return (
                            <tr key={index} className="hover:bg-rose-50/30 align-top">
                              <td className="py-3.5 font-semibold">{notif.student_name}</td>
                              <td className="py-3.5 font-mono">{notif.parent_phone || 'N/A'}</td>
                              <td className="py-3.5 text-slate-400">
                                {notif.date || (notif.timestamp ? new Date(notif.timestamp).toLocaleDateString('en-IN') : 'N/A')}
                              </td>
                              <td className="py-3.5">
                                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-700 border border-rose-200">
                                  {(notif.attendance_status || 'Absent').toUpperCase()}
                                </span>
                              </td>
                              <td className="py-3.5">
                                <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${smsCfg.cls}`}>
                                  {smsCfg.label}
                                </span>
                              </td>
                              <td className="py-3.5">
                                {notif.message ? (
                                  <pre className="whitespace-pre-wrap text-[10px] font-sans text-slate-600 bg-slate-50 border border-slate-100 rounded-lg p-2 leading-relaxed max-w-xs">
                                    {notif.message}
                                  </pre>
                                ) : <span className="text-slate-400">—</span>}
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              )}


              {activeTableTab === 'setups' && (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 text-[10px] font-bold uppercase text-slate-400">
                        <th className="pb-3">Student Name</th>
                        <th className="pb-3">Parent Name</th>
                        <th className="pb-3">Parent Phone</th>
                        <th className="pb-3">Parent Email</th>
                        <th className="pb-3">Setup Date</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-xs font-semibold text-slate-700">
                      {setupsList.length === 0 ? (
                        <tr>
                          <td colSpan="5" className="text-center py-6 text-slate-400 font-medium">No student-parent setup profiles found.</td>
                        </tr>
                      ) : (
                        setupsList.map((s, index) => (
                          <tr key={index} className="hover:bg-slate-50/50">
                            <td className="py-3.5 font-bold">{s.student_name}</td>
                            <td className="py-3.5">{s.parent_name}</td>
                            <td className="py-3.5">{s.parent_phone}</td>
                            <td className="py-3.5">{s.parent_email}</td>
                            <td className="py-3.5 text-slate-400">
                              {s.created_at ? new Date(s.created_at).toLocaleDateString('en-IN') : 'N/A'}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      ) : (
        /* ── Student view console ────────────────────────────────────────── */
        <div className="space-y-6">

          {/* Attendance Info Banner */}
          <div className="flex items-start gap-3 bg-indigo-50 border border-indigo-200 rounded-2xl px-5 py-4">
            <div className="p-2 rounded-xl bg-indigo-100 shrink-0">
              <Clock className="w-5 h-5 text-indigo-600" />
            </div>
            <div>
              <p className="text-sm font-extrabold text-indigo-700 uppercase tracking-wide">Selfie Face Verification</p>
              <p className="text-xs text-indigo-500 font-medium mt-0.5">
                Attendance can be marked anytime. Complete face verification within <strong>5 minutes</strong>.
              </p>
            </div>
          </div>

          {/* Tab Selection */}
          <div className="flex gap-2 p-1.5 bg-slate-100 border border-slate-200 rounded-2xl max-w-sm">
            <button
              onClick={() => handleStudentTabChange('mark')}
              className={`flex-1 py-2 text-xs font-extrabold rounded-xl transition-all cursor-pointer ${
                studentTab === 'mark'
                  ? 'bg-white text-indigo-700 shadow-sm border border-slate-200/40'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Mark Attendance
            </button>
            <button
              onClick={() => handleStudentTabChange('register')}
              className={`flex-1 py-2 text-xs font-extrabold rounded-xl transition-all cursor-pointer ${
                studentTab === 'register'
                  ? 'bg-white text-indigo-700 shadow-sm border border-slate-200/40'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Register Face
            </button>
          </div>

          <div className="grid lg:grid-cols-3 gap-6">
            {/* ── Left/Middle: Camera Viewport Panel ── */}
            <div className="lg:col-span-2 bg-white/80 backdrop-blur-sm border border-slate-200 rounded-3xl shadow-lg overflow-hidden flex flex-col">
              
              {/* Status Bar */}
              <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
                <div className="flex items-center gap-2 font-bold text-slate-700">
                  <Camera className="w-4 h-4 text-indigo-500" />
                  {studentTab === 'register' ? 'Student Face Registration' : 'Selfie Verification'}
                </div>
                {(isLive || regCamLive) && (
                  <span className="flex items-center gap-1.5 text-xs font-bold text-emerald-600 bg-emerald-50 px-3 py-1 rounded-full">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                    LIVE
                  </span>
                )}
              </div>

              {/* Viewport */}
              <div className="relative flex-1 min-h-[380px] bg-slate-950 flex items-center justify-center overflow-hidden">
                
                {/* IDLE */}
                {phase === 'idle' && !cameraError && !regCapturedImage && !regCamLive && (
                  <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="text-center space-y-4 px-8">
                    <div className="w-20 h-20 rounded-full bg-indigo-900/50 flex items-center justify-center mx-auto ring-4 ring-indigo-500/30">
                      <Camera className="w-8 h-8 text-indigo-300" />
                    </div>
                    <p className="text-slate-300 font-medium">Click <span className="text-indigo-400 font-bold">Open Camera</span> to start</p>
                    <p className="text-slate-500 text-xs">Grant camera permissions when prompted</p>
                  </motion.div>
                )}

                {/* CAMERA ERROR */}
                {cameraError && (
                  <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-center px-8 space-y-4">
                    <AlertTriangle className="w-12 h-12 text-amber-400 mx-auto" />
                    <p className="text-amber-300 font-semibold">Camera access denied or unavailable</p>
                    <p className="text-slate-400 text-xs">Please allow camera access in your browser settings and try again.</p>
                    <button onClick={studentTab === 'register' ? startRegCamera : startCamera} className="mt-2 px-5 py-2 bg-amber-500 hover:bg-amber-600 text-white font-semibold rounded-full text-sm transition cursor-pointer">
                      Retry
                    </button>
                  </motion.div>
                )}

                {/* STARTING */}
                {phase === 'starting' && (
                  <motion.div animate={{ opacity: [0.5, 1, 0.5] }} transition={{ repeat: Infinity, duration: 1.2 }} className="flex flex-col items-center gap-3 text-slate-400">
                    <Loader2 className="w-10 h-10 animate-spin text-indigo-400" />
                    <p>Initialising camera…</p>
                  </motion.div>
                )}

                {/* LIVE VIDEO FEED */}
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-500 ${isLive || regCamLive ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
                  style={{ transform: 'scaleX(-1)' }}
                />
                
                {/* hidden canvas for captures */}
                <canvas ref={canvasRef} className="hidden" />

                {/* Face Registration Captured Snapshot Preview */}
                {studentTab === 'register' && regCapturedImage && (
                  <div className="absolute inset-0 w-full h-full bg-slate-950 flex items-center justify-center">
                    <img src={regCapturedImage} alt="Reference Photo" className="max-h-full max-w-full object-contain" />
                    <span className="absolute top-3 left-3 bg-emerald-500/90 text-white text-[10px] font-bold px-2 py-0.5 rounded-md">Reference Photo Captured</span>
                  </div>
                )}

                {/* Bounding Box overlay for live verification */}
                {isLive && studentTab === 'mark' && livenessStep === 'none' && (
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                    <motion.div
                      animate={{ scale: [1, 1.02, 1] }}
                      transition={{ repeat: Infinity, duration: 2.5 }}
                      className="w-52 h-64 border-2 border-indigo-400/80 rounded-3xl relative"
                    >
                      {['top-0 left-0 border-t-2 border-l-2 rounded-tl-2xl -mt-0.5 -ml-0.5',
                        'top-0 right-0 border-t-2 border-r-2 rounded-tr-2xl -mt-0.5 -mr-0.5',
                        'bottom-0 left-0 border-b-2 border-l-2 rounded-bl-2xl -mb-0.5 -ml-0.5',
                        'bottom-0 right-0 border-b-2 border-r-2 rounded-br-2xl -mb-0.5 -mr-0.5'].map((cls, i) => (
                          <div key={i} className={`absolute w-4 h-4 border-indigo-400 ${cls}`} />
                        ))}
                      <motion.div
                        animate={{ y: [0, 256, 0] }}
                        transition={{ repeat: Infinity, duration: 3, ease: 'linear' }}
                        className="absolute top-0 left-0 w-full h-0.5 bg-indigo-400 shadow-[0_0_12px_3px_rgba(99,102,241,0.6)]"
                      />
                    </motion.div>
                  </div>
                )}

                {/* Face Guide overlay for registration camera */}
                {regCamLive && studentTab === 'register' && !regCapturedImage && (
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                    <motion.div
                      animate={{ scale: [1, 1.02, 1] }}
                      transition={{ repeat: Infinity, duration: 2.5 }}
                      className="w-52 h-64 border-2 border-emerald-400/80 rounded-3xl relative"
                    >
                      {['top-0 left-0 border-t-2 border-l-2 rounded-tl-2xl -mt-0.5 -ml-0.5',
                        'top-0 right-0 border-t-2 border-r-2 rounded-tr-2xl -mt-0.5 -mr-0.5',
                        'bottom-0 left-0 border-b-2 border-l-2 rounded-bl-2xl -mb-0.5 -ml-0.5',
                        'bottom-0 right-0 border-b-2 border-r-2 rounded-br-2xl -mb-0.5 -mr-0.5'].map((cls, i) => (
                          <div key={i} className={`absolute w-4 h-4 border-emerald-400 ${cls}`} />
                        ))}
                      <motion.div
                        animate={{ y: [0, 256, 0] }}
                        transition={{ repeat: Infinity, duration: 3, ease: 'linear' }}
                        className="absolute top-0 left-0 w-full h-0.5 bg-emerald-400 shadow-[0_0_12px_3px_rgba(52,211,153,0.6)]"
                      />
                    </motion.div>
                  </div>
                )}

                {/* Registration instruction banner */}
                {regCamLive && studentTab === 'register' && !regCapturedImage && (
                  <div className="absolute bottom-0 left-0 right-0 bg-slate-900/90 backdrop-blur-sm border-t border-slate-800 px-6 py-3">
                    <div className="flex items-center gap-3 text-emerald-300">
                      <UserCheck className="w-5 h-5 flex-shrink-0" />
                      <span className="font-semibold text-xs">Center your face in the frame · Look straight at the camera · Press <span className="text-white font-bold">Capture</span> when ready</span>
                    </div>
                  </div>
                )}

                {/* Liveness Challenge instructions step-by-step state machine */}
                {isLive && studentTab === 'mark' && livenessStep !== 'none' && (
                  <div className="absolute inset-0 bg-slate-950/70 flex flex-col items-center justify-center p-6 text-center z-10">
                    <div className="w-20 h-20 rounded-full border-4 border-indigo-500 bg-slate-900/90 flex items-center justify-center mb-4 text-3xl font-mono font-extrabold text-white">
                      {stepSeconds}
                    </div>
                    <p className="text-base font-extrabold text-white uppercase tracking-wider">
                      {livenessStep === 'baseline_countdown' ? 'Look straight at camera' : currentChallenge?.label}
                    </p>
                    <p className="text-xs text-indigo-300 font-semibold mt-1">
                      {livenessStep === 'baseline_countdown' ? 'Keep still, capturing baseline frame...' : currentChallenge?.hint}
                    </p>
                  </div>
                )}

                {/* Liveness hint cycle banner */}
                {isLive && studentTab === 'mark' && livenessStep === 'none' && (
                  <div className="absolute bottom-0 left-0 right-0 bg-slate-900/90 backdrop-blur-sm border-t border-slate-800 px-6 py-3">
                    <AnimatePresence mode="wait">
                      <motion.div
                        key={hintIdx}
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -8 }}
                        transition={{ duration: 0.3 }}
                        className="flex items-center gap-3 text-indigo-300"
                      >
                        {HINTS[hintIdx].icon}
                        <span className="font-semibold text-xs">{HINTS[hintIdx].text}</span>
                      </motion.div>
                    </AnimatePresence>

                  </div>
                )}

                {/* PROCESSING OVERLAY */}
                {isProcessing && (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="absolute inset-0 bg-slate-900/95 backdrop-blur-md flex flex-col items-center justify-center p-6 text-white z-25"
                  >
                    {capturedImage && (
                      <img src={capturedImage} alt="Captured frame" className="w-24 h-24 rounded-2xl object-cover ring-4 ring-indigo-500/50 mb-3 shadow-lg shadow-indigo-500/20" />
                    )}

                    <h3 className="text-lg font-bold tracking-tight mb-1">Verifying Identity</h3>
                    <div className="flex items-center gap-2 text-slate-400 text-xs font-semibold uppercase tracking-wider mb-6">
                      <Timer className="w-3.5 h-3.5 text-indigo-400 animate-pulse" />
                      <span>Elapsed Time: <span className="text-white font-bold font-mono">{elapsedTime}s</span></span>
                    </div>

                    <div className="w-full max-w-xs space-y-2.5">
                      {[
                        { id: 'capturing', label: 'Capturing baseline frame', icon: <Camera className="w-4 h-4" /> },
                        { id: 'liveness', label: 'Anti-spoofing & liveness check', icon: <Activity className="w-4 h-4" /> },
                        { id: 'matching', label: 'Facial embedding mapping', icon: <UserCheck className="w-4 h-4" /> },
                        { id: 'saving', label: 'MongoDB transaction save', icon: <Database className="w-4 h-4" /> },
                      ].map((s) => {
                        const status = stages[s.id];
                        return (
                          <div key={s.id} className={`flex items-center justify-between p-3 rounded-2xl border transition-all duration-300 ${status === 'active' ? 'bg-indigo-500/10 border-indigo-500/30 text-white font-medium' :
                            status === 'success' ? 'bg-emerald-500/5 border-emerald-500/20 text-emerald-400' :
                              'bg-slate-800/20 border-slate-700/30 text-slate-500'
                            }`}>
                            <div className="flex items-center gap-3">
                              <div className={`p-1.5 rounded-lg ${status === 'active' ? 'bg-indigo-500/20 text-indigo-300' :
                                status === 'success' ? 'bg-emerald-500/20 text-emerald-400' :
                                  'bg-slate-800 text-slate-600'
                                }`}>
                                {s.icon}
                              </div>
                              <span className="text-xs font-semibold">{s.label}</span>
                            </div>
                            <div>
                              {status === 'active' && <Loader2 className="w-4.5 h-4.5 animate-spin text-indigo-400" />}
                              {status === 'success' && <CheckCircle2 className="w-4.5 h-4.5 text-emerald-400" />}
                              {status === 'pending' && <div className="w-4.5 h-4.5 rounded-full border border-slate-700" />}
                              {status === 'failed' && <XCircle className="w-4.5 h-4.5 text-rose-500" />}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </motion.div>
                )}

                {phase === 'result' && result && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="absolute inset-0 bg-slate-950/95 backdrop-blur-sm flex flex-col items-center justify-center gap-3 p-6 overflow-y-auto text-white z-20"
                  >
                    {result.success === true ? (
                      <>
                        <motion.div
                          initial={{ scale: 0 }}
                          animate={{ scale: 1 }}
                          transition={{ type: 'spring', stiffness: 200, damping: 12 }}
                          className="w-14 h-14 rounded-full bg-emerald-500/20 ring-4 ring-emerald-400/40 flex items-center justify-center"
                        >
                          <CheckCircle2 className="w-7 h-7 text-emerald-400" />
                        </motion.div>
                        <div className="text-center space-y-0.5">
                          <h2 className="text-lg font-extrabold text-white">{result.name}</h2>
                          <p className="text-emerald-400 font-bold text-sm">{result.status.toUpperCase()}</p>
                        </div>

                        {/* Visual Gauges */}
                        <div className="flex gap-4 my-2">
                          <ConfidenceDial confidenceVal={result.confidence} />
                          
                          <div className="flex flex-col justify-center gap-1 bg-slate-900/40 p-3 rounded-2xl border border-slate-800/60 text-center w-24">
                            <span className={`mx-auto p-1.5 rounded-full ${
                              result.gps === 'Inside Campus' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-amber-500/20 text-amber-400'
                            }`}>
                              <Compass className="w-5 h-5 animate-pulse" />
                            </span>
                            <span className={`text-[10px] font-bold ${
                              result.gps === 'Inside Campus' ? 'text-emerald-400' : 'text-amber-400'
                            }`}>{result.gps}</span>
                            <span className="text-[8px] font-bold text-slate-500 uppercase tracking-wider">GPS Radius</span>
                          </div>
                        </div>

                        <div className="flex flex-wrap justify-center gap-2">
                          <span className="flex items-center gap-1 bg-slate-900 border border-slate-850 text-slate-300 text-[9px] font-semibold px-2.5 py-0.5 rounded-full">
                            <Calendar className="w-3 h-3" /> {result.date}
                          </span>
                          <span className="flex items-center gap-1 bg-slate-900 border border-slate-850 text-slate-350 text-[9px] font-semibold px-2.5 py-0.5 rounded-full">
                            <Clock className="w-3 h-3" /> {result.time}
                          </span>
                          <span className="flex items-center gap-1 bg-emerald-900/50 text-emerald-450 border border-emerald-800/40 text-[9px] font-bold px-2.5 py-0.5 rounded-full">
                            <ShieldCheck className="w-3 h-3" /> Liveness Passed
                          </span>
                        </div>

                        {result.timings && (
                          <div className="w-full max-w-xs p-3 bg-slate-900/50 border border-slate-800 rounded-2xl text-left space-y-1 shadow-inner">
                            <p className="text-[9px] font-bold uppercase tracking-wider text-indigo-400 flex items-center gap-1">
                              <Timer className="w-3.5 h-3.5 text-indigo-400 animate-pulse" /> Performance (Target &lt; 2.0s)
                            </p>
                            <div className="space-y-0.5 text-[10px] text-slate-400 font-mono">
                              <div className="flex justify-between border-b border-slate-800/40 pb-0.5">
                                <span>Decode Time:</span>
                                <span className="text-slate-300">{result.timings.decode_time}s</span>
                              </div>
                              <div className="flex justify-between border-b border-slate-800/40 pb-0.5">
                                <span>Liveness Time:</span>
                                <span className="text-slate-300">{result.timings.liveness_time}s</span>
                              </div>
                              <div className="flex justify-between border-b border-slate-800/40 pb-0.5">
                                <span>Face Comparison:</span>
                                <span className="text-slate-300">{result.timings.matching_time}s</span>
                              </div>
                              <div className="flex justify-between border-b border-slate-800/40 pb-0.5">
                                <span>DB Insertion:</span>
                                <span className="text-slate-300">{result.timings.db_time}s</span>
                              </div>
                            </div>
                            <div className="flex justify-between items-center pt-1 text-xs font-bold text-emerald-450 border-t border-slate-800/50">
                              <span>Total Verification:</span>
                              <span className="font-bold text-emerald-400">{result.timings.total_frontend}s</span>
                            </div>
                          </div>
                        )}

                        <p className="text-emerald-400 text-xs font-medium mt-1">{result.message}</p>
                      </>
                    ) : result.success === 'duplicate' ? (
                      /* ── Already Recorded Card ── */
                      <>
                        <motion.div
                          initial={{ scale: 0 }}
                          animate={{ scale: 1 }}
                          transition={{ type: 'spring', stiffness: 200, damping: 12 }}
                          className="w-14 h-14 rounded-full bg-amber-500/20 ring-4 ring-amber-400/40 flex items-center justify-center"
                        >
                          <AlertTriangle className="w-7 h-7 text-amber-400" />
                        </motion.div>
                        <div className="text-center space-y-0.5">
                          <h2 className="text-base font-extrabold text-amber-300">Attendance Already Recorded</h2>
                          <p className="text-slate-400 text-xs font-medium">Your attendance was already marked today</p>
                        </div>

                        <div className="w-full max-w-xs bg-slate-900/60 border border-amber-500/20 rounded-2xl p-4 space-y-2.5">
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-slate-400 font-semibold flex items-center gap-1.5"><User className="w-3 h-3" />Student</span>
                            <span className="text-white font-bold">{result.name}</span>
                          </div>
                          {result.roll !== 'N/A' && (
                            <div className="flex items-center justify-between text-xs">
                              <span className="text-slate-400 font-semibold flex items-center gap-1.5"><Database className="w-3 h-3" />Roll No.</span>
                              <span className="text-white font-bold font-mono">{result.roll}</span>
                            </div>
                          )}
                          {result.department !== 'N/A' && (
                            <div className="flex items-center justify-between text-xs">
                              <span className="text-slate-400 font-semibold flex items-center gap-1.5"><UserCheck className="w-3 h-3" />Department</span>
                              <span className="text-white font-bold">{result.department}</span>
                            </div>
                          )}
                          <div className="flex items-center justify-between text-xs border-t border-slate-800 pt-2">
                            <span className="text-slate-400 font-semibold flex items-center gap-1.5"><Calendar className="w-3 h-3" />Date</span>
                            <span className="text-white font-bold">{result.date}</span>
                          </div>
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-slate-400 font-semibold flex items-center gap-1.5"><Clock className="w-3 h-3" />Marked At</span>
                            <span className="text-amber-300 font-bold">{result.time}</span>
                          </div>
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-slate-400 font-semibold flex items-center gap-1.5"><CheckCircle2 className="w-3 h-3" />Status</span>
                            <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                              result.status === 'present' ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                                : result.status === 'late' ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                                : 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                            }`}>
                              {result.status.toUpperCase()}
                            </span>
                          </div>
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-slate-400 font-semibold flex items-center gap-1.5"><MapPin className="w-3 h-3" />GPS</span>
                            <span className="text-slate-300 font-semibold">{result.gps}</span>
                          </div>
                        </div>
                      </>
                    ) : (
                      <>
                        <motion.div
                          initial={{ scale: 0 }}
                          animate={{ scale: 1 }}
                          transition={{ type: 'spring', stiffness: 200, damping: 12 }}
                          className="w-16 h-16 rounded-full bg-rose-500/20 ring-4 ring-rose-400/40 flex items-center justify-center"
                        >
                          <XCircle className="w-8 h-8 text-rose-400" />
                        </motion.div>
                        <div className="text-center space-y-2">
                          <h2 className="text-lg font-bold text-white">
                            Verification Failed
                          </h2>
                          <p className="text-rose-300 text-xs font-bold uppercase tracking-wider">
                            Please Try Again
                          </p>
                          <p className="text-slate-300 text-xs max-w-xs">{result.message}</p>
                        </div>
                      </>
                    )}
                  </motion.div>
                )}
              </div>

              {/* Viewport Control Bar */}
              <div className="px-6 py-5 border-t border-slate-100 bg-white/60">
                {studentTab === 'register' ? (
                  // Registration Camera Actions
                  regCamLive && !regCapturedImage ? (
                    <button
                      onClick={captureRegPhoto}
                      className="w-full py-3.5 bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 text-white font-bold rounded-2xl shadow-lg flex items-center justify-center gap-2 transition-all cursor-pointer text-base"
                    >
                      <Camera className="w-5 h-5" /> 📸 Capture Reference Face
                    </button>
                  ) : regCapturedImage ? (
                    <div className="flex gap-3">
                      <button
                        onClick={retry}
                        className="flex-1 py-3.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-2xl flex items-center justify-center gap-2 transition-all cursor-pointer"
                      >
                        <RefreshCw className="w-5 h-5" /> Retake Photo
                      </button>
                      <span className="flex items-center gap-1.5 px-4 bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold rounded-2xl">
                        <CheckCircle2 className="w-4 h-4" /> Photo Ready
                      </span>
                    </div>
                  ) : (
                    <button
                      onClick={startRegCamera}
                      className="w-full py-3.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-2xl shadow-lg flex items-center justify-center gap-2 transition-all cursor-pointer text-base"
                    >
                      <Camera className="w-5 h-5" /> Open Webcam
                    </button>
                  )
                ) : (
                  isLive ? (
                    livenessStep === 'none' ? (
                      <motion.button
                        whileHover={{ scale: 1.02 }}
                        whileTap={{ scale: 0.97 }}
                        onClick={startVerification}
                        className="w-full py-3.5 bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 text-white font-bold rounded-2xl shadow-lg shadow-indigo-200 flex items-center justify-center gap-2 transition-all text-base cursor-pointer"
                      >
                        <ShieldCheck className="w-5 h-5 animate-pulse" /> Start Liveness Verification
                      </motion.button>
                    ) : (
                      <button
                        onClick={cancelLivenessFlow}
                        className="w-full py-3.5 bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold border border-rose-200 rounded-2xl flex items-center justify-center gap-2 transition-all cursor-pointer"
                      >
                        <XCircle className="w-5 h-5" /> Cancel Verification
                      </button>
                    )
                  ) : phase === 'idle' ? (
                    <button
                      onClick={startCamera}
                      className="w-full py-3.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold rounded-2xl border border-indigo-200 flex items-center justify-center gap-2 transition-all cursor-pointer"
                    >
                      <Camera className="w-5 h-5" /> Open Webcam
                    </button>
                  ) : phase === 'result' ? (
                    <button
                      onClick={retry}
                      className="w-full py-3.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-2xl flex items-center justify-center gap-2 transition-all cursor-pointer"
                    >
                      <RefreshCw className="w-5 h-5" /> Verify Again
                    </button>
                  ) : null
                )}
              </div>
            </div>

            {/* ── Right Column: Form Panel or Info Panel ── */}
            <div className="space-y-5">
              
              {/* If Register Face Tab, show Details Form */}
              {studentTab === 'register' ? (
                <div className="bg-white border border-slate-200 rounded-3xl shadow p-5 space-y-4">
                  <div>
                    <h3 className="font-bold text-slate-800 text-sm uppercase tracking-wide flex items-center gap-2">
                      <UserCheck className="w-4 h-4 text-indigo-500" /> Registration Details
                    </h3>
                    <p className="text-[10px] text-slate-500 mt-0.5">Provide your student details to link with face embedding</p>
                  </div>
                  <form onSubmit={handleRegisterFaceSubmit} className="space-y-3">
                    <div>
                      <label className="text-[9px] font-bold uppercase text-slate-400 tracking-wider">Full Name</label>
                      <input
                        type="text"
                        placeholder="e.g. Rohit Kumar"
                        value={regName}
                        onChange={(e) => setRegName(e.target.value)}
                        className="w-full p-2.5 text-xs rounded-xl font-semibold border bg-slate-50 focus:outline-none focus:ring-1 focus:ring-indigo-500 text-slate-800"
                        required
                      />
                    </div>
                    <div>
                      <label className="text-[9px] font-bold uppercase text-slate-400 tracking-wider">Roll Number</label>
                      <input
                        type="text"
                        placeholder="e.g. MC202305"
                        value={regRoll}
                        onChange={(e) => setRegRoll(e.target.value)}
                        className="w-full p-2.5 text-xs rounded-xl font-semibold border bg-slate-50 focus:outline-none focus:ring-1 focus:ring-indigo-500 text-slate-800"
                        required
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="text-[9px] font-bold uppercase text-slate-400 tracking-wider">Department</label>
                        <input
                          type="text"
                          placeholder="e.g. CSE"
                          value={regDept}
                          onChange={(e) => setRegDept(e.target.value)}
                          className="w-full p-2.5 text-xs rounded-xl font-semibold border bg-slate-50 focus:outline-none focus:ring-1 focus:ring-indigo-500 text-slate-800"
                          required
                        />
                      </div>
                      <div>
                        <label className="text-[9px] font-bold uppercase text-slate-400 tracking-wider">Semester</label>
                        <input
                          type="text"
                          placeholder="e.g. IV"
                          value={regSem}
                          onChange={(e) => setRegSem(e.target.value)}
                          className="w-full p-2.5 text-xs rounded-xl font-semibold border bg-slate-50 focus:outline-none focus:ring-1 focus:ring-indigo-500 text-slate-800"
                          required
                        />
                      </div>
                    </div>
                    <div>
                      <label className="text-[9px] font-bold uppercase text-slate-400 tracking-wider">Parent Full Name</label>
                      <input
                        type="text"
                        placeholder="e.g. Ramesh Kumar"
                        value={regParentName}
                        onChange={(e) => setRegParentName(e.target.value)}
                        className="w-full p-2.5 text-xs rounded-xl font-semibold border bg-slate-50 focus:outline-none focus:ring-1 focus:ring-indigo-500 text-slate-800"
                      />
                    </div>
                    <div>
                      <label className="text-[9px] font-bold uppercase text-slate-400 tracking-wider">Parent Mobile (Indian format)</label>
                      <input
                        type="tel"
                        placeholder="e.g. +91970903630"
                        value={regParentPhone}
                        onChange={(e) => setRegParentPhone(e.target.value)}
                        className="w-full p-2.5 text-xs rounded-xl font-semibold border bg-slate-50 focus:outline-none focus:ring-1 focus:ring-indigo-500 text-slate-800"
                        required
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={registering}
                      className="w-full py-3 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-xl shadow-lg flex items-center justify-center gap-2 transition-all text-xs cursor-pointer"
                    >
                      {registering ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Register Face & Student info'}
                    </button>
                  </form>
                </div>
              ) : (
                // GPS and instructions panel if Mark tab
                <>
                  {/* GPS Geolocation info */}
                  <div className="bg-white border border-slate-200 rounded-3xl shadow p-5 space-y-3">
                    <h3 className="font-bold text-slate-800 text-sm uppercase tracking-wide flex items-center gap-2">
                      <Compass className="w-4 h-4 text-indigo-500" /> Geolocation Radius
                    </h3>
                    
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-400 font-semibold">Allowed Center:</span>
                        <span className="text-slate-700 font-bold font-mono">18.7780° N, 84.0930° E</span>
                      </div>
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-400 font-semibold">Geofence Radius:</span>
                        <span className="text-slate-700 font-bold">200 meters</span>
                      </div>
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-400 font-semibold">GPS Status:</span>
                        <span className={`font-bold ${
                          gpsStatus === 'success' ? 'text-emerald-600' :
                            gpsStatus === 'retrieving' ? 'text-amber-500' : 'text-rose-500'
                        }`}>
                          {gpsStatus === 'success' && 'Connected'}
                          {gpsStatus === 'retrieving' && 'Locating...'}
                          {gpsStatus === 'failed' && 'GPS Error'}
                        </span>
                      </div>
                    </div>

                    {gpsStatus === 'success' && gpsCoords ? (
                      (() => {
                        const dist = getDistanceMeters(gpsCoords.lat, gpsCoords.lng, 18.7780, 84.0930);
                        const inside = dist <= 200;
                        return (
                          <div className={`p-3 rounded-2xl border text-xs font-semibold ${
                            inside ? 'bg-emerald-50 border-emerald-100 text-emerald-800' : 'bg-amber-50 border-amber-100 text-amber-900'
                          }`}>
                            <div className="flex items-center justify-between mb-1">
                              <span>Location Check:</span>
                              <span className={`px-2 py-0.5 rounded font-bold uppercase text-[9px] ${
                                inside ? 'bg-emerald-500 text-white' : 'bg-amber-500 text-white'
                              }`}>{inside ? 'Inside Campus' : 'Outside Campus'}</span>
                            </div>
                            <p className="text-[10px] text-slate-500">You are approx. <span className="font-bold text-slate-750">{Math.round(dist)}m</span> away from the campus center benchmark.</p>
                          </div>
                        );
                      })()
                    ) : (
                      <div className="p-3 bg-slate-50 border border-slate-200 rounded-2xl text-xs text-slate-500 flex items-center gap-2">
                        <MapPin className="w-4 h-4 text-indigo-500 animate-bounce" />
                        <span>Please enable GPS/location services for radius validation.</span>
                      </div>
                    )}
                  </div>

                  {/* ── Face Recognition Debug Panel ───────────────────── */}
                  <div className="bg-slate-900 border border-slate-700 rounded-3xl shadow-xl p-5 space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="font-bold text-white text-sm flex items-center gap-2">
                        <Bug className="w-4 h-4 text-violet-400" /> Face Debug Panel
                      </h3>
                      <button
                        onClick={() => fetchFaceDebugInfo(regRoll || '')}
                        disabled={loadingDebug}
                        className="flex items-center gap-1 px-2.5 py-1 bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-300 text-[10px] font-bold rounded-lg transition-all cursor-pointer"
                      >
                        {loadingDebug
                          ? <Loader2 className="w-3 h-3 animate-spin" />
                          : <RefreshCw className="w-3 h-3" />}
                        Refresh
                      </button>
                    </div>

                    {loadingDebug && !faceDebugInfo ? (
                      <div className="flex items-center gap-2 text-slate-400 text-xs">
                        <Loader2 className="w-3.5 h-3.5 animate-spin" /> Loading debug info…
                      </div>
                    ) : faceDebugInfo ? (
                      <div className="space-y-2">
                        {/* Face Found */}
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-slate-400 font-semibold flex items-center gap-1.5">
                            <Database className="w-3 h-3" /> Face in Database
                          </span>
                          <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                            faceDebugInfo.face_found
                              ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40'
                              : 'bg-rose-500/20 text-rose-400 border border-rose-500/40'
                          }`}>
                            {faceDebugInfo.face_found ? 'FOUND' : 'NOT FOUND'}
                          </span>
                        </div>

                        {/* Student Name */}
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-slate-400 font-semibold flex items-center gap-1.5">
                            <User className="w-3 h-3" /> Student Name
                          </span>
                          <span className="text-white font-bold text-[11px]">
                            {faceDebugInfo.student_name || '—'}
                          </span>
                        </div>

                        {/* Roll Number */}
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-slate-400 font-semibold flex items-center gap-1.5">
                            <ShieldCheck className="w-3 h-3" /> Roll Number
                          </span>
                          <span className="text-white font-bold text-[11px] font-mono">
                            {faceDebugInfo.roll_number || '—'}
                          </span>
                        </div>

                        {/* Registration Time */}
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-slate-400 font-semibold flex items-center gap-1.5">
                            <Clock className="w-3 h-3" /> Registration Time
                          </span>
                          <span className="text-white font-semibold text-[10px] text-right">
                            {(() => {
                              const regAt = faceDebugInfo.registered_at;
                              if (!regAt || regAt === 'Unknown') return '—';
                              try {
                                const d = new Date(regAt);
                                return d.toLocaleDateString(undefined, {
                                  day: '2-digit',
                                  month: '2-digit',
                                  year: 'numeric',
                                  hour: '2-digit',
                                  minute: '2-digit',
                                  second: '2-digit'
                                });
                              } catch {
                                return regAt;
                              }
                            })()}
                          </span>
                        </div>

                        {/* Encoding Dimensions */}
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-slate-400 font-semibold flex items-center gap-1.5">
                            <Zap className="w-3 h-3" /> Encoding Dims
                          </span>
                          <span className={`font-mono font-bold text-[11px] ${
                            faceDebugInfo.encoding_dimensions === 128
                              ? 'text-emerald-400'
                              : faceDebugInfo.encoding_dimensions
                                ? 'text-amber-400'
                                : 'text-slate-500'
                          }`}>
                            {faceDebugInfo.encoding_dimensions
                              ? `${faceDebugInfo.encoding_dimensions}-d`
                              : 'N/A'}
                          </span>
                        </div>

                        {/* Encoding Method */}
                        {faceDebugInfo.encoding_method && (
                          <div className="flex items-start justify-between text-xs gap-2">
                            <span className="text-slate-400 font-semibold shrink-0 flex items-center gap-1.5">
                              <ShieldCheck className="w-3 h-3" /> Method
                            </span>
                            <span className="text-slate-300 font-semibold text-[10px] text-right">
                              {faceDebugInfo.encoding_method}
                            </span>
                          </div>
                        )}

                        {/* Total Registered */}
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-slate-400 font-semibold flex items-center gap-1.5">
                            <Users className="w-3 h-3" /> Registered Students
                          </span>
                          <span className="text-indigo-400 font-bold font-mono text-[11px]">
                            {faceDebugInfo.total_registered_students}
                          </span>
                        </div>

                        {/* Last Verify Score */}
                        {lastVerifyScore && (
                          <>
                            <div className="border-t border-slate-700 pt-2 mt-1">
                              <p className="text-[9px] font-bold uppercase tracking-wider text-violet-400 mb-1.5 flex items-center gap-1">
                                <Activity className="w-3 h-3" /> Last Verification Attempt
                              </p>
                              <div className="flex items-center justify-between text-xs">
                                <span className="text-slate-400 font-semibold">Confidence Score</span>
                                <span className={`font-mono font-bold ${
                                  lastVerifyScore.confidence >= 85 ? 'text-emerald-400' :
                                  lastVerifyScore.confidence >= 50 ? 'text-amber-400' : 'text-rose-400'
                                }`}>
                                  {lastVerifyScore.confidence}%
                                </span>
                              </div>
                              <div className="w-full bg-slate-800 rounded-full h-1 mt-1.5">
                                <div
                                  className={`h-full rounded-full transition-all duration-500 ${
                                    lastVerifyScore.confidence >= 85 ? 'bg-emerald-500' :
                                    lastVerifyScore.confidence >= 50 ? 'bg-amber-400' : 'bg-rose-500'
                                  }`}
                                  style={{ width: `${Math.min(lastVerifyScore.confidence, 100)}%` }}
                                />
                              </div>
                            </div>
                          </>
                        )}

                        {/* Debug Notes */}
                        {faceDebugInfo.debug_notes && faceDebugInfo.debug_notes.length > 0 && (
                          <div className="border-t border-slate-700 pt-2 mt-1 space-y-1.5">
                            <p className="text-[9px] font-bold uppercase tracking-wider text-amber-400 flex items-center gap-1">
                              <Info className="w-3 h-3" /> Notes
                            </p>
                            {faceDebugInfo.debug_notes.map((note, i) => (
                              <p key={i} className="text-[10px] text-slate-400 leading-relaxed border-l-2 border-slate-600 pl-2">
                                {note}
                              </p>
                            ))}
                          </div>
                        )}

                        {/* Action: Re-register if dummy/not found */}
                        {!faceDebugInfo.face_found && (
                          <button
                            onClick={() => handleStudentTabChange('register')}
                            className="w-full mt-1 py-2 bg-violet-600 hover:bg-violet-700 text-white font-bold rounded-xl text-xs flex items-center justify-center gap-2 transition-all cursor-pointer"
                          >
                            <Camera className="w-3.5 h-3.5" /> Register Face Now
                          </button>
                        )}
                      </div>
                    ) : (
                      <div className="flex items-center gap-2 text-slate-500 text-xs">
                        <Info className="w-3.5 h-3.5" /> Enter your roll number above and click Refresh to check registration status.
                      </div>
                    )}
                  </div>

                  {/* Attendance Verification Info Card */}
                  <div className="border rounded-3xl shadow p-5 flex items-start gap-3 bg-indigo-50 border-indigo-100">
                    <div className="p-2 rounded-xl shrink-0 bg-indigo-100">
                      <Clock className="w-4 h-4 text-indigo-600" />
                    </div>
                    <div>
                      <p className="text-xs font-extrabold uppercase tracking-wide text-indigo-700">
                        ✓ Verification Info
                      </p>
                      <p className="text-[10px] font-semibold mt-0.5 text-indigo-500">
                        Attendance can be marked anytime.<br />
                        Complete face verification within <strong>5 minutes</strong>.
                      </p>
                    </div>
                  </div>

                  {/* Countdown Timer Card */}
                  <div className="bg-white border border-slate-200 rounded-3xl shadow p-5 text-center">
                    <h3 className="font-bold text-slate-800 mb-3 flex items-center justify-center gap-2 text-sm uppercase tracking-wide">
                      <Clock className="w-4 h-4 text-indigo-500" /> Attendance Verification Time Remaining
                    </h3>

                    <div className="flex flex-col items-center justify-center py-3">
                      {verifyCountdownActive ? (
                        <>
                          <span className={`text-5xl font-extrabold font-mono tracking-tight transition-all duration-300 ${
                            verifyCountdown > 120 ? 'text-indigo-600' :
                            verifyCountdown > 60  ? 'text-amber-500' :
                            verifyCountdown > 30  ? 'text-orange-500' :
                            'text-rose-500 animate-pulse'
                          }`}>
                            {formatVerifyTimer(verifyCountdown)}
                          </span>
                          <span className="text-slate-400 text-xs font-semibold mt-1">minutes remaining</span>

                          {/* Progress bar */}
                          <div className="w-full mt-3 bg-slate-100 rounded-full h-1.5 overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all duration-1000 ${
                                verifyCountdown > 120 ? 'bg-indigo-500' :
                                verifyCountdown > 60  ? 'bg-amber-400' :
                                verifyCountdown > 30  ? 'bg-orange-400' :
                                'bg-rose-500'
                              }`}
                              style={{ width: `${(verifyCountdown / 300) * 100}%` }}
                            />
                          </div>
                        </>
                      ) : (
                        <span className="text-3xl font-extrabold font-mono text-slate-400">
                          {attendanceStatus === 'Present' ? '✓ Verified' :
                           attendanceStatus === 'Absent'  ? '00:00' : '05:00'}
                        </span>
                      )}

                      {/* Milestones */}
                      <div className="flex items-center gap-2 mt-4 text-[10px] font-bold text-slate-400">
                        <span className={verifyCountdownActive && verifyCountdown >= 270 ? 'text-indigo-600 font-extrabold' : ''}>05:00</span>
                        <span>→</span>
                        <span className={verifyCountdownActive && verifyCountdown <= 180 && verifyCountdown > 120 ? 'text-amber-500 font-extrabold' : ''}>03:00</span>
                        <span>→</span>
                        <span className={verifyCountdownActive && verifyCountdown <= 60 && verifyCountdown > 30 ? 'text-orange-500 font-extrabold' : ''}>01:00</span>
                        <span>→</span>
                        <span className={verifyCountdownActive && verifyCountdown <= 30 ? 'text-rose-500 font-extrabold' : ''}>00:30</span>
                        <span>→</span>
                        <span className={!verifyCountdownActive && attendanceStatus === 'Absent' ? 'text-rose-600 font-extrabold' : ''}>00:00</span>
                      </div>
                    </div>
                  </div>

                  {/* Attendance Status Card */}
                  <div className="bg-white border border-slate-200 rounded-3xl shadow p-5">
                    <h3 className="font-bold text-slate-800 mb-3 flex items-center gap-2 text-sm uppercase tracking-wide">
                      <UserCheck className="w-4 h-4 text-indigo-500" /> Attendance Status
                    </h3>
                    
                    <div className="mt-2">
                      {attendanceStatus === 'Present' && (
                        <div className="flex items-center gap-4 bg-emerald-50 border border-emerald-100 rounded-2xl p-4 text-emerald-800">
                          <div className="w-10 h-10 rounded-full bg-emerald-500/25 flex items-center justify-center shrink-0">
                            <CheckCircle2 className="w-6 h-6 text-emerald-600" />
                          </div>
                          <div>
                            <p className="font-extrabold text-sm uppercase tracking-wider">Present</p>
                            <p className="text-[10px] text-emerald-600 font-medium">Verified in {verificationTime}</p>
                          </div>
                        </div>
                      )}

                      {attendanceStatus === 'Absent' && (
                        <div className="flex items-center gap-4 bg-rose-50 border border-rose-100 rounded-2xl p-4 text-rose-800">
                          <div className="w-10 h-10 rounded-full bg-rose-500/25 flex items-center justify-center shrink-0">
                            <XCircle className="w-6 h-6 text-rose-600" />
                          </div>
                          <div>
                            <p className="font-extrabold text-sm uppercase tracking-wider">Absent</p>
                            <p className="text-[10px] text-rose-600 font-medium">
                              {verificationTime === 'Timeout'
                                ? 'Verification Timed Out'
                                : 'Verification Failed'}
                            </p>
                          </div>
                        </div>
                      )}

                      {attendanceStatus === 'Verification Pending' && (
                        <div className="flex items-center gap-4 bg-slate-50 border border-slate-200 rounded-2xl p-4 text-slate-700">
                          <div className="w-10 h-10 rounded-full bg-slate-200 flex items-center justify-center shrink-0 animate-pulse">
                            <Loader2 className="w-5 h-5 text-slate-500 animate-spin" />
                          </div>
                          <div>
                            <p className="font-extrabold text-sm uppercase tracking-wider">Verification Pending</p>
                            <p className="text-[10px] text-slate-500 font-medium">Please stand in front of webcam</p>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </>
              )}

              {/* Attendance History Table */}
              {studentTab === 'mark' && (
                <div className="bg-white/80 backdrop-blur-sm border border-slate-200 rounded-3xl shadow p-5">
                  <h3 className="font-bold text-slate-800 mb-4 flex items-center gap-2 text-sm uppercase tracking-wide">
                    <UserCheck className="w-4 h-4 text-emerald-500" /> Attendance History
                  </h3>
                  {history.length === 0 ? (
                    <p className="text-slate-400 text-xs text-center py-6">No records yet today.</p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-[11px]">
                        <thead>
                          <tr className="border-b border-slate-150 text-slate-400 font-bold uppercase tracking-wider">
                            <th className="py-2 font-bold">Student</th>
                            <th className="py-2 font-bold">Date & Time</th>
                            <th className="py-2 font-bold">Status</th>
                            <th className="py-2 font-bold">Verification Time</th>
                          </tr>
                        </thead>
                        <tbody>
                          {history.map((rec) => (
                            <tr key={rec.id} className="hover:bg-slate-50/50 border-b border-slate-100/50">
                              <td className="py-2.5 font-bold text-slate-800">{rec.name}</td>
                              <td className="py-2.5 text-slate-500">
                                {rec.date} <span className="text-[9px] text-slate-400 ml-1">{rec.time}</span>
                              </td>
                              <td className="py-2.5">
                                <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold ${
                                  rec.status.toLowerCase() === 'present' ? 'bg-emerald-100 text-emerald-700' :
                                  rec.status.toLowerCase() === 'late' ? 'bg-amber-100 text-amber-700' :
                                  'bg-rose-100 text-rose-700'
                                }`}>
                                  {rec.status}
                                </span>
                              </td>
                              <td className="py-2.5 text-slate-500 font-mono font-bold">
                                {rec.verification_time || 'N/A'}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Attendance;
