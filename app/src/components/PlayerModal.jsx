import React, { useEffect, useState } from 'react';
import { X, Trophy, Award, Flame, Target, Shield } from 'lucide-react';
import { api } from '../lib/api';

export default function PlayerModal({ playerId, onClose, onSelectMatch }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!playerId) return;
    setLoading(true);
    setError('');
    api
      .getPlayerStats(playerId)
      .then(setData)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [playerId]);

  if (!playerId) return null;

  const p = data?.profile;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/55 backdrop-blur-sm p-0 sm:p-4" onClick={onClose}>
      <div
        className="w-full sm:max-w-lg max-h-[88vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-white border border-slate-200 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between px-5 py-4 bg-white/95 backdrop-blur border-b border-slate-200">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="w-11 h-11 rounded-2xl flex items-center justify-center font-display font-black text-base text-white shrink-0 shadow"
              style={{ background: p?.team_color || '#059669' }}
            >
              {p?.jersey_no ? `#${p.jersey_no}` : (p?.name || 'P').slice(0, 1)}
            </div>
            <div className="min-w-0">
              <h3 className="font-display text-2xl font-black text-slate-900 truncate">
                {p?.name || 'Player Profile'}
              </h3>
              {p && (
                <p className="text-xs text-slate-500 truncate">
                  {p.team_name} • {p.role} • {p.batting_style}/{p.bowling_style}
                </p>
              )}
            </div>
          </div>
          <button onClick={onClose} className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          {loading && <div className="py-12 text-center text-slate-500 text-sm">Loading player records...</div>}
          {error && <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">{error}</div>}

          {p && !loading && (
            <>
              <div className="grid grid-cols-4 gap-2 tabular-nums">
                <div className="rounded-2xl bg-blue-50 border border-blue-100 p-3 text-center">
                  <div className="text-xl font-display font-black text-blue-700">{p.runs}</div>
                  <div className="text-[10px] font-bold uppercase text-slate-500">Runs</div>
                </div>
                <div className="rounded-2xl bg-rose-50 border border-rose-100 p-3 text-center">
                  <div className="text-xl font-display font-black text-rose-600">{p.wickets}</div>
                  <div className="text-[10px] font-bold uppercase text-slate-500">Wickets</div>
                </div>
                <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3 text-center">
                  <div className="text-xl font-display font-black text-slate-800">{p.matches}</div>
                  <div className="text-[10px] font-bold uppercase text-slate-500">Matches</div>
                </div>
                <div className="rounded-2xl bg-emerald-50 border border-emerald-100 p-3 text-center">
                  <div className="text-xl font-display font-black text-emerald-700 flex items-center justify-center gap-1">
                    <Trophy className="w-3.5 h-3.5" />
                    {p.mom_awards}
                  </div>
                  <div className="text-[10px] font-bold uppercase text-slate-500">MoM</div>
                </div>
              </div>

              <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4">
                <h4 className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-blue-700 mb-3">
                  <Flame className="w-4 h-4" /> Batting Career
                </h4>
                <div className="grid grid-cols-4 gap-y-3 gap-x-2 text-sm tabular-nums">
                  <StatCell label="Innings" value={p.innings_batted} />
                  <StatCell label="Runs" value={p.runs} highlight />
                  <StatCell label="Balls" value={p.balls_faced} />
                  <StatCell label="HS" value={p.highest_score_display} />
                  <StatCell label="Avg" value={p.batting_avg} />
                  <StatCell label="SR" value={p.strike_rate} />
                  <StatCell label="4s" value={p.fours} />
                  <StatCell label="6s" value={p.sixes} />
                  <StatCell label="30s" value={p.thirties} />
                  <StatCell label="50s" value={p.fifties} />
                  <StatCell label="Not Out" value={p.not_outs} />
                  <StatCell label="Ducks" value={p.ducks} />
                </div>
              </div>

              <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4">
                <h4 className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-emerald-700 mb-3">
                  <Target className="w-4 h-4" /> Bowling & Fielding
                </h4>
                <div className="grid grid-cols-4 gap-y-3 gap-x-2 text-sm tabular-nums">
                  <StatCell label="Overs" value={p.overs_bowled} />
                  <StatCell label="Wickets" value={p.wickets} highlight />
                  <StatCell label="Runs" value={p.runs_conceded} />
                  <StatCell label="Best" value={p.best_bowling} />
                  <StatCell label="Econ" value={p.economy} />
                  <StatCell label="Maidens" value={p.maidens} />
                  <StatCell label="Catches" value={p.catches} />
                  <StatCell label="Run Outs" value={p.run_outs} />
                </div>
              </div>

              <div>
                <h4 className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-slate-700 mb-2.5">
                  <Shield className="w-4 h-4 text-emerald-600" /> Match-by-Match Record
                </h4>
                {data.history.length === 0 ? (
                  <p className="text-xs text-slate-500 py-3">No match appearances recorded yet.</p>
                ) : (
                  <div className="space-y-2">
                    {data.history.map((h) => (
                      <button
                        key={h.match_id}
                        onClick={() => {
                          onClose();
                          onSelectMatch?.(h.match_id);
                        }}
                        className="w-full text-left rounded-xl bg-slate-50 hover:bg-emerald-50 border border-slate-200 px-3.5 py-2.5 transition"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-slate-900">{h.matchup}</span>
                          {h.is_mom && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                              <Award className="w-3 h-3" /> MoM
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap gap-3 mt-1 text-xs text-slate-600">
                          {h.batting && (
                            <span>
                              Bat: <strong className="text-blue-700">{h.batting.runs}({h.batting.balls})</strong>
                              {!h.batting.is_out ? '*' : ''}
                            </span>
                          )}
                          {h.bowling && (
                            <span>
                              Bowl: <strong className="text-rose-600">{h.bowling.wickets}/{h.bowling.runs_conceded}</strong> ({h.bowling.overs})
                            </span>
                          )}
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function StatCell({ label, value, highlight }) {
  return (
    <div>
      <div className="text-[10px] uppercase tracking-wider text-slate-500">{label}</div>
      <div className={`font-bold ${highlight ? 'text-slate-900' : 'text-slate-700'}`}>{value}</div>
    </div>
  );
}
