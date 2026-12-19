import React from 'react';

export function getBallStyle(ball) {
  if (ball?.is_wicket) {
    return 'bg-[#E12D39] text-white border-[#FF6B74] shadow-[0_0_12px_rgba(225,45,57,0.45)]';
  }
  const label = String(ball?.label ?? ball ?? '');
  if (label === '6' || ball?.runs_off_bat === 6) {
    return 'bg-[#10B981] text-[#041C14] border-[#34D399] font-black shadow-[0_0_12px_rgba(16,185,129,0.4)]';
  }
  if (label === '4' || ball?.runs_off_bat === 4) {
    return 'bg-[#F5B82E] text-[#1A1200] border-[#FFD66B] font-black shadow-[0_0_12px_rgba(245,184,46,0.35)]';
  }
  if (label.includes('Wd') || label.includes('Nb')) {
    return 'bg-sky-500/20 text-sky-300 border-sky-400/50';
  }
  if (label.includes('B') || label.includes('Lb')) {
    return 'bg-violet-500/20 text-violet-300 border-violet-400/50';
  }
  if (label === '0' || label === '•') {
    return 'bg-[#1A202E] text-slate-400 border-slate-700/70';
  }
  return 'bg-[#222938] text-slate-100 border-slate-600/70';
}

export default function BallBubble({ ball, size = 'md' }) {
  const label = String(ball?.label ?? ball ?? '');
  const dims =
    size === 'lg'
      ? 'min-w-[40px] h-10 px-2 text-sm'
      : size === 'sm'
      ? 'min-w-[26px] h-[26px] px-1 text-[10px]'
      : 'min-w-[32px] h-8 px-1.5 text-xs';

  return (
    <span
      title={ball?.commentary || label}
      className={`inline-flex items-center justify-center rounded-full border font-bold tracking-tight shrink-0 transition-transform ${dims} ${getBallStyle(
        ball
      )}`}
    >
      {label === '0' ? '•' : label}
    </span>
  );
}
