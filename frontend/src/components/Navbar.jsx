import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Radio, ShieldCheck, LogOut, LogIn, User, Wifi, WifiOff } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function Navbar({ connected, reconnecting, lastSeq }) {
  const { user, isAuthenticated, isAdmin, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    navigate('/auth');
  }

  return (
    <header className="sticky top-0 z-40 border-b border-pitch-700/70 bg-pitch-950/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
        <Link to="/" className="flex items-center gap-2.5 group">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-turf-400 to-turf-600 text-pitch-950 shadow-lg shadow-turf-500/20">
            <Radio className="h-5 w-5" />
          </div>
          <div className="leading-tight">
            <div className="flex items-center gap-1.5 font-extrabold tracking-tight text-white">
              Krikbuzz <span className="text-turf-400">Live</span>
            </div>
            <div className="hidden text-[11px] font-medium text-slate-400 sm:block">
              Real-Time AI Cricket Hub
            </div>
          </div>
        </Link>

        <nav className="flex items-center gap-2 sm:gap-3">
          {connected !== undefined && (
            <div
              className={`hidden items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium md:flex ${
                connected
                  ? 'border-turf-500/30 bg-turf-500/10 text-turf-400'
                  : 'border-amber-500/30 bg-amber-500/10 text-amber-300'
              }`}
              title={`Socket.IO /ws • Latest sequence #${lastSeq || 0}`}
            >
              {connected ? (
                <>
                  <Wifi className="h-3.5 w-3.5" />
                  <span>WS Live</span>
                  <span className="font-mono text-[10px] text-turf-300/80">#{lastSeq || 0}</span>
                </>
              ) : (
                <>
                  <WifiOff className="h-3.5 w-3.5" />
                  <span>{reconnecting ? 'Reconnecting...' : 'Offline'}</span>
                </>
              )}
            </div>
          )}

          <Link
            to="/"
            className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${
              location.pathname === '/'
                ? 'bg-pitch-800 text-turf-400'
                : 'text-slate-300 hover:bg-pitch-850 hover:text-white'
            }`}
          >
            Live Match
          </Link>

          {isAdmin && (
            <Link
              to="/admin"
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                location.pathname === '/admin'
                  ? 'bg-turf-500/20 text-turf-400 border border-turf-500/30'
                  : 'text-slate-300 hover:bg-pitch-850 hover:text-white'
              }`}
            >
              <ShieldCheck className="h-4 w-4" />
              <span className="hidden sm:inline">Admin</span>
            </Link>
          )}

          {isAuthenticated ? (
            <div className="flex items-center gap-2 pl-1">
              <div className="hidden items-center gap-1.5 rounded-lg border border-pitch-700 bg-pitch-900 px-2.5 py-1.5 text-xs sm:flex">
                <User className="h-3.5 w-3.5 text-turf-400" />
                <span className="font-medium text-slate-200">{user?.name}</span>
                <span
                  className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                    user?.role === 'admin'
                      ? 'bg-amber-500/20 text-amber-300'
                      : 'bg-turf-500/15 text-turf-400'
                  }`}
                >
                  {user?.role}
                </span>
              </div>
              <button
                onClick={handleLogout}
                className="flex items-center gap-1 rounded-lg border border-pitch-700 bg-pitch-900 px-2.5 py-1.5 text-xs font-medium text-slate-300 transition hover:border-rose-500/40 hover:text-rose-300"
                title="Sign out"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Logout</span>
              </button>
            </div>
          ) : (
            <Link
              to="/auth"
              className="flex items-center gap-1.5 rounded-lg bg-turf-500 px-3 py-1.5 text-sm font-semibold text-pitch-950 transition hover:bg-turf-400"
            >
              <LogIn className="h-4 w-4" />
              <span>Sign In</span>
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}
