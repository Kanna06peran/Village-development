
import React, { useState, useEffect, useRef, useMemo } from 'react';
import { 
  AppState, 
  User, 
  Complaint, 
  ComplaintType,
  PriorityLevel,
  ComplaintHistory
} from './types';
import { 
  COMPLAINT_CATEGORIES, 
  ESSENTIAL_SERVICES,
  STATUS_COLORS 
} from './constants';
import { storage, auth, db } from './services/storage';
import { onAuthStateChanged } from 'firebase/auth';
import { collection, query, onSnapshot, orderBy, where } from 'firebase/firestore';
import { GoogleGenAI, Modality } from "@google/genai";
import Layout from './components/Layout';
import { 
  StreetLightForm, 
  SolidWasteForm, 
  AmbulanceForm, 
  GeneralForm 
} from './components/ComplaintForms';
import { 
  LogOut, 
  User as UserIcon, 
  ChevronRight,
  AlertCircle,
  Home,
  MessageCircle,
  ClipboardList,
  CheckCircle2,
  Inbox,
  Activity,
  Send,
  Building2,
  Loader2,
  Sparkles,
  PhoneCall,
  MicOff,
  Headphones,
  ShieldCheck,
  Fingerprint,
  Camera,
  LayoutDashboard,
  ShieldHalf,
  ListFilter,
  Users,
  ExternalLink,
  MapPin,
  Clock3,
  Globe,
  Settings,
  ArrowRight,
  Megaphone,
  Mic,
  UserCheck,
  Volume2,
  Languages,
  CheckCircle,
  ShieldAlert,
  Search,
  Filter,
  X,
  SlidersHorizontal,
  History,
  Info,
  BarChart3,
  TrendingUp,
  Award,
  Lightbulb as BulbIcon,
  CalendarDays,
  Upload,
  Image as ImageIcon,
  ArrowLeft
} from 'lucide-react';

// --- Helper for TTS ---
const decode = (base64: string) => {
  const binaryString = atob(base64);
  const bytes = new Uint8Array(binaryString.length);
  for (let i = 0; i < binaryString.length; i++) bytes[i] = binaryString.charCodeAt(i);
  return bytes;
};

// --- Helper for Image Compression ---
const compressImage = async (base64Str: string): Promise<string> => {
  return new Promise((resolve) => {
    const img = new Image();
    img.src = base64Str;
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const MAX_WIDTH = 1024;
      const MAX_HEIGHT = 1024;
      let width = img.width;
      let height = img.height;

      if (width > height) {
        if (width > MAX_WIDTH) {
          height *= MAX_WIDTH / width;
          width = MAX_WIDTH;
        }
      } else {
        if (height > MAX_HEIGHT) {
          width *= MAX_HEIGHT / height;
          height = MAX_HEIGHT;
        }
      }
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      ctx?.drawImage(img, 0, 0, width, height);
      resolve(canvas.toDataURL('image/jpeg', 0.6));
    };
  });
};

const speakText = async (text: string): Promise<void> => {
  if (!text) return;
  try {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash-preview-tts",
      contents: [{ parts: [{ text: text }] }],
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
          voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } },
        },
      },
    });
    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (base64Audio) {
      const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
      const bytes = decode(base64Audio);
      const dataInt16 = new Int16Array(bytes.buffer);
      const buffer = audioContext.createBuffer(1, dataInt16.length, 24000);
      const channelData = buffer.getChannelData(0);
      for (let i = 0; i < dataInt16.length; i++) channelData[i] = dataInt16[i] / 32768.0;
      const source = audioContext.createBufferSource();
      source.buffer = buffer;
      source.connect(audioContext.destination);
      source.start();
    }
  } catch (err) {
    const ut = new SpeechSynthesisUtterance(text);
    if (/[^\x00-\x7F]/.test(text)) ut.lang = 'ta-IN';
    window.speechSynthesis.speak(ut);
  }
};

const SuccessModal = ({ complaint, onClose }: { complaint: Complaint; onClose: () => void }) => (
  <div className="fixed inset-0 z-[200] bg-black/80 backdrop-blur-xl flex items-center justify-center p-6">
    <div className="bg-white w-full max-w-sm rounded-[2rem] p-8 text-center animate-slide-up border-2 border-emerald-500 shadow-2xl">
      <div className="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto mb-4">
        <CheckCircle2 className="w-10 h-10" />
      </div>
      <h2 className="text-2xl font-bold text-slate-900 mb-1">Submitted!</h2>
      <p className="text-sm font-bold text-emerald-600 mb-6 uppercase tracking-widest">ID: {complaint.registrationId}</p>
      <button onClick={onClose} className="w-full bg-emerald-600 text-white py-4 rounded-xl font-bold text-base uppercase shadow-lg">Close</button>
    </div>
  </div>
);

const ResolutionUpdateModal = ({ 
  complaint, 
  newStatus, 
  onClose, 
  onConfirm 
}: { 
  complaint: Complaint; 
  newStatus: 'In Progress' | 'Resolved'; 
  onClose: () => void; 
  onConfirm: (note: string) => void;
}) => {
  const [note, setNote] = useState('');
  
  return (
    <div className="fixed inset-0 z-[300] bg-black/80 backdrop-blur-xl flex items-center justify-center p-6">
      <div className="bg-white w-full max-w-sm rounded-[2.5rem] p-8 animate-slide-up border-2 border-indigo-100 shadow-2xl">
        <h2 className="text-2xl font-black text-slate-900 mb-2 tracking-tight">Status Update</h2>
        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-6">Transitioning to: <span className="text-indigo-600">{newStatus}</span></p>
        
        <div className="space-y-4 mb-8">
          <label className="text-[10px] font-black text-slate-400 uppercase tracking-wide ml-1">Officer Progress Note</label>
          <textarea 
            className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl p-4 font-semibold text-sm outline-none focus:border-indigo-600 min-h-[120px]"
            placeholder={newStatus === 'In Progress' ? "E.g. Sanitation team dispatched to site..." : "E.g. Repairs completed and verified by supervisor..."}
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </div>

        <div className="flex space-x-3">
          <button onClick={onClose} className="flex-1 py-4 bg-slate-100 text-slate-600 rounded-2xl font-black uppercase text-xs">Cancel</button>
          <button 
            disabled={!note.trim()} 
            onClick={() => onConfirm(note)} 
            className="flex-1 py-4 bg-indigo-600 text-white rounded-2xl font-black uppercase text-xs shadow-lg disabled:opacity-50"
          >
            Update
          </button>
        </div>
      </div>
    </div>
  );
};

const App: React.FC = () => {
  const [screen, setScreen] = useState<AppState>('SPLASH');
  const [portalMode, setPortalMode] = useState<'Resident' | 'Officer' | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [activeForm, setActiveForm] = useState<ComplaintType | null>(null);
  const [justSubmittedComplaint, setJustSubmittedComplaint] = useState<Complaint | null>(null);
  const [loading, setLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  
  // Resolution Modal State
  const [resolutionModal, setResolutionModal] = useState<{ complaint: Complaint, newStatus: 'In Progress' | 'Resolved' } | null>(null);

  // Data States
  const [userComplaints, setUserComplaints] = useState<Complaint[]>([]);
  const [allComplaints, setAllComplaints] = useState<Complaint[]>([]);
  const [pendingVerifications, setPendingVerifications] = useState<User[]>([]);

  // Stats & AI Insights State
  const [aiInsights, setAiInsights] = useState<string | null>(null);
  const [isGeneratingInsights, setIsGeneratingInsights] = useState(false);

  // Officer Filter States
  const [officerSearchTerm, setOfficerSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string | null>(null);
  const [priorityFilter, setPriorityFilter] = useState<string | null>(null);
  const [typeFilter, setTypeFilter] = useState<string | null>(null);
  const [officerStartDate, setOfficerStartDate] = useState<string>('');
  const [officerEndDate, setOfficerEndDate] = useState<string>('');
  const [showFilterDrawer, setShowFilterDrawer] = useState(false);

  // Verification Form State
  const [verificationData, setVerificationData] = useState({ idType: 'Aadhaar', idNumber: '', idPhoto: '' });
  const [isVerifyingPhoto, setIsVerifyingPhoto] = useState(false);

  // Advisor State
  const [schemeQuery, setSchemeQuery] = useState('');
  const [schemeChat, setSchemeChat] = useState<{ role: 'user' | 'ai', text: string }[]>([]);
  const [aiWorking, setAiWorking] = useState(false);
  const [inputLanguage, setInputLanguage] = useState<'en-IN' | 'ta-IN'>('ta-IN');
  const [isListening, setIsListening] = useState(false);
  const recognitionRef = useRef<any>(null);

  // Portal Detection & Session Logic
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (fbUser) {
        const profile = await storage.getUserProfile(fbUser.uid);
        setUser(profile);
        if (profile?.isAdmin) {
          setPortalMode('Officer');
          setScreen('ADMIN');
        } else {
          setPortalMode('Resident');
          setScreen('HOME');
        }
      } else {
        setUser(null);
        setPortalMode(null);
        setScreen('SPLASH');
      }
    });
    return unsub;
  }, []);

  // Real-time listener for user complaints
  useEffect(() => {
    if (user?.id && (screen === 'TRACKING' || screen === 'VILLAGE_STATS')) {
      const q = query(collection(db, "complaints"), where("userId", "==", user.id), orderBy("timestamp", "desc"));
      return onSnapshot(q, (snapshot) => {
        setUserComplaints(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Complaint)));
      });
    }
  }, [user, screen]);

  // Real-time listener for all complaints (Officer)
  useEffect(() => {
    if (user?.isAdmin && ['ADMIN', 'ADMIN_REPORTS', 'VILLAGE_STATS'].includes(screen)) {
      const q = query(collection(db, "complaints"), orderBy("timestamp", "desc"));
      return onSnapshot(q, (snapshot) => {
        setAllComplaints(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Complaint)));
      });
    }
  }, [user, screen]);

  // Real-time listener for Verifications (Officer)
  useEffect(() => {
    if (user?.isAdmin && screen === 'ADMIN_VERIFY') {
      const q = query(collection(db, "users"), where("verificationStatus", "==", "Pending"));
      return onSnapshot(q, (snapshot) => {
        setPendingVerifications(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as User)));
      });
    }
  }, [user, screen]);

  // Filtering Logic for Officer Worklist
  const filteredComplaints = useMemo(() => {
    const startTs = officerStartDate ? new Date(officerStartDate).setHours(0, 0, 0, 0) : null;
    const endTs = officerEndDate ? new Date(officerEndDate).setHours(23, 59, 59, 999) : null;

    return allComplaints.filter(c => {
      const searchStr = (c.registrationId + (c.userName || '') + (c.data?.description || '') + c.type).toLowerCase();
      const matchesSearch = officerSearchTerm === '' || searchStr.includes(officerSearchTerm.toLowerCase());
      const matchesStatus = !statusFilter || c.status === statusFilter;
      const matchesPriority = !priorityFilter || c.priority === priorityFilter;
      const matchesType = !typeFilter || c.type === typeFilter;
      const matchesDate = (!startTs || c.timestamp >= startTs) && (!endTs || c.timestamp <= endTs);
      
      return matchesSearch && matchesStatus && matchesPriority && matchesType && matchesDate;
    });
  }, [allComplaints, officerSearchTerm, statusFilter, priorityFilter, typeFilter, officerStartDate, officerEndDate]);

  // Development Statistics Calculations
  const devStats = useMemo(() => {
    const total = allComplaints.length;
    const resolved = allComplaints.filter(c => c.status === 'Resolved').length;
    const pending = allComplaints.filter(c => c.status === 'Pending').length;
    const progress = allComplaints.filter(c => c.status === 'In Progress').length;
    
    const resolutionRate = total > 0 ? Math.round((resolved / total) * 100) : 0;
    
    const byCategory = COMPLAINT_CATEGORIES.map(cat => ({
      title: cat.title,
      count: allComplaints.filter(c => c.type === cat.id).length,
      color: cat.color
    }));

    return { total, resolved, pending, progress, resolutionRate, byCategory };
  }, [allComplaints]);

  const generateLeadershipInsights = async () => {
    setIsGeneratingInsights(true);
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      const statsSummary = `Total Complaints: ${devStats.total}, Resolved: ${devStats.resolved}, Pending: ${devStats.pending}. 
      Top categories: ${devStats.byCategory.map(c => `${c.title}: ${c.count}`).join(', ')}.`;
      
      const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: `Analyze these village service statistics and provide 3 high-level strategic recommendations for the Panchayat leader to improve village development and citizen satisfaction. Keep it professional and actionable. 
        Summary: ${statsSummary}`,
        config: {
          systemInstruction: "You are a Senior Rural Development Strategist. Provide concise, data-driven advice for village leaders. Focus on infrastructure, public health, and digital governance."
        }
      });
      setAiInsights(response.text);
    } catch (err) {
      setAiInsights("Unable to generate insights at this time.");
    } finally {
      setIsGeneratingInsights(false);
    }
  };

  const handleSubmission = async (data: any, photo?: string, priority?: PriorityLevel, location?: { lat: number, lng: number }) => {
    setLoading(true);
    try {
      const result = await storage.saveComplaint({ 
        type: activeForm!, 
        data, 
        photo, 
        priority, 
        latitude: location?.lat, 
        longitude: location?.lng 
      });
      setJustSubmittedComplaint(result);
      setScreen('HOME');
    } catch (err: any) { alert(err.message); }
    finally { setLoading(false); }
  };

  const handleVerificationSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (!verificationData.idPhoto) {
      alert("Please upload or capture a photo of your identity document.");
      return;
    }
    setLoading(true);
    try {
      await storage.updateVerification(user.id, verificationData);
      const updatedUser = await storage.getUserProfile(user.id);
      setUser(updatedUser);
      setScreen('HOME');
      alert("Verification document submitted successfully. Officers will review it soon.");
    } catch (err: any) { alert(err.message); }
    finally { setLoading(false); }
  };

  const handleVerificationPhotoSelection = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f) {
      setIsVerifyingPhoto(true);
      const r = new FileReader();
      r.onloadend = async () => {
        const base64 = r.result as string;
        try {
          const compressed = await compressImage(base64);
          setVerificationData({...verificationData, idPhoto: compressed});
        } catch (err) {
          console.error("Compression failed", err);
          setVerificationData({...verificationData, idPhoto: base64});
        } finally {
          setIsVerifyingPhoto(false);
        }
      };
      r.readAsDataURL(f);
    }
  };

  const handleApproveResident = async (residentId: string) => {
    setLoading(true);
    try {
      await storage.verifyResident(residentId);
      alert("Resident verified successfully.");
    } catch (err: any) { alert(err.message); }
    finally { setLoading(false); }
  };

  const handleUpdateComplaintStatus = async (complaintId: string, status: 'In Progress' | 'Resolved', note: string) => {
    setLoading(true);
    try {
      await storage.updateComplaintStatus(complaintId, status, { 
        officerName: user?.name || "Village Officer", 
        officerContact: user?.mobile || "7777777777", 
        estimatedTime: status === 'In Progress' ? "24-48 Hours" : "Completed",
        note: note
      });
      setResolutionModal(null);
    } catch (err: any) { alert(err.message); }
    finally { setLoading(false); }
  };

  const handleLogin = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    setAuthError(null);
    const form = e.currentTarget;
    try {
      await storage.signIn(form.email.value, form.password.value);
    } catch (err: any) { setAuthError(err.message); }
    finally { setLoading(false); }
  };

  const handleRegister = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    setAuthError(null);
    const form = e.currentTarget;
    try {
      await storage.signUp(form.email.value, form.password.value, { name: form.username.value });
    } catch (err: any) { setAuthError(err.message); }
    finally { setLoading(false); }
  };

  const handleLogoutAction = async () => {
    setLoading(true);
    try { 
      await storage.signOut();
      setUser(null);
      setPortalMode(null);
      setScreen('SPLASH');
    } catch (err: any) { alert(err.message); } 
    finally { setLoading(false); }
  };

  const handleSendQuery = async (queryText: string) => {
    if (!queryText.trim()) return;
    setSchemeChat(p => [...p, { role: 'user', text: queryText }]);
    setAiWorking(true);
    setSchemeQuery('');
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      const res = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: queryText,
        config: {
          systemInstruction: "You are a Village Knowledge Expert. You help residents understand government schemes, bank loans, and primary services. Respond in the user's language (Tamil/English). Be concise."
        }
      });
      setSchemeChat(p => [...p, { role: 'ai', text: res.text || 'Error.' }]);
    } catch (err) {
      setSchemeChat(p => [...p, { role: 'ai', text: "Service unavailable." }]);
    } finally { setAiWorking(false); }
  };

  const toggleAdvisorVoice = () => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) return;
    if (isListening) { recognitionRef.current?.stop(); setIsListening(false); } else {
      const recognition = new SpeechRecognition();
      recognition.lang = inputLanguage;
      recognition.onstart = () => setIsListening(true);
      recognition.onend = () => setIsListening(false);
      recognition.onresult = (e: any) => handleSendQuery(e.results[0][0].transcript);
      recognitionRef.current = recognition;
      recognition.start();
    }
  };

  const BottomNav = () => (
    <nav className="fixed bottom-0 left-0 right-0 glass border-t-2 border-slate-100 flex items-center justify-around py-4 px-4 z-[50] max-w-md mx-auto rounded-t-[2rem] shadow-2xl">
      <button onClick={() => setScreen('HOME')} className={`flex flex-col items-center space-y-1 ${screen === 'HOME' ? 'text-emerald-600' : 'text-slate-400'}`}><Home className="w-6 h-6" /><span className="text-[10px] font-bold uppercase tracking-widest">Home</span></button>
      <button onClick={() => setScreen('TRACKING')} className={`flex flex-col items-center space-y-1 ${screen === 'TRACKING' ? 'text-emerald-600' : 'text-slate-400'}`}><ClipboardList className="w-6 h-6" /><span className="text-[10px] font-bold uppercase tracking-widest">Reports</span></button>
      <button onClick={() => setScreen('VILLAGE_STATS')} className={`flex flex-col items-center space-y-1 ${screen === 'VILLAGE_STATS' ? 'text-emerald-600' : 'text-slate-400'}`}><BarChart3 className="w-6 h-6" /><span className="text-[10px] font-bold uppercase tracking-widest">Stats</span></button>
      <button onClick={() => setScreen('DIRECTORY')} className={`flex flex-col items-center space-y-1 ${screen === 'DIRECTORY' ? 'text-emerald-600' : 'text-slate-400'}`}><PhoneCall className="w-6 h-6" /><span className="text-[10px] font-bold uppercase tracking-widest">Call</span></button>
    </nav>
  );

  const OfficerNav = () => (
    <nav className="fixed bottom-0 left-0 right-0 glass border-t-2 border-slate-900/10 flex items-center justify-around py-4 px-4 z-[50] max-w-md mx-auto rounded-t-[2rem] shadow-2xl bg-slate-900 text-white">
      <button onClick={() => setScreen('ADMIN')} className={`flex flex-col items-center space-y-1 ${screen === 'ADMIN' ? 'text-blue-400' : 'text-slate-400'}`}><LayoutDashboard className="w-6 h-6" /><span className="text-[10px] font-bold uppercase tracking-widest">Dash</span></button>
      <button onClick={() => setScreen('ADMIN_REPORTS')} className={`flex flex-col items-center space-y-1 ${screen === 'ADMIN_REPORTS' ? 'text-blue-400' : 'text-slate-400'}`}><ListFilter className="w-6 h-6" /><span className="text-[10px] font-bold uppercase tracking-widest">Tasks</span></button>
      <button onClick={() => setScreen('VILLAGE_STATS')} className={`flex flex-col items-center space-y-1 ${screen === 'VILLAGE_STATS' ? 'text-blue-400' : 'text-slate-400'}`}><TrendingUp className="w-6 h-6" /><span className="text-[10px] font-bold uppercase tracking-widest">Analyze</span></button>
      <button onClick={() => setScreen('ADMIN_VERIFY')} className={`flex flex-col items-center space-y-1 ${screen === 'ADMIN_VERIFY' ? 'text-blue-400' : 'text-slate-400'}`}><Users className="w-6 h-6" /><span className="text-[10px] font-bold uppercase tracking-widest">Verify</span></button>
    </nav>
  );

  return (
    <div className="bg-slate-50 min-h-screen">
      {screen === 'SPLASH' && (
        <div className="flex flex-col items-center justify-center min-h-screen bg-slate-950 text-white p-6 fade-in">
          <div className="mb-16 text-center">
            <div className="w-24 h-24 bg-emerald-600 rounded-[2rem] mx-auto mb-8 flex items-center justify-center shadow-2xl animate-pulse"><Building2 className="w-12 h-12 text-white" /></div>
            <h1 className="text-5xl font-black tracking-tighter mb-4">V-Connect</h1>
            <p className="text-slate-500 text-sm font-bold uppercase tracking-widest">Village Cloud v3.0</p>
          </div>
          <div className="w-full max-w-sm space-y-6">
            <button onClick={() => { setPortalMode('Resident'); setScreen('AUTH'); }} className="w-full bg-emerald-600 p-8 rounded-[2.5rem] text-left border-2 border-emerald-500/50 shadow-2xl active:scale-95 transition-all"><h3 className="text-2xl font-black mb-1">Resident Portal</h3><p className="text-emerald-100 text-xs font-medium uppercase tracking-wider">Services & Reporting</p></button>
            <button onClick={() => { setPortalMode('Officer'); setScreen('AUTH'); }} className="w-full bg-slate-900 p-8 rounded-[2.5rem] text-left border-2 border-slate-800 shadow-2xl active:scale-95 transition-all"><h3 className="text-2xl font-black mb-1">Officer Portal</h3><p className="text-slate-400 text-xs font-medium uppercase tracking-wider">Administration Console</p></button>
          </div>
        </div>
      )}

      {screen === 'AUTH' && portalMode && (
        <Layout theme={portalMode === 'Officer' ? 'indigo' : 'emerald'}>
          <div className="py-12 fade-in">
            <div className="flex items-center justify-between mb-12">
              <div>
                <h2 className="text-4xl font-black text-slate-900 mb-2 leading-none">{portalMode === 'Officer' ? 'Staff Login' : 'Citizen Sign-in'}</h2>
                <p className="text-slate-500 font-bold uppercase text-[10px] tracking-widest">{portalMode} Access Only</p>
              </div>
              <button onClick={() => { setPortalMode(null); setScreen('SPLASH'); }} className="p-4 bg-slate-100 rounded-2xl text-slate-600 transition-colors hover:bg-slate-200">
                <ArrowLeft className="w-6 h-6" />
              </button>
            </div>
            {authError && <div className="bg-red-50 text-red-600 p-6 rounded-3xl border border-red-100 mb-8"><p className="text-xs font-bold uppercase">{authError}</p></div>}
            <form onSubmit={handleLogin} className="space-y-6">
              <input name="email" type="email" placeholder="Email Address" required className="w-full px-8 py-5 bg-white border-2 border-slate-100 rounded-2xl font-bold shadow-sm outline-none" />
              <input name="password" type="password" placeholder="Password" required className="w-full px-8 py-5 bg-white border-2 border-slate-100 rounded-2xl font-bold shadow-sm outline-none" />
              <button type="submit" className={`w-full text-white py-6 rounded-[2rem] font-black uppercase text-lg shadow-2xl ${portalMode === 'Officer' ? 'bg-slate-900' : 'bg-emerald-600'}`}>Unlock Account</button>
              {portalMode === 'Resident' && <button type="button" onClick={() => setScreen('REGISTER')} className="w-full text-slate-400 font-black text-xs uppercase pt-6 underline">New Resident? Register Here</button>}
            </form>
          </div>
        </Layout>
      )}

      {screen === 'REGISTER' && (
        <Layout theme="emerald">
          <div className="py-12 fade-in">
            <div className="flex items-center justify-between mb-12">
              <h2 className="text-4xl font-black text-slate-900 mb-2 leading-none">Create Account</h2>
              <button onClick={() => { setPortalMode(null); setScreen('SPLASH'); }} className="p-4 bg-slate-100 rounded-2xl text-slate-600 transition-colors hover:bg-slate-200">
                <ArrowLeft className="w-6 h-6" />
              </button>
            </div>
            <form onSubmit={handleRegister} className="space-y-6 mt-12">
              <input name="username" placeholder="Full Name" required className="w-full px-8 py-5 bg-white border-2 border-slate-100 rounded-2xl font-bold shadow-sm outline-none" />
              <input name="email" type="email" placeholder="Email" required className="w-full px-8 py-5 bg-white border-2 border-slate-100 rounded-2xl font-bold shadow-sm outline-none" />
              <input name="password" type="password" placeholder="Password (Min 6 chars)" required className="w-full px-8 py-5 bg-white border-2 border-slate-100 rounded-2xl font-bold shadow-sm outline-none" />
              <button type="submit" className="w-full bg-emerald-600 text-white py-6 rounded-[2rem] font-black uppercase text-lg shadow-2xl">Confirm Registration</button>
              <button type="button" onClick={() => setScreen('AUTH')} className="w-full text-slate-400 font-black text-xs uppercase pt-6 underline">Login instead</button>
            </form>
          </div>
        </Layout>
      )}

      {screen === 'HOME' && portalMode === 'Resident' && (
        <>
          <Layout theme="emerald">
            <div className="mb-8 flex items-center justify-between">
              <div>
                <div className="flex items-center space-x-2"><h2 className="text-3xl font-black text-slate-900">Hello, {user?.name?.split(' ')[0]}</h2>{user?.isVerified && <ShieldCheck className="w-6 h-6 text-blue-500" />}</div>
                <p className="text-slate-400 text-[10px] font-black uppercase tracking-widest">{user?.verificationStatus === 'Verified' ? 'Verified Citizen' : 'Account Needs Identification'}</p>
              </div>
              <button onClick={handleLogoutAction} className="w-12 h-12 bg-slate-100 text-slate-400 rounded-2xl flex items-center justify-center hover:bg-red-50 hover:text-red-500 transition-all"><LogOut className="w-6 h-6" /></button>
            </div>

            {(!user?.isVerified && user?.verificationStatus !== 'Pending') && (
              <div className="mb-10 bg-gradient-to-br from-amber-500 to-orange-600 p-8 rounded-[2.5rem] text-white shadow-2xl relative overflow-hidden cursor-pointer active:scale-95 transition-all" onClick={() => setScreen('VERIFICATION')}>
                <div className="relative z-10">
                  <h4 className="font-black text-xl mb-2 uppercase flex items-center space-x-3"><Fingerprint className="w-6 h-6" /><span>Identify Link</span></h4>
                  <p className="text-amber-50 text-xs font-bold leading-relaxed mb-6">Required for priority processing of your reports.</p>
                  <div className="bg-white text-orange-600 px-6 py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest w-fit shadow-lg">Verify Now</div>
                </div>
                <Fingerprint className="absolute -right-8 -bottom-8 w-40 h-40 text-white/10 rotate-12" />
              </div>
            )}

            <div className="grid grid-cols-2 gap-6 mb-10">
              {COMPLAINT_CATEGORIES.map(cat => (
                <button key={cat.id} onClick={() => { setActiveForm(cat.id as ComplaintType); setScreen('FORM'); }} className={`${cat.color} p-8 rounded-[3rem] text-left border-2 border-white shadow-xl hover:shadow-2xl transition-all group active:scale-95`}><div className="bg-white p-4 rounded-[1.5rem] w-fit mb-6 shadow-sm">{cat.icon}</div><h4 className="font-black text-slate-900 text-base uppercase tracking-tight">{cat.title}</h4></button>
              ))}
            </div>

            <div className="bg-slate-900 p-8 rounded-[3rem] text-white shadow-2xl mb-6 flex items-center justify-between cursor-pointer" onClick={() => setScreen('VILLAGE_STATS')}>
               <div>
                  <h4 className="text-xl font-black mb-1">Village Progress</h4>
                  <p className="text-slate-400 text-xs font-bold uppercase tracking-widest">Civic Health Dashboard</p>
               </div>
               <BarChart3 className="w-10 h-10 text-emerald-500" />
            </div>
          </Layout>
          <BottomNav />
        </>
      )}

      {screen === 'VILLAGE_STATS' && (
        <>
          <Layout title="Analytics" onBack={() => setScreen(portalMode === 'Officer' ? 'ADMIN' : 'HOME')} theme={portalMode === 'Officer' ? 'indigo' : 'emerald'}>
            <div className="space-y-8 pb-10">
              {/* High Level Stats */}
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-white border-2 border-slate-50 p-6 rounded-[2.5rem] shadow-xl">
                   <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Resolution Rate</p>
                   <div className="flex items-end space-x-2">
                      <span className="text-4xl font-black text-slate-900">{devStats.resolutionRate}%</span>
                      <TrendingUp size={20} className="text-emerald-500 mb-1" />
                   </div>
                </div>
                <div className="bg-white border-2 border-slate-50 p-6 rounded-[2.5rem] shadow-xl">
                   <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Total Reports</p>
                   <span className="text-4xl font-black text-slate-900">{devStats.total}</span>
                </div>
              </div>

              {/* Development Leaderboard or AI Insights for Officers */}
              {portalMode === 'Officer' && (
                <div className="bg-slate-900 p-8 rounded-[3rem] text-white shadow-2xl relative overflow-hidden">
                   <div className="relative z-10">
                      <div className="flex items-center justify-between mb-6">
                         <h4 className="text-xl font-black flex items-center space-x-2">
                            <BulbIcon className="text-yellow-400" />
                            <span>Panchayat Insights</span>
                         </h4>
                         <button 
                            disabled={isGeneratingInsights}
                            onClick={generateLeadershipInsights}
                            className="bg-indigo-600 px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest shadow-lg flex items-center space-x-2"
                         >
                            {isGeneratingInsights ? <Loader2 size={12} className="animate-spin" /> : <Sparkles size={12} />}
                            <span>{aiInsights ? 'Refresh' : 'Analyze'}</span>
                         </button>
                      </div>
                      
                      {aiInsights ? (
                        <div className="space-y-4 animate-fade-in">
                           <p className="text-xs font-medium text-slate-300 leading-relaxed italic border-l-2 border-indigo-500 pl-4">
                             {aiInsights}
                           </p>
                        </div>
                      ) : (
                        <p className="text-xs font-bold text-slate-500 uppercase tracking-widest text-center py-6">
                           Tap 'Analyze' for AI recommendations
                        </p>
                      )}
                   </div>
                </div>
              )}

              {/* Service Distribution Chart */}
              <div className="bg-white border-2 border-slate-50 p-8 rounded-[3rem] shadow-xl">
                 <h5 className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-8 text-center">Department Distribution</h5>
                 <div className="space-y-6">
                    {devStats.byCategory.map((cat, i) => {
                      const percentage = devStats.total > 0 ? (cat.count / devStats.total) * 100 : 0;
                      return (
                        <div key={i} className="space-y-2">
                           <div className="flex justify-between text-[10px] font-black uppercase">
                              <span className="text-slate-600">{cat.title}</span>
                              <span className="text-slate-900">{cat.count} Tasks</span>
                           </div>
                           <div className="w-full h-3 bg-slate-100 rounded-full overflow-hidden">
                              <div 
                                 className="h-full bg-indigo-500 transition-all duration-1000" 
                                 style={{ width: `${percentage}%` }}
                              />
                           </div>
                        </div>
                      );
                    })}
                 </div>
              </div>

              {/* Quality Indicators */}
              <div className="bg-emerald-50 border-2 border-emerald-100 p-8 rounded-[3rem] flex items-center justify-between">
                 <div className="flex items-center space-x-4">
                    <div className="w-12 h-12 bg-white rounded-2xl flex items-center justify-center text-emerald-600 shadow-sm">
                       <Award size={24} />
                    </div>
                    <div>
                       <h5 className="text-sm font-black text-slate-900 uppercase">Village Health</h5>
                       <p className="text-[10px] font-bold text-emerald-600 uppercase tracking-widest">Progressive Community</p>
                    </div>
                 </div>
                 <div className="text-right">
                    <p className="text-2xl font-black text-emerald-700">A+</p>
                 </div>
              </div>
            </div>
          </Layout>
          {portalMode === 'Officer' ? <OfficerNav /> : <BottomNav />}
        </>
      )}

      {screen === 'VERIFICATION' && portalMode === 'Resident' && (
        <Layout title="Identity Link" onBack={() => setScreen('HOME')}>
          <form onSubmit={handleVerificationSubmit} className="space-y-8 py-6">
            <div className="bg-amber-50 p-8 rounded-[2.5rem] border border-amber-100 flex items-start space-x-4 shadow-sm">
              <AlertCircle className="text-amber-600 w-6 h-6 shrink-0 mt-1" />
              <p className="text-xs font-bold text-amber-900 uppercase leading-relaxed tracking-tight">Identity verification ensures the integrity of village reporting and prevents spam submissions.</p>
            </div>
            
            <div className="space-y-3">
               <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">ID Type</label>
               <select className="w-full px-8 py-5 bg-white border-2 border-slate-100 rounded-2xl font-black text-lg shadow-sm outline-none focus:border-emerald-500" value={verificationData.idType} onChange={e => setVerificationData({...verificationData, idType: e.target.value})}>
                 <option value="Aadhaar">Aadhaar Card</option>
                 <option value="Voter ID">Voter ID Card</option>
               </select>
            </div>
            
            <div className="space-y-3">
               <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Document Number</label>
               <input required placeholder="Enter ID Number" className="w-full px-8 py-5 bg-white border-2 border-slate-100 rounded-2xl font-black text-lg shadow-sm outline-none focus:border-emerald-500" value={verificationData.idNumber} onChange={e => setVerificationData({...verificationData, idNumber: e.target.value})} />
            </div>
            
            <div className="space-y-3">
               <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Document Photo / Scan</label>
               <div className="flex flex-col space-y-4">
                  <div className="flex space-x-3">
                    <label className="flex-1 flex flex-col items-center justify-center py-8 bg-white border-2 border-slate-100 rounded-[2rem] cursor-pointer hover:border-emerald-500 transition-all shadow-sm active:scale-95 group">
                      <Camera className="w-8 h-8 text-slate-300 group-hover:text-emerald-500 mb-2 transition-colors" />
                      <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Take Photo</span>
                      <input type="file" accept="image/*" capture="environment" className="hidden" onChange={handleVerificationPhotoSelection} />
                    </label>
                    <label className="flex-1 flex flex-col items-center justify-center py-8 bg-white border-2 border-slate-100 rounded-[2rem] cursor-pointer hover:border-emerald-500 transition-all shadow-sm active:scale-95 group">
                      <Upload className="w-8 h-8 text-slate-300 group-hover:text-emerald-500 mb-2 transition-colors" />
                      <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Upload File</span>
                      <input type="file" accept="image/*" className="hidden" onChange={handleVerificationPhotoSelection} />
                    </label>
                  </div>
                  
                  {verificationData.idPhoto && (
                    <div className="relative w-full h-64 border-2 border-slate-100 rounded-[2.5rem] overflow-hidden shadow-inner group">
                      <img src={verificationData.idPhoto} className="w-full h-full object-cover" alt="ID Document Preview" />
                      <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                        <button type="button" onClick={() => setVerificationData({...verificationData, idPhoto: ''})} className="bg-red-500 text-white p-4 rounded-2xl shadow-xl active:scale-90 transition-all">
                          <X size={24} />
                        </button>
                      </div>
                    </div>
                  )}
                  
                  {isVerifyingPhoto && (
                    <div className="flex items-center space-x-3 text-emerald-600 bg-emerald-50 p-5 rounded-2xl border border-emerald-100 animate-pulse">
                      <Loader2 className="animate-spin w-5 h-5" />
                      <span className="text-xs font-black uppercase tracking-widest">Processing Secure Link...</span>
                    </div>
                  )}
               </div>
            </div>
            
            <button type="submit" disabled={!verificationData.idPhoto || isVerifyingPhoto} className="w-full bg-emerald-600 text-white py-6 rounded-[2rem] font-black uppercase text-lg shadow-2xl active:scale-95 transition-all disabled:opacity-50">Submit Identification</button>
          </form>
        </Layout>
      )}

      {screen === 'TRACKING' && portalMode === 'Resident' && (
        <>
          <Layout title="Report History" onBack={() => setScreen('HOME')}>
             <div className="space-y-6 pb-20">
              {userComplaints.length === 0 ? (
                <div className="text-center py-24 opacity-20"><Inbox className="mx-auto mb-6" size={64} /><p className="text-xs font-black uppercase tracking-widest">No reports filed</p></div>
              ) : (
                userComplaints.map(c => (
                  <div key={c.id} className="bg-white border-2 border-slate-50 rounded-[2.5rem] shadow-xl overflow-hidden animate-slide-up flex flex-col">
                      <div className="p-8 pb-4">
                        <div className="flex justify-between items-start mb-6">
                          <div>
                            <h4 className="font-black text-slate-900 text-base uppercase tracking-tight">{c.type}</h4>
                            <p className="text-[10px] font-black text-slate-400 uppercase tracking-tighter mt-1">{c.registrationId}</p>
                          </div>
                          <span className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest ${STATUS_COLORS[c.status as keyof typeof STATUS_COLORS]}`}>{c.status}</span>
                        </div>
                      </div>

                      {/* Action Log / Timeline Section */}
                      <div className="px-8 pb-8 space-y-6">
                        <div className="pt-6 border-t-2 border-slate-50">
                          <h5 className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-6 flex items-center space-x-2">
                            <History size={12} />
                            <span>Resolution Timeline</span>
                          </h5>
                          
                          <div className="space-y-8 relative before:absolute before:left-[11px] before:top-2 before:bottom-2 before:w-[2px] before:bg-slate-100">
                            {c.history?.map((h, idx) => (
                              <div key={idx} className="relative pl-10">
                                <div className={`absolute left-0 top-1 w-6 h-6 rounded-full border-4 border-white shadow-sm flex items-center justify-center z-10 ${
                                  h.status === 'Resolved' ? 'bg-emerald-500' : h.status === 'In Progress' ? 'bg-blue-500' : 'bg-yellow-500'
                                }`}>
                                  {h.status === 'Resolved' ? <CheckCircle size={10} className="text-white" /> : <Info size={10} className="text-white" />}
                                </div>
                                <div className="space-y-1">
                                  <div className="flex items-center justify-between">
                                    <p className="text-[10px] font-black text-slate-900 uppercase tracking-tight">{h.status}</p>
                                    <p className="text-[9px] font-bold text-slate-400">{new Date(h.timestamp).toLocaleString()}</p>
                                  </div>
                                  <p className="text-xs font-semibold text-slate-600 leading-relaxed bg-slate-50 p-3 rounded-xl border border-slate-100">
                                    {h.note}
                                  </p>
                                  {h.officerName && (
                                    <p className="text-[9px] font-black text-indigo-500 uppercase tracking-widest pt-1 flex items-center space-x-1">
                                      <UserIcon size={10} />
                                      <span>Action by {h.officerName}</span>
                                    </p>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>

                        {/* ASSIGNED OFFICER DETAILS */}
                        {c.assignedOfficerName && (
                          <div className="mt-8 pt-8 border-t-2 border-slate-100 flex items-center justify-between animate-fade-in bg-slate-50/50 -mx-8 px-8 py-6">
                              <div className="flex items-center space-x-4">
                                <div className="w-16 h-16 bg-white border-2 border-emerald-50 text-emerald-600 rounded-2xl flex items-center justify-center shadow-sm">
                                  <UserCheck className="w-8 h-8" />
                                </div>
                                <div>
                                  <h5 className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] mb-1">
                                    {c.status === 'Resolved' ? 'HANDLED BY' : 'ASSIGNED OFFICER'}
                                  </h5>
                                  <p className="text-base font-black text-slate-900 uppercase tracking-tight leading-none mb-1">
                                    {c.assignedOfficerName}
                                  </p>
                                  <p className="text-[9px] font-bold text-emerald-600 uppercase tracking-widest">
                                    Verified Responder
                                  </p>
                                </div>
                              </div>
                              <a href={`tel:${c.assignedOfficerContact}`} className="p-4 bg-emerald-600 text-white rounded-[1.5rem] shadow-xl active:scale-90 transition-all hover:bg-emerald-700 flex items-center justify-center border-2 border-emerald-500">
                                <PhoneCall className="w-6 h-6" />
                              </a>
                          </div>
                        )}
                      </div>
                  </div>
                ))
              )}
             </div>
          </Layout>
          <BottomNav />
        </>
      )}

      {screen === 'DIRECTORY' && portalMode === 'Resident' && (
        <>
          <Layout title="Village Help" onBack={() => setScreen('HOME')}>
             <div className="grid grid-cols-1 gap-6 pb-20">
              {ESSENTIAL_SERVICES.map((s, i) => (
                <div key={i} className={`${s.bg} ${s.borderColor} border-2 p-8 rounded-[3rem] shadow-xl group hover:shadow-2xl transition-all`}>
                  <div className="flex items-center space-x-6 mb-8">
                    <div className="bg-white p-5 rounded-[1.5rem] shadow-sm group-hover:scale-110 transition-transform">{s.icon}</div>
                    <div>
                      <h4 className="font-black text-slate-900 text-lg uppercase tracking-tight">{s.title}</h4>
                      <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-1">{s.sub}</p>
                    </div>
                  </div>
                  <a href={`tel:${s.contact}`} className="w-full bg-slate-900 text-white py-5 rounded-2xl flex items-center justify-center space-x-3 font-black text-sm uppercase shadow-xl hover:bg-black active:scale-95 transition-all"><PhoneCall className="w-5 h-5" /> <span>Quick Call</span></a>
                </div>
              ))}
             </div>
          </Layout>
          <BottomNav />
        </>
      )}

      {screen === 'FORM' && portalMode === 'Resident' && (
        <Layout onBack={() => setScreen('HOME')} title={activeForm!} actions={<button onClick={() => speakText(`Reporting ${activeForm}`)} className="p-4 bg-white/10 rounded-2xl"><Headphones className="w-6 h-6"/></button>}>
           {activeForm === ComplaintType.STREET_LIGHT && <StreetLightForm onSubmit={handleSubmission} />}
           {activeForm === ComplaintType.SOLID_WASTE && <SolidWasteForm onSubmit={handleSubmission} />}
           {activeForm === ComplaintType.AMBULANCE && <AmbulanceForm onSubmit={handleSubmission} />}
           {activeForm && ![ComplaintType.STREET_LIGHT, ComplaintType.SOLID_WASTE, ComplaintType.AMBULANCE].includes(activeForm) && <GeneralForm type={activeForm} onSubmit={handleSubmission} />}
        </Layout>
      )}

      {/* --- OFFICER VIEWS --- */}
      {screen === 'ADMIN' && portalMode === 'Officer' && (
        <>
          <Layout title="Admin Console" theme="indigo">
            <div className="flex items-center justify-between mb-10">
              <div><h2 className="text-2xl font-black text-slate-900 tracking-tight">Chief {user?.name}</h2><p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-1">Authorized Administrator</p></div>
              <button onClick={handleLogoutAction} className="p-4 bg-red-50 text-red-500 rounded-2xl"><LogOut className="w-6 h-6" /></button>
            </div>
            <div className="grid grid-cols-2 gap-6 mb-10">
              <div className="bg-white border-2 border-slate-50 p-8 rounded-[2.5rem] shadow-xl cursor-pointer" onClick={() => setScreen('ADMIN_REPORTS')}><p className="text-[10px] font-black text-slate-400 uppercase mb-2 tracking-widest">Tasks</p><p className="text-4xl font-black text-slate-900">{allComplaints.length}</p></div>
              <div className="bg-white border-2 border-slate-50 p-8 rounded-[2.5rem] shadow-xl cursor-pointer" onClick={() => setScreen('ADMIN_VERIFY')}><p className="text-[10px] font-black text-slate-400 uppercase mb-2 tracking-widest">ID Queue</p><p className="text-4xl font-black text-indigo-600">{pendingVerifications.length}</p></div>
            </div>
            
            <button onClick={() => setScreen('VILLAGE_STATS')} className="w-full bg-slate-900 text-white p-10 rounded-[3rem] text-left shadow-2xl relative overflow-hidden active:scale-95 transition-all mb-6">
               <h4 className="text-2xl font-black mb-3">VILLAGE ANALYTICS</h4>
               <p className="text-slate-400 text-sm">Strategic Insights & Progress</p>
               <BarChart3 className="absolute -right-8 -bottom-8 w-48 h-48 text-white/5" />
            </button>

            <button onClick={() => setScreen('ADMIN_REPORTS')} className="w-full bg-indigo-600 text-white p-8 rounded-[2.5rem] text-left shadow-xl flex items-center justify-between active:scale-95 transition-all">
               <div className="flex items-center space-x-4">
                  <Activity className="w-8 h-8" />
                  <div>
                    <h4 className="font-black uppercase tracking-tight">Manage Tasks</h4>
                    <p className="text-indigo-200 text-[10px] font-black uppercase tracking-widest">Operational Worklist</p>
                  </div>
               </div>
               <ChevronRight className="w-8 h-8" />
            </button>
          </Layout>
          <OfficerNav />
        </>
      )}

      {screen === 'ADMIN_REPORTS' && portalMode === 'Officer' && (
        <>
          <Layout title="Task List" onBack={() => setScreen('ADMIN')} theme="indigo">
            <div className="space-y-6 pb-24">
              {/* Search & Filter Header */}
              <div className="sticky top-0 z-40 -mx-6 px-6 pb-4 bg-white shadow-sm space-y-4">
                <div className="flex items-center space-x-3">
                  <div className="relative flex-1 group">
                    <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-indigo-600 transition-colors" size={18} />
                    <input 
                      type="text" 
                      placeholder="Search ID, Name, Problem..." 
                      className="w-full bg-slate-100 border-2 border-transparent focus:border-indigo-600 focus:bg-white rounded-2xl py-4 pl-12 pr-4 font-bold text-sm outline-none transition-all shadow-inner"
                      value={officerSearchTerm}
                      onChange={e => setOfficerSearchTerm(e.target.value)}
                    />
                  </div>
                  <button 
                    onClick={() => setShowFilterDrawer(!showFilterDrawer)}
                    className={`p-4 rounded-2xl border-2 transition-all ${showFilterDrawer || statusFilter || priorityFilter || typeFilter || officerStartDate || officerEndDate ? 'bg-indigo-600 text-white border-indigo-600 shadow-lg' : 'bg-white text-slate-600 border-slate-100 shadow-sm'}`}
                  >
                    <SlidersHorizontal size={20} />
                  </button>
                </div>

                {showFilterDrawer && (
                  <div className="bg-slate-50 p-6 rounded-[2.5rem] border-2 border-indigo-50 animate-fade-in space-y-6">
                    {/* Date Range Filter */}
                    <div className="space-y-3">
                      <h5 className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] ml-2 flex items-center space-x-2">
                        <CalendarDays size={12} />
                        <span>Date Range Filter</span>
                      </h5>
                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1.5">
                          <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest ml-1">Starting Date</label>
                          <input 
                            type="date" 
                            className="w-full px-4 py-3 bg-white border-2 border-slate-100 rounded-xl text-xs font-bold outline-none focus:border-indigo-600"
                            value={officerStartDate}
                            onChange={(e) => setOfficerStartDate(e.target.value)}
                          />
                        </div>
                        <div className="space-y-1.5">
                          <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest ml-1">Ending Date</label>
                          <input 
                            type="date" 
                            className="w-full px-4 py-3 bg-white border-2 border-slate-100 rounded-xl text-xs font-bold outline-none focus:border-indigo-600"
                            value={officerEndDate}
                            onChange={(e) => setOfficerEndDate(e.target.value)}
                          />
                        </div>
                      </div>
                    </div>

                    <div className="space-y-3">
                      <h5 className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] ml-2">Status</h5>
                      <div className="flex flex-wrap gap-2">
                        {['Pending', 'In Progress', 'Resolved'].map(s => (
                          <button 
                            key={s} 
                            onClick={() => setStatusFilter(statusFilter === s ? null : s)}
                            className={`px-5 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${statusFilter === s ? 'bg-indigo-600 text-white shadow-md' : 'bg-white text-slate-600 border border-slate-100 hover:border-indigo-200'}`}
                          >
                            {s}
                          </button>
                        ))}
                      </div>
                    </div>

                    {(statusFilter || priorityFilter || typeFilter || officerStartDate || officerEndDate) && (
                      <button 
                        onClick={() => { setStatusFilter(null); setPriorityFilter(null); setTypeFilter(null); setOfficerStartDate(''); setOfficerEndDate(''); }}
                        className="w-full py-4 text-[10px] font-black uppercase text-indigo-600 bg-indigo-50 rounded-xl hover:bg-indigo-100 transition-colors"
                      >
                        Reset All Filters
                      </button>
                    )}
                  </div>
                )}
              </div>

              {filteredComplaints.length === 0 ? (
                <div className="text-center py-24 px-10">
                   <Inbox className="text-slate-300 mx-auto mb-6" size={40} />
                   <h4 className="text-lg font-black text-slate-800">No Matching Tasks</h4>
                </div>
              ) : (
                <div className="space-y-4">
                  {filteredComplaints.map(complaint => (
                    <div key={complaint.id} className="bg-white border-2 border-slate-50 rounded-[2.5rem] p-8 shadow-xl animate-slide-up">
                      <div className="flex justify-between items-start mb-6">
                        <div className="flex items-center space-x-4">
                          <div className="bg-slate-50 p-3.5 rounded-2xl text-slate-600">
                            {COMPLAINT_CATEGORIES.find(c => c.id === complaint.type)?.icon || <Activity className="w-6 h-6" />}
                          </div>
                          <div>
                            <h4 className="font-black text-slate-900 text-base uppercase leading-tight">{complaint.type}</h4>
                            <div className="flex items-center space-x-2 mt-1">
                              <p className="text-[10px] font-black text-indigo-600 uppercase tracking-tighter">{complaint.registrationId}</p>
                              <span className="text-slate-200">•</span>
                              <p className="text-[10px] font-black text-slate-400 uppercase tracking-tighter">{complaint.userName}</p>
                            </div>
                          </div>
                        </div>
                        <span className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest ${STATUS_COLORS[complaint.status as keyof typeof STATUS_COLORS]}`}>{complaint.status}</span>
                      </div>

                      <div className="bg-slate-50 p-6 rounded-3xl mb-8">
                        <p className="text-xs font-bold text-slate-700 leading-relaxed italic">
                          "{complaint.data?.description || 'No description'}"
                        </p>
                        <div className="mt-4 flex items-center justify-between">
                           <p className="text-[9px] font-black text-slate-400 uppercase flex items-center space-x-1">
                              <CalendarDays size={10} />
                              <span>Filed: {new Date(complaint.timestamp).toLocaleDateString()}</span>
                           </p>
                        </div>
                      </div>

                      <div className="flex space-x-3">
                        {complaint.status === 'Pending' && <button onClick={() => setResolutionModal({ complaint, newStatus: 'In Progress' })} className="flex-1 bg-indigo-600 text-white py-5 rounded-[1.5rem] text-[11px] font-black uppercase shadow-lg">Process Task</button>}
                        {complaint.status === 'In Progress' && <button onClick={() => setResolutionModal({ complaint, newStatus: 'Resolved' })} className="flex-1 bg-emerald-600 text-white py-5 rounded-[1.5rem] text-[11px] font-black uppercase shadow-lg">Finalize Task</button>}
                        <button className="px-6 py-5 bg-slate-100 text-slate-600 rounded-[1.5rem] active:scale-95"><ExternalLink className="w-5 h-5" /></button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </Layout>
          <OfficerNav />
        </>
      )}

      {screen === 'ADMIN_VERIFY' && portalMode === 'Officer' && (
        <>
          <Layout title="ID Queue" onBack={() => setScreen('ADMIN')} theme="indigo">
            <div className="space-y-8 pb-20">
              {pendingVerifications.length === 0 ? (
                <div className="text-center py-24 opacity-20"><Inbox className="mx-auto mb-6" size={64} /><p className="text-xs font-black uppercase tracking-widest">No pending IDs</p></div>
              ) : (
                pendingVerifications.map(res => (
                  <div key={res.id} className="bg-white border-2 border-slate-50 rounded-[3rem] p-8 shadow-xl animate-fade-in">
                      <div className="flex items-center space-x-5 mb-8"><div className="w-16 h-16 bg-indigo-50 rounded-[1.5rem] flex items-center justify-center text-indigo-400"><UserIcon className="w-8 h-8" /></div><div><h4 className="font-black text-slate-900 text-lg uppercase">{res.name}</h4><p className="text-[10px] font-black text-indigo-600 uppercase tracking-widest mt-1">{res.idType}: {res.idNumber}</p></div></div>
                      {res.idPhoto && <img src={res.idPhoto} className="w-full h-56 object-cover rounded-[2rem] mb-8 border-4 border-slate-50 shadow-inner" alt="ID Document" />}
                      <div className="flex space-x-4"><button onClick={() => handleApproveResident(res.id)} className="flex-1 bg-indigo-600 text-white py-5 rounded-[1.5rem] text-[11px] font-black uppercase shadow-xl active:scale-95 transition-all">Approve Citizen</button><button className="flex-1 bg-red-50 text-red-600 py-5 rounded-[1.5rem] text-[11px] font-black uppercase">Decline</button></div>
                  </div>
                ))
              )}
            </div>
          </Layout>
          <OfficerNav />
        </>
      )}

      {/* --- AI ADVISOR --- */}
      {screen === 'SCHEMES' && portalMode === 'Resident' && (
        <>
          <Layout title="AI Advisor" onBack={() => setScreen('HOME')} theme="emerald">
            <div className="flex flex-col h-[70vh]">
              <div className="flex items-center justify-between mb-6 bg-emerald-50 p-4 rounded-2xl border border-emerald-100">
                <div className="flex items-center space-x-2"><Languages className="w-5 h-5 text-emerald-600" /><span className="text-[10px] font-black text-emerald-700 uppercase tracking-widest">Language</span></div>
                <div className="flex bg-white rounded-xl p-1 border border-emerald-200">
                  <button onClick={() => setInputLanguage('ta-IN')} className={`px-4 py-1.5 rounded-lg text-xs font-black uppercase ${inputLanguage === 'ta-IN' ? 'bg-emerald-600 text-white shadow-md' : 'text-slate-400'}`}>தமிழ்</button>
                  <button onClick={() => setInputLanguage('en-IN')} className={`px-4 py-1.5 rounded-lg text-xs font-black uppercase ${inputLanguage === 'en-IN' ? 'bg-emerald-600 text-white shadow-md' : 'text-slate-400'}`}>Eng</button>
                </div>
              </div>
              <div className="flex-1 overflow-y-auto space-y-6 mb-4 no-scrollbar pb-10">
                {schemeChat.map((msg, i) => (
                  <div key={i} className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'} animate-slide-up`}>
                    <div className={`max-w-[85%] p-6 rounded-[2rem] text-sm font-bold shadow-lg relative ${msg.role === 'user' ? 'bg-emerald-600 text-white rounded-tr-none' : 'bg-white border-2 border-slate-50 text-slate-900 rounded-tl-none'}`}>
                      {msg.text}
                      {msg.role === 'ai' && <button onClick={() => speakText(msg.text)} className="absolute -bottom-4 right-4 bg-white p-2.5 rounded-full shadow-xl text-emerald-600 border border-emerald-50"><Volume2 size={16} /></button>}
                    </div>
                  </div>
                ))}
              </div>
              <div className="relative"><div className="flex items-center space-x-3"><div className="relative flex-1"><input type="text" placeholder="Ask about schemes..." className="w-full bg-white border-2 border-slate-100 rounded-[2rem] py-5 px-8 pr-16 font-bold shadow-xl outline-none focus:border-emerald-500" value={schemeQuery} onChange={e => setSchemeQuery(e.target.value)} onKeyPress={e => e.key === 'Enter' && handleSendQuery(schemeQuery)} /><button onClick={() => handleSendQuery(schemeQuery)} className="absolute right-3 top-1/2 -translate-y-1/2 bg-emerald-600 text-white p-3.5 rounded-full"><Send size={20}/></button></div><button onClick={toggleAdvisorVoice} className={`p-5 rounded-[1.5rem] shadow-xl transition-all active:scale-95 ${isListening ? 'bg-red-500 text-white' : 'bg-white text-emerald-600 border-2 border-emerald-50'}`}>{isListening ? <MicOff size={28} /> : <Mic size={28} />}</button></div></div>
            </div>
          </Layout>
          <BottomNav />
        </>
      )}

      {resolutionModal && (
        <ResolutionUpdateModal 
          complaint={resolutionModal.complaint} 
          newStatus={resolutionModal.newStatus}
          onClose={() => setResolutionModal(null)}
          onConfirm={(note) => handleUpdateComplaintStatus(resolutionModal.complaint.id, resolutionModal.newStatus, note)}
        />
      )}

      {justSubmittedComplaint && <SuccessModal complaint={justSubmittedComplaint} onClose={() => setJustSubmittedComplaint(null)} />}
      
      {loading && (
        <div className="fixed inset-0 bg-white/90 backdrop-blur-xl z-[300] flex items-center justify-center fade-in">
          <div className="flex flex-col items-center">
            <div className="loader text-emerald-600 mb-6"></div>
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Processing secure action...</p>
          </div>
        </div>
      )}
    </div>
  );
};

export default App;
