
import { initializeApp } from "firebase/app";
import { 
  getAuth, 
  createUserWithEmailAndPassword, 
  signInWithEmailAndPassword, 
  signOut as firebaseSignOut,
  updateProfile
} from "firebase/auth";
import { 
  getFirestore, 
  doc, 
  setDoc, 
  getDoc, 
  collection, 
  addDoc, 
  query, 
  where,
  getDocs, 
  updateDoc,
  orderBy,
  limit,
  arrayUnion
} from "firebase/firestore";
import { User, Complaint, PriorityLevel } from '../types';

const firebaseConfig = {
  apiKey: "AIzaSyBQkD4UG5oZXkmClry67P7U9kvVs5mbVIM",
  authDomain: "vdeveop.firebaseapp.com",
  projectId: "vdeveop",
  storageBucket: "vdeveop.firebasestorage.app",
  messagingSenderId: "852358323282",
  appId: "1:852358323282:web:c29acffc5de8c8a03d138b",
  measurementId: "G-GF3ZVQGV7C"
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);

const DB_KEYS = {
  SESSION: 'svc_session_cloud_v3'
};

// Defensive function to ensure objects are serializable
const toPlainObject = (obj: any) => {
  if (!obj) return obj;
  return JSON.parse(JSON.stringify(obj));
};

const handleCloudError = (error: any, context: string) => {
  console.error(`[Firestore Error] ${context}:`, error);
  
  switch (error.code) {
    case 'auth/invalid-credential':
      return "AUTHENTICATION FAILED: Check your email and password. Ensure you are in the right portal.";
    case 'auth/user-not-found':
      return "ACCOUNT NOT FOUND: Please register first.";
    case 'auth/wrong-password':
      return "INCORRECT PASSWORD: Try again or reset.";
    case 'auth/email-already-in-use':
      return "REGISTRATION FAILED: Email already exists.";
    case 'auth/weak-password':
      return "WEAK PASSWORD: Min 6 characters required.";
    case 'permission-denied':
      return "ACCESS DENIED: Insufficient permissions.";
    case 'auth/network-request-failed':
      return "NETWORK ERROR: Check your connection.";
    default:
      return error.message || "A secure connection error occurred.";
  }
};

const generateRegId = () => {
  return 'SVC-' + Math.random().toString(36).substring(2, 8).toUpperCase();
};

const isEmailAdminDomain = (email: string) => {
  const e = email.toLowerCase();
  return e.endsWith('@village.gov') || e.endsWith('@admin.com');
};

export const storage = {
  signUp: async (email: string, password: string, metadata: Partial<User>) => {
    try {
      const userCredential = await createUserWithEmailAndPassword(auth, email, password);
      const firebaseUser = userCredential.user;
      await updateProfile(firebaseUser, { displayName: metadata.name });

      const isAdmin = isEmailAdminDomain(email);

      const newUser: User = {
        id: firebaseUser.uid,
        name: metadata.name || '',
        mobile: metadata.mobile || '',
        email: email,
        address: metadata.address || '',
        isAdmin: isAdmin,
        verificationStatus: 'Unverified',
        isVerified: false,
        createdAt: new Date().toISOString()
      };

      await setDoc(doc(db, "users", firebaseUser.uid), newUser);
      localStorage.setItem(DB_KEYS.SESSION, JSON.stringify(toPlainObject(newUser)));
      return { userProfile: newUser };
    } catch (error: any) { throw new Error(handleCloudError(error, "Sign Up")); }
  },

  signIn: async (email: string, password: string) => {
    try {
      const userCredential = await signInWithEmailAndPassword(auth, email, password);
      const firebaseUser = userCredential.user;
      const docRef = doc(db, "users", firebaseUser.uid);
      const docSnap = await getDoc(docRef);
      
      let profile: User;
      if (docSnap.exists()) {
        profile = { id: firebaseUser.uid, ...docSnap.data() } as User;
        
        if (!profile.isAdmin && isEmailAdminDomain(email)) {
          profile.isAdmin = true;
          try {
            await updateDoc(docRef, { isAdmin: true });
          } catch (e) {
            console.warn("Auto-promotion failed.");
          }
        }
      } else {
        const isAdmin = isEmailAdminDomain(email);
        profile = { 
          id: firebaseUser.uid, 
          name: firebaseUser.displayName || 'User', 
          email: email, 
          mobile: '', 
          address: '', 
          isAdmin: isAdmin, 
          verificationStatus: 'Unverified', 
          isVerified: false,
          createdAt: new Date().toISOString()
        };
        await setDoc(docRef, profile);
      }

      localStorage.setItem(DB_KEYS.SESSION, JSON.stringify(toPlainObject(profile)));
      return { userProfile: profile };
    } catch (error: any) { throw new Error(handleCloudError(error, "Sign In")); }
  },

  updateVerification: async (userId: string, data: { idType: string, idNumber: string, idPhoto: string }) => {
    try {
      const userRef = doc(db, "users", userId);
      const updateData = {
        ...data,
        verificationStatus: 'Pending'
      };
      await updateDoc(userRef, updateData);
      
      const current = storage.getSession();
      if (current && current.id === userId) {
        localStorage.setItem(DB_KEYS.SESSION, JSON.stringify(toPlainObject({ ...current, ...updateData })));
      }
    } catch (e: any) {
      throw new Error(handleCloudError(e, "Update Verification"));
    }
  },

  verifyResident: async (userId: string) => {
    try {
      const userRef = doc(db, "users", userId);
      await updateDoc(userRef, { 
        verificationStatus: 'Verified',
        isVerified: true
      });
    } catch (e: any) { 
      throw new Error(handleCloudError(e, "Verify Resident")); 
    }
  },

  signOut: async () => {
    localStorage.removeItem(DB_KEYS.SESSION);
    await firebaseSignOut(auth);
  },

  getSession: (): User | null => {
    const session = localStorage.getItem(DB_KEYS.SESSION);
    if (!session) return null;
    try {
      return JSON.parse(session);
    } catch {
      localStorage.removeItem(DB_KEYS.SESSION);
      return null;
    }
  },

  getUserProfile: async (userId: string): Promise<User | null> => {
    try {
      const docSnap = await getDoc(doc(db, "users", userId));
      return docSnap.exists() ? { id: userId, ...docSnap.data() } as User : null;
    } catch { return null; }
  },

  saveComplaint: async (complaint: Partial<Complaint>) => {
    const session = storage.getSession();
    if (!session) throw new Error("Authentication required.");
    
    const complaintData = {
      registrationId: generateRegId(),
      userId: session.id,
      userName: session.name,
      type: complaint.type,
      status: 'Pending',
      priority: complaint.priority || 'Medium',
      timestamp: Date.now(),
      data: complaint.data || {},
      photo: complaint.photo || null,
      latitude: complaint.latitude || null,
      longitude: complaint.longitude || null,
      isReporterVerified: session.isVerified || false,
      history: [
        {
          timestamp: Date.now(),
          status: 'Pending',
          note: 'Complaint registered successfully.'
        }
      ]
    };
    
    try {
      const docRef = await addDoc(collection(db, "complaints"), complaintData);
      return { id: docRef.id, ...complaintData } as Complaint;
    } catch (e: any) { throw new Error(handleCloudError(e, "Save Complaint")); }
  },

  updateComplaintStatus: async (complaintId: string, status: string, details: { officerName: string, officerContact: string, estimatedTime: string, note: string }) => {
    try { 
      const updateData: any = { 
        status,
        assignedOfficerName: details.officerName,
        assignedOfficerContact: details.officerContact,
        estimatedResolutionTime: details.estimatedTime,
        history: arrayUnion({
          timestamp: Date.now(),
          status: status,
          note: details.note,
          officerName: details.officerName
        })
      };
      await updateDoc(doc(db, "complaints", complaintId), updateData); 
    }
    catch (e: any) { 
      throw new Error(handleCloudError(e, "Update Complaint Status"));
    }
  }
};
