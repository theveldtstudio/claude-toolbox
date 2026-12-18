// Consigli: candidati dai marketplace configurati, richiesta al modello, lettura della risposta, cache giornaliera.

import type { Consiglio, Profilo } from '../types'

export type Candidato = { key: string; nome: string; descr: string; categoria: string }
/** Cache su disco, per lingua: cartella del progetto → consigli di quel progetto. */
export type CacheConsigli = Record<string, { ora: number; firma: string; voci: Consiglio[] }>

export const MAX_CONSIGLI = 8
const GIORNO = 24 * 60 * 60 * 1000
const NOME_LINGUA: Record<string, string> = { it: 'Italian', en: 'English' }
// Il nome finisce in una riga di comando (cmd /c su Windows): solo caratteri sicuri.
export const CHIAVE = /^[\w.-]+@[\w.-]+$/

/** Plugin dei marketplace non installati, non nascosti e che non toccano "Non mi interessa". */
export function candidati(
  marketplaces: { nome: string; testo: string }[],
  installati: Set<string>,
  evita: string[],
  nascosti: string[],
): Candidato[] {
  const no = evita.map(e => e.toLowerCase())
  const out: Candidato[] = []
  for (const m of marketplaces) {
    let plugins: unknown
    try {
      plugins = JSON.parse(m.testo).plugins
    } catch {
      continue // marketplace illeggibile: lo salto
    }
    if (!Array.isArray(plugins)) continue
    for (const p of plugins) {
      const nome = typeof p?.name === 'string' ? p.name : ''
      const key = `${nome}@${m.nome}`
      const descr = typeof p?.description === 'string' ? p.description : ''
      const testo = `${nome} ${descr}`.toLowerCase()
      if (!CHIAVE.test(key) || installati.has(nome) || nascosti.includes(key) || out.some(c => c.key === key)) continue
      if (no.some(e => testo.includes(e))) continue
      out.push({ key, nome, descr, categoria: typeof p?.category === 'string' ? p.category : '' })
    }
  }
  return out
}

export function richiesta(lingua: string, profilo: Profilo | null, progetto: string, cands: Candidato[], nascosti: string[] = []): string {
  const elenco = cands.map(c => `${c.key} | ${c.categoria} | ${c.descr.slice(0, 150).replace(/\s+/g, ' ')}`).join('\n')
  return [
    `Pick at most ${MAX_CONSIGLI} Claude Code plugins from the list below that would help this person, most relevant first.`,
    'Pick only ones that clearly fit their work or the open project; fewer is better than generic picks. None fit → [].',
    `Write in ${NOME_LINGUA[lingua] ?? lingua}: "cosa" = what it does, "perche" = why it fits them; one short line each, at most 90 characters.`,
    'Reply with JSON only: [{"id": "<id from the list>", "cosa": "...", "perche": "..."}]',
    '',
    `Their work: ${profilo?.lavoro.join(', ') || '(not given)'}`,
    `Tools and files they use: ${profilo?.strumenti.join(', ') || '(not given)'}`,
    `Not interested in: ${profilo?.evita.join(', ') || '(nothing)'}`,
    `They dismissed these suggestions, so avoid similar ones: ${nascosti.join(', ') || '(none)'}`,
    `Open project: ${progetto}`,
    '',
    'id | category | description',
    elenco,
  ].join('\n')
}

/** Consigli dalla risposta del modello: solo id della lista, senza doppioni, al massimo 8; illeggibile → null. */
export function leggiConsigli(testo: string, cands: Candidato[]): Consiglio[] | null {
  const inizio = testo.indexOf('[')
  const fine = testo.lastIndexOf(']')
  if (inizio < 0 || fine <= inizio) return null
  let dati: unknown
  try {
    dati = JSON.parse(testo.slice(inizio, fine + 1))
  } catch {
    return null
  }
  if (!Array.isArray(dati)) return null
  const out: Consiglio[] = []
  for (const d of dati) {
    const c = cands.find(x => x.key === d?.id)
    if (!c || out.some(o => o.key === c.key) || typeof d.perche !== 'string') continue
    const cosa = typeof d.cosa === 'string' && d.cosa.trim() ? d.cosa.trim() : c.descr
    out.push({ key: c.key, nome: c.nome, categoria: c.categoria, cosa: cosa.split('\n')[0] ?? '', perche: d.perche.trim().split('\n')[0] ?? '' })
    if (out.length === MAX_CONSIGLI) break
  }
  return out
}

/** Da rifare se il progetto non ha consigli, se sono di più di un giorno fa o se il profilo è cambiato. */
export function daAggiornare(cache: CacheConsigli, progetto: string, firma: string, ora: number): boolean {
  const c = cache[progetto]
  return !c || c.firma !== firma || ora - c.ora >= GIORNO
}

export function leggiJson<T>(testo: string | undefined, vuoto: T): T {
  if (!testo) return vuoto
  try {
    const v = JSON.parse(testo)
    return v && typeof v === 'object' && Array.isArray(v) === Array.isArray(vuoto) ? v : vuoto
  } catch {
    return vuoto
  }
}
