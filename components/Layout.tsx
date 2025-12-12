import React from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { authService } from '../services/mockBackend';

export const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const user = authService.getCurrentUser();

  const handleLogout = () => {
    authService.logout();
    navigate('/');
  };

  // Check if we are inside a tournament detail page
  const isTournamentPage = location.pathname.startsWith('/tournament/');

  if (!user && location.pathname !== '/') {
    return <>{children}</>;
  }

  return (
    <div className="min-h-screen bg-fifa-dark text-white font-sans flex flex-col md:flex-row">
      {/* Sidebar / Navbar */}
      {user && (
        <nav className={`w-full md:w-64 bg-fifa-card border-b md:border-r border-gray-700 flex flex-col p-4 z-50 transition-all ${isTournamentPage ? 'hidden md:flex' : 'flex'}`}>
          <div className="mb-8 flex items-center space-x-2">
            <div className="w-8 h-8 bg-gradient-to-tr from-fifa-accent to-fifa-purple rounded-full shadow-lg shadow-blue-500/20"></div>
            <h1 className="text-xl font-display font-bold tracking-tighter">FIFA TOURNAMENT</h1>
          </div>

          <div className="flex flex-col space-y-2 flex-grow">
            <NavItem to="/dashboard" label="Panel" active={location.pathname === '/dashboard'} icon="📊" />
            <NavItem to="/history" label="Kariyer Geçmişi" active={location.pathname === '/history'} icon="📜" />
            <NavItem to="/teams" label="Takımlar" active={location.pathname === '/teams'} icon="🛡️" />
            <NavItem to="/profile" label="Profilim" active={location.pathname === '/profile'} icon="👤" />
          </div>

          <div className="mt-auto pt-4 border-t border-gray-700">
            <div className="flex items-center space-x-3 mb-4 p-2 bg-gray-800/50 rounded-lg">
              <img src={user.avatar} className="w-10 h-10 rounded-full border border-gray-500 object-cover" />
              <div className="overflow-hidden">
                <p className="font-bold text-sm truncate">{user.username}</p>
                <p className="text-[10px] text-green-400 flex items-center"><span className="w-1.5 h-1.5 bg-green-500 rounded-full mr-1"></span> Çevrimiçi</p>
              </div>
            </div>
            <button onClick={handleLogout} className="w-full py-2 bg-red-900/30 hover:bg-red-900/50 text-red-200 text-sm rounded border border-red-900/50 transition">
              Çıkış Yap
            </button>
          </div>
        </nav>
      )}

      {/* Mobile Header for Tournament Page (Back Button) */}
      {user && isTournamentPage && (
        <div className="md:hidden bg-fifa-card p-4 border-b border-gray-700 flex items-center justify-between sticky top-0 z-50">
           <button onClick={() => navigate('/dashboard')} className="flex items-center text-gray-300 hover:text-white">
              <span className="text-xl mr-2">←</span> 
              <span className="font-bold text-sm">Panele Dön</span>
           </button>
           <div className="text-xs font-bold text-fifa-accent">Turnuva Modu</div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-grow p-4 md:p-8 overflow-y-auto">
        {children}
      </main>
    </div>
  );
};

const NavItem = ({ to, label, active, icon }: { to: string, label: string, active: boolean, icon: string }) => {
  const navigate = useNavigate();
  return (
    <button 
      onClick={() => navigate(to)}
      className={`text-left px-4 py-3 rounded-lg font-medium transition-all flex items-center space-x-3 ${
        active 
          ? 'bg-fifa-accent text-fifa-dark shadow-lg shadow-blue-500/20 font-bold' 
          : 'text-gray-400 hover:text-white hover:bg-white/5'
      }`}
    >
      <span className="text-lg">{icon}</span>
      <span>{label}</span>
    </button>
  );
};