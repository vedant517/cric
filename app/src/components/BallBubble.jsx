import React from 'react';

export function getBallStyle(ball) {
  if (ball?.is_wicket) {
    return 'bg-gradient-to-b from-rose-500 to-rose-700 text-white border-rose-600 shadow-sm shadow-rose-500/30';
  }
  const label = String(ball?.label ?? ball ?? '');
  if (label === '6' || ball?.runs_off_bat === 6) {
    return 'bg-gradient-to-b from-emerald-500 to-emerald-700 text-white border-emerald-600 font-black shadow-sm shadow-emerald-500/30';
  }
  if (label === '4' || ball?.runs_off_bat === 4) {
    return 'bg-gradient-to-b from-blue-500 to-blue-700 text-white border-blue-600 font-black shadow-sm shadow-blue-500/30';
  }
  if (label.includes('Wd') || label.includes('Nb')) {
    return 'bg-violet-100 text-violet-800 border-violet-300';
  }
  if (label.includes('B') || label.includes('Lb')) {
    return 'bg-teal-100 text-teal-800 border-teal-300';
  }
  if (label === '0' || label === '•') {
    return 'bg-slate-100 text-slate-500 border-slate-200';
  }
  return 'bg-sky-50 text-sky-900 border-sky-200';
}

export default function BallBubble({ ball, size = 'md' }) {
  const label = String(ball?.label ?? ball ?? '');
  const dims =
    size === 'lg'
      ? 'min-w-[40px] h-10 px-2 text-sm'
      : size === 'sm'
      ? 'min-w-[26px] h-[26px] px-1 text-[10px]'
      : 'min-w-[33px] h-[33px] px-1.5 text-xs';

  return (
    <span
      title={ball?.commentary || label}
      className={`inline-flex items-center justify-center rounded-full border font-display font-extrabold tracking-wide shrink-0 tabular-nums transition-transform hover:scale-105 ${dims} ${getBallStyle(
        ball
      )}`}
    >
      {label === '0' ? '•' : label}
    </span>
  );
}
