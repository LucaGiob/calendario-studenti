// Configurazione del calendario: classi, categorie, orari e festività.
// È l'unico file da toccare quando cambiano le classi o l'orario della scuola.

export const CLASSI = [
  // Artistico
  '1AA', '1BA', '2AA', '2BA', '3AA', '4AA', '5AA', '3BA', '4BA', '5BA',
  // Classico
  '1AC', '2AC', '3AC', '4AC', '5AC',
  // Scientifico
  '1AS', '2AS', '3AS', '4AS', '5AS', '5CS',
  '1BS', '1DS', '2BS', '2DS', '3BS', '3DS', '4BS', '4DS', '5BS', '5DS',
  '1ES', '2ES', '3ES', '4ES', '5ES',
];

// Parole che si possono scrivere nella colonna "Classi" al posto dell'elenco.
const anno = (n) => CLASSI.filter((c) => c[0] === String(n));
const scuola = (l) => CLASSI.filter((c) => c[2] === l);
export const GRUPPI = {
  tutte: CLASSI,
  'tutta la scuola': CLASSI,
  istituto: CLASSI,
  prime: anno(1),
  seconde: anno(2),
  terze: anno(3),
  quarte: anno(4),
  quinte: anno(5),
  biennio: [...anno(1), ...anno(2)],
  triennio: [...anno(3), ...anno(4), ...anno(5)],
  artistico: scuola('A'),
  classico: scuola('C'),
  scientifico: scuola('S'),
};

// Chiave = valore da scrivere nella colonna "Categoria" (maiuscole e accenti non contano).
export const CATEGORIE = {
  'giornata a tema': { nome: 'Giornate a tema', colore: '#14357A', sfondo: '#E3EAF7' },
  assemblea: { nome: 'Assemblee', colore: '#1F7A4D', sfondo: '#DFF0E6' },
  uscita: { nome: 'Uscite e viaggi', colore: '#B5531B', sfondo: '#FBE9DC' },
  incontro: { nome: 'Incontri e progetti', colore: '#6A4C9C', sfondo: '#ECE5F5' },
  'evento studenti': { nome: 'Eventi studenti', colore: '#5F6670', sfondo: '#ECEDEF' },
  chiusura: { nome: 'Scuola chiusa', colore: '#5A6478', sfondo: '#EFEBE1', chiusura: true },
  altro: { nome: 'Altro', colore: '#3D4A60', sfondo: '#E9E6DF' },
};
export const SINONIMI_CATEGORIE = {
  'giornate a tema': 'giornata a tema', gat: 'giornata a tema',
  assemblee: 'assemblea',
  uscite: 'uscita', 'uscita didattica': 'uscita', viaggio: 'uscita', 'viaggio di istruzione': 'uscita', gita: 'uscita',
  incontri: 'incontro', progetto: 'incontro', orientamento: 'incontro', spettacolo: 'incontro',
  evento: 'evento studenti', festa: 'evento studenti', torneo: 'evento studenti',
  vacanza: 'chiusura', vacanze: 'chiusura', festivita: 'chiusura', chiuso: 'chiusura',
};

// Orario usato quando un evento non ha inizio o fine.
export const ORARIO = { inizio: '08:00', fine: '14:00' };

// Luoghi che non contano per le sovrapposizioni (ci possono stare più eventi insieme).
export const LUOGHI_CONDIVISIBILI = ['', 'in classe', 'aula', 'classe', 'online', 'fuori sede', 'varie', 'da definire'];

// Festività nazionali fisse (MM-GG). Pasquetta è calcolata in logic.js.
export const FESTIVITA = {
  '01-01': 'Capodanno', '01-06': 'Epifania', '04-25': 'Liberazione', '05-01': 'Festa del lavoro',
  '06-02': 'Festa della Repubblica', '08-15': 'Ferragosto', '11-01': 'Ognissanti',
  '12-08': 'Immacolata', '12-25': 'Natale', '12-26': 'Santo Stefano',
};
