import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { MessageSquare, Send, ShieldAlert, ShieldCheck } from 'lucide-react';
import { api, getApiErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { formatTime } from '../utils/formatters';

export default function FanChatPanel({ matchId, messages = [] }) {
  const { isAuthenticated, user } = useAuth();
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [errorStatus, setErrorStatus] = useState(null);
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  async function handleSend(e) {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed) return;

    setSending(true);
    setError('');
    setErrorStatus(null);

    try {
      await api.post(`/matches/${matchId}/chat`, { text: trimmed });
      setText('');
    } catch (err) {
      const status = err?.response?.status;
      setErrorStatus(status);
      if (status === 422) {
        setError(
          `Blocked by AI Moderation (HTTP 422): ${err?.response?.data?.reason || 'Inappropriate language detected.'}`
        );
      } else if (status === 429) {
        setError(getApiErrorMessage(err, 'Slow down! Max 5 messages per 10 seconds.'));
      } else {
        setError(getApiErrorMessage(err, 'Failed to send message.'));
      }
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="flex h-[460px] flex-col rounded-2xl border border-pitch-700/80 bg-pitch-900/90 shadow-lg shadow-black/20">
      <div className="flex items-center justify-between border-b border-pitch-700/60 px-4 py-3">
        <div className="flex items-center gap-2">
          <MessageSquare className="h-4 w-4 text-turf-400" />
          <h2 className="text-sm font-bold text-white">Live Fan Chat</h2>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full bg-pitch-800 px-2 py-0.5 text-[10px] font-medium text-slate-300">
          <ShieldCheck className="h-3 w-3 text-turf-400" />
          AI Moderated • 5/10s
        </span>
      </div>

      <div className="flex-1 space-y-2.5 overflow-y-auto p-3 scrollbar-thin">
        {messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center text-center text-slate-400">
            <MessageSquare className="mb-2 h-7 w-7 text-pitch-600" />
            <p className="text-xs">No fan messages yet. Start the conversation!</p>
          </div>
        ) : (
          messages.map((msg) => {
            const isMine = user && msg.userId === user.id;
            return (
              <div
                key={msg.id}
                className={`rounded-xl border px-3 py-2 text-xs ${
                  isMine
                    ? 'border-turf-500/30 bg-turf-500/10'
                    : 'border-pitch-700/60 bg-pitch-950/60'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <span className="font-bold text-slate-100">{msg.userName}</span>
                    {msg.userRole === 'admin' && (
                      <span className="rounded bg-amber-500/20 px-1 py-0.5 text-[9px] font-bold uppercase text-amber-300">
                        Admin
                      </span>
                    )}
                  </div>
                  <span className="text-[10px] text-slate-500">{formatTime(msg.createdAt)}</span>
                </div>
                <p className="mt-1 break-words text-sm text-slate-200">{msg.text}</p>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      <div className="border-t border-pitch-700/60 p-3">
        {error && (
          <div
            className={`mb-2 flex items-start gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] ${
              errorStatus === 422
                ? 'border-rose-500/40 bg-rose-500/15 text-rose-300'
                : 'border-amber-500/40 bg-amber-500/10 text-amber-300'
            }`}
          >
            <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {isAuthenticated ? (
          <form onSubmit={handleSend} className="flex gap-2">
            <input
              type="text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              maxLength={400}
              placeholder="Cheer your team..."
              className="flex-1 rounded-xl border border-pitch-700 bg-pitch-950 px-3 py-2 text-sm text-white placeholder-slate-500 outline-none transition focus:border-turf-500"
            />
            <button
              type="submit"
              disabled={sending || !text.trim()}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-turf-500 text-pitch-950 transition hover:bg-turf-400 disabled:cursor-not-allowed disabled:bg-pitch-700 disabled:text-slate-400"
              aria-label="Send chat message"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        ) : (
          <div className="flex items-center justify-between rounded-xl border border-pitch-700 bg-pitch-950/60 px-3 py-2 text-xs text-slate-400">
            <span>Sign in to join fan chat</span>
            <Link to="/auth" className="font-semibold text-turf-400 hover:underline">
              Login
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
