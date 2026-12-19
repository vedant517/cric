import React, { useState } from 'react';
import {
  ShieldCheck,
  Lock,
  Unlock,
  Server,
  Trash2,
  Database,
  CheckCircle2,
  Smartphone,
  Link2,
  Copy,
  Check,
  ExternalLink,
} from 'lucide-react';
import { api, getServerUrl, setServerUrl, setAuthToken, clearAuthToken, getPublicBaseUrl } from '../lib/api';
import { reconnectSocket } from '../lib/socket';

export default function AdminPage({ isScorer, onScorerChange, onRefresh, connected }) {
  const [pinInput, setPinInput] = useState('');
  const [serverInput, setServerInput] = useState(getServerUrl());
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [copiedViewer, setCopiedViewer] = useState(false);

  const viewerUrl = `${getPublicBaseUrl()}/live`;

  const unlock = async (e) => {
    e.preventDefault();
    setBusy(true);
    setErr('');
    setMsg('');
    try {
      const res = await api.verifyPin(pinInput);
      if (res.token) setAuthToken(res.token);
      onScorerChange(true);
      setPinInput('');
      setMsg('Scorer/Admin session unlocked (secure 24h Bearer token).');
    } catch (e2) {
      setErr(e2.message);
    } finally {
      setBusy(false);
    }
  };

  const lock = async () => {
    await api.logout();
    clearAuthToken();
    onScorerChange(false);
    setMsg('Logged out securely. Switched to Read-Only View.');
  };

  const copyViewerLink = () => {
    navigator.clipboard?.writeText(viewerUrl);
    setCopiedViewer(true);
    setTimeout(() => setCopiedViewer(false), 2000);
  };

  const saveServer = (e) => {
    e.preventDefault();
    setServerUrl(serverInput);
    reconnectSocket();
    onRefresh?.();
    setMsg(serverInput ? `Connected server set to ${serverInput}` : 'Reset to default server URL.');
  };

  const handleClearAll = async () => {
    if (!window.confirm('DELETE ALL teams, players, matches, and balls to start a fresh tournament?')) return;
    setBusy(true);
    try {
      await api.clearAll();
      onRefresh?.();
      setMsg('All data cleared. Ready for your real Legend Turf Tournament!');
    } catch (e2) {
      setErr(e2.message);
    } finally {
      setBusy(false);
    }
  };

  const handleSeed = async () => {
    setBusy(true);
    try {
      await api.seedSample();
      onRefresh?.();
      setMsg('Sample tournament loaded!');
    } catch (e2) {
      setErr(e2.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      {msg && (
        <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" /> {msg}
        </div>
      )}
      {err && (
        <div className="p-3 rounded-xl bg-red-500/15 border border-red-500/40 text-red-300 text-xs">{err}</div>
      )}

      {/* Shareable Viewer-Only Link Card */}
      <div className="rounded-2xl bg-gradient-to-br from-[#0F1B1D] to-[#10141D] border border-emerald-500/40 p-4 space-y-3">
        <div className="flex items-center gap-2">
          <Link2 className="w-4 h-4 text-emerald-400" />
          <h3 className="font-display text-base font-bold text-white">Public Viewer-Only Link (Scores Only)</h3>
        </div>
        <p className="text-xs text-slate-300 leading-relaxed">
          Share this link on WhatsApp with players & spectators. They can <strong>only view live/upcoming/completed matches, scoreboard & scorecard</strong> — zero Teams edit, zero Scorer, zero Admin, and zero captain phone numbers!
        </p>
        <div className="rounded-xl bg-[#090D12] border border-slate-700 px-3 py-2 text-xs text-emerald-300 font-mono break-all">
          {viewerUrl}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={copyViewerLink}
            className="inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-emerald-500 text-[#031F14] text-xs font-black"
          >
            {copiedViewer ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            {copiedViewer ? 'Copied!' : 'Copy Viewer Link'}
          </button>
          <a
            href="/live"
            className="inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-slate-200 text-xs font-bold"
          >
            <ExternalLink className="w-3.5 h-3.5" /> Preview /live
          </a>
        </div>
        <p className="text-[11px] text-slate-500">
          Tip: Open any match and tap <strong>Viewer Link</strong> to share a locked single-match link (<code className="text-slate-300">/live/&lt;matchId&gt;</code>).
        </p>
      </div>

      {/* Scorer Mode Card */}
      <div className="rounded-2xl bg-[#10141D] border gold-border p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-[#F5B82E]" />
            <h3 className="font-display text-lg font-bold text-white">Scorer / Organizer Login</h3>
          </div>
          <span
            className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
              isScorer
                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                : 'bg-slate-800 text-slate-400 border border-slate-700'
            }`}
          >
            {isScorer ? 'Unlocked' : 'Locked'}
          </span>
        </div>

        {isScorer ? (
          <div className="space-y-3">
            <p className="text-xs text-slate-300">
              Authenticated via signed Bearer token. Every write endpoint (teams, players, matches, balls, undo, MoM) is strictly protected on the backend server.
            </p>
            <button
              onClick={lock}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-xs font-bold text-white"
            >
              <Lock className="w-3.5 h-3.5" /> Log Out & Lock
            </button>
          </div>
        ) : (
          <form onSubmit={unlock} className="space-y-2.5">
            <p className="text-xs text-slate-400">
              All team registration, match creation, and ball scoring endpoints require login (protected against brute-force attempts). Change <code className="text-[#FFD66B]">SCORER_PIN</code> in Render Environment variables before going live.
            </p>
            <div className="flex gap-2">
              <input
                type="password"
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value)}
                placeholder="Enter Scorer PIN"
                className="flex-1 rounded-xl bg-[#151A25] border border-slate-700 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#F5B82E]"
              />
              <button
                type="submit"
                disabled={busy || !pinInput}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#F5B82E] text-[#140F00] text-xs font-black disabled:opacity-40"
              >
                <Unlock className="w-3.5 h-3.5" /> Unlock
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Backend Server URL */}
      <form onSubmit={saveServer} className="rounded-2xl bg-[#10141D] border border-slate-800 p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Server className="w-4 h-4 text-sky-400" />
            <h3 className="font-display text-base font-bold text-white">Live Server Connection</h3>
          </div>
          <span className={`text-[10px] font-bold uppercase ${connected ? 'text-emerald-400' : 'text-red-400'}`}>
            {connected ? '● Connected' : '○ Offline'}
          </span>
        </div>
        <p className="text-xs text-slate-400">
          Default live backend: <code className="text-sky-300">https://cric-ibj5.onrender.com</code>. Override below only if using a custom server or local turf Wi-Fi IP (e.g. <code className="text-sky-300">http://192.168.1.10:4000</code>).
        </p>
        <div className="flex gap-2">
          <input
            value={serverInput}
            onChange={(e) => setServerInput(e.target.value)}
            placeholder="https://cric-ibj5.onrender.com"
            className="flex-1 rounded-xl bg-[#151A25] border border-slate-700 px-3 py-2 text-xs text-white focus:outline-none focus:border-sky-400"
          />
          <button type="submit" className="px-4 py-2 rounded-xl bg-sky-500 text-slate-950 text-xs font-black">
            Save
          </button>
        </div>
      </form>

      {/* Tournament Data Tools */}
      {isScorer && (
        <div className="rounded-2xl bg-[#10141D] border border-slate-800 p-4 space-y-3">
          <div className="flex items-center gap-2">
            <Database className="w-4 h-4 text-amber-400" />
            <h3 className="font-display text-base font-bold text-white">Tournament Data</h3>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              disabled={busy}
              onClick={handleSeed}
              className="py-2.5 px-3 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-xs font-bold"
            >
              Load Sample Data
            </button>
            <button
              disabled={busy}
              onClick={handleClearAll}
              className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-red-500/15 border border-red-500/40 text-red-300 text-xs font-bold"
            >
              <Trash2 className="w-3.5 h-3.5" /> Clear All Data
            </button>
          </div>
        </div>
      )}

      {/* APK Quick Note */}
      <div className="rounded-2xl bg-[#10141D] border border-slate-800 p-4 space-y-1.5">
        <div className="flex items-center gap-2 text-[#FFD66B] text-xs font-bold">
          <Smartphone className="w-4 h-4" /> Legend Turf Android APK
        </div>
        <p className="text-[11px] text-slate-400 leading-relaxed">
          All live ball updates broadcast instantaneously via WebSockets (Socket.IO). Share the <code className="text-slate-200">/live</code> link with spectators so only authorized organizers score matches.
        </p>
      </div>
    </div>
  );
}
