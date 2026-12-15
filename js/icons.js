// Small self-drawn SVG graphics (version 1, can later be swapped for images).
import { KINDS } from './puzzles.js';

const svg = (vb, body) => `<svg viewBox="${vb}" xmlns="http://www.w3.org/2000/svg">${body}</svg>`;

export function itemIcon(icon) {
  if (!icon.includes(':') && !/^[a-z]+$/.test(icon)) return `<span class="emoji">${icon}</span>`;
  const [type, kind] = icon.split(':');
  const c = kind ? KINDS[kind].color : '#555';
  switch (type) {
    case 'cable': return svg('0 0 100 100', `
      <circle cx="44" cy="50" r="26" fill="none" stroke="#2a2a2a" stroke-width="7"/>
      <circle cx="44" cy="50" r="16" fill="none" stroke="#2a2a2a" stroke-width="7"/>
      <path d="M70 50 Q80 50 80 30" fill="none" stroke="#2a2a2a" stroke-width="7"/>
      <rect x="71" y="8" width="18" height="24" rx="4" fill="${c}"/>
      <text x="44" y="96" font-size="15" text-anchor="middle" font-weight="700" fill="${c}">${KINDS[kind].label}</text>`);
    case 'reel': return svg('0 0 100 100', `
      <circle cx="50" cy="50" r="40" fill="#e04a2f"/><circle cx="50" cy="50" r="30" fill="#2a2a2a"/>
      <circle cx="50" cy="50" r="14" fill="#e04a2f"/><rect x="44" y="4" width="12" height="20" rx="3" fill="#ffd23f"/>`);
    case 'strip': return svg('0 0 100 100', `
      <rect x="6" y="36" width="88" height="30" rx="8" fill="#f4f4f4" stroke="#2a2a2a" stroke-width="4"/>
      ${[24, 50, 76].map(x => `<circle cx="${x}" cy="51" r="9" fill="#ddd" stroke="#2a2a2a" stroke-width="3"/>`).join('')}
      <path d="M6 51 Q-2 80 20 88" fill="none" stroke="#2a2a2a" stroke-width="5"/>`);
    case 'board': return svg('0 0 100 100', `
      <rect x="8" y="14" width="84" height="64" rx="4" fill="#c9965b" stroke="#7a5532" stroke-width="5"/>
      <rect x="22" y="24" width="20" height="16" fill="#fff8a8"/><rect x="54" y="32" width="22" height="18" fill="#a8e1ff"/>
      <circle cx="32" cy="26" r="3" fill="#e04a2f"/><circle cx="65" cy="34" r="3" fill="#2b6de8"/>`);
    case 'leg': return svg('0 0 100 100', `
      <rect x="44" y="6" width="12" height="82" rx="3" fill="#9aa3ad" stroke="#4b525a" stroke-width="3"/>
      <rect x="26" y="86" width="48" height="8" rx="3" fill="#4b525a"/>`);
    case 'foot': return svg('0 0 100 100', `
      <path d="M14 78 L50 58 L86 78" fill="none" stroke="#4b525a" stroke-width="10" stroke-linecap="round"/>
      <rect x="42" y="28" width="16" height="34" rx="3" fill="#9aa3ad" stroke="#4b525a" stroke-width="3"/>`);
    case 'clamp': return svg('0 0 100 100', `
      <path d="M30 20 L30 80 L70 80 L70 20" fill="none" stroke="#4b525a" stroke-width="12" stroke-linejoin="round"/>
      <circle cx="50" cy="50" r="10" fill="#ffd23f" stroke="#4b525a" stroke-width="4"/>`);
  }
  return '';
}

// Device artwork, drawn inside the device box (w x h) at its own origin.
export function deviceArt(d) {
  const { w, h } = d;
  switch (d.type) {
    case 'mic': return `
      <rect x="28" y="54" width="20" height="74" rx="8" fill="#3a3f47"/>
      <circle cx="38" cy="36" r="24" fill="#9aa3ad" stroke="#3a3f47" stroke-width="4"/>
      <path d="M22 30 H54 M20 40 H56 M26 22 H50 M26 50 H50" stroke="#3a3f47" stroke-width="2"/>`;
    case 'mixer': return `
      <rect x="0" y="0" width="${w}" height="${h}" rx="12" fill="#2b2f36"/>
      ${[0, 1, 2, 3].map(k => `<rect x="${17 + k * 38}" y="64" width="10" height="44" rx="3" fill="#555c66"/><rect x="${12 + k * 38}" y="${72 + (k * 7) % 22}" width="20" height="10" rx="3" fill="#ffd23f"/>`).join('')}
      <rect x="166" y="64" width="20" height="44" rx="3" fill="#555c66"/><circle cx="176" cy="80" r="7" fill="#e04a2f"/>`;
    case 'speaker': return `
      <rect x="0" y="0" width="${w}" height="${h - 24}" rx="12" fill="#2b2f36"/>
      <circle cx="${w / 2}" cy="38" r="20" fill="#555c66" stroke="#9aa3ad" stroke-width="3"/>
      <circle cx="${w / 2}" cy="96" r="30" fill="#555c66" stroke="#9aa3ad" stroke-width="3"/>
      <circle cx="${w / 2}" cy="96" r="10" fill="#2b2f36"/>`;
    case 'laptop': return `
      <rect x="20" y="0" width="${w - 40}" height="80" rx="8" fill="#3a3f47"/>
      <rect x="28" y="8" width="${w - 56}" height="64" rx="3" fill="#8fd3ff"/>
      <rect x="0" y="80" width="${w}" height="24" rx="6" fill="#9aa3ad"/>`;
    case 'beamer': return `
      <rect x="0" y="10" width="${w}" height="62" rx="12" fill="#e9ecef" stroke="#3a3f47" stroke-width="4"/>
      <circle cx="40" cy="41" r="20" fill="#3a3f47"/><circle cx="40" cy="41" r="11" fill="#8fd3ff"/>
      <rect x="84" y="28" width="56" height="6" rx="3" fill="#9aa3ad"/><rect x="84" y="44" width="56" height="6" rx="3" fill="#9aa3ad"/>`;
    case 'strip': return `
      <rect x="0" y="22" width="${w}" height="56" rx="12" fill="#f4f4f4" stroke="#3a3f47" stroke-width="4"/>
      <rect x="${w - 34}" y="4" width="22" height="14" rx="3" fill="#e04a2f"/>`;
  }
  return '';
}

export const doorArt = color => svg('0 0 100 120', `
  <rect x="14" y="6" width="72" height="110" rx="4" fill="${color}" stroke="#2a2a2a" stroke-width="4"/>
  <rect x="24" y="16" width="52" height="40" rx="3" fill="#ffffff55"/>
  <circle cx="72" cy="66" r="5" fill="#2a2a2a"/>`);
