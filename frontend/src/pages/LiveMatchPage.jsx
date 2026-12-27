import { useState } from 'react';
import { Loader2, AlertTriangle, BarChart3 } from 'lucide-react';
import Navbar from '../components/Navbar';
import ScoreboardHeader from '../components/ScoreboardHeader';
import BallFeed from '../components/BallFeed';
import PredictionPanel from '../components/PredictionPanel';
import LeaderboardPanel from '../components/LeaderboardPanel';
import FanChatPanel from '../components/FanChatPanel';
import AskMatchPanel from '../components/AskMatchPanel';
import { useMatchSocket } from '../hooks/useMatchSocket';
import { formatEconomy, formatOversFromBalls, formatStrikeRate } from '../utils/formatters';

export default function LiveMatchPage() {
  const matchId = 'demo';
  const [activeTab, setActiveTab] = useState('commentary');
  const {
    match,
    balls,
    messages,
    leaderboard,
    connected,
    reconnecting,
    lastSeq,
    replayCount,
    loading,
    error,
    scoreEvent,
    refreshLeaderboard,
    forceResync,
  } = useMatchSocket(matchId);

  const activeBatters = (match?.batters || []).filter(
    (b) => b.balls > 0 || b.runs > 0 || b.isOut
  );
  const activeBowlers = (match?.bowlers || []).filter(
    (b) => b.legalBalls > 0 || b.runsConceded > 0 || b.wickets > 0
  );

  return (
    <div className="min-h-screen pb-10">
      <Navbar connected={connected} reconnecting={reconnecting} lastSeq={lastSeq} />

      <main className="mx-auto max-w-7xl space-y-5 px-4 pt-5 sm:px-6">
        {loading ? (
          <div className="flex h-72 flex-col items-center justify-center rounded-2xl border border-pitch-700/70 bg-pitch-900/70">
            <Loader2 className="h-8 w-8 animate-spin text-turf-400" />
            <p className="mt-3 text-sm text-slate-300">Connecting to live match feed...</p>
          </div>
        ) : error ? (
          <div className="rounded-2xl border border-rose-500/40 bg-rose-500/10 p-6 text-center">
            <AlertTriangle className="mx-auto h-8 w-8 text-rose-400" />
            <h2 className="mt-2 text-base font-bold text-white">Unable to Load Match</h2>
            <p className="mt-1 text-sm text-rose-200">{error}</p>
            <p className="mt-2 text-xs text-slate-400">
              Make sure the backend server is running and connected to MongoDB.
            </p>
          </div>
        ) : (
          <>
            <ScoreboardHeader
              match={match}
              balls={balls}
              lastSeq={lastSeq}
              replayCount={replayCount}
              onResync={forceResync}
            />

            <div className="grid gap-5 lg:grid-cols-12">
              {/* Left primary column: Commentary + Scorecard + AI */}
              <div className="space-y-5 lg:col-span-8">
                <div className="flex gap-2 border-b border-pitch-700/70 pb-2">
                  {[
                    { id: 'commentary', label: 'Ball-by-Ball Commentary' },
                    { id: 'scorecard', label: 'Full Scorecard' },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      onClick={() => setActiveTab(tab.id)}
                      className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                        activeTab === tab.id
                          ? 'bg-turf-500 text-pitch-950'
                          : 'bg-pitch-900 text-slate-300 hover:bg-pitch-800'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                {activeTab === 'commentary' ? (
                  <BallFeed balls={balls} />
                ) : (
                  <div className="space-y-4 rounded-2xl border border-pitch-700/80 bg-pitch-900/90 p-4 shadow-lg shadow-black/20">
                    <div className="flex items-center gap-2">
                      <BarChart3 className="h-4 w-4 text-turf-400" />
                      <h2 className="text-sm font-bold text-white">
                        {match?.battingTeam?.name} Batting
                      </h2>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="border-b border-pitch-700 text-[11px] uppercase text-slate-400">
                          <tr>
                            <th className="py-2 pr-3">Batter</th>
                            <th className="py-2 px-2 text-right">R</th>
                            <th className="py-2 px-2 text-right">B</th>
                            <th className="py-2 px-2 text-right">4s</th>
                            <th className="py-2 px-2 text-right">6s</th>
                            <th className="py-2 pl-2 text-right">SR</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-pitch-800">
                          {activeBatters.length === 0 ? (
                            <tr>
                              <td colSpan={6} className="py-4 text-center text-slate-500">
                                No batting stats recorded yet.
                              </td>
                            </tr>
                          ) : (
                            activeBatters.map((b) => (
                              <tr key={b.name} className="text-slate-200">
                                <td className="py-2 pr-3 font-medium">
                                  {b.name}
                                  {!b.isOut && <span className="ml-1 text-turf-400">*</span>}
                                </td>
                                <td className="py-2 px-2 text-right font-mono font-bold text-white">
                                  {b.runs}
                                </td>
                                <td className="py-2 px-2 text-right font-mono text-slate-400">
                                  {b.balls}
                                </td>
                                <td className="py-2 px-2 text-right font-mono text-sky-400">
                                  {b.fours}
                                </td>
                                <td className="py-2 px-2 text-right font-mono text-turf-400">
                                  {b.sixes}
                                </td>
                                <td className="py-2 pl-2 text-right font-mono text-slate-300">
                                  {formatStrikeRate(b.runs, b.balls)}
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>

                    <div className="pt-2">
                      <h3 className="mb-2 text-sm font-bold text-white">
                        {match?.bowlingTeam?.name} Bowling
                      </h3>
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                          <thead className="border-b border-pitch-700 text-[11px] uppercase text-slate-400">
                            <tr>
                              <th className="py-2 pr-3">Bowler</th>
                              <th className="py-2 px-2 text-right">O</th>
                              <th className="py-2 px-2 text-right">R</th>
                              <th className="py-2 px-2 text-right">W</th>
                              <th className="py-2 pl-2 text-right">Econ</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-pitch-800">
                            {activeBowlers.length === 0 ? (
                              <tr>
                                <td colSpan={5} className="py-4 text-center text-slate-500">
                                  No bowling stats recorded yet.
                                </td>
                              </tr>
                            ) : (
                              activeBowlers.map((b) => (
                                <tr key={b.name} className="text-slate-200">
                                  <td className="py-2 pr-3 font-medium">{b.name}</td>
                                  <td className="py-2 px-2 text-right font-mono text-slate-300">
                                    {formatOversFromBalls(b.legalBalls)}
                                  </td>
                                  <td className="py-2 px-2 text-right font-mono text-slate-300">
                                    {b.runsConceded}
                                  </td>
                                  <td className="py-2 px-2 text-right font-mono font-bold text-rose-400">
                                    {b.wickets}
                                  </td>
                                  <td className="py-2 pl-2 text-right font-mono text-slate-300">
                                    {formatEconomy(b.runsConceded, b.legalBalls)}
                                  </td>
                                </tr>
                              ))
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    {match?.fallOfWickets?.length > 0 && (
                      <div className="border-t border-pitch-700/60 pt-3">
                        <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                          Fall of Wickets
                        </div>
                        <div className="flex flex-wrap gap-2 text-xs text-slate-300">
                          {match.fallOfWickets.map((w) => (
                            <span
                              key={w.wicketNumber}
                              className="rounded-lg border border-pitch-700 bg-pitch-950/60 px-2.5 py-1 font-mono"
                            >
                              {w.score} ({w.batter}, {w.overs})
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                <AskMatchPanel matchId={matchId} />
              </div>

              {/* Right sidebar: Predictions, Leaderboard, Fan Chat */}
              <div className="space-y-5 lg:col-span-4">
                <PredictionPanel
                  match={match}
                  matchId={matchId}
                  scoreEvent={scoreEvent}
                  onPredictionSubmitted={refreshLeaderboard}
                />
                <LeaderboardPanel leaderboard={leaderboard} />
                <FanChatPanel matchId={matchId} messages={messages} />
              </div>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
