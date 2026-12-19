import React, { useState } from 'react';
import { Award, Flame, Target, Trophy, Users, Zap } from 'lucide-react';
import TeamBadge from '../components/TeamBadge';

export default function RecordsPage({ analytics, onSelectPlayer, onSelectMatch }) {
  const [section, setSection] = useState('standings'); // 'standings' | 'teamwise' | 'leaders' | 'mom'
  const [selectedTeamId, setSelectedTeamId] = useState('');
  const [leaderTab, setLeaderTab] = useState('orange_cap');

  if (!analytics) {
    return <div className="py-12 text-center text-slate-400 text-sm">Loading tournament records...</div>;
  }

  const teamRecords = analytics.team_wise_records || [];
  const activeTeamRec =
    teamRecords.find((tr) => tr.team.id === selectedTeamId) || teamRecords[0] || null;

  const leaderList = analytics.leaderboards?.[leaderTab] || [];

  return (
    <div className="space-y-4">
      {/* Section Tabs */}
      <div className="grid grid-cols-4 gap-1.5 p-1 rounded-2xl bg-[#10141D] border border-slate-800/80">
        {[
          { id: 'standings', label: 'Points' },
          { id: 'teamwise', label: 'Team Stats' },
          { id: 'leaders', label: 'Leaders' },
          { id: 'mom', label: 'MoM' },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setSection(t.id)}
            className={`py-2 rounded-xl text-xs font-bold transition ${
              section === t.id ? 'bg-[#F5B82E] text-[#140F00]' : 'text-slate-300 hover:bg-slate-800/70'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-4 gap-2">
        <SummaryCard label="Matches" value={analytics.summary.total_matches} color="text-white" />
        <SummaryCard label="Runs" value={analytics.summary.total_runs} color="text-[#FFD66B]" />
        <SummaryCard label="Wickets" value={analytics.summary.total_wickets} color="text-emerald-400" />
        <SummaryCard label="Sixes" value={analytics.summary.total_sixes} color="text-sky-400" />
      </div>

      {/* SECTION: POINTS TABLE */}
      {section === 'standings' && (
        <div className="rounded-2xl bg-[#10141D] border border-slate-800/90 overflow-hidden">
          <div className="px-4 py-3 bg-[#151A25] border-b border-slate-800 flex items-center gap-2">
            <Trophy className="w-4 h-4 text-[#F5B82E]" />
            <span className="font-display font-bold text-sm text-white">Points Table & Standings</span>
          </div>
          <div className="px-3 py-2 bg-[#121722] border-b border-slate-800/80 grid grid-cols-12 text-[10px] font-bold uppercase text-slate-500">
            <span className="col-span-5">Team</span>
            <span className="col-span-1 text-center">P</span>
            <span className="col-span-1 text-center">W</span>
            <span className="col-span-1 text-center">L</span>
            <span className="col-span-2 text-center">NRR</span>
            <span className="col-span-2 text-right">Pts</span>
          </div>
          {analytics.standings.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500">No teams registered yet.</div>
          ) : (
            analytics.standings.map((s, idx) => (
              <div
                key={s.team_id}
                className="px-3 py-3 grid grid-cols-12 items-center text-xs border-b last:border-b-0 border-slate-800/60"
              >
                <div className="col-span-5 flex items-center gap-2 min-w-0">
                  <span className="text-[10px] font-bold text-slate-500 w-3">{idx + 1}</span>
                  <TeamBadge team={s} size="sm" />
                  <span className="font-bold text-white truncate">{s.short_name}</span>
                </div>
                <span className="col-span-1 text-center text-slate-300">{s.played}</span>
                <span className="col-span-1 text-center text-emerald-400 font-bold">{s.won}</span>
                <span className="col-span-1 text-center text-red-400">{s.lost}</span>
                <span className={`col-span-2 text-center font-semibold ${s.nrr >= 0 ? 'text-emerald-300' : 'text-red-300'}`}>
                  {s.nrr >= 0 ? `+${s.nrr.toFixed(2)}` : s.nrr.toFixed(2)}
                </span>
                <span className="col-span-2 text-right font-display font-black text-base text-[#FFD66B]">
                  {s.points}
                </span>
              </div>
            ))
          )}
        </div>
      )}

      {/* SECTION: TEAM-WISE EVERY PLAYER RECORDS */}
      {section === 'teamwise' && (
        <div className="space-y-3">
          {/* Team selector pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
            {teamRecords.map((tr) => (
              <button
                key={tr.team.id}
                onClick={() => setSelectedTeamId(tr.team.id)}
                className={`px-3 py-1.5 rounded-full border text-xs font-bold whitespace-nowrap transition ${
                  activeTeamRec?.team.id === tr.team.id
                    ? 'bg-[#F5B82E] border-[#FFD66B] text-[#140F00]'
                    : 'bg-[#10141D] border-slate-800 text-slate-300'
                }`}
              >
                {tr.team.short_name} • {tr.team.name}
              </button>
            ))}
          </div>

          {activeTeamRec ? (
            <>
              {/* Team Top Performers */}
              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-2xl bg-[#131823] border border-[#F5B82E]/35 p-3">
                  <div className="text-[10px] uppercase tracking-wider text-[#F5B82E] font-bold flex items-center gap-1">
                    <Flame className="w-3 h-3" /> Top Run Scorer
                  </div>
                  <div className="font-display font-bold text-base text-white truncate mt-1">
                    {activeTeamRec.top_scorer?.name || '-'}
                  </div>
                  <div className="text-xs text-[#FFD66B] font-bold">
                    {activeTeamRec.top_scorer?.runs ?? 0} runs (SR {activeTeamRec.top_scorer?.strike_rate ?? 0})
                  </div>
                </div>
                <div className="rounded-2xl bg-[#131823] border border-emerald-500/35 p-3">
                  <div className="text-[10px] uppercase tracking-wider text-emerald-400 font-bold flex items-center gap-1">
                    <Target className="w-3 h-3" /> Top Wicket Taker
                  </div>
                  <div className="font-display font-bold text-base text-white truncate mt-1">
                    {activeTeamRec.top_wicket_taker?.name || '-'}
                  </div>
                  <div className="text-xs text-emerald-400 font-bold">
                    {activeTeamRec.top_wicket_taker?.wickets ?? 0} wkts (Best {activeTeamRec.top_wicket_taker?.best_bowling ?? '-'})
                  </div>
                </div>
              </div>

              {/* Every Player Stats Table */}
              <div className="rounded-2xl bg-[#10141D] border border-slate-800/90 overflow-hidden">
                <div className="px-4 py-2.5 bg-[#151A25] border-b border-slate-800 flex items-center justify-between">
                  <span className="font-display font-bold text-sm text-white flex items-center gap-2">
                    <Users className="w-4 h-4 text-[#F5B82E]" /> {activeTeamRec.team.name} — All Players
                  </span>
                  <span className="text-[10px] text-slate-400">Tap row for profile</span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead className="bg-[#121722] text-[10px] uppercase text-slate-500 border-b border-slate-800">
                      <tr>
                        <th className="text-left px-3 py-2 sticky left-0 bg-[#121722]">Player</th>
                        <th className="px-2 py-2 text-center">M</th>
                        <th className="px-2 py-2 text-right text-[#FFD66B]">Runs</th>
                        <th className="px-2 py-2 text-right">HS</th>
                        <th className="px-2 py-2 text-right">SR</th>
                        <th className="px-2 py-2 text-right">6s</th>
                        <th className="px-2 py-2 text-right text-emerald-400">Wkt</th>
                        <th className="px-2 py-2 text-right">Ov</th>
                        <th className="px-2 py-2 text-right">Econ</th>
                        <th className="px-2 py-2 text-center">MoM</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60">
                      {activeTeamRec.players.map((p) => (
                        <tr
                          key={p.player_id}
                          onClick={() => onSelectPlayer?.(p.player_id)}
                          className="hover:bg-slate-800/40 cursor-pointer"
                        >
                          <td className="px-3 py-2.5 sticky left-0 bg-[#10141D] whitespace-nowrap">
                            <div className="font-bold text-white">{p.name}</div>
                            <div className="text-[10px] text-slate-500">{p.role}</div>
                          </td>
                          <td className="px-2 py-2.5 text-center text-slate-300">{p.matches}</td>
                          <td className="px-2 py-2.5 text-right font-display font-bold text-[#FFD66B]">{p.runs}</td>
                          <td className="px-2 py-2.5 text-right text-slate-300">{p.highest_score_display}</td>
                          <td className="px-2 py-2.5 text-right text-slate-300">{p.strike_rate}</td>
                          <td className="px-2 py-2.5 text-right text-sky-300">{p.sixes}</td>
                          <td className="px-2 py-2.5 text-right font-display font-bold text-emerald-400">{p.wickets}</td>
                          <td className="px-2 py-2.5 text-right text-slate-300">{p.overs_bowled}</td>
                          <td className="px-2 py-2.5 text-right text-slate-300">{p.economy}</td>
                          <td className="px-2 py-2.5 text-center text-amber-300 font-bold">
                            {p.mom_awards > 0 ? `🏆${p.mom_awards}` : '-'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          ) : (
            <div className="rounded-2xl bg-[#10141D] border border-slate-800 p-8 text-center text-xs text-slate-500">
              Register teams to view team-wise player records.
            </div>
          )}
        </div>
      )}

      {/* SECTION: LEADERBOARDS */}
      {section === 'leaders' && (
        <div className="space-y-3">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {[
              { id: 'orange_cap', label: 'Most Runs' },
              { id: 'purple_cap', label: 'Most Wickets' },
              { id: 'most_sixes', label: 'Most Sixes' },
              { id: 'best_strike_rate', label: 'Best SR' },
              { id: 'best_economy', label: 'Best Econ' },
              { id: 'mvp', label: 'MVP' },
            ].map((lt) => (
              <button
                key={lt.id}
                onClick={() => setLeaderTab(lt.id)}
                className={`px-3 py-1.5 rounded-full border text-xs font-bold whitespace-nowrap ${
                  leaderTab === lt.id
                    ? 'bg-emerald-500 border-emerald-300 text-[#031F14]'
                    : 'bg-[#10141D] border-slate-800 text-slate-300'
                }`}
              >
                {lt.label}
              </button>
            ))}
          </div>

          <div className="rounded-2xl bg-[#10141D] border border-slate-800/90 divide-y divide-slate-800/60 overflow-hidden">
            {leaderList.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">No records in this category yet.</div>
            ) : (
              leaderList.map((p, idx) => {
                let primary = '';
                let sub = '';
                if (leaderTab === 'orange_cap') {
                  primary = `${p.runs} R`;
                  sub = `${p.balls_faced} balls • SR ${p.strike_rate} • ${p.fours}×4 ${p.sixes}×6`;
                } else if (leaderTab === 'purple_cap') {
                  primary = `${p.wickets} W`;
                  sub = `${p.overs_bowled} ov • Econ ${p.economy} • Best ${p.best_bowling}`;
                } else if (leaderTab === 'most_sixes') {
                  primary = `${p.sixes} × 6`;
                  sub = `${p.runs} runs (${p.balls_faced}b) • ${p.fours} fours`;
                } else if (leaderTab === 'best_strike_rate') {
                  primary = `${p.strike_rate}`;
                  sub = `${p.runs} runs off ${p.balls_faced} balls`;
                } else if (leaderTab === 'best_economy') {
                  primary = `${p.economy}`;
                  sub = `${p.wickets}/${p.runs_conceded} in ${p.overs_bowled} overs`;
                } else {
                  primary = `${p.mvp_points} pts`;
                  sub = `${p.runs}R • ${p.wickets}W • ${p.catches}ct • ${p.mom_awards} MoM`;
                }

                return (
                  <button
                    key={p.player_id}
                    onClick={() => onSelectPlayer?.(p.player_id)}
                    className="w-full px-4 py-3 flex items-center justify-between gap-3 hover:bg-slate-800/40 text-left"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-black shrink-0 ${
                          idx === 0
                            ? 'bg-[#F5B82E] text-[#140F00]'
                            : idx === 1
                            ? 'bg-slate-300 text-slate-900'
                            : idx === 2
                            ? 'bg-amber-700 text-white'
                            : 'bg-slate-800 text-slate-400'
                        }`}
                      >
                        {idx + 1}
                      </span>
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-white truncate">
                          {p.name}{' '}
                          <span className="text-[10px] font-semibold text-slate-400">({p.team_short})</span>
                        </div>
                        <div className="text-[11px] text-slate-400 truncate">{sub}</div>
                      </div>
                    </div>
                    <div className="font-display font-black text-lg text-[#FFD66B] shrink-0 flex items-center gap-1">
                      {idx === 0 && <Zap className="w-3.5 h-3.5" />}
                      {primary}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* SECTION: MAN OF THE MATCH HALL OF FAME */}
      {section === 'mom' && (
        <div className="space-y-2.5">
          {analytics.mom_winners.length === 0 ? (
            <div className="rounded-2xl bg-[#10141D] border border-slate-800 p-8 text-center space-y-2">
              <Award className="w-8 h-8 text-slate-600 mx-auto" />
              <p className="text-xs text-slate-400">Man of the Match awards appear automatically after matches finish.</p>
            </div>
          ) : (
            analytics.mom_winners.map((w) => (
              <div
                key={w.match_id}
                className="rounded-2xl bg-gradient-to-r from-[#1A1610] to-[#10141D] border gold-border p-4 flex items-center justify-between gap-3"
              >
                <button onClick={() => onSelectPlayer?.(w.player_id)} className="text-left min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <Award className="w-4 h-4 text-[#F5B82E] shrink-0" />
                    <span className="font-display text-lg font-bold text-[#FFD66B] truncate">{w.player_name}</span>
                  </div>
                  <div className="text-xs text-slate-300 mt-0.5">{w.team_name} • {w.reason}</div>
                  <div className="text-[11px] text-slate-500 mt-0.5">{w.match_title}</div>
                </button>
                <button
                  onClick={() => onSelectMatch?.(w.match_id)}
                  className="px-3 py-1.5 rounded-xl bg-slate-800 border border-slate-700 text-[11px] font-bold text-slate-200 shrink-0"
                >
                  Scorecard
                </button>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}

function SummaryCard({ label, value, color }) {
  return (
    <div className="rounded-2xl bg-[#10141D] border border-slate-800/80 p-2.5 text-center">
      <div className={`font-display text-lg font-extrabold ${color}`}>{value}</div>
      <div className="text-[9px] uppercase tracking-wider text-slate-500">{label}</div>
    </div>
  );
}
