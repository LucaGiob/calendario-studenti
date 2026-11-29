// Logica condivisa tra il sito (browser) e lo script di build (Node):
// lettura del CSV, normalizzazione degli eventi e controllo delle sovrapposizioni.

import { CLASSI, GRUPPI, CATEGORIE, SINONIMI_CATEGORIE, ORARIO, LUOGHI_CONDIVISIBILI, FESTIVITA } from './config.js';

export const norm = (s) =>
  String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

// CSV secondo RFC 4180 (virgolette, a capo dentro le celle). Accetta virgola o punto e virgola.
export function parseCSV(text) {
  text = String(text).replace(/^﻿/, '');
  const firstLine = text.split(/\r?\n/, 1)[0] || '';
  const sep = (firstLine.match(/;/g) || []).length > (firstLine.match(/,/g) || []).length ? ';' : ',';
  const rows = [];
  let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch === '"') {
        if (text[i + 1] === '"') { cell += '"'; i++; } else q = false;
      } else cell += ch;
    } else if (ch === '"') q = true;
    else if (ch === sep) { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); rows.push(row); row = []; cell = '';
    } else cell += ch;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((c) => c.trim() !== ''));
}

const pad = (n) => String(n).padStart(2, '0');
export const isoDate = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

// "30/11/2026", "30/11/26", "2026-11-30" → "2026-11-30"
export function parseDate(s) {
  s = String(s ?? '').trim();
  if (!s) return null;
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  let y, mo, d;
  if (m) [, y, mo, d] = m.map(Number);
  else if ((m = s.match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{2,4})$/))) {
    [, d, mo, y] = m.map(Number);
    if (y < 100) y += 2000;
  } else return null;
  const dt = new Date(y, mo - 1, d);
  if (dt.getFullYear() !== y || dt.getMonth() !== mo - 1 || dt.getDate() !== d) return null;
  return isoDate(dt);
}

// "9", "9:00", "9.30", "09:30:00" → "09:00"/"09:30"
export function parseTime(s) {
  s = String(s ?? '').trim();
  if (!s) return null;
  const m = s.match(/^(\d{1,2})(?:[:.](\d{2}))?(?::\d{2})?$/);
  if (!m) return null;
  const h = Number(m[1]), mi = Number(m[2] || 0);
  if (h > 23 || mi > 59) return null;
  return `${pad(h)}:${pad(mi)}`;
}

// "3AS 3BS", "quinte, 4AC", "tutte" → elenco di classi; i pezzi non riconosciuti finiscono in `sconosciute`.
export function parseClassi(s) {
  const testo = String(s ?? '').trim();
  const set = new Set();
  const sconosciute = [];
  let resto = norm(testo).replace(/[,;+\/]| e /g, ' ');
  for (const g of Object.keys(GRUPPI).sort((a, b) => b.length - a.length)) {
    const re = new RegExp(`(^| )${g}( |$)`, 'g');
    if (re.test(resto)) {
      GRUPPI[g].forEach((c) => set.add(c));
      resto = resto.replace(new RegExp(`(^| )${g}( |$)`, 'g'), ' ');
    }
  }
  for (const tok of resto.split(' ').filter(Boolean)) {
    const c = tok.toUpperCase();
    if (CLASSI.includes(c)) set.add(c);
    else sconosciute.push(tok);
  }
  return { classi: CLASSI.filter((c) => set.has(c)), sconosciute };
}

export function parseCategoria(s) {
  const k = norm(s);
  if (CATEGORIE[k]) return k;
  if (SINONIMI_CATEGORIE[k]) return SINONIMI_CATEGORIE[k];
  return 'altro';
}

const COLONNE = {
  data: ['data', 'giorno', 'data inizio', 'dal'],
  dataFine: ['data fine', 'fino al', 'al', 'fine data'],
  inizio: ['inizio', 'ora inizio', 'dalle', 'orario inizio'],
  fine: ['fine', 'ora fine', 'alle', 'orario fine'],
  titolo: ['titolo', 'evento', 'nome', 'attivita'],
  categoria: ['categoria', 'tipo'],
  classi: ['classi', 'classe', 'chi'],
  luogo: ['luogo', 'dove'],
  stato: ['stato'],
  note: ['note', 'descrizione', 'dettagli'],
};

// Righe del foglio → eventi normalizzati, più gli avvisi sulle righe da sistemare.
export function rowsToEvents(rows) {
  const avvisi = [];
  if (!rows.length) return { eventi: [], avvisi: ['Il foglio è vuoto.'] };
  const header = rows[0].map(norm);
  const idx = {};
  for (const [k, nomi] of Object.entries(COLONNE)) idx[k] = header.findIndex((h) => nomi.includes(h));
  for (const k of ['data', 'titolo']) if (idx[k] < 0) avvisi.push(`Manca la colonna "${COLONNE[k][0]}".`);
  const eventi = [];
  rows.slice(1).forEach((r, i) => {
    const riga = i + 2;
    const get = (k) => (idx[k] >= 0 ? String(r[idx[k]] ?? '').trim() : '');
    const titolo = get('titolo');
    const data = parseDate(get('data'));
    if (!titolo && !get('data')) return;
    if (!titolo) { avvisi.push(`Riga ${riga}: manca il titolo.`); return; }
    if (!data) { avvisi.push(`Riga ${riga} (${titolo}): data non valida "${get('data')}".`); return; }
    let dataFine = parseDate(get('dataFine')) || data;
    if (get('dataFine') && !parseDate(get('dataFine'))) avvisi.push(`Riga ${riga} (${titolo}): data fine non valida, uso ${data}.`);
    if (dataFine < data) { avvisi.push(`Riga ${riga} (${titolo}): data fine prima della data, la ignoro.`); dataFine = data; }
    const inizio = parseTime(get('inizio'));
    const fine = parseTime(get('fine'));
    if (get('inizio') && !inizio) avvisi.push(`Riga ${riga} (${titolo}): ora di inizio non valida "${get('inizio')}".`);
    if (get('fine') && !fine) avvisi.push(`Riga ${riga} (${titolo}): ora di fine non valida "${get('fine')}".`);
    const { classi, sconosciute } = parseClassi(get('classi'));
    if (sconosciute.length) avvisi.push(`Riga ${riga} (${titolo}): classi non riconosciute: ${sconosciute.join(', ')}.`);
    const statoN = norm(get('stato'));
    const stato = statoN.startsWith('annull') ? 'annullato' : statoN.startsWith('provv') || statoN.startsWith('da conf') ? 'provvisorio' : 'confermato';
    eventi.push({
      id: `e${riga}`,
      titolo, data, dataFine, inizio, fine,
      categoria: parseCategoria(get('categoria')),
      classi, classiTesto: get('classi'),
      luogo: get('luogo'), stato, note: get('note'),
    });
  });
  eventi.sort((a, b) => (a.data + (a.inizio || '')).localeCompare(b.data + (b.inizio || '')));
  return { eventi, avvisi };
}

// Senza ora di fine si considera tutta la mattina (o un'ora, se l'evento inizia dopo la fine delle lezioni).
const intervallo = (e) => {
  const inizio = e.inizio || ORARIO.inizio;
  const fine = e.fine || (inizio >= ORARIO.fine && (e.dataFine || e.data) === e.data ? addHour(inizio) : ORARIO.fine);
  return [`${e.data}T${inizio}`, `${e.dataFine || e.data}T${fine}`];
};
function addHour(t) {
  const [h, m] = t.split(':').map(Number);
  return `${pad(Math.min(h + 1, 23))}:${pad(m)}`;
}
const luogoChiave = (l) => norm(l);
const conta = (e) => e.stato !== 'annullato' && !CATEGORIE[e.categoria]?.chiusura;

// Sovrapposizione tra due eventi: stesso momento e almeno una classe o lo stesso luogo in comune.
export function confronta(a, b) {
  if (!conta(a) || !conta(b)) return null;
  const [s1, e1] = intervallo(a), [s2, e2] = intervallo(b);
  if (!(s1 < e2 && s2 < e1)) return null;
  const classi = a.classi.filter((c) => b.classi.includes(c));
  const la = luogoChiave(a.luogo);
  const luogo = la && !LUOGHI_CONDIVISIBILI.includes(la) && la === luogoChiave(b.luogo) ? a.luogo : null;
  if (!classi.length && !luogo) return null;
  return { classi, luogo };
}

// Aggiunge a ogni evento l'elenco delle sovrapposizioni con gli altri.
export function annotaConflitti(eventi) {
  for (const e of eventi) e.conflitti = [];
  for (let i = 0; i < eventi.length; i++) {
    for (let j = i + 1; j < eventi.length; j++) {
      const c = confronta(eventi[i], eventi[j]);
      if (c) {
        eventi[i].conflitti.push({ con: eventi[j].id, ...c });
        eventi[j].conflitti.push({ con: eventi[i].id, ...c });
      }
    }
  }
  return eventi;
}

// Pasquetta (lunedì dopo Pasqua, algoritmo di Gauss/Meeus).
function pasquetta(y) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4;
  const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
  return isoDate(new Date(y, month - 1, day + 1));
}
export function festivita(iso) {
  const y = Number(iso.slice(0, 4));
  if (iso === pasquetta(y)) return 'Pasquetta';
  return FESTIVITA[iso.slice(5)] || null;
}

// Giorni coperti da un evento (per il calendario mensile).
export function giorni(e) {
  const out = [];
  const d = new Date(e.data + 'T12:00');
  const fine = e.dataFine || e.data;
  for (let k = 0; k < 400; k++) {
    const s = isoDate(d);
    out.push(s);
    if (s >= fine) break;
    d.setDate(d.getDate() + 1);
  }
  return out;
}
