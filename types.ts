
export enum ComplaintType {
  STREET_LIGHT = 'Street Light',
  SOLID_WASTE = 'Solid Waste',
  LIQUID_WASTE = 'Liquid Waste',
  MOSQUITO = 'Mosquito Issue',
  WATER_SUPPLY = 'Water Supply',
  AMBULANCE = 'Ambulance'
}

export interface User {
  id: string;
  name: string;
  mobile: string;
  email: string;
  address: string;
  isAdmin?: boolean;
  isVerified?: boolean;
  verificationStatus?: 'Unverified' | 'Pending' | 'Verified';
  idNumber?: string;
  idType?: string;
  idPhoto?: string;
  createdAt?: string;
}

export type PriorityLevel = 'Low' | 'Medium' | 'High';

export interface ComplaintHistory {
  timestamp: number;
  status: string;
  note: string;
  officerName?: string;
}

export interface Complaint {
  id: string;
  registrationId: string;
  userId: string;
  userName: string;
  type: ComplaintType;
  status: 'Pending' | 'In Progress' | 'Resolved';
  priority: PriorityLevel;
  timestamp: number;
  data: any;
  photo?: string;
  latitude?: number;
  longitude?: number;
  assignedOfficerName?: string;
  assignedOfficerContact?: string;
  estimatedResolutionTime?: string;
  isReporterVerified?: boolean;
  history?: ComplaintHistory[];
}

export interface Announcement {
  id: string;
  title: string;
  content: string;
  timestamp: number;
  author: string;
}

export interface KnowledgeItem {
  id: string;
  title: string;
  content: string;
  category: string;
  updatedAt: number;
}

export type AppState = 'SPLASH' | 'AUTH' | 'REGISTER' | 'HOME' | 'FORM' | 'ADMIN' | 'ADMIN_VERIFY' | 'ADMIN_REPORTS' | 'HELP' | 'SCHEMES' | 'ANNOUNCEMENTS' | 'TRACKING' | 'KNOWLEDGE_BASE' | 'DIRECTORY' | 'VERIFICATION' | 'VILLAGE_STATS';
