# Calendario Studenti Decio

Calendario degli eventi della scuola, consultabile da studenti e docenti, con il controllo automatico delle sovrapposizioni tra eventi.

Progetto di Luca Giobini. Tutti i diritti riservati (vedi [LICENSE](LICENSE)).

## Come funziona

```
Foglio Google  ──(CSV pubblicato)──►  GitHub Actions, ogni ora  ──►  GitHub Pages
 (lo modificano                        legge il foglio, controlla       sito + eventi.json
  i rappresentanti)                    le sovrapposizioni, genera       + calendari .ics
                                       il sito
```

- Gli eventi stanno in un foglio Google. Chi ha il permesso di modifica sul foglio aggiorna il calendario, senza toccare il codice.
- Ogni ora (e a ogni modifica del codice) l'azione **Pubblica il calendario** rilegge il foglio e ripubblica il sito.
- Se il foglio non è raggiungibile, l'azione si ferma e resta online l'ultima versione buona.
- Finché il foglio non è collegato, il sito mostra i dati di esempio di `data/esempio.csv`, con un avviso giallo in alto.

## Il foglio

Prima riga con queste intestazioni (maiuscole e accenti non contano, l'ordine è libero):

| Colonna | Obbligatoria | Esempio | Note |
| --- | --- | --- | --- |
| Data | sì | 30/11/2026 | anche 2026-11-30 |
| Data fine | | 17/01/2027 | solo per eventi di più giorni |
| Inizio | | 9:00 | vuoto = tutta la mattina |
| Fine | | 11:00 | |
| Titolo | sì | Giornata a tema | |
| Categoria | | Giornata a tema | Giornata a tema, Assemblea, Uscita, Incontro, Evento studenti, Chiusura, Altro |
| Classi | | 3AS 3BS | classi separate da spazi o virgole, oppure: tutte, prime … quinte, biennio, triennio, artistico, classico, scientifico; si possono combinare (es. "quinte, 4AC") |
| Luogo | | Teatro Crystal | |
| Stato | | Confermato | Confermato (vuoto), Provvisorio, Annullato |
| Note | | | compaiono nel dettaglio dell'evento |

- **Chiusura** serve per vacanze e giorni senza lezione: colora i giorni e non conta per le sovrapposizioni. Le festività nazionali sono già inserite.
- Un evento **senza classi** compare a tutti (es. una festa aperta a chi vuole).
- Gli eventi **annullati** restano visibili, barrati, e non contano per le sovrapposizioni.
- Il foglio pubblicato è leggibile da chiunque abbia il link: niente nomi di studenti o numeri di telefono.

### Sovrapposizioni

Due eventi si sovrappongono se gli orari si incrociano **e** hanno almeno una classe in comune **oppure** lo stesso luogo. Non contano come luogo occupato: "in classe", "aula", "online", "fuori sede", "varie", "da definire" (elenco in `site/config.js`). Senza ora di fine un evento occupa tutta la mattina (8:00-14:00).

Le sovrapposizioni compaiono in rosso nel sito e come avvisi nel registro dell'azione (scheda Actions).

## Messa in funzione

1. **Pages**: Settings → Pages → Build and deployment → Source: **GitHub Actions**.
2. **Foglio**: nel foglio Google, File → Condividi → Pubblica sul web → scegli il foglio degli eventi e **Valori separati da virgola (.csv)** → Pubblica. Copia il link.
3. **Variabili**: Settings → Secrets and variables → Actions → scheda **Variables** → New repository variable:
   - `SHEET_CSV_URL`: il link del punto 2 (obbligatoria);
   - `FORM_URL`: il link del modulo Google "Proponi un evento" (facoltativa: se c'è, compare il pulsante);
   - `SITE_URL`: l'indirizzo del sito (facoltativa).
4. **Primo aggiornamento**: Actions → Pubblica il calendario → Run workflow.

Per aggiornare subito dopo una modifica al foglio: Actions → Pubblica il calendario → Run workflow. Altrimenti si aggiorna da solo entro un'ora.

## Calendari da iscrivere

Il pulsante "Aggiungi al tuo calendario" dà i link per iPhone/Mac, Google Calendar e altre app:

- `calendario.ics`: tutta la scuola;
- `ics/3AS.ics` (una per classe): eventi della classe, eventi senza classi e chiusure.

Le app di calendario ricaricano questi file da sole (Google Calendar può metterci alcune ore).

## Modifiche frequenti

- **Classi nuove a settembre**: elenco `CLASSI` in `site/config.js`.
- **Categorie e colori**: `CATEGORIE` in `site/config.js`.
- **Orario delle lezioni** usato quando manca l'ora: `ORARIO` in `site/config.js`.

## Sviluppo

Nessuna dipendenza: serve solo Node 22.

```sh
npm test        # test della logica (lettura del foglio, classi, sovrapposizioni)
npm run build   # genera dist/ con i dati di esempio
SHEET_CSV_URL="https://…" npm run build   # con il foglio vero
```

Poi si può aprire `dist/` con un qualsiasi server statico (es. `npx serve dist`).

Struttura:

- `site/` sito statico: `index.html`, `style.css`, `app.js`, `logic.js` (logica condivisa con la build), `config.js`, font in `site/fonts/` (Inter e Bricolage Grotesque, licenza SIL OFL 1.1);
- `scripts/build.mjs` legge il foglio e genera `dist/`;
- `data/esempio.csv` dati di esempio;
- `test/` test della logica;
- `.github/workflows/pubblica.yml` build e pubblicazione.

Grafica: linea "Lago" dei Rappresentanti d'Istituto 2026/2027 (blu `#14357A`, verde `#1F7A4D`, azzurro `#BFE3F2`, carta `#F5F2EA`, inchiostro `#10203A`; titoli in Bricolage Grotesque, testi in Inter).
