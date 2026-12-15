// Points by place: 10, 8, 6, 5, 4, 3, 2, then 1. Unfinished = 0.
export const POINTS = [10, 8, 6, 5, 4, 3, 2];

export function rankGame(results) {
  const done = results.filter(r => r.done).sort((a, b) => a.time - b.time);
  const out = done.map((r, i) => ({ id: r.id, time: r.time, errors: r.errors || 0, done: true, place: i + 1, points: POINTS[i] ?? 1 }));
  for (const r of results) if (!r.done) out.push({ id: r.id, time: null, errors: 0, done: false, place: null, points: 0 });
  return out;
}
