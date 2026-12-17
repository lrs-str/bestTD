(() => {
  var __defProp = Object.defineProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };

  // js/scoring.js
  var POINTS = [10, 8, 6, 5, 4, 3, 2];
  function rankGame(results) {
    const done = results.filter((r) => r.done).sort((a, b) => a.time - b.time);
    const out = done.map((r, i) => ({ id: r.id, time: r.time, errors: r.errors || 0, done: true, place: i + 1, points: POINTS[i] ?? 1 }));
    for (const r of results) if (!r.done) out.push({ id: r.id, time: null, errors: 0, done: false, place: null, points: 0 });
    return out;
  }
  function rankByWins(entries) {
    const label = (w) => w === 1 ? "1 Sieg" : w + " Siege";
    const winners = entries.filter((e) => e.wins > 0).sort((a, b) => b.wins - a.wins || a.winTime - b.winTime);
    const out = winners.map((e, i) => ({ id: e.id, done: true, time: Math.round(e.winTime * 10) / 10, errors: 0, place: i + 1, points: POINTS[i] ?? 1, label: label(e.wins) }));
    for (const e of entries) if (!(e.wins > 0)) out.push({ id: e.id, done: false, time: null, errors: 0, place: null, points: 0, label: "0 Siege" });
    return out;
  }

  // js/room.js
  var GAMES = ["Verkabeln", "Pinnw\xE4nde", "Aufr\xE4umen", "Hausmeister"];
  var blank = () => GAMES.map(() => 0);
  var blankT = () => GAMES.map(() => null);
  var ROUNDS_GAME = 3;
  var COUNTDOWN_MS = 3e3;
  function createRoom({ maxPlayers = 30, timeLimit = 180 } = {}) {
    const players = /* @__PURE__ */ new Map();
    let nextId = 1;
    let phase = "lobby";
    let game = null;
    let last = [];
    let played = 0;
    function join(rawName, token2) {
      const name = String(rawName || "").replace(/\s+/g, " ").trim().slice(0, 12).trim();
      if (!name.trim()) return { ok: false, err: "Bitte einen Spitznamen eingeben." };
      const key = name.trim().toLowerCase();
      const existing = [...players.values()].find((p2) => p2.name.trim().toLowerCase() === key);
      if (existing) {
        if (existing.token !== token2 && existing.connected) return { ok: false, err: "Der Name ist schon vergeben." };
        existing.token = token2;
        existing.connected = true;
        return { ok: true, player: existing, rejoin: true };
      }
      if (players.size >= maxPlayers) return { ok: false, err: "Die Runde ist voll." };
      const p = { id: "p" + nextId++, name, token: token2, connected: true, points: blank(), times: blankT() };
      players.set(p.id, p);
      return { ok: true, player: p };
    }
    const leave = (id) => {
      const p = players.get(id);
      if (p) p.connected = false;
    };
    const kick = (id) => {
      players.delete(id);
      game?.results.delete(id);
    };
    function startGame(idx, seed, now) {
      game = { idx, seed, startAt: now + COUNTDOWN_MS, results: /* @__PURE__ */ new Map() };
      phase = "playing";
      return game;
    }
    function submit(id, { time, errors }) {
      if (phase !== "playing" || !game || !players.has(id) || game.results.has(id)) return false;
      const t = Number(time);
      if (!isFinite(t) || t < 0) return false;
      game.results.set(id, { time: Math.min(t, 9999), errors: errors | 0 });
      return true;
    }
    function isGameOver(now) {
      if (phase !== "playing") return false;
      if (game.idx === ROUNDS_GAME) return false;
      if (now > game.startAt + timeLimit * 1e3 + 2e3) return true;
      const active = [...players.values()].filter((p) => p.connected);
      return active.every((p) => game.results.has(p.id));
    }
    function endGame() {
      if (phase !== "playing") return last;
      if (game.idx === ROUNDS_GAME) return endGameWith(players.size ? [...players.values()].map((p) => ({ id: p.id, done: false, time: null, errors: 0, place: null, points: 0, label: "0 Siege" })) : []);
      const res = [...players.values()].map((p) => {
        const r = game.results.get(p.id);
        return r ? { id: p.id, done: true, time: r.time, errors: r.errors } : { id: p.id, done: false };
      });
      return endGameWith(rankGame(res));
    }
    function endGameWith(ranking) {
      if (phase !== "playing") return last;
      last = ranking.filter((r) => players.has(r.id));
      for (const r of last) {
        const p = players.get(r.id);
        p.points[game.idx] = r.points;
        p.times[game.idx] = r.done ? r.time : null;
      }
      played = game.idx + 1;
      phase = played >= GAMES.length ? "final" : "results";
      return last;
    }
    function standings() {
      const list = [...players.values()].map((p) => ({
        id: p.id,
        name: p.name,
        connected: p.connected,
        points: p.points.slice(),
        total: p.points.reduce((a, b) => a + b, 0),
        totalTime: p.times.reduce((a, t) => a + (t == null ? timeLimit : t), 0)
      }));
      list.sort((a, b) => b.total - a.total || a.totalTime - b.totalTime);
      list.forEach((s, i) => {
        const prev = list[i - 1];
        s.rank = prev && prev.total === s.total && prev.totalTime === s.totalTime ? prev.rank : i + 1;
      });
      return list;
    }
    function reset() {
      for (const p of players.values()) {
        p.points = blank();
        p.times = blankT();
      }
      phase = "lobby";
      game = null;
      last = [];
      played = 0;
    }
    function snapshot() {
      return { nextId, played, last, players: [...players.values()].map((p) => ({ ...p, connected: false })) };
    }
    function restore(s) {
      players.clear();
      for (const p of s.players || []) players.set(p.id, { ...p, connected: false, points: GAMES.map((_, i) => p.points?.[i] ?? 0), times: GAMES.map((_, i) => p.times?.[i] ?? null) });
      nextId = s.nextId || players.size + 1;
      played = s.played || 0;
      last = s.last || [];
      game = null;
      phase = played >= GAMES.length ? "final" : played > 0 ? "results" : "lobby";
    }
    return {
      snapshot,
      restore,
      played: () => played,
      join,
      leave,
      kick,
      startGame,
      submit,
      isGameOver,
      endGame,
      endGameWith,
      standings,
      reset,
      players: () => [...players.values()],
      lastResults: () => last,
      phase: () => phase,
      game: () => game,
      timeLimit
    };
  }

  // js/rng.js
  function rng(seed) {
    let a = seed >>> 0 || 1;
    return function() {
      a = a + 1831565813 >>> 0;
      let t = a;
      t = Math.imul(t ^ t >>> 15, t | 1);
      t ^= t + Math.imul(t ^ t >>> 7, t | 61);
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  var randInt = (r, a, b) => a + Math.floor(r() * (b - a + 1));
  function shuffle(r, arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
  var pick = (r, arr, n) => shuffle(r, arr).slice(0, n);

  // js/puzzles.js
  var KINDS = {
    xlr: { label: "XLR", color: "#2b6de8" },
    klinke: { label: "Klinke", color: "#1aa36b" },
    hdmi: { label: "HDMI", color: "#8a3fd1" },
    strom: { label: "Strom", color: "#e04a2f" }
  };
  var DEVICE_DEFS = {
    mic: { w: 76, h: 150, label: "Mikrofon" },
    mixer: { w: 200, h: 150, label: "Mischpult" },
    speaker: { w: 120, h: 170, label: "Lautsprecher" },
    laptop: { w: 170, h: 130, label: "Laptop" },
    beamer: { w: 160, h: 110, label: "Beamer" },
    strip: { w: 200, h: 90, label: "Steckdosenleiste" }
  };
  var SLOTS = [];
  for (const y of [160, 455]) for (const x of [100, 300, 500, 700, 900]) SLOTS.push({ x, y });
  function genCabling(seed) {
    const r = rng(seed * 7 + 1);
    const mics = randInt(r, 2, 4);
    const speakers = randInt(r, 1, 2);
    const beamer = r() < 0.6;
    const list = [];
    for (let i = 1; i <= mics; i++) list.push({ type: "mic", n: i });
    for (let i = 1; i <= speakers; i++) list.push({ type: "speaker", n: i });
    list.push({ type: "mixer" }, { type: "laptop" }, { type: "strip" });
    if (beamer) list.push({ type: "beamer" });
    const slots = shuffle(r, SLOTS);
    const powerCount = 1 + speakers + 1 + (beamer ? 1 : 0);
    const devices = list.map((d, i) => {
      const def = DEVICE_DEFS[d.type];
      const id = d.type + (d.n || "");
      const label = def.label + (d.n && (d.type === "mic" ? mics : speakers) > 1 ? " " + d.n : "");
      const s = slots[i];
      const dev = { id, type: d.type, label, x: s.x - def.w / 2, y: s.y - def.h / 2, w: def.w, h: def.h, ports: [] };
      const P = (key, kind, role, label2, dx, dy) => dev.ports.push({ id: id + "." + key, dev: id, kind, role, label: label2, x: dev.x + dx, y: dev.y + dy });
      switch (d.type) {
        case "mic":
          P("out", "xlr", "micOut", "XLR", 38, 138);
          break;
        case "speaker":
          P("in", "xlr", "spkIn", "XLR", 40, 150);
          P("pwr", "strom", "power", "Strom", 84, 150);
          break;
        case "mixer":
          for (let k = 1; k <= 4; k++) P("in" + k, "xlr", "micIn", "Mic " + k, 22 + (k - 1) * 38, 28);
          P("line", "klinke", "lineIn", "Line", 176, 28);
          P("outL", "xlr", "mainOut", "Out L", 40, 132);
          P("outR", "xlr", "mainOut", "Out R", 90, 132);
          P("pwr", "strom", "power", "Strom", 166, 132);
          break;
        case "laptop":
          P("hdmi", "hdmi", "laptopHdmi", "HDMI", 30, 118);
          P("phone", "klinke", "laptopOut", "Kopfh.", 85, 118);
          P("pwr", "strom", "power", "Strom", 140, 118);
          break;
        case "beamer":
          P("hdmi", "hdmi", "beamerIn", "HDMI", 45, 98);
          P("pwr", "strom", "power", "Strom", 115, 98);
          break;
        case "strip": {
          const n = powerCount + 1;
          const gap = 180 / n;
          for (let k = 0; k < n; k++) P("s" + k, "strom", "socket", "", 10 + gap / 2 + k * gap, 50);
          break;
        }
      }
      return dev;
    });
    const ports = devices.flatMap((d) => d.ports);
    const byRole = (role) => ports.filter((p) => p.role === role).map((p) => p.id);
    const tasks = [];
    for (const p of byRole("micOut")) tasks.push({ from: [p], to: byRole("micIn") });
    for (const p of byRole("spkIn")) tasks.push({ from: byRole("mainOut"), to: [p] });
    tasks.push({ from: byRole("laptopOut"), to: byRole("lineIn") });
    if (beamer) tasks.push({ from: byRole("laptopHdmi"), to: byRole("beamerIn") });
    for (const p of byRole("power")) tasks.push({ from: [p], to: byRole("socket") });
    const instructions = [
      { kind: "xlr", text: (mics > 1 ? "Mikrofone" : "Mikrofon") + " \u2192 Mischpult (Mic-Eing\xE4nge)" },
      { kind: "xlr", text: "Mischpult (Out) \u2192 " + (speakers > 1 ? "Lautsprecher 1 und 2" : "Lautsprecher") },
      { kind: "klinke", text: "Laptop (Kopfh\xF6rer) \u2192 Mischpult (Line)" }
    ];
    if (beamer) instructions.push({ kind: "hdmi", text: "Laptop \u2192 Beamer" });
    instructions.push({ kind: "strom", text: "Alle Ger\xE4te \u2192 Steckdosenleiste" });
    return { devices, ports, tasks, instructions };
  }
  function canConnect(lvl, used, a, b) {
    if (a === b || used.has(a) || used.has(b)) return false;
    return lvl.tasks.some((t) => t.from.includes(a) && t.to.includes(b) || t.from.includes(b) && t.to.includes(a));
  }
  function genBoards(seed) {
    const r = rng(seed * 13 + 5);
    const walls = randInt(r, 2, 6);
    const legs = randInt(r, walls + 1, 2 * walls);
    return { walls, legs };
  }
  function checkBoards(rows, mat) {
    let walls = 0, legs = 0;
    const badRows = [];
    rows.forEach((row, i) => {
      for (const t of row) t === "W" ? walls++ : legs++;
      if (!row.length) return;
      const ok = row.length >= 3 && row.length % 2 === 1 && row.every((t, k) => t === (k % 2 === 0 ? "B" : "W"));
      if (!ok) badRows.push(i);
    });
    const leftover = walls !== mat.walls || legs !== mat.legs;
    return { ok: !badRows.length && !leftover, badRows, leftover, usedWalls: walls, usedLegs: legs };
  }
  var ROOMS = [
    { id: "musik", name: "Musikraum", color: "#e8a21b" },
    { id: "medien", name: "Medienraum", color: "#2b6de8" },
    { id: "stellwand", name: "Stellwandraum", color: "#1aa36b" }
  ];
  var ITEMS = [
    { name: "Gitarre", room: "musik", icon: "\u{1F3B8}" },
    { name: "Trommel", room: "musik", icon: "\u{1F941}" },
    { name: "Keyboard", room: "musik", icon: "\u{1F3B9}" },
    { name: "Geige", room: "musik", icon: "\u{1F3BB}" },
    { name: "Trompete", room: "musik", icon: "\u{1F3BA}" },
    { name: "Saxophon", room: "musik", icon: "\u{1F3B7}" },
    { name: "Banjo", room: "musik", icon: "\u{1FA95}" },
    { name: "Akkordeon", room: "musik", icon: "\u{1FA97}" },
    { name: "XLR-Kabel", room: "medien", icon: "cable:xlr" },
    { name: "HDMI-Kabel", room: "medien", icon: "cable:hdmi" },
    { name: "Klinkenkabel", room: "medien", icon: "cable:klinke" },
    { name: "Verl\xE4ngerungskabel", room: "medien", icon: "cable:strom" },
    { name: "Kabeltrommel", room: "medien", icon: "reel" },
    { name: "Mehrfachsteckdose", room: "medien", icon: "strip" },
    { name: "Pinnwand", room: "stellwand", icon: "board" },
    { name: "Pinnwandbein", room: "stellwand", icon: "leg" },
    { name: "Stellwandfu\xDF", room: "stellwand", icon: "foot" },
    { name: "Verbindungsklemme", room: "stellwand", icon: "clamp" }
  ];
  function genCleanup(seed) {
    const r = rng(seed * 31 + 9);
    const chosen = [];
    for (const room of ROOMS) chosen.push(...pick(r, ITEMS.filter((i) => i.room === room.id), 3));
    chosen.push(...pick(r, ITEMS.filter((i) => !chosen.includes(i)), 3));
    return shuffle(r, chosen).map((it, i) => ({ id: "i" + i, ...it }));
  }

  // js/net.js
  var PREFIX = "agtd-";
  var CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  var makeCode = () => Array.from({ length: 4 }, () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]).join("");
  function hostNet(code, { onOpen, onMsg, onLeave, onError }) {
    const conns = /* @__PURE__ */ new Map();
    const peer = new Peer(PREFIX + code, { debug: 0 });
    peer.on("open", () => onOpen?.(code));
    peer.on("disconnected", () => {
      if (!peer.destroyed) setTimeout(() => peer.reconnect(), 1e3);
    });
    peer.on("error", (e) => onError?.(e.type || "error", e));
    peer.on("connection", (conn) => {
      conn.on("open", () => conns.set(conn.peer, conn));
      conn.on("data", (d) => onMsg?.(conn.peer, d));
      const gone = () => {
        if (conns.get(conn.peer) === conn) {
          conns.delete(conn.peer);
          onLeave?.(conn.peer);
        }
      };
      conn.on("close", gone);
      conn.on("error", gone);
    });
    return {
      send(peerId, msg) {
        const c = conns.get(peerId);
        if (c?.open) c.send(msg);
      },
      broadcast(fn) {
        for (const [id, c] of conns) if (c.open) c.send(typeof fn === "function" ? fn(id) : fn);
      },
      drop(peerId) {
        const c = conns.get(peerId);
        if (c) {
          conns.delete(peerId);
          setTimeout(() => c.close(), 300);
        }
      },
      destroy() {
        peer.destroy();
      }
    };
  }
  function clientNet(code, { onOpen, onMsg, onClose, onError }) {
    let peer = null, conn = null, dead = false, timer = null, everOpen = false;
    function retry(ms = 2e3) {
      if (!dead && !timer) timer = setTimeout(() => {
        timer = null;
        connect();
      }, ms);
    }
    function connect() {
      if (dead) return;
      if (!peer || peer.destroyed) {
        peer = new Peer({ debug: 0 });
        peer.on("open", () => connect());
        peer.on("disconnected", () => {
          if (!peer.destroyed) peer.reconnect();
        });
        peer.on("error", (e) => {
          if (e.type === "peer-unavailable") onError?.("nohost");
          else if (e.type === "network" || e.type === "server-error" || e.type === "socket-error") onError?.("network");
          retry(3e3);
        });
        return;
      }
      if (!peer.open) return;
      conn = peer.connect(PREFIX + code, { reliable: true });
      conn.on("open", () => {
        everOpen = true;
        onOpen?.();
      });
      conn.on("data", (d) => onMsg?.(d));
      conn.on("close", () => {
        onClose?.();
        retry();
      });
      conn.on("error", () => {
        onClose?.();
        retry();
      });
    }
    connect();
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible" && !dead && !(conn && conn.open)) {
        clearTimeout(timer);
        timer = null;
        if (peer && !peer.open && !peer.destroyed) peer.reconnect();
        else connect();
      }
    });
    return {
      send(msg) {
        if (conn?.open) conn.send(msg);
        return !!conn?.open;
      },
      isOpen: () => !!conn?.open,
      everOpen: () => everOpen,
      destroy() {
        dead = true;
        clearTimeout(timer);
        peer?.destroy();
      }
    };
  }

  // js/games/cabling.js
  var cabling_exports = {};
  __export(cabling_exports, {
    mount: () => mount
  });

  // js/icons.js
  var svg = (vb, body) => `<svg viewBox="${vb}" xmlns="http://www.w3.org/2000/svg">${body}</svg>`;
  function itemIcon(icon) {
    if (!icon.includes(":") && !/^[a-z]+$/.test(icon)) return `<span class="emoji">${icon}</span>`;
    const [type, kind] = icon.split(":");
    const c = kind ? KINDS[kind].color : "#555";
    switch (type) {
      case "cable":
        return svg("0 0 100 100", `
      <circle cx="44" cy="50" r="26" fill="none" stroke="#2a2a2a" stroke-width="7"/>
      <circle cx="44" cy="50" r="16" fill="none" stroke="#2a2a2a" stroke-width="7"/>
      <path d="M70 50 Q80 50 80 30" fill="none" stroke="#2a2a2a" stroke-width="7"/>
      <rect x="71" y="8" width="18" height="24" rx="4" fill="${c}"/>
      <text x="44" y="96" font-size="15" text-anchor="middle" font-weight="700" fill="${c}">${KINDS[kind].label}</text>`);
      case "reel":
        return svg("0 0 100 100", `
      <circle cx="50" cy="50" r="40" fill="#e04a2f"/><circle cx="50" cy="50" r="30" fill="#2a2a2a"/>
      <circle cx="50" cy="50" r="14" fill="#e04a2f"/><rect x="44" y="4" width="12" height="20" rx="3" fill="#ffd23f"/>`);
      case "strip":
        return svg("0 0 100 100", `
      <rect x="6" y="36" width="88" height="30" rx="8" fill="#f4f4f4" stroke="#2a2a2a" stroke-width="4"/>
      ${[24, 50, 76].map((x) => `<circle cx="${x}" cy="51" r="9" fill="#ddd" stroke="#2a2a2a" stroke-width="3"/>`).join("")}
      <path d="M6 51 Q-2 80 20 88" fill="none" stroke="#2a2a2a" stroke-width="5"/>`);
      case "board":
        return svg("0 0 100 100", `
      <rect x="8" y="14" width="84" height="64" rx="4" fill="#c9965b" stroke="#7a5532" stroke-width="5"/>
      <rect x="22" y="24" width="20" height="16" fill="#fff8a8"/><rect x="54" y="32" width="22" height="18" fill="#a8e1ff"/>
      <circle cx="32" cy="26" r="3" fill="#e04a2f"/><circle cx="65" cy="34" r="3" fill="#2b6de8"/>`);
      case "leg":
        return svg("0 0 100 100", `
      <rect x="44" y="6" width="12" height="82" rx="3" fill="#9aa3ad" stroke="#4b525a" stroke-width="3"/>
      <rect x="26" y="86" width="48" height="8" rx="3" fill="#4b525a"/>`);
      case "foot":
        return svg("0 0 100 100", `
      <path d="M14 78 L50 58 L86 78" fill="none" stroke="#4b525a" stroke-width="10" stroke-linecap="round"/>
      <rect x="42" y="28" width="16" height="34" rx="3" fill="#9aa3ad" stroke="#4b525a" stroke-width="3"/>`);
      case "clamp":
        return svg("0 0 100 100", `
      <path d="M30 20 L30 80 L70 80 L70 20" fill="none" stroke="#4b525a" stroke-width="12" stroke-linejoin="round"/>
      <circle cx="50" cy="50" r="10" fill="#ffd23f" stroke="#4b525a" stroke-width="4"/>`);
    }
    return "";
  }
  function deviceArt(d) {
    const { w, h } = d;
    switch (d.type) {
      case "mic":
        return `
      <rect x="28" y="54" width="20" height="74" rx="8" fill="#3a3f47"/>
      <circle cx="38" cy="36" r="24" fill="#9aa3ad" stroke="#3a3f47" stroke-width="4"/>
      <path d="M22 30 H54 M20 40 H56 M26 22 H50 M26 50 H50" stroke="#3a3f47" stroke-width="2"/>`;
      case "mixer":
        return `
      <rect x="0" y="0" width="${w}" height="${h}" rx="12" fill="#2b2f36"/>
      ${[0, 1, 2, 3].map((k) => `<rect x="${17 + k * 38}" y="64" width="10" height="44" rx="3" fill="#555c66"/><rect x="${12 + k * 38}" y="${72 + k * 7 % 22}" width="20" height="10" rx="3" fill="#ffd23f"/>`).join("")}
      <rect x="166" y="64" width="20" height="44" rx="3" fill="#555c66"/><circle cx="176" cy="80" r="7" fill="#e04a2f"/>`;
      case "speaker":
        return `
      <rect x="0" y="0" width="${w}" height="${h - 24}" rx="12" fill="#2b2f36"/>
      <circle cx="${w / 2}" cy="38" r="20" fill="#555c66" stroke="#9aa3ad" stroke-width="3"/>
      <circle cx="${w / 2}" cy="96" r="30" fill="#555c66" stroke="#9aa3ad" stroke-width="3"/>
      <circle cx="${w / 2}" cy="96" r="10" fill="#2b2f36"/>`;
      case "laptop":
        return `
      <rect x="20" y="0" width="${w - 40}" height="80" rx="8" fill="#3a3f47"/>
      <rect x="28" y="8" width="${w - 56}" height="64" rx="3" fill="#8fd3ff"/>
      <rect x="0" y="80" width="${w}" height="24" rx="6" fill="#9aa3ad"/>`;
      case "beamer":
        return `
      <rect x="0" y="10" width="${w}" height="62" rx="12" fill="#e9ecef" stroke="#3a3f47" stroke-width="4"/>
      <circle cx="40" cy="41" r="20" fill="#3a3f47"/><circle cx="40" cy="41" r="11" fill="#8fd3ff"/>
      <rect x="84" y="28" width="56" height="6" rx="3" fill="#9aa3ad"/><rect x="84" y="44" width="56" height="6" rx="3" fill="#9aa3ad"/>`;
      case "strip":
        return `
      <rect x="0" y="22" width="${w}" height="56" rx="12" fill="#f4f4f4" stroke="#3a3f47" stroke-width="4"/>
      <rect x="${w - 34}" y="4" width="22" height="14" rx="3" fill="#e04a2f"/>`;
    }
    return "";
  }
  var doorArt = (color) => svg("0 0 100 120", `
  <rect x="14" y="6" width="72" height="110" rx="4" fill="${color}" stroke="#2a2a2a" stroke-width="4"/>
  <rect x="24" y="16" width="52" height="40" rx="3" fill="#ffffff55"/>
  <circle cx="72" cy="66" r="5" fill="#2a2a2a"/>`);

  // js/games/cabling.js
  var NS = "http://www.w3.org/2000/svg";
  var el = (tag, attrs = {}, parent) => {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    parent?.appendChild(e);
    return e;
  };
  var curve = (a, b) => {
    const sag = Math.min(160, 50 + Math.abs(a.x - b.x) * 0.25);
    return `M${a.x} ${a.y} C${a.x} ${a.y + sag} ${b.x} ${b.y + sag} ${b.x} ${b.y}`;
  };
  function mount(root, lvl, { onPenalty, onDone, onProgress }) {
    root.innerHTML = `
    <div class="rotate-hint">Tipp: iPad quer halten \u2013 dann sind die Ger\xE4te gr\xF6\xDFer.</div>
    <div class="cab-tasks">${lvl.instructions.map((i) => `<div class="cab-task"><span class="kind-dot" style="background:${KINDS[i.kind].color}"></span><b>${KINDS[i.kind].label}</b> ${i.text}</div>`).join("")}
    </div>
    <div class="cab-legend">Ziehe mit dem Finger von Buchse zu Buchse. Tippe auf ein Kabel, um es abzuziehen.</div>`;
    const svg2 = el("svg", { viewBox: "0 0 1000 620", class: "cab-field", preserveAspectRatio: "xMidYMid meet" });
    root.appendChild(svg2);
    const gDev = el("g", {}, svg2), gCab = el("g", {}, svg2), gPort = el("g", {}, svg2), gDrag = el("g", {}, svg2);
    const portById = Object.fromEntries(lvl.ports.map((p) => [p.id, p]));
    const used = /* @__PURE__ */ new Set();
    const cables = [];
    const portEls = {};
    for (const d of lvl.devices) {
      const g = el("g", { transform: `translate(${d.x} ${d.y})`, class: "dev", id: "dev-" + d.id }, gDev);
      g.innerHTML = deviceArt(d);
      const t = el("text", { x: d.w / 2, y: -10, "text-anchor": "middle", class: "dev-label" }, g);
      t.textContent = d.label;
    }
    for (const p of lvl.ports) {
      const g = el("g", { class: "port", transform: `translate(${p.x} ${p.y})` }, gPort);
      el("circle", { r: 19, class: "ring" }, g);
      el("circle", { r: 15, fill: "#fff", stroke: KINDS[p.kind].color, "stroke-width": 6 }, g);
      el("circle", { r: 5, fill: KINDS[p.kind].color }, g);
      if (p.label) {
        const t = el("text", { y: 30, "text-anchor": "middle", class: "port-label" + (p.role === "micIn" || p.role === "lineIn" ? " on-dark" : "") }, g);
        t.textContent = p.label;
      }
      portEls[p.id] = g;
    }
    const toSvg = (ev) => {
      const pt = svg2.createSVGPoint();
      pt.x = ev.clientX;
      pt.y = ev.clientY;
      return pt.matrixTransform(svg2.getScreenCTM().inverse());
    };
    const nearest = (pt, max = 42) => {
      let best = null, bd = max;
      for (const p of lvl.ports) {
        const d = Math.hypot(p.x - pt.x, p.y - pt.y);
        if (d < bd) {
          bd = d;
          best = p;
        }
      }
      return best;
    };
    const flash = (ids, cls) => ids.forEach((id) => {
      const g = portEls[id];
      if (!g) return;
      g.classList.remove(cls);
      void g.getBBox();
      g.classList.add(cls);
      setTimeout(() => g.classList.remove(cls), 700);
    });
    function removeCable(c) {
      cables.splice(cables.indexOf(c), 1);
      c.path.remove();
      c.hit.remove();
      c.outline.remove();
      used.delete(c.a);
      used.delete(c.b);
      portEls[c.a].classList.remove("used");
      portEls[c.b].classList.remove("used");
      onProgress?.(cables.length, lvl.tasks.length);
    }
    function addCable(a, b) {
      const pa = portById[a], pb = portById[b];
      const d = curve(pa, pb);
      const outline = el("path", { d, class: "cable-outline" }, gCab);
      const path = el("path", { d, class: "cable", stroke: KINDS[pa.kind].color }, gCab);
      const hit = el("path", { d, class: "cable-hit" }, gCab);
      const c = { a, b, path, hit, outline };
      hit.addEventListener("pointerdown", (e) => {
        if (drag || finished || nearest(toSvg(e), 34)) return;
        e.stopPropagation();
        removeCable(c);
      });
      cables.push(c);
      used.add(a);
      used.add(b);
      portEls[a].classList.add("used");
      portEls[b].classList.add("used");
      onProgress?.(cables.length, lvl.tasks.length);
      if (cables.length === lvl.tasks.length) {
        finished = true;
        setTimeout(onDone, 250);
      }
    }
    let drag = null, finished = false;
    svg2.addEventListener("pointerdown", (e) => {
      if (finished || drag) return;
      const pt = toSvg(e);
      const p = nearest(pt, 34);
      if (!p) return;
      if (used.has(p.id)) {
        const c = cables.find((c2) => c2.a === p.id || c2.b === p.id);
        if (c) removeCable(c);
        return;
      }
      e.preventDefault();
      svg2.setPointerCapture(e.pointerId);
      drag = { from: p, id: e.pointerId, path: el("path", { class: "cable dragging", stroke: KINDS[p.kind].color, d: curve(p, pt) }, gDrag) };
      portEls[p.id].classList.add("active");
    });
    svg2.addEventListener("pointermove", (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const pt = toSvg(e);
      const target = nearest(pt);
      drag.path.setAttribute("d", curve(drag.from, target && target !== drag.from ? target : pt));
    });
    const end = (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const from = drag.from;
      drag.path.remove();
      portEls[from.id].classList.remove("active");
      drag = null;
      if (e.type === "pointercancel") return;
      const to = nearest(toSvg(e));
      if (!to || to === from) return;
      if (canConnect(lvl, used, from.id, to.id)) {
        addCable(from.id, to.id);
        return;
      }
      flash([from.id, to.id], "wrong");
      onPenalty(5, used.has(to.id) ? "Buchse schon belegt" : "Passt nicht zusammen");
    };
    svg2.addEventListener("pointerup", end);
    svg2.addEventListener("pointercancel", end);
    onProgress?.(0, lvl.tasks.length);
    return { destroy() {
      root.innerHTML = "";
    } };
  }

  // js/games/boards.js
  var boards_exports = {};
  __export(boards_exports, {
    mount: () => mount2
  });
  var ROWS = 6;
  function mount2(root, mat, { onPenalty, onDone }) {
    const rows = Array.from({ length: ROWS }, () => []);
    let finished = false;
    root.innerHTML = `
    <div class="bd-top">
      <div class="bd-rule"><b>Regel:</b> Eine Pinnwand h\xE4ngt zwischen zwei Beinen. Nebeneinander teilen sich W\xE4nde ein Bein. <b>Alles muss verbaut werden!</b></div>
    </div>
    <div class="bd-rows"></div>
    <div class="bd-bottom">
      <div class="bd-stock" data-t="B">${itemIcon("leg")}<div><span class="bd-name">Bein</span><span class="bd-count"></span></div></div>
      <div class="bd-stock" data-t="W">${itemIcon("board")}<div><span class="bd-name">Pinnwand</span><span class="bd-count"></span></div></div>
      <button class="btn big bd-check">Fertig!</button>
    </div>
    <div class="bd-msg"></div>`;
    const rowsEl = root.querySelector(".bd-rows");
    const msg = root.querySelector(".bd-msg");
    const left = () => {
      const c = checkBoards(rows, mat);
      return { B: mat.legs - c.usedLegs, W: mat.walls - c.usedWalls };
    };
    function render() {
      const l = left();
      root.querySelectorAll(".bd-stock").forEach((s) => {
        s.querySelector(".bd-count").textContent = "\xD7 " + l[s.dataset.t];
        s.classList.toggle("empty", l[s.dataset.t] === 0);
      });
      rowsEl.innerHTML = rows.map((r, i) => `
      <div class="bd-row" data-row="${i}"><span class="bd-rownum">${i + 1}</span>
        ${r.map((t, k) => `<div class="piece ${t === "B" ? "leg" : "wall"}" data-k="${k}"></div>`).join("")}
        ${r.length ? "" : '<span class="bd-hint">hierher ziehen</span>'}
      </div>`).join("");
    }
    rowsEl.addEventListener("click", (e) => {
      if (finished) return;
      const p = e.target.closest(".piece");
      if (!p) return;
      const r = +p.closest(".bd-row").dataset.row;
      rows[r].splice(+p.dataset.k, 1);
      msg.textContent = "";
      render();
    });
    let ghost = null;
    root.querySelectorAll(".bd-stock").forEach((s) => s.addEventListener("pointerdown", (e) => {
      if (finished || ghost) return;
      const t = s.dataset.t;
      if (left()[t] <= 0) return;
      e.preventDefault();
      ghost = document.createElement("div");
      ghost.className = "piece ghost " + (t === "B" ? "leg" : "wall");
      ghost.dataset.t = t;
      ghost.dataset.pid = e.pointerId;
      document.body.appendChild(ghost);
      moveGhost(e);
    }));
    const moveGhost = (e) => {
      ghost.style.left = e.clientX + "px";
      ghost.style.top = e.clientY + "px";
      rowsEl.querySelectorAll(".bd-row").forEach((r) => r.classList.remove("hover"));
      rowAt(e)?.classList.add("hover");
    };
    const rowAt = (e) => {
      for (const r of rowsEl.querySelectorAll(".bd-row")) {
        const b = r.getBoundingClientRect();
        if (e.clientY >= b.top - 6 && e.clientY <= b.bottom + 6 && e.clientX >= b.left - 30 && e.clientX <= b.right + 30) return r;
      }
      return null;
    };
    const onMove = (e) => {
      if (ghost && String(e.pointerId) === ghost.dataset.pid) moveGhost(e);
    };
    const onUp = (e) => {
      if (!ghost || String(e.pointerId) !== ghost.dataset.pid) return;
      const r = e.type === "pointerup" ? rowAt(e) : null;
      if (r) {
        rows[+r.dataset.row].push(ghost.dataset.t);
        msg.textContent = "";
      }
      ghost.remove();
      ghost = null;
      render();
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    root.querySelector(".bd-check").addEventListener("click", () => {
      if (finished) return;
      const c = checkBoards(rows, mat);
      if (c.ok) {
        finished = true;
        msg.textContent = "Super, alles richtig aufgebaut!";
        msg.className = "bd-msg ok";
        setTimeout(onDone, 300);
        return;
      }
      render();
      c.badRows.forEach((i) => rowsEl.querySelector(`[data-row="${i}"]`).classList.add("bad"));
      const l = left();
      const parts = [];
      if (c.badRows.length) parts.push(c.badRows.length === 1 ? `Reihe ${c.badRows[0] + 1} h\xE4lt so nicht.` : `Reihen ${c.badRows.map((i) => i + 1).join(", ")} halten so nicht.`);
      if (l.B || l.W) parts.push(`Noch nicht verbaut: ${l.B} Bein${l.B === 1 ? "" : "e"}, ${l.W} Pinnw${l.W === 1 ? "and" : "\xE4nde"}.`);
      msg.textContent = parts.join(" ");
      msg.className = "bd-msg bad";
      onPenalty(5, "Noch nicht richtig");
    });
    render();
    return { destroy() {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      ghost?.remove();
      root.innerHTML = "";
    } };
  }

  // js/games/cleanup.js
  var cleanup_exports = {};
  __export(cleanup_exports, {
    mount: () => mount3
  });
  function mount3(root, { items, seed }, { onPenalty, onDone, onProgress }) {
    let left = items.length, finished = false;
    root.innerHTML = `
    <div class="cl-doors">${ROOMS.map((r2) => `
      <div class="cl-door" data-room="${r2.id}" style="--c:${r2.color}">${doorArt(r2.color)}<span class="cl-doorname">${r2.name}</span><span class="cl-count">0</span></div>`).join("")}
    </div>
    <div class="cl-pile"></div>`;
    const pile = root.querySelector(".cl-pile");
    const r = rng(seed * 3 + 2);
    items.forEach((it, i) => {
      const col = i % 6, row = Math.floor(i / 6);
      const card = document.createElement("div");
      card.className = "cl-item";
      card.dataset.room = it.room;
      card.style.left = 1.5 + col * 16.4 + r() * 2 + "%";
      card.style.top = 4 + row * 50 + r() * 8 + "%";
      card.style.setProperty("--rot", (r() * 16 - 8).toFixed(1) + "deg");
      card.innerHTML = `<div class="cl-icon">${itemIcon(it.icon)}</div><div class="cl-name">${it.name}</div>`;
      pile.appendChild(card);
    });
    const counts = Object.fromEntries(ROOMS.map((r2) => [r2.id, 0]));
    let drag = null;
    pile.addEventListener("pointerdown", (e) => {
      const card = e.target.closest(".cl-item");
      if (!card || drag || finished || card.classList.contains("gone")) return;
      e.preventDefault();
      card.setPointerCapture(e.pointerId);
      const b = card.getBoundingClientRect();
      drag = { card, id: e.pointerId, dx: e.clientX - b.left, dy: e.clientY - b.top, sx: e.clientX, sy: e.clientY };
      card.classList.add("dragging");
    });
    const doorAt = (e) => [...root.querySelectorAll(".cl-door")].find((d) => {
      const b = d.getBoundingClientRect();
      return e.clientX >= b.left && e.clientX <= b.right && e.clientY >= b.top && e.clientY <= b.bottom + 20;
    });
    pile.addEventListener("pointermove", (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      drag.card.style.transform = `translate(${e.clientX - drag.sx}px, ${e.clientY - drag.sy}px) scale(1.1)`;
      root.querySelectorAll(".cl-door").forEach((d) => d.classList.remove("hover"));
      doorAt(e)?.classList.add("hover");
    });
    const end = (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const { card } = drag;
      drag = null;
      card.classList.remove("dragging");
      root.querySelectorAll(".cl-door").forEach((d) => d.classList.remove("hover"));
      const door = e.type === "pointerup" ? doorAt(e) : null;
      if (!door) {
        card.style.transform = "";
        return;
      }
      if (door.dataset.room === card.dataset.room) {
        card.classList.add("gone");
        counts[door.dataset.room]++;
        door.querySelector(".cl-count").textContent = counts[door.dataset.room];
        door.classList.add("ok");
        setTimeout(() => door.classList.remove("ok"), 500);
        left--;
        onProgress?.(items.length - left, items.length);
        if (!left) {
          finished = true;
          setTimeout(onDone, 300);
        }
      } else {
        card.classList.add("back");
        card.style.transform = "";
        setTimeout(() => card.classList.remove("back"), 400);
        door.classList.add("wrong");
        setTimeout(() => door.classList.remove("wrong"), 600);
        onPenalty(3, "Falscher Raum");
      }
    };
    pile.addEventListener("pointerup", end);
    pile.addEventListener("pointercancel", end);
    onProgress?.(0, items.length);
    return { destroy() {
      root.innerHTML = "";
    } };
  }

  // js/schoolmap.js
  var R = 22;
  var WALL = 8;
  var CORR = { y0: 420, y1: 580 };
  var COLS = [0, 533, 1067, 1600];
  var ROOM_DEFS = [
    { id: "klasse", name: "Klassenraum", color: "#9fd3ff" },
    { id: "musik", name: "Musikraum", color: "#ffd07a" },
    { id: "medien", name: "Medienraum", color: "#b9b4ff" },
    { id: "stellwand", name: "Stellwandraum", color: "#a8ecc0" },
    { id: "lehrer", name: "Lehrerzimmer", color: "#ffb3c9" },
    { id: "sekretariat", name: "Sekretariat", color: "#c9f1f5" }
  ];
  var rooms = ROOM_DEFS.map((d, i) => {
    const top = i < 3, c = i % 3;
    const x0 = COLS[c], x1 = COLS[c + 1];
    const y0 = top ? 0 : CORR.y1, y1 = top ? CORR.y0 : 1e3;
    const doorX = Math.round((x0 + x1) / 2 + (c === 1 ? 0 : c === 0 ? 60 : -60));
    return {
      ...d,
      top,
      x0,
      x1,
      y0,
      y1,
      doorX,
      walk: { x0: x0 + WALL + R, x1: x1 - WALL - R, y0: y0 + WALL + R, y1: y1 - WALL - R },
      door: { x0: doorX - 60 + R, x1: doorX + 60 - R, y0: top ? y1 - 40 : y0 - 40, y1: top ? y1 + 40 : y0 + 40 },
      doorIn: { x: doorX, y: top ? y1 - WALL - R - 20 : y0 + WALL + R + 20 },
      doorOut: { x: doorX, y: top ? CORR.y0 + WALL + R + 20 : CORR.y1 - WALL - R - 20 }
    };
  });
  var MAP = {
    w: 1600,
    h: 1e3,
    wall: WALL * 2,
    corridor: { x0: 0, x1: 1600, ...CORR },
    corridorWalk: { x0: WALL + R, x1: 1600 - WALL - R, y0: CORR.y0 + WALL + R, y1: CORR.y1 - WALL - R },
    rooms
  };
  var inside = (p, r) => p.x >= r.x0 - 0.01 && p.x <= r.x1 + 0.01 && p.y >= r.y0 - 0.01 && p.y <= r.y1 + 0.01;
  function regionOf(p) {
    if (inside(p, MAP.corridorWalk)) return "flur";
    for (const r of rooms) if (inside(p, r.walk) || inside(p, r.door)) return r.id;
    return null;
  }
  var roomById = (id) => rooms.find((r) => r.id === id);
  function route(a, b) {
    const ra = regionOf(a), rb = regionOf(b);
    if (!ra || !rb || ra === rb) return [b];
    const pts = [];
    if (ra !== "flur") {
      const r = roomById(ra);
      pts.push(r.doorIn, r.doorOut);
    }
    if (rb !== "flur") {
      const r = roomById(rb);
      pts.push(r.doorOut, r.doorIn);
    }
    pts.push(b);
    return pts.map((p) => ({ x: p.x, y: p.y }));
  }
  var clampRect = (p, r) => ({ x: Math.min(r.x1, Math.max(r.x0, p.x)), y: Math.min(r.y1, Math.max(r.y0, p.y)) });
  function clampToWalkable(p) {
    let best = null, bd = Infinity;
    for (const r of [MAP.corridorWalk, ...rooms.map((r2) => r2.walk)]) {
      const q = clampRect(p, r), d = Math.hypot(q.x - p.x, q.y - p.y);
      if (d < bd) {
        bd = d;
        best = q;
      }
    }
    return best;
  }
  function hausmeisterSpot(seed, round) {
    const r = rng(seed * 101 + round * 7919 + 3);
    const room = rooms[randInt(r, 0, rooms.length - 1)];
    for (let i = 0; i < 50; i++) {
      const w = room.walk;
      const p = { x: Math.round(w.x0 + 30 + r() * (w.x1 - w.x0 - 60)), y: Math.round(w.y0 + 30 + r() * (w.y1 - w.y0 - 60)) };
      if (Math.hypot(p.x - room.doorIn.x, p.y - room.doorIn.y) > 150) return p;
    }
    return { x: Math.round((room.walk.x0 + room.walk.x1) / 2), y: Math.round(room.top ? room.walk.y0 + 40 : room.walk.y1 - 40) };
  }
  var spawnPoint = (i) => ({ x: 60 + Math.floor(i / 5) * 44, y: 456 + i % 5 * 22 });
  var TOUCH_DIST = 2 * R + 6;
  var SPEED = 420;

  // js/games/hausmeister.js
  var NS2 = "http://www.w3.org/2000/svg";
  var el2 = (tag, attrs = {}, parent) => {
    const e = document.createElementNS(NS2, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    parent?.appendChild(e);
    return e;
  };
  var PLAYER_COLORS = ["#ef3b2c", "#1f6ff0", "#12a65a", "#ff8a00", "#a14bd8", "#ff5fa2", "#00b3b3", "#8b5a2b", "#ffd31a", "#7a8b99", "#2c2c9e", "#6fd13a"];
  function furniture(g, r) {
    const w = r.walk, cx = (w.x0 + w.x1) / 2, cy = (w.y0 + w.y1) / 2;
    const box = (x, y, wd, ht, fill, rx = 6) => el2("rect", { x: x - wd / 2, y: y - ht / 2, width: wd, height: ht, rx, fill, class: "hm-furn" }, g);
    const dot = (x, y, rr, fill) => el2("circle", { cx: x, cy: y, r: rr, fill, class: "hm-furn" }, g);
    switch (r.id) {
      case "klasse":
        box(cx, r.top ? w.y0 + 8 : w.y1 - 8, 260, 14, "#2f5d3a", 3);
        for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) box(cx - 140 + i * 140, cy - 40 + j * 110, 90, 44, "#d9a05b");
        break;
      case "musik":
        box(w.x0 + 90, w.y0 + 50, 150, 60, "#333");
        for (let i = 0; i < 7; i++) el2("rect", { x: w.x0 + 22 + i * 19, y: w.y0 + 58, width: 14, height: 26, fill: "#fff", class: "hm-furn" }, g);
        dot(w.x1 - 90, cy, 34, "#ef3b2c");
        dot(w.x1 - 150, cy + 50, 24, "#ffd31a");
        dot(w.x1 - 40, cy + 70, 22, "#ffd31a");
        break;
      case "medien":
        for (let i = 0; i < 3; i++) {
          box(cx - 150 + i * 150, cy, 110, 60, "#d9a05b");
          box(cx - 150 + i * 150, cy - 14, 60, 18, "#333", 3);
        }
        dot(w.x0 + 40, w.y1 - 40, 28, "#ef3b2c");
        break;
      case "stellwand":
        for (let i = 0; i < 4; i++) box(w.x0 + 70 + i * 110, cy, 16, 150, "#c98a4b", 2);
        box(w.x1 - 60, w.y1 - 60, 70, 70, "#9aa3ad");
        break;
      case "lehrer":
        box(cx, cy, 300, 110, "#d9a05b", 14);
        for (let i = 0; i < 4; i++) {
          dot(cx - 110 + i * 73, cy - 80, 16, "#1f6ff0");
          dot(cx - 110 + i * 73, cy + 80, 16, "#1f6ff0");
        }
        box(w.x1 - 40, w.y0 + 60, 40, 90, "#7a8b99");
        break;
      case "sekretariat": {
        const ty = r.top ? w.y1 - 70 : w.y0 + 70;
        box(r.doorX + 150, ty, 180, 34, "#d9a05b", 6);
        for (let i = 0; i < 2; i++) {
          const dx = cx - 120 + i * 200, dy = r.top ? w.y0 + 90 : w.y1 - 90;
          box(dx, dy, 130, 64, "#d9a05b");
          box(dx, dy - 14, 54, 16, "#333", 3);
          dot(dx, dy + (r.top ? 52 : -52), 16, "#1f6ff0");
        }
        for (let i = 0; i < 3; i++) box(w.x1 - 30, w.y0 + 70 + i * 66, 44, 58, "#7a8b99", 3);
        box(w.x0 + 50, r.top ? w.y1 - 50 : w.y0 + 50, 60, 50, "#e9ecef", 6);
        dot(w.x0 + 34, r.top ? w.y0 + 34 : w.y1 - 34, 22, "#12a65a");
        break;
      }
    }
  }
  function hausmeisterArt(g) {
    el2("circle", { r: 30, fill: "#3b6fd8", class: "hm-outline" }, g);
    el2("rect", { x: -22, y: -6, width: 44, height: 10, fill: "#ffd31a", class: "hm-outline-thin" }, g);
    el2("circle", { r: 17, fill: "#f2c39b", class: "hm-outline" }, g);
    el2("path", { d: "M-17 -4 A17 17 0 0 1 17 -4 L22 -2 L-17 -2 Z", fill: "#ff8a00", class: "hm-outline-thin" }, g);
    el2("path", { d: "M-9 8 Q0 2 9 8", fill: "none", stroke: "#5a3a1a", "stroke-width": 5, "stroke-linecap": "round" }, g);
    const key = el2("g", { transform: "translate(30 18) rotate(30)" }, g);
    el2("rect", { x: -3, y: -16, width: 6, height: 26, fill: "#9aa3ad", class: "hm-outline-thin" }, key);
    el2("circle", { cy: -18, r: 7, fill: "#9aa3ad", class: "hm-outline-thin" }, key);
  }
  function figure(parent, name, color) {
    const g = el2("g", { class: "hm-fig" }, parent);
    el2("circle", { r: R, fill: color, class: "hm-outline" }, g);
    const eyes = el2("g", {}, g);
    el2("circle", { cx: 7, cy: -7, r: 6, fill: "#fff", class: "hm-outline-thin" }, eyes);
    el2("circle", { cx: 7, cy: 7, r: 6, fill: "#fff", class: "hm-outline-thin" }, eyes);
    el2("circle", { cx: 10, cy: -7, r: 2.5, fill: "#111" }, eyes);
    el2("circle", { cx: 10, cy: 7, r: 2.5, fill: "#111" }, eyes);
    const t = el2("text", { y: -R - 10, "text-anchor": "middle", class: "hm-name" }, g);
    t.textContent = name;
    return { g, eyes, x: 0, y: 0, dir: 0 };
  }
  var place = (f, x, y) => {
    f.x = x;
    f.y = y;
    f.g.setAttribute("transform", `translate(${x.toFixed(1)} ${y.toFixed(1)})`);
  };
  var face = (f, dx, dy) => {
    if (Math.abs(dx) + Math.abs(dy) < 0.5) return;
    f.dir = Math.atan2(dy, dx) * 180 / Math.PI;
    f.eyes.setAttribute("transform", `rotate(${f.dir.toFixed(0)})`);
  };
  function mount4(root, opts, cbs = {}) {
    root.innerHTML = "";
    const wrap = document.createElement("div");
    wrap.className = "hm-wrap";
    root.appendChild(wrap);
    const svg2 = el2("svg", { viewBox: `0 0 ${MAP.w} ${MAP.h}`, class: "hm-field", preserveAspectRatio: "xMidYMid meet" });
    wrap.appendChild(svg2);
    const banner = document.createElement("div");
    banner.className = "hm-banner";
    wrap.appendChild(banner);
    const defs = el2("defs", {}, svg2);
    const pat = el2("pattern", { id: "hm-hatch", width: 18, height: 18, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }, defs);
    el2("rect", { width: 18, height: 18, fill: "#2b2f45" }, pat);
    el2("rect", { width: 7, height: 18, fill: "#363b57" }, pat);
    const gFloor = el2("g", {}, svg2), gFurn = el2("g", {}, svg2), gHm = el2("g", {}, svg2), gOthers = el2("g", {}, svg2);
    const gWalls = el2("g", {}, svg2), gFog = el2("g", {}, svg2), gLabels = el2("g", {}, svg2), gMe = el2("g", {}, svg2), gUi = el2("g", {}, svg2);
    el2("rect", { x: 0, y: MAP.corridor.y0, width: MAP.w, height: MAP.corridor.y1 - MAP.corridor.y0, fill: "#f3e6c8" }, gFloor);
    for (let x = 0; x < MAP.w; x += 80) el2("line", { x1: x, y1: MAP.corridor.y0, x2: x, y2: MAP.corridor.y1, stroke: "#e2d2ac", "stroke-width": 3 }, gFloor);
    for (const r of MAP.rooms) {
      el2("rect", { x: r.x0, y: r.y0, width: r.x1 - r.x0, height: r.y1 - r.y0, fill: r.color }, gFloor);
      furniture(gFurn, r);
    }
    const wall = (x1, y1, x2, y2) => el2("line", { x1, y1, x2, y2, class: "hm-wall" }, gWalls);
    wall(0, 0, MAP.w, 0);
    wall(0, MAP.h, MAP.w, MAP.h);
    wall(0, 0, 0, MAP.h);
    wall(MAP.w, 0, MAP.w, MAP.h);
    for (const r of MAP.rooms) {
      if (r.x0 > 0) wall(r.x0, r.y0, r.x0, r.y1);
      const wy = r.top ? r.y1 : r.y0;
      wall(r.x0, wy, r.doorX - 60, wy);
      wall(r.doorX + 60, wy, r.x1, wy);
    }
    const fog = {};
    for (const r of MAP.rooms) {
      const f = el2("g", { class: "hm-fog" }, gFog);
      el2("rect", { x: r.x0 + 6, y: r.y0 + 6, width: r.x1 - r.x0 - 12, height: r.y1 - r.y0 - 12, fill: "url(#hm-hatch)" }, f);
      const q = el2("text", { x: (r.x0 + r.x1) / 2, y: (r.y0 + r.y1) / 2 + 40, "text-anchor": "middle", class: "hm-q" }, f);
      q.textContent = "?";
      fog[r.id] = f;
      const lx = (r.x0 + r.x1) / 2, ly = r.top ? r.y0 + 52 : r.y1 - 26;
      const t = el2("text", { x: lx, y: ly, "text-anchor": "middle", class: "hm-room" }, gLabels);
      t.textContent = r.name;
    }
    const hmPos = hausmeisterSpot(opts.seed, opts.round);
    const hmRoom = regionOf(hmPos);
    const hmG = el2("g", { transform: `translate(${hmPos.x} ${hmPos.y})`, class: "hm-hausmeister" }, gHm);
    hausmeisterArt(hmG);
    const hmLabel = el2("text", { y: -44, "text-anchor": "middle", class: "hm-name" }, hmG);
    hmLabel.textContent = "Hausmeister";
    if (opts.hideHausmeister) hmG.style.display = "none";
    let me = null, path = [], frozen = false, found = false, target = null;
    const marker = el2("g", { class: "hm-target", style: "display:none" }, gUi);
    el2("path", { d: "M-14 -14 L14 14 M14 -14 L-14 14", stroke: "#111", "stroke-width": 10, "stroke-linecap": "round" }, marker);
    el2("path", { d: "M-14 -14 L14 14 M14 -14 L-14 14", stroke: "#ffd31a", "stroke-width": 5, "stroke-linecap": "round" }, marker);
    if (opts.me) {
      me = figure(gMe, opts.me.name, opts.me.color);
      me.g.classList.add("me");
      const s = spawnPoint(opts.me.index || 0);
      place(me, s.x, s.y);
    }
    const others = /* @__PURE__ */ new Map();
    function setOthers(list) {
      const seen = /* @__PURE__ */ new Set();
      for (const o of list) {
        seen.add(o.id);
        let e = others.get(o.id);
        if (!e) {
          e = { fig: figure(gOthers, o.name, o.color), tx: o.x, ty: o.y };
          place(e.fig, o.x, o.y);
          others.set(o.id, e);
        }
        e.tx = o.x;
        e.ty = o.y;
      }
      for (const [id, e] of others) if (!seen.has(id)) {
        e.fig.g.remove();
        others.delete(id);
      }
    }
    const toSvg = (ev) => {
      const pt = svg2.createSVGPoint();
      pt.x = ev.clientX;
      pt.y = ev.clientY;
      return pt.matrixTransform(svg2.getScreenCTM().inverse());
    };
    let pid = null;
    function aim(ev) {
      if (!me || frozen) return;
      target = clampToWalkable(toSvg(ev));
      path = route({ x: me.x, y: me.y }, target);
      marker.style.display = "";
      marker.setAttribute("transform", `translate(${target.x} ${target.y})`);
    }
    svg2.addEventListener("pointerdown", (e) => {
      if (!me || frozen) return;
      e.preventDefault();
      pid = e.pointerId;
      svg2.setPointerCapture(pid);
      aim(e);
    });
    svg2.addEventListener("pointermove", (e) => {
      if (e.pointerId === pid) aim(e);
    });
    const up = (e) => {
      if (e.pointerId === pid) pid = null;
    };
    svg2.addEventListener("pointerup", up);
    svg2.addEventListener("pointercancel", up);
    let last = performance.now(), lastSend = 0, sentX = null, sentY = null, raf = 0, myRegion = "flur";
    let waiting = !!opts.startAt;
    function frame(now) {
      const dt = Math.min(0.05, (now - last) / 1e3);
      last = now;
      if (waiting) {
        const rest = Math.ceil((opts.startAt - Date.now()) / 1e3);
        if (rest > 0) {
          banner.innerHTML = `${opts.title || ""}<small>Gleich geht's los \u2026 ${rest}</small>`;
          banner.classList.add("show");
        } else {
          waiting = false;
          if (!frozen) banner.classList.remove("show");
          opts.onStart?.();
        }
      }
      const locked = frozen || waiting;
      if (me && !locked && path.length) {
        let step = SPEED * dt;
        while (step > 0 && path.length) {
          const p = path[0], dx = p.x - me.x, dy = p.y - me.y, d = Math.hypot(dx, dy);
          face(me, dx, dy);
          if (d <= step) {
            place(me, p.x, p.y);
            path.shift();
            step -= d;
          } else {
            place(me, me.x + dx / d * step, me.y + dy / d * step);
            step = 0;
          }
        }
        if (!path.length) marker.style.display = "none";
      }
      if (opts.spectator) {
        myRegion = "*";
      } else if (me) myRegion = regionOf(me) || myRegion;
      for (const r of MAP.rooms) fog[r.id].style.display = opts.spectator || myRegion === r.id ? "none" : "";
      const k = 1 - Math.exp(-dt * 12);
      for (const e of others.values()) {
        const dx = e.tx - e.fig.x, dy = e.ty - e.fig.y;
        face(e.fig, dx, dy);
        place(e.fig, e.fig.x + dx * k, e.fig.y + dy * k);
        const reg = regionOf(e.fig) || "flur";
        e.fig.g.style.display = opts.spectator || reg === "flur" || reg === myRegion ? "" : "none";
      }
      if (me && cbs.onMove && now - lastSend > 100 && (me.x !== sentX || me.y !== sentY)) {
        lastSend = now;
        sentX = me.x;
        sentY = me.y;
        cbs.onMove(Math.round(me.x), Math.round(me.y));
      }
      if (me && !locked && !found && myRegion === hmRoom && Math.hypot(me.x - hmPos.x, me.y - hmPos.y) < TOUCH_DIST) {
        found = true;
        frozen = true;
        path = [];
        marker.style.display = "none";
        cbs.onFound?.();
      }
      raf = requestAnimationFrame(frame);
    }
    raf = requestAnimationFrame(frame);
    return {
      setOthers,
      freeze(text, reveal = true) {
        frozen = true;
        path = [];
        marker.style.display = "none";
        if (reveal) {
          opts.spectator = true;
          hmG.style.display = "";
          hmG.classList.add("reveal");
        }
        banner.innerHTML = text;
        banner.classList.toggle("show", !!text);
      },
      hausmeister: () => ({ ...hmPos, room: roomById(hmRoom)?.name }),
      destroy() {
        cancelAnimationFrame(raf);
        root.innerHTML = "";
      }
    };
  }

  // js/sound.js
  var ctx = null;
  var on = (() => {
    try {
      return localStorage.getItem("agtd-sound") !== "off";
    } catch {
      return true;
    }
  })();
  var soundOn = () => on;
  function toggleSound() {
    on = !on;
    try {
      localStorage.setItem("agtd-sound", on ? "on" : "off");
    } catch {
    }
    if (on) sound("ok");
  }
  function tone(freq, start, dur, type = "sine", vol = 0.18) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.value = freq;
    g.gain.setValueAtTime(0, ctx.currentTime + start);
    g.gain.linearRampToValueAtTime(vol, ctx.currentTime + start + 0.01);
    g.gain.exponentialRampToValueAtTime(1e-3, ctx.currentTime + start + dur);
    o.connect(g).connect(ctx.destination);
    o.start(ctx.currentTime + start);
    o.stop(ctx.currentTime + start + dur + 0.02);
  }
  function sound(name) {
    try {
      if (!ctx) {
        const A = window.AudioContext || window.webkitAudioContext;
        if (!A) return;
        ctx = new A();
      }
      if (ctx.state === "suspended") ctx.resume();
      if (!on || name === "unlock") {
        if (name === "unlock") tone(1, 0, 0.01, "sine", 1e-4);
        return;
      }
      switch (name) {
        case "ok":
          tone(660, 0, 0.12);
          tone(990, 0.07, 0.14);
          break;
        case "wrong":
          tone(160, 0, 0.25, "sawtooth", 0.12);
          break;
        case "tick":
          tone(520, 0, 0.1, "triangle");
          break;
        case "go":
          tone(880, 0, 0.25, "triangle", 0.22);
          break;
        case "join":
          tone(740, 0, 0.1);
          tone(1100, 0.08, 0.12);
          break;
        case "done":
          [523, 659, 784, 1046].forEach((f, i) => tone(f, i * 0.1, 0.25, "triangle", 0.2));
          break;
      }
    } catch {
    }
  }

  // js/app.js
  var TIME_LIMIT = 180;
  var $ = (s) => document.querySelector(s);
  var esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  var fmt = (sec) => {
    sec = Math.max(0, Math.round(sec));
    return Math.floor(sec / 60) + ":" + String(sec % 60).padStart(2, "0");
  };
  var tabStore = {
    get(k, d = null) {
      try {
        return JSON.parse(sessionStorage.getItem(k)) ?? d;
      } catch {
        return d;
      }
    },
    set(k, v) {
      try {
        sessionStorage.setItem(k, JSON.stringify(v));
      } catch {
      }
    },
    del(k) {
      try {
        sessionStorage.removeItem(k);
      } catch {
      }
    }
  };
  var store = {
    get(k, d = null) {
      try {
        return JSON.parse(localStorage.getItem(k)) ?? d;
      } catch {
        return d;
      }
    },
    set(k, v) {
      try {
        localStorage.setItem(k, JSON.stringify(v));
      } catch {
      }
    },
    del(k) {
      try {
        localStorage.removeItem(k);
      } catch {
      }
    }
  };
  var GAME_INFO = [
    { title: "Verkabeln", hint: "Verbinde alle Ger\xE4te richtig \u2013 so schnell du kannst!" },
    { title: "Pinnw\xE4nde", hint: "Baue alle Pinnw\xE4nde auf und nutze das ganze Material!" },
    { title: "Aufr\xE4umen", hint: "Bring alles in den richtigen Raum!" },
    { title: "Finde den Hausmeister", hint: "Lauf durch die Schule und ber\xFChre als Erste:r den Hausmeister! 7 Runden." }
  ];
  var hmSolo = { mount: (root, lvl, cbs) => mount4(root, { seed: lvl.seed, round: 0, me: { name: "Du", color: PLAYER_COLORS[0], index: 0 } }, { onFound: () => cbs.onDone() }) };
  var MODULES = [cabling_exports, boards_exports, cleanup_exports, hmSolo];
  var levelFor = (idx, seed) => idx === 0 ? genCabling(seed) : idx === 1 ? genBoards(seed) : idx === 2 ? { items: genCleanup(seed), seed } : { seed };
  function show(id) {
    document.querySelectorAll(".screen").forEach((s) => s.classList.toggle("active", s.id === id));
    document.body.dataset.screen = id;
  }
  function toast(text, cls = "") {
    const t = $("#toast");
    t.textContent = text;
    t.className = "show " + cls;
    clearTimeout(toast.t);
    toast.t = setTimeout(() => t.className = "", 2600);
  }
  var lastPt = null;
  window.addEventListener("pointerup", (e) => {
    lastPt = { x: e.clientX, y: e.clientY };
  }, true);
  var HITS = ["ZACK!", "KLICK!", "PASST!", "B\xC4M!", "TOP!", "WUSCH!", "JA!"];
  function pow(text, { color = "#ffd31a", big = false, center = false } = {}) {
    const p = document.createElement("div");
    p.className = "pow" + (big ? " big" : "");
    p.textContent = text;
    p.style.setProperty("--c", color);
    const pt = !center && lastPt ? lastPt : { x: innerWidth / 2, y: innerHeight / 2 };
    p.style.left = Math.min(innerWidth - 120, Math.max(120, pt.x)) + "px";
    p.style.top = Math.min(innerHeight - 80, Math.max(110, pt.y - 60)) + "px";
    document.body.appendChild(p);
    setTimeout(() => p.remove(), 950);
  }
  var wakeLock = null;
  async function keepAwake() {
    try {
      if ("wakeLock" in navigator && !wakeLock) {
        wakeLock = await navigator.wakeLock.request("screen");
        wakeLock.addEventListener("release", () => wakeLock = null);
      }
    } catch {
    }
  }
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") keepAwake();
  });
  var current = null;
  function runGame({ idx, seed, startAt, onFinish, onTimeout, practice }) {
    stopGame();
    const info = GAME_INFO[idx];
    const g = { idx, seed, startAt, penalty: 0, errors: 0, done: false, inst: null, timer: null };
    current = g;
    document.body.dataset.mode = practice ? "practice" : "match";
    show("game");
    $("#g-title").textContent = (practice ? "\xDCben: " : `Spiel ${idx + 1}: `) + info.title;
    $("#g-progress").textContent = "";
    $("#g-pen").textContent = "";
    const body = $("#g-body");
    body.className = "g-body g" + idx;
    body.innerHTML = "";
    const cd = $("#countdown");
    $("#cd-title").textContent = info.title;
    $("#cd-hint").textContent = info.hint;
    cd.classList.add("show");
    let started = false;
    const elapsed = () => (Date.now() - g.startAt) / 1e3;
    const tick = () => {
      const now = Date.now();
      if (!started) {
        const rest = Math.ceil((g.startAt - now) / 1e3);
        if (rest > 0) {
          if ($("#cd-num").textContent !== String(rest)) {
            $("#cd-num").textContent = rest;
            sound("tick");
          }
          return;
        }
        started = true;
        cd.classList.remove("show");
        sound("go");
        pow("LOS!", { color: "#12a65a", big: true, center: true });
        g.inst = MODULES[idx].mount(body, levelFor(idx, seed), {
          onPenalty(sec, why) {
            if (g.done) return;
            g.penalty += sec;
            g.errors++;
            sound("wrong");
            pow("AUTSCH!", { color: "#ef3b2c" });
            const p = $("#g-pen");
            p.textContent = `+${sec} s \xB7 ${why}`;
            p.classList.remove("flash");
            void p.offsetWidth;
            p.classList.add("flash");
            navigator.vibrate?.(120);
          },
          onDone() {
            if (g.done) return;
            g.done = true;
            sound("done");
            setTimeout(() => pow("GESCHAFFT!", { color: "#ff5fa2", big: true, center: true }), 200);
            const time = Math.round((elapsed() + g.penalty) * 10) / 10;
            clearInterval(g.timer);
            onFinish(time, g.errors);
          },
          onProgress(n, total) {
            $("#g-progress").textContent = `${n} / ${total}`;
            if (n > (g.prog || 0) && n < total) {
              sound("ok");
              pow(HITS[Math.floor(Math.random() * HITS.length)]);
            }
            g.prog = n;
          }
        });
      }
      const e = elapsed();
      $("#g-time").textContent = fmt(e + g.penalty);
      $("#g-time").classList.toggle("late", e > TIME_LIMIT - 30);
      if (!practice && e > TIME_LIMIT && !g.done) {
        g.done = true;
        clearInterval(g.timer);
        onTimeout?.();
      }
    };
    g.timer = setInterval(tick, 100);
    tick();
    return g;
  }
  function stopGame() {
    if (!current) return;
    clearInterval(current.timer);
    current.inst?.destroy();
    $("#countdown").classList.remove("show");
    current = null;
  }
  function gameTable(last, players, youId) {
    if (!last?.length) return '<p class="muted">Noch keine Ergebnisse.</p>';
    return `<table class="tbl"><tr><th>Platz</th><th>Name</th><th>${last[0]?.label ? "Siege" : "Zeit"}</th><th>Punkte</th></tr>${last.map((r) => `
    <tr class="${r.id === youId ? "you" : ""}"><td>${r.place ?? "\u2013"}</td><td>${esc(players[r.id] ?? "?")}</td>
    <td>${r.label ? esc(r.label) : r.done ? fmt(r.time) + (r.errors ? ` <small>(${r.errors} Fehler)</small>` : "") : "nicht fertig"}</td><td><b>${r.points}</b></td></tr>`).join("")}</table>`;
  }
  function totalTable(standings, played, youId) {
    return `<table class="tbl"><tr><th>#</th><th>Name</th>${GAMES.map((g, i) => `<th class="${i < played ? "" : "dim"}">${g}</th>`).join("")}<th>Gesamt</th></tr>${standings.map((s) => `
    <tr class="${s.id === youId ? "you" : ""}"><td>${s.rank}</td><td>${esc(s.name)}</td>${s.points.map((p, i) => `<td class="${i < played ? "" : "dim"}">${i < played ? p : "\u2013"}</td>`).join("")}<td><b>${s.total}</b></td></tr>`).join("")}</table>`;
  }
  function podium(standings) {
    const by = (r) => standings.filter((s) => s.rank === r).map((s) => esc(s.name)).join("<br>");
    const ranks = [...new Set(standings.map((s) => s.rank))].slice(0, 3);
    const [a, b, c] = ranks;
    const step = (r, cls) => r ? `<div class="pod ${cls}"><div class="pod-name">${by(r)}</div><div class="pod-block">${r}</div></div>` : '<div class="pod"></div>';
    return `<div class="podium">${step(b, "p2")}${step(a, "p1")}${step(c, "p3")}</div>`;
  }
  function confetti() {
    const box = $("#confetti");
    box.innerHTML = "";
    const colors = ["#ffd23f", "#e04a2f", "#2b6de8", "#1aa36b", "#8a3fd1"];
    for (let i = 0; i < 80; i++) {
      const s = document.createElement("i");
      s.style.left = Math.random() * 100 + "%";
      s.style.background = colors[i % colors.length];
      s.style.animationDelay = Math.random() * 1.5 + "s";
      s.style.animationDuration = 2.5 + Math.random() * 2 + "s";
      box.appendChild(s);
    }
    setTimeout(() => box.innerHTML = "", 6e3);
  }
  function startHost(resume) {
    keepAwake();
    let code = resume?.code || makeCode();
    const room = createRoom({ timeLimit: TIME_LIMIT });
    if (resume?.room) room.restore(resume.room);
    const peerToPlayer = /* @__PURE__ */ new Map();
    let net = null, ready = false, idRetries = 0;
    const save = () => store.set("agtd-host", { code, room: room.snapshot(), at: Date.now() });
    const names = () => Object.fromEntries(room.players().map((p) => [p.id, p.name]));
    const HM_ROUNDS = 7, HM_ROUND_MS = 6e4, HM_PAUSE_MS = 3500, HM_NEXT_MS = 3e3;
    let hm = null, live = null;
    const indexOf = (pid) => Math.max(0, room.players().findIndex((p) => p.id === pid));
    const colorOf = (pid) => PLAYER_COLORS[indexOf(pid) % PLAYER_COLORS.length];
    const winnerName = () => hm && hm.state === "pause" ? names()[hm.winners[hm.round]] ?? null : null;
    function mountLive() {
      live?.destroy();
      const box = $("#h-live");
      box.hidden = false;
      live = mount4(box, {
        seed: hm.seed,
        round: hm.round,
        me: null,
        spectator: true,
        hideHausmeister: true,
        startAt: hm.roundStart,
        title: `Runde ${hm.round + 1} / ${HM_ROUNDS}`
      });
    }
    function hmStart(seed, startAt) {
      hm = { seed, round: 0, state: "run", roundStart: startAt, winners: [], winTimes: [], pos: /* @__PURE__ */ new Map() };
      mountLive();
    }
    function hmEndRound(pid, t) {
      hm.winners[hm.round] = pid;
      hm.winTimes[hm.round] = t;
      hm.state = "pause";
      hm.pauseUntil = Date.now() + HM_PAUSE_MS;
      const n = pid ? names()[pid] : null;
      live?.freeze(n ? `\u{1F3C6} ${esc(n)} hat ihn gefunden!` : "Niemand hat ihn gefunden!");
      sound("done");
      broadcast();
    }
    function hmNext() {
      hm.round++;
      if (hm.round >= HM_ROUNDS) return hmFinish();
      hm.state = "run";
      hm.roundStart = Date.now() + HM_NEXT_MS;
      hm.pos = /* @__PURE__ */ new Map();
      mountLive();
      broadcast();
    }
    function hmFinish() {
      const entries = room.players().map((p) => ({
        id: p.id,
        wins: hm.winners.filter((w) => w === p.id).length,
        winTime: hm.winners.reduce((a, w, i) => a + (w === p.id ? hm.winTimes[i] : 0), 0)
      }));
      room.endGameWith(rankByWins(entries));
      hm = null;
      live?.destroy();
      live = null;
      $("#h-live").hidden = true;
      sound("done");
      if (room.phase() === "final") confetti();
      broadcast();
    }
    function hmState(pid) {
      if (!hm) return null;
      const nm = names();
      return {
        seed: hm.seed,
        round: hm.round,
        rounds: HM_ROUNDS,
        state: hm.state,
        inMs: hm.roundStart - Date.now(),
        winner: winnerName(),
        winnerId: hm.state === "pause" ? hm.winners[hm.round] ?? null : null,
        wins: hm.winners.filter(Boolean).map((w) => nm[w]),
        me: { index: indexOf(pid), color: colorOf(pid) },
        colors: Object.fromEntries(room.players().map((p) => [p.id, colorOf(p.id)]))
      };
    }
    setInterval(() => {
      if (!hm) return;
      const now = Date.now();
      if (hm.state === "run" && now > hm.roundStart + HM_ROUND_MS) hmEndRound(null, 0);
      else if (hm.state === "pause" && now > hm.pauseUntil) hmNext();
      if (hm && hm.state === "run") {
        const p = [...hm.pos].map(([id, q]) => [id, q.x, q.y]);
        if (p.length) {
          net?.broadcast({ t: "pos", r: hm.round, p });
          const nm = names();
          live?.setOthers(p.map(([id, x, y]) => ({ id, x, y, name: nm[id] ?? "?", color: colorOf(id) })));
        }
        const t = $("#h-timer");
        if (t) t.textContent = now < hm.roundStart ? "Gleich \u2026" : fmt((HM_ROUND_MS - (now - hm.roundStart)) / 1e3);
      }
    }, 100);
    function stateFor(peerId) {
      const pid = peerToPlayer.get(peerId);
      const g = room.game();
      const ph = room.phase();
      const st = room.standings();
      return {
        t: "state",
        phase: ph,
        played: room.played(),
        game: ph === "playing" ? { idx: g.idx, seed: g.seed, inMs: g.startAt - Date.now() } : null,
        players: room.players().map((p) => ({ name: p.name, connected: p.connected, done: !!(g && ph === "playing" && g.results.has(p.id)) })),
        names: names(),
        last: room.lastResults(),
        standings: st,
        you: { id: pid, done: !!(g && ph === "playing" && g.results.has(pid)), result: g && ph === "playing" ? g.results.get(pid) || null : null },
        hm: hmState(pid)
      };
    }
    const broadcast = () => {
      net?.broadcast(stateFor);
      render();
      save();
    };
    function onMsg(peerId, m) {
      if (!m || typeof m !== "object") return;
      if (m.t === "join") {
        const res = room.join(m.name, String(m.token || ""));
        if (!res.ok) {
          net.send(peerId, { t: "reject", err: res.err });
          net.drop(peerId);
          return;
        }
        for (const [peer, pid] of peerToPlayer) if (pid === res.player.id && peer !== peerId) {
          peerToPlayer.delete(peer);
          net.drop(peer);
        }
        peerToPlayer.set(peerId, res.player.id);
        net.send(peerId, { t: "welcome", id: res.player.id, name: res.player.name });
        if (!res.rejoin) sound("join");
        broadcast();
      } else if (m.t === "result") {
        const pid = peerToPlayer.get(peerId);
        if (pid && room.game()?.idx === m.idx && room.submit(pid, m)) {
          sound("ok");
          checkOver();
          broadcast();
        }
      } else if (m.t === "pos") {
        const pid = peerToPlayer.get(peerId);
        if (pid && hm && m.r === hm.round && isFinite(m.x) && isFinite(m.y)) hm.pos.set(pid, { x: +m.x, y: +m.y });
      } else if (m.t === "found") {
        const pid = peerToPlayer.get(peerId);
        if (pid && hm && hm.state === "run" && m.r === hm.round && Date.now() >= hm.roundStart) hmEndRound(pid, Math.round((Date.now() - hm.roundStart) / 100) / 10);
      }
    }
    function onLeave(peerId) {
      const pid = peerToPlayer.get(peerId);
      peerToPlayer.delete(peerId);
      if (pid && ![...peerToPlayer.values()].includes(pid)) room.leave(pid);
      checkOver();
      broadcast();
    }
    function checkOver() {
      if (room.isGameOver(Date.now())) {
        room.endGame();
        sound("done");
        if (room.phase() === "final") confetti();
      }
    }
    function connect() {
      net?.destroy();
      $("#h-status").textContent = "Verbinde \u2026";
      $("#h-status").className = "status";
      net = hostNet(code, {
        onOpen() {
          ready = true;
          $("#h-status").textContent = "Bereit \u2013 Sch\xFCler:innen k\xF6nnen beitreten";
          $("#h-status").className = "status ok";
          render();
        },
        onMsg,
        onLeave,
        onError(type) {
          if (type === "unavailable-id") {
            if (resume && idRetries++ < 6) {
              setTimeout(connect, 2500);
              return;
            }
            code = makeCode();
            connect();
            return;
          }
          if (type === "network" || type === "server-error" || type === "socket-error" || type === "browser-incompatible") {
            $("#h-status").textContent = "Keine Verbindung zum Vermittlungsserver. Ist das Ger\xE4t im Internet?";
            $("#h-status").className = "status bad";
          }
        }
      });
    }
    show("host");
    function renderQr() {
      const link = location.origin + location.pathname + "?code=" + code;
      $("#h-code").textContent = code;
      $("#h-link").textContent = link.replace(/^https?:\/\//, "");
      try {
        const q = qrcode(0, "M");
        q.addData(link);
        q.make();
        $("#h-qr").innerHTML = q.createSvgTag({ cellSize: 6, margin: 2, scalable: true });
      } catch {
        $("#h-qr").innerHTML = "";
      }
    }
    function render() {
      renderQr();
      const ph = room.phase(), g = room.game(), played = room.played();
      const players = room.players();
      const st = room.standings();
      $("#h-count").textContent = players.length === 1 ? "1 Person" : players.length + " Personen";
      $("#h-players").innerHTML = players.length ? players.map((p) => {
        const res = ph === "playing" && g ? g.results.get(p.id) : null;
        return `<div class="chip ${p.connected ? "" : "off"} ${res ? "done" : ""}" data-id="${p.id}">
        <span>${esc(p.name)}</span>${res ? `<small>\u2713 ${fmt(res.time)}</small>` : ""}${p.connected ? "" : "<small>getrennt</small>"}
        <button class="kick" data-id="${p.id}" aria-label="entfernen">\u2715</button></div>`;
      }).join("") : '<p class="muted">Noch niemand da. Code eingeben oder QR-Code scannen!</p>';
      const nextIdx = played;
      let ctrl = "", main = "";
      if (ph === "lobby" || ph === "results") {
        ctrl = `<button class="btn big go" id="h-start" ${players.length && ready ? "" : "disabled"}>Spiel ${nextIdx + 1} starten: ${GAMES[nextIdx]}</button>`;
      } else if (ph === "playing" && hm) {
        ctrl = `<div class="h-run"><span class="big-time" id="h-timer">1:00</span><span>Runde ${hm.round + 1} / ${HM_ROUNDS}</span></div>
              <button class="btn" id="h-end">Spiel beenden</button>
              <div class="wins">${Array.from({ length: HM_ROUNDS }, (_, i) => {
          const w = hm.winners[i];
          return `<span class="${w ? "won" : ""}">${i + 1}: ${w ? esc(names()[w] ?? "?") : i < hm.round || i === hm.round && hm.state === "pause" ? "\u2013" : "\u2026"}</span>`;
        }).join("")}</div>`;
      } else if (ph === "playing") {
        const doneN = players.filter((p) => g.results.has(p.id)).length;
        ctrl = `<div class="h-run"><span class="big-time" id="h-timer">${fmt(TIME_LIMIT)}</span><span>${doneN} von ${players.filter((p) => p.connected).length} fertig</span></div>
              <button class="btn" id="h-end">Spiel beenden</button>`;
      } else if (ph === "final") {
        ctrl = `<button class="btn" id="h-reset">Neue Runde mit denselben Leuten</button>`;
      }
      if (ph === "results") {
        main = `<h2>Ergebnis: ${GAMES[played - 1]}</h2>${gameTable(room.lastResults(), names())}<h2>Gesamtwertung</h2>${totalTable(st, played)}`;
      } else if (ph === "final") {
        main = `<h2>Siegerehrung</h2>${podium(st)}<h3>Letztes Spiel: ${GAMES[played - 1]}</h3>${gameTable(room.lastResults(), names())}<h2>Gesamtwertung</h2>${totalTable(st, played)}`;
      } else if (ph === "playing") {
        main = hm ? "" : `<h2>Spiel ${g.idx + 1}: ${GAMES[g.idx]}</h2><p class="muted">${GAME_INFO[g.idx].hint}</p>`;
      } else {
        main = `<h2>So geht's</h2><ol class="howto"><li>iPad: Seite \xF6ffnen oder QR-Code scannen</li><li>Code <b>${code}</b> und Spitznamen eingeben</li><li>Wenn alle da sind: Spiel 1 starten</li></ol>`;
      }
      $("#h-ctrl").innerHTML = ctrl;
      $("#h-main").innerHTML = main;
      document.body.classList.toggle("host-playing", ph === "playing");
    }
    $("#host").addEventListener("click", (e) => {
      const k = e.target.closest(".kick");
      if (k) {
        const p = room.players().find((p2) => p2.id === k.dataset.id);
        if (p && confirmInline(k, `${p.name} entfernen?`)) {
          for (const [peer, pid] of peerToPlayer) if (pid === p.id) {
            net.send(peer, { t: "kick" });
            net.drop(peer);
            peerToPlayer.delete(peer);
          }
          room.kick(p.id);
          checkOver();
          broadcast();
        }
        return;
      }
      if (e.target.id === "h-start") {
        sound("go");
        const gm = room.startGame(room.played(), Math.floor(Math.random() * 1e9), Date.now());
        if (gm.idx === 3) hmStart(gm.seed, gm.startAt);
        broadcast();
      }
      if (e.target.id === "h-end") {
        if (confirmInline(e.target, "Wirklich beenden?")) {
          if (hm) return hmFinish();
          room.endGame();
          if (room.phase() === "final") confetti();
          broadcast();
        }
      }
      if (e.target.id === "h-reset") {
        if (confirmInline(e.target, "Punkte auf 0 setzen?")) {
          room.reset();
          broadcast();
        }
      }
    });
    setInterval(() => {
      if (room.phase() !== "playing" || hm) return;
      const left = TIME_LIMIT - (Date.now() - room.game().startAt) / 1e3;
      const t = $("#h-timer");
      if (t) t.textContent = left > TIME_LIMIT ? "Gleich geht's los" : fmt(left);
      if (room.isGameOver(Date.now())) {
        checkOver();
        broadcast();
      }
    }, 250);
    connect();
    render();
  }
  function confirmInline(btn, text) {
    if (btn.dataset.armed) {
      delete btn.dataset.armed;
      return true;
    }
    btn.dataset.armed = "1";
    const old = btn.textContent;
    btn.textContent = text;
    btn.classList.add("armed");
    setTimeout(() => {
      if (btn.isConnected) {
        delete btn.dataset.armed;
        btn.textContent = old;
        btn.classList.remove("armed");
      }
    }, 3e3);
    return false;
  }
  function token() {
    let t = tabStore.get("agtd-token");
    if (!t) {
      t = Math.random().toString(36).slice(2) + Date.now().toString(36);
      tabStore.set("agtd-token", t);
    }
    return t;
  }
  var client = null;
  function startClient(code, name) {
    keepAwake();
    client?.net.destroy();
    const c = { code, name, net: null, id: null, state: null, gameKey: null, pending: null, finished: null };
    client = c;
    show("connecting");
    $("#con-text").textContent = `Verbinde mit Runde ${code} \u2026`;
    let gotWelcome = false;
    const noHostTimer = setTimeout(() => {
      if (!gotWelcome) $("#con-text").textContent = `Runde ${code} nicht gefunden. Stimmt der Code? L\xE4uft die Runde auf dem Leitungsger\xE4t?`;
    }, 9e3);
    c.net = clientNet(code, {
      onOpen() {
        c.net.send({ t: "join", name, token: token() });
        if (c.pending) c.net.send(c.pending);
        $("#offline").classList.remove("show");
      },
      onClose() {
        if (gotWelcome) $("#offline").classList.add("show");
      },
      onError(kind) {
        if (kind === "nohost" && !gotWelcome) $("#con-text").textContent = `Runde ${code} nicht gefunden. Stimmt der Code? Ich versuche es weiter \u2026`;
        if (kind === "network" && !gotWelcome) $("#con-text").textContent = "Keine Internetverbindung \u2013 ich versuche es weiter \u2026";
      },
      onMsg(m) {
        if (!m || client !== c) return;
        if (m.t === "welcome") {
          gotWelcome = true;
          clearTimeout(noHostTimer);
          c.id = m.id;
          c.name = m.name;
          tabStore.set("agtd-session", { code, name: m.name, at: Date.now() });
        } else if (m.t === "reject") {
          leaveClient();
          showJoin(code, name, m.err);
        } else if (m.t === "kick") {
          leaveClient();
          tabStore.del("agtd-session");
          showStart();
          toast("Du wurdest aus der Runde entfernt.", "bad");
        } else if (m.t === "state") {
          applyState(c, m);
        } else if (m.t === "pos") {
          if (hmCur && m.r === hmCur.round && Array.isArray(m.p)) {
            const nm = c.state?.names || {};
            hmCur.inst.setOthers(m.p.filter((q) => q[0] !== c.id).map(([id, x, y]) => ({ id, x, y, name: nm[id] ?? "?", color: hmCur.colors?.[id] ?? "#999" })));
          }
        }
      }
    });
  }
  function leaveClient() {
    stopGame();
    hmStop();
    client?.net.destroy();
    client = null;
  }
  var hmCur = null;
  function hmStop() {
    if (!hmCur) return;
    clearInterval(hmCur.timer);
    hmCur.inst.destroy();
    hmCur = null;
  }
  function handleHm(c, s) {
    const h = s.hm;
    if (!h) return;
    const key = h.seed + ":" + h.round;
    if (!hmCur || hmCur.key !== key) {
      stopGame();
      hmStop();
      show("game");
      document.body.dataset.mode = "match";
      $("#g-title").textContent = `Spiel 4: Hausmeister \xB7 Runde ${h.round + 1}/${h.rounds}`;
      $("#g-pen").textContent = "";
      const body = $("#g-body");
      body.className = "g-body g3";
      body.innerHTML = "";
      const round = h.round, startAt = Date.now() + h.inMs;
      const cur = { key, round, startAt, paused: false, colors: h.colors };
      cur.inst = mount4(body, {
        seed: h.seed,
        round,
        me: { name: c.name, color: h.me.color, index: h.me.index },
        startAt,
        title: `Runde ${round + 1} / ${h.rounds}`,
        onStart: () => {
          sound("go");
          pow("LOS!", { color: "#12a65a", big: true, center: true });
        }
      }, {
        onMove: (x, y) => c.net.send({ t: "pos", r: round, x, y }),
        onFound: () => {
          c.net.send({ t: "found", r: round });
          sound("ok");
          pow("GEFUNDEN!", { color: "#ff5fa2", big: true, center: true });
        }
      });
      cur.timer = setInterval(() => {
        if (cur.paused) return;
        const e = (Date.now() - cur.startAt) / 1e3;
        $("#g-time").textContent = e < 0 ? "0:00" : fmt(e);
      }, 200);
      hmCur = cur;
    }
    hmCur.colors = h.colors;
    const mine = h.wins.filter((n) => n === c.name).length;
    $("#g-progress").textContent = `Deine Siege: ${mine}`;
    if (h.state === "pause" && !hmCur.paused) {
      hmCur.paused = true;
      const meWon = h.winnerId && h.winnerId === c.id;
      hmCur.inst.freeze(h.winner ? `\u{1F3C6} ${esc(h.winner)} hat ihn gefunden!${meWon ? "<small>Das warst du! Super!</small>" : ""}` : "Niemand hat ihn gefunden!<small>Hier hat er sich versteckt.</small>");
      if (meWon) {
        sound("done");
        confetti();
      }
    }
  }
  function applyState(c, s) {
    c.state = s;
    if (hmCur && !(s.phase === "playing" && s.game?.idx === 3)) hmStop();
    if (s.phase === "playing" && s.game?.idx === 3) {
      $("#offline").classList.remove("show");
      $("#me-name").textContent = c.name;
      handleHm(c, s);
      return;
    }
    $("#offline").classList.remove("show");
    const you = s.you || {};
    $("#me-name").textContent = c.name;
    if (s.phase === "playing") {
      const key = s.game.idx + ":" + s.game.seed;
      if (you.done || c.finished === key) {
        if (current && current.idx === s.game.idx) stopGame();
        const res = you.result;
        showWait(s, res ? res.time : c.finishedTime);
        return;
      }
      if (c.gameKey === key && current) return;
      if (c.gameKey === key && c.timedOut) {
        showWait(s, null);
        return;
      }
      c.gameKey = key;
      c.timedOut = false;
      const idx = s.game.idx;
      runGame({
        idx,
        seed: s.game.seed,
        startAt: Date.now() + s.game.inMs,
        onFinish(time, errors) {
          c.finished = key;
          c.finishedTime = time;
          c.pending = { t: "result", idx, time, errors };
          c.net.send(c.pending);
          setTimeout(() => {
            stopGame();
            showWait(c.state, time);
          }, 900);
        },
        onTimeout() {
          c.timedOut = true;
          stopGame();
          showWait(c.state, null);
        }
      });
      return;
    }
    stopGame();
    c.pending = null;
    if (s.phase === "lobby") {
      show("lobby");
      $("#lobby-list").innerHTML = s.players.map((p) => `<span class="chip ${p.connected ? "" : "off"} ${p.name === c.name ? "me" : ""}">${esc(p.name)}</span>`).join("");
      $("#lobby-next").textContent = "Gleich geht es los mit Spiel 1: Verkabeln";
    } else {
      const final = s.phase === "final";
      const mine = s.standings.find((x) => x.id === c.id);
      const myGame = s.last.find((r) => r.id === c.id);
      show("results");
      const shown = document.body.dataset.shownResults;
      const sig = s.phase + s.played;
      if (final && shown !== sig) {
        confetti();
        sound("done");
      }
      document.body.dataset.shownResults = sig;
      $("#r-title").textContent = final ? "Siegerehrung" : `Ergebnis: ${GAMES[s.played - 1]}`;
      $("#r-big").innerHTML = final ? mine ? `Du bist auf <b>Platz ${mine.rank}</b> mit <b>${mine.total} Punkten</b>!` : "" : myGame ? myGame.done ? `Platz <b>${myGame.place}</b> in ${fmt(myGame.time)} \u2192 <b>+${myGame.points} Punkte</b>` : "Diesmal nicht fertig geworden \u2013 beim n\xE4chsten Spiel klappt's!" : "";
      $("#r-body").innerHTML = (final ? podium(s.standings) : "") + `<h3>Gesamtwertung</h3>${totalTable(s.standings, s.played, c.id)}` + (final ? "" : `<p class="muted center">Gleich kommt Spiel ${s.played + 1}: ${GAMES[s.played]}</p>`);
    }
  }
  function showWait(s, time) {
    show("wait");
    $("#w-big").innerHTML = time != null ? `Geschafft in <b>${fmt(time)}</b>!` : "Die Zeit ist abgelaufen.";
    const ps = s.players.filter((p) => p.connected);
    const done = ps.filter((p) => p.done).length;
    $("#w-sub").textContent = `${done} von ${ps.length} fertig \u2013 warte auf die anderen \u2026`;
  }
  function showStart() {
    show("start");
    const last = store.get("agtd-host");
    const b = $("#btn-resume");
    if (last && Date.now() - last.at < 6 * 36e5 && last.room?.players?.length) {
      b.hidden = false;
      b.textContent = `Runde ${last.code} fortsetzen`;
    } else b.hidden = true;
  }
  function showJoin(code = "", name = "", err = "") {
    show("join");
    const sess = tabStore.get("agtd-session");
    $("#j-code").value = code || "";
    $("#j-name").value = name || (sess?.name ?? "");
    $("#j-err").textContent = err;
    setTimeout(() => (code ? $("#j-name") : $("#j-code")).focus(), 50);
  }
  function showPractice() {
    stopGame();
    show("practice");
  }
  function init() {
    $("#btn-play").onclick = () => {
      sound("unlock");
      showJoin();
    };
    $("#btn-host").onclick = () => {
      sound("unlock");
      startHost(null);
    };
    $("#btn-resume").onclick = () => {
      sound("unlock");
      startHost(store.get("agtd-host"));
    };
    $("#btn-practice").onclick = () => {
      sound("unlock");
      showPractice();
    };
    $("#j-back").onclick = showStart;
    $("#p-back").onclick = showStart;
    $("#con-back").onclick = () => {
      leaveClient();
      tabStore.del("agtd-session");
      showStart();
    };
    $("#j-code").addEventListener("input", (e) => {
      e.target.value = e.target.value.toUpperCase().replace(/[^A-Z]/g, "").split("").filter((ch) => CODE_CHARS.includes(ch)).join("").slice(0, 4);
    });
    $("#j-form").addEventListener("submit", (e) => {
      e.preventDefault();
      sound("unlock");
      const code2 = $("#j-code").value.trim(), name = $("#j-name").value.trim();
      if (code2.length !== 4) {
        $("#j-err").textContent = "Der Code hat 4 Buchstaben.";
        return;
      }
      if (!name) {
        $("#j-err").textContent = "Bitte gib einen Spitznamen ein.";
        return;
      }
      document.activeElement?.blur();
      startClient(code2, name.slice(0, 12));
    });
    document.querySelectorAll("[data-practice]").forEach((b) => b.onclick = () => {
      const idx = +b.dataset.practice;
      runGame({
        idx,
        seed: Math.floor(Math.random() * 1e9),
        startAt: Date.now() + COUNTDOWN_MS,
        practice: true,
        onFinish(time, errors) {
          setTimeout(() => {
            stopGame();
            show("practice");
            toast(`${GAME_INFO[idx].title}: ${fmt(time)} (${errors} Fehler)`, "ok");
          }, 900);
        }
      });
    });
    $("#g-quit").onclick = () => {
      if (current && document.body.dataset.mode === "practice") {
        stopGame();
        showPractice();
      }
    };
    const sb = $("#sound-btn");
    const setIcon = () => sb.textContent = soundOn() ? "\u{1F50A}" : "\u{1F507}";
    sb.onclick = () => {
      toggleSound();
      setIcon();
    };
    setIcon();
    document.addEventListener("gesturestart", (e) => e.preventDefault());
    document.addEventListener("dblclick", (e) => e.preventDefault());
    const params = new URLSearchParams(location.search);
    const code = (params.get("code") || "").toUpperCase();
    if (params.has("test")) {
      showPractice();
      return;
    }
    const sess = tabStore.get("agtd-session");
    if (sess && Date.now() - sess.at < 3 * 36e5 && (!code || code === sess.code)) {
      startClient(sess.code, sess.name);
      return;
    }
    if (code) {
      showJoin(code);
      return;
    }
    showStart();
  }
  document.addEventListener("DOMContentLoaded", init);
  window.__ag = { get current() {
    return current;
  }, hmSeed: () => client?.state?.hm?.seed };
})();
