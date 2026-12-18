import type { Local, Toggle } from '../types'

/** name e description dal frontmatter di un SKILL.md (anche description su più righe). */
export function parseSkill(md: string): { name?: string; description: string } {
  const fm = /^---\r?\n([\s\S]*?)\r?\n---/.exec(md)?.[1] ?? ''
  const lines = fm.split(/\r?\n/)
  const get = (key: string) => {
    const i = lines.findIndex(l => l.startsWith(key + ':'))
    if (i < 0) return undefined
    let v = (lines[i] ?? "").slice(key.length + 1).trim()
    if (v === '' || /^[>|][-+]?$/.test(v)) {
      const more: string[] = []
      for (const l of lines.slice(i + 1)) {
        if (!/^\s/.test(l)) break
        more.push(l.trim())
      }
      v = more.join(' ')
    }
    return v.replace(/^["']|["']$/g, '')
  }
  return { name: get('name'), description: get('description') ?? '' }
}

/** Cosa dice settings.local.json su plugin e server; testo illeggibile → error, nessuna scrittura. */
export function readLocal(text: string | undefined): Local {
  if (!text?.trim()) return { plugins: {}, denied: [] }
  try {
    const s = JSON.parse(text)
    const denied = Array.isArray(s.deniedMcpServers)
      ? s.deniedMcpServers.map((d: { serverName?: string }) => d?.serverName).filter(Boolean)
      : []
    return { plugins: s.enabledPlugins ?? {}, denied }
  } catch {
    return { plugins: {}, denied: [], error: 'json' }
  }
}

/** Nuovo testo di settings.local.json con l'interruttore applicato; le altre chiavi restano. */
export function applyToggle(text: string | undefined, t: Toggle): string {
  const s = text?.trim() ? JSON.parse(text) : {} // lancia su JSON rotto: il chiamante non scrive
  if (t.kind === 'plugin') {
    s.enabledPlugins = { ...(s.enabledPlugins ?? {}), [t.id]: t.turnOn }
  } else {
    const rest = (s.deniedMcpServers ?? []).filter((d: { serverName?: string }) => d?.serverName !== t.id)
    s.deniedMcpServers = t.turnOn ? rest : [...rest, { serverName: t.id }]
    if (s.deniedMcpServers.length === 0) delete s.deniedMcpServers
  }
  return JSON.stringify(s, null, 2) + '\n'
}
