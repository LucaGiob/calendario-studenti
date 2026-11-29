// Legge gli eventi dal foglio Google (CSV pubblicato) e prepara la cartella dist/:
// il sito, eventi.json e i calendari .ics (tutta la scuola e uno per classe).
//
// Variabili d'ambiente:
//   SHEET_CSV_URL  link CSV del foglio pubblicato (se manca usa data/esempio.csv)
//   FORM_URL       link del modulo "Proponi un evento" (facoltativo)
//   SITE_URL       indirizzo pubblico del sito, per i link dei calendari

import { readFile, writeFile, mkdir, cp, rm } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { parseCSV, rowsToEvents, annotaConflitti } from '../site/logic.js';
import { CLASSI, CATEGORIE } from '../site/config.js';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const dist = path.join(root, 'dist');
const { SHEET_CSV_URL = '', FORM_URL = '', SITE_URL = '' } = process.env;

async function leggiCSV() {
  if (!SHEET_CSV_URL) {
    console.log('SHEET_CSV_URL non impostata: uso i dati di esempio.');
    return { testo: await readFile(path.join(root, 'data/esempio.csv'), 'utf8'), demo: true };
  }
  const res = await fetch(SHEET_CSV_URL, { redirect: 'follow' });
  if (!res.ok) throw new Error(`Foglio non raggiungibile: HTTP ${res.status}`);
  const testo = await res.text();
  if (/^\s*<!doctype html|<html/i.test(testo)) throw new Error('Il link non restituisce un CSV: controlla che il foglio sia pubblicato come CSV.');
  return { testo, demo: false };
}

// ---- iCalendar ----
const esc = (s) => String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
function fold(line) {
  const out = [];
  let cur = '';
  for (const ch of line) {
    if (Buffer.byteLength(cur + ch) > (out.length ? 74 : 75)) { out.push(cur); cur = ch; } else cur += ch;
  }
  out.push(cur);
  return out.join('\r\n ');
}
const d8 = (iso) => iso.replace(/-/g, '');
const t6 = (t) => t.replace(':', '') + '00';
function nextDay(iso) {
  const d = new Date(iso + 'T12:00Z');
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}
const VTIMEZONE = [
  'BEGIN:VTIMEZONE', 'TZID:Europe/Rome',
  'BEGIN:DAYLIGHT', 'TZOFFSETFROM:+0100', 'TZOFFSETTO:+0200', 'TZNAME:CEST', 'DTSTART:19700329T020000', 'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU', 'END:DAYLIGHT',
  'BEGIN:STANDARD', 'TZOFFSETFROM:+0200', 'TZOFFSETTO:+0100', 'TZNAME:CET', 'DTSTART:19701025T030000', 'RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU', 'END:STANDARD',
  'END:VTIMEZONE',
];
function ics(eventi, nome) {
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Luca Giobini//Calendario Studenti Decio//IT', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    `X-WR-CALNAME:${esc(nome)}`, 'X-WR-TIMEZONE:Europe/Rome', 'REFRESH-INTERVAL;VALUE=DURATION:PT6H', 'X-PUBLISHED-TTL:PT6H', ...VTIMEZONE];
  for (const e of eventi) {
    if (e.stato === 'annullato') continue;
    const uid = createHash('sha1').update(`${e.titolo}|${e.data}|${e.classiTesto}`).digest('hex').slice(0, 16);
    const desc = [
      e.classi.length ? `Classi: ${e.classi.length === CLASSI.length ? 'tutte' : e.classi.join(' ')}` : '',
      e.stato === 'provvisorio' ? 'Data provvisoria' : '',
      e.note,
    ].filter(Boolean).join('\n');
    L.push('BEGIN:VEVENT', `UID:${uid}@calendario-studenti-decio`, `DTSTAMP:${stamp}`);
    if (e.inizio) {
      const fine = e.fine || (e.inizio < '13:00' ? '14:00' : e.inizio.replace(/^(\d\d)/, (h) => String(Math.min(+h + 1, 23)).padStart(2, '0')));
      L.push(`DTSTART;TZID=Europe/Rome:${d8(e.data)}T${t6(e.inizio)}`, `DTEND;TZID=Europe/Rome:${d8(e.dataFine)}T${t6(fine)}`);
    } else {
      L.push(`DTSTART;VALUE=DATE:${d8(e.data)}`, `DTEND;VALUE=DATE:${d8(nextDay(e.dataFine))}`);
    }
    L.push(`SUMMARY:${esc((e.stato === 'provvisorio' ? '[provvisorio] ' : '') + e.titolo)}`);
    if (e.luogo) L.push(`LOCATION:${esc(e.luogo)}`);
    if (desc) L.push(`DESCRIPTION:${esc(desc)}`);
    L.push(`CATEGORIES:${esc(CATEGORIE[e.categoria].nome)}`);
    if (e.stato === 'provvisorio') L.push('STATUS:TENTATIVE');
    L.push('TRANSP:TRANSPARENT', 'END:VEVENT');
  }
  L.push('END:VCALENDAR');
  return L.map(fold).join('\r\n') + '\r\n';
}

// ---- build ----
const { testo, demo } = await leggiCSV();
const { eventi, avvisi } = rowsToEvents(parseCSV(testo));
annotaConflitti(eventi);

await rm(dist, { recursive: true, force: true });
await mkdir(path.join(dist, 'ics'), { recursive: true });
await cp(path.join(root, 'site'), dist, { recursive: true });

await writeFile(path.join(dist, 'eventi.json'), JSON.stringify({
  aggiornato: new Date().toISOString(), demo, formUrl: FORM_URL, siteUrl: SITE_URL, eventi,
}));
await writeFile(path.join(dist, 'calendario.ics'), ics(eventi, 'Calendario Studenti Decio'));
for (const c of CLASSI) {
  const sel = eventi.filter((e) => !e.classi.length || e.classi.includes(c) || CATEGORIE[e.categoria].chiusura);
  await writeFile(path.join(dist, 'ics', `${c}.ics`), ics(sel, `Calendario Studenti Decio - ${c}`));
}

const nConfl = eventi.filter((e) => e.conflitti.length).length;
console.log(`${eventi.length} eventi, ${nConfl} con sovrapposizioni${demo ? ' (dati di esempio)' : ''}.`);
for (const e of eventi.filter((x) => x.conflitti.length)) {
  console.log(`::warning::Sovrapposizione: ${e.data} "${e.titolo}" con ${e.conflitti.map((c) => eventi.find((x) => x.id === c.con).titolo).join(', ')}`);
}
for (const a of avvisi) console.log(`::warning::${a}`);
