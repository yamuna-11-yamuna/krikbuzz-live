export function formatBallBadge(ball) {
  if (!ball) return { label: '-', className: 'bg-pitch-800 text-slate-300 border-pitch-700' };
  if (ball.isWicket) {
    return {
      label: 'W',
      className: 'bg-rose-500/20 text-rose-400 border-rose-500/40 ring-1 ring-rose-500/20',
    };
  }
  if (ball.extraType === 'wide' || ball.extraType === 'no-ball') {
    return {
      label: ball.eventLabel,
      className: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
    };
  }
  if (ball.runsOffBat === 6) {
    return {
      label: '6',
      className: 'bg-turf-500/25 text-turf-400 border-turf-500/50 ring-1 ring-turf-400/25 font-bold',
    };
  }
  if (ball.runsOffBat === 4) {
    return {
      label: '4',
      className: 'bg-sky-500/20 text-sky-300 border-sky-500/40 font-bold',
    };
  }
  if (ball.totalRuns === 0) {
    return {
      label: '•',
      className: 'bg-pitch-800 text-slate-400 border-pitch-700',
    };
  }
  return {
    label: ball.eventLabel,
    className: 'bg-pitch-700/80 text-slate-100 border-pitch-600',
  };
}

export function formatStrikeRate(runs, balls) {
  if (!balls || balls <= 0) return '0.0';
  return ((runs / balls) * 100).toFixed(1);
}

export function formatEconomy(runsConceded, legalBalls) {
  if (!legalBalls || legalBalls <= 0) return '0.00';
  return ((runsConceded / legalBalls) * 6).toFixed(2);
}

export function formatOversFromBalls(legalBalls) {
  const safe = Math.max(0, Math.floor(legalBalls || 0));
  return `${Math.floor(safe / 6)}.${safe % 6}`;
}

export function formatTime(isoString) {
  if (!isoString) return '';
  try {
    return new Date(isoString).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  } catch {
    return '';
  }
}
