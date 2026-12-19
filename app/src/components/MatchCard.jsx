import React from 'react';
import { Award, ChevronRight, MapPin, Trophy } from 'lucide-react';
import TeamBadge from './TeamBadge';
import BallBubble from './BallBubble';

export default function MatchCard({ match, onClick }) {
  const isLive = match.status === 'live';
  const isBreak = match.status === 'innings_break';
  const isCompleted = match.status === 'completed';

  const inn1 = match.innings?.find((i) => i.innings_number === 1);
  const inn2 = match.innings?.find((i) => i.innings_number === 2);

  const getTeamScore = (teamId) => {
    const inn = match.innings?.find((i) => i.batting_team?.id === teamId);
    if (!inn) return null;
    return `${inn.runs}/${inn.wickets}`;
  };
  const getTeamOvers = (teamId) => {
    const inn = match.innings?.find((i) => i.batting_team?.id === teamId);
    if (!inn) return null;
    return `(${inn.overs})`;
  };

  const activeInn = match.current_innings === 2 ? inn2 : inn1;
  const colorA = match.team_a?.color || '#F5B82E';
  const colorB = match.team_b?.color || '#E12D39';

  return (
    <button
      onClick={onClick}
      className={`group relative w-full overflow-hidden text-left rounded-3xl p-4 transition-all duration-200 active:scale-[0.985] ${
        isLive ? 'glass-gold hero-shimmer' : 'glass-card hover:border-[#F5B82E]/35'
      }`}
    >
      {/* Subtle Dual Team Color Ambient Glow */}
      <div
        className="pointer-events-none absolute -top-12 -left-10 w-36 h-36 rounded-full blur-3xl opacity-20"
        style={{ backgroundColor: colorA }}
      />
      <div
        className="pointer-events-none absolute -bottom-12 -right-10 w-36 h-36 rounded-full blur-3xl opacity-15"
        style={{ backgroundColor: colorB }}
      />

      {/* Top Strip */}
      <div className="relative flex items-center justify-between gap-2 mb-3.5">
        <div className="flex items-center gap-2 min-w-0">
          {isLive && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#E12D39]/20 border border-[#FF4757]/60 text-[#FF8A94] text-[10px] font-black tracking-[0.14em] uppercase shadow-[0_0_14px_rgba(225,45,57,0.3)]">
              <span className="live-dot" /> LIVE
            </span>
          )}
          {isBreak && (
            <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-amber-500/20 border border-amber-400/50 text-amber-200 text-[10px] font-extrabold uppercase tracking-wider">
              Innings Break
            </span>
          )}
          {isCompleted && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/40 text-emerald-300 text-[10px] font-extrabold uppercase tracking-wider">
              <Trophy className="w-3 h-3" /> Final
            </span>
          )}
          {match.status === 'upcoming' && (
            <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-sky-500/12 border border-sky-400/35 text-sky-300 text-[10px] font-extrabold uppercase tracking-wider">
              Upcoming
            </span>
          )}
          <span className="text-xs font-semibold text-slate-300/90 truncate">
            {match.title || `${match.overs_limit} Overs Match`}
          </span>
        </div>
        <span className="px-2 py-0.5 rounded-lg bg-white/[0.04] border border-white/[0.07] text-[10px] font-bold text-slate-400 shrink-0">
          {match.overs_limit} OV • {match.players_per_side}/S
        </span>
      </div>

      {/* Teams & Broadcast Score Lines */}
      <div className="relative space-y-2.5">
        {[match.team_a, match.team_b].map((team) => {
          if (!team) return null;
          const score = getTeamScore(team.id);
          const overs = getTeamOvers(team.id);
          const isWinner = isCompleted && match.winner_team_id === team.id;
          const isBattingNow = isLive && activeInn?.batting_team?.id === team.id;

          return (
            <div
              key={team.id}
              className={`flex items-center justify-between gap-3 rounded-2xl px-2.5 py-2 border transition ${
                isBattingNow
                  ? 'bg-gradient-to-r from-[#F5B82E]/12 via-white/[0.03] to-transparent border-[#F5B82E]/30'
                  : isWinner
                  ? 'bg-gradient-to-r from-emerald-500/10 via-white/[0.02] to-transparent border-emerald-400/25'
                  : 'bg-white/[0.02] border-white/[0.04]'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <TeamBadge team={team} size="sm" />
                <div className="min-w-0">
                  <div
                    className={`font-semibold text-sm truncate flex items-center gap-1.5 ${
                      isWinner || isBattingNow ? 'text-white' : 'text-slate-300'
                    }`}
                  >
                    {team.name}
                    {isBattingNow && (
                      <span className="text-[9px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded bg-[#F5B82E]/20 text-[#FFD66B]">
                        BAT
                      </span>
                    )}
                    {isWinner && (
                      <span className="text-[9px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300">
                        WIN
                      </span>
                    )}
                  </div>
                </div>
              </div>
              <div className="text-right shrink-0">
                {score ? (
                  <div className="flex items-baseline gap-1.5 tabular-nums">
                    <span
                      className={`font-display text-2xl font-black leading-none ${
                        isWinner || isBattingNow ? 'gold-text' : 'text-slate-200'
                      }`}
                    >
                      {score}
                    </span>
                    <span className="text-[11px] font-semibold text-slate-400">{overs}</span>
                  </div>
                ) : (
                  <span className="text-[11px] text-slate-500 font-medium">Yet to bat</span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Footer Info */}
      <div className="relative mt-3 pt-3 border-t border-white/[0.07] flex items-center justify-between gap-2">
        <div className="min-w-0 flex-1">
          {isLive && activeInn ? (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                {activeInn.target ? (
                  <span className="inline-flex items-center gap-1.5 text-[#FFE494]">
                    Need <strong className="text-white">{activeInn.runs_needed}</strong> off{' '}
                    <strong className="text-white">{activeInn.balls_remaining}</strong> balls
                    <span className="text-slate-500">•</span>
                    <span className="text-emerald-300">RRR {activeInn.required_run_rate}</span>
                  </span>
                ) : (
                  <span className="text-[#FFE494]">
                    CRR <strong className="text-white tabular-nums">{activeInn.run_rate}</strong>
                    <span className="text-slate-500 mx-1.5">•</span>
                    <span className="text-slate-300">{activeInn.batting_team?.short_name} at the crease</span>
                  </span>
                )}
              </div>
              {activeInn.current_over_balls?.length > 0 && (
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mr-0.5 shrink-0">
                    Ov {activeInn.current_over_number}
                  </span>
                  {activeInn.current_over_balls.map((b) => (
                    <BallBubble key={b.id} ball={b} size="sm" />
                  ))}
                </div>
              )}
            </div>
          ) : isBreak && inn1 ? (
            <span className="text-xs text-amber-200 font-bold">
              Target <span className="text-[#FFD66B]">{inn1.runs + 1}</span> for {inn1.bowling_team?.name} in {match.overs_limit} ov
            </span>
          ) : isCompleted ? (
            <div className="space-y-1">
              <div className="text-xs text-emerald-300 font-bold">{match.result_text || 'Match Finished'}</div>
              {match.man_of_match && (
                <div className="inline-flex items-center gap-1.5 text-[11px] text-[#FFD66B] bg-[#F5B82E]/10 border border-[#F5B82E]/30 px-2 py-0.5 rounded-full">
                  <Award className="w-3 h-3" />
                  <span>
                    MoM: <strong>{match.man_of_match.name}</strong> ({match.man_of_match.team_short})
                  </span>
                </div>
              )}
            </div>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-xs text-slate-400 truncate">
              <MapPin className="w-3.5 h-3.5 text-[#F5B82E] shrink-0" /> {match.venue}
            </span>
          )}
        </div>
        <span className="w-7 h-7 rounded-full bg-white/[0.04] group-hover:bg-[#F5B82E]/20 border border-white/[0.08] flex items-center justify-center shrink-0 transition">
          <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-[#FFD66B] group-hover:translate-x-0.5 transition" />
        </span>
      </div>
    </button>
  );
}
