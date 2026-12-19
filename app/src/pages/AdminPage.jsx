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
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2 font-medium">
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" /> {msg}
        </div>
      )}
      {err && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">{err}</div>
      )}

      {/* Shareable Viewer-Only Link Card */}
      <div className="surface-card rounded-3xl p-4 space-y-3 border-t-4 border-t-emerald-600">
        <div className="flex items-center gap-2">
          <Link2 className="w-4 h-4 text-emerald-600" />
          <h3 className="font-display text-lg font-bold text-slate-900">Public Viewer-Only Link (Scores Only)</h3>
        </div>
        <p className="text-xs text-slate-600 leading-relaxed">
          Share this link on WhatsApp with players & spectators. They can <strong>only view live/upcoming/completed matches, scoreboard & scorecard</strong> — zero Teams edit, zero Scorer, zero Admin, and zero captain phone numbers!
        </p>
        <div className="rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 text-xs text-emerald-800 font-mono break-all">
          {viewerUrl}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={copyViewerLink}
            className="btn-turf inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-extrabold"
          >
            {copiedViewer ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            {copiedViewer ? 'Copied!' : 'Copy Viewer Link'}
          </button>
          <a
            href="/live"
            className="inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-slate-100 border border-slate-200 text-slate-700 text-xs font-bold hover:bg-slate-200"
          >
            <ExternalLink className="w-3.5 h-3.5" /> Preview /live
          </a>
        </div>
        <p className="text-[11px] text-slate-500">
          Tip: Open any match and tap <strong>Viewer Link</strong> to share a locked single-match link (<code>/live/&lt;matchId&gt;</code>).
        </p>
      </div>

      {/* Scorer Mode Card */}
      <div className="surface-card rounded-3xl p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-blue-600" />
            <h3 className="font-display text-lg font-bold text-slate-900">Scorer / Organizer Login</h3>
          </div>
          <span
            className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
              isScorer
                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                : 'bg-slate-100 text-slate-600 border border-slate-200'
            }`}
          >
            {isScorer ? 'Unlocked' : 'Locked'}
          </span>
        </div>

        {isScorer ? (
          <div className="space-y-3">
            <p className="text-xs text-slate-600">
              Authenticated via signed Bearer token. Every write endpoint (teams, players, matches, balls, undo, MoM) is strictly protected on the backend server.
            </p>
            <button
              onClick={lock}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-100 border border-slate-300 text-xs font-bold text-slate-800 hover:bg-slate-200"
            >
              <Lock className="w-3.5 h-3.5" /> Log Out & Lock
            </button>
          </div>
        ) : (
          <form onSubmit={unlock} className="space-y-2.5">
            <p className="text-xs text-slate-500">
              All team registration, match creation, and ball scoring endpoints require login (rate-limited against brute-force attempts). Change <code className="text-emerald-700">SCORER_PIN</code> in Render Environment variables before going live.
            </p>
            <div className="flex gap-2">
              <input
                type="password"
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value)}
                placeholder="Enter Scorer PIN"
                className="flex-1 rounded-xl bg-slate-50 border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-emerald-600"
              />
              <button
                type="submit"
                disabled={busy || !pinInput}
                className="btn-royal inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-extrabold disabled:opacity-40"
              >
                <Unlock className="w-3.5 h-3.5" /> Unlock
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Backend Server URL */}
      <form onSubmit={saveServer} className="surface-card rounded-3xl p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Server className="w-4 h-4 text-blue-600" />
            <h3 className="font-display text-base font-bold text-slate-900">Live Server Connection</h3>
          </div>
          <span className={`text-[10px] font-bold uppercase ${connected ? 'text-emerald-600' : 'text-rose-600'}`}>
            {connected ? '● Connected' : '○ Offline'}
          </span>
        </div>
        <p className="text-xs text-slate-500">
          Default live backend: <code className="text-blue-700">https://cric-ibj5.onrender.com</code>. Override only if using a custom server or local turf Wi-Fi IP.
        </p>
        <div className="flex gap-2">
          <input
            value={serverInput}
            onChange={(e) => setServerInput(e.target.value)}
            placeholder="https://cric-ibj5.onrender.com"
            className="flex-1 rounded-xl bg-slate-50 border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-blue-600"
          />
          <button type="submit" className="btn-royal px-4 py-2 rounded-xl text-xs font-extrabold">
            Save
          </button>
        </div>
      </form>

      {isScorer && (
        <div className="surface-card rounded-3xl p-4 space-y-3">
          <div className="flex items-center gap-2">
            <Database className="w-4 h-4 text-emerald-600" />
            <h3 className="font-display text-base font-bold text-slate-900">Tournament Data</h3>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              disabled={busy}
              onClick={handleSeed}
              className="py-2.5 px-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold hover:bg-emerald-100"
            >
              Load Sample Data
            </button>
            <button
              disabled={busy}
              onClick={handleClearAll}
              className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold hover:bg-rose-100"
            >
              <Trash2 className="w-3.5 h-3.5" /> Clear All Data
            </button>
          </div>
        </div>
      )}

      <div className="surface-card rounded-3xl p-4 space-y-1.5">
        <div className="flex items-center gap-2 text-emerald-700 text-xs font-bold">
          <Smartphone className="w-4 h-4" /> Legend Turf Android APK
        </div>
        <p className="text-[11px] text-slate-500 leading-relaxed">
          All live ball updates broadcast instantaneously via WebSockets (Socket.IO). Share the <code>/live</code> link with spectators so only authorized organizers score matches.
        </p>
      </div>
    </div>
  );
}
