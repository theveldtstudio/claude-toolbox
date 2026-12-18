import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register, RenderChildren } from 'claude-code'

import type { Consiglio, Inventario, Profilo, Skill, Toggle } from '../types'
import type { CacheConsigli } from './consigli'
import { CHIAVE, candidati, daAggiornare, leggiConsigli, leggiJson, richiesta as richiestaConsigli } from './consigli'
import type { Cache } from './descrizioni'
import { aBlocchi, categoria, daTradurre, leggiCache, leggiRisposta, richiesta as richiestaModello, segnaFallite, tradotta } from './descrizioni'
import { TESTI, scegliLingua } from './i18n'
import type { CacheProfilo, Progetto } from './profilo'
import { daRifareProfilo, estraiUso, leggiProfilo, leggiProfiloAuto, profiloAutoSpento, progettiRecenti, richiestaProfilo, unisci } from './profilo'
import { applyToggle, parseSkill, readLocal } from './lib'

const PANE = 'strumenti'
const LOCAL = '.claude/settings.local.json'
const inventario = atom({ plugin: 'pannello-strumenti', key: 'inventario' } as const,
  { skills: [], pluginKeys: {}, pluginDescr: {}, local: { plugins: {}, denied: [] } } as Inventario, { shape: 'inv-2' })
const richiesta = atom({ plugin: 'pannello-strumenti', key: 'richiesta' } as const,
  null as Toggle | null, { shape: 'req-1' })
const filtro = atom({ plugin: 'pannello-strumenti', key: 'filtro' } as const, '', { shape: 'f-1' })
const aperti = atom({ plugin: 'pannello-strumenti', key: 'aperti' } as const, {} as Record<string, boolean>, { shape: 'a-1' })
const lingua = atom({ plugin: 'pannello-strumenti', key: 'lingua' } as const, 'en' as 'it' | 'en', { shape: 'l-1' })
// Traduzioni della lingua scelta, come nel file di cache: id → { originale, traduzione }.
const traduzioni = atom({ plugin: 'pannello-strumenti', key: 'traduzioni' } as const, {} as Cache, { shape: 'tr-1' })
// Profilo unito (automatico + file facoltativo) e se il modello lo sta ricavando adesso.
const profilo = atom({ plugin: 'pannello-strumenti', key: 'profilo' } as const,
  { capendo: false, p: null } as { capendo: boolean; p: Profilo | null }, { shape: 'p-2' })
const consigli = atom({ plugin: 'pannello-strumenti', key: 'consigli' } as const,
  { stato: 'vuoto', voci: [] } as { stato: 'vuoto' | 'inCorso' | 'pronti' | 'errore'; voci: Consiglio[] }, { shape: 'c-1' })
const nascosti = atom({ plugin: 'pannello-strumenti', key: 'nascosti' } as const, [] as string[], { shape: 'n-1' })
const daInstallare = atom({ plugin: 'pannello-strumenti', key: 'daInstallare' } as const, null as Consiglio | null, { shape: 'i-1' })
const vista = atom({ plugin: 'pannello-strumenti', key: 'vista' } as const, 'funzione' as 'funzione' | 'plugin', { shape: 'v-1' })

const leggi = async ($: EngineInterface, file: string) => ((await $.fs.exists(file)) ? await $.fs.read(file) : undefined)

const casa = async ($: EngineInterface) =>
  ((await $.env.get('USERPROFILE')) ?? (await $.env.get('HOME')) ?? '').replace(/\\/g, '/')

const fileVista = async ($: EngineInterface) => `${await casa($)}/.claude/strumenti-cache/vista.txt`

/** L'ultima vista scelta, salvata su disco; di partenza "per funzione". */
async function leggiVista($: EngineInterface): Promise<void> {
  const v = (await leggi($, await fileVista($)))?.trim()
  await update($, vista, () => (v === 'plugin' ? 'plugin' : 'funzione'))
}

async function scegliVista($: EngineInterface, v: 'funzione' | 'plugin'): Promise<void> {
  await update($, vista, () => v)
  await $.fs.write(await fileVista($), v).catch(() => undefined) // senza scrittura vale solo per questa sessione
}

/** Lingua dell'interfaccia: impostazione "language", poi sistema, poi inglese. */
async function decidiLingua($: EngineInterface): Promise<void> {
  const impostazione = await $.settings.read({ key: 'language' })
  // Intl potrebbe mancare nel runtime dei mod: in quel caso resta LANG (assente su Windows).
  const sistema = (typeof Intl === 'undefined' ? '' : Intl.DateTimeFormat().resolvedOptions().locale) || (await $.env.get('LANG'))
  await update($, lingua, () => scegliLingua(impostazione, sistema))
}

/** Le skill di una cartella: ogni sottocartella con un SKILL.md. */
async function skillsIn($: EngineInterface, dir: string, scope: Skill['scope'], prefix = ''): Promise<Skill[]> {
  if (!(await $.fs.exists(dir))) return []
  const out: Skill[] = []
  for (const d of await $.fs.list(dir)) {
    const md = `${dir}/${d.name}/SKILL.md`
    if (d.kind === 'file' || !(await $.fs.exists(md))) continue
    const { name, description } = parseSkill(await $.fs.read(md))
    out.push({ name: prefix + (name ?? d.name), scope, description })
  }
  return out
}

async function carica($: EngineInterface): Promise<void> {
  const home = await casa($)
  const skills = [
    ...(await skillsIn($, `${home}/.claude/skills`, 'globale')),
    ...(await skillsIn($, '.claude/skills', 'progetto')),
  ]
  const pluginKeys: Record<string, string> = {}
  const pluginDescr: Record<string, string> = {}
  const installed = `${home}/.claude/plugins/installed_plugins.json`
  if (await $.fs.exists(installed)) {
    const all: Record<string, { installPath: string }[]> = JSON.parse(await $.fs.read(installed)).plugins ?? {}
    for (const [key, entries] of Object.entries(all)) {
      const name = key.split('@')[0] ?? key
      pluginKeys[name] = key
      const path = entries[0]?.installPath?.replace(/\\/g, '/')
      if (!path) continue
      skills.push(...(await skillsIn($, `${path}/skills`, 'plugin', `${name}:`)))
      const manifesto = `${path}/.claude-plugin/plugin.json`
      if (await $.fs.exists(manifesto)) {
        try {
          pluginDescr[name] = String(JSON.parse(await $.fs.read(manifesto)).description ?? '')
        } catch {} // manifesto illeggibile: nessuna descrizione
      }
    }
  }
  const local = readLocal((await $.fs.exists(LOCAL)) ? await $.fs.read(LOCAL) : undefined)
  await update($, inventario, () => ({ skills, pluginKeys, pluginDescr, local }))
}

let traducendo = false

/** Genera le descrizioni mancanti o cambiate con il modello e le salva nella cache su disco della lingua. */
async function traduci($: EngineInterface): Promise<void> {
  if (traducendo) return
  traducendo = true
  try {
    const lin = await read($, lingua)
    const T = TESTI[lin]
    const file = `${await casa($)}/.claude/strumenti-cache/descrizioni-${lin}.json`
    let cache = leggiCache((await $.fs.exists(file)) ? await $.fs.read(file) : undefined)
    await update($, traduzioni, () => cache)
    const inv = await read($, inventario)
    const suDisco = new Set(inv.skills.map(s => s.name))
    const comandi = (await $.command.list()).filter(c => c.source !== 'builtin' && !suDisco.has(c.name))
    const mancanti = daTradurre([
      ...inv.skills.map(s => ({ id: `skill:${s.name}`, src: s.description })),
      ...Object.entries(inv.pluginDescr).map(([n, d]) => ({ id: `plugin:${n}`, src: d })),
      ...comandi.map(c => ({ id: `cmd:${c.name}`, src: c.description })),
    ], cache, T.categorie)
    let fatte = 0
    let entrata = 0
    let uscita = 0
    for (const blocco of aBlocchi(mancanti, 40)) {
      const r = await $.model.complete({ model: 'haiku', prompt: richiestaModello(lin, blocco, T.categorie), maxTokens: 4096, effort: 'low' })
      if (!r.isAnswered) {
        $.ui.log(T.traduzioneFallita(String(r.reason)))
        break
      }
      entrata += r.usage.input_tokens
      uscita += r.usage.output_tokens
      const nuove = leggiRisposta(r.text, blocco, T.categorie)
      fatte += Object.keys(nuove).length
      // Chieste ma non tornate leggibili: contano un fallimento (alla terza di fila si fermano).
      cache = { ...cache, ...segnaFallite(cache, blocco.filter(v => !nuove[v.id])), ...nuove }
      await $.fs.write(file, JSON.stringify(cache, null, 1))
      await update($, traduzioni, () => cache)
    }
    if (fatte) $.ui.log(T.tradotte(fatte, entrata, uscita))
  } finally {
    traducendo = false
  }
}

let profilando = false

/** Primi caratteri di un file, se c'è. */
const inizio = async ($: EngineInterface, file: string, n: number) => (await leggi($, file))?.slice(0, n).trim() || undefined

/**
 * Profilo automatico, ricavato da Haiku al massimo una volta a settimana o quando gli strumenti installati cambiano molto,
 * poi corretto dal file facoltativo. Legge solo nomi, conteggi d'uso e l'inizio dei CLAUDE.md, mai conversazioni o altri file.
 */
async function profila($: EngineInterface): Promise<void> {
  if (profilando) return
  profilando = true
  try {
    const lin = await read($, lingua)
    const T = TESTI[lin]
    const home = await casa($)
    const fileManuale = `${home}/.claude/strumenti-profilo.md`
    if (!(await $.fs.exists(fileManuale))) await $.fs.write(fileManuale, T.modelloProfilo) // così "correggi" apre sempre un file
    const testoManuale = await leggi($, fileManuale)
    const manuale = leggiProfilo(testoManuale)
    const spento = profiloAutoSpento(testoManuale) // niente chiamata a Haiku e niente profilo ricavato: vale solo il file
    const fileCache = `${home}/.claude/strumenti-cache/profilo-${lin}.json`
    const cache = leggiJson<Partial<CacheProfilo>>(await leggi($, fileCache), {})
    const inv = await read($, inventario)
    const installati = [...new Set([...inv.skills.map(s => s.name), ...Object.keys(inv.pluginKeys)])].sort()
    let auto = spento ? null : cache.profilo ?? null
    if (!spento && daRifareProfilo(cache, installati, Date.now())) {
      await update($, profilo, () => ({ capendo: true, p: unisci(auto, manuale) }))
      const uso = estraiUso(await leggi($, `${home}/.claude.json`))
      const cartelle = (await $.fs.list(`${home}/.claude/projects`)).filter(d => d.kind !== 'file')
      const progetti: Progetto[] = []
      for (const p of progettiRecenti(uso.progetti, cartelle)) {
        if (!(await $.fs.exists(p))) continue
        const file = (await $.fs.list(p)).map(d => d.name).filter(n => !n.startsWith('.')).slice(0, 25)
        const claudeMd = (await inizio($, `${p}/CLAUDE.md`, 600)) ?? (await inizio($, `${p}/.claude/CLAUDE.md`, 600))
        progetti.push({ nome: p.split('/').pop() ?? p, file, claudeMd })
      }
      const r = await $.model.complete({
        model: 'haiku', maxTokens: 1024, effort: 'low',
        prompt: richiestaProfilo(lin, { installati, uso, progetti, claudeMd: await inizio($, `${home}/.claude/CLAUDE.md`, 1000) }),
      })
      const nuovo = r.isAnswered ? leggiProfiloAuto(r.text) : null
      if (nuovo) {
        auto = nuovo
        await $.fs.write(fileCache, JSON.stringify({ ora: Date.now(), nomi: installati, profilo: nuovo }, null, 1))
        $.ui.log(T.profiloAggiornato(r.usage.input_tokens, r.usage.output_tokens))
      } else {
        $.ui.log(T.profiloFallito(r.isAnswered ? T.illeggibile : String(r.reason)))
      }
    }
    await update($, profilo, () => ({ capendo: false, p: unisci(auto, manuale) }))
  } finally {
    profilando = false
  }
}

/** Apre il profilo facoltativo con il programma predefinito del sistema (un link file: non si apre su ogni superficie). */
async function apriProfilo($: EngineInterface): Promise<void> {
  const T = TESTI[await read($, lingua)]
  const home = await casa($)
  const file = `${home}/.claude/strumenti-profilo.md`
  if (!(await $.fs.exists(file))) await $.fs.write(file, T.modelloProfilo)
  // Il percorso finisce nella riga di comando: solo caratteri sicuri.
  if (!/^[\w :./\\-]+$/.test(file)) return $.ui.toast(file)
  const windows = (await $.env.get('OS')) === 'Windows_NT'
  // shortcut: fuori da Windows prova xdg-open, poi open (macOS); se nessuno parte resta il percorso nel toast.
  const argv = windows ? ['explorer', file.replace(/\//g, '\\')] : ['xdg-open', file]
  try {
    const r = await $.process.run(argv).catch(() => $.process.run(['open', file]))
    if (r.exitCode !== 0 && !windows) $.ui.toast(file) // explorer esce con 1 anche quando apre
  } catch {
    $.ui.toast(file) // senza programma per aprirlo: almeno il percorso
  }
}

let consigliando = false

/** Consigli per il progetto aperto: dalla cache se di oggi e con lo stesso profilo, altrimenti dal modello. */
async function consiglia($: EngineInterface): Promise<void> {
  if (consigliando) return
  consigliando = true
  try {
    const lin = await read($, lingua)
    const T = TESTI[lin]
    const home = await casa($)
    const cartella = `${home}/.claude/strumenti-cache`
    const file = `${cartella}/consigli-${lin}.json`
    const nasc = leggiJson<string[]>(await leggi($, `${cartella}/nascosti.json`), [])
    await update($, nascosti, () => nasc)
    const cache = leggiJson<CacheConsigli>(await leggi($, file), {})
    const progetto = (await $.session.cwd()).replace(/\\/g, '/')
    const prof = (await read($, profilo)).p
    const firma = JSON.stringify(prof)
    const salvati = cache[progetto]
    if (salvati && !daAggiornare(cache, progetto, firma, Date.now())) {
      await update($, consigli, () => ({ stato: 'pronti', voci: salvati.voci }))
      return
    }
    await update($, consigli, c => ({ ...c, stato: 'inCorso' as const }))
    const conosciuti = leggiJson<Record<string, { installLocation?: unknown }>>(
      await leggi($, `${home}/.claude/plugins/known_marketplaces.json`), {})
    const mercati: { nome: string; testo: string }[] = []
    for (const [nome, m] of Object.entries(conosciuti)) {
      if (typeof m?.installLocation !== 'string') continue
      const testo = await leggi($, `${m.installLocation.replace(/\\/g, '/')}/.claude-plugin/marketplace.json`)
      if (testo) mercati.push({ nome, testo })
    }
    const inv = await read($, inventario)
    const cands = candidati(mercati, new Set(Object.keys(inv.pluginKeys)), prof?.evita ?? [], nasc)
    const nomiFile = (await $.fs.list('.')).map(d => d.name).filter(n => !n.startsWith('.')).slice(0, 40)
    const r = await $.model.complete({
      model: 'haiku', maxTokens: 2048, effort: 'low',
      prompt: richiestaConsigli(lin, prof, `${progetto.split('/').pop()} (files: ${nomiFile.join(', ')})`, cands, nasc.map(k => k.split('@')[0] ?? k)),
    })
    const lista = r.isAnswered ? leggiConsigli(r.text, cands) : null
    if (!lista) {
      $.ui.log(T.consigliFalliti(r.isAnswered ? T.illeggibile : String(r.reason)))
      await update($, consigli, () => ({ stato: 'errore', voci: salvati?.voci ?? [] }))
      return
    }
    await $.fs.write(file, JSON.stringify({ ...cache, [progetto]: { ora: Date.now(), firma, voci: lista } }, null, 1))
    await update($, consigli, () => ({ stato: 'pronti', voci: lista }))
    $.ui.log(T.consigliAggiornati(lista.length, r.usage.input_tokens, r.usage.output_tokens))
  } finally {
    consigliando = false
  }
}

async function nascondi($: EngineInterface, key: string): Promise<void> {
  const n = [...(await read($, nascosti)), key]
  await update($, nascosti, () => n)
  await $.fs.write(`${await casa($)}/.claude/strumenti-cache/nascosti.json`, JSON.stringify(n))
}

/** Installa dopo la conferma, con il comando di Claude Code (scope utente). */
async function installa($: EngineInterface, c: Consiglio): Promise<void> {
  const T = TESTI[await read($, lingua)]
  await update($, daInstallare, () => null)
  if (!CHIAVE.test(c.key)) return // nome strano (cache modificata a mano): non lo passo alla riga di comando
  $.ui.toast(T.installazioneInCorso(c.nome))
  // Su Windows claude è uno script .cmd: senza shell parte solo tramite cmd.
  const windows = (await $.env.get('OS')) === 'Windows_NT'
  try {
    const r = await $.process.run([...(windows ? ['cmd', '/c'] : []), 'claude', 'plugin', 'install', c.key], { timeoutMs: 300000 })
    if (r.exitCode === 0) {
      $.ui.toast(T.installato(c.nome))
      await carica($)
    } else {
      $.ui.toast(T.installazioneFallita((r.stderr || r.stdout).trim().split('\n').pop() ?? String(r.exitCode)))
    }
  } catch (err) {
    $.ui.toast(T.installazioneFallita(String(err)))
  }
}

async function applica($: EngineInterface, t: Toggle): Promise<void> {
  const T = TESTI[await read($, lingua)]
  const text = (await $.fs.exists(LOCAL)) ? await $.fs.read(LOCAL) : undefined
  let nuovo: string
  try {
    nuovo = applyToggle(text, t)
  } catch {
    $.ui.toast(T.jsonNonValido(LOCAL))
    return
  }
  try {
    await $.fs.write(LOCAL, nuovo)
  } catch (err) {
    $.ui.toast(T.scritturaRifiutata(String(err)))
    return
  }
  await update($, richiesta, () => null)
  await update($, inventario, inv => ({ ...inv, local: readLocal(nuovo) }))
  $.ui.toast(T.salvato)
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await decidiLingua($).catch(() => undefined) // senza lingua resta l'inglese
    const T = TESTI[await read($, lingua)]
    // shortcut: /strumenti resta come alias del vecchio nome, da togliere tra qualche versione.
    await $.command.register({ name: 'toolbox', description: T.comando, aliases: ['strumenti'] })
    void carica($).then(() => Promise.all([traduci($), profila($).then(() => consiglia($))])).catch(err => $.ui.log(T.letturaFallita(String(err))))
    return next(e)
  })

  on('command.run', { command: 'toolbox' }, async $ => {
    await decidiLingua($).catch(() => undefined)
    const T = TESTI[await read($, lingua)]
    await carica($)
    await leggiVista($).catch(() => undefined)
    await update($, aperti, () => ({})) // ogni apertura parte con tutti i gruppi chiusi
    await $.ui.open({ id: PANE, title: T.titolo })
    void traduci($).catch(err => $.ui.log(T.traduzioneFallita(String(err))))
    void profila($).then(() => consiglia($)).catch(err => $.ui.log(T.consigliFalliti(String(err))))
    return { text: T.aperto }
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const { Box, Text, Button, Input } = $.ui.resolve(e)
    const T = TESTI[await read($, lingua)]
    const inv = await read($, inventario)
    const chiesta = await read($, richiesta)
    const testo = await read($, filtro)
    const q = testo.trim().toLowerCase()
    const manuali = await read($, aperti)
    const cache = await read($, traduzioni)
    const { capendo, p: prof } = await read($, profilo)
    const cons = await read($, consigli)
    const nasc = await read($, nascosti)
    const installando = await read($, daInstallare)
    const vis = await read($, vista)
    const commands = (await $.command.list()).filter(c => c.source !== 'builtin')
    const attivi = new Set(commands.map(c => c.name))
    const { value: plugins = [] } = await $.state.get({ plugin: 'engine', key: 'plugins' })
    const { value: servers = [] } = await $.state.get({ plugin: 'engine', key: 'servers' })
    const dot = (attivo: boolean) => (attivo ? '●' : '○')
    const chiedi = (t: Toggle) => void update($, richiesta, () => t)
    const trova = (...testi: (string | undefined)[]) => !q || testi.some(t => t?.toLowerCase().includes(q))
    // Descrizione da mostrare: la tradotta se c'è per l'originale di adesso, altrimenti l'originale.
    const descr = (id: string, src: string | undefined) => (src ? (tradotta(cache, id, src) ?? src) : '')
    const riga = (testo: string) => (testo ? <Text dimColor>{'   '}{testo.slice(0, 110)}</Text> : null)

    // Comandi: tutto ciò che è attivo ma non è una skill letta dalle cartelle (anche skill di claude.ai).
    const suDisco = new Set(inv.skills.map(s => s.name))
    const comandi = commands.filter(c => !suDisco.has(c.name) && trova(c.name, c.description, descr(`cmd:${c.name}`, c.description)))
    const skills = inv.skills.filter(s => trova(s.name, s.description, descr(`skill:${s.name}`, s.description)))
    const plug = plugins.filter(p => trova(p.name, p.scope, inv.pluginDescr[p.name], descr(`plugin:${p.name}`, inv.pluginDescr[p.name])))
    const bloccatiAssenti = inv.local.denied.filter(n => !servers.some(s => s.name === n) && trova(n))
    const serv = servers.filter(s => trova(s.name, s.scope))
    const consVisti = cons.voci.filter(c => !nasc.includes(c.key) && !inv.pluginKeys[c.nome] && trova(c.nome, c.cosa, c.perche, c.categoria))

    const gruppo = (id: string, titolo: string, totale: number, accesi: number, parola: string, corpo: RenderChildren) => {
      if (q && totale === 0) return null
      const aperto = q ? true : (manuali[id] ?? false)
      return (
        <Box flexDirection="column">
          <Button onPress={() => void update($, aperti, a => ({ ...a, [id]: !aperto }))}>
            {`${aperto ? '▾' : '▸'} ${titolo} (${parola ? `${totale}, ${accesi} ${parola}` : totale})`}
          </Button>
          {aperto ? <Box flexDirection="column" paddingLeft={2}>{corpo}</Box> : null}
        </Box>
      )
    }

    const rigaSkill = (s: Skill) => (
      <Box flexDirection="column">
        <Box flexDirection="row" gap={1}>
          <Text>{dot(attivi.has(s.name))} {s.name}</Text>
          {attivi.has(s.name) ? <Button onPress={() => void $.command.run({ command: s.name })}>{T.usa}</Button> : null}
        </Box>
        {riga(descr(`skill:${s.name}`, s.description))}
      </Box>
    )
    // Skill da plugin: un sottogruppo richiudibile per plugin, chiuso all'apertura, aperto dalla ricerca.
    const perPlugin = (lista: Skill[]) => [...new Set(lista.map(s => s.name.split(':')[0] ?? s.name))].map(nome => {
      const sue = lista.filter(s => s.name.startsWith(`${nome}:`))
      const acceso = sue.some(s => attivi.has(s.name))
      const key = inv.local.error ? undefined : inv.pluginKeys[nome]
      // Come nel gruppo PLUGIN: la scelta già salvata per il progetto conta più dello stato di adesso.
      const voluto = key ? inv.local.plugins[key] : undefined
      const dopo = voluto !== undefined && voluto !== acceso
      const id = `plug:${nome}`
      const aperto = q ? true : (manuali[id] ?? false)
      return (
        <Box flexDirection="column">
          <Box flexDirection="row" gap={1}>
            <Button onPress={() => void update($, aperti, a => ({ ...a, [id]: !aperto }))}>
              {`${aperto ? '▾' : '▸'} ${dot(acceso)} ${nome} (${sue.length})`}
            </Button>
            {dopo ? <Text dimColor>{T.dopo(!!voluto)}</Text> : null}
            {key ? (
              <Button onPress={() => chiedi({ kind: 'plugin', id: key, turnOn: !(voluto ?? acceso), daSkill: true })}>
                {(voluto ?? acceso) ? T.disattivaPlugin : T.attivaPlugin}
              </Button>
            ) : null}
          </Box>
          {aperto ? <Box flexDirection="column" paddingLeft={2}>{sue.map(rigaSkill)}</Box> : null}
        </Box>
      )
    })
    const sottogruppi = (['progetto', 'globale', 'plugin'] as const).map(tipo => {
      const lista = skills.filter(s => s.scope === tipo)
      if (lista.length === 0) return null
      const nome = T.tipi[tipo]
      return (
        <Box flexDirection="column">
          <Text dimColor bold>{nome} ({lista.length})</Text>
          {tipo === 'plugin' ? perPlugin(lista) : lista.map(rigaSkill)}
        </Box>
      )
    })

    const rigaPlugin = (p: (typeof plug)[number]) => {
      const key = inv.pluginKeys[p.name] ?? (p.name.includes('@') ? p.name : undefined)
      const acceso = p.state === 'enabled'
      const voluto = key ? inv.local.plugins[key] : undefined
      const dopo = voluto !== undefined && voluto !== acceso
      return (
        <Box flexDirection="column">
          <Box flexDirection="row" gap={1}>
            <Text>
              {dot(acceso)} {p.name} <Text dimColor>[{p.scope}] {T.stati[p.state] ?? p.state}{dopo ? T.dopo(!!voluto) : ''}</Text>
            </Text>
            {key && !inv.local.error ? (
              <Button onPress={() => chiedi({ kind: 'plugin', id: key, turnOn: !(voluto ?? acceso) })}>
                {(voluto ?? acceso) ? T.spegni : T.accendi}
              </Button>
            ) : null}
          </Box>
          {riga(descr(`plugin:${p.name}`, inv.pluginDescr[p.name]))}
        </Box>
      )
    }
    const rigaComando = (c: (typeof comandi)[number]) => (
      <Box flexDirection="column">
        <Box flexDirection="row" gap={1}>
          <Text>
            ● /{c.name} <Text dimColor>[{c.plugin ?? c.source}]</Text>
          </Text>
          <Button onPress={() => void $.command.run({ command: c.name })}>{T.usa}</Button>
        </Box>
        {riga(descr(`cmd:${c.name}`, c.description))}
      </Box>
    )

    // Vista per funzione: skill, plugin e comandi nelle categorie scelte da Haiku; senza categoria ancora → l'ultima ("Altro").
    const altra = T.categorie[T.categorie.length - 1] ?? ''
    const cat = (id: string, src: string | undefined) => categoria(cache, id, src, T.categorie) ?? altra
    const perFunzione = T.categorie.map(nome => {
      const p = plug.filter(x => cat(`plugin:${x.name}`, inv.pluginDescr[x.name]) === nome)
      const s = skills.filter(x => cat(`skill:${x.name}`, x.description) === nome)
      const c = comandi.filter(x => cat(`cmd:${x.name}`, x.description) === nome)
      const totale = p.length + s.length + c.length
      if (totale === 0) return null
      return gruppo(`cat:${nome}`, nome, totale, 0, '', [...p.map(rigaPlugin), ...s.map(rigaSkill), ...c.map(rigaComando)])
    })

    const visibili = skills.length + plug.length + serv.length + bloccatiAssenti.length + comandi.length + consVisti.length

    return (
      <Box flexDirection="column" gap={1}>
        <Input key="cerca" label={T.cerca} placeholder={T.segnaposto} value={testo}
          onInput={v => void update($, filtro, () => v)} onSubmit={v => void update($, filtro, () => v)} submitLabel={T.filtra} />
        <Box flexDirection="row" gap={1}>
          <Button onPress={() => void scegliVista($, 'funzione')}>{`${dot(vis === 'funzione')} ${T.perFunzione}`}</Button>
          <Button onPress={() => void scegliVista($, 'plugin')}>{`${dot(vis === 'plugin')} ${T.perPlugin}`}</Button>
        </Box>
        {q && visibili === 0 ? <Text dimColor>{T.nessunRisultato}</Text> : null}
        {inv.local.error ? <Text color="error">{T.jsonInterruttori(LOCAL)}</Text> : null}
        {chiesta ? (
          <Box flexDirection="column" borderStyle="round" padding={1}>
            <Text bold>{T.domanda(chiesta.turnOn, chiesta.kind === 'plugin', chiesta.id)}</Text>
            {chiesta.daSkill ? <Text>{T.tutteLeSkill(chiesta.turnOn)}</Text> : null}
            <Text dimColor>{T.scrive(LOCAL)}</Text>
            <Box flexDirection="row" gap={1}>
              <Button onPress={() => void applica($, chiesta)}>{T.conferma}</Button>
              <Button onPress={() => void update($, richiesta, () => null)}>{T.annulla}</Button>
            </Box>
          </Box>
        ) : null}

        {installando ? (
          <Box flexDirection="column" borderStyle="round" padding={1}>
            <Text bold>{T.domandaInstalla(installando.nome, installando.key)}</Text>
            <Text dimColor>{T.esegue(installando.key)}</Text>
            <Box flexDirection="row" gap={1}>
              <Button onPress={() => void installa($, installando)}>{T.conferma}</Button>
              <Button onPress={() => void update($, daInstallare, () => null)}>{T.annulla}</Button>
            </Box>
          </Box>
        ) : null}

        {vis === 'funzione' ? perFunzione : null}

        {vis === 'plugin' ? gruppo('skill', T.gruppi.skill, skills.length, skills.filter(s => attivi.has(s.name)).length, T.attive,
          <Box flexDirection="column" gap={1}>{sottogruppi}</Box>) : null}

        {vis === 'plugin' ? gruppo('plugin', T.gruppi.plugin, plug.length, plug.filter(p => p.state === 'enabled').length, T.attivi,
          plug.map(rigaPlugin)) : null}

        {gruppo('mcp', T.gruppi.mcp, serv.length + bloccatiAssenti.length, serv.filter(s => s.state === 'connected').length, T.attivi,
          [
            ...serv.map(s => {
              const bloccato = inv.local.denied.includes(s.name)
              return (
                <Box flexDirection="row" gap={1}>
                  <Text>
                    {dot(s.state === 'connected')} {s.name} <Text dimColor>[{s.scope}] {T.stati[s.state] ?? s.state}{bloccato ? T.bloccatoDopo : ''}</Text>
                  </Text>
                  {!inv.local.error ? (
                    <Button onPress={() => chiedi({ kind: 'mcp', id: s.name, turnOn: bloccato })}>
                      {bloccato ? T.sblocca : T.blocca}
                    </Button>
                  ) : null}
                </Box>
              )
            }),
            ...bloccatiAssenti.map(n => (
              <Box flexDirection="row" gap={1}>
                <Text>○ {n} <Text dimColor>{T.bloccatoQui}</Text></Text>
                {!inv.local.error ? <Button onPress={() => chiedi({ kind: 'mcp', id: n, turnOn: true })}>{T.sblocca}</Button> : null}
              </Box>
            )),
          ])}

        {vis === 'plugin' ? gruppo('comandi', T.gruppi.comandi, comandi.length, comandi.length, T.attivi, comandi.map(rigaComando)) : null}

        {gruppo('consigli', T.gruppi.consigli, consVisti.length, 0, '',
          <Box flexDirection="column">
            <Box flexDirection="row" gap={1}>
              <Text dimColor>
                {prof && (prof.lavoro.length || prof.strumenti.length)
                  ? T.tiVedo([...prof.lavoro, ...prof.strumenti].slice(0, 6).join(', '))
                  : capendo ? T.capendo : T.nonCapito}
              </Text>
              <Button onPress={() => void apriProfilo($)}>{T.correggi}</Button>
            </Box>
            {consVisti.length === 0 ? (
              <Text dimColor>
                {cons.stato === 'inCorso' ? T.consigliInCorso : cons.stato === 'errore' ? T.consigliErrore : T.nessunConsiglio}
              </Text>
            ) : null}
            {consVisti.map(c => (
              <Box flexDirection="column">
                <Box flexDirection="row" gap={1}>
                  <Text>★ {c.nome} <Text dimColor>[{c.categoria || c.key.split('@')[1]}]</Text></Text>
                  <Button onPress={() => void update($, daInstallare, () => c)}>{T.installa}</Button>
                  <Button onPress={() => void nascondi($, c.key)}>{T.nonMiInteressa}</Button>
                </Box>
                {riga(c.cosa)}
                {riga(`${T.perche}: ${c.perche}`)}
              </Box>
            ))}
          </Box>)}
      </Box>
    )
  })
}
