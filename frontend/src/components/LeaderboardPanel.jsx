import { Trophy, Medal } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function LeaderboardPanel({ leaderboard = [] }) {
  const { user } = useAuth();

  return (
    <div className="rounded-2xl border border-pitch-700/80 bg-pitch-900/90 p-4 shadow-lg shadow-black/20">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Trophy className="h-4 w-4 text-amber-400" />
          <h2 className="text-sm font-bold text-white">Prediction Leaderboard</h2>
        </div>
        <span className="text-[11px] text-slate-400">Top {leaderboard.length}</span>
      </div>

      <div className="mt-3 space-y-2 max-h-64 overflow-y-auto scrollbar-thin pr-1">
        {leaderboard.length === 0 ? (
          <div className="rounded-xl border border-dashed border-pitch-700 bg-pitch-950/40 p-4 text-center text-xs text-slate-400">
            No predictions yet. Be the first fan on the board!
          </div>
        ) : (
          leaderboard.map((row) => {
            const isMe = user && row.userId === user.id;
            const rankColor =
              row.rank === 1
                ? 'text-amber-300 bg-amber-500/20 border-amber-500/30'
                : row.rank === 2
                  ? 'text-slate-200 bg-slate-400/20 border-slate-400/30'
                  : row.rank === 3
                    ? 'text-orange-300 bg-orange-500/20 border-orange-500/30'
                    : 'text-slate-400 bg-pitch-800 border-pitch-700';

            return (
              <div
                key={row.userId}
                className={`flex items-center justify-between rounded-xl border px-3 py-2 text-xs transition ${
                  isMe
                    ? 'border-turf-500/50 bg-turf-500/10'
                    : 'border-pitch-700/60 bg-pitch-950/60'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border font-mono text-[11px] font-bold ${rankColor}`}
                  >
                    {row.rank <= 3 ? <Medal className="h-3.5 w-3.5" /> : row.rank}
                  </span>
                  <div className="min-w-0">
                    <div className="truncate font-semibold text-white">
                      {row.name} {isMe && <span className="text-turf-400">(you)</span>}
                    </div>
                    <div className="text-[10px] text-slate-400">
                      {row.exactHits} exact • {row.adjacentHits} adj • {row.predictionsCount} picks
                    </div>
                  </div>
                </div>
                <div className="shrink-0 text-right font-mono">
                  <div className="text-sm font-extrabold text-turf-400">{row.totalPoints}</div>
                  <div className="text-[9px] uppercase text-slate-500">pts</div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
