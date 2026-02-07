
import React from 'react';
import { 
  Lightbulb, 
  Trash2, 
  Droplets, 
  Bug, 
  Waves, 
  Ambulance, 
  ShoppingBag, 
  Building2, 
  Zap, 
  HeartPulse
} from 'lucide-react';
import { ComplaintType } from './types';

export const VILLAGES = [
  "Arasur",
  "Kalapatti",
  "Sulur",
  "Malumichampatti",
  "Thudiyalur",
  "Annur",
  "Madukkarai",
  "Perur",
  "Vellalore",
  "Sarkarsamakulam"
];

export const WARDS = [
  "Ward 01", "Ward 02", "Ward 03", "Ward 04", "Ward 05",
  "Ward 06", "Ward 07", "Ward 08", "Ward 09", "Ward 10"
];

export const COMPLAINT_CATEGORIES = [
  {
    id: ComplaintType.STREET_LIGHT,
    title: 'Street Light',
    description: 'Report failed or broken streetlights',
    icon: <Lightbulb className="w-8 h-8 text-yellow-500" />,
    color: 'bg-yellow-50'
  },
  {
    id: ComplaintType.SOLID_WASTE,
    title: 'Solid Waste',
    description: 'Garbage collection and disposal issues',
    icon: <Trash2 className="w-8 h-8 text-green-600" />,
    color: 'bg-green-50'
  },
  {
    id: ComplaintType.LIQUID_WASTE,
    title: 'Drainage Issue',
    description: 'Blocked drains or sewage problems',
    icon: <Droplets className="w-8 h-8 text-blue-500" />,
    color: 'bg-blue-50'
  },
  {
    id: ComplaintType.MOSQUITO,
    title: 'Mosquito Issue',
    description: 'Stagnant water or fogging requests',
    icon: <Bug className="w-8 h-8 text-orange-500" />,
    color: 'bg-orange-50'
  },
  {
    id: ComplaintType.WATER_SUPPLY,
    title: 'Water Supply',
    description: 'Leakage, contamination or no supply',
    icon: <Waves className="w-8 h-8 text-cyan-500" />,
    color: 'bg-cyan-50'
  },
  {
    id: ComplaintType.AMBULANCE,
    title: 'Ambulance',
    description: 'Request emergency medical transport',
    icon: <Ambulance className="w-8 h-8 text-red-500" />,
    color: 'bg-red-50'
  }
];

export const ESSENTIAL_SERVICES = [
  {
    title: 'Ration Shop (FPS)',
    sub: 'Welfare Distribution Center',
    desc: 'Government Food Supplies & Schemes',
    contact: '+91 98765 43210',
    icon: <ShoppingBag className="w-10 h-10 text-orange-600" />,
    bg: 'bg-orange-50',
    borderColor: 'border-orange-200'
  },
  {
    title: 'Village Bank (SBI)',
    sub: 'Branch Manager',
    desc: 'Banking, Loans & Pensions',
    contact: '+91 88888 77777',
    icon: <Building2 className="w-10 h-10 text-blue-600" />,
    bg: 'bg-blue-50',
    borderColor: 'border-blue-200'
  },
  {
    title: 'Electricity Board',
    sub: 'Local Sub-Station',
    desc: '24/7 Power Failure Support',
    contact: '+91 99900 11122',
    icon: <Zap className="w-10 h-10 text-yellow-600" />,
    bg: 'bg-yellow-50',
    borderColor: 'border-yellow-200'
  },
  {
    title: 'PHC Health Center',
    sub: 'Primary Medical Care',
    desc: 'Doctors, Vaccines & First Aid',
    contact: '+91 102',
    icon: <HeartPulse className="w-10 h-10 text-rose-600" />,
    bg: 'bg-rose-50',
    borderColor: 'border-rose-200'
  },
  {
    title: 'Water Department',
    sub: 'Village Water Works',
    desc: 'Supply Leakage & Pipeline Support',
    contact: '+91 77777 66666',
    icon: <Waves className="w-10 h-10 text-cyan-600" />,
    bg: 'bg-cyan-50',
    borderColor: 'border-cyan-200'
  }
];

export const STATUS_COLORS = {
  'Pending': 'text-yellow-600 bg-yellow-100',
  'In Progress': 'text-blue-600 bg-blue-100',
  'Resolved': 'text-green-600 bg-green-100'
};
