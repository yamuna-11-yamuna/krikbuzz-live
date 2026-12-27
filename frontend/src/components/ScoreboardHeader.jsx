import { Flame, MapPin, RefreshCw, Target, TrendingUp } from 'lucide-react';
import { formatBallBadge, formatEconomy, formatOversFromBalls, formatStrikeRate } from '../utils/formatters';

export default function ScoreboardHeader({ match, balls, lastSeq, replayCount, onResync }) {
  if (!match) return null;

  const recentBalls = [...balls]
    .filter((b) => b.edition === match.edition && b.inningsNumber === match.inningsNumber)
    .slice(-12);

  const battingName = match.battingTeam?.name || match.teams?.teamA?.name || 'Batting Team';
  const bowlingName = match.bowlingTeam?.name || match.teams?.teamB?.name || 'Bowling Team';
  const battingShort = match.battingTeam?.shortName || 'BAT';
  const bowlingShort = match.bowlingTeam?.shortName || 'BWL';

  return (
    <section className="overflow-hidden rounded-2xl border border-pitch-700/80 bg-gradient-to-br from-pitch-900 via-pitch-850 to-pitch-900 shadow-xl shadow-black/30">
      {/* Top match metadata strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-pitch-700/60 bg-pitch-950/50 px-4 py-2.5 sm:px-6">
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-500/15 px-2.5 py-0.5 font-bold uppercase tracking-wider text-rose-400 border border-rose-500/30">
            <span className="h-2 w-2 rounded-full bg-rose-500 animate-live-dot" />
            Live
          </span>
          <span className="font-semibold text-white">{match.series}</span>
          <span className="hidden text-pitch-600 sm:inline">•</span>
          <span className="inline-flex items-center gap-1 text-slate-400">
            <MapPin className="h-3 w-3" />
            {match.venue}
          </span>
        </div>

        <div className="flex items-center gap-2 text-[11px] font-mono text-slate-400">
          <span>ID: {match.matchId}</span>
          <span>•</span>
          <span>Seq #{lastSeq}</span>
          {replayCount > 0 && (
            <span className="rounded bg-turf-500/15 px-1.5 py-0.5 text-turf-400">
              +{replayCount} replayed
            </span>
          )}
          <button
            onClick={onResync}
            className="ml-1 inline-flex items-center gap-1 rounded border border-pitch-700 bg-pitch-900 px-2 py-0.5 text-slate-300 transition hover:border-turf-500/40 hover:text-turf-400"
            title="Request missed deliveries via Socket.IO"
          >
            <RefreshCw className="h-3 w-3" />
            Sync
          </button>
        </div>
      </div>

      {/* Main score display */}
      <div className="grid gap-6 p-4 sm:p-6 lg:grid-cols-12 lg:items-center">
        <div className="lg:col-span-6">
          <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-slate-400">
            <span className="rounded bg-pitch-800 px-2 py-0.5 text-turf-400">
              Innings {match.inningsNumber} / 2
            </span>
            <span>Edition #{match.edition}</span>
            <span>• {match.format}</span>
          </div>

          <div className="mt-3 flex flex-wrap items-baseline gap-x-4 gap-y-1">
            <div className="flex items-center gap-2.5">
              <span
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-xs font-extrabold text-white shadow"
                style={{ backgroundColor: match.battingTeam?.color || '#10b981' }}
              >
                {battingShort}
              </span>
              <span className="text-lg font-bold text-white sm:text-xl">{battingName}</span>
            </div>
            <div className="font-mono text-4xl font-extrabold tracking-tight text-white sm:text-5xl">
              {match.runs}
              <span className="text-turf-400">/</span>
              {match.wickets}
            </div>
            <span className="font-mono text-lg font-semibold text-slate-300">
              ({match.overs} / {match.oversLimit} ov)
            </span>
          </div>

          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate-400">
            <span>
              vs <strong className="text-slate-200">{bowlingName}</strong> ({bowlingShort})
            </span>
            {match.firstInningsSummary?.battingTeam && (
              <span>
                1st Inn: <strong className="text-slate-200">{match.firstInningsSummary.runs}/{match.firstInningsSummary.wickets}</strong> ({match.firstInningsSummary.overs})
              </span>
            )}
          </div>

          {match.target != null && (
            <div className="mt-3 inline-flex items-center gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-1.5 text-xs font-semibold text-amber-300">
              <Target className="h-4 w-4" />
              Target {match.target} • Need {Math.max(0, match.target - match.runs)} runs from{' '}
              {Math.max(0, match.oversLimit * 6 - match.legalBalls)} balls
            </div>
          )}

          {match.lastResult && (
            <p className="mt-2 text-xs font-medium text-turf-400">{match.lastResult}</p>
          )}
        </div>

        {/* Stat pills */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:col-span-6">
          <div className="rounded-xl border border-pitch-700/70 bg-pitch-950/60 p-3">
            <div className="flex items-center gap-1 text-[11px] font-medium uppercase tracking-wider text-slate-400">
              <TrendingUp className="h-3.5 w-3.5 text-turf-400" />
              Run Rate
            </div>
            <div className="mt-1 font-mono text-2xl font-bold text-turf-400">
              {Number(match.runRate || 0).toFixed(2)}
            </div>
          </div>

          <div className="rounded-xl border border-pitch-700/70 bg-pitch-950/60 p-3">
            <div className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
              {match.requiredRunRate != null ? 'Req. RR' : 'Current Over'}
            </div>
            <div className="mt-1 font-mono text-2xl font-bold text-white">
              {match.requiredRunRate != null
                ? Number(match.requiredRunRate).toFixed(2)
                : match.currentOver}
            </div>
          </div>

          <div className="rounded-xl border border-pitch-700/70 bg-pitch-950/60 p-3">
            <div className="flex items-center gap-1 text-[11px] font-medium uppercase tracking-wider text-slate-400">
              <Flame className="h-3.5 w-3.5 text-sky-400" />
              4s / 6s
            </div>
            <div className="mt-1 font-mono text-2xl font-bold text-white">
              <span className="text-sky-400">{match.score?.fours ?? match.fours ?? 0}</span>
              <span className="mx-1 text-slate-500">/</span>
              <span className="text-turf-400">{match.score?.sixes ?? match.sixes ?? 0}</span>
            </div>
          </div>

          <div className="rounded-xl border border-pitch-700/70 bg-pitch-950/60 p-3">
            <div className="text-[11px] font-medium uppercase tracking-wider text-slate-400">Extras</div>
            <div className="mt-1 font-mono text-2xl font-bold text-amber-300">
              {match.score?.extras?.total ?? 0}
            </div>
            <div className="text-[10px] text-slate-500">
              wd {match.score?.extras?.wides ?? 0} • nb {match.score?.extras?.noBalls ?? 0}
            </div>
          </div>
        </div>
      </div>

      {/* On-crease batters & bowler bar */}
      <div className="grid gap-3 border-t border-pitch-700/60 bg-pitch-950/40 px-4 py-3 sm:grid-cols-3 sm:px-6">
        <div className="flex items-center justify-between rounded-lg border border-pitch-700/60 bg-pitch-900/70 px-3 py-2 text-xs">
          <div>
            <div className="text-[10px] uppercase tracking-wider text-turf-400">Striker *</div>
            <div className="font-semibold text-white">{match.striker?.name || '—'}</div>
          </div>
          <div className="text-right font-mono">
            <div className="font-bold text-white">
              {match.striker ? `${match.striker.runs} (${match.striker.balls})` : '—'}
            </div>
            <div className="text-[10px] text-slate-400">
              SR {match.striker ? formatStrikeRate(match.striker.runs, match.striker.balls) : '0.0'}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between rounded-lg border border-pitch-700/60 bg-pitch-900/70 px-3 py-2 text-xs">
          <div>
            <div className="text-[10px] uppercase tracking-wider text-slate-400">Non-Striker</div>
            <div className="font-semibold text-slate-200">{match.nonStriker?.name || '—'}</div>
          </div>
          <div className="text-right font-mono">
            <div className="font-bold text-slate-200">
              {match.nonStriker ? `${match.nonStriker.runs} (${match.nonStriker.balls})` : '—'}
            </div>
            <div className="text-[10px] text-slate-400">
              SR {match.nonStriker ? formatStrikeRate(match.nonStriker.runs, match.nonStriker.balls) : '0.0'}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between rounded-lg border border-pitch-700/60 bg-pitch-900/70 px-3 py-2 text-xs">
          <div>
            <div className="text-[10px] uppercase tracking-wider text-amber-400">Bowler</div>
            <div className="font-semibold text-white">{match.currentBowler?.name || '—'}</div>
          </div>
          <div className="text-right font-mono">
            <div className="font-bold text-white">
              {match.currentBowler
                ? `${match.currentBowler.wickets}/${match.currentBowler.runsConceded} (${formatOversFromBalls(match.currentBowler.legalBalls)})`
                : '—'}
            </div>
            <div className="text-[10px] text-slate-400">
              Econ{' '}
              {match.currentBowler
                ? formatEconomy(match.currentBowler.runsConceded, match.currentBowler.legalBalls)
                : '0.00'}
            </div>
          </div>
        </div>
      </div>

      {/* Recent balls strip */}
      <div className="flex items-center gap-2 overflow-x-auto border-t border-pitch-700/60 px-4 py-2.5 sm:px-6 scrollbar-thin">
        <span className="shrink-0 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          Recent:
        </span>
        {recentBalls.length === 0 ? (
          <span className="text-xs text-slate-500">Waiting for first delivery...</span>
        ) : (
          recentBalls.map((ball) => {
            const badge = formatBallBadge(ball);
            return (
              <div
                key={ball.seq}
                className={`flex h-8 min-w-[2rem] shrink-0 items-center justify-center rounded-full border px-2 font-mono text-xs ${badge.className}`}
                title={`#${ball.seq} • ${ball.overDisplay} • ${ball.batter} vs ${ball.bowler}`}
              >
                {badge.label}
              </div>
            );
          })
        )}
      </div>
    </section>
  );
}
