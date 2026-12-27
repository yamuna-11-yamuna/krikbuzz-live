import { Sparkles, Activity } from 'lucide-react';
import { formatBallBadge, formatTime } from '../utils/formatters';

export default function BallFeed({ balls }) {
  const ordered = [...balls].sort((a, b) => b.seq - a.seq);

  return (
    <div className="flex h-[540px] flex-col rounded-2xl border border-pitch-700/80 bg-pitch-900/90 shadow-lg shadow-black/20">
      <div className="flex items-center justify-between border-b border-pitch-700/60 px-4 py-3">
        <div className="flex items-center gap-2">
          <Activity className="h-4 w-4 text-turf-400" />
          <h2 className="text-sm font-bold text-white">Ball-by-Ball Commentary</h2>
        </div>
        <span className="rounded-full bg-pitch-800 px-2.5 py-0.5 font-mono text-[11px] text-slate-300">
          {ordered.length} balls
        </span>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-2.5 scrollbar-thin">
        {ordered.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center text-center text-slate-400">
            <Activity className="mb-2 h-8 w-8 text-pitch-600" />
            <p className="text-sm font-medium">Waiting for live deliveries...</p>
            <p className="mt-1 text-xs text-slate-500">
              The demo simulator bowls a new delivery every 3 seconds.
            </p>
          </div>
        ) : (
          ordered.map((ball) => {
            const badge = formatBallBadge(ball);
            return (
              <div
                key={ball.seq}
                className="animate-slide-in rounded-xl border border-pitch-700/60 bg-pitch-950/60 p-3 transition hover:border-pitch-600"
              >
                <div className="flex items-start gap-3">
                  <div className="flex flex-col items-center gap-1 shrink-0">
                    <div
                      className={`flex h-9 w-9 items-center justify-center rounded-full border font-mono text-xs ${badge.className}`}
                    >
                      {badge.label}
                    </div>
                    <span className="font-mono text-[10px] font-semibold text-slate-400">
                      {ball.overDisplay}
                    </span>
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="text-xs font-semibold text-slate-200">
                        {ball.bowler} <span className="text-slate-500">to</span> {ball.batter}
                      </div>
                      <div className="flex items-center gap-1.5 font-mono text-[10px] text-slate-400">
                        <span>#{ball.seq}</span>
                        {ball.scoreSnapshot && (
                          <span className="rounded bg-pitch-800 px-1.5 py-0.5 text-slate-300">
                            {ball.scoreSnapshot.runs}/{ball.scoreSnapshot.wickets}
                          </span>
                        )}
                        {!ball.legalBall && (
                          <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-amber-300">
                            extra
                          </span>
                        )}
                      </div>
                    </div>

                    <p className="mt-1.5 text-sm leading-relaxed text-slate-300">
                      {ball.commentary}
                    </p>

                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-500">
                      <span className="inline-flex items-center gap-1">
                        <Sparkles className="h-3 w-3 text-turf-400" />
                        {ball.commentarySource === 'gemini'
                          ? 'Gemini AI'
                          : ball.commentarySource === 'groq'
                            ? 'Groq AI'
                            : 'Live Commentary'}
                        {ball.overCompleted && (
                          <span className="ml-2 rounded bg-turf-500/15 px-1.5 py-0.5 font-semibold text-turf-400">
                            End of Over {ball.over}
                          </span>
                        )}
                      </span>
                      <span>{formatTime(ball.timestamp)}</span>
                    </div>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
