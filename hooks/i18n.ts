// Testi dell'interfaccia del pannello. Per aggiungere una lingua: una voce in TESTI e i suoi nomi in NOMI.

const it = {
  comando: 'Apre il pannello strumenti',
  titolo: 'Strumenti',
  aperto: 'Pannello strumenti aperto.',
  letturaFallita: (err: string) => `strumenti: lettura cartelle fallita: ${err}`,
  jsonNonValido: (file: string) => `${file} non è JSON valido: non scrivo nulla`,
  jsonInterruttori: (file: string) => `${file} non è JSON valido: interruttori disattivati`,
  scritturaRifiutata: (err: string) => `Scrittura rifiutata: ${err}`,
  salvato: 'Salvato. Vale dalla prossima sessione.',
  traduzioneFallita: (motivo: string) => `strumenti: traduzione delle descrizioni non riuscita (${motivo})`,
  tradotte: (n: number, entrata: number, uscita: number) =>
    `strumenti: ${n} descrizioni tradotte (${entrata} token in entrata, ${uscita} in uscita)`,
  cerca: 'Cerca',
  segnaposto: 'nome o descrizione…',
  filtra: 'filtra',
  nessunRisultato: 'Nessun risultato',
  domanda: (accendi: boolean, plugin: boolean, id: string) =>
    `${accendi ? 'Accendere' : 'Spegnere'} ${plugin ? 'il plugin' : 'il connettore'} ${id} in questo progetto?`,
  scrive: (file: string) => `Scrive ${file}. Vale dalla prossima sessione.`,
  conferma: 'Conferma',
  annulla: 'Annulla',
  gruppi: { skill: 'SKILL', plugin: 'PLUGIN', mcp: 'CONNETTORI', comandi: 'COMANDI', consigli: 'CONSIGLIATE PER TE' },
  perFunzione: 'Per funzione',
  perPlugin: 'Per plugin',
  // Elenco fisso scelto da Haiku; l'ultima è il ripiego per tutto il resto.
  categorie: ['Documenti e ufficio', 'Siti web', 'Sviluppo', 'Design', 'Dati', 'Marketing e SEO', 'Produttività', 'Altro'],
  capendo: 'Sto capendo su cosa lavori…',
  tiVedo: (voci: string) => `Ti vedo lavorare su: ${voci}`,
  nonCapito: 'Non ho ancora capito su cosa lavori.',
  correggi: 'correggi',
  profiloAggiornato: (entrata: number, uscita: number) =>
    `strumenti: profilo aggiornato (${entrata} token in entrata, ${uscita} in uscita)`,
  profiloFallito: (motivo: string) => `strumenti: profilo non aggiornato (${motivo})`,
  modelloProfilo: [
    '# Profilo per /toolbox (facoltativo)',
    '',
    '<!--',
    'Il pannello ricava il profilo da solo. Qui puoi aggiungere o correggere:',
    'le voci scritte qui vengono prima di quelle automatiche, e "Non mi interessa"',
    'toglie anche le voci automatiche che contengono quelle parole.',
    'Una voce per riga, in un elenco puntato o separate da virgole.',
    'Per spegnere il profilo automatico (niente invii a Haiku per il profilo)',
    'scrivi su una riga a sé, fuori da questo commento:  automatico: no',
    '-->',
    '',
    '## Di cosa mi occupo',
    '',
    '',
    '## Strumenti e file che uso spesso',
    '',
    '',
    '## Non mi interessa',
    '',
  ].join('\n'),
  consigliInCorso: 'Cerco consigli nei marketplace configurati…',
  nessunConsiglio: 'Nessuno strumento adatto nei marketplace configurati.',
  consigliErrore: 'Consigli non disponibili: riprovo alla prossima apertura.',
  consigliFalliti: (motivo: string) => `strumenti: consigli non aggiornati (${motivo})`,
  consigliAggiornati: (n: number, entrata: number, uscita: number) =>
    `strumenti: ${n} consigli aggiornati (${entrata} token in entrata, ${uscita} in uscita)`,
  illeggibile: 'risposta illeggibile',
  perche: 'Perché te lo consiglio',
  installa: 'Installa',
  nonMiInteressa: 'Non mi interessa',
  domandaInstalla: (nome: string, key: string) => `Installare ${nome} (${key}) per il tuo utente?`,
  esegue: (key: string) => `Esegue: claude plugin install ${key}. Vale dalla prossima sessione.`,
  installazioneInCorso: (nome: string) => `Installo ${nome}…`,
  installato: (nome: string) => `${nome} installato. Vale dalla prossima sessione.`,
  installazioneFallita: (motivo: string) => `Installazione non riuscita: ${motivo}`,
  attive: 'attive',
  attivi: 'attivi',
  tipi: { progetto: 'Progetto', globale: 'Globali', plugin: 'Da plugin' },
  usa: 'Usa',
  attivaPlugin: 'Attiva plugin',
  disattivaPlugin: 'Disattiva plugin',
  tutteLeSkill: (accendi: boolean) =>
    `${accendi ? 'Accende' : 'Spegne'} tutte le skill di questo plugin dalla prossima sessione.`,
  dopo: (acceso: boolean) => ` → ${acceso ? 'acceso' : 'spento'} dalla prossima sessione`,
  spegni: 'Spegni qui',
  accendi: 'Accendi qui',
  bloccatoDopo: ' · bloccato qui dalla prossima sessione',
  bloccatoQui: 'bloccato qui',
  blocca: 'Blocca qui',
  sblocca: 'Sblocca qui',
  stati: {
    enabled: 'attivo', disabled: 'spento', failed: 'errore',
    connected: 'collegato', pending: 'in attesa', 'needs-auth': 'serve accesso',
  } as Record<string, string>,
}

export type Testi = typeof it

const en: Testi = {
  comando: 'Opens the tools panel',
  titolo: 'Tools',
  aperto: 'Tools panel opened.',
  letturaFallita: err => `strumenti: reading folders failed: ${err}`,
  jsonNonValido: file => `${file} is not valid JSON: nothing written`,
  jsonInterruttori: file => `${file} is not valid JSON: switches disabled`,
  scritturaRifiutata: err => `Write refused: ${err}`,
  salvato: 'Saved. Takes effect from the next session.',
  traduzioneFallita: motivo => `strumenti: translating descriptions failed (${motivo})`,
  tradotte: (n, entrata, uscita) => `strumenti: ${n} descriptions translated (${entrata} input tokens, ${uscita} output)`,
  cerca: 'Search',
  segnaposto: 'name or description…',
  filtra: 'filter',
  nessunRisultato: 'No results',
  domanda: (accendi, plugin, id) =>
    `${accendi ? 'Turn on' : 'Turn off'} ${plugin ? 'plugin' : 'connector'} ${id} in this project?`,
  scrive: file => `Writes ${file}. Takes effect from the next session.`,
  conferma: 'Confirm',
  annulla: 'Cancel',
  gruppi: { skill: 'SKILLS', plugin: 'PLUGINS', mcp: 'CONNECTORS', comandi: 'COMMANDS', consigli: 'RECOMMENDED FOR YOU' },
  perFunzione: 'By function',
  perPlugin: 'By plugin',
  categorie: ['Documents and office', 'Websites', 'Development', 'Design', 'Data', 'Marketing and SEO', 'Productivity', 'Other'],
  capendo: 'Working out what you work on…',
  tiVedo: voci => `I see you working on: ${voci}`,
  nonCapito: 'Not sure yet what you work on.',
  correggi: 'correct',
  profiloAggiornato: (entrata, uscita) => `strumenti: profile updated (${entrata} input tokens, ${uscita} output)`,
  profiloFallito: motivo => `strumenti: profile not updated (${motivo})`,
  modelloProfilo: [
    '# Profile for /toolbox (optional)',
    '',
    '<!--',
    'The panel works out your profile by itself. Here you can add or correct it:',
    'entries written here come before the automatic ones, and "Not interested"',
    'also removes automatic entries containing those words.',
    'One entry per line, as a bulleted list or separated by commas.',
    'To turn off the automatic profile (nothing sent to Haiku for the profile)',
    'write on a line of its own, outside this comment:  automatic: off',
    '-->',
    '',
    '## What I do',
    '',
    '',
    '## Tools and files I use often',
    '',
    '',
    '## Not interested',
    '',
  ].join('\n'),
  consigliInCorso: 'Looking for recommendations in your marketplaces…',
  nessunConsiglio: 'No fitting tools in your configured marketplaces.',
  consigliErrore: 'Recommendations unavailable: retrying next time.',
  consigliFalliti: motivo => `strumenti: recommendations not updated (${motivo})`,
  consigliAggiornati: (n, entrata, uscita) => `strumenti: ${n} recommendations updated (${entrata} input tokens, ${uscita} output)`,
  illeggibile: 'unreadable reply',
  perche: 'Why it is recommended',
  installa: 'Install',
  nonMiInteressa: 'Not interested',
  domandaInstalla: (nome, key) => `Install ${nome} (${key}) for your user?`,
  esegue: key => `Runs: claude plugin install ${key}. Takes effect from the next session.`,
  installazioneInCorso: nome => `Installing ${nome}…`,
  installato: nome => `${nome} installed. Takes effect from the next session.`,
  installazioneFallita: motivo => `Install failed: ${motivo}`,
  attive: 'active',
  attivi: 'active',
  tipi: { progetto: 'Project', globale: 'Global', plugin: 'From plugins' },
  usa: 'Use',
  attivaPlugin: 'Turn on plugin',
  disattivaPlugin: 'Turn off plugin',
  tutteLeSkill: accendi => `Turns ${accendi ? 'on' : 'off'} every skill of this plugin from the next session.`,
  dopo: acceso => ` → ${acceso ? 'on' : 'off'} from the next session`,
  spegni: 'Turn off here',
  accendi: 'Turn on here',
  bloccatoDopo: ' · blocked here from the next session',
  bloccatoQui: 'blocked here',
  blocca: 'Block here',
  sblocca: 'Unblock here',
  stati: {
    enabled: 'on', disabled: 'off', failed: 'error',
    connected: 'connected', pending: 'pending', 'needs-auth': 'needs sign-in',
  },
}

export const TESTI = { it, en }
export type Lingua = keyof typeof TESTI

/** Nomi con cui una lingua può comparire nell'impostazione "language" (oltre al codice). */
const NOMI: Record<Lingua, string[]> = {
  it: ['italian', 'italiano'],
  en: ['english', 'inglese'],
}

/** "it", "it-IT", "Italian", "italiano" → 'it'; non riconosciuta → undefined. */
export function riconosci(valore: string): Lingua | undefined {
  const v = valore.trim().toLowerCase()
  const codice = v.split(/[-_.]/)[0] ?? ''
  return (Object.keys(TESTI) as Lingua[]).find(l => l === codice || NOMI[l].includes(v))
}

/** Prima l'impostazione "language", poi la lingua del sistema, altrimenti inglese. */
export function scegliLingua(impostazione: unknown, sistema: string | undefined): Lingua {
  if (typeof impostazione === 'string' && impostazione.trim()) return riconosci(impostazione) ?? 'en'
  return (sistema && riconosci(sistema)) || 'en'
}
