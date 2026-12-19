import React from 'react';

export default function TeamBadge({ team, size = 'md' }) {
  const short = team?.short_name || team?.name?.slice(0, 3)?.toUpperCase() || 'TM';
  const color = team?.color || '#059669';
  const dims =
    size === 'xl'
      ? 'w-14 h-14 text-base rounded-2xl'
      : size === 'lg'
      ? 'w-12 h-12 text-sm rounded-2xl'
      : size === 'sm'
      ? 'w-9 h-9 text-xs rounded-xl'
      : 'w-10 h-10 text-xs rounded-xl';

  return (
    <div
      className={`inline-flex items-center justify-center font-display font-black tracking-wider shrink-0 text-white shadow-md ${dims}`}
      style={{
        background: `linear-gradient(135deg, ${color} 0%, ${color}CC 100%)`,
        boxShadow: `0 6px 14px -6px ${color}99, inset 0 1px 0 rgba(255,255,255,0.35)`,
      }}
    >
      <span className="drop-shadow-[0_1px_1px_rgba(0,0,0,0.35)]">{short.slice(0, 3)}</span>
    </div>
  );
}
