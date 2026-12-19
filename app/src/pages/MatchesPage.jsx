import React, { useMemo, useState } from 'react';
import { Plus, Radio, Calendar, Trophy, Flame, Users, X, Sparkles } from 'lucide-react';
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
      {/* Rich Turf Emerald -> Royal Navy Hero Banner */}
      <div className="relative hero-turf rounded-3xl p-4 overflow-hidden text-white">
        <div className="pointer-events-none absolute -top-16 -right-8 w-44 h-44 rounded-full bg-emerald-400/25 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-16 -left-8 w-44 h-44 rounded-full bg-sky-400/20 blur-3xl" />

        <div className="relative flex items-center gap-3.5">
          <img
            src="/logo.jpg"
            alt="Legend Turf Tournament"
            className="w-16 h-16 rounded-2xl object-cover border-2 border-white/40 shadow-xl shrink-0"
          />
          <div className="min-w-0 flex-1">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/15 backdrop-blur border border-white/25 text-[9px] font-extrabold uppercase tracking-[0.16em] text-emerald-100">
              {liveCount > 0 ? (
                <>
                  <span className="live-dot" /> {liveCount} Live Match{liveCount > 1 ? 'es' : ''}
                </>
              ) : (
                <>
                  <Sparkles className="w-2.5 h-2.5" /> Official Match Center
                </>
              )}
            </div>
            <h1 className="font-display text-2xl font-black leading-tight text-white mt-1 truncate">
              LEGEND TURF TOURNAMENT
            </h1>
            <p className="text-[11px] text-emerald-50/85 truncate">
              {viewerOnly
                ? 'Live scores, ball-by-ball updates & full match scorecards'
                : 'Real-time scoreboard, team squads & player records'}
            </p>
          </div>
        </div>

        {/* Frosted Mini Stats Strip */}
        <div className="relative grid grid-cols-4 gap-2 mt-4">
          {viewerOnly ? (
            <>
              <MiniStat icon={Calendar} label="Matches" value={matches.length} />
              <MiniStat icon={Radio} label="Live" value={liveCount} highlight />
              <MiniStat icon={Flame} label="Upcoming" value={upcomingCount} />
              <MiniStat icon={Trophy} label="Finished" value={completedCount} />
            </>
          ) : (
            <>
              <MiniStat icon={Users} label="Teams" value={s.total_teams ?? teams.length} />
              <MiniStat icon={Radio} label="Live" value={liveCount} highlight />
              <MiniStat icon={Flame} label="Runs" value={s.total_runs ?? 0} />
              <MiniStat icon={Trophy} label="Wickets" value={s.total_wickets ?? 0} />
            </>
          )}
        </div>
      </div>

      {/* Filter Bar & Create Match */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar p-1 rounded-full bg-white border border-slate-200 shadow-sm">
          {[
            { id: 'all', label: `All (${matches.length})` },
            { id: 'live', label: `Live (${liveCount})` },
            { id: 'upcoming', label: 'Upcoming' },
            { id: 'completed', label: 'Results' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setFilter(tab.id)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition ${
                filter === tab.id
                  ? 'btn-turf'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
        {!viewerOnly && (
          <button
            onClick={openCreate}
            className="btn-royal inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-extrabold shrink-0"
          >
            <Plus className="w-3.5 h-3.5" /> Match
          </button>
        )}
      </div>

      {/* Match Cards */}
      {filtered.length === 0 ? (
        <div className="surface-card rounded-3xl p-10 text-center space-y-2.5">
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-center mx-auto">
            <Calendar className="w-6 h-6 text-emerald-600" />
          </div>
          <p className="font-display text-xl font-bold text-slate-800">No matches in this view</p>
          <p className="text-xs text-slate-500">
            {viewerOnly
              ? 'Check back shortly — live matches appear here automatically!'
              : 'Create a new match to start live ball-by-ball scoring.'}
          </p>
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
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/55 backdrop-blur-sm p-0 sm:p-4" onClick={() => setShowCreate(false)}>
          <form
            onSubmit={submitMatch}
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-white border border-slate-200 p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-2xl font-black text-slate-900">Create New Match</h3>
              <button type="button" onClick={() => setShowCreate(false)} className="p-2 rounded-xl bg-slate-100 text-slate-600 hover:bg-slate-200">
                <X className="w-4 h-4" />
              </button>
            </div>
            {error && <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">{error}</div>}
            {teams.length < 2 && (
              <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs">
                Please register at least 2 teams first in the Teams tab.
              </div>
            )}

            <input
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="Match title (e.g. Match #4 • Quarter Final)"
              className="w-full rounded-xl bg-slate-50 border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-emerald-600"
            />

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="text-[10px] uppercase font-bold text-slate-500 block mb-1">Team A</label>
                <select
                  value={form.team_a_id}
                  onChange={(e) => setForm({ ...form, team_a_id: e.target.value })}
                  className="w-full rounded-xl bg-slate-50 border border-slate-300 px-3 py-2.5 text-sm text-slate-900"
                  required
                >
                  <option value="">Select</option>
                  {teams.map((t) => (
                    <option key={t.id} value={t.id}>{t.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-[10px] uppercase font-bold text-slate-500 block mb-1">Team B</label>
                <select
                  value={form.team_b_id}
                  onChange={(e) => setForm({ ...form, team_b_id: e.target.value })}
                  className="w-full rounded-xl bg-slate-50 border border-slate-300 px-3 py-2.5 text-sm text-slate-900"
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
                <label className="text-[10px] uppercase font-bold text-slate-500 block mb-1">Overs per side</label>
                <input
                  type="number"
                  min="1"
                  max="50"
                  value={form.overs_limit}
                  onChange={(e) => setForm({ ...form, overs_limit: Number(e.target.value) })}
                  className="w-full rounded-xl bg-slate-50 border border-slate-300 px-3 py-2.5 text-sm text-slate-900"
                />
              </div>
              <div>
                <label className="text-[10px] uppercase font-bold text-slate-500 block mb-1">Players per side</label>
                <input
                  type="number"
                  min="2"
                  max="11"
                  value={form.players_per_side}
                  onChange={(e) => setForm({ ...form, players_per_side: Number(e.target.value) })}
                  className="w-full rounded-xl bg-slate-50 border border-slate-300 px-3 py-2.5 text-sm text-slate-900"
                />
              </div>
            </div>

            <input
              value={form.venue}
              onChange={(e) => setForm({ ...form, venue: e.target.value })}
              placeholder="Turf / Ground Venue"
              className="w-full rounded-xl bg-slate-50 border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-emerald-600"
            />

            <button
              type="submit"
              disabled={creating || teams.length < 2}
              className="btn-turf w-full py-3.5 rounded-2xl font-display font-black text-base uppercase tracking-wider disabled:opacity-40"
            >
              {creating ? 'Creating...' : 'Create Match & Open'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

function MiniStat({ icon: Icon, label, value, highlight }) {
  return (
    <div className="rounded-2xl bg-white/12 border border-white/18 py-2.5 px-1.5 text-center backdrop-blur-sm">
      <Icon className={`w-3.5 h-3.5 mx-auto mb-0.5 ${highlight ? 'text-rose-300' : 'text-emerald-200'}`} />
      <div className="font-display text-xl font-black leading-none tabular-nums text-white">{value}</div>
      <div className="text-[9px] font-bold uppercase tracking-wider text-emerald-100/80 mt-1">{label}</div>
    </div>
  );
}
