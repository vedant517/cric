import React, { useState } from 'react';
import { Plus, Users, ChevronDown, ChevronUp, Trash2, UserPlus, X } from 'lucide-react';
import TeamBadge from '../components/TeamBadge';
import { api } from '../lib/api';

const TEAM_COLORS = ['#F5B82E', '#E63946', '#10B981', '#3B82F6', '#A855F7', '#F97316', '#94A3B8', '#06B6D4'];
const ROLES = ['All-Rounder', 'Batter', 'Bowler', 'Wicket-Keeper'];

export default function TeamsPage({ teams, analytics, isScorer, onSelectPlayer, onRefresh, onRequireScorer }) {
  const [expanded, setExpanded] = useState(teams[0]?.id || null);
  const [showRegister, setShowRegister] = useState(false);
  const [addPlayerTeamId, setAddPlayerTeamId] = useState(null);

  const [teamForm, setTeamForm] = useState({
    name: '',
    short_name: '',
    captain_name: '',
    contact: '',
    color: '#F5B82E',
    bulkPlayers: '',
  });
  const [playerForm, setPlayerForm] = useState({
    name: '',
    role: 'All-Rounder',
    jersey_no: '',
    batting_style: 'RHB',
    bowling_style: 'RM',
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const standingsMap = new Map((analytics?.standings || []).map((s) => [s.team_id, s]));
  const playerStatsMap = new Map((analytics?.all_players || []).map((p) => [p.player_id, p]));

  const submitTeam = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const players = teamForm.bulkPlayers
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const [name, role] = line.split(',').map((s) => s.trim());
          return { name, role: ROLES.includes(role) ? role : 'All-Rounder' };
        });
      const created = await api.createTeam({
        name: teamForm.name,
        short_name: teamForm.short_name,
        captain_name: teamForm.captain_name,
        contact: teamForm.contact,
        color: teamForm.color,
        players,
      });
      setShowRegister(false);
      setTeamForm({ name: '', short_name: '', captain_name: '', contact: '', color: '#F5B82E', bulkPlayers: '' });
      setExpanded(created.id);
      onRefresh?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const submitPlayer = async (e) => {
    e.preventDefault();
    if (!addPlayerTeamId) return;
    setBusy(true);
    setError('');
    try {
      await api.addPlayers(addPlayerTeamId, playerForm);
      setPlayerForm({ name: '', role: 'All-Rounder', jersey_no: '', batting_style: 'RHB', bowling_style: 'RM' });
      setAddPlayerTeamId(null);
      onRefresh?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteTeam = async (teamId, name) => {
    if (!window.confirm(`Delete team "${name}" and all its players/matches?`)) return;
    await api.deleteTeam(teamId);
    onRefresh?.();
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-display text-xl font-bold text-white">Team Registration</h2>
          <p className="text-xs text-slate-400">{teams.length} registered teams • Tap any player for full records</p>
        </div>
        {isScorer && (
          <button
            onClick={() => {
              setError('');
              setShowRegister(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-gradient-to-r from-[#F5B82E] to-[#FFD66B] text-[#140F00] text-xs font-black shrink-0"
          >
            <Plus className="w-3.5 h-3.5" /> Register Team
          </button>
        )}
      </div>

      {teams.length === 0 ? (
        <div className="rounded-2xl bg-[#10141D] border border-slate-800 p-10 text-center space-y-2">
          <Users className="w-8 h-8 text-slate-600 mx-auto" />
          <p className="text-sm text-slate-300 font-semibold">No teams registered yet</p>
          <p className="text-xs text-slate-500">Tap “Register Team” to add your turf teams and squads.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {teams.map((team) => {
            const isOpen = expanded === team.id;
            const st = standingsMap.get(team.id);

            return (
              <div key={team.id} className="rounded-2xl bg-[#10141D] border border-slate-800/90 overflow-hidden">
                <button
                  onClick={() => setExpanded(isOpen ? null : team.id)}
                  className="w-full p-4 flex items-center justify-between gap-3 text-left hover:bg-[#141A26] transition"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <TeamBadge team={team} size="md" />
                    <div className="min-w-0">
                      <div className="font-display text-lg font-bold text-white truncate">{team.name}</div>
                      <div className="text-xs text-slate-400 truncate">
                        {team.players?.length || 0} players
                        {team.captain_name ? ` • C: ${team.captain_name}` : ''}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    {st && st.played > 0 && (
                      <div className="text-right">
                        <div className="text-xs font-bold text-[#FFD66B]">{st.won}W - {st.lost}L</div>
                        <div className="text-[10px] text-slate-400">{st.points} pts</div>
                      </div>
                    )}
                    {isOpen ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
                  </div>
                </button>

                {isOpen && (
                  <div className="border-t border-slate-800/80 p-3 space-y-2 bg-[#0C1017]">
                    <div className="flex items-center justify-between px-1 pb-1">
                      <span className="text-[10px] uppercase font-bold tracking-wider text-slate-500">
                        Squad Roster ({team.players?.length || 0})
                      </span>
                      <div className="flex items-center gap-2">
                        {isScorer && (
                          <button
                            onClick={() => {
                              setError('');
                              setAddPlayerTeamId(team.id);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#F5B82E]/15 border border-[#F5B82E]/40 text-[#FFD66B] text-[11px] font-bold"
                          >
                            <UserPlus className="w-3 h-3" /> Add Player
                          </button>
                        )}
                        {isScorer && (
                          <button
                            onClick={() => handleDeleteTeam(team.id, team.name)}
                            className="p-1.5 rounded-lg bg-red-500/10 text-red-400 border border-red-500/20"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </div>

                    {team.players?.length === 0 ? (
                      <p className="text-xs text-slate-500 text-center py-3">No players added yet.</p>
                    ) : (
                      <div className="divide-y divide-slate-800/60 rounded-xl bg-[#10141D] border border-slate-800/70 overflow-hidden">
                        {team.players.map((p) => {
                          const ps = playerStatsMap.get(p.id);
                          return (
                            <button
                              key={p.id}
                              onClick={() => onSelectPlayer?.(p.id)}
                              className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left hover:bg-slate-800/40"
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <span className="w-7 h-7 rounded-lg bg-slate-800/90 text-[10px] font-bold text-[#FFD66B] flex items-center justify-center shrink-0">
                                  {p.jersey_no ? `#${p.jersey_no}` : p.name.slice(0, 1)}
                                </span>
                                <div className="min-w-0">
                                  <div className="text-xs font-bold text-white truncate">{p.name}</div>
                                  <div className="text-[10px] text-slate-400">{p.role}</div>
                                </div>
                              </div>
                              <div className="flex items-center gap-3 text-xs shrink-0">
                                <span className="text-[#FFD66B] font-bold">{ps?.runs ?? 0} <span className="text-[10px] text-slate-500 font-normal">R</span></span>
                                <span className="text-emerald-400 font-bold">{ps?.wickets ?? 0} <span className="text-[10px] text-slate-500 font-normal">W</span></span>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Register Team Modal */}
      {showRegister && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4" onClick={() => setShowRegister(false)}>
          <form
            onSubmit={submitTeam}
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-md max-h-[90vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-[#0F131B] border gold-border p-5 space-y-3.5 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xl font-bold text-[#FFD66B]">Register New Team</h3>
              <button type="button" onClick={() => setShowRegister(false)} className="p-1.5 rounded-lg bg-slate-800 text-slate-300">
                <X className="w-4 h-4" />
              </button>
            </div>
            {error && <div className="p-2.5 rounded-xl bg-red-500/15 border border-red-500/40 text-red-300 text-xs">{error}</div>}

            <input
              required
              value={teamForm.name}
              onChange={(e) => setTeamForm({ ...teamForm, name: e.target.value })}
              placeholder="Team Name (e.g. Thunder Turf XI)"
              className="w-full rounded-xl bg-[#151A25] border border-slate-700 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#F5B82E]"
            />

            <div className="grid grid-cols-2 gap-2.5">
              <input
                value={teamForm.short_name}
                onChange={(e) => setTeamForm({ ...teamForm, short_name: e.target.value.toUpperCase().slice(0, 4) })}
                placeholder="Short Code (e.g. TTX)"
                className="w-full rounded-xl bg-[#151A25] border border-slate-700 px-3.5 py-2.5 text-sm text-white"
              />
              <input
                value={teamForm.captain_name}
                onChange={(e) => setTeamForm({ ...teamForm, captain_name: e.target.value })}
                placeholder="Captain Name"
                className="w-full rounded-xl bg-[#151A25] border border-slate-700 px-3.5 py-2.5 text-sm text-white"
              />
            </div>

            <input
              value={teamForm.contact}
              onChange={(e) => setTeamForm({ ...teamForm, contact: e.target.value })}
              placeholder="Captain Phone / Contact (optional)"
              className="w-full rounded-xl bg-[#151A25] border border-slate-700 px-3.5 py-2.5 text-sm text-white"
            />

            <div>
              <div className="text-[10px] uppercase font-bold text-slate-400 mb-1.5">Team Jersey Color</div>
              <div className="flex gap-2 flex-wrap">
                {TEAM_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setTeamForm({ ...teamForm, color: c })}
                    className={`w-7 h-7 rounded-full border-2 transition ${teamForm.color === c ? 'border-white scale-110' : 'border-transparent'}`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            </div>

            <div>
              <div className="text-[10px] uppercase font-bold text-slate-400 mb-1">
                Quick Add Squad Players (one per line, optional role)
              </div>
              <textarea
                rows={4}
                value={teamForm.bulkPlayers}
                onChange={(e) => setTeamForm({ ...teamForm, bulkPlayers: e.target.value })}
                placeholder={`Rahul Verma, Batter\nAmit Patel, Bowler\nJay Shah, All-Rounder`}
                className="w-full rounded-xl bg-[#151A25] border border-slate-700 px-3.5 py-2 text-xs text-white focus:outline-none focus:border-[#F5B82E]"
              />
            </div>

            <button
              type="submit"
              disabled={busy}
              className="w-full py-3 rounded-2xl bg-gradient-to-r from-[#F5B82E] to-[#FFD66B] text-[#140F00] font-display font-black uppercase tracking-wider"
            >
              {busy ? 'Registering...' : 'Register Team'}
            </button>
          </form>
        </div>
      )}

      {/* Add Player Modal */}
      {addPlayerTeamId && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4" onClick={() => setAddPlayerTeamId(null)}>
          <form
            onSubmit={submitPlayer}
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-[#0F131B] border gold-border p-5 space-y-3.5 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xl font-bold text-[#FFD66B]">Add Player</h3>
              <button type="button" onClick={() => setAddPlayerTeamId(null)} className="p-1.5 rounded-lg bg-slate-800 text-slate-300">
                <X className="w-4 h-4" />
              </button>
            </div>
            {error && <div className="p-2.5 rounded-xl bg-red-500/15 border border-red-500/40 text-red-300 text-xs">{error}</div>}
            <input
              required
              value={playerForm.name}
              onChange={(e) => setPlayerForm({ ...playerForm, name: e.target.value })}
              placeholder="Player Full Name"
              className="w-full rounded-xl bg-[#151A25] border border-slate-700 px-3.5 py-2.5 text-sm text-white"
            />
            <div className="grid grid-cols-2 gap-2.5">
              <select
                value={playerForm.role}
                onChange={(e) => setPlayerForm({ ...playerForm, role: e.target.value })}
                className="rounded-xl bg-[#151A25] border border-slate-700 px-3 py-2.5 text-sm text-white"
              >
                {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
              </select>
              <input
                type="number"
                value={playerForm.jersey_no}
                onChange={(e) => setPlayerForm({ ...playerForm, jersey_no: e.target.value })}
                placeholder="Jersey #"
                className="rounded-xl bg-[#151A25] border border-slate-700 px-3.5 py-2.5 text-sm text-white"
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <select
                value={playerForm.batting_style}
                onChange={(e) => setPlayerForm({ ...playerForm, batting_style: e.target.value })}
                className="rounded-xl bg-[#151A25] border border-slate-700 px-3 py-2.5 text-sm text-white"
              >
                <option value="RHB">Right-Hand Bat</option>
                <option value="LHB">Left-Hand Bat</option>
              </select>
              <select
                value={playerForm.bowling_style}
                onChange={(e) => setPlayerForm({ ...playerForm, bowling_style: e.target.value })}
                className="rounded-xl bg-[#151A25] border border-slate-700 px-3 py-2.5 text-sm text-white"
              >
                <option value="RM">Medium Pace</option>
                <option value="RAF">Fast</option>
                <option value="Off-Spin">Off-Spin</option>
                <option value="Leg-Spin">Leg-Spin</option>
                <option value="Spin">Spin</option>
                <option value="None">None</option>
              </select>
            </div>
            <button
              type="submit"
              disabled={busy}
              className="w-full py-3 rounded-2xl bg-[#F5B82E] text-[#140F00] font-display font-black uppercase tracking-wider"
            >
              {busy ? 'Adding...' : 'Add to Squad'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
