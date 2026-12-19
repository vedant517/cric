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

  return (
    <button
      onClick={onClick}
      className={`group w-full text-left rounded-3xl p-4 transition-all duration-200 active:scale-[0.985] ${
        isLive ? 'surface-card-live' : 'surface-card hover:border-emerald-400/70'
      }`}
    >
      {/* Top Row */}
      <div className="flex items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2 min-w-0">
          {isLive && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-rose-50 border border-rose-200 text-rose-600 text-[10px] font-black tracking-widest uppercase">
              <span className="live-dot" /> LIVE
            </span>
          )}
          {isBreak && (
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-700 text-[10px] font-extrabold uppercase tracking-wider">
              Innings Break
            </span>
          )}
          {isCompleted && (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-extrabold uppercase tracking-wider">
              <Trophy className="w-3 h-3" /> Final
            </span>
          )}
          {match.status === 'upcoming' && (
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-blue-50 border border-blue-200 text-blue-700 text-[10px] font-extrabold uppercase tracking-wider">
              Upcoming
            </span>
          )}
          <span className="text-xs font-semibold text-slate-600 truncate">
            {match.title || `${match.overs_limit} Overs`}
          </span>
        </div>
        <span className="px-2 py-0.5 rounded-lg bg-slate-100 text-slate-500 text-[10px] font-bold shrink-0">
          {match.overs_limit} OV • {match.players_per_side}/S
        </span>
      </div>

      {/* Teams & Scores */}
      <div className="space-y-2">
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
                  ? 'bg-emerald-50/70 border-emerald-200'
                  : isWinner
                  ? 'bg-blue-50/60 border-blue-200'
                  : 'bg-slate-50/70 border-slate-100'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <TeamBadge team={team} size="sm" />
                <div className="min-w-0">
                  <div
                    className={`font-bold text-sm truncate flex items-center gap-1.5 ${
                      isWinner || isBattingNow ? 'text-slate-900' : 'text-slate-600'
                    }`}
                  >
                    {team.name}
                    {isBattingNow && (
                      <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded bg-emerald-600 text-white">
                        BAT
                      </span>
                    )}
                    {isWinner && (
                      <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded bg-blue-600 text-white">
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
                        isBattingNow ? 'text-emerald-700' : isWinner ? 'text-blue-700' : 'text-slate-800'
                      }`}
                    >
                      {score}
                    </span>
                    <span className="text-[11px] font-semibold text-slate-500">{overs}</span>
                  </div>
                ) : (
                  <span className="text-xs text-slate-400 font-medium">Yet to bat</span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Footer Info */}
      <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
        <div className="min-w-0 flex-1">
          {isLive && activeInn ? (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                {activeInn.target ? (
                  <span className="text-slate-700">
                    Need <strong className="text-emerald-700">{activeInn.runs_needed}</strong> off{' '}
                    <strong className="text-slate-900">{activeInn.balls_remaining}</strong> balls •{' '}
                    <span className="text-blue-700">RRR {activeInn.required_run_rate}</span>
                  </span>
                ) : (
                  <span className="text-slate-700">
                    CRR <strong className="text-emerald-700 tabular-nums">{activeInn.run_rate}</strong> •{' '}
                    <span className="text-slate-500">{activeInn.batting_team?.short_name} batting</span>
                  </span>
                )}
              </div>
              {activeInn.current_over_balls?.length > 0 && (
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                  <span className="text-[10px] font-bold text-slate-400 uppercase mr-0.5 shrink-0">
                    Ov {activeInn.current_over_number}
                  </span>
                  {activeInn.current_over_balls.map((b) => (
                    <BallBubble key={b.id} ball={b} size="sm" />
                  ))}
                </div>
              )}
            </div>
          ) : isBreak && inn1 ? (
            <span className="text-xs text-amber-700 font-bold">
              Target <strong>{inn1.runs + 1}</strong> for {inn1.bowling_team?.name} in {match.overs_limit} ov
            </span>
          ) : isCompleted ? (
            <div className="space-y-1">
              <div className="text-xs text-emerald-700 font-bold">{match.result_text || 'Match Finished'}</div>
              {match.man_of_match && (
                <div className="inline-flex items-center gap-1.5 text-[11px] text-blue-700 bg-blue-50 border border-blue-200 px-2.5 py-0.5 rounded-full font-semibold">
                  <Award className="w-3 h-3" />
                  MoM: <strong>{match.man_of_match.name}</strong> ({match.man_of_match.team_short})
                </div>
              )}
            </div>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-xs text-slate-500 truncate">
              <MapPin className="w-3.5 h-3.5 text-emerald-600 shrink-0" /> {match.venue}
            </span>
          )}
        </div>
        <span className="w-7 h-7 rounded-full bg-slate-100 group-hover:bg-emerald-600 group-hover:text-white text-slate-500 flex items-center justify-center shrink-0 transition">
          <ChevronRight className="w-4 h-4" />
        </span>
      </div>
    </button>
  );
}
