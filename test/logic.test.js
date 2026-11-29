import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseCSV, parseDate, parseTime, parseClassi, rowsToEvents, annotaConflitti, confronta, festivita } from '../site/logic.js';
import { CLASSI } from '../site/config.js';

test('CSV con virgolette, a capo e punto e virgola', () => {
  assert.deepEqual(parseCSV('a,b\n"x, y","riga\nnuova"\n'), [['a', 'b'], ['x, y', 'riga\nnuova']]);
  assert.deepEqual(parseCSV('a;b\r\n1;2\r\n'), [['a', 'b'], ['1', '2']]);
  assert.deepEqual(parseCSV('﻿a,b\n"c ""d""",e'), [['a', 'b'], ['c "d"', 'e']]);
});

test('date e orari', () => {
  assert.equal(parseDate('30/11/2026'), '2026-11-30');
  assert.equal(parseDate('3/1/27'), '2027-01-03');
  assert.equal(parseDate('2026-12-08'), '2026-12-08');
  assert.equal(parseDate('31/02/2027'), null);
  assert.equal(parseTime('9'), '09:00');
  assert.equal(parseTime('9.30'), '09:30');
  assert.equal(parseTime('10:15:00'), '10:15');
  assert.equal(parseTime('25:00'), null);
});

test('classi e gruppi', () => {
  assert.deepEqual(parseClassi('3as, 3BS').classi, ['3AS', '3BS']);
  assert.equal(parseClassi('quinte').classi.length, 8);
  assert.equal(parseClassi('tutte').classi.length, CLASSI.length);
  assert.equal(parseClassi('tutta la scuola').classi.length, CLASSI.length);
  const r = parseClassi('prime e 4AC, 9ZZ');
  assert.ok(r.classi.includes('4AC') && r.classi.includes('1ES'));
  assert.deepEqual(r.sconosciute, ['9zz']);
  assert.deepEqual(parseClassi('classico').classi, ['1AC', '2AC', '3AC', '4AC', '5AC']);
});

const csv = `Data,Data fine,Inizio,Fine,Titolo,Categoria,Classi,Luogo,Stato,Note
11/12/2026,,,,Giornata,Giornata a tema,tutte,Teatro Crystal,,
11/12/2026,,09:00,11:00,Orientamento,Orientamento,5AS 5BS,Aula magna,,
11/12/2026,,14:30,16:00,Pomeriggio,Incontro,5AS,,,
12/12/2026,,08:00,10:00,Teatro A,Incontro,1AC,Teatro Crystal,,
12/12/2026,,10:00,12:00,Teatro B,Incontro,2AC,Teatro Crystal,,
12/12/2026,,09:00,11:00,Annullato,Incontro,1AC,,Annullato,
13/12/2026,,9,11,Aula A,Incontro,3AS,in classe,,
13/12/2026,,9,11,Aula B,Incontro,4AS,In classe,,
14/12/2026,16/12/2026,,,Viaggio,Uscita,5AC,Fuori sede,,
15/12/2026,,10,11,Durante viaggio,Incontro,quinte,,Provvisorio,
,,,,,,,,,
xx,,,,Data sbagliata,,,,,
`;

test('righe del foglio', () => {
  const { eventi, avvisi } = rowsToEvents(parseCSV(csv));
  assert.equal(eventi.length, 10);
  assert.ok(avvisi.some((a) => a.includes('Data sbagliata')));
  const o = eventi.find((e) => e.titolo === 'Orientamento');
  assert.equal(o.categoria, 'incontro');
  assert.equal(eventi.find((e) => e.titolo === 'Durante viaggio').stato, 'provvisorio');
});

test('sovrapposizioni', () => {
  const { eventi } = rowsToEvents(parseCSV(csv));
  annotaConflitti(eventi);
  const by = (t) => eventi.find((e) => e.titolo === t);
  // stessa classe, stesso orario
  assert.ok(by('Orientamento').conflitti.some((c) => c.classi.includes('5AS')));
  // il pomeriggio non si sovrappone alla mattina
  assert.equal(by('Pomeriggio').conflitti.length, 0);
  // stesso luogo ma orari consecutivi: nessuna sovrapposizione
  assert.equal(by('Teatro A').conflitti.length, 0);
  // annullato non conta
  assert.equal(by('Annullato').conflitti.length, 0);
  // "in classe" non è un luogo condiviso
  assert.equal(by('Aula A').conflitti.length, 0);
  // viaggio di più giorni
  assert.ok(by('Durante viaggio').conflitti.some((c) => c.classi.includes('5AC')));
});

test('luogo occupato', () => {
  const a = { data: '2026-12-12', dataFine: '2026-12-12', inizio: '09:00', fine: '11:00', classi: ['1AC'], luogo: 'Teatro Crystal', stato: 'confermato', categoria: 'incontro' };
  const b = { ...a, inizio: '10:00', fine: '12:00', classi: ['2AC'], luogo: 'teatro crystal' };
  assert.deepEqual(confronta(a, b), { classi: [], luogo: 'Teatro Crystal' });
});

test('festività', () => {
  assert.equal(festivita('2026-12-08'), 'Immacolata');
  assert.equal(festivita('2027-03-29'), 'Pasquetta');
  assert.equal(festivita('2026-12-09'), null);
});
