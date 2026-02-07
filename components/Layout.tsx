
import React from 'react';

interface LayoutProps {
  children: React.ReactNode;
  title?: string;
  onBack?: () => void;
  actions?: React.ReactNode;
  theme?: 'emerald' | 'indigo';
}

const Layout: React.FC<LayoutProps> = ({ children, title, onBack, actions, theme = 'emerald' }) => {
  const bgColor = theme === 'indigo' ? 'bg-indigo-700' : 'bg-emerald-700';
  
  return (
    <div className="flex flex-col min-h-screen max-w-md mx-auto bg-white relative overflow-hidden ring-1 ring-slate-100">
      {title && (
        <header className={`sticky top-0 z-50 ${bgColor} text-white px-6 pt-12 pb-8 flex items-center justify-between shadow-xl rounded-b-[2.5rem]`}>
          <div className="flex items-center space-x-4">
            {onBack && (
              <button onClick={onBack} className="p-3 bg-white/10 hover:bg-white/20 rounded-2xl transition-all border-2 border-white/10">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M15 19l-7-7 7-7" />
                </svg>
              </button>
            )}
            <div>
              <h1 className="text-xl font-bold tracking-tight leading-none">{title}</h1>
              <p className="text-[10px] font-bold text-white/50 uppercase tracking-[0.2em] mt-1">Verified System</p>
            </div>
          </div>
          <div className="flex items-center">{actions}</div>
        </header>
      )}
      <main className="flex-1 p-6 overflow-y-auto no-scrollbar pb-32">
        {children}
      </main>
    </div>
  );
};

export default Layout;
