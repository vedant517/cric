import React from 'react';

export default function TeamBadge({ team, size = 'md' }) {
  const short = team?.short_name || team?.name?.slice(0, 3)?.toUpperCase() || 'TM';
  const color = team?.color || '#F5B82E';
  const dims =
    size === 'lg'
      ? 'w-12 h-12 text-sm rounded-2xl'
      : size === 'sm'
      ? 'w-7 h-7 text-[10px] rounded-lg'
      : 'w-9 h-9 text-xs rounded-xl';

  return (
    <div
      className={`inline-flex items-center justify-center font-display font-extrabold tracking-wider shrink-0 border shadow-inner ${dims}`}
      style={{
        background: `linear-gradient(135deg, ${color}33 0%, ${color}14 100%)`,
        borderColor: `${color}88`,
        color: '#F8FAFC',
      }}
    >
      {short.slice(0, 3)}
    </div>
  );
}
