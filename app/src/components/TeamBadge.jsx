import React from 'react';

export default function TeamBadge({ team, size = 'md' }) {
  const short = team?.short_name || team?.name?.slice(0, 3)?.toUpperCase() || 'TM';
  const color = team?.color || '#F5B82E';
  const dims =
    size === 'xl'
      ? 'w-14 h-14 text-base rounded-2xl'
      : size === 'lg'
      ? 'w-12 h-12 text-sm rounded-2xl'
      : size === 'sm'
      ? 'w-8 h-8 text-[11px] rounded-xl'
      : 'w-10 h-10 text-xs rounded-xl';

  return (
    <div
      className={`relative inline-flex items-center justify-center font-display font-black tracking-wider shrink-0 border overflow-hidden ${dims}`}
      style={{
        background: `linear-gradient(145deg, ${color}55 0%, ${color}1A 55%, rgba(8,10,15,0.95) 100%)`,
        borderColor: `${color}AA`,
        boxShadow: `inset 0 1px 0 rgba(255,255,255,0.28), 0 6px 16px -6px ${color}66`,
        color: '#FFFFFF',
      }}
    >
      <span className="relative z-10 drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)]">
        {short.slice(0, 3)}
      </span>
    </div>
  );
}
