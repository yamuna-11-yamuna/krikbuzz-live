import { useState } from 'react';
import { Bot, Send, Sparkles, Database } from 'lucide-react';
import { api, getApiErrorMessage } from '../api/client';

const SAMPLE_QUESTIONS = [
  'What is the current score?',
  'How many fours and sixes?',
  'Who is bowling right now?',
  'What happened on the last ball?',
];

export default function AskMatchPanel({ matchId }) {
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [history, setHistory] = useState([]);
  const [error, setError] = useState('');

  async function submitQuestion(qText) {
    const trimmed = (qText ?? question).trim();
    if (!trimmed) return;

    setLoading(true);
    setError('');
    try {
      const res = await api.post(`/matches/${matchId}/ask`, { question: trimmed });
      setHistory((prev) => [
        {
          id: `${Date.now()}-${prev.length}`,
          question: trimmed,
          answer: res.data.answer,
          source: res.data.source,
          statsSnapshot: res.data.statsSnapshot,
        },
        ...prev,
      ]);
      setQuestion('');
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to query match assistant.'));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="rounded-2xl border border-pitch-700/80 bg-pitch-900/90 p-4 shadow-lg shadow-black/20">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Bot className="h-4 w-4 text-turf-400" />
          <h2 className="text-sm font-bold text-white">Ask the Match AI</h2>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full bg-turf-500/10 px-2 py-0.5 text-[10px] font-medium text-turf-400 border border-turf-500/20">
          <Database className="h-3 w-3" />
          DB Grounded
        </span>
      </div>

      <p className="mt-1.5 text-xs text-slate-400">
        Answers strictly from stored MongoDB match statistics — zero hallucinations.
      </p>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          submitQuestion();
        }}
        className="mt-3 flex gap-2"
      >
        <input
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Ask about score, RR, wickets, extras..."
          className="flex-1 rounded-xl border border-pitch-700 bg-pitch-950 px-3 py-2 text-sm text-white placeholder-slate-500 outline-none transition focus:border-turf-500"
        />
        <button
          type="submit"
          disabled={loading || !question.trim()}
          className="flex items-center gap-1.5 rounded-xl bg-turf-500 px-3 py-2 text-xs font-bold text-pitch-950 transition hover:bg-turf-400 disabled:cursor-not-allowed disabled:bg-pitch-700 disabled:text-slate-400"
        >
          <Send className="h-3.5 w-3.5" />
          <span>{loading ? '...' : 'Ask'}</span>
        </button>
      </form>

      <div className="mt-2.5 flex flex-wrap gap-1.5">
        {SAMPLE_QUESTIONS.map((sample) => (
          <button
            key={sample}
            type="button"
            onClick={() => submitQuestion(sample)}
            disabled={loading}
            className="rounded-full border border-pitch-700 bg-pitch-950/70 px-2.5 py-1 text-[11px] text-slate-300 transition hover:border-turf-500/40 hover:text-turf-400"
          >
            {sample}
          </button>
        ))}
      </div>

      {error && (
        <div className="mt-2.5 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
          {error}
        </div>
      )}

      {history.length > 0 && (
        <div className="mt-3 max-h-60 space-y-2.5 overflow-y-auto scrollbar-thin pr-1">
          {history.map((item) => (
            <div
              key={item.id}
              className="rounded-xl border border-pitch-700/70 bg-pitch-950/70 p-3 text-xs"
            >
              <div className="font-semibold text-turf-400">Q: {item.question}</div>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-200">{item.answer}</p>
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-500">
                <span className="inline-flex items-center gap-1">
                  <Sparkles className="h-3 w-3 text-turf-400" />
                  Source: {item.source}
                </span>
                {item.statsSnapshot && (
                  <span className="font-mono">
                    {item.statsSnapshot.score} ({item.statsSnapshot.overs} ov) • Seq #{item.statsSnapshot.currentSeq}
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
