import React, { useMemo, useState } from 'react';
import { Plus, Radio, Calendar, Trophy, Flame, Users, X } from 'lucide-react';
import MatchCard from '../components/MatchCard';
import { api } from '../lib/api';

export default function MatchesPage({
  matches,
  teams,
  analytics,
  isScorer,
  viewerOnly = false,
  onSelectMatch,
  onRequireScorer,
}) {
  const [filter, setFilter] = useState('all');
  const [showCreate, setShowCreate] = useState(false);

  const [form, setForm] = useState({
    title: '',
    team_a_id: '',
    team_b_id: '',
    overs_limit: 6,
    players_per_side: 8,
    venue: 'Legend Turf Arena - Pitch 1',
  });
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState('');

  const filtered = useMemo(() => {
    if (filter === 'live') return matches.filter((m) => m.status === 'live' || m.status === 'innings_break');
    if (filter === 'upcoming') return matches.filter((m) => m.status === 'upcoming');
    if (filter === 'completed') return matches.filter((m) => m.status === 'completed');
    return matches;
  }, [matches, filter]);

  const liveCount = matches.filter((m) => m.status === 'live' || m.status === 'innings_break').length;
  const upcomingCount = matches.filter((m) => m.status === 'upcoming').length;
  const completedCount = matches.filter((m) => m.status === 'completed').length;
  const s = analytics?.summary || {};

  const openCreate = () => {
    if (!isScorer) {
      onRequireScorer?.();
      return;
    }
    setForm((prev) => ({
      ...prev,
      team_a_id: teams[0]?.id || '',
      team_b_id: teams[1]?.id || '',
    }));
    setError('');
    setShowCreate(true);
  };

  const submitMatch = async (e) => {
    e.preventDefault();
    setCreating(true);
    setError('');
    try {
      const created = await api.createMatch(form);
      setShowCreate(false);
      onSelectMatch(created.id);
    } catch (err) {
      setError(err.message);
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Tournament Mini Stats Strip */}
      {viewerOnly ? (
        <div className="grid grid-cols-4 gap-2">
          <MiniStat icon={Calendar} label="Matches" value={matches.length} color="text-[#FFD66B]" />
          <MiniStat icon={Radio} label="Live" value={liveCount} color="text-[#FF6B74]" />
          <MiniStat icon={Flame} label="Upcoming" value={upcomingCount} color="text-sky-400" />
          <MiniStat icon={Trophy} label="Finished" value={completedCount} color="text-emerald-400" />
        </div>
      ) : (
        <div className="grid grid-cols-4 gap-2">
          <MiniStat icon={Users} label="Teams" value={s.total_teams ?? teams.length} color="text-[#FFD66B]" />
          <MiniStat icon={Radio} label="Live" value={liveCount} color="text-[#FF6B74]" />
          <MiniStat icon={Flame} label="Runs" value={s.total_runs ?? 0} color="text-emerald-400" />
          <MiniStat icon={Trophy} label="Wickets" value={s.total_wickets ?? 0} color="text-sky-400" />
        </div>
      )}

      {/* Filter Bar & Create Match */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {[
            { id: 'all', label: `All (${matches.length})` },
            { id: 'live', label: `Live (${liveCount})` },
            { id: 'upcoming', label: 'Upcoming' },
            { id: 'completed', label: 'Results' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setFilter(tab.id)}
              className={`px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap border transition ${
                filter === tab.id
                  ? 'bg-[#F5B82E] border-[#FFD66B] text-[#140F00]'
                  : 'bg-[#10141D] border-slate-800 text-slate-300 hover:border-slate-600'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
        {!viewerOnly && (
          <button
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-gradient-to-r from-[#F5B82E] to-[#FFD66B] text-[#140F00] text-xs font-black shrink-0"
          >
            <Plus className="w-3.5 h-3.5" /> Match
          </button>
        )}
      </div>

      {/* Match Cards */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl bg-[#10141D] border border-slate-800/80 p-10 text-center space-y-2">
          <Calendar className="w-8 h-8 text-slate-600 mx-auto" />
          <p className="text-sm font-semibold text-slate-300">No matches in this view</p>
          <p className="text-xs text-slate-500">Create a new match to start live ball-by-ball scoring.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((m) => (
            <MatchCard key={m.id} match={m} onClick={() => onSelectMatch(m.id)} />
          ))}
        </div>
      )}

      {/* Create Match Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4" onClick={() => setShowCreate(false)}>
          <form
            onSubmit={submitMatch}
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-[#0F131B] border gold-border p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xl font-bold text-[#FFD66B]">Create New Match</h3>
              <button type="button" onClick={() => setShowCreate(false)} className="p-1.5 rounded-lg bg-slate-800 text-slate-300">
                <X className="w-4 h-4" />
              </button>
            </div>
            {error && <div className="p-2.5 rounded-xl bg-red-500/15 border border-red-500/40 text-red-300 text-xs">{error}</div>}
            {teams.length < 2 && (
              <div className="p-2.5 rounded-xl bg-amber-500/15 border border-amber-500/40 text-amber-300 text-xs">
                Please register at least 2 teams first in the Teams tab.
              </div>
            )}

            <input
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="Match title (e.g. Match #4 • Quarter Final)"
              className="w-full rounded-xl bg-[#151A25] border border-slate-700 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#F5B82E]"
            />

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="text-[10px] uppercase font-bold text-slate-400 block mb-1">Team A</label>
                <select
                  value={form.team_a_id}
                  onChange={(e) => setForm({ ...form, team_a_id: e.target.value })}
                  className="w-full rounded-xl bg-[#151A25] border border-slate-700 px-3 py-2.5 text-sm text-white"
                  required
                >
                  <option value="">Select</option>
                  {teams.map((t) => (
                    <option key={t.id} value={t.id}>{t.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-[10px] uppercase font-bold text-slate-400 block mb-1">Team B</label>
                <select
                  value={form.team_b_id}
                  onChange={(e) => setForm({ ...form, team_b_id: e.target.value })}
                  className="w-full rounded-xl bg-[#151A25] border border-slate-700 px-3 py-2.5 text-sm text-white"
                  required
                >
                  <option value="">Select</option>
                  {teams.map((t) => (
                    <option key={t.id} value={t.id}>{t.name}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="text-[10px] uppercase font-bold text-slate-400 block mb-1">Overs per side</label>
                <input
                  type="number"
                  min="1"
                  max="50"
                  value={form.overs_limit}
                  onChange={(e) => setForm({ ...form, overs_limit: Number(e.target.value) })}
                  className="w-full rounded-xl bg-[#151A25] border border-slate-700 px-3 py-2.5 text-sm text-white"
                />
              </div>
              <div>
                <label className="text-[10px] uppercase font-bold text-slate-400 block mb-1">Players per side</label>
                <input
                  type="number"
                  min="2"
                  max="11"
                  value={form.players_per_side}
                  onChange={(e) => setForm({ ...form, players_per_side: Number(e.target.value) })}
                  className="w-full rounded-xl bg-[#151A25] border border-slate-700 px-3 py-2.5 text-sm text-white"
                />
              </div>
            </div>

            <input
              value={form.venue}
              onChange={(e) => setForm({ ...form, venue: e.target.value })}
              placeholder="Turf / Ground Venue"
              className="w-full rounded-xl bg-[#151A25] border border-slate-700 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#F5B82E]"
            />

            <button
              type="submit"
              disabled={creating || teams.length < 2}
              className="w-full py-3 rounded-2xl bg-gradient-to-r from-[#F5B82E] to-[#FFD66B] text-[#140F00] font-display font-black uppercase tracking-wider disabled:opacity-40"
            >
              {creating ? 'Creating...' : 'Create Match & Open'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

function MiniStat({ icon: Icon, label, value, color }) {
  return (
    <div className="rounded-2xl bg-[#10141D] border border-slate-800/80 p-2.5 text-center">
      <Icon className={`w-3.5 h-3.5 mx-auto mb-0.5 ${color}`} />
      <div className={`font-display text-lg font-extrabold leading-tight ${color}`}>{value}</div>
      <div className="text-[9px] uppercase tracking-wider text-slate-500">{label}</div>
    </div>
  );
}
