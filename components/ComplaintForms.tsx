
import React, { useState, useEffect, useRef } from 'react';
import { ComplaintType, PriorityLevel } from '../types';
import { VILLAGES, WARDS } from '../constants';
import { Camera, MapPin, Loader2, Sparkles, AlertCircle, Mic, MicOff, ShieldCheck, ShieldAlert, ChevronDown, Info, ShieldPlus, Image as ImageIcon, Upload } from 'lucide-react';

interface FormProps {
  onSubmit: (data: any, photo?: string, priority?: PriorityLevel, location?: { lat: number, lng: number }) => void;
}

// Helper to compress image before uploading to Firestore (Stay under 1MB limit)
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
      // Compress to JPEG with 0.6 quality for safe Firestore storage
      resolve(canvas.toDataURL('image/jpeg', 0.6));
    };
  });
};

const Input = ({ label, ...props }: any) => (
  <div className="mb-4">
    <label className="block text-sm font-bold text-slate-700 uppercase tracking-wide mb-1.5 ml-1">{label}</label>
    <input
      {...props}
      className="w-full px-5 py-3.5 bg-slate-50 border-2 border-slate-100 rounded-2xl text-base font-semibold text-slate-950 placeholder:text-slate-300 outline-none focus:border-emerald-500 transition-all shadow-sm"
    />
  </div>
);

const Select = ({ label, options, value, onChange, placeholder, required }: { label: string, options: string[], value: string, onChange: (val: string) => void, placeholder?: string, required?: boolean }) => (
  <div className="mb-4">
    <label className="block text-sm font-bold text-slate-700 uppercase tracking-wide mb-1.5 ml-1">{label}</label>
    <div className="relative">
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        required={required}
        className="w-full px-5 py-3.5 bg-slate-50 border-2 border-slate-100 rounded-2xl text-base font-semibold text-slate-950 outline-none appearance-none focus:border-emerald-500 transition-all shadow-sm"
      >
        <option value="" disabled>{placeholder || `Select ${label}`}</option>
        {options.map((opt) => (
          <option key={opt} value={opt}>{opt}</option>
        ))}
      </select>
      <div className="absolute right-5 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
        <ChevronDown size={20} />
      </div>
    </div>
  </div>
);

const VoiceTextArea = ({ label, value, onChange, placeholder }: { label: string, value: string, onChange: (val: string) => void, placeholder?: string }) => {
  const [isListening, setIsListening] = useState(false);
  const [micPermission, setMicPermission] = useState<'prompt' | 'granted' | 'denied'>('prompt');
  const recognitionRef = useRef<any>(null);

  useEffect(() => {
    if (navigator.permissions && navigator.permissions.query) {
      navigator.permissions.query({ name: 'microphone' as any }).then(p => {
        setMicPermission(p.state as any);
        p.onchange = () => setMicPermission(p.state as any);
      });
    }
  }, []);

  const requestMicAccess = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach(track => track.stop());
      setMicPermission('granted');
    } catch (err) {
      setMicPermission('denied');
      alert("Please allow microphone access in your browser to use voice-to-text.");
    }
  };

  const toggleListening = () => {
    if (micPermission === 'denied') {
      requestMicAccess();
      return;
    }

    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    
    if (!SpeechRecognition) {
      alert("Voice input is not supported in this browser.");
      return;
    }

    if (isListening) {
      try {
        recognitionRef.current?.stop();
      } catch (e) {
        setIsListening(false);
      }
    } else {
      const recognition = new SpeechRecognition();
      recognition.continuous = false;
      recognition.interimResults = true;
      recognition.lang = 'en-IN';

      recognition.onstart = () => setIsListening(true);
      recognition.onend = () => setIsListening(false);
      recognition.onerror = (event: any) => {
        setIsListening(false);
        if (event.error === 'not-allowed') setMicPermission('denied');
      };
      
      recognition.onresult = (event: any) => {
        const transcript = Array.from(event.results)
          .map((result: any) => result[0].transcript)
          .join('');
        
        if (event.results[0].isFinal) {
          onChange(value ? `${value.trim()} ${transcript}` : transcript);
        }
      };

      recognitionRef.current = recognition;
      try {
        recognition.start();
      } catch (err) {
        setIsListening(false);
        setMicPermission('denied');
      }
    }
  };

  return (
    <div className="mb-6 relative">
      <div className="flex items-center justify-between mb-2 px-1">
        <label className="block text-sm font-bold text-slate-700 uppercase tracking-wide">{label}</label>
        {micPermission === 'denied' && (
          <button 
            type="button" 
            onClick={requestMicAccess}
            className="flex items-center space-x-1 text-amber-600 font-bold text-[10px] uppercase bg-amber-50 px-2 py-1 rounded-lg border border-amber-200"
          >
            <ShieldAlert size={12} />
            <span>Enable Mic</span>
          </button>
        )}
      </div>
      <div className="relative">
        <textarea 
          className="w-full px-5 py-4 bg-slate-50 border-2 border-slate-100 rounded-2xl text-base font-semibold min-h-[120px] outline-none shadow-sm focus:border-emerald-500 transition-all pr-14" 
          placeholder={micPermission === 'denied' ? "Mic blocked. Type manually or click 'Enable Mic' above." : (placeholder || "Tap the mic to speak your complaint...")} 
          value={value} 
          onChange={(e) => onChange(e.target.value)} 
        />
        <button
          type="button"
          onClick={toggleListening}
          className={`absolute right-3 top-3 p-3 rounded-xl transition-all shadow-md 
            ${micPermission === 'denied' ? 'bg-amber-100 text-amber-600' : isListening ? 'bg-red-500 text-white animate-pulse' : 'bg-white text-emerald-600 border border-emerald-100'}`}
          title="Speak your complaint"
        >
          {micPermission === 'denied' ? <ShieldAlert size={20} /> : isListening ? <MicOff size={20} /> : <Mic size={20} />}
        </button>
      </div>
      {isListening && (
        <p className="text-[10px] font-bold text-red-500 uppercase mt-2 ml-1 tracking-widest animate-pulse">
          Listening... Please speak clearly
        </p>
      )}
    </div>
  );
};

const PrioritySelector = ({ value, onChange }: { value: PriorityLevel, onChange: (v: PriorityLevel) => void }) => {
  const priorities: PriorityLevel[] = ['Low', 'Medium', 'High'];
  const colors = {
    Low: 'border-blue-100 text-blue-800 bg-blue-50',
    Medium: 'border-yellow-100 text-yellow-800 bg-yellow-50',
    High: 'border-red-100 text-red-800 bg-red-50'
  };
  const activeColors = {
    Low: 'bg-blue-600 text-white border-blue-600 shadow-md scale-105',
    Medium: 'bg-yellow-600 text-white border-yellow-600 shadow-md scale-105',
    High: 'bg-red-600 text-white border-red-600 shadow-md scale-105'
  };

  return (
    <div className="mb-6">
      <label className="block text-sm font-bold text-slate-700 uppercase tracking-wide mb-3 ml-1">Urgency</label>
      <div className="grid grid-cols-3 gap-3">
        {priorities.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => onChange(p)}
            className={`py-3 px-1 rounded-xl border-2 text-[11px] font-bold uppercase tracking-widest transition-all
              ${value === p ? activeColors[p] : colors[p]}
            `}
          >
            {p}
          </button>
        ))}
      </div>
    </div>
  );
};

const PhotoUpload = ({ onPhoto, onAiAnalyze, isAnalyzing, onGeotag }: { onPhoto: (base64: string) => void, onAiAnalyze: () => void, isAnalyzing: boolean, onGeotag: (lat: number, lng: number) => void }) => {
  const [preview, setPreview] = useState<string | null>(null);
  const [hasGeotag, setHasGeotag] = useState(false);
  const [isCompresing, setIsCompressing] = useState(false);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setIsCompressing(true);
      const reader = new FileReader();
      reader.onloadend = async () => {
        const base64 = reader.result as string;
        // Compress image before saving to database
        const compressed = await compressImage(base64);
        setPreview(compressed);
        onPhoto(compressed);
        setIsCompressing(false);
        if (navigator.geolocation) {
          navigator.geolocation.getCurrentPosition((pos) => {
            onGeotag(pos.coords.latitude, pos.coords.longitude);
            setHasGeotag(true);
          }, () => {
            // Geolocation failed or denied - silent fallback
          });
        }
      };
      reader.readAsDataURL(file);
    }
  };

  return (
    <div className="mb-8">
      <label className="block text-sm font-bold text-slate-700 uppercase tracking-wide mb-3 ml-1">Evidence Photo & Location</label>
      <div className="flex items-center space-x-4">
        <div className="flex flex-col space-y-2">
          {/* CAMERA CAPTURE */}
          <label className="flex items-center justify-center w-36 h-14 border-2 border-emerald-100 bg-emerald-50 rounded-2xl cursor-pointer hover:bg-emerald-100 transition-all text-emerald-700 shadow-sm active:scale-95">
            <Camera className="w-5 h-5 mr-2" />
            <span className="text-[10px] font-black uppercase tracking-widest">Camera</span>
            <input type="file" accept="image/*" capture="environment" className="hidden" onChange={handleFile} />
          </label>
          
          {/* FILE UPLOAD (GALLERY) */}
          <label className="flex items-center justify-center w-36 h-14 border-2 border-slate-100 bg-slate-50 rounded-2xl cursor-pointer hover:bg-slate-100 transition-all text-slate-600 shadow-sm active:scale-95">
            <Upload className="w-5 h-5 mr-2" />
            <span className="text-[10px] font-black uppercase tracking-widest">Gallery</span>
            <input type="file" accept="image/*" className="hidden" onChange={handleFile} />
          </label>
        </div>

        {preview && (
          <div className="relative">
            <img src={preview} className="w-32 h-32 object-cover rounded-3xl border-4 border-white shadow-xl" alt="Preview" />
            <button type="button" onClick={onAiAnalyze} className="absolute -top-3 -left-3 bg-indigo-600 text-white p-2.5 rounded-2xl shadow-lg hover:scale-110 transition-transform">
              {isAnalyzing ? <Loader2 className="w-5 h-5 animate-spin" /> : <Sparkles className="w-5 h-5" />}
            </button>
            {hasGeotag && (
              <div className="absolute -bottom-3 -right-3 bg-emerald-500 text-white p-2.5 rounded-2xl shadow-lg border-2 border-white">
                <ShieldCheck className="w-5 h-5" />
              </div>
            )}
            {isCompresing && (
              <div className="absolute inset-0 bg-white/60 flex items-center justify-center rounded-3xl">
                <Loader2 className="w-6 h-6 animate-spin text-emerald-600" />
              </div>
            )}
          </div>
        )}
      </div>
      {preview && !hasGeotag && (
        <p className="text-[9px] font-bold text-amber-600 uppercase mt-2 ml-1 flex items-center">
          <AlertCircle size={10} className="mr-1" />
          Location tag missing. Please allow GPS for accurate dispatch.
        </p>
      )}
    </div>
  );
};

export const StreetLightForm: React.FC<FormProps> = ({ onSubmit }) => {
  const [formData, setFormData] = useState({ village: '', street: '', doorNo: '', mobile: '', description: '' });
  const [photo, setPhoto] = useState<string>();
  const [location, setLocation] = useState<{lat: number, lng: number}>();
  const [priority, setPriority] = useState<PriorityLevel>('Medium');
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  return (
    <form onSubmit={(e) => { e.preventDefault(); onSubmit(formData, photo, priority, location); }} className="space-y-1">
      <PrioritySelector value={priority} onChange={setPriority} />
      <Select label="Village" options={VILLAGES} value={formData.village} onChange={(val) => setFormData({...formData, village: val})} required />
      <Input label="Street Name" value={formData.street} onChange={(e: any) => setFormData({...formData, street: e.target.value})} required placeholder="E.g. Main Street" />
      <Input label="Phone Number" type="tel" value={formData.mobile} onChange={(e: any) => setFormData({...formData, mobile: e.target.value})} required placeholder="E.g. 9876543210" />
      
      <VoiceTextArea 
        label="Problem Description" 
        value={formData.description} 
        onChange={(val) => setFormData({...formData, description: val})} 
        placeholder="E.g. The street light near house 42 is flickering..."
      />
      
      <PhotoUpload onPhoto={setPhoto} onAiAnalyze={() => {}} isAnalyzing={isAnalyzing} onGeotag={(lat, lng) => setLocation({lat, lng})} />
      <button type="submit" className="w-full bg-emerald-600 text-white py-5 rounded-2xl font-bold uppercase text-lg shadow-xl transition-all active:scale-95">Send Report</button>
    </form>
  );
};

export const SolidWasteForm: React.FC<FormProps> = ({ onSubmit }) => {
  const [formData, setFormData] = useState({ village: '', ward: '', description: '', contact: '' });
  const [photo, setPhoto] = useState<string>();
  const [geotag, setGeotag] = useState<{lat: number, lng: number}>();
  const [priority, setPriority] = useState<PriorityLevel>('Medium');

  return (
    <form onSubmit={(e) => { e.preventDefault(); onSubmit(formData, photo, priority, geotag); }}>
      <PrioritySelector value={priority} onChange={setPriority} />
      <div className="grid grid-cols-2 gap-4">
        <Select label="Village" options={VILLAGES} value={formData.village} onChange={(val) => setFormData({...formData, village: val})} required />
        <Select label="Ward" options={WARDS} value={formData.ward} onChange={(val) => setFormData({...formData, ward: val})} required />
      </div>
      <Input label="Your Contact #" value={formData.contact} onChange={(e: any) => setFormData({...formData, contact: e.target.value})} required placeholder="E.g. 9876543210" />
      
      <VoiceTextArea 
        label="Additional Details" 
        value={formData.description} 
        onChange={(val) => setFormData({...formData, description: val})} 
        placeholder="E.g. Large pile of plastic waste near the primary school gate..."
      />
      
      <PhotoUpload onPhoto={setPhoto} onAiAnalyze={() => {}} isAnalyzing={false} onGeotag={(lat, lng) => setGeotag({lat, lng})} />
      <button type="submit" className="w-full bg-emerald-600 text-white py-5 rounded-2xl font-bold uppercase text-lg shadow-xl transition-all active:scale-95">Submit Report</button>
    </form>
  );
};

export const AmbulanceForm: React.FC<FormProps> = ({ onSubmit }) => {
  const [formData, setFormData] = useState({ patientName: '', contact: '', location: '', description: '' });
  const [photo, setPhoto] = useState<string>();
  const [geotag, setGeotag] = useState<{lat: number, lng: number}>();

  return (
    <form onSubmit={(e) => { e.preventDefault(); onSubmit(formData, photo, 'High', geotag); }}>
      <div className="bg-red-50 p-6 rounded-[2.5rem] mb-8 border-2 border-red-100 flex items-start space-x-4 shadow-sm">
         <ShieldPlus className="text-red-600 w-12 h-12 shrink-0 bg-white p-2.5 rounded-2xl shadow-sm" />
         <div>
            <h4 className="text-red-900 font-black text-sm uppercase mb-1 tracking-tight">Village Emergency Dispatch</h4>
            <p className="text-[11px] font-bold text-red-700 leading-relaxed">
              This triggers an immediate alert to the local PHC and assigned ambulance team. Expected arrival: <strong>10-15 mins</strong>. For massive trauma or multiple victims, please also call <strong>108</strong> directly.
            </p>
         </div>
      </div>
      
      <Input label="Patient Name" value={formData.patientName} onChange={(e: any) => setFormData({...formData, patientName: e.target.value})} required placeholder="Full Name of Patient" />
      <Input label="Emergency Contact" type="tel" value={formData.contact} onChange={(e: any) => setFormData({...formData, contact: e.target.value})} required placeholder="Active Mobile Number" />
      <Input label="Pick-up Landmark" value={formData.location} onChange={(e: any) => setFormData({...formData, location: e.target.value})} required placeholder="E.g. Near Big Temple, Ward 4" />
      
      <VoiceTextArea 
        label="Medical Symptoms / Details" 
        value={formData.description} 
        onChange={(val) => setFormData({...formData, description: val})} 
        placeholder="E.g. Unconscious, severe chest pain, road accident..."
      />
      
      <div className="mb-8">
        <label className="block text-sm font-bold text-slate-700 uppercase tracking-wide mb-3 ml-1">Condition Photo (Optional)</label>
        <PhotoUpload onPhoto={setPhoto} onAiAnalyze={() => {}} isAnalyzing={false} onGeotag={(lat, lng) => setGeotag({lat, lng})} />
      </div>

      <button type="submit" className="w-full bg-red-600 text-white py-6 rounded-3xl font-black uppercase text-xl shadow-2xl transition-all active:scale-95 hover:bg-red-700">Dispatch Ambulance</button>
    </form>
  );
};

export const GeneralForm: React.FC<FormProps & { type: ComplaintType }> = ({ type, onSubmit }) => {
  const [formData, setFormData] = useState({ village: '', ward: '', description: '', contact: '' });
  const [photo, setPhoto] = useState<string>();
  const [geotag, setGeotag] = useState<{lat: number, lng: number}>();
  const [priority, setPriority] = useState<PriorityLevel>('Medium');

  return (
    <form onSubmit={(e) => { e.preventDefault(); onSubmit(formData, photo, priority, geotag); }}>
      <PrioritySelector value={priority} onChange={setPriority} />
      <div className="grid grid-cols-2 gap-4">
        <Select label="Village" options={VILLAGES} value={formData.village} onChange={(val) => setFormData({...formData, village: val})} required />
        <Select label="Ward" options={WARDS} value={formData.ward} onChange={(val) => setFormData({...formData, ward: val})} required />
      </div>
      <Input label="Phone Number" value={formData.contact} onChange={(e: any) => setFormData({...formData, contact: e.target.value})} required />
      
      <VoiceTextArea 
        label="Details" 
        value={formData.description} 
        onChange={(val) => setFormData({...formData, description: val})} 
        placeholder={`Provide details about the ${type} issue...`}
      />
      
      <PhotoUpload onPhoto={setPhoto} onAiAnalyze={() => {}} isAnalyzing={false} onGeotag={(lat, lng) => setGeotag({lat, lng})} />
      <button type="submit" className="w-full bg-emerald-600 text-white py-5 rounded-2xl font-bold uppercase text-lg shadow-xl">Send {type}</button>
    </form>
  );
};
