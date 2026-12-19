import React, { useEffect, useMemo, useState } from 'react';
import {
  RotateCcw,
  ArrowLeftRight,
  Award,
  PlayCircle,
  AlertTriangle,
  Flag,
  UserPlus,
  RefreshCw,
} from 'lucide-react';
import { api } from '../lib/api';

const WICKET_TYPES = [
  { id: 'bowled', label: 'Bowled' },
  { id: 'caught', label: 'Caught' },
  { id: 'run_out', label: 'Run Out' },
  { id: 'lbw', label: 'LBW' },
  { id: 'stumped', label: 'Stumped' },
  { id: 'hit_wicket', label: 'Hit Wicket' },
];

export default function ScorerPad({ match, teams, onUpdated }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  // Setup state for Start Match / Start Innings 2
  const [tossWinner, setTossWinner] = useState(match.team_a_id);
  const [tossDecision, setTossDecision] = useState('bat');
  const [strikerId, setStrikerId] = useState('');
  const [nonStrikerId, setNonStrikerId] = useState('');
  const [bowlerId, setBowlerId] = useState('');

  // Modals / sheets
  const [extraSheet, setExtraSheet] = useState(null); // 'wide' | 'no_ball' | 'bye' | 'leg_bye'
  const [wicketSheet, setWicketSheet] = useState(false);
  const [wicketType, setWicketType] = useState('caught');
  const [outPlayerId, setOutPlayerId] = useState('');
  const [fielderId, setFielderId] = useState('');
  const [nextBatterId, setNextBatterId] = useState('');
  const [wicketExtraRuns, setWicketExtraRuns] = useState(0);
  const [wicketExtraType, setWicketExtraType] = useState('');
  const [batterPicker, setBatterPicker] = useState(null); // 'striker' | 'non_striker' | 'auto'
  const [bowlerPicker, setBowlerPicker] = useState(false);
  const [momSelected, setMomSelected] = useState(match.man_of_match_id || '');
  const [momReason, setMomReason] = useState(match.man_of_match_reason || '');

  const teamAPlayers = useMemo(
    () => teams.find((t) => t.id === match.team_a_id)?.players || [],
    [teams, match.team_a_id]
  );
  const teamBPlayers = useMemo(
    () => teams.find((t) => t.id === match.team_b_id)?.players || [],
    [teams, match.team_b_id]
  );

  const curInn = match.innings?.find((i) => i.innings_number === match.current_innings);
  const inn1 = match.innings?.find((i) => i.innings_number === 1);

  const battingPlayers = useMemo(() => {
    if (match.status === 'upcoming') {
      const batTeamId =
        tossDecision === 'bat'
          ? tossWinner
          : tossWinner === match.team_a_id
          ? match.team_b_id
          : match.team_a_id;
      return batTeamId === match.team_a_id ? teamAPlayers : teamBPlayers;
    }
    if (match.status === 'innings_break' && inn1) {
      return inn1.bowling_team?.id === match.team_a_id ? teamAPlayers : teamBPlayers;
    }
    if (!curInn) return [];
    return curInn.batting_team?.id === match.team_a_id ? teamAPlayers : teamBPlayers;
  }, [match, tossWinner, tossDecision, teamAPlayers, teamBPlayers, curInn, inn1]);

  const bowlingPlayers = useMemo(() => {
    if (match.status === 'upcoming') {
      const batTeamId =
        tossDecision === 'bat'
          ? tossWinner
          : tossWinner === match.team_a_id
          ? match.team_b_id
          : match.team_a_id;
      return batTeamId === match.team_a_id ? teamBPlayers : teamAPlayers;
    }
    if (match.status === 'innings_break' && inn1) {
      return inn1.batting_team?.id === match.team_a_id ? teamAPlayers : teamBPlayers;
    }
    if (!curInn) return [];
    return curInn.bowling_team?.id === match.team_a_id ? teamAPlayers : teamBPlayers;
  }, [match, tossWinner, tossDecision, teamAPlayers, teamBPlayers, curInn, inn1]);

  // Reset openers when toss changes
  useEffect(() => {
    if (match.status === 'upcoming' || match.status === 'innings_break') {
      setStrikerId(battingPlayers[0]?.id || '');
      setNonStrikerId(battingPlayers[1]?.id || '');
      setBowlerId(bowlingPlayers[0]?.id || '');
    }
  }, [match.status, tossWinner, tossDecision, battingPlayers.length, bowlingPlayers.length]);

  useEffect(() => {
    setMomSelected(match.man_of_match_id || match.mom_suggestions?.[0]?.player_id || '');
  }, [match.man_of_match_id, match.id]);

  const flash = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 2000);
  };

  const runAction = async (fn, successMsg) => {
    setBusy(true);
    setError('');
    try {
      const res = await fn();
      onUpdated?.(res.match || res);
      if (successMsg) flash(successMsg);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const recordRun = (runs) =>
    runAction(
      () => api.recordBall(match.id, { runs_off_bat: runs }),
      runs === 6 ? 'SIX! Broadcasted live' : runs === 4 ? 'FOUR! Broadcasted live' : `+${runs} run${runs === 1 ? '' : 's'}`
    );

  const availableBatters = useMemo(() => {
    if (!curInn) return [];
    const outIds = new Set(curInn.batting_card.filter((b) => b.is_out).map((b) => b.player_id));
    return battingPlayers.filter(
      (p) => !outIds.has(p.id) && p.id !== curInn.striker_id && p.id !== curInn.non_striker_id
    );
  }, [battingPlayers, curInn]);

  // --- UPCOMING: TOSS & START MATCH ---
  if (match.status === 'upcoming') {
    return (
      <div className="rounded-2xl bg-[#10141D] border gold-border p-4 space-y-4">
        <div className="flex items-center gap-2 text-[#FFD66B] font-display text-lg font-bold">
          <PlayCircle className="w-5 h-5" /> Start Match • Toss & Openers
        </div>
        {error && <div className="p-3 rounded-xl bg-red-500/15 border border-red-500/40 text-red-300 text-xs">{error}</div>}

        <div className="grid grid-cols-2 gap-2">
          {[match.team_a, match.team_b].map((t) => (
            <button
              key={t.id}
              onClick={() => setTossWinner(t.id)}
              className={`p-3 rounded-xl border text-xs font-bold transition ${
                tossWinner === t.id
                  ? 'bg-[#F5B82E]/20 border-[#F5B82E] text-[#FFD66B]'
                  : 'bg-[#151A25] border-slate-800 text-slate-300'
              }`}
            >
              {t.name} won toss
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-2">
          {[
            { id: 'bat', label: 'Elected to BAT' },
            { id: 'bowl', label: 'Elected to BOWL' },
          ].map((d) => (
            <button
              key={d.id}
              onClick={() => setTossDecision(d.id)}
              className={`py-2.5 rounded-xl border text-xs font-bold transition ${
                tossDecision === d.id
                  ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                  : 'bg-[#151A25] border-slate-800 text-slate-300'
              }`}
            >
              {d.label}
            </button>
          ))}
        </div>

        <div className="space-y-2.5">
          <SelectField label="Opening Striker" value={strikerId} onChange={setStrikerId} players={battingPlayers} />
          <SelectField label="Opening Non-Striker" value={nonStrikerId} onChange={setNonStrikerId} players={battingPlayers} />
          <SelectField label="Opening Bowler" value={bowlerId} onChange={setBowlerId} players={bowlingPlayers} />
        </div>

        <button
          disabled={busy || battingPlayers.length < 2 || bowlingPlayers.length < 1}
          onClick={() =>
            runAction(
              () =>
                api.startMatch(match.id, {
                  toss_winner_id: tossWinner,
                  toss_decision: tossDecision,
                  striker_id: strikerId,
                  non_striker_id: nonStrikerId,
                  bowler_id: bowlerId,
                }),
              'Match is LIVE!'
            )
          }
          className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-[#F5B82E] to-[#FFD66B] text-[#140F00] font-display font-black text-base uppercase tracking-wider disabled:opacity-40"
        >
          {busy ? 'Starting...' : 'Go Live & Start Scoring'}
        </button>
      </div>
    );
  }

  // --- INNINGS BREAK: START 2ND INNINGS ---
  if (match.status === 'innings_break') {
    return (
      <div className="rounded-2xl bg-[#10141D] border gold-border p-4 space-y-4">
        <div className="text-center py-2">
          <div className="text-xs uppercase tracking-widest text-amber-300 font-bold">Innings Break</div>
          <div className="font-display text-3xl font-black text-[#FFD66B] mt-1">
            Target: {(inn1?.runs || 0) + 1}
          </div>
          <div className="text-xs text-slate-400">
            {inn1?.bowling_team?.name} need {(inn1?.runs || 0) + 1} runs in {match.overs_limit} overs
          </div>
        </div>
        {error && <div className="p-3 rounded-xl bg-red-500/15 border border-red-500/40 text-red-300 text-xs">{error}</div>}
        <div className="space-y-2.5">
          <SelectField label="Striker (Chasing)" value={strikerId} onChange={setStrikerId} players={battingPlayers} />
          <SelectField label="Non-Striker (Chasing)" value={nonStrikerId} onChange={setNonStrikerId} players={battingPlayers} />
          <SelectField label="Opening Bowler" value={bowlerId} onChange={setBowlerId} players={bowlingPlayers} />
        </div>
        <button
          disabled={busy}
          onClick={() =>
            runAction(
              () =>
                api.startInnings2(match.id, {
                  striker_id: strikerId,
                  non_striker_id: nonStrikerId,
                  bowler_id: bowlerId,
                }),
              '2nd Innings LIVE!'
            )
          }
          className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-[#10B981] to-[#34D399] text-[#031F14] font-display font-black text-base uppercase tracking-wider"
        >
          Start 2nd Innings
        </button>
      </div>
    );
  }

  // --- COMPLETED: MAN OF THE MATCH PICKER ---
  if (match.status === 'completed') {
    const allMatchPlayers = [...teamAPlayers, ...teamBPlayers];
    return (
      <div className="rounded-2xl bg-[#10141D] border gold-border p-4 space-y-4">
        <div className="flex items-center gap-2 text-[#FFD66B] font-display text-lg font-bold">
          <Award className="w-5 h-5" /> Man of the Match Control
        </div>
        <p className="text-xs text-slate-400">
          Auto-calculated from batting runs, boundaries, strike rate, wickets, economy & fielding. Tap to confirm or override.
        </p>

        {match.mom_suggestions?.length > 0 && (
          <div className="space-y-2">
            <div className="text-[10px] uppercase tracking-wider text-slate-500 font-bold">Top Impact Suggestions</div>
            {match.mom_suggestions.map((s, idx) => (
              <button
                key={s.player_id}
                onClick={() => {
                  setMomSelected(s.player_id);
                  setMomReason(s.summary);
                }}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl border text-left transition ${
                  momSelected === s.player_id
                    ? 'bg-[#F5B82E]/15 border-[#F5B82E] text-white'
                    : 'bg-[#151A25] border-slate-800 text-slate-300'
                }`}
              >
                <div>
                  <span className="text-xs font-bold">
                    {idx === 0 ? '👑 ' : ''}{s.name}
                  </span>
                  <div className="text-[11px] text-slate-400">{s.summary}</div>
                </div>
                <span className="text-xs font-display font-bold text-[#FFD66B]">{s.points} pts</span>
              </button>
            ))}
          </div>
        )}

        <SelectField label="Or Select Any Player" value={momSelected} onChange={setMomSelected} players={allMatchPlayers} />
        <input
          value={momReason}
          onChange={(e) => setMomReason(e.target.value)}
          placeholder="Performance note (e.g. 38*(14) & 2/12)"
          className="w-full rounded-xl bg-[#151A25] border border-slate-700 px-3 py-2.5 text-sm text-white focus:outline-none focus:border-[#F5B82E]"
        />

        <div className="flex gap-2">
          <button
            disabled={busy || !momSelected}
            onClick={() =>
              runAction(
                () => api.setManOfMatch(match.id, { player_id: momSelected, reason: momReason }),
                'Man of the Match updated!'
              )
            }
            className="flex-1 py-3 rounded-xl bg-[#F5B82E] text-[#140F00] font-bold text-sm"
          >
            Save Man of the Match
          </button>
          <button
            disabled={busy}
            onClick={() => runAction(() => api.undoBall(match.id), 'Reopened last ball')}
            className="px-4 py-3 rounded-xl bg-slate-800 border border-slate-700 text-slate-200 text-xs font-bold"
          >
            Undo Last Ball
          </button>
        </div>
        {toast && <div className="text-center text-xs text-emerald-400 font-semibold">{toast}</div>}
      </div>
    );
  }

  // --- LIVE BALL-BY-BALL SCORER ---
  const striker = curInn?.batting_card.find((b) => b.player_id === curInn.striker_id);
  const nonStriker = curInn?.batting_card.find((b) => b.player_id === curInn.non_striker_id);
  const bowler = curInn?.bowling_card.find((bw) => bw.player_id === curInn.current_bowler_id);
  const blocked = curInn?.needs_new_batter || curInn?.needs_new_bowler;

  return (
    <div className="space-y-3">
      {error && (
        <div className="p-3 rounded-xl bg-red-500/15 border border-red-500/40 text-red-300 text-xs flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" /> {error}
        </div>
      )}
      {toast && (
        <div className="p-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-xs font-bold text-center animate-ball-pop">
          ⚡ {toast}
        </div>
      )}

      {/* Alerts when new batter or bowler is needed */}
      {curInn?.needs_new_batter && (
        <div className="rounded-2xl bg-[#E12D39]/15 border border-[#E12D39]/60 p-3.5 space-y-2">
          <div className="text-xs font-bold text-[#FF8A92] uppercase tracking-wider">
            Wicket! Select Next Batter
          </div>
          <div className="flex flex-wrap gap-2">
            {availableBatters.map((p) => (
              <button
                key={p.id}
                disabled={busy}
                onClick={() => runAction(() => api.setBatter(match.id, { player_id: p.id, slot: 'auto' }), `${p.name} in!`)}
                className="px-3 py-1.5 rounded-lg bg-[#E12D39] text-white text-xs font-bold"
              >
                + {p.name}
              </button>
            ))}
          </div>
        </div>
      )}

      {!curInn?.needs_new_batter && curInn?.needs_new_bowler && (
        <div className="rounded-2xl bg-[#F5B82E]/15 border border-[#F5B82E]/60 p-3.5 space-y-2">
          <div className="text-xs font-bold text-[#FFD66B] uppercase tracking-wider">
            Over Complete! Select Next Bowler
          </div>
          <div className="flex flex-wrap gap-2">
            {bowlingPlayers.map((p) => (
              <button
                key={p.id}
                disabled={busy}
                onClick={() => runAction(() => api.setBowler(match.id, p.id), `${p.name} bowling`)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold border ${
                  p.id === curInn.current_bowler_id
                    ? 'bg-slate-800 border-slate-600 text-slate-400'
                    : 'bg-[#F5B82E] border-[#FFD66B] text-[#140F00]'
                }`}
              >
                {p.name}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Active On-Crease Strip */}
      <div className="grid grid-cols-2 gap-2">
        <button
          onClick={() => setBatterPicker('striker')}
          className="rounded-xl bg-[#131823] border border-[#F5B82E]/40 p-2.5 text-left"
        >
          <div className="text-[10px] text-[#FFD66B] font-bold uppercase">Striker *</div>
          <div className="text-sm font-bold text-white truncate">{striker?.name || 'Select'}</div>
          <div className="text-[11px] text-slate-400">
            {striker?.runs ?? 0}({striker?.balls ?? 0}) • 4s:{striker?.fours ?? 0} 6s:{striker?.sixes ?? 0}
          </div>
        </button>
        <button
          onClick={() => setBatterPicker('non_striker')}
          className="rounded-xl bg-[#131823] border border-slate-800 p-2.5 text-left"
        >
          <div className="text-[10px] text-slate-400 font-bold uppercase">Non-Striker</div>
          <div className="text-sm font-bold text-slate-200 truncate">{nonStriker?.name || 'Select'}</div>
          <div className="text-[11px] text-slate-400">
            {nonStriker?.runs ?? 0}({nonStriker?.balls ?? 0}) • SR {nonStriker?.strike_rate ?? 0}
          </div>
        </button>
      </div>

      <button
        onClick={() => setBowlerPicker(true)}
        className="w-full rounded-xl bg-[#131823] border border-emerald-500/35 px-3.5 py-2 flex items-center justify-between text-left"
      >
        <div>
          <span className="text-[10px] uppercase font-bold text-emerald-400">Current Bowler</span>
          <div className="text-sm font-bold text-white">{bowler?.name || 'Select Bowler'}</div>
        </div>
        <div className="text-right text-xs text-slate-300">
          <strong>{bowler?.wickets ?? 0}/{bowler?.runs_conceded ?? 0}</strong> ({bowler?.overs ?? '0.0'}) • Tap to change
        </div>
      </button>

      {/* Main Run Keypad */}
      <div className="rounded-2xl bg-[#10141D] border border-slate-800 p-3 space-y-2.5">
        <div className="grid grid-cols-3 gap-2">
          {[
            { r: 0, label: '0', sub: 'Dot', cls: 'bg-[#1A202E] hover:bg-[#232B3D] text-slate-200 border-slate-700' },
            { r: 1, label: '1', sub: 'Single', cls: 'bg-[#1E2636] hover:bg-[#273145] text-white border-slate-600' },
            { r: 2, label: '2', sub: 'Double', cls: 'bg-[#1E2636] hover:bg-[#273145] text-white border-slate-600' },
            { r: 3, label: '3', sub: 'Triple', cls: 'bg-[#1E2636] hover:bg-[#273145] text-white border-slate-600' },
            { r: 4, label: '4', sub: 'FOUR', cls: 'bg-[#F5B82E] hover:bg-[#FFD66B] text-[#140F00] border-[#FFD66B] shadow-[0_0_16px_rgba(245,184,46,0.28)]' },
            { r: 6, label: '6', sub: 'SIX!', cls: 'bg-[#10B981] hover:bg-[#34D399] text-[#031F14] border-[#34D399] shadow-[0_0_16px_rgba(16,185,129,0.28)]' },
          ].map((btn) => (
            <button
              key={btn.r}
              disabled={busy || blocked}
              onClick={() => recordRun(btn.r)}
              className={`h-16 rounded-2xl border flex flex-col items-center justify-center active:scale-95 transition disabled:opacity-35 ${btn.cls}`}
            >
              <span className="font-display text-2xl font-black leading-none">{btn.label}</span>
              <span className="text-[10px] font-bold uppercase tracking-wider opacity-80 mt-0.5">{btn.sub}</span>
            </button>
          ))}
        </div>

        {/* Extras Row */}
        <div className="grid grid-cols-4 gap-2">
          {[
            { id: 'wide', label: 'WD', sub: 'Wide' },
            { id: 'no_ball', label: 'NB', sub: 'No Ball' },
            { id: 'bye', label: 'B', sub: 'Bye' },
            { id: 'leg_bye', label: 'LB', sub: 'Leg Bye' },
          ].map((ex) => (
            <button
              key={ex.id}
              disabled={busy || blocked}
              onClick={() => setExtraSheet(ex.id)}
              className="py-2.5 rounded-xl bg-sky-500/12 hover:bg-sky-500/20 border border-sky-400/40 text-sky-300 font-bold text-xs active:scale-95 transition disabled:opacity-35"
            >
              <div>{ex.label}</div>
              <div className="text-[9px] font-medium opacity-75">{ex.sub}</div>
            </button>
          ))}
        </div>

        {/* Big Wicket Button */}
        <button
          disabled={busy || blocked}
          onClick={() => {
            setOutPlayerId(curInn?.striker_id || '');
            setWicketType('caught');
            setFielderId('');
            setNextBatterId(availableBatters[0]?.id || '');
            setWicketExtraRuns(0);
            setWicketExtraType('');
            setWicketSheet(true);
          }}
          className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-[#D92B2B] to-[#EF4444] text-white font-display font-black text-lg tracking-wider uppercase shadow-[0_0_20px_rgba(225,45,57,0.3)] active:scale-[0.98] transition disabled:opacity-35"
        >
          Wicket / Out
        </button>

        {/* Utility Row */}
        <div className="grid grid-cols-4 gap-1.5 pt-1">
          <button
            disabled={busy}
            onClick={() => runAction(() => api.swapStrike(match.id), 'Strike swapped')}
            className="flex flex-col items-center gap-1 py-2 rounded-xl bg-[#161C27] border border-slate-800 text-[10px] font-semibold text-slate-300"
          >
            <ArrowLeftRight className="w-3.5 h-3.5 text-[#F5B82E]" /> Swap
          </button>
          <button
            disabled={busy}
            onClick={() => runAction(() => api.undoBall(match.id), 'Last ball undone')}
            className="flex flex-col items-center gap-1 py-2 rounded-xl bg-[#161C27] border border-slate-800 text-[10px] font-semibold text-slate-300"
          >
            <RotateCcw className="w-3.5 h-3.5 text-amber-400" /> Undo
          </button>
          <button
            disabled={busy}
            onClick={() => setBowlerPicker(true)}
            className="flex flex-col items-center gap-1 py-2 rounded-xl bg-[#161C27] border border-slate-800 text-[10px] font-semibold text-slate-300"
          >
            <RefreshCw className="w-3.5 h-3.5 text-emerald-400" /> Bowler
          </button>
          <button
            disabled={busy}
            onClick={() => {
              if (window.confirm('End current innings now?')) {
                runAction(() => api.endInnings(match.id), 'Innings ended');
              }
            }}
            className="flex flex-col items-center gap-1 py-2 rounded-xl bg-[#161C27] border border-slate-800 text-[10px] font-semibold text-red-300"
          >
            <Flag className="w-3.5 h-3.5" /> End Inn
          </button>
        </div>
      </div>

      {/* Extra Runs Modal */}
      {extraSheet && (
        <ModalOverlay title={`Record ${extraSheet.replace('_', ' ').toUpperCase()}`} onClose={() => setExtraSheet(null)}>
          <div className="space-y-3">
            <p className="text-xs text-slate-400">
              {extraSheet === 'wide'
                ? 'Select total wide runs (1 = normal wide, 2+ = wide + ran runs).'
                : extraSheet === 'no_ball'
                ? 'Select runs scored off the bat on this No Ball (+1 penalty added automatically).'
                : 'Select runs taken as Bye / Leg Bye.'}
            </p>
            <div className="grid grid-cols-3 gap-2">
              {extraSheet === 'no_ball'
                ? [0, 1, 2, 3, 4, 6].map((r) => (
                    <button
                      key={r}
                      disabled={busy}
                      onClick={() => {
                        runAction(
                          () => api.recordBall(match.id, { extra_type: 'no_ball', extra_runs: 1, runs_off_bat: r }),
                          `No Ball + ${r}`
                        );
                        setExtraSheet(null);
                      }}
                      className="py-3 rounded-xl bg-sky-500/20 border border-sky-400/50 text-white font-bold text-sm"
                    >
                      NB + {r}
                    </button>
                  ))
                : [1, 2, 3, 4, 5, 6].map((r) => (
                    <button
                      key={r}
                      disabled={busy}
                      onClick={() => {
                        runAction(
                          () => api.recordBall(match.id, { extra_type: extraSheet, extra_runs: r, runs_off_bat: 0 }),
                          `${extraSheet.toUpperCase()} +${r}`
                        );
                        setExtraSheet(null);
                      }}
                      className="py-3 rounded-xl bg-sky-500/20 border border-sky-400/50 text-white font-bold text-sm"
                    >
                      {extraSheet === 'wide' ? `${r} Wd` : extraSheet === 'bye' ? `${r} Bye` : `${r} LB`}
                    </button>
                  ))}
            </div>
          </div>
        </ModalOverlay>
      )}

      {/* Wicket Sheet Modal */}
      {wicketSheet && (
        <ModalOverlay title="Record Wicket" onClose={() => setWicketSheet(false)}>
          <div className="space-y-3">
            <div>
              <div className="text-[11px] font-bold uppercase text-slate-400 mb-1.5">Dismissal Type</div>
              <div className="grid grid-cols-3 gap-1.5">
                {WICKET_TYPES.map((w) => (
                  <button
                    key={w.id}
                    onClick={() => setWicketType(w.id)}
                    className={`py-2 rounded-xl border text-xs font-bold ${
                      wicketType === w.id
                        ? 'bg-[#E12D39] border-[#FF6B74] text-white'
                        : 'bg-[#151A25] border-slate-800 text-slate-300'
                    }`}
                  >
                    {w.label}
                  </button>
                ))}
              </div>
            </div>

            {wicketType === 'run_out' && (
              <SelectField
                label="Who got out?"
                value={outPlayerId}
                onChange={setOutPlayerId}
                players={[striker, nonStriker].filter(Boolean).map((b) => ({ id: b.player_id, name: b.name }))}
              />
            )}

            {['caught', 'run_out', 'stumped'].includes(wicketType) && (
              <SelectField
                label="Fielder / Wicket-Keeper (Optional)"
                value={fielderId}
                onChange={setFielderId}
                players={bowlingPlayers}
                allowEmpty
              />
            )}

            {wicketType === 'run_out' && (
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[11px] font-bold uppercase text-slate-400 block mb-1">Runs completed</label>
                  <input
                    type="number"
                    min="0"
                    max="4"
                    value={wicketExtraRuns}
                    onChange={(e) => setWicketExtraRuns(Number(e.target.value) || 0)}
                    className="w-full rounded-xl bg-[#151A25] border border-slate-700 px-3 py-2 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold uppercase text-slate-400 block mb-1">Delivery</label>
                  <select
                    value={wicketExtraType}
                    onChange={(e) => setWicketExtraType(e.target.value)}
                    className="w-full rounded-xl bg-[#151A25] border border-slate-700 px-3 py-2 text-sm text-white"
                  >
                    <option value="">Legal Ball</option>
                    <option value="wide">Wide</option>
                    <option value="no_ball">No Ball</option>
                  </select>
                </div>
              </div>
            )}

            {availableBatters.length > 0 && (
              <SelectField
                label="Next Batter In"
                value={nextBatterId}
                onChange={setNextBatterId}
                players={availableBatters}
                allowEmpty
              />
            )}

            <button
              disabled={busy}
              onClick={() => {
                runAction(
                  () =>
                    api.recordBall(match.id, {
                      is_wicket: true,
                      wicket_type: wicketType,
                      out_player_id: wicketType === 'run_out' ? outPlayerId : curInn.striker_id,
                      fielder_id: fielderId || null,
                      new_batter_id: nextBatterId || null,
                      runs_off_bat: wicketExtraType ? 0 : wicketExtraRuns,
                      extra_type: wicketExtraType || null,
                      extra_runs: wicketExtraType ? Math.max(1, wicketExtraRuns) : 0,
                    }),
                  'WICKET recorded!'
                );
                setWicketSheet(false);
              }}
              className="w-full py-3 rounded-xl bg-[#E12D39] text-white font-display font-black uppercase tracking-wider"
            >
              Confirm Wicket
            </button>
          </div>
        </ModalOverlay>
      )}

      {/* Change Batter Modal */}
      {batterPicker && (
        <ModalOverlay title={`Select ${batterPicker === 'striker' ? 'Striker' : 'Non-Striker'}`} onClose={() => setBatterPicker(null)}>
          <div className="space-y-1.5 max-h-64 overflow-y-auto">
            {battingPlayers.map((p) => (
              <button
                key={p.id}
                onClick={() => {
                  runAction(() => api.setBatter(match.id, { player_id: p.id, slot: batterPicker }), `${p.name} selected`);
                  setBatterPicker(null);
                }}
                className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-[#151A25] hover:bg-[#1E2636] border border-slate-800 text-sm text-white"
              >
                <span className="flex items-center gap-2">
                  <UserPlus className="w-3.5 h-3.5 text-[#F5B82E]" /> {p.name}
                </span>
                <span className="text-xs text-slate-400">{p.role}</span>
              </button>
            ))}
          </div>
        </ModalOverlay>
      )}

      {/* Change Bowler Modal */}
      {bowlerPicker && (
        <ModalOverlay title="Select Bowler" onClose={() => setBowlerPicker(false)}>
          <div className="space-y-1.5 max-h-64 overflow-y-auto">
            {bowlingPlayers.map((p) => (
              <button
                key={p.id}
                onClick={() => {
                  runAction(() => api.setBowler(match.id, p.id), `${p.name} bowling`);
                  setBowlerPicker(false);
                }}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl border text-sm ${
                  p.id === curInn?.current_bowler_id
                    ? 'bg-emerald-500/15 border-emerald-400 text-emerald-300'
                    : 'bg-[#151A25] hover:bg-[#1E2636] border-slate-800 text-white'
                }`}
              >
                <span>{p.name}</span>
                <span className="text-xs text-slate-400">{p.bowling_style || p.role}</span>
              </button>
            ))}
          </div>
        </ModalOverlay>
      )}
    </div>
  );
}

function SelectField({ label, value, onChange, players, allowEmpty = false }) {
  return (
    <div>
      <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block mb-1">{label}</label>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-xl bg-[#151A25] border border-slate-700 px-3 py-2.5 text-sm text-white focus:outline-none focus:border-[#F5B82E]"
      >
        {allowEmpty && <option value="">— None —</option>}
        {players.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name} {p.role ? `(${p.role})` : ''}
          </option>
        ))}
      </select>
    </div>
  );
}

function ModalOverlay({ title, onClose, children }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4" onClick={onClose}>
      <div
        className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-[#0F131B] border gold-border p-5 space-y-4 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h3 className="font-display text-lg font-bold text-[#FFD66B]">{title}</h3>
          <button onClick={onClose} className="text-xs text-slate-400 hover:text-white px-2 py-1">
            Close
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
