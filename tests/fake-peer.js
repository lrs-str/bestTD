// Test-only stand-in for PeerJS: pages in one browser talk over BroadcastChannel.
(() => {
  const ch = new BroadcastChannel('fakepeer');
  const peers = {};
  let n = 0;
  class Emitter { constructor() { this.h = {}; } on(e, f) { (this.h[e] ||= []).push(f); return this; } emit(e, ...a) { (this.h[e] || []).forEach(f => f(...a)); } }
  class Conn extends Emitter {
    constructor(owner, remote, cid) { super(); this.owner = owner; this.peer = remote; this.cid = cid; this.open = false; }
    send(data) { if (this.open) ch.postMessage({ type: 'data', to: this.peer, from: this.owner.id, cid: this.cid, data: JSON.parse(JSON.stringify(data)) }); }
    close() { if (!this.open) return; this.open = false; ch.postMessage({ type: 'close', to: this.peer, cid: this.cid }); this.emit('close'); }
  }
  window.Peer = class extends Emitter {
    constructor(id) {
      super();
      this.id = typeof id === 'string' ? id : 'c' + Math.random().toString(36).slice(2, 8);
      this.open = false; this.destroyed = false; this.conns = {};
      peers[this.id] = this;
      setTimeout(() => { this.open = true; this.emit('open', this.id); }, 30);
    }
    connect(remote) {
      const cid = this.id + ':' + (++n);
      const c = new Conn(this, remote, cid); this.conns[cid] = c;
      ch.postMessage({ type: 'hello', to: remote, from: this.id, cid });
      c._t = setTimeout(() => this.emit('error', { type: 'peer-unavailable' }), 1500);
      return c;
    }
    reconnect() {}
    destroy() { this.destroyed = true; Object.values(this.conns).forEach(c => c.close()); delete peers[this.id]; }
  };
  ch.onmessage = ({ data: m }) => {
    const p = peers[m.to]; if (!p || p.destroyed) return;
    if (m.type === 'hello') {
      const c = new Conn(p, m.from, m.cid); p.conns[m.cid] = c;
      p.emit('connection', c);
      c.open = true; c.emit('open');
      ch.postMessage({ type: 'ack', to: m.from, cid: m.cid });
    } else if (m.type === 'ack') {
      const c = p.conns[m.cid]; if (c) { clearTimeout(c._t); c.open = true; c.emit('open'); }
    } else if (m.type === 'data') {
      const c = p.conns[m.cid]; if (c?.open) c.emit('data', m.data);
    } else if (m.type === 'close') {
      const c = p.conns[m.cid]; if (c?.open) { c.open = false; c.emit('close'); }
    }
  };
})();
