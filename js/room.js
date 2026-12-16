// Host-side room state. No network, no DOM: easy to test.
import { rankGame } from './scoring.js';

export const GAMES = ['Verkabeln', 'Pinnwände', 'Aufräumen', 'Hausmeister'];
const blank = () => GAMES.map(() => 0);
const blankT = () => GAMES.map(() => null);
export const ROUNDS_GAME = 3; // index of the round-based game (ends by its own rounds)
export const COUNTDOWN_MS = 3000;

export function createRoom({ maxPlayers = 30, timeLimit = 180 } = {}) {
  const players = new Map();
  let nextId = 1;
  let phase = 'lobby';
  let game = null;       // { idx, seed, startAt, results: Map }
  let last = [];         // ranking of last game
  let played = 0;        // games finished

  function join(rawName, token) {
    const name = String(rawName || '').replace(/\s+/g, ' ').trim().slice(0, 12).trim();
    if (!name.trim()) return { ok: false, err: 'Bitte einen Spitznamen eingeben.' };
    const key = name.trim().toLowerCase();
    const existing = [...players.values()].find(p => p.name.trim().toLowerCase() === key);
    if (existing) {
      // a disconnected player may be taken over (e.g. tab closed and reopened)
      if (existing.token !== token && existing.connected) return { ok: false, err: 'Der Name ist schon vergeben.' };
      existing.token = token;
      existing.connected = true;
      return { ok: true, player: existing, rejoin: true };
    }
    if (players.size >= maxPlayers) return { ok: false, err: 'Die Runde ist voll.' };
    const p = { id: 'p' + nextId++, name, token, connected: true, points: blank(), times: blankT() };
    players.set(p.id, p);
    return { ok: true, player: p };
  }

  const leave = id => { const p = players.get(id); if (p) p.connected = false; };
  const kick = id => { players.delete(id); game?.results.delete(id); };

  function startGame(idx, seed, now) {
    game = { idx, seed, startAt: now + COUNTDOWN_MS, results: new Map() };
    phase = 'playing';
    return game;
  }

  function submit(id, { time, errors }) {
    if (phase !== 'playing' || !game || !players.has(id) || game.results.has(id)) return false;
    const t = Number(time);
    if (!isFinite(t) || t < 0) return false;
    game.results.set(id, { time: Math.min(t, 9999), errors: errors | 0 });
    return true;
  }

  function isGameOver(now) {
    if (phase !== 'playing') return false;
    if (game.idx === ROUNDS_GAME) return false;
    if (now > game.startAt + timeLimit * 1000 + 2000) return true;
    const active = [...players.values()].filter(p => p.connected);
    return active.every(p => game.results.has(p.id));
  }

  function endGame() {
    if (phase !== 'playing') return last;
    if (game.idx === ROUNDS_GAME) return endGameWith(players.size ? [...players.values()].map(p => ({ id: p.id, done: false, time: null, errors: 0, place: null, points: 0, label: '0 Siege' })) : []);
    const res = [...players.values()].map(p => {
      const r = game.results.get(p.id);
      return r ? { id: p.id, done: true, time: r.time, errors: r.errors } : { id: p.id, done: false };
    });
    return endGameWith(rankGame(res));
  }

  // finish the running game with a ready ranking [{id, done, time, points, ...}]
  function endGameWith(ranking) {
    if (phase !== 'playing') return last;
    last = ranking.filter(r => players.has(r.id));
    for (const r of last) {
      const p = players.get(r.id);
      p.points[game.idx] = r.points;
      p.times[game.idx] = r.done ? r.time : null;
    }
    played = game.idx + 1;
    phase = played >= GAMES.length ? 'final' : 'results';
    return last;
  }

  function standings() {
    const list = [...players.values()].map(p => ({
      id: p.id, name: p.name, connected: p.connected,
      points: p.points.slice(),
      total: p.points.reduce((a, b) => a + b, 0),
      totalTime: p.times.reduce((a, t) => a + (t == null ? timeLimit : t), 0),
    }));
    list.sort((a, b) => b.total - a.total || a.totalTime - b.totalTime);
    list.forEach((s, i) => {
      const prev = list[i - 1];
      s.rank = prev && prev.total === s.total && prev.totalTime === s.totalTime ? prev.rank : i + 1;
    });
    return list;
  }

  function reset() {
    for (const p of players.values()) { p.points = blank(); p.times = blankT(); }
    phase = 'lobby'; game = null; last = []; played = 0;
  }

  function snapshot() {
    return { nextId, played, last, players: [...players.values()].map(p => ({ ...p, connected: false })) };
  }
  function restore(s) {
    players.clear();
    for (const p of s.players || []) players.set(p.id, { ...p, connected: false, points: GAMES.map((_, i) => p.points?.[i] ?? 0), times: GAMES.map((_, i) => p.times?.[i] ?? null) });
    nextId = s.nextId || players.size + 1;
    played = s.played || 0; last = s.last || []; game = null;
    phase = played >= GAMES.length ? 'final' : played > 0 ? 'results' : 'lobby';
  }

  return {
    snapshot, restore, played: () => played,
    join, leave, kick, startGame, submit, isGameOver, endGame, endGameWith, standings, reset,
    players: () => [...players.values()],
    lastResults: () => last,
    phase: () => phase,
    game: () => game,
    timeLimit,
  };
}
