import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Lock, Target, CheckCircle2, AlertCircle, Trophy } from 'lucide-react';
import { api, getApiErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';

const BUCKETS = [
  { id: '0-5', label: '0–5 runs', desc: 'Tight over' },
  { id: '6-10', label: '6–10 runs', desc: 'Steady over' },
  { id: '11+', label: '11+ runs', desc: 'Big over' },
];

export default function PredictionPanel({ match, matchId, scoreEvent, onPredictionSubmitted }) {
  const { isAuthenticated } = useAuth();
  const [selectedBucket, setSelectedBucket] = useState('6-10');
  const [selectedOver, setSelectedOver] = useState(null);
  const [myPredictions, setMyPredictions] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const nextOpenOver = match
    ? Math.min(match.oversLimit, Math.max(1, (match.startedOver || 0) + 1))
    : 1;

  useEffect(() => {
    setSelectedOver((prev) => {
      if (!prev || prev <= (match?.startedOver || 0)) {
        return nextOpenOver;
      }
      return prev;
    });
  }, [nextOpenOver, match?.startedOver]);

  const fetchMyPredictions = useCallback(async () => {
    if (!isAuthenticated) {
      setMyPredictions([]);
      return;
    }
    try {
      const res = await api.get(`/matches/${matchId}/predictions`);
      setMyPredictions(res.data?.predictions || []);
    } catch {
      // Ignore silent fetch error
    }
  }, [isAuthenticated, matchId]);

  useEffect(() => {
    fetchMyPredictions();
  }, [fetchMyPredictions, scoreEvent]);

  const overOptions = [];
  if (match) {
    for (let i = 0; i < 4; i++) {
      const ov = nextOpenOver + i;
      if (ov <= match.oversLimit) overOptions.push(ov);
    }
  }

  const currentEditionPredictions = myPredictions.filter(
    (p) => !match || (p.edition === match.edition && p.inningsNumber === match.inningsNumber)
  );
  const alreadyPredictedSelected = currentEditionPredictions.find((p) => p.over === selectedOver);
  const isSelectedLocked = match ? selectedOver <= (match.startedOver || 0) : false;

  async function handleSubmit() {
    if (!selectedOver || !selectedBucket) return;
    setSubmitting(true);
    setFeedback(null);
    try {
      await api.post(`/matches/${matchId}/predictions`, {
        over: selectedOver,
        bucket: selectedBucket,
      });
      setFeedback({
        type: 'success',
        text: `Locked in "${selectedBucket}" for Over ${selectedOver}!`,
      });
      await fetchMyPredictions();
      onPredictionSubmitted?.();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: getApiErrorMessage(err, 'Could not submit prediction.'),
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="rounded-2xl border border-pitch-700/80 bg-pitch-900/90 p-4 shadow-lg shadow-black/20">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Target className="h-4 w-4 text-turf-400" />
          <h2 className="text-sm font-bold text-white">Predict Next Over Runs</h2>
        </div>
        <span className="rounded-full bg-turf-500/15 px-2 py-0.5 text-[10px] font-semibold text-turf-400">
          Exact +10 • Adj +3
        </span>
      </div>

      {!isAuthenticated ? (
        <div className="mt-4 rounded-xl border border-pitch-700/70 bg-pitch-950/60 p-4 text-center">
          <Lock className="mx-auto mb-2 h-6 w-6 text-slate-500" />
          <p className="text-sm font-medium text-slate-200">Sign in to make over predictions</p>
          <p className="mt-1 text-xs text-slate-400">
            Predict runs before the over starts and climb the live leaderboard.
          </p>
          <Link
            to="/auth"
            className="mt-3 inline-flex rounded-lg bg-turf-500 px-4 py-1.5 text-xs font-bold text-pitch-950 transition hover:bg-turf-400"
          >
            Login / Sign Up
          </Link>
        </div>
      ) : (
        <div className="mt-3 space-y-3">
          {/* Over selector */}
          <div>
            <div className="mb-1.5 flex items-center justify-between text-[11px] text-slate-400">
              <span>Select open over</span>
              <span>Locked through Over {match?.startedOver || 0}</span>
            </div>
            <div className="grid grid-cols-4 gap-2">
              {overOptions.map((ov) => {
                const predicted = currentEditionPredictions.find((p) => p.over === ov);
                const active = selectedOver === ov;
                return (
                  <button
                    key={ov}
                    onClick={() => setSelectedOver(ov)}
                    className={`rounded-lg border px-2 py-1.5 text-xs font-mono font-semibold transition ${
                      active
                        ? 'border-turf-500 bg-turf-500/20 text-turf-300'
                        : 'border-pitch-700 bg-pitch-950/60 text-slate-300 hover:border-pitch-600'
                    }`}
                  >
                    Ov {ov}
                    {predicted && (
                      <span className="block text-[9px] font-sans text-turf-400">
                        ✓ {predicted.bucket}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Bucket buttons */}
          <div className="grid grid-cols-3 gap-2">
            {BUCKETS.map((b) => {
              const active = selectedBucket === b.id;
              return (
                <button
                  key={b.id}
                  onClick={() => setSelectedBucket(b.id)}
                  className={`rounded-xl border px-2 py-2.5 text-center transition ${
                    active
                      ? 'border-turf-500 bg-turf-500/20 text-white shadow-sm shadow-turf-500/20'
                      : 'border-pitch-700 bg-pitch-950/60 text-slate-300 hover:border-pitch-600'
                  }`}
                >
                  <div className="font-mono text-sm font-bold">{b.label}</div>
                  <div className="text-[10px] text-slate-400">{b.desc}</div>
                </button>
              );
            })}
          </div>

          <button
            onClick={handleSubmit}
            disabled={submitting || isSelectedLocked || Boolean(alreadyPredictedSelected)}
            className="w-full rounded-xl bg-turf-500 py-2.5 text-sm font-bold text-pitch-950 transition hover:bg-turf-400 disabled:cursor-not-allowed disabled:bg-pitch-700 disabled:text-slate-400"
          >
            {alreadyPredictedSelected
              ? `Predicted ${alreadyPredictedSelected.bucket} for Over ${selectedOver}`
              : isSelectedLocked
                ? `Over ${selectedOver} Locked`
                : submitting
                  ? 'Submitting...'
                  : `Submit Prediction for Over ${selectedOver}`}
          </button>

          {feedback && (
            <div
              className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-xs ${
                feedback.type === 'success'
                  ? 'border-turf-500/30 bg-turf-500/10 text-turf-300'
                  : 'border-rose-500/30 bg-rose-500/10 text-rose-300'
              }`}
            >
              {feedback.type === 'success' ? (
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              ) : (
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              )}
              <span>{feedback.text}</span>
            </div>
          )}

          {scoreEvent && (
            <div className="flex items-center gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
              <Trophy className="h-4 w-4 shrink-0 text-amber-400" />
              <span>
                Over {scoreEvent.over} scored! Actual runs: <strong>{scoreEvent.actualRuns}</strong>
              </span>
            </div>
          )}

          {/* User prediction history */}
          {myPredictions.length > 0 && (
            <div className="border-t border-pitch-700/60 pt-2.5">
              <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Your Recent Picks
              </div>
              <div className="max-h-32 space-y-1.5 overflow-y-auto scrollbar-thin pr-1">
                {myPredictions.slice(0, 6).map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between rounded-lg bg-pitch-950/60 px-2.5 py-1.5 text-xs"
                  >
                    <span className="font-mono text-slate-300">
                      Ov {p.over} <span className="text-slate-500">({p.bucket})</span>
                    </span>
                    {p.scored ? (
                      <span
                        className={`font-semibold ${
                          p.resultType === 'exact'
                            ? 'text-turf-400'
                            : p.resultType === 'adjacent'
                              ? 'text-amber-300'
                              : 'text-slate-500'
                        }`}
                      >
                        {p.actualRuns} runs • +{p.pointsAwarded} pts
                      </span>
                    ) : (
                      <span className="text-[11px] text-slate-400">
                        {p.locked ? 'Locked' : 'Open'}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
