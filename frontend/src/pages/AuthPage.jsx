import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Radio, ArrowRight, ShieldCheck, AlertCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getApiErrorMessage } from '../api/client';

export default function AuthPage() {
  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const { login, signup } = useAuth();
  const navigate = useNavigate();

  async function handleSubmit(e) {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      if (mode === 'login') {
        await login(email, password);
      } else {
        await signup(name, email, password);
      }
      navigate('/');
    } catch (err) {
      setError(getApiErrorMessage(err, 'Authentication failed.'));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4 py-12">
      <Link to="/" className="mb-8 flex items-center gap-3">
        <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-turf-400 to-turf-600 text-pitch-950 shadow-lg shadow-turf-500/25">
          <Radio className="h-6 w-6" />
        </div>
        <div>
          <div className="text-2xl font-extrabold tracking-tight text-white">
            Krikbuzz <span className="text-turf-400">Live</span>
          </div>
          <div className="text-xs text-slate-400">Live Cricket • Predictions • AI Chat</div>
        </div>
      </Link>

      <div className="w-full max-w-md rounded-2xl border border-pitch-700/80 bg-pitch-900/95 p-6 shadow-2xl shadow-black/40 sm:p-8">
        <div className="mb-6 grid grid-cols-2 rounded-xl border border-pitch-700 bg-pitch-950 p-1">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError('');
            }}
            className={`rounded-lg py-2 text-sm font-semibold transition ${
              mode === 'login'
                ? 'bg-turf-500 text-pitch-950 shadow'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('signup');
              setError('');
            }}
            className={`rounded-lg py-2 text-sm font-semibold transition ${
              mode === 'signup'
                ? 'bg-turf-500 text-pitch-950 shadow'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Create Account
          </button>
        </div>

        <h1 className="text-lg font-bold text-white">
          {mode === 'login' ? 'Welcome back, cricket fan' : 'Join Krikbuzz Live'}
        </h1>
        <p className="mt-1 text-xs text-slate-400">
          {mode === 'login'
            ? 'Sign in to submit predictions, chat live, and climb the leaderboard.'
            : 'Create your fan account to predict overs and join the stadium chat.'}
        </p>

        {error && (
          <div className="mt-4 flex items-start gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2.5 text-xs text-rose-300">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {mode === 'signup' && (
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">Full Name</label>
              <input
                type="text"
                required
                minLength={2}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Virat Fan"
                className="w-full rounded-xl border border-pitch-700 bg-pitch-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 outline-none transition focus:border-turf-500"
              />
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">Email Address</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="fan@example.com"
              className="w-full rounded-xl border border-pitch-700 bg-pitch-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 outline-none transition focus:border-turf-500"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">Password</label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-xl border border-pitch-700 bg-pitch-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 outline-none transition focus:border-turf-500"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-turf-500 py-2.5 text-sm font-bold text-pitch-950 transition hover:bg-turf-400 disabled:opacity-60"
          >
            <span>
              {loading
                ? 'Please wait...'
                : mode === 'login'
                  ? 'Sign In'
                  : 'Create Fan Account'}
            </span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>

        <div className="mt-5 rounded-xl border border-pitch-700/70 bg-pitch-950/70 p-3 text-[11px] text-slate-400">
          <div className="flex items-center gap-1.5 font-semibold text-slate-200">
            <ShieldCheck className="h-3.5 w-3.5 text-turf-400" />
            Role-based access enabled
          </div>
          <p className="mt-1">
            Self-registration assigns the <span className="text-turf-400">fan</span> role. Default
            seeded admin login is documented in <code className="font-mono">README.md</code>.
          </p>
        </div>

        <div className="mt-4 text-center">
          <Link to="/" className="text-xs font-medium text-slate-400 hover:text-turf-400">
            ← Back to live scoreboard
          </Link>
        </div>
      </div>
    </div>
  );
}
