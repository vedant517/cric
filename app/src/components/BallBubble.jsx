import React from 'react';

export function getBallStyle(ball) {
  if (ball?.is_wicket) {
    return 'bg-gradient-to-b from-[#FF5263] to-[#C81D2B] text-white border-[#FF8E99] shadow-[0_4px_14px_-2px_rgba(225,45,57,0.65),inset_0_1px_0_rgba(255,255,255,0.35)]';
  }
  const label = String(ball?.label ?? ball ?? '');
  if (label === '6' || ball?.runs_off_bat === 6) {
    return 'bg-gradient-to-b from-[#34E09F] to-[#059669] text-[#022116] border-[#6EE7B7] font-black shadow-[0_4px_14px_-2px_rgba(16,185,129,0.6),inset_0_1px_0_rgba(255,255,255,0.45)]';
  }
  if (label === '4' || ball?.runs_off_bat === 4) {
    return 'bg-gradient-to-b from-[#FFE38A] to-[#DC9A12] text-[#1A1200] border-[#FFF0B8] font-black shadow-[0_4px_14px_-2px_rgba(245,184,46,0.55),inset_0_1px_0_rgba(255,255,255,0.55)]';
  }
  if (label.includes('Wd') || label.includes('Nb')) {
    return 'bg-gradient-to-b from-sky-500/35 to-sky-700/25 text-sky-200 border-sky-400/60 shadow-[inset_0_1px_0_rgba(255,255,255,0.18)]';
  }
  if (label.includes('B') || label.includes('Lb')) {
    return 'bg-gradient-to-b from-violet-500/35 to-violet-700/25 text-violet-200 border-violet-400/60 shadow-[inset_0_1px_0_rgba(255,255,255,0.18)]';
  }
  if (label === '0' || label === '•') {
    return 'bg-gradient-to-b from-[#1E2534] to-[#131823] text-slate-400 border-slate-700/80 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]';
  }
  return 'bg-gradient-to-b from-[#2A3347] to-[#1B2230] text-white border-slate-500/70 shadow-[inset_0_1px_0_rgba(255,255,255,0.14)]';
}

export default function BallBubble({ ball, size = 'md' }) {
  const label = String(ball?.label ?? ball ?? '');
  const dims =
    size === 'lg'
      ? 'min-w-[42px] h-[42px] px-2 text-sm'
      : size === 'sm'
      ? 'min-w-[27px] h-[27px] px-1 text-[10px]'
      : 'min-w-[34px] h-[34px] px-1.5 text-xs';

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
