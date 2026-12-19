import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Award,
  Radio,
  Trash2,
  Lock,
  Share2,
  Check,
  Sparkles,
  Link2,
} from 'lucide-react';
import TeamBadge from '../components/TeamBadge';
import BallBubble from '../components/BallBubble';
import ScorerPad from '../components/ScorerPad';
import { api, getPublicBaseUrl } from '../lib/api';

export default function MatchCenterPage({
  matchId,
  initialMatch,
  teams,
  lastBallEvent,
  isScorer,
  viewerOnly = false,
  lockSingleMatch = false,
  onBack,
  onSelectPlayer,
  onRequireScorer,
}) {
  const [match, setMatch] = useState(initialMatch);
  const [tab, setTab] = useState('live'); // 'live' | 'scorecard' | 'overs' | 'scorer'
  const [scorecardInn, setScorecardInn] = useState(1);
  const [copied, setCopied] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    setMatch(initialMatch);
  }, [initialMatch]);

  useEffect(() => {
    if (!matchId) return;
    api.getMatch(matchId).then((m) => {
      setMatch(m);
      setScorecardInn(m.current_innings || 1);
    }).catch(() => {});
  }, [matchId]);

  if (!match) {
    return (
      <div className="py-12 text-center text-slate-400 text-sm">Loading match scoreboard...</div>
    );
  }

  const isLive = match.status === 'live';
  const isBreak = match.status === 'innings_break';
  const isCompleted = match.status === 'completed';

  const activeInn = match.innings?.find((i) => i.innings_number === match.current_innings) || match.innings?.[0];
  const viewInn = match.innings?.find((i) => i.innings_number === scorecardInn) || match.innings?.[0];

  const showBallFlash = lastBallEvent && lastBallEvent.match_id === match.id;

  const shareScore = () => {
    const lines = [`🏆 Legend Turf Tournament — ${match.title || `${match.team_a?.short_name} vs ${match.team_b?.short_name}`}`];
    for (const i of match.innings || []) {
      lines.push(`${i.batting_team?.short_name}: ${i.runs}/${i.wickets} (${i.overs} ov)`);
    }
    if (match.result_text) lines.push(match.result_text);
    if (match.man_of_match) lines.push(`Man of the Match: ${match.man_of_match.name}`);
    lines.push(`Watch Live: ${getPublicBaseUrl()}/live/${match.id}`);
    const text = lines.join('\n');
    if (navigator.share) {
      navigator.share({ title: 'Legend Turf Live Score', text }).catch(() => {});
    } else {
      navigator.clipboard?.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  const copyViewerLink = () => {
    const url = `${getPublicBaseUrl()}/live/${match.id}`;
    navigator.clipboard?.writeText(url);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const handleDelete = async () => {
    if (!window.confirm('Delete this match permanently?')) return;
    await api.deleteMatch(match.id);
    onBack();
  };

  return (
    <div className="space-y-4 pb-6">
      {/* Top Action Row */}
      <div className="flex items-center justify-between gap-2">
        {lockSingleMatch ? (
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500/12 border border-emerald-500/35 text-[11px] font-bold text-emerald-300">
            <Radio className="w-3.5 h-3.5 animate-pulse" /> Live View-Only Scoreboard
          </span>
        ) : (
          <button
            onClick={onBack}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#10141D] border border-slate-800 text-xs font-semibold text-slate-300"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Matches
          </button>
        )}
        <div className="flex items-center gap-2">
          {!viewerOnly && (
            <button
              onClick={copyViewerLink}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-500/12 border border-sky-400/40 text-xs font-semibold text-sky-300"
              title="Copy view-only link for spectators"
            >
              {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Link2 className="w-3.5 h-3.5" />}
              {copiedLink ? 'Link Copied' : 'Viewer Link'}
            </button>
          )}
          <button
            onClick={shareScore}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#10141D] border border-slate-800 text-xs font-semibold text-slate-300"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Share2 className="w-3.5 h-3.5 text-[#F5B82E]" />}
            {copied ? 'Copied' : 'Share'}
          </button>
          {!viewerOnly && isScorer && (
            <button
              onClick={handleDelete}
              className="p-1.5 rounded-xl bg-[#10141D] border border-slate-800 text-red-400 hover:bg-red-500/10"
              title="Delete Match"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Live Scoreboard Hero Banner */}
      <div className="relative overflow-hidden rounded-3xl glass-gold hero-shimmer p-4 space-y-3.5">
        {/* Dual team color stadium ambient glow */}
        <div
          className="pointer-events-none absolute -top-14 -left-14 w-44 h-44 rounded-full blur-3xl opacity-25"
          style={{ backgroundColor: activeInn?.batting_team?.color || match.team_a?.color || '#F5B82E' }}
        />
        <div
          className="pointer-events-none absolute -bottom-14 -right-14 w-44 h-44 rounded-full blur-3xl opacity-20"
          style={{ backgroundColor: activeInn?.bowling_team?.color || match.team_b?.color || '#E12D39' }}
        />

        {/* Instant Ball Event Flash Overlay */}
        {showBallFlash && (
          <div
            key={lastBallEvent.timestamp}
            className={`relative animate-ball-pop flex items-center justify-between px-3.5 py-2 rounded-2xl border text-xs font-black tracking-wide shadow-lg ${
              lastBallEvent.is_wicket
                ? 'bg-[#E12D39]/30 border-[#FF6B74] text-[#FFD0D4]'
                : lastBallEvent.runs_off_bat === 6
                ? 'bg-[#10B981]/30 border-[#34D399] text-[#CCFBF1]'
                : lastBallEvent.runs_off_bat === 4
                ? 'bg-[#F5B82E]/30 border-[#FFD66B] text-[#FFF3C4]'
                : 'bg-sky-500/20 border-sky-400/60 text-sky-100'
            }`}
          >
            <span className="flex items-center gap-1.5 shrink-0">
              <Sparkles className="w-3.5 h-3.5" /> BALL {lastBallEvent.over_display}: {lastBallEvent.label}
            </span>
            <span className="truncate ml-2 font-semibold opacity-95">{lastBallEvent.commentary}</span>
          </div>
        )}

        <div className="relative flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            {isLive ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#E12D39]/25 border border-[#FF4757]/70 text-[#FF8A94] text-[10px] font-black tracking-[0.14em] shadow-[0_0_16px_rgba(225,45,57,0.35)]">
                <span className="live-dot" /> LIVE
              </span>
            ) : isBreak ? (
              <span className="px-2.5 py-1 rounded-full bg-amber-500/20 border border-amber-400/50 text-amber-200 text-[10px] font-extrabold uppercase tracking-wider">
                Innings Break
              </span>
            ) : isCompleted ? (
              <span className="px-2.5 py-1 rounded-full bg-emerald-500/18 border border-emerald-400/50 text-emerald-300 text-[10px] font-extrabold uppercase tracking-wider">
                Final Result
              </span>
            ) : (
              <span className="px-2.5 py-1 rounded-full bg-sky-500/15 border border-sky-400/40 text-sky-300 text-[10px] font-extrabold uppercase tracking-wider">
                Upcoming
              </span>
            )}
            <span className="text-xs font-semibold text-slate-300 truncate">{match.title || `${match.overs_limit} Overs Match`}</span>
          </div>
          <span className="px-2 py-0.5 rounded-lg bg-white/[0.05] border border-white/[0.08] text-[10px] font-bold text-slate-300 shrink-0">
            {match.overs_limit} OV
          </span>
        </div>

        {/* Score Readout */}
        {activeInn ? (
          <div className="relative flex items-center justify-between gap-3 py-1">
            <div className="flex items-center gap-3 min-w-0">
              <TeamBadge team={activeInn.batting_team} size="xl" />
              <div className="min-w-0">
                <div className="font-display text-xl font-black text-white truncate">
                  {activeInn.batting_team?.name}
                </div>
                <div className="text-xs text-slate-300/90 mt-0.5">
                  vs <strong className="text-slate-100">{activeInn.bowling_team?.short_name}</strong>
                  {match.toss_winner && (
                    <span className="text-slate-400"> • Toss: {match.toss_winner.short_name} ({match.toss_decision})</span>
                  )}
                </div>
              </div>
            </div>
            <div className="text-right shrink-0 tabular-nums">
              <div className="font-display text-5xl font-black gold-text leading-none drop-shadow-[0_4px_12px_rgba(245,184,46,0.28)]">
                {activeInn.runs}/{activeInn.wickets}
              </div>
              <div className="text-xs text-slate-200 font-bold mt-1">
                {activeInn.overs} <span className="text-slate-400 font-medium">/ {match.overs_limit}.0 ov</span>
              </div>
            </div>
          </div>
        ) : (
          <div className="relative flex items-center justify-around py-4">
            <div className="text-center space-y-1.5">
              <TeamBadge team={match.team_a} size="xl" />
              <div className="font-display text-base font-extrabold text-white">{match.team_a?.short_name}</div>
            </div>
            <div className="w-11 h-11 rounded-full bg-[#F5B82E]/15 border border-[#F5B82E]/45 flex items-center justify-center font-display text-xl font-black gold-text">
              VS
            </div>
            <div className="text-center space-y-1.5">
              <TeamBadge team={match.team_b} size="xl" />
              <div className="font-display text-base font-extrabold text-white">{match.team_b?.short_name}</div>
            </div>
          </div>
        )}

        {/* Rates / Target / Result Strip */}
        {activeInn && (
          <div className="relative flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-white/[0.08] text-xs tabular-nums">
            <div className="flex flex-wrap items-center gap-2 text-slate-300">
              <span className="px-2 py-0.5 rounded-md bg-white/[0.05] border border-white/[0.07]">
                CRR <strong className="text-white ml-0.5">{activeInn.run_rate}</strong>
              </span>
              {activeInn.target && (
                <span className="px-2 py-0.5 rounded-md bg-[#F5B82E]/15 border border-[#F5B82E]/35 text-[#FFE494]">
                  Target <strong className="ml-0.5">{activeInn.target}</strong>
                </span>
              )}
              {isLive && activeInn.target && activeInn.runs_needed > 0 && (
                <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-400/35 text-emerald-300">
                  RRR <strong className="ml-0.5">{activeInn.required_run_rate}</strong>
                </span>
              )}
              <span className="px-2 py-0.5 rounded-md bg-white/[0.05] border border-white/[0.07]">
                Pship <strong className="text-white ml-0.5">{activeInn.partnership?.runs}({activeInn.partnership?.balls})</strong>
              </span>
            </div>
            {match.innings?.length === 2 && (
              <span className="text-[11px] font-semibold text-slate-300">
                1st: {match.innings[0].batting_team?.short_name} {match.innings[0].runs}/{match.innings[0].wickets}
              </span>
            )}
          </div>
        )}

        {/* Chase Equation + Visual Progress Bar */}
        {isLive && activeInn?.target && activeInn.runs_needed > 0 && (
          <div className="relative rounded-2xl bg-black/35 border border-[#F5B82E]/35 p-3 space-y-2">
            <div className="text-xs text-center font-bold text-[#FFE494]">
              {activeInn.batting_team?.name} need <span className="text-white">{activeInn.runs_needed}</span> run{activeInn.runs_needed === 1 ? '' : 's'} from <span className="text-white">{activeInn.balls_remaining}</span> ball{activeInn.balls_remaining === 1 ? '' : 's'}
            </div>
            <div className="h-2 rounded-full bg-slate-800/90 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#F5B82E] via-[#FFD66B] to-emerald-400 transition-all duration-500"
                style={{ width: `${Math.min(100, Math.round((activeInn.runs / activeInn.target) * 100))}%` }}
              />
            </div>
          </div>
        )}

        {isCompleted && (
          <div className="relative rounded-2xl bg-gradient-to-r from-emerald-500/18 via-emerald-500/10 to-emerald-500/18 border border-emerald-400/40 px-3.5 py-3 text-center space-y-1.5">
            <div className="text-sm font-extrabold text-emerald-300">{match.result_text}</div>
            {match.man_of_match && (
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F5B82E]/15 border border-[#F5B82E]/45 text-xs text-[#FFE494] font-semibold">
                <Award className="w-4 h-4 text-[#FFD66B]" />
                MoM: <strong className="text-white">{match.man_of_match.name}</strong> ({match.man_of_match.team_short})
                {match.man_of_match.reason && <span className="text-slate-300">• {match.man_of_match.reason}</span>}
              </div>
            )}
          </div>
        )}

        {/* This Over Bubbles */}
        {isLive && activeInn && (
          <div className="relative flex items-center gap-2 overflow-x-auto no-scrollbar pt-1">
            <span className="text-[10px] uppercase tracking-wider font-extrabold text-slate-300 shrink-0">
              Over {activeInn.current_over_number}:
            </span>
            {activeInn.current_over_balls?.length > 0 ? (
              activeInn.current_over_balls.map((b) => <BallBubble key={b.id} ball={b} size="md" />)
            ) : (
              <span className="text-xs text-slate-400 italic">Waiting for first ball...</span>
            )}
          </div>
        )}
      </div>

      {/* Sub Tabs */}
      <div className={`grid ${viewerOnly ? 'grid-cols-3' : 'grid-cols-4'} gap-1.5 p-1.5 rounded-2xl glass-card`}>
        {[
          { id: 'live', label: 'Live' },
          { id: 'scorecard', label: 'Scorecard' },
          { id: 'overs', label: 'Overs' },
          ...(!viewerOnly ? [{ id: 'scorer', label: isScorer ? 'Scorer' : 'Score 🔒' }] : []),
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => {
              if (t.id === 'scorer' && !isScorer) {
                onRequireScorer?.();
                return;
              }
              setTab(t.id);
            }}
            className={`py-2.5 rounded-xl text-xs font-extrabold tracking-wide transition ${
              tab === t.id ? 'btn-gold' : 'text-slate-300 hover:text-white hover:bg-white/[0.05]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB: LIVE */}
      {tab === 'live' && (
        <div className="space-y-3">
          {!activeInn ? (
            <div className="rounded-2xl bg-[#10141D] border border-slate-800 p-6 text-center space-y-2">
              <p className="text-sm text-slate-300 font-semibold">Match has not started yet</p>
              {!viewerOnly && (
                <button
                  onClick={() => (isScorer ? setTab('scorer') : onRequireScorer?.())}
                  className="px-4 py-2 rounded-xl bg-[#F5B82E] text-[#140F00] text-xs font-black"
                >
                  {isScorer ? 'Open Scorer to Toss & Start' : 'Unlock Scorer Mode'}
                </button>
              )}
            </div>
          ) : (
            <>
              {/* Active Batters Mini Table */}
              <div className="rounded-2xl bg-[#10141D] border border-slate-800/90 overflow-hidden">
                <div className="px-4 py-2 bg-[#141925] border-b border-slate-800 grid grid-cols-12 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  <span className="col-span-5">Batter</span>
                  <span className="col-span-2 text-right">R</span>
                  <span className="col-span-1 text-right">B</span>
                  <span className="col-span-1 text-right">4s</span>
                  <span className="col-span-1 text-right">6s</span>
                  <span className="col-span-2 text-right">SR</span>
                </div>
                {activeInn.batting_card
                  .filter((b) => b.is_striker || b.is_non_striker)
                  .map((b) => (
                    <button
                      key={b.player_id}
                      onClick={() => onSelectPlayer?.(b.player_id)}
                      className="w-full px-4 py-2.5 grid grid-cols-12 items-center text-xs border-b last:border-b-0 border-slate-800/60 hover:bg-slate-800/40 text-left"
                    >
                      <span className="col-span-5 font-bold text-white truncate">
                        {b.name} {b.is_striker && <span className="text-[#FFD66B]">*</span>}
                      </span>
                      <span className="col-span-2 text-right font-display font-extrabold text-[#FFD66B] text-sm">{b.runs}</span>
                      <span className="col-span-1 text-right text-slate-400">{b.balls}</span>
                      <span className="col-span-1 text-right text-slate-300">{b.fours}</span>
                      <span className="col-span-1 text-right text-emerald-400">{b.sixes}</span>
                      <span className="col-span-2 text-right text-slate-300">{b.strike_rate}</span>
                    </button>
                  ))}
              </div>

              {/* Current Bowler Mini Table */}
              <div className="rounded-2xl bg-[#10141D] border border-slate-800/90 overflow-hidden">
                <div className="px-4 py-2 bg-[#141925] border-b border-slate-800 grid grid-cols-12 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  <span className="col-span-5">Bowler</span>
                  <span className="col-span-2 text-right">O</span>
                  <span className="col-span-1 text-right">M</span>
                  <span className="col-span-1 text-right">R</span>
                  <span className="col-span-1 text-right">W</span>
                  <span className="col-span-2 text-right">Econ</span>
                </div>
                {activeInn.bowling_card
                  .filter((bw) => bw.is_current)
                  .map((bw) => (
                    <button
                      key={bw.player_id}
                      onClick={() => onSelectPlayer?.(bw.player_id)}
                      className="w-full px-4 py-2.5 grid grid-cols-12 items-center text-xs hover:bg-slate-800/40 text-left"
                    >
                      <span className="col-span-5 font-bold text-white truncate">{bw.name}</span>
                      <span className="col-span-2 text-right text-slate-300">{bw.overs}</span>
                      <span className="col-span-1 text-right text-slate-400">{bw.maidens}</span>
                      <span className="col-span-1 text-right text-slate-300">{bw.runs_conceded}</span>
                      <span className="col-span-1 text-right font-display font-extrabold text-emerald-400 text-sm">{bw.wickets}</span>
                      <span className="col-span-2 text-right text-slate-300">{bw.economy}</span>
                    </button>
                  ))}
              </div>

              {/* Ball-by-Ball Commentary */}
              <div className="rounded-2xl bg-[#10141D] border border-slate-800/90 p-4 space-y-2.5">
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#F5B82E]">
                  Live Ball-by-Ball Feed
                </h4>
                {activeInn.recent_balls?.length === 0 ? (
                  <p className="text-xs text-slate-500 py-2">Balls will appear here instantly as scored.</p>
                ) : (
                  <div className="space-y-2">
                    {activeInn.recent_balls.map((b) => (
                      <div key={b.id} className="flex items-start gap-3 py-2 border-b last:border-b-0 border-slate-800/60">
                        <div className="flex flex-col items-center gap-1 shrink-0 w-10">
                          <span className="text-[10px] text-slate-500 font-semibold">{b.over_display}</span>
                          <BallBubble ball={b} size="sm" />
                        </div>
                        <div className="text-xs text-slate-200 leading-relaxed pt-1">{b.commentary}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      )}

      {/* TAB: SCORECARD */}
      {tab === 'scorecard' && (
        <div className="space-y-3">
          {match.innings?.length > 1 && (
            <div className="grid grid-cols-2 gap-2">
              {match.innings.map((inn) => (
                <button
                  key={inn.innings_number}
                  onClick={() => setScorecardInn(inn.innings_number)}
                  className={`py-2 px-3 rounded-xl border text-xs font-bold transition ${
                    scorecardInn === inn.innings_number
                      ? 'bg-[#F5B82E]/20 border-[#F5B82E] text-[#FFD66B]'
                      : 'bg-[#10141D] border-slate-800 text-slate-300'
                  }`}
                >
                  {inn.batting_team?.short_name}: {inn.runs}/{inn.wickets} ({inn.overs})
                </button>
              ))}
            </div>
          )}

          {!viewInn ? (
            <div className="rounded-2xl bg-[#10141D] border border-slate-800 p-6 text-center text-xs text-slate-500">
              No scorecard data yet.
            </div>
          ) : (
            <>
              {/* Batting Table */}
              <div className="rounded-2xl bg-[#10141D] border border-slate-800/90 overflow-hidden">
                <div className="px-4 py-2.5 bg-[#151A25] border-b border-slate-800 flex items-center justify-between">
                  <span className="font-display font-bold text-sm text-[#FFD66B]">{viewInn.batting_team?.name} Batting</span>
                  <span className="font-display font-extrabold text-sm text-white">
                    {viewInn.runs}/{viewInn.wickets} ({viewInn.overs})
                  </span>
                </div>
                <div className="px-3 py-2 bg-[#121722] border-b border-slate-800/80 grid grid-cols-12 text-[10px] font-bold uppercase text-slate-500">
                  <span className="col-span-5">Batter</span>
                  <span className="col-span-2 text-right">R</span>
                  <span className="col-span-1 text-right">B</span>
                  <span className="col-span-1 text-right">4s</span>
                  <span className="col-span-1 text-right">6s</span>
                  <span className="col-span-2 text-right">SR</span>
                </div>
                {viewInn.batting_card.map((b) => (
                  <button
                    key={b.player_id}
                    onClick={() => onSelectPlayer?.(b.player_id)}
                    className="w-full px-3 py-2.5 grid grid-cols-12 items-center text-xs border-b last:border-b-0 border-slate-800/60 hover:bg-slate-800/40 text-left"
                  >
                    <div className="col-span-5 min-w-0 pr-1">
                      <div className="font-bold text-white truncate">
                        {b.name} {b.is_striker && <span className="text-[#FFD66B]">*</span>}
                      </div>
                      <div className="text-[10px] text-slate-400 truncate">{b.dismissal}</div>
                    </div>
                    <span className="col-span-2 text-right font-display font-bold text-sm text-white">{b.runs}</span>
                    <span className="col-span-1 text-right text-slate-400">{b.balls}</span>
                    <span className="col-span-1 text-right text-slate-300">{b.fours}</span>
                    <span className="col-span-1 text-right text-emerald-400">{b.sixes}</span>
                    <span className="col-span-2 text-right text-slate-300">{b.strike_rate}</span>
                  </button>
                ))}
                <div className="px-4 py-2 bg-[#121722] border-t border-slate-800 flex justify-between text-xs text-slate-300">
                  <span>Extras</span>
                  <span>
                    <strong className="text-white">{viewInn.extras?.total ?? 0}</strong>{' '}
                    (wd {viewInn.extras?.wides ?? 0}, nb {viewInn.extras?.no_balls ?? 0}, b {viewInn.extras?.byes ?? 0}, lb {viewInn.extras?.leg_byes ?? 0})
                  </span>
                </div>
              </div>

              {/* Yet to Bat */}
              {viewInn.yet_to_bat?.length > 0 && (
                <div className="rounded-2xl bg-[#10141D] border border-slate-800/90 p-3.5">
                  <div className="text-[10px] uppercase font-bold tracking-wider text-slate-500 mb-1.5">Yet to Bat</div>
                  <div className="flex flex-wrap gap-1.5">
                    {viewInn.yet_to_bat.map((p) => (
                      <button
                        key={p.player_id}
                        onClick={() => onSelectPlayer?.(p.player_id)}
                        className="px-2.5 py-1 rounded-lg bg-[#161C27] border border-slate-800 text-xs text-slate-300"
                      >
                        {p.name}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Fall of Wickets */}
              {viewInn.fall_of_wickets?.length > 0 && (
                <div className="rounded-2xl bg-[#10141D] border border-slate-800/90 p-3.5">
                  <div className="text-[10px] uppercase font-bold tracking-wider text-slate-500 mb-2">Fall of Wickets</div>
                  <div className="flex flex-wrap gap-2">
                    {viewInn.fall_of_wickets.map((f) => (
                      <span key={f.wicket_no} className="px-2.5 py-1 rounded-lg bg-[#E12D39]/12 border border-[#E12D39]/30 text-[11px] text-slate-200">
                        <strong className="text-[#FF8A92]">{f.score}</strong> {f.player_name} ({f.over})
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Bowling Table */}
              <div className="rounded-2xl bg-[#10141D] border border-slate-800/90 overflow-hidden">
                <div className="px-4 py-2.5 bg-[#151A25] border-b border-slate-800 font-display font-bold text-sm text-emerald-400">
                  {viewInn.bowling_team?.name} Bowling
                </div>
                <div className="px-3 py-2 bg-[#121722] border-b border-slate-800/80 grid grid-cols-12 text-[10px] font-bold uppercase text-slate-500">
                  <span className="col-span-5">Bowler</span>
                  <span className="col-span-1 text-right">O</span>
                  <span className="col-span-1 text-right">M</span>
                  <span className="col-span-2 text-right">R</span>
                  <span className="col-span-1 text-right">W</span>
                  <span className="col-span-2 text-right">Econ</span>
                </div>
                {viewInn.bowling_card.map((bw) => (
                  <button
                    key={bw.player_id}
                    onClick={() => onSelectPlayer?.(bw.player_id)}
                    className="w-full px-3 py-2.5 grid grid-cols-12 items-center text-xs border-b last:border-b-0 border-slate-800/60 hover:bg-slate-800/40 text-left"
                  >
                    <div className="col-span-5 min-w-0 pr-1">
                      <div className="font-bold text-white truncate">{bw.name}</div>
                      <div className="text-[10px] text-slate-500">wd {bw.wides} • nb {bw.no_balls}</div>
                    </div>
                    <span className="col-span-1 text-right text-slate-300">{bw.overs}</span>
                    <span className="col-span-1 text-right text-slate-400">{bw.maidens}</span>
                    <span className="col-span-2 text-right text-slate-300">{bw.runs_conceded}</span>
                    <span className="col-span-1 text-right font-display font-extrabold text-sm text-emerald-400">{bw.wickets}</span>
                    <span className="col-span-2 text-right text-slate-300">{bw.economy}</span>
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      )}

      {/* TAB: OVERS */}
      {tab === 'overs' && (
        <div className="space-y-4">
          {match.innings?.map((inn) => (
            <div key={inn.innings_number} className="space-y-2.5">
              <div className="font-display font-bold text-sm text-[#FFD66B]">
                Innings {inn.innings_number}: {inn.batting_team?.name} ({inn.runs}/{inn.wickets})
              </div>
              {inn.overs_summary?.length === 0 ? (
                <p className="text-xs text-slate-500">No overs bowled yet.</p>
              ) : (
                inn.overs_summary.map((ov) => (
                  <div key={ov.over_number} className="rounded-2xl bg-[#10141D] border border-slate-800/80 p-3.5 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-white">
                        Over {ov.over_number} • <span className="text-slate-400 font-normal">{ov.bowler_name}</span>
                      </span>
                      <span className="font-display font-bold text-[#FFD66B]">
                        {ov.runs} runs {ov.wickets > 0 ? `• ${ov.wickets} W` : ''}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {ov.balls.map((b) => (
                        <BallBubble key={b.id} ball={b} size="md" />
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>
          ))}
        </div>
      )}

      {/* TAB: SCORER */}
      {tab === 'scorer' && (
        isScorer ? (
          <ScorerPad match={match} teams={teams} onUpdated={setMatch} />
        ) : (
          <div className="rounded-2xl bg-[#10141D] border border-slate-800 p-6 text-center space-y-2">
            <Lock className="w-7 h-7 text-[#F5B82E] mx-auto" />
            <p className="text-sm font-semibold text-white">Scorer Mode Locked</p>
            <button onClick={onRequireScorer} className="px-4 py-2 rounded-xl bg-[#F5B82E] text-[#140F00] text-xs font-bold">
              Enter Scorer PIN
            </button>
          </div>
        )
      )}
    </div>
  );
}
