import { expect, test } from 'claude-code/testing'

const PANE = {
  plugin: 'pannello-strumenti', component: 'Pane', requestId: 'strumenti',
  props: { title: 'Strumenti', isFocused: false, bodyColumns: 80, placement: 'dock', scroll: { offset: 0, bodyRows: 40 }, view: {} },
} as const

const STATO: Record<string, unknown> = {
  inventario: { skills: [
    { name: 'fatture', scope: 'progetto', description: 'Controlla le fatture' },
    { name: 'note', scope: 'globale', description: 'Write notes' },
  ], pluginKeys: {}, pluginDescr: { figma: 'Design files' }, local: { plugins: {}, denied: [] } },
  plugins: [{ name: 'figma', scope: 'user', state: 'enabled' }],
  servers: [{ name: 'claude.ai Gmail', scope: 'claudeai', state: 'connected' }],
  aperti: {},
  richiesta: null,
  lingua: 'it',
  traduzioni: { 'skill:fatture': { src: 'Controlla le fatture', tr: 'Verifica le fatture' } },
  consigli: { stato: 'pronti', voci: [] },
  nascosti: [],
  daInstallare: null,
  profilo: { capendo: false, p: null },
  vista: 'plugin', // i test qui sotto, salvo l'ultimo, sono della vista "per plugin"
}

const SHAPE: Record<string, string> = { vista: 'v-1', inventario: 'inv-2', richiesta: 'req-1', filtro: 'f-1', aperti: 'a-1', lingua: 'l-1', traduzioni: 'tr-1', profilo: 'p-2', consigli: 'c-1', nascosti: 'n-1', daInstallare: 'i-1' }

// Un valore con shape è conservato come { shape, value }.
const avvolgi = (key: string, v: unknown) => (SHAPE[key] ? { shape: SHAPE[key], value: v } : v)

function prepara(on: any, filtro: string | (() => string), altri: string[] = []) {
  on('env.get', (_: unknown, e: { name: string }) => ({ value: e.name === 'USERPROFILE' ? 'C:\\Users\\u' : undefined }))
  on('command.list', () => ({ value: [{ name: 'fatture', description: 'Controlla le fatture', source: 'user' },
    ...altri.map(name => ({ name, description: '', source: 'plugin' }))] }))
  on('state.get', (_: unknown, e: { key: string }) => ({
    value: { value: avvolgi(e.key, e.key === 'filtro' ? (typeof filtro === 'function' ? filtro() : filtro) : STATO[e.key]), version: 1 },
  }))
}

test('intestazioni con conteggi, tutti i gruppi chiusi', async ($, on) => {
  prepara(on, '')
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect(await ui.find({ type: 'Button', text: /SKILL \(2, 1 attive\)/ })).toBeTruthy()
  expect(await ui.find({ type: 'Button', text: /PLUGIN \(1, 1 attivi\)/ })).toBeTruthy()
  expect(await ui.find({ type: 'Button', text: /▸ SKILL/ })).toBeTruthy()
  expect(await ui.find({ type: 'Text', text: /Progetto/ })).toBeFalsy()
  expect(await ui.find({ type: 'Text', text: /figma/ })).toBeFalsy()
  await ui.unmount()
})

test('la ricerca apre i gruppi con risultati', async ($, on) => {
  prepara(on, 'gmail')
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  expect(await ui.find({ type: 'Text', text: /claude.ai Gmail/ })).toBeTruthy()
  expect(await ui.find({ type: 'Button', text: /SKILL/ })).toBeFalsy()
  await ui.unmount()
})

test('nessun risultato', async ($, on) => {
  prepara(on, 'zzz')
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect((await ui.find({ type: 'Text', text: /Nessun risultato/ }))?.text).toBe('Nessun risultato')
  await ui.unmount()
})

test('in inglese', async ($, on) => {
  STATO.lingua = 'en'
  prepara(on, 'zzz')
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect((await ui.find({ type: 'Text', text: /No results/ }))?.text).toBe('No results')
  await ui.unmount()
  STATO.lingua = 'it'
})

test('descrizione tradotta sotto il nome; la ricerca trova la tradotta', async ($, on) => {
  prepara(on, 'verifica')
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect(await ui.find({ type: 'Text', text: /Verifica le fatture/ })).toBeTruthy()
  expect(await ui.find({ type: 'Text', text: /Write notes/ })).toBeFalsy()
  await ui.unmount()
})

test('senza traduzione si vede l\'originale, e la ricerca trova l\'originale', async ($, on) => {
  prepara(on, 'notes')
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  expect(await ui.find({ type: 'Text', text: /Write notes/ })).toBeTruthy()
  await ui.unmount()
})

test('la ricerca trova anche l\'originale di una descrizione tradotta', async ($, on) => {
  prepara(on, 'controlla')
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect(await ui.find({ type: 'Text', text: /Verifica le fatture/ })).toBeTruthy()
  await ui.unmount()
})

test('consigliate per te: profilo letto, nessun consiglio ancora', async ($, on) => {
  STATO.profilo = { capendo: false, p: { lavoro: ['contabilità', 'fatture'], strumenti: ['Notion'], evita: [] } }
  STATO.aperti = { consigli: true }
  prepara(on, '')
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect(await ui.find({ type: 'Button', text: /▾ CONSIGLIATE PER TE \(0\)/ })).toBeTruthy()
  expect(await ui.find({ type: 'Text', text: /Ti vedo lavorare su: contabilità, fatture, Notion/ })).toBeTruthy()
  expect(await ui.find({ type: 'Button', text: 'correggi' })).toBeTruthy()
  expect(await ui.find({ type: 'Text', text: /Nessuno strumento adatto/ })).toBeTruthy()
  await ui.unmount()
})

test('consigliate per te mentre il profilo si sta ricavando', async ($, on) => {
  STATO.profilo = { capendo: true, p: null }
  STATO.aperti = { consigli: true }
  prepara(on, '')
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  expect(await ui.find({ type: 'Text', text: /Sto capendo su cosa lavori/ })).toBeTruthy()
  await ui.unmount()
  STATO.aperti = {}
})

test('consigli: perché, Installa chiede conferma, nascosti e già installati non si vedono', async ($, on) => {
  const c = (nome: string) => ({ key: `${nome}@uff`, nome, categoria: 'productivity', cosa: `Fa ${nome}`, perche: `Serve per ${nome}` })
  STATO.consigli = { stato: 'pronti', voci: [c('sheets-pro'), c('via'), c('figma')] }
  STATO.nascosti = ['via@uff']
  STATO.inventario = { ...(STATO.inventario as object), pluginKeys: { figma: 'figma@uff' } }
  STATO.aperti = { consigli: true }
  prepara(on, '')
  let ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect(await ui.find({ type: 'Button', text: /CONSIGLIATE PER TE \(1\)/ })).toBeTruthy()
  expect(await ui.find({ type: 'Text', text: /Perché te lo consiglio: Serve per sheets-pro/ })).toBeTruthy()
  expect(await ui.find({ type: 'Text', text: /★ via/ })).toBeFalsy()
  expect(await ui.find({ type: 'Button', text: 'Installa' })).toBeTruthy()
  expect(await ui.find({ type: 'Button', text: 'Non mi interessa' })).toBeTruthy()
  await ui.unmount()
  STATO.daInstallare = c('sheets-pro')
  ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect(await ui.find({ type: 'Text', text: /Installare sheets-pro \(sheets-pro@uff\) per il tuo utente\?/ })).toBeTruthy()
  expect(await ui.find({ type: 'Text', text: /claude plugin install sheets-pro@uff/ })).toBeTruthy()
  await ui.unmount()
  STATO.daInstallare = null
  STATO.aperti = {}
})

test('skill da plugin: sottogruppi per plugin chiusi, un solo pulsante plugin, la ricerca li apre', async ($, on) => {
  const prima = STATO.inventario
  STATO.inventario = { skills: [{ name: 'figma:spenta', scope: 'plugin', description: '' }, { name: 'figma:accesa', scope: 'plugin', description: '' },
    { name: 'cave:uno', scope: 'plugin', description: '' }],
    pluginKeys: { figma: 'figma@uff', cave: 'cave@uff' }, pluginDescr: {}, local: { plugins: {}, denied: [] } }
  STATO.aperti = { skill: true }
  prepara(on, '', ['figma:accesa'])
  let ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect(await ui.find({ type: 'Button', text: /▸ ● figma \(2\)/ })).toBeTruthy()
  expect(await ui.find({ type: 'Button', text: /▸ ○ cave \(1\)/ })).toBeTruthy()
  expect(await ui.find({ type: 'Button', text: 'Disattiva plugin' })).toBeTruthy() // figma
  expect(await ui.find({ type: 'Button', text: 'Attiva plugin' })).toBeTruthy() // cave
  expect(await ui.find({ type: 'Text', text: /figma:accesa/ })).toBeFalsy() // chiuso
  await ui.unmount()
  STATO.aperti = { skill: true, 'plug:figma': true }
  ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect(await ui.find({ type: 'Text', text: /figma:accesa/ })).toBeTruthy()
  expect(await ui.find({ type: 'Button', text: 'Usa' })).toBeTruthy() // solo per figma:accesa
  expect(await ui.find({ type: 'Text', text: /cave:uno/ })).toBeFalsy()
  await ui.unmount()
  // Plugin già spento per il progetto: l'intestazione lo dice e propone di riattivarlo.
  STATO.aperti = { skill: true }
  STATO.inventario = { ...(STATO.inventario as object), local: { plugins: { 'figma@uff': false }, denied: [] } }
  ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect(await ui.find({ type: 'Text', text: /→ spento dalla prossima sessione/ })).toBeTruthy()
  expect(await ui.find({ type: 'Button', text: 'Disattiva plugin' })).toBeFalsy()
  await ui.unmount()
  STATO.richiesta = { kind: 'plugin', id: 'figma@uff', turnOn: true, daSkill: true }
  ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect(await ui.find({ type: 'Text', text: /Accendere il plugin figma@uff in questo progetto\?/ })).toBeTruthy()
  expect(await ui.find({ type: 'Text', text: /Accende tutte le skill di questo plugin dalla prossima sessione/ })).toBeTruthy()
  await ui.unmount()
  STATO.richiesta = null
  STATO.inventario = prima
  STATO.aperti = {}
})

test('la ricerca apre i sottogruppi dei plugin con risultati', async ($, on) => {
  const prima = STATO.inventario
  STATO.inventario = { skills: [{ name: 'figma:accesa', scope: 'plugin', description: '' }, { name: 'cave:uno', scope: 'plugin', description: '' }],
    pluginKeys: { figma: 'figma@uff', cave: 'cave@uff' }, pluginDescr: {}, local: { plugins: {}, denied: [] } }
  prepara(on, 'uno', ['figma:accesa'])
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect(await ui.find({ type: 'Text', text: /cave:uno/ })).toBeTruthy()
  expect(await ui.find({ type: 'Button', text: /figma/ })).toBeFalsy()
  await ui.unmount()
  STATO.inventario = prima
})

test('per funzione: categorie chiuse con conteggio, senza categoria in Altro, la ricerca le apre', async ($, on) => {
  const prima = STATO.traduzioni
  STATO.vista = 'funzione'
  STATO.traduzioni = {
    'skill:fatture': { src: 'Controlla le fatture', tr: 'Verifica le fatture', cat: 'Documenti e ufficio' },
    'plugin:figma': { src: 'Design files', tr: 'File di design', cat: 'Design' },
  }
  let cerca = ''
  prepara(on, () => cerca)
  let ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect(await ui.find({ type: 'Button', text: /● Per funzione/ })).toBeTruthy()
  expect(await ui.find({ type: 'Button', text: /○ Per plugin/ })).toBeTruthy()
  expect(await ui.find({ type: 'Button', text: /▸ Documenti e ufficio \(1\)/ })).toBeTruthy()
  expect(await ui.find({ type: 'Button', text: /▸ Design \(1\)/ })).toBeTruthy()
  expect(await ui.find({ type: 'Button', text: /▸ Altro \(1\)/ })).toBeTruthy() // note, non ancora classificata
  expect(await ui.find({ type: 'Button', text: /Siti web/ })).toBeFalsy() // vuota
  expect(await ui.find({ type: 'Button', text: /SKILL \(/ })).toBeFalsy()
  expect(await ui.find({ type: 'Button', text: /CONNETTORI/ })).toBeTruthy()
  await ui.unmount()
  STATO.aperti = { 'cat:Design': true }
  ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect(await ui.find({ type: 'Text', text: /File di design/ })).toBeTruthy()
  expect(await ui.find({ type: 'Button', text: 'Spegni qui' })).toBeTruthy()
  await ui.unmount()
  STATO.aperti = {}
  cerca = 'verifica'
  ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect(await ui.find({ type: 'Button', text: /▾ Documenti e ufficio \(1\)/ })).toBeTruthy()
  expect(await ui.find({ type: 'Button', text: 'Usa' })).toBeTruthy()
  expect(await ui.find({ type: 'Button', text: /Design/ })).toBeFalsy()
  await ui.unmount()
  STATO.traduzioni = prima
  STATO.vista = 'plugin'
})
