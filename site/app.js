import { CLASSI, CATEGORIE } from './config.js';
import { parseClassi, parseTime, confronta, festivita, giorni, isoDate, norm } from './logic.js';

const $ = (s) => document.querySelector(s);
const el = (tag, attrs = {}, ...kids) => {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === 'class') n.className = v;
    else if (k === 'style') n.style.cssText = v;
    else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else n.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat()) if (c != null && c !== false) n.append(c.nodeType ? c : document.createTextNode(c));
  return n;
};
const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* niente */ } },
};

const MESI = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
const GG = ['dom', 'lun', 'mar', 'mer', 'gio', 'ven', 'sab'];
const dataLunga = (iso) => new Date(iso + 'T12:00').toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const oggi = isoDate(new Date());

const WARN = () => {
  const ns = 'http://www.w3.org/2000/svg';
  const s = document.createElementNS(ns, 'svg');
  s.setAttribute('width', '14'); s.setAttribute('height', '14'); s.setAttribute('viewBox', '0 0 24 24');
  s.setAttribute('fill', 'none'); s.setAttribute('stroke', '#A3281C'); s.setAttribute('stroke-width', '2.4');
  s.setAttribute('stroke-linecap', 'round'); s.setAttribute('stroke-linejoin', 'round'); s.setAttribute('aria-hidden', 'true');
  s.classList.add('warn');
  s.innerHTML = '<path d="M12 3 2 21h20L12 3z"/><path d="M12 10v5M12 18h.01"/>';
  return s;
};

const state = {
  eventi: [], byId: new Map(),
  vista: store.get('vista') || (window.innerWidth < 720 ? 'lista' : 'mese'),
  classe: store.get('classe') || '',
  mese: (() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1); })(),
};

const visibile = (e) => !state.classe || !e.classi.length || e.classi.includes(state.classe) || CATEGORIE[e.categoria]?.chiusura;
const cat = (e) => CATEGORIE[e.categoria] || CATEGORIE.altro;
function orario(e) {
  if (e.inizio && e.fine) return `${e.inizio}-${e.fine}`;
  if (e.inizio) return `dalle ${e.inizio}`;
  return e.dataFine !== e.data ? '' : 'tutta la mattina';
}
function classiTesto(e) {
  if (!e.classi.length) return '';
  if (e.classi.length === CLASSI.length) return 'tutte le classi';
  return e.classiTesto && e.classi.length > 6 ? e.classiTesto : e.classi.join(' ');
}
function periodo(e) {
  if (e.dataFine === e.data) return '';
  const a = new Date(e.data + 'T12:00'), b = new Date(e.dataFine + 'T12:00');
  return `dal ${a.getDate()} ${MESI[a.getMonth()]} al ${b.getDate()} ${MESI[b.getMonth()]}`;
}
const info = (e) => [periodo(e), orario(e), e.luogo, classiTesto(e)].filter(Boolean).join(' · ');

// ---------- vista mese ----------
function renderMese() {
  const y = state.mese.getFullYear(), m = state.mese.getMonth();
  const primo = new Date(y, m, 1);
  const start = new Date(primo); start.setDate(1 - ((primo.getDay() + 6) % 7));
  const ultimo = new Date(y, m + 1, 0);
  const end = new Date(ultimo); end.setDate(ultimo.getDate() + (7 - ((ultimo.getDay() + 6) % 7) - 1));

  const perGiorno = new Map();
  for (const e of state.eventi.filter(visibile)) for (const g of giorni(e)) {
    if (!perGiorno.has(g)) perGiorno.set(g, []);
    perGiorno.get(g).push(e);
  }
  const grid = el('div', { class: 'month', role: 'grid', 'aria-label': `${MESI[m]} ${y}` });
  for (const g of ['Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab', 'Dom']) grid.append(el('div', { class: 'dow', role: 'columnheader' }, g));
  for (const d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
    const iso = isoDate(d);
    const evs = perGiorno.get(iso) || [];
    const chiusure = evs.filter((e) => cat(e).chiusura && e.stato !== 'annullato');
    const fest = festivita(iso) || chiusure[0]?.titolo;
    const cls = ['day', d.getMonth() !== m && 'fuori', iso === oggi && 'oggi', fest && 'festa', d.getDay() === 0 && 'dom'].filter(Boolean).join(' ');
    const cell = el('div', { class: cls, role: 'gridcell', 'aria-label': dataLunga(iso) },
      el('span', { class: 'num' }, String(d.getDate())),
      fest ? el('span', { class: 'festa-label' }, fest) : null);
    for (const e of evs) {
      if (cat(e).chiusura) continue;
      const c = cat(e);
      const conf = e.conflitti?.length > 0;
      cell.append(el('button', {
        type: 'button',
        class: ['chip', e.stato === 'provvisorio' && 'prov', e.stato === 'annullato' && 'annul', conf && 'conf'].filter(Boolean).join(' '),
        style: `background:${c.sfondo};color:${c.colore}`,
        onclick: () => apri(e),
        'aria-label': `${e.titolo}${conf ? ', in sovrapposizione' : ''}${e.stato !== 'confermato' ? ', ' + e.stato : ''}`,
      }, el('span', { class: 'dot', style: `background:${c.colore}` }), el('span', { class: 't', style: 'color:#10203A' }, e.titolo), conf ? WARN() : null));
    }
    grid.append(cell);
  }
  return el('div', { class: 'month-box' }, grid);
}

// ---------- vista lista ----------
function voce(e, compatta = false) {
  const c = cat(e);
  const d = new Date(e.data + 'T12:00');
  const conf = e.conflitti?.length > 0;
  const box = el('span', { class: 'datebox', style: `background:${c.sfondo}` },
    el('span', { class: 'w' }, compatta ? MESI[d.getMonth()].slice(0, 3) : GG[d.getDay()]),
    el('span', { class: 'd', style: `color:${c.colore}` }, String(d.getDate())));
  if (compatta) box.prepend(box.lastChild);
  const body = el('span', { class: 'item-body' },
    compatta ? null : el('span', { class: 'item-cat', style: `color:${c.colore}` }, c.nome),
    el('span', { class: 'item-t' }, e.titolo,
      e.stato === 'provvisorio' ? el('span', { class: 'tag tag-prov' }, 'provvisorio') : null,
      e.stato === 'annullato' ? el('span', { class: 'tag tag-annul' }, 'annullato') : null,
      conf ? el('span', { class: 'tag tag-conf' }, 'sovrapposizione') : null),
    el('span', { class: 'item-i' }, info(e)));
  return el('button', {
    type: 'button',
    class: compatta ? '' : ['item', conf && 'conf', e.stato === 'provvisorio' && 'prov'].filter(Boolean).join(' '),
    onclick: () => apri(e),
  }, box, body);
}
function renderLista() {
  const y = state.mese.getFullYear(), m = state.mese.getMonth();
  const da = isoDate(new Date(y, m, 1)), a = isoDate(new Date(y, m + 1, 0));
  const evs = state.eventi.filter((e) => visibile(e) && e.data <= a && e.dataFine >= da && !cat(e).chiusura);
  if (!evs.length) return el('p', { class: 'empty' }, state.classe ? `Nessun evento per la ${state.classe} in questo mese.` : 'Nessun evento in questo mese.');
  const passati = evs.filter((e) => e.dataFine < oggi), futuri = evs.filter((e) => e.dataFine >= oggi);
  const sez = (titolo, lista) => lista.length ? el('section', {}, el('h3', {}, titolo), el('ol', {}, lista.map((e) => el('li', {}, voce(e))))) : null;
  return el('div', { class: 'list' }, sez(passati.length ? 'Da oggi' : 'Eventi', futuri), sez('Già passati', passati));
}

function render() {
  $('#titolo-periodo').textContent = `${cap(MESI[state.mese.getMonth()])} ${state.mese.getFullYear()}`;
  document.querySelectorAll('.seg button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.vista === state.vista)));
  $('#vista').replaceChildren(state.vista === 'mese' ? renderMese() : renderLista());
  const prossimi = state.eventi.filter((e) => visibile(e) && e.dataFine >= oggi && e.stato !== 'annullato' && !cat(e).chiusura).slice(0, 5);
  $('#prossimi').replaceChildren(...(prossimi.length ? prossimi.map((e) => el('li', {}, voce(e, true))) : [el('li', { class: 'muted', style: 'padding:8px 0' }, 'Nessun evento in programma.')]));
}

// ---------- dettaglio ----------
function apri(e) {
  const c = cat(e);
  $('#dlg-cat').textContent = c.nome;
  $('#dlg-cat').style.color = c.colore;
  $('#dlg-titolo').textContent = e.titolo;
  const righe = [
    ['Quando', cap(dataLunga(e.data)) + (e.dataFine !== e.data ? ` - ${dataLunga(e.dataFine)}` : '')],
    ['Orario', orario(e)],
    ['Dove', e.luogo],
    ['Classi', classiTesto(e) || (e.classiTesto || '')],
    ['Stato', e.stato === 'confermato' ? '' : e.stato],
    ['Note', e.note],
  ].filter(([, v]) => v);
  $('#dlg-info').replaceChildren(...righe.flatMap(([k, v]) => [el('dt', {}, k), el('dd', {}, v)]));
  const conf = (e.conflitti || []).map((x) => ({ ...x, ev: state.byId.get(x.con) })).filter((x) => x.ev);
  $('#dlg-conflitti').replaceChildren(conf.length ? el('div', { class: 'esito ko' }, WARN(), el('div', {},
    el('b', {}, 'Si sovrappone con:'),
    el('ul', {}, conf.map((x) => el('li', {}, `${x.ev.titolo} (${orario(x.ev) || 'stesso periodo'})`, x.classi.length ? `: ${x.classi.join(' ')}` : '', x.luogo ? ` · ${x.luogo}` : ''))))) : '');
  $('#dlg-evento').showModal();
}

// ---------- controlla una data ----------
function verifica(ev) {
  ev.preventDefault();
  const f = new FormData(ev.target);
  const data = f.get('data');
  const out = $('#esito');
  const box = (tipo, ...kids) => out.replaceChildren(el('div', { class: `esito ${tipo}` }, tipo === 'ko' ? WARN() : null, el('div', {}, ...kids)));
  if (!data) return box('info', 'Scegli un giorno.');
  const { classi, sconosciute } = parseClassi(f.get('classi'));
  const luogo = String(f.get('luogo') || '').trim();
  if (!classi.length && !luogo) return box('info', 'Indica almeno le classi o il luogo.');
  const inizio = parseTime(f.get('inizio')), fine = parseTime(f.get('fine'));
  const prova = { id: 'prova', titolo: 'prova', data, dataFine: data, inizio, fine, categoria: 'altro', classi, luogo, stato: 'confermato' };
  const hits = state.eventi.map((e) => ({ e, c: confronta(prova, e) })).filter((x) => x.c);
  const avviso = sconosciute.length ? el('p', { style: 'margin:6px 0 0' }, `Non ho riconosciuto: ${sconosciute.join(', ')}.`) : null;
  if (!hits.length) {
    const stessoGiorno = state.eventi.filter((e) => e.stato !== 'annullato' && e.data <= data && e.dataFine >= data && !cat(e).chiusura);
    const fest = festivita(data);
    return box(fest ? 'info' : 'ok', el('b', {}, fest ? `${fest}: la scuola è chiusa.` : 'Nessuna sovrapposizione.'),
      stessoGiorno.length ? el('p', { style: 'margin:6px 0 0' }, `Quel giorno ci sono anche: ${stessoGiorno.map((e) => e.titolo).join(', ')}.`) : null, avviso);
  }
  box('ko', el('b', {}, 'Sovrapposizione.'),
    el('ul', {}, hits.map(({ e, c }) => el('li', {}, `${e.titolo} (${orario(e) || 'stesso periodo'})`, c.classi.length ? `: ${c.classi.length === CLASSI.length ? 'tutte le classi' : c.classi.join(' ')}` : '', c.luogo ? ` · ${c.luogo} occupato` : '', e.stato === 'provvisorio' ? ' · provvisorio' : ''))), avviso);
}

// ---------- iscrizione al calendario ----------
function linkCalendario() {
  const base = new URL('.', location.href);
  const file = $('#iscr-classe').value ? `ics/${$('#iscr-classe').value}.ics` : 'calendario.ics';
  const https = new URL(file, base).href;
  const webcal = https.replace(/^https?:/, 'webcal:');
  $('#iscr-url').value = https;
  $('#iscr-apple').href = webcal;
  $('#iscr-google').href = `https://calendar.google.com/calendar/r?cid=${encodeURIComponent(webcal)}`;
}

// ---------- avvio ----------
function init(dati) {
  state.eventi = dati.eventi || [];
  state.byId = new Map(state.eventi.map((e) => [e.id, e]));
  $('#demo').hidden = !dati.demo;
  if (dati.formUrl) { $('#btn-proponi').href = dati.formUrl; $('#btn-proponi').hidden = false; }
  if (dati.aggiornato) $('#aggiornato').textContent = `Aggiornato il ${new Date(dati.aggiornato).toLocaleString('it-IT', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}.`;

  for (const sel of [$('#classe'), $('#iscr-classe')]) for (const c of CLASSI) sel.append(el('option', { value: c }, c));
  if (!CLASSI.includes(state.classe)) state.classe = '';
  $('#classe').value = state.classe;
  $('#iscr-classe').value = state.classe;

  const luoghi = [...new Set(state.eventi.map((e) => e.luogo).filter(Boolean))].sort((a, b) => norm(a).localeCompare(norm(b)));
  $('#luoghi').replaceChildren(...luoghi.map((l) => el('option', { value: l })));
  $('#legenda').replaceChildren(...Object.entries(CATEGORIE).filter(([k, c]) => !c.chiusura && (k !== 'altro' || state.eventi.some((e) => e.categoria === 'altro')))
    .map(([, c]) => el('span', {}, el('span', { class: 'dot', style: `background:${c.colore}` }), c.nome)));

  $('#classe').addEventListener('change', (e) => { state.classe = e.target.value; store.set('classe', state.classe); $('#iscr-classe').value = state.classe; render(); });
  document.querySelectorAll('.seg button').forEach((b) => b.addEventListener('click', () => { state.vista = b.dataset.vista; store.set('vista', state.vista); render(); }));
  $('#prev').addEventListener('click', () => { state.mese = new Date(state.mese.getFullYear(), state.mese.getMonth() - 1, 1); render(); });
  $('#next').addEventListener('click', () => { state.mese = new Date(state.mese.getFullYear(), state.mese.getMonth() + 1, 1); render(); });
  $('#oggi').addEventListener('click', () => { const d = new Date(); state.mese = new Date(d.getFullYear(), d.getMonth(), 1); render(); });
  $('#verifica').addEventListener('submit', verifica);
  $('#verifica [name=data]').value = oggi;
  $('#btn-iscriviti').addEventListener('click', () => { linkCalendario(); $('#dlg-iscriviti').showModal(); });
  $('#iscr-classe').addEventListener('change', linkCalendario);
  $('#iscr-copia').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText($('#iscr-url').value); $('#iscr-copia').textContent = 'Copiato'; }
    catch { $('#iscr-url').select(); }
  });
  for (const d of document.querySelectorAll('dialog')) d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
  render();
}

fetch('eventi.json', { cache: 'no-cache' })
  .then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })
  .then(init)
  .catch(() => {
    $('#vista').replaceChildren(el('p', { class: 'empty' }, 'Non riesco a caricare gli eventi. Riprova tra poco.'));
  });
