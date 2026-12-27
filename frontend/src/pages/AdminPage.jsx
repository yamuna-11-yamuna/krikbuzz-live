import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ShieldAlert, Server, Database, Cpu } from 'lucide-react';
import Navbar from '../components/Navbar';
import AdminControls from '../components/AdminControls';
import ScoreboardHeader from '../components/ScoreboardHeader';
import BallFeed from '../components/BallFeed';
import { useAuth } from '../context/AuthContext';
import { useMatchSocket } from '../hooks/useMatchSocket';
import { api } from '../api/client';

export default function AdminPage() {
  const { isAuthenticated, isAdmin } = useAuth();
  const matchId = 'demo';
  const { match, balls, connected, reconnecting, lastSeq, replayCount, forceResync } =
    useMatchSocket(matchId);
  const [health, setHealth] = useState(null);

  useEffect(() => {
    api
      .get('/health')
      .then((res) => setHealth(res.data))
      .catch(() => setHealth(null));
  }, [lastSeq]);

  return (
    <div className="min-h-screen pb-10">
      <Navbar connected={connected} reconnecting={reconnecting} lastSeq={lastSeq} />

      <main className="mx-auto max-w-7xl space-y-5 px-4 pt-5 sm:px-6">
        {!isAuthenticated || !isAdmin ? (
          <div className="mx-auto max-w-lg rounded-2xl border border-rose-500/40 bg-pitch-900 p-8 text-center shadow-xl">
            <ShieldAlert className="mx-auto h-10 w-10 text-rose-400" />
            <h1 className="mt-3 text-lg font-bold text-white">Admin Authorization Required</h1>
            <p className="mt-2 text-sm text-slate-400">
              Only authenticated administrators can control the match simulator or reset editions.
            </p>
            <div className="mt-5 flex justify-center gap-3">
              <Link
                to="/auth"
                className="rounded-xl bg-turf-500 px-4 py-2 text-xs font-bold text-pitch-950 hover:bg-turf-400"
              >
                Sign In as Admin
              </Link>
              <Link
                to="/"
                className="rounded-xl border border-pitch-700 px-4 py-2 text-xs font-semibold text-slate-300 hover:bg-pitch-800"
              >
                Back to Match
              </Link>
            </div>
          </div>
        ) : (
          <>
            {/* System health cards */}
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-2xl border border-pitch-700/80 bg-pitch-900/90 p-4">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-400">
                  <Server className="h-4 w-4 text-turf-400" />
                  API Status
                </div>
                <div className="mt-1.5 text-lg font-bold text-white">
                  {health?.status === 'ok' ? 'Healthy' : 'Checking...'}
                </div>
                <div className="text-[11px] text-slate-500">
                  Uptime: {health?.uptimeSeconds ?? 0}s
                </div>
              </div>

              <div className="rounded-2xl border border-pitch-700/80 bg-pitch-900/90 p-4">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-400">
                  <Database className="h-4 w-4 text-sky-400" />
                  Database
                </div>
                <div className="mt-1.5 text-lg font-bold text-white">
                  {health?.database?.state || 'unknown'}
                </div>
                <div className="text-[11px] text-slate-500">
                  Mode: {health?.database?.mode || '—'}
                </div>
              </div>

              <div className="rounded-2xl border border-pitch-700/80 bg-pitch-900/90 p-4">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-400">
                  <Cpu className="h-4 w-4 text-amber-400" />
                  AI Engine
                </div>
                <div className="mt-1.5 text-lg font-bold text-white">
                  {health?.ai?.configured ? health.ai.provider.toUpperCase() : 'Fallback Ready'}
                </div>
                <div className="text-[11px] text-slate-500">
                  {health?.ai?.configured
                    ? 'External AI key active'
                    : 'Deterministic grounded fallback active'}
                </div>
              </div>
            </div>

            <AdminControls match={match} matchId={matchId} />

            <ScoreboardHeader
              match={match}
              balls={balls}
              lastSeq={lastSeq}
              replayCount={replayCount}
              onResync={forceResync}
            />

            <BallFeed balls={balls} />
          </>
        )}
      </main>
    </div>
  );
}
