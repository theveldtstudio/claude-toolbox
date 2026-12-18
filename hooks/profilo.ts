// Profilo per i consigli: ricavato in automatico (nomi e statistiche d'uso), corretto dal file facoltativo scritto a mano.

import type { Profilo } from '../types'

/** Titoli di sezione riconosciuti, in italiano e in inglese. */
const SEZIONI: Record<keyof Profilo, RegExp> = {
  lavoro: /^(lavoro|di cosa|work|what i do)/i,
  strumenti: /^(strumenti|file|tools|files)/i,
  evita: /^(evita|non mi|avoid|not interested)/i,
}

/** Legge il profilo: voci separate da righe, elenchi puntati o virgole; commenti e righe vuote ignorati. Vuoto → null. */
export function leggiProfilo(testo: string | undefined): Profilo | null {
  if (!testo) return null
  const p: Profilo = { lavoro: [], strumenti: [], evita: [] }
  let sezione: keyof Profilo | undefined
  for (const riga of testo.replace(/<!--[\s\S]*?-->/g, '').split(/\r?\n/)) {
    const titolo = riga.match(/^#{2,}\s*(.+)/)
    if (titolo) {
      sezione = (Object.keys(SEZIONI) as (keyof Profilo)[]).find(k => SEZIONI[k].test(titolo[1]?.trim() ?? ''))
      continue
    }
    if (!sezione || riga.startsWith('#') || /^\s*automatic[oa]?\s*:/i.test(riga)) continue // l'interruttore non è una voce
    for (const voce of riga.replace(/^\s*[-*]\s*/, '').split(',')) {
      const v = voce.trim()
      if (v && !p[sezione].includes(v)) p[sezione].push(v)
    }
  }
  return p.lavoro.length + p.strumenti.length + p.evita.length ? p : null
}

/** Una riga "automatico: no" (o "automatic: off") fuori dai commenti spegne il profilo automatico. */
export function profiloAutoSpento(testo: string | undefined): boolean {
  return /^\s*automatic[oa]?\s*:\s*(no|off)\s*$/im.test((testo ?? '').replace(/<!--[\s\S]*?-->/g, ''))
}

const SETTIMANA =7 * 24 * 60 * 60 * 1000
const NOME_LINGUA: Record<string, string> = { it: 'Italian', en: 'English' }

export type Uso = { skill: [string, number][]; plugin: [string, number][]; progetti: string[] }
export type Progetto = { nome: string; file: string[]; claudeMd?: string }
/** Cache del profilo automatico: quando, da quali strumenti installati, e il risultato. */
export type CacheProfilo = { ora: number; nomi: string[]; profilo: Profilo }

/** Da ~/.claude.json prende solo i conteggi d'uso di skill e plugin e le cartelle dei progetti; il resto si scarta. */
export function estraiUso(testo: string | undefined): Uso {
  let d: Record<string, unknown> = {}
  try {
    d = JSON.parse(testo ?? '{}') ?? {}
  } catch {} // file illeggibile: nessuna statistica
  const conti = (v: unknown): [string, number][] =>
    Object.entries((v && typeof v === 'object' ? v : {}) as Record<string, { usageCount?: unknown }>)
      .map(([n, u]): [string, number] => [n, typeof u?.usageCount === 'number' ? u.usageCount : 0])
      .filter(([, c]) => c > 0)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 15)
  const progetti = d.projects && typeof d.projects === 'object' ? Object.keys(d.projects) : []
  return { skill: conti(d.skillUsage), plugin: conti(d.pluginUsage), progetti }
}

/** Progetti usati di recente: la cartella di ~/.claude/projects con lo stesso nome codificato, la più recente prima. */
export function progettiRecenti(percorsi: string[], cartelle: { name: string; mtimeMs: number }[], n = 8): string[] {
  const quando = new Map(cartelle.map(c => [c.name.toLowerCase(), c.mtimeMs]))
  return percorsi
    .map(p => p.replace(/\\/g, '/'))
    .filter(p => !/\/\.claude/.test(p)) // sessioni interne di strumenti (es. claude-mem), non progetti
    .map(p => ({ p, t: quando.get(p.replace(/[^a-zA-Z0-9]/g, '-').toLowerCase()) }))
    .filter((x): x is { p: string; t: number } => x.t !== undefined)
    .sort((a, b) => b.t - a.t)
    .slice(0, n)
    .map(x => x.p)
}

export function richiestaProfilo(lingua: string, dati: {
  installati: string[]; uso: Uso; progetti: Progetto[]; claudeMd?: string
}): string {
  const conti = (l: [string, number][]) => l.map(([n, c]) => `${n} (${c})`).join(', ') || '(none)'
  return [
    'From the facts below, describe in short keywords what this person works on and with which tools or file types.',
    `Write the keywords in ${NOME_LINGUA[lingua] ?? lingua}; keep product names as they are. At most 8 per list, most important first.`,
    'Leave out generic things (coding, files, Claude) and anything you are not fairly sure of.',
    'Reply with JSON only: {"lavoro": ["..."], "strumenti": ["..."]}',
    '',
    `Installed skills and plugins: ${dati.installati.join(', ') || '(none)'}`,
    `Most used skills (times): ${conti(dati.uso.skill)}`,
    `Most used plugins (times): ${conti(dati.uso.plugin)}`,
    ...(dati.claudeMd ? ['Global CLAUDE.md (start):', dati.claudeMd] : []),
    'Recent projects:',
    ...dati.progetti.map(p => [
      `- ${p.nome}: files ${p.file.join(', ') || '(none)'}`,
      ...(p.claudeMd ? [`  CLAUDE.md (start): ${p.claudeMd.replace(/\s+/g, ' ')}`] : []),
    ].join('\n')),
  ].join('\n')
}

/** Profilo dalla risposta del modello; illeggibile o vuoto → null. */
export function leggiProfiloAuto(testo: string): Profilo | null {
  const inizio = testo.indexOf('{')
  const fine = testo.lastIndexOf('}')
  if (inizio < 0 || fine <= inizio) return null
  try {
    const d = JSON.parse(testo.slice(inizio, fine + 1))
    const lista = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && !!x.trim()).map(x => x.trim()).slice(0, 8) : [])
    const p = { lavoro: lista(d?.lavoro), strumenti: lista(d?.strumenti), evita: [] }
    return p.lavoro.length + p.strumenti.length ? p : null
  } catch {
    return null
  }
}

/** Strumenti cambiati molto: almeno 5 nomi aggiunti o tolti, o un quinto del totale. */
export function cambiatiMolto(prima: string[], dopo: string[]): boolean {
  const a = new Set(prima)
  const b = new Set(dopo)
  const diversi = [...a].filter(x => !b.has(x)).length + [...b].filter(x => !a.has(x)).length
  return diversi >= Math.max(5, Math.ceil(a.size / 5))
}

export function daRifareProfilo(cache: Partial<CacheProfilo>, nomi: string[], ora: number): boolean {
  return !cache.profilo || !cache.nomi || typeof cache.ora !== 'number' || ora - cache.ora >= SETTIMANA || cambiatiMolto(cache.nomi, nomi)
}

/** Il file scritto a mano viene prima e corregge: "Non mi interessa" toglie anche le voci automatiche che lo contengono. */
export function unisci(auto: Profilo | null, manuale: Profilo | null): Profilo | null {
  if (!auto && !manuale) return null
  const evita = manuale?.evita ?? []
  const via = (v: string) => evita.some(e => v.toLowerCase().includes(e.toLowerCase()))
  const insieme = (m: string[] = [], a: string[] = []) => {
    const out: string[] = []
    for (const v of [...m, ...a.filter(x => !via(x))]) if (!out.some(o => o.toLowerCase() === v.toLowerCase())) out.push(v)
    return out
  }
  return { lavoro: insieme(manuale?.lavoro, auto?.lavoro), strumenti: insieme(manuale?.strumenti, auto?.strumenti), evita }
}
