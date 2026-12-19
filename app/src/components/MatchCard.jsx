import React from 'react';
import { Award, ChevronRight, MapPin, Radio } from 'lucide-react';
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

  return (
    <button
      onClick={onClick}
      className={`w-full text-left rounded-2xl border p-4 transition-all active:scale-[0.99] ${
        isLive
          ? 'bg-gradient-to-br from-[#181512] via-[#121620] to-[#0E1118] border-[#F5B82E]/45 gold-glow'
          : 'bg-[#10141D] hover:bg-[#141A26] border-slate-800/90'
      }`}
    >
      {/* Header Row */}
      <div className="flex items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2 min-w-0">
          {isLive && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#E12D39]/20 border border-[#E12D39]/60 text-[#FF6B74] text-[10px] font-black tracking-widest uppercase">
              <Radio className="w-3 h-3 animate-pulse" /> LIVE
            </span>
          )}
          {isBreak && (
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/50 text-amber-300 text-[10px] font-bold uppercase tracking-wider">
              Innings Break
            </span>
          )}
          {isCompleted && (
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-[10px] font-bold uppercase tracking-wider">
              Completed
            </span>
          )}
          {match.status === 'upcoming' && (
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-slate-800 border border-slate-700 text-slate-300 text-[10px] font-bold uppercase tracking-wider">
              Upcoming
            </span>
          )}
          <span className="text-xs text-slate-400 truncate">
            {match.title || `${match.overs_limit} Overs`}
          </span>
        </div>
        <span className="text-[11px] font-semibold text-slate-500 shrink-0">
          {match.overs_limit} ov • {match.players_per_side}/side
        </span>
      </div>

      {/* Teams & Scores */}
      <div className="space-y-2.5">
        {[match.team_a, match.team_b].map((team) => {
          if (!team) return null;
          const score = getTeamScore(team.id);
          const overs = getTeamOvers(team.id);
          const isWinner = isCompleted && match.winner_team_id === team.id;
          const isBattingNow = isLive && activeInn?.batting_team?.id === team.id;

          return (
            <div key={team.id} className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <TeamBadge team={team} size="sm" />
                <div className="min-w-0">
                  <div
                    className={`font-semibold text-sm truncate flex items-center gap-1.5 ${
                      isWinner || isBattingNow ? 'text-white' : 'text-slate-300'
                    }`}
                  >
                    {team.name}
                    {isBattingNow && <span className="w-1.5 h-1.5 rounded-full bg-[#F5B82E]" />}
                  </div>
                </div>
              </div>
              <div className="text-right shrink-0">
                {score ? (
                  <div className="flex items-baseline gap-1.5">
                    <span className={`font-display text-xl font-extrabold ${isWinner || isBattingNow ? 'text-[#FFD66B]' : 'text-slate-200'}`}>
                      {score}
                    </span>
                    <span className="text-xs text-slate-400">{overs}</span>
                  </div>
                ) : (
                  <span className="text-xs text-slate-500 font-medium">Yet to bat</span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Footer Info */}
      <div className="mt-3 pt-3 border-t border-slate-800/80 flex items-center justify-between gap-2">
        <div className="min-w-0 flex-1">
          {isLive && activeInn ? (
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-xs text-[#FFD66B] font-medium">
                {activeInn.target ? (
                  <span>
                    Need <strong>{activeInn.runs_needed}</strong> off <strong>{activeInn.balls_remaining}</strong> balls • RRR {activeInn.required_run_rate}
                  </span>
                ) : (
                  <span>
                    CRR: <strong>{activeInn.run_rate}</strong> • {activeInn.batting_team?.short_name} batting
                  </span>
                )}
              </div>
              {activeInn.current_over_balls?.length > 0 && (
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                  <span className="text-[10px] text-slate-500 uppercase mr-1">Over {activeInn.current_over_number}:</span>
                  {activeInn.current_over_balls.map((b) => (
                    <BallBubble key={b.id} ball={b} size="sm" />
                  ))}
                </div>
              )}
            </div>
          ) : isBreak && inn1 ? (
            <span className="text-xs text-amber-300 font-semibold">
              Target {inn1.runs + 1} for {inn1.bowling_team?.name} in {match.overs_limit} overs
            </span>
          ) : isCompleted ? (
            <div className="space-y-1">
              <div className="text-xs text-emerald-400 font-semibold">{match.result_text || 'Match Finished'}</div>
              {match.man_of_match && (
                <div className="inline-flex items-center gap-1.5 text-[11px] text-[#FFD66B]">
                  <Award className="w-3.5 h-3.5" />
                  <span>
                    MoM: <strong>{match.man_of_match.name}</strong> ({match.man_of_match.team_short})
                  </span>
                </div>
              )}
            </div>
          ) : (
            <span className="inline-flex items-center gap-1 text-xs text-slate-400 truncate">
              <MapPin className="w-3 h-3 shrink-0" /> {match.venue}
            </span>
          )}
        </div>
        <ChevronRight className="w-4 h-4 text-slate-500 shrink-0" />
      </div>
    </button>
  );
}
