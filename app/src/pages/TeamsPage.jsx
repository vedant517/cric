import React, { useState } from 'react';
import { Plus, Users, ChevronDown, ChevronUp, Trash2, UserPlus, X } from 'lucide-react';
import TeamBadge from '../components/TeamBadge';
import { api } from '../lib/api';

const TEAM_COLORS = ['#059669', '#2563EB', '#E11D48', '#7C3AED', '#0891B2', '#EA580C', '#0F766E', '#334155'];
const ROLES = ['All-Rounder', 'Batter', 'Bowler', 'Wicket-Keeper'];

export default function TeamsPage({ teams, analytics, isScorer, onSelectPlayer, onRefresh }) {
  const [expanded, setExpanded] = useState(teams[0]?.id || null);
  const [showRegister, setShowRegister] = useState(false);
  const [addPlayerTeamId, setAddPlayerTeamId] = useState(null);

  const [teamForm, setTeamForm] = useState({
    name: '',
    short_name: '',
    captain_name: '',
    contact: '',
    color: '#059669',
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
      setTeamForm({ name: '', short_name: '', captain_name: '', contact: '', color: '#059669', bulkPlayers: '' });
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
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-2xl font-black text-slate-900">Team Registration</h2>
          <p className="text-xs text-slate-500">{teams.length} registered teams • Tap any player for full records</p>
        </div>
        {isScorer && (
          <button
            onClick={() => {
              setError('');
              setShowRegister(true);
            }}
            className="btn-turf inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-extrabold shrink-0"
          >
            <Plus className="w-3.5 h-3.5" /> Register Team
          </button>
        )}
      </div>

      {teams.length === 0 ? (
        <div className="surface-card rounded-3xl p-10 text-center space-y-2">
          <Users className="w-8 h-8 text-slate-400 mx-auto" />
          <p className="text-sm text-slate-700 font-semibold">No teams registered yet</p>
          <p className="text-xs text-slate-500">
            {isScorer ? 'Tap “Register Team” to add your turf teams and squads.' : 'Unlock Scorer Mode in Admin to register teams.'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {teams.map((team) => {
            const isOpen = expanded === team.id;
            const st = standingsMap.get(team.id);

            return (
              <div key={team.id} className="surface-card rounded-3xl overflow-hidden transition">
                <button
                  onClick={() => setExpanded(isOpen ? null : team.id)}
                  className="w-full p-4 flex items-center justify-between gap-3 text-left hover:bg-slate-50 transition"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <TeamBadge team={team} size="md" />
                    <div className="min-w-0">
                      <div className="font-display text-lg font-bold text-slate-900 truncate">{team.name}</div>
                      <div className="text-xs text-slate-500 truncate">
                        {team.players?.length || 0} players
                        {team.captain_name ? ` • C: ${team.captain_name}` : ''}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    {st && st.played > 0 && (
                      <div className="text-right">
                        <div className="text-xs font-bold text-emerald-700">{st.won}W - {st.lost}L</div>
                        <div className="text-[10px] text-slate-500">{st.points} pts</div>
                      </div>
                    )}
                    {isOpen ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
                  </div>
                </button>

                {isOpen && (
                  <div className="border-t border-slate-100 p-3 space-y-2 bg-slate-50/70">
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
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-bold"
                          >
                            <UserPlus className="w-3 h-3" /> Add Player
                          </button>
                        )}
                        {isScorer && (
                          <button
                            onClick={() => handleDeleteTeam(team.id, team.name)}
                            className="p-1.5 rounded-lg bg-rose-50 text-rose-600 border border-rose-200"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </div>

                    {team.players?.length === 0 ? (
                      <p className="text-xs text-slate-500 text-center py-3">No players added yet.</p>
                    ) : (
                      <div className="divide-y divide-slate-100 rounded-2xl bg-white border border-slate-200 overflow-hidden">
                        {team.players.map((p) => {
                          const ps = playerStatsMap.get(p.id);
                          return (
                            <button
                              key={p.id}
                              onClick={() => onSelectPlayer?.(p.id)}
                              className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left hover:bg-emerald-50/40"
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <span className="w-7 h-7 rounded-lg bg-slate-100 text-[10px] font-bold text-slate-700 flex items-center justify-center shrink-0">
                                  {p.jersey_no ? `#${p.jersey_no}` : p.name.slice(0, 1)}
                                </span>
                                <div className="min-w-0">
                                  <div className="text-xs font-bold text-slate-900 truncate">{p.name}</div>
                                  <div className="text-[10px] text-slate-500">{p.role}</div>
                                </div>
                              </div>
                              <div className="flex items-center gap-3 text-xs shrink-0 tabular-nums">
                                <span className="text-blue-700 font-bold">{ps?.runs ?? 0} <span className="text-[10px] text-slate-400 font-normal">R</span></span>
                                <span className="text-emerald-700 font-bold">{ps?.wickets ?? 0} <span className="text-[10px] text-slate-400 font-normal">W</span></span>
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

      {showRegister && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/55 backdrop-blur-sm p-0 sm:p-4" onClick={() => setShowRegister(false)}>
          <form
            onSubmit={submitTeam}
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-md max-h-[90vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-white border border-slate-200 p-5 space-y-3.5 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-2xl font-black text-slate-900">Register New Team</h3>
              <button type="button" onClick={() => setShowRegister(false)} className="p-1.5 rounded-lg bg-slate-100 text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>
            {error && <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">{error}</div>}
            <input
              required
              value={teamForm.name}
              onChange={(e) => setTeamForm({ ...teamForm, name: e.target.value })}
              placeholder="Team Name (e.g. Thunder Turf XI)"
              className="w-full rounded-xl bg-slate-50 border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-emerald-600"
            />
            <div className="grid grid-cols-2 gap-2.5">
              <input
                value={teamForm.short_name}
                onChange={(e) => setTeamForm({ ...teamForm, short_name: e.target.value.toUpperCase().slice(0, 4) })}
                placeholder="Short Code (TTX)"
                className="w-full rounded-xl bg-slate-50 border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900"
              />
              <input
                value={teamForm.captain_name}
                onChange={(e) => setTeamForm({ ...teamForm, captain_name: e.target.value })}
                placeholder="Captain Name"
                className="w-full rounded-xl bg-slate-50 border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900"
              />
            </div>
            <input
              value={teamForm.contact}
              onChange={(e) => setTeamForm({ ...teamForm, contact: e.target.value })}
              placeholder="Captain Phone / Contact (private)"
              className="w-full rounded-xl bg-slate-50 border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900"
            />
            <div>
              <div className="text-[10px] uppercase font-bold text-slate-500 mb-1.5">Team Jersey Color</div>
              <div className="flex gap-2 flex-wrap">
                {TEAM_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setTeamForm({ ...teamForm, color: c })}
                    className={`w-7 h-7 rounded-full border-2 transition ${teamForm.color === c ? 'border-slate-900 scale-110' : 'border-transparent'}`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            </div>
            <div>
              <div className="text-[10px] uppercase font-bold text-slate-500 mb-1">
                Quick Add Squad Players (one per line, optional role)
              </div>
              <textarea
                rows={4}
                value={teamForm.bulkPlayers}
                onChange={(e) => setTeamForm({ ...teamForm, bulkPlayers: e.target.value })}
                placeholder={`Rahul Verma, Batter\nAmit Patel, Bowler\nJay Shah, All-Rounder`}
                className="w-full rounded-xl bg-slate-50 border border-slate-300 px-3.5 py-2 text-xs text-slate-900 focus:outline-none focus:border-emerald-600"
              />
            </div>
            <button type="submit" disabled={busy} className="btn-turf w-full py-3 rounded-2xl font-display font-black uppercase tracking-wider">
              {busy ? 'Registering...' : 'Register Team'}
            </button>
          </form>
        </div>
      )}

      {addPlayerTeamId && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/55 backdrop-blur-sm p-0 sm:p-4" onClick={() => setAddPlayerTeamId(null)}>
          <form
            onSubmit={submitPlayer}
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-white border border-slate-200 p-5 space-y-3.5 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-2xl font-black text-slate-900">Add Player</h3>
              <button type="button" onClick={() => setAddPlayerTeamId(null)} className="p-1.5 rounded-lg bg-slate-100 text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>
            {error && <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">{error}</div>}
            <input
              required
              value={playerForm.name}
              onChange={(e) => setPlayerForm({ ...playerForm, name: e.target.value })}
              placeholder="Player Full Name"
              className="w-full rounded-xl bg-slate-50 border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900"
            />
            <div className="grid grid-cols-2 gap-2.5">
              <select
                value={playerForm.role}
                onChange={(e) => setPlayerForm({ ...playerForm, role: e.target.value })}
                className="rounded-xl bg-slate-50 border border-slate-300 px-3 py-2.5 text-sm text-slate-900"
              >
                {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
              </select>
              <input
                type="number"
                value={playerForm.jersey_no}
                onChange={(e) => setPlayerForm({ ...playerForm, jersey_no: e.target.value })}
                placeholder="Jersey #"
                className="rounded-xl bg-slate-50 border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900"
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <select
                value={playerForm.batting_style}
                onChange={(e) => setPlayerForm({ ...playerForm, batting_style: e.target.value })}
                className="rounded-xl bg-slate-50 border border-slate-300 px-3 py-2.5 text-sm text-slate-900"
              >
                <option value="RHB">Right-Hand Bat</option>
                <option value="LHB">Left-Hand Bat</option>
              </select>
              <select
                value={playerForm.bowling_style}
                onChange={(e) => setPlayerForm({ ...playerForm, bowling_style: e.target.value })}
                className="rounded-xl bg-slate-50 border border-slate-300 px-3 py-2.5 text-sm text-slate-900"
              >
                <option value="RM">Medium Pace</option>
                <option value="RAF">Fast</option>
                <option value="Off-Spin">Off-Spin</option>
                <option value="Leg-Spin">Leg-Spin</option>
                <option value="Spin">Spin</option>
                <option value="None">None</option>
              </select>
            </div>
            <button type="submit" disabled={busy} className="btn-turf w-full py-3 rounded-2xl font-display font-black uppercase tracking-wider">
              {busy ? 'Adding...' : 'Add to Squad'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
