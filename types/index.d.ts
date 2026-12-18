export type Skill = {
  name: string
  scope: 'globale' | 'progetto' | 'plugin'
  description: string
}
export type Toggle = {
  kind: 'plugin' | 'mcp'
  id: string // plugin: name@marketplace; mcp: nome del server
  turnOn: boolean
  daSkill?: boolean // chiesto dal gruppo SKILL: la conferma avvisa che vale per tutte le skill del plugin
}
export type Profilo = { lavoro: string[]; strumenti: string[]; evita: string[] }
export type Consiglio = { key: string; nome: string; categoria: string; cosa: string; perche: string }
export type Local = { plugins: Record<string, boolean>; denied: string[]; error?: 'json' }
export type Inventario = {
  skills: Skill[]
  pluginKeys: Record<string, string> // nome plugin → name@marketplace
  pluginDescr: Record<string, string> // nome plugin → descrizione originale del manifesto
  local: Local
}

declare module 'claude-code' {
  interface PluginState {
    'pannello-strumenti': {
      inventario: Shaped<Inventario>
      richiesta: Shaped<Toggle | null>
      filtro: Shaped<string>
      aperti: Shaped<Record<string, boolean>>
      lingua: Shaped<'it' | 'en'>
      traduzioni: Shaped<Record<string, { src: string; tr?: string; cat?: string; fallite?: number }>>
      profilo: Shaped<{ capendo: boolean; p: Profilo | null }>
      consigli: Shaped<{ stato: 'vuoto' | 'inCorso' | 'pronti' | 'errore'; voci: Consiglio[] }>
      nascosti: Shaped<string[]>
      daInstallare: Shaped<Consiglio | null>
      vista: Shaped<'funzione' | 'plugin'>
    }
  }
}
