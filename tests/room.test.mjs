import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRoom } from '../js/room.js';

test('join trims and limits names, rejects empty', () => {
  const r = createRoom();
  assert.equal(r.join('   ', 't1').ok, false);
  const j = r.join('  Superlanger Spitzname  ', 't1');
  assert.equal(j.ok, true);
  assert.equal(j.player.name, 'Superlanger');
  assert.equal(j.player.name.length <= 12, true);
});

test('duplicate name rejected unless same token', () => {
  const r = createRoom();
  assert.equal(r.join('Mia', 'a').ok, true);
  const d = r.join('mia', 'b');
  assert.equal(d.ok, false);
  assert.match(d.err, /vergeben/);
  assert.equal(r.join('Mia', 'a').ok, true);
  assert.equal(r.players().length, 1);
});

test('rejoin keeps score', () => {
  const r = createRoom();
  const a = r.join('Ali', 'ta').player;
  r.join('Ben', 'tb');
  r.startGame(0, 123, 0);
  assert.equal(r.submit(a.id, { time: 30, errors: 0 }), true);
  r.leave(a.id);
  r.endGame();
  const again = r.join('Ali', 'ta');
  assert.equal(again.player.id, a.id);
  assert.equal(r.standings().find(s => s.id === a.id).total, 10);
});

test('late/duplicate result ignored', () => {
  const r = createRoom();
  const a = r.join('Ali', 'ta').player;
  assert.equal(r.submit(a.id, { time: 5, errors: 0 }), false); // not playing
  r.startGame(0, 1, 0);
  assert.equal(r.submit(a.id, { time: 30, errors: 0 }), true);
  assert.equal(r.submit(a.id, { time: 1, errors: 0 }), false);
  r.endGame();
  assert.equal(r.submit(a.id, { time: 1, errors: 0 }), false);
  assert.equal(r.lastResults()[0].time, 30);
});

test('finish when remaining done', () => {
  const r = createRoom();
  const a = r.join('Ali', 'ta').player;
  const b = r.join('Ben', 'tb').player;
  r.startGame(0, 1, 0);
  r.submit(a.id, { time: 30, errors: 0 });
  assert.equal(r.isGameOver(10000), false);
  r.leave(b.id);
  assert.equal(r.isGameOver(10000), true);
});

test('time limit ends game', () => {
  const r = createRoom({ timeLimit: 180 });
  r.join('Ali', 'ta');
  r.startGame(0, 1, 0);
  assert.equal(r.isGameOver(3000 + 100000), false);
  assert.equal(r.isGameOver(3000 + 181000 + 3000), true);
});

test('kick removes player', () => {
  const r = createRoom();
  const a = r.join('Ali', 'ta').player;
  r.kick(a.id);
  assert.equal(r.players().length, 0);
});

test('totals and tie break by time', () => {
  const r = createRoom();
  const a = r.join('A', '1').player, b = r.join('B', '2').player;
  r.startGame(0, 1, 0);
  r.submit(a.id, { time: 20, errors: 0 }); r.submit(b.id, { time: 30, errors: 0 });
  r.endGame();
  r.startGame(1, 2, 0);
  r.submit(a.id, { time: 50, errors: 0 }); r.submit(b.id, { time: 25, errors: 0 });
  r.endGame();
  const st = r.standings();
  // both 18 points; A total time 70, B 55 -> B first
  assert.equal(st[0].total, 18); assert.equal(st[1].total, 18);
  assert.equal(st[0].id, b.id);
  assert.equal(st[0].rank, 1); assert.equal(st[1].rank, 2);
});

test('max players', () => {
  const r = createRoom({ maxPlayers: 2 });
  r.join('A', '1'); r.join('B', '2');
  const c = r.join('C', '3');
  assert.equal(c.ok, false);
  assert.match(c.err, /voll/);
});

test('snapshot restore keeps players and next game', () => {
  const r = createRoom();
  const a = r.join('Ali', 'ta').player;
  r.startGame(0, 1, 0); r.submit(a.id, { time: 9, errors: 0 }); r.endGame();
  r.startGame(1, 2, 0); // host reloads mid-game
  const r2 = createRoom();
  r2.restore(JSON.parse(JSON.stringify(r.snapshot())));
  assert.equal(r2.played(), 1);
  assert.equal(r2.phase(), 'results');
  assert.equal(r2.standings()[0].total, 10);
  assert.equal(r2.join('Ali', 'ta').player.id, a.id);
  assert.equal(r2.join('Neu', 'tn').player.id !== a.id, true);
});

test('disconnected name can be taken over', () => {
  const r = createRoom();
  const a = r.join('Mia', 'a').player;
  r.leave(a.id);
  const b = r.join('Mia', 'new');
  assert.equal(b.ok, true); assert.equal(b.player.id, a.id);
  assert.equal(r.join('Mia', 'a').ok, false);
});

test('four games, game 4 ended with ranking', () => {
  const r = createRoom();
  const a = r.join('A', '1').player, b = r.join('B', '2').player;
  for (let i = 0; i < 3; i++) { r.startGame(i, i, 0); r.endGame(); }
  assert.equal(r.phase(), 'results');
  r.startGame(3, 9, 0);
  assert.equal(r.isGameOver(10 ** 9), false); // game 4 ends only by its rounds
  r.endGameWith([{ id: b.id, done: true, time: 12, place: 1, points: 10, label: '2 Siege' }, { id: a.id, done: false, time: null, place: null, points: 0, label: '0 Siege' }]);
  assert.equal(r.phase(), 'final');
  assert.equal(r.standings()[0].id, b.id);
  assert.equal(r.standings()[0].points.length, 4);
});
