// App: screens, host (Leitung) and client (iPad) logic.
import { createRoom, GAMES, COUNTDOWN_MS } from './room.js';
import { genCabling, genBoards, genCleanup } from './puzzles.js';
import { hostNet, clientNet, makeCode, CODE_CHARS } from './net.js';
import * as cabling from './games/cabling.js';
import * as boards from './games/boards.js';
import * as cleanup from './games/cleanup.js';
import * as hausmeister from './games/hausmeister.js';
import { PLAYER_COLORS } from './games/hausmeister.js';
import { rankByWins } from './scoring.js';
import { sound, toggleSound, soundOn } from './sound.js';

const TIME_LIMIT = 180;
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = sec => { sec = Math.max(0, Math.round(sec)); return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0'); };
const tabStore = {
  get(k, d = null) { try { return JSON.parse(sessionStorage.getItem(k)) ?? d; } catch { return d; } },
  set(k, v) { try { sessionStorage.setItem(k, JSON.stringify(v)); } catch {} },
  del(k) { try { sessionStorage.removeItem(k); } catch {} },
};
const store = {
  get(k, d = null) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
  del(k) { try { localStorage.removeItem(k); } catch {} },
};

const GAME_INFO = [
  { title: 'Verkabeln', hint: 'Verbinde alle Geräte richtig – so schnell du kannst!' },
  { title: 'Pinnwände', hint: 'Baue alle Pinnwände auf und nutze das ganze Material!' },
  { title: 'Aufräumen', hint: 'Bring alles in den richtigen Raum!' },
  { title: 'Finde den Hausmeister', hint: 'Lauf durch die Schule und berühre als Erste:r den Hausmeister! 7 Runden.' },
];
// practice adapter for game 4 (in a match it runs in rounds, see handleHm)
const hmSolo = { mount: (root, lvl, cbs) => hausmeister.mount(root, { seed: lvl.seed, round: 0, me: { name: 'Du', color: PLAYER_COLORS[0], index: 0 } }, { onFound: () => cbs.onDone() }) };
const MODULES = [cabling, boards, cleanup, hmSolo];
const levelFor = (idx, seed) => idx === 0 ? genCabling(seed) : idx === 1 ? genBoards(seed) : idx === 2 ? { items: genCleanup(seed), seed } : { seed };

/* ---------- screens ---------- */
function show(id) {
  document.querySelectorAll('.screen').forEach(s => s.classList.toggle('active', s.id === id));
  document.body.dataset.screen = id;
}
function toast(text, cls = '') {
  const t = $('#toast'); t.textContent = text; t.className = 'show ' + cls;
  clearTimeout(toast.t); toast.t = setTimeout(() => t.className = '', 2600);
}

/* ---------- comic effects ---------- */
let lastPt = null;
window.addEventListener('pointerup', e => { lastPt = { x: e.clientX, y: e.clientY }; }, true);
const HITS = ['ZACK!', 'KLICK!', 'PASST!', 'BÄM!', 'TOP!', 'WUSCH!', 'JA!'];
function pow(text, { color = '#ffd31a', big = false, center = false } = {}) {
  const p = document.createElement('div');
  p.className = 'pow' + (big ? ' big' : '');
  p.textContent = text;
  p.style.setProperty('--c', color);
  const pt = !center && lastPt ? lastPt : { x: innerWidth / 2, y: innerHeight / 2 };
  p.style.left = Math.min(innerWidth - 120, Math.max(120, pt.x)) + 'px';
  p.style.top = Math.min(innerHeight - 80, Math.max(110, pt.y - 60)) + 'px';
  document.body.appendChild(p);
  setTimeout(() => p.remove(), 950);
}

/* ---------- wake lock (keeps screens on) ---------- */
let wakeLock = null;
async function keepAwake() {
  try { if ('wakeLock' in navigator && !wakeLock) { wakeLock = await navigator.wakeLock.request('screen'); wakeLock.addEventListener('release', () => wakeLock = null); } } catch {}
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') keepAwake(); });

/* ---------- shared: one running game with timer ---------- */
// opts: { idx, seed, startAt (local ms), onFinish(time, errors), onTimeout() }
let current = null;
function runGame({ idx, seed, startAt, onFinish, onTimeout, practice }) {
  stopGame();
  const info = GAME_INFO[idx];
  const g = { idx, seed, startAt, penalty: 0, errors: 0, done: false, inst: null, timer: null };
  current = g;
  document.body.dataset.mode = practice ? 'practice' : 'match';
  show('game');
  $('#g-title').textContent = (practice ? 'Üben: ' : `Spiel ${idx + 1}: `) + info.title;
  $('#g-progress').textContent = '';
  $('#g-pen').textContent = '';
  const body = $('#g-body');
  body.className = 'g-body g' + idx;
  body.innerHTML = '';

  // countdown overlay
  const cd = $('#countdown');
  $('#cd-title').textContent = info.title;
  $('#cd-hint').textContent = info.hint;
  cd.classList.add('show');

  let started = false;
  const elapsed = () => (Date.now() - g.startAt) / 1000;
  const tick = () => {
    const now = Date.now();
    if (!started) {
      const rest = Math.ceil((g.startAt - now) / 1000);
      if (rest > 0) { if ($('#cd-num').textContent !== String(rest)) { $('#cd-num').textContent = rest; sound('tick'); } return; }
      started = true;
      cd.classList.remove('show');
      sound('go');
      pow('LOS!', { color: '#12a65a', big: true, center: true });
      g.inst = MODULES[idx].mount(body, levelFor(idx, seed), {
        onPenalty(sec, why) {
          if (g.done) return;
          g.penalty += sec; g.errors++;
          sound('wrong');
          pow('AUTSCH!', { color: '#ef3b2c' });
          const p = $('#g-pen'); p.textContent = `+${sec} s · ${why}`; p.classList.remove('flash'); void p.offsetWidth; p.classList.add('flash');
          navigator.vibrate?.(120);
        },
        onDone() {
          if (g.done) return;
          g.done = true; sound('done');
          setTimeout(() => pow('GESCHAFFT!', { color: '#ff5fa2', big: true, center: true }), 200);
          const time = Math.round((elapsed() + g.penalty) * 10) / 10;
          clearInterval(g.timer);
          onFinish(time, g.errors);
        },
        onProgress(n, total) {
          $('#g-progress').textContent = `${n} / ${total}`;
          if (n > (g.prog || 0) && n < total) { sound('ok'); pow(HITS[Math.floor(Math.random() * HITS.length)]); }
          g.prog = n;
        },
      });
    }
    const e = elapsed();
    $('#g-time').textContent = fmt(e + g.penalty);
    $('#g-time').classList.toggle('late', e > TIME_LIMIT - 30);
    if (!practice && e > TIME_LIMIT && !g.done) { g.done = true; clearInterval(g.timer); onTimeout?.(); }
  };
  g.timer = setInterval(tick, 100);
  tick();
  return g;
}
function stopGame() {
  if (!current) return;
  clearInterval(current.timer);
  current.inst?.destroy();
  $('#countdown').classList.remove('show');
  current = null;
}

/* ---------- shared: result tables ---------- */
function gameTable(last, players, youId) {
  if (!last?.length) return '<p class="muted">Noch keine Ergebnisse.</p>';
  return `<table class="tbl"><tr><th>Platz</th><th>Name</th><th>${last[0]?.label ? 'Siege' : 'Zeit'}</th><th>Punkte</th></tr>${last.map(r => `
    <tr class="${r.id === youId ? 'you' : ''}"><td>${r.place ?? '–'}</td><td>${esc(players[r.id] ?? '?')}</td>
    <td>${r.label ? esc(r.label) : r.done ? fmt(r.time) + (r.errors ? ` <small>(${r.errors} Fehler)</small>` : '') : 'nicht fertig'}</td><td><b>${r.points}</b></td></tr>`).join('')}</table>`;
}
function totalTable(standings, played, youId) {
  return `<table class="tbl"><tr><th>#</th><th>Name</th>${GAMES.map((g, i) => `<th class="${i < played ? '' : 'dim'}">${g}</th>`).join('')}<th>Gesamt</th></tr>${standings.map(s => `
    <tr class="${s.id === youId ? 'you' : ''}"><td>${s.rank}</td><td>${esc(s.name)}</td>${s.points.map((p, i) => `<td class="${i < played ? '' : 'dim'}">${i < played ? p : '–'}</td>`).join('')}<td><b>${s.total}</b></td></tr>`).join('')}</table>`;
}
function podium(standings) {
  const by = r => standings.filter(s => s.rank === r).map(s => esc(s.name)).join('<br>');
  const ranks = [...new Set(standings.map(s => s.rank))].slice(0, 3);
  const [a, b, c] = ranks;
  const step = (r, cls) => r ? `<div class="pod ${cls}"><div class="pod-name">${by(r)}</div><div class="pod-block">${r}</div></div>` : '<div class="pod"></div>';
  return `<div class="podium">${step(b, 'p2')}${step(a, 'p1')}${step(c, 'p3')}</div>`;
}
function confetti() {
  const box = $('#confetti'); box.innerHTML = '';
  const colors = ['#ffd23f', '#e04a2f', '#2b6de8', '#1aa36b', '#8a3fd1'];
  for (let i = 0; i < 80; i++) {
    const s = document.createElement('i');
    s.style.left = Math.random() * 100 + '%';
    s.style.background = colors[i % colors.length];
    s.style.animationDelay = Math.random() * 1.5 + 's';
    s.style.animationDuration = 2.5 + Math.random() * 2 + 's';
    box.appendChild(s);
  }
  setTimeout(() => box.innerHTML = '', 6000);
}

/* =========================================================
   HOST (Leitung)
   ========================================================= */
function startHost(resume) {
  keepAwake();
  let code = resume?.code || makeCode();
  const room = createRoom({ timeLimit: TIME_LIMIT });
  if (resume?.room) room.restore(resume.room);
  const peerToPlayer = new Map();
  let net = null, ready = false, idRetries = 0;
  const save = () => store.set('agtd-host', { code, room: room.snapshot(), at: Date.now() });

  const names = () => Object.fromEntries(room.players().map(p => [p.id, p.name]));

  // ----- Spiel 4: Hausmeister (7 rounds, live positions) -----
  const HM_ROUNDS = 7, HM_ROUND_MS = 60000, HM_PAUSE_MS = 3500, HM_NEXT_MS = 3000;
  let hm = null, live = null;
  const indexOf = pid => Math.max(0, room.players().findIndex(p => p.id === pid));
  const colorOf = pid => PLAYER_COLORS[indexOf(pid) % PLAYER_COLORS.length];
  const winnerName = () => hm && hm.state === 'pause' ? (names()[hm.winners[hm.round]] ?? null) : null;
  function mountLive() {
    live?.destroy();
    const box = $('#h-live'); box.hidden = false;
    live = hausmeister.mount(box, { seed: hm.seed, round: hm.round, me: null, spectator: true, hideHausmeister: true,
      startAt: hm.roundStart, title: `Runde ${hm.round + 1} / ${HM_ROUNDS}` });
  }
  function hmStart(seed, startAt) {
    hm = { seed, round: 0, state: 'run', roundStart: startAt, winners: [], winTimes: [], pos: new Map() };
    mountLive();
  }
  function hmEndRound(pid, t) {
    hm.winners[hm.round] = pid; hm.winTimes[hm.round] = t;
    hm.state = 'pause'; hm.pauseUntil = Date.now() + HM_PAUSE_MS;
    const n = pid ? names()[pid] : null;
    live?.freeze(n ? `🏆 ${esc(n)} hat ihn gefunden!` : 'Niemand hat ihn gefunden!');
    sound('done');
    broadcast();
  }
  function hmNext() {
    hm.round++;
    if (hm.round >= HM_ROUNDS) return hmFinish();
    hm.state = 'run'; hm.roundStart = Date.now() + HM_NEXT_MS; hm.pos = new Map();
    mountLive(); broadcast();
  }
  function hmFinish() {
    const entries = room.players().map(p => ({
      id: p.id,
      wins: hm.winners.filter(w => w === p.id).length,
      winTime: hm.winners.reduce((a, w, i) => a + (w === p.id ? hm.winTimes[i] : 0), 0),
    }));
    room.endGameWith(rankByWins(entries));
    hm = null; live?.destroy(); live = null; $('#h-live').hidden = true;
    sound('done'); if (room.phase() === 'final') confetti();
    broadcast();
  }
  function hmState(pid) {
    if (!hm) return null;
    const nm = names();
    return {
      seed: hm.seed, round: hm.round, rounds: HM_ROUNDS, state: hm.state, inMs: hm.roundStart - Date.now(),
      winner: winnerName(), winnerId: hm.state === 'pause' ? hm.winners[hm.round] ?? null : null,
      wins: hm.winners.filter(Boolean).map(w => nm[w]),
      me: { index: indexOf(pid), color: colorOf(pid) },
      colors: Object.fromEntries(room.players().map(p => [p.id, colorOf(p.id)])),
    };
  }
  setInterval(() => {
    if (!hm) return;
    const now = Date.now();
    if (hm.state === 'run' && now > hm.roundStart + HM_ROUND_MS) hmEndRound(null, 0);
    else if (hm.state === 'pause' && now > hm.pauseUntil) hmNext();
    if (hm && hm.state === 'run') {
      const p = [...hm.pos].map(([id, q]) => [id, q.x, q.y]);
      if (p.length) {
        net?.broadcast({ t: 'pos', r: hm.round, p });
        const nm = names();
        live?.setOthers(p.map(([id, x, y]) => ({ id, x, y, name: nm[id] ?? '?', color: colorOf(id) })));
      }
      const t = $('#h-timer'); if (t) t.textContent = now < hm.roundStart ? 'Gleich …' : fmt((HM_ROUND_MS - (now - hm.roundStart)) / 1000);
    }
  }, 100);

  function stateFor(peerId) {
    const pid = peerToPlayer.get(peerId);
    const g = room.game();
    const ph = room.phase();
    const st = room.standings();
    return {
      t: 'state', phase: ph, played: room.played(),
      game: ph === 'playing' ? { idx: g.idx, seed: g.seed, inMs: g.startAt - Date.now() } : null,
      players: room.players().map(p => ({ name: p.name, connected: p.connected, done: !!(g && ph === 'playing' && g.results.has(p.id)) })),
      names: names(), last: room.lastResults(), standings: st,
      you: { id: pid, done: !!(g && ph === 'playing' && g.results.has(pid)), result: g && ph === 'playing' ? g.results.get(pid) || null : null },
      hm: hmState(pid),
    };
  }
  const broadcast = () => { net?.broadcast(stateFor); render(); save(); };

  function onMsg(peerId, m) {
    if (!m || typeof m !== 'object') return;
    if (m.t === 'join') {
      const res = room.join(m.name, String(m.token || ''));
      if (!res.ok) { net.send(peerId, { t: 'reject', err: res.err }); net.drop(peerId); return; }
      for (const [peer, pid] of peerToPlayer) if (pid === res.player.id && peer !== peerId) { peerToPlayer.delete(peer); net.drop(peer); }
      peerToPlayer.set(peerId, res.player.id);
      net.send(peerId, { t: 'welcome', id: res.player.id, name: res.player.name });
      if (!res.rejoin) sound('join');
      broadcast();
    } else if (m.t === 'result') {
      const pid = peerToPlayer.get(peerId);
      if (pid && room.game()?.idx === m.idx && room.submit(pid, m)) { sound('ok'); checkOver(); broadcast(); }
    } else if (m.t === 'pos') {
      const pid = peerToPlayer.get(peerId);
      if (pid && hm && m.r === hm.round && isFinite(m.x) && isFinite(m.y)) hm.pos.set(pid, { x: +m.x, y: +m.y });
    } else if (m.t === 'found') {
      const pid = peerToPlayer.get(peerId);
      if (pid && hm && hm.state === 'run' && m.r === hm.round && Date.now() >= hm.roundStart) hmEndRound(pid, Math.round((Date.now() - hm.roundStart) / 100) / 10);
    }
  }
  function onLeave(peerId) {
    const pid = peerToPlayer.get(peerId);
    peerToPlayer.delete(peerId);
    if (pid && ![...peerToPlayer.values()].includes(pid)) room.leave(pid);
    checkOver(); broadcast();
  }
  function checkOver() {
    if (room.isGameOver(Date.now())) { room.endGame(); sound('done'); if (room.phase() === 'final') confetti(); }
  }

  function connect() {
    net?.destroy();
    $('#h-status').textContent = 'Verbinde …'; $('#h-status').className = 'status';
    net = hostNet(code, {
      onOpen() { ready = true; $('#h-status').textContent = 'Bereit – Schüler:innen können beitreten'; $('#h-status').className = 'status ok'; render(); },
      onMsg, onLeave,
      onError(type) {
        if (type === 'unavailable-id') {
          // after a reload the old code may still be blocked for a moment: retry it a few times
          if (resume && idRetries++ < 6) { setTimeout(connect, 2500); return; }
          code = makeCode(); connect(); return;
        }
        if (type === 'network' || type === 'server-error' || type === 'socket-error' || type === 'browser-incompatible') {
          $('#h-status').textContent = 'Keine Verbindung zum Vermittlungsserver. Ist das Gerät im Internet?'; $('#h-status').className = 'status bad';
        }
      },
    });
  }

  // ----- host UI -----
  show('host');
  function renderQr() {
    const link = location.origin + location.pathname + '?code=' + code;
    $('#h-code').textContent = code;
    $('#h-link').textContent = link.replace(/^https?:\/\//, '');
    try { const q = qrcode(0, 'M'); q.addData(link); q.make(); $('#h-qr').innerHTML = q.createSvgTag({ cellSize: 6, margin: 2, scalable: true }); } catch { $('#h-qr').innerHTML = ''; }
  }

  function render() {
    renderQr();
    const ph = room.phase(), g = room.game(), played = room.played();
    const players = room.players();
    const st = room.standings();
    $('#h-count').textContent = players.length === 1 ? '1 Person' : players.length + ' Personen';
    $('#h-players').innerHTML = players.length ? players.map(p => {
      const res = ph === 'playing' && g ? g.results.get(p.id) : null;
      return `<div class="chip ${p.connected ? '' : 'off'} ${res ? 'done' : ''}" data-id="${p.id}">
        <span>${esc(p.name)}</span>${res ? `<small>✓ ${fmt(res.time)}</small>` : ''}${p.connected ? '' : '<small>getrennt</small>'}
        <button class="kick" data-id="${p.id}" aria-label="entfernen">✕</button></div>`;
    }).join('') : '<p class="muted">Noch niemand da. Code eingeben oder QR-Code scannen!</p>';

    const nextIdx = played;
    let ctrl = '', main = '';
    if (ph === 'lobby' || ph === 'results') {
      ctrl = `<button class="btn big go" id="h-start" ${players.length && ready ? '' : 'disabled'}>Spiel ${nextIdx + 1} starten: ${GAMES[nextIdx]}</button>`;
    } else if (ph === 'playing' && hm) {
      ctrl = `<div class="h-run"><span class="big-time" id="h-timer">1:00</span><span>Runde ${hm.round + 1} / ${HM_ROUNDS}</span></div>
              <button class="btn" id="h-end">Spiel beenden</button>
              <div class="wins">${Array.from({ length: HM_ROUNDS }, (_, i) => { const w = hm.winners[i]; return `<span class="${w ? 'won' : ''}">${i + 1}: ${w ? esc(names()[w] ?? '?') : i < hm.round || (i === hm.round && hm.state === 'pause') ? '–' : '…'}</span>`; }).join('')}</div>`;
    } else if (ph === 'playing') {
      const doneN = players.filter(p => g.results.has(p.id)).length;
      ctrl = `<div class="h-run"><span class="big-time" id="h-timer">${fmt(TIME_LIMIT)}</span><span>${doneN} von ${players.filter(p => p.connected).length} fertig</span></div>
              <button class="btn" id="h-end">Spiel beenden</button>`;
    } else if (ph === 'final') {
      ctrl = `<button class="btn" id="h-reset">Neue Runde mit denselben Leuten</button>`;
    }
    if (ph === 'results') {
      main = `<h2>Ergebnis: ${GAMES[played - 1]}</h2>${gameTable(room.lastResults(), names())}<h2>Gesamtwertung</h2>${totalTable(st, played)}`;
    } else if (ph === 'final') {
      main = `<h2>Siegerehrung</h2>${podium(st)}<h3>Letztes Spiel: ${GAMES[played - 1]}</h3>${gameTable(room.lastResults(), names())}<h2>Gesamtwertung</h2>${totalTable(st, played)}`;
    } else if (ph === 'playing') {
      main = hm ? '' : `<h2>Spiel ${g.idx + 1}: ${GAMES[g.idx]}</h2><p class="muted">${GAME_INFO[g.idx].hint}</p>`;
    } else {
      main = `<h2>So geht's</h2><ol class="howto"><li>iPad: Seite öffnen oder QR-Code scannen</li><li>Code <b>${code}</b> und Spitznamen eingeben</li><li>Wenn alle da sind: Spiel 1 starten</li></ol>`;
    }
    $('#h-ctrl').innerHTML = ctrl;
    $('#h-main').innerHTML = main;
    document.body.classList.toggle('host-playing', ph === 'playing');
  }

  $('#host').addEventListener('click', e => {
    const k = e.target.closest('.kick');
    if (k) {
      const p = room.players().find(p => p.id === k.dataset.id);
      if (p && confirmInline(k, `${p.name} entfernen?`)) {
        for (const [peer, pid] of peerToPlayer) if (pid === p.id) { net.send(peer, { t: 'kick' }); net.drop(peer); peerToPlayer.delete(peer); }
        room.kick(p.id); checkOver(); broadcast();
      }
      return;
    }
    if (e.target.id === 'h-start') {
      sound('go');
      const gm = room.startGame(room.played(), Math.floor(Math.random() * 1e9), Date.now());
      if (gm.idx === 3) hmStart(gm.seed, gm.startAt);
      broadcast();
    }
    if (e.target.id === 'h-end') { if (confirmInline(e.target, 'Wirklich beenden?')) { if (hm) return hmFinish(); room.endGame(); if (room.phase() === 'final') confetti(); broadcast(); } }
    if (e.target.id === 'h-reset') { if (confirmInline(e.target, 'Punkte auf 0 setzen?')) { room.reset(); broadcast(); } }
  });

  setInterval(() => {
    if (room.phase() !== 'playing' || hm) return;
    const left = TIME_LIMIT - (Date.now() - room.game().startAt) / 1000;
    const t = $('#h-timer'); if (t) t.textContent = left > TIME_LIMIT ? 'Gleich geht\'s los' : fmt(left);
    if (room.isGameOver(Date.now())) { checkOver(); broadcast(); }
  }, 250);

  connect();
  render();
}

// tap once to arm, tap again to confirm (no blocking browser dialogs)
function confirmInline(btn, text) {
  if (btn.dataset.armed) { delete btn.dataset.armed; return true; }
  btn.dataset.armed = '1'; const old = btn.textContent; btn.textContent = text; btn.classList.add('armed');
  setTimeout(() => { if (btn.isConnected) { delete btn.dataset.armed; btn.textContent = old; btn.classList.remove('armed'); } }, 3000);
  return false;
}

/* =========================================================
   CLIENT (iPad)
   ========================================================= */
function token() {
  let t = tabStore.get('agtd-token');
  if (!t) { t = Math.random().toString(36).slice(2) + Date.now().toString(36); tabStore.set('agtd-token', t); }
  return t;
}

let client = null;
function startClient(code, name) {
  keepAwake();
  client?.net.destroy();
  const c = { code, name, net: null, id: null, state: null, gameKey: null, pending: null, finished: null };
  client = c;
  show('connecting');
  $('#con-text').textContent = `Verbinde mit Runde ${code} …`;
  let gotWelcome = false;
  const noHostTimer = setTimeout(() => { if (!gotWelcome) $('#con-text').textContent = `Runde ${code} nicht gefunden. Stimmt der Code? Läuft die Runde auf dem Leitungsgerät?`; }, 9000);

  c.net = clientNet(code, {
    onOpen() {
      c.net.send({ t: 'join', name, token: token() });
      if (c.pending) c.net.send(c.pending);
      $('#offline').classList.remove('show');
    },
    onClose() { if (gotWelcome) $('#offline').classList.add('show'); },
    onError(kind) {
      if (kind === 'nohost' && !gotWelcome) $('#con-text').textContent = `Runde ${code} nicht gefunden. Stimmt der Code? Ich versuche es weiter …`;
      if (kind === 'network' && !gotWelcome) $('#con-text').textContent = 'Keine Internetverbindung – ich versuche es weiter …';
    },
    onMsg(m) {
      if (!m || client !== c) return;
      if (m.t === 'welcome') {
        gotWelcome = true; clearTimeout(noHostTimer);
        c.id = m.id; c.name = m.name;
        tabStore.set('agtd-session', { code, name: m.name, at: Date.now() });
      } else if (m.t === 'reject') {
        leaveClient(); showJoin(code, name, m.err);
      } else if (m.t === 'kick') {
        leaveClient(); tabStore.del('agtd-session'); showStart(); toast('Du wurdest aus der Runde entfernt.', 'bad');
      } else if (m.t === 'state') {
        applyState(c, m);
      } else if (m.t === 'pos') {
        if (hmCur && m.r === hmCur.round && Array.isArray(m.p)) {
          const nm = c.state?.names || {};
          hmCur.inst.setOthers(m.p.filter(q => q[0] !== c.id).map(([id, x, y]) => ({ id, x, y, name: nm[id] ?? '?', color: hmCur.colors?.[id] ?? '#999' })));
        }
      }
    },
  });
}
function leaveClient() { stopGame(); hmStop(); client?.net.destroy(); client = null; }

let hmCur = null;
function hmStop() { if (!hmCur) return; clearInterval(hmCur.timer); hmCur.inst.destroy(); hmCur = null; }

// Spiel 4 on the iPad: one mounted round at a time, driven by the host state
function handleHm(c, s) {
  const h = s.hm; if (!h) return;
  const key = h.seed + ':' + h.round;
  if (!hmCur || hmCur.key !== key) {
    stopGame(); hmStop();
    show('game'); document.body.dataset.mode = 'match';
    $('#g-title').textContent = `Spiel 4: Hausmeister · Runde ${h.round + 1}/${h.rounds}`;
    $('#g-pen').textContent = '';
    const body = $('#g-body'); body.className = 'g-body g3'; body.innerHTML = '';
    const round = h.round, startAt = Date.now() + h.inMs;
    const cur = { key, round, startAt, paused: false, colors: h.colors };
    cur.inst = hausmeister.mount(body, {
      seed: h.seed, round, me: { name: c.name, color: h.me.color, index: h.me.index },
      startAt, title: `Runde ${round + 1} / ${h.rounds}`, onStart: () => { sound('go'); pow('LOS!', { color: '#12a65a', big: true, center: true }); },
    }, {
      onMove: (x, y) => c.net.send({ t: 'pos', r: round, x, y }),
      onFound: () => { c.net.send({ t: 'found', r: round }); sound('ok'); pow('GEFUNDEN!', { color: '#ff5fa2', big: true, center: true }); },
    });
    cur.timer = setInterval(() => {
      if (cur.paused) return;
      const e = (Date.now() - cur.startAt) / 1000;
      $('#g-time').textContent = e < 0 ? '0:00' : fmt(e);
    }, 200);
    hmCur = cur;
  }
  hmCur.colors = h.colors;
  const mine = h.wins.filter(n => n === c.name).length;
  $('#g-progress').textContent = `Deine Siege: ${mine}`;
  if (h.state === 'pause' && !hmCur.paused) {
    hmCur.paused = true;
    const meWon = h.winnerId && h.winnerId === c.id;
    hmCur.inst.freeze(h.winner ? `🏆 ${esc(h.winner)} hat ihn gefunden!${meWon ? '<small>Das warst du! Super!</small>' : ''}` : 'Niemand hat ihn gefunden!<small>Hier hat er sich versteckt.</small>');
    if (meWon) { sound('done'); confetti(); }
  }
}

function applyState(c, s) {
  c.state = s;
  if (hmCur && !(s.phase === 'playing' && s.game?.idx === 3)) hmStop();
  if (s.phase === 'playing' && s.game?.idx === 3) { $('#offline').classList.remove('show'); $('#me-name').textContent = c.name; handleHm(c, s); return; }
  $('#offline').classList.remove('show');
  const you = s.you || {};
  $('#me-name').textContent = c.name;
  if (s.phase === 'playing') {
    const key = s.game.idx + ':' + s.game.seed;
    if (you.done || c.finished === key) {
      if (current && current.idx === s.game.idx) stopGame();
      const res = you.result;
      showWait(s, res ? res.time : c.finishedTime);
      return;
    }
    if (c.gameKey === key && current) return; // already playing this game
    if (c.gameKey === key && c.timedOut) { showWait(s, null); return; }
    c.gameKey = key; c.timedOut = false;
    const idx = s.game.idx;
    runGame({
      idx, seed: s.game.seed, startAt: Date.now() + s.game.inMs,
      onFinish(time, errors) {
        c.finished = key; c.finishedTime = time;
        c.pending = { t: 'result', idx, time, errors };
        c.net.send(c.pending);
        setTimeout(() => { stopGame(); showWait(c.state, time); }, 900);
      },
      onTimeout() { c.timedOut = true; stopGame(); showWait(c.state, null); },
    });
    return;
  }
  stopGame();
  c.pending = null;
  if (s.phase === 'lobby') {
    show('lobby');
    $('#lobby-list').innerHTML = s.players.map(p => `<span class="chip ${p.connected ? '' : 'off'} ${p.name === c.name ? 'me' : ''}">${esc(p.name)}</span>`).join('');
    $('#lobby-next').textContent = 'Gleich geht es los mit Spiel 1: Verkabeln';
  } else {
    const final = s.phase === 'final';
    const mine = s.standings.find(x => x.id === c.id);
    const myGame = s.last.find(r => r.id === c.id);
    show('results');
    const shown = document.body.dataset.shownResults;
    const sig = s.phase + s.played;
    if (final && shown !== sig) { confetti(); sound('done'); }
    document.body.dataset.shownResults = sig;
    $('#r-title').textContent = final ? 'Siegerehrung' : `Ergebnis: ${GAMES[s.played - 1]}`;
    $('#r-big').innerHTML = final
      ? (mine ? `Du bist auf <b>Platz ${mine.rank}</b> mit <b>${mine.total} Punkten</b>!` : '')
      : (myGame ? (myGame.done ? `Platz <b>${myGame.place}</b> in ${fmt(myGame.time)} → <b>+${myGame.points} Punkte</b>` : 'Diesmal nicht fertig geworden – beim nächsten Spiel klappt\'s!') : '');
    $('#r-body').innerHTML = (final ? podium(s.standings) : '') +
      `<h3>Gesamtwertung</h3>${totalTable(s.standings, s.played, c.id)}` +
      (final ? '' : `<p class="muted center">Gleich kommt Spiel ${s.played + 1}: ${GAMES[s.played]}</p>`);
  }
}

function showWait(s, time) {
  show('wait');
  $('#w-big').innerHTML = time != null ? `Geschafft in <b>${fmt(time)}</b>!` : 'Die Zeit ist abgelaufen.';
  const ps = s.players.filter(p => p.connected);
  const done = ps.filter(p => p.done).length;
  $('#w-sub').textContent = `${done} von ${ps.length} fertig – warte auf die anderen …`;
}

/* =========================================================
   Start / join / practice screens
   ========================================================= */
function showStart() {
  show('start');
  const last = store.get('agtd-host');
  const b = $('#btn-resume');
  if (last && Date.now() - last.at < 6 * 3600e3 && last.room?.players?.length) { b.hidden = false; b.textContent = `Runde ${last.code} fortsetzen`; }
  else b.hidden = true;
}
function showJoin(code = '', name = '', err = '') {
  show('join');
  const sess = tabStore.get('agtd-session');
  $('#j-code').value = code || '';
  $('#j-name').value = name || (sess?.name ?? '');
  $('#j-err').textContent = err;
  setTimeout(() => (code ? $('#j-name') : $('#j-code')).focus(), 50);
}
function showPractice() {
  stopGame();
  show('practice');
}

function init() {
  // buttons
  $('#btn-play').onclick = () => { sound('unlock'); showJoin(); };
  $('#btn-host').onclick = () => { sound('unlock'); startHost(null); };
  $('#btn-resume').onclick = () => { sound('unlock'); startHost(store.get('agtd-host')); };
  $('#btn-practice').onclick = () => { sound('unlock'); showPractice(); };
  $('#j-back').onclick = showStart;
  $('#p-back').onclick = showStart;
  $('#con-back').onclick = () => { leaveClient(); tabStore.del('agtd-session'); showStart(); };
  $('#j-code').addEventListener('input', e => {
    e.target.value = e.target.value.toUpperCase().replace(/[^A-Z]/g, '').split('').filter(ch => CODE_CHARS.includes(ch)).join('').slice(0, 4);
  });
  $('#j-form').addEventListener('submit', e => {
    e.preventDefault();
    sound('unlock');
    const code = $('#j-code').value.trim(), name = $('#j-name').value.trim();
    if (code.length !== 4) { $('#j-err').textContent = 'Der Code hat 4 Buchstaben.'; return; }
    if (!name) { $('#j-err').textContent = 'Bitte gib einen Spitznamen ein.'; return; }
    document.activeElement?.blur();
    startClient(code, name.slice(0, 12));
  });
  document.querySelectorAll('[data-practice]').forEach(b => b.onclick = () => {
    const idx = +b.dataset.practice;
    runGame({
      idx, seed: Math.floor(Math.random() * 1e9), startAt: Date.now() + COUNTDOWN_MS, practice: true,
      onFinish(time, errors) {
        setTimeout(() => {
          stopGame(); show('practice');
          toast(`${GAME_INFO[idx].title}: ${fmt(time)} (${errors} Fehler)`, 'ok');
        }, 900);
      },
    });
  });
  $('#g-quit').onclick = () => { if (current && document.body.dataset.mode === 'practice') { stopGame(); showPractice(); } };
  const sb = $('#sound-btn');
  const setIcon = () => sb.textContent = soundOn() ? '🔊' : '🔇';
  sb.onclick = () => { toggleSound(); setIcon(); }; setIcon();

  // stop iOS pinch / double-tap zoom on the game screens
  document.addEventListener('gesturestart', e => e.preventDefault());
  document.addEventListener('dblclick', e => e.preventDefault());

  // route
  const params = new URLSearchParams(location.search);
  const code = (params.get('code') || '').toUpperCase();
  if (params.has('test')) { showPractice(); return; }
  const sess = tabStore.get('agtd-session');
  if (sess && Date.now() - sess.at < 3 * 3600e3 && (!code || code === sess.code)) { startClient(sess.code, sess.name); return; }
  if (code) { showJoin(code); return; }
  showStart();
}

document.addEventListener('DOMContentLoaded', init);
// read-only peek for automated tests
window.__ag = { get current() { return current; }, hmSeed: () => client?.state?.hm?.seed };
