// Thin wrapper around PeerJS (global `Peer`, loaded from vendor/peerjs.min.js).
// Host = Leitung, Clients = iPads. Messages are small JSON objects.
const PREFIX = 'agtd-';
export const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
export const makeCode = () => Array.from({ length: 4 }, () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]).join('');

export function hostNet(code, { onOpen, onMsg, onLeave, onError }) {
  const conns = new Map(); // peerId -> DataConnection
  const peer = new Peer(PREFIX + code, { debug: 0 });
  peer.on('open', () => onOpen?.(code));
  peer.on('disconnected', () => { if (!peer.destroyed) setTimeout(() => peer.reconnect(), 1000); });
  peer.on('error', e => onError?.(e.type || 'error', e));
  peer.on('connection', conn => {
    conn.on('open', () => conns.set(conn.peer, conn));
    conn.on('data', d => onMsg?.(conn.peer, d));
    const gone = () => { if (conns.get(conn.peer) === conn) { conns.delete(conn.peer); onLeave?.(conn.peer); } };
    conn.on('close', gone);
    conn.on('error', gone);
  });
  return {
    send(peerId, msg) { const c = conns.get(peerId); if (c?.open) c.send(msg); },
    broadcast(fn) { for (const [id, c] of conns) if (c.open) c.send(typeof fn === 'function' ? fn(id) : fn); },
    drop(peerId) { const c = conns.get(peerId); if (c) { conns.delete(peerId); setTimeout(() => c.close(), 300); } },
    destroy() { peer.destroy(); },
  };
}

// Client keeps reconnecting on its own until destroy().
export function clientNet(code, { onOpen, onMsg, onClose, onError }) {
  let peer = null, conn = null, dead = false, timer = null, everOpen = false;
  function retry(ms = 2000) { if (!dead && !timer) timer = setTimeout(() => { timer = null; connect(); }, ms); }
  function connect() {
    if (dead) return;
    if (!peer || peer.destroyed) {
      peer = new Peer({ debug: 0 });
      peer.on('open', () => connect());
      peer.on('disconnected', () => { if (!peer.destroyed) peer.reconnect(); });
      peer.on('error', e => {
        if (e.type === 'peer-unavailable') onError?.('nohost');
        else if (e.type === 'network' || e.type === 'server-error' || e.type === 'socket-error') onError?.('network');
        retry(3000);
      });
      return;
    }
    if (!peer.open) return;
    conn = peer.connect(PREFIX + code, { reliable: true });
    conn.on('open', () => { everOpen = true; onOpen?.(); });
    conn.on('data', d => onMsg?.(d));
    conn.on('close', () => { onClose?.(); retry(); });
    conn.on('error', () => { onClose?.(); retry(); });
  }
  connect();
  // iPad woke up / tab became visible again: reconnect quickly
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && !dead && !(conn && conn.open)) { clearTimeout(timer); timer = null; if (peer && !peer.open && !peer.destroyed) peer.reconnect(); else connect(); }
  });
  return {
    send(msg) { if (conn?.open) conn.send(msg); return !!conn?.open; },
    isOpen: () => !!conn?.open,
    everOpen: () => everOpen,
    destroy() { dead = true; clearTimeout(timer); peer?.destroy(); },
  };
}
