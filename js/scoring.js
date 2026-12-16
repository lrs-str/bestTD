// Points by place: 10, 8, 6, 5, 4, 3, 2, then 1. Unfinished = 0.
export const POINTS = [10, 8, 6, 5, 4, 3, 2];

export function rankGame(results) {
  const done = results.filter(r => r.done).sort((a, b) => a.time - b.time);
  const out = done.map((r, i) => ({ id: r.id, time: r.time, errors: r.errors || 0, done: true, place: i + 1, points: POINTS[i] ?? 1 }));
  for (const r of results) if (!r.done) out.push({ id: r.id, time: null, errors: 0, done: false, place: null, points: 0 });
  return out;
}

// Spiel 4: by number of round wins, then faster total win time. No wins = 0 points.
export function rankByWins(entries) {
  const label = w => w === 1 ? '1 Sieg' : w + ' Siege';
  const winners = entries.filter(e => e.wins > 0).sort((a, b) => b.wins - a.wins || a.winTime - b.winTime);
  const out = winners.map((e, i) => ({ id: e.id, done: true, time: Math.round(e.winTime * 10) / 10, errors: 0, place: i + 1, points: POINTS[i] ?? 1, label: label(e.wins) }));
  for (const e of entries) if (!(e.wins > 0)) out.push({ id: e.id, done: false, time: null, errors: 0, place: null, points: 0, label: '0 Siege' });
  return out;
}
