import { useState } from 'react';
import { Play, Pause, RotateCcw, Zap, ShieldCheck } from 'lucide-react';
import { api, getApiErrorMessage } from '../api/client';

export default function AdminControls({ match, matchId = 'demo', onActionComplete }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(null);

  async function runSimulate(payload, label) {
    setBusy(true);
    setMessage(null);
    try {
      const res = await api.post(`/matches/${matchId}/simulate`, payload);
      setMessage({
        type: 'success',
        text: res.data?.ball
          ? `${label}: Ball #${res.data.ball.seq} (${res.data.ball.overDisplay}) — ${res.data.ball.eventLabel}`
          : `${label} completed successfully.`,
      });
      onActionComplete?.(res.data);
    } catch (err) {
      setMessage({
        type: 'error',
        text: getApiErrorMessage(err, `${label} failed.`),
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-2xl border border-turf-500/30 bg-pitch-900/90 p-5 shadow-xl shadow-black/25">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-turf-400" />
          <h2 className="text-base font-bold text-white">Simulator Control Console</h2>
        </div>
        <span
          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
            match?.simulatorPaused
              ? 'bg-amber-500/20 text-amber-300'
              : 'bg-turf-500/20 text-turf-400'
          }`}
        >
          {match?.simulatorPaused ? 'Paused' : 'Auto-Running (3s)'}
        </span>
      </div>

      <p className="mt-1.5 text-xs text-slate-400">
        Control the live match simulator for <code className="font-mono text-turf-400">{matchId}</code>.
        Protected by JWT + server-side admin role authorization.
      </p>

      <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <button
          onClick={() => runSimulate({ action: 'step' }, 'Bowl Delivery')}
          disabled={busy}
          className="flex items-center justify-center gap-1.5 rounded-xl bg-turf-500 px-3 py-2.5 text-xs font-bold text-pitch-950 transition hover:bg-turf-400 disabled:opacity-50"
        >
          <Zap className="h-4 w-4" />
          Bowl Next
        </button>

        {match?.simulatorPaused ? (
          <button
            onClick={() => runSimulate({ action: 'resume' }, 'Resume Simulator')}
            disabled={busy}
            className="flex items-center justify-center gap-1.5 rounded-xl border border-turf-500/40 bg-turf-500/15 px-3 py-2.5 text-xs font-semibold text-turf-300 transition hover:bg-turf-500/25 disabled:opacity-50"
          >
            <Play className="h-4 w-4" />
            Resume
          </button>
        ) : (
          <button
            onClick={() => runSimulate({ action: 'pause' }, 'Pause Simulator')}
            disabled={busy}
            className="flex items-center justify-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/15 px-3 py-2.5 text-xs font-semibold text-amber-300 transition hover:bg-amber-500/25 disabled:opacity-50"
          >
            <Pause className="h-4 w-4" />
            Pause
          </button>
        )}

        <button
          onClick={() => runSimulate({ action: 'reset' }, 'Reset Match')}
          disabled={busy}
          className="col-span-2 flex items-center justify-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2.5 text-xs font-semibold text-rose-300 transition hover:bg-rose-500/20 disabled:opacity-50 sm:col-span-2"
        >
          <RotateCcw className="h-4 w-4" />
          Start New Edition
        </button>
      </div>

      {/* Deterministic outcome triggers for demos & verification */}
      <div className="mt-4 border-t border-pitch-700/60 pt-4">
        <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          Force Specific Delivery (Demo / Judge Testing)
        </div>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
          {[
            { label: 'Dot (0)', payload: { runs: 0 }, cls: 'hover:border-slate-500 text-slate-200' },
            { label: 'Single (1)', payload: { runs: 1 }, cls: 'hover:border-slate-500 text-slate-200' },
            { label: 'Four (4)', payload: { runs: 4 }, cls: 'hover:border-sky-400 text-sky-300' },
            { label: 'Six (6)', payload: { runs: 6 }, cls: 'hover:border-turf-400 text-turf-400' },
            { label: 'Wicket (W)', payload: { isWicket: true }, cls: 'hover:border-rose-400 text-rose-300' },
            { label: 'Wide (wd)', payload: { extraType: 'wide', runs: 1 }, cls: 'hover:border-amber-400 text-amber-300' },
          ].map((btn) => (
            <button
              key={btn.label}
              onClick={() => runSimulate(btn.payload, btn.label)}
              disabled={busy}
              className={`rounded-lg border border-pitch-700 bg-pitch-950/70 px-2 py-2 text-xs font-semibold transition disabled:opacity-50 ${btn.cls}`}
            >
              {btn.label}
            </button>
          ))}
        </div>
      </div>

      {message && (
        <div
          className={`mt-4 rounded-xl border px-3 py-2 text-xs ${
            message.type === 'success'
              ? 'border-turf-500/30 bg-turf-500/10 text-turf-300'
              : 'border-rose-500/30 bg-rose-500/10 text-rose-300'
          }`}
        >
          {message.text}
        </div>
      )}
    </div>
  );
}
