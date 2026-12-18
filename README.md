[English](#english) · [Italiano](#italiano)

<a id="english"></a>
# Tools panel

A panel inside Claude Code, next to the session, opened with `/toolbox`. The old name `/strumenti` still works for a while.

## What it does
- Lists **skills**, **plugins**, **connectors** (MCP servers) and **commands** in collapsible groups, with counts of what is active. Skills are split into project, global and from plugins.
- Runs a skill or command with **Use**.
- Turns plugins and connectors on or off **for the open project**, always after a confirmation. It writes the project's `.claude/settings.local.json`, and the change takes effect from the next session.
- Shows a **short description in the panel's language** under each name, written by the Haiku model. When there is no translation, it shows the original.
- **Search** covers names, original descriptions and translated descriptions.
- **Recommended for you**: at most 8 plugins you have not installed, taken from the marketplaces already configured in Claude Code. Each one says why it is recommended.
  - **Install** always asks for confirmation, then runs `claude plugin install` for your user.
  - **Not interested** hides the plugin, remembers it, and teaches the panel to avoid similar ones.
- Works out a **profile** of what you do on its own ("I see you working on: …"). The file `~/.claude/strumenti-profilo.md` is optional and only adds or corrects entries. The **correct** button opens it.
- Language: Claude Code's `language` setting, then the system language, otherwise English. Available languages: Italian and English.

## What it reads
- Skill folders: `~/.claude/skills`, the project's `.claude/skills` and those of installed plugins, with their `plugin.json`.
- `~/.claude/plugins/installed_plugins.json`, `known_marketplaces.json` and the `marketplace.json` of each configured marketplace.
- The project's `.claude/settings.local.json`, for the switches.
- For the automatic profile it reads only names and usage statistics:
  - from `~/.claude.json`, only the skill and plugin usage counts and the list of project folders; the rest of the file is discarded;
  - from `~/.claude/projects`, only folder names and the time of the last change, to find the 8 most recent projects;
  - in those projects, only the names of the first 25 top-level files and folders, plus the first 600 characters of their `CLAUDE.md`;
  - the first 1,000 characters of `~/.claude/CLAUDE.md`.
- For recommendations: the name of the open project's folder and the names of its first 40 files and folders.
- It **does not read** conversations or the content of any other file.

## What it sends to Haiku
The panel uses the Haiku model through Claude Code, with your account, as normal sessions do. It sends only:
- **Descriptions:** names and descriptions of installed skills, plugins and commands (the first 600 characters of each), to translate them and pick a category.
- **Automatic profile:** names of installed skills and plugins; how many times you used the most used skills and plugins; names and the first 25 files and folders of the 8 most recent projects; the first 600 characters of those projects' `CLAUDE.md` and the first 1,000 of `~/.claude/CLAUDE.md`.
- **Recommendations:** the profile (automatic and hand-written), the open project's name with its first 40 file names, the list of plugins available in your configured marketplaces and the ones you hid.

No conversations, and no file content beyond the start of the `CLAUDE.md` files.

### Turning off the automatic profile
Open `~/.claude/strumenti-profilo.md` (the **correct** button in the panel) and write, on a line of its own outside the comments:

```
automatic: off
```

From the next time the panel opens, the profile is no longer worked out and nothing is sent to Haiku for it, not even the `CLAUDE.md` files. Recommendations then use only the entries you write in that file. Remove the line to turn it back on.

## What it writes
- The project's `.claude/settings.local.json`, only after you confirm.
- In `~/.claude/strumenti-cache/`:
  - `descrizioni-<language>.json` for translations;
  - `profilo-<language>.json` for the automatic profile;
  - `consigli-<language>.json` for recommendations, per project;
  - `nascosti.json` for the plugins you hid.
- `~/.claude/strumenti-profilo.md`, an empty template, only if it does not exist.

## What it costs
Every call uses Haiku with low reasoning effort. With a Claude subscription the tokens count toward your usage; with an API key they are billed at Haiku prices. Each update writes a dim line in the conversation with the tokens used.
- **Translated descriptions:** about 1 US cent the first time, for each language. After that only new or changed descriptions are translated. A description that fails 3 times in a row is not retried until its original text changes.
- **Automatic profile:** about 0.04 cents. It is redone at most once a week, or sooner if the installed tools change a lot.
- **Recommendations:** about 0.2 cents. They are redone at most once a day per project, or sooner if the profile changes.

## Install
The repository is both the plugin and a marketplace (`claude-toolbox`). In Claude Code:

```
/plugin marketplace add theveldtstudio/claude-toolbox
/plugin install toolbox@claude-toolbox
```

Then start a new session and run `/toolbox`.

To update: `/plugin marketplace update claude-toolbox`, then start a new session.

## Development
After changing files, raise `version` in `.claude-plugin/plugin.json`. Checks: `claude plugin validate .` and `claude plugin test .`.

## License
MIT, see [LICENSE](LICENSE).

---

<a id="italiano"></a>
# Pannello strumenti

Un pannello dentro Claude Code, accanto alla sessione, aperto con il comando `/toolbox`. Il vecchio nome `/strumenti` funziona ancora per un po'.

## Cosa fa
- Elenca **skill**, **plugin**, **connettori** (server MCP) e **comandi**, divisi in gruppi richiudibili con il conteggio di quelli attivi. Le skill sono divise in: del progetto, globali, da plugin.
- Lancia una skill o un comando con **Usa**.
- Accende o spegne plugin e connettori **per il progetto aperto**, sempre dopo una conferma. Scrive in `.claude/settings.local.json` del progetto e vale dalla sessione successiva.
- Mostra sotto ogni nome una **descrizione breve nella lingua del pannello**, generata dal modello Haiku. Se la traduzione manca, mostra l'originale.
- Ha una **ricerca** su nomi, descrizioni originali e descrizioni tradotte.
- **Consigliate per te**: al massimo 8 plugin non ancora installati, presi dai marketplace già configurati in Claude Code. Per ognuno spiega perché te lo consiglia.
  - **Installa** chiede sempre conferma, poi esegue `claude plugin install` per il tuo utente.
  - **Non mi interessa** nasconde il plugin, lo ricorda e insegna al pannello a evitare quelli simili.
- Ricava da solo un **profilo** di cosa fai ("Ti vedo lavorare su: …"). Il file `~/.claude/strumenti-profilo.md` è facoltativo e serve solo ad aggiungere o correggere voci. Il pulsante **correggi** lo apre.
- Lingua: l'impostazione `language` di Claude Code, poi la lingua del sistema, altrimenti inglese. Lingue disponibili: italiano e inglese.

## Cosa legge
- Le cartelle delle skill: `~/.claude/skills`, `.claude/skills` del progetto e quelle dei plugin installati, con il loro `plugin.json`.
- `~/.claude/plugins/installed_plugins.json`, `known_marketplaces.json` e il file `marketplace.json` di ogni marketplace configurato.
- `.claude/settings.local.json` del progetto, per gli interruttori.
- Per il profilo automatico legge solo nomi e statistiche d'uso:
  - da `~/.claude.json`, solo i conteggi d'uso di skill e plugin e l'elenco delle cartelle dei progetti; tutto il resto del file viene scartato;
  - da `~/.claude/projects`, solo i nomi delle cartelle e la data dell'ultima modifica, per trovare gli 8 progetti più recenti;
  - di quei progetti, solo i nomi dei primi 25 file e cartelle principali, più i primi 600 caratteri del loro `CLAUDE.md`;
  - i primi 1.000 caratteri di `~/.claude/CLAUDE.md`.
- Per i consigli: il nome della cartella del progetto aperto e i nomi dei suoi primi 40 file e cartelle.
- **Non legge** le conversazioni né il contenuto degli altri file.

## Cosa manda a Haiku
Il pannello usa il modello Haiku tramite Claude Code, con il tuo account, come le sessioni normali. Manda solo:
- **Descrizioni:** nomi e descrizioni di skill, plugin e comandi installati (i primi 600 caratteri di ognuna), per tradurle e assegnare una categoria.
- **Profilo automatico:** nomi di skill e plugin installati; quante volte hai usato le skill e i plugin più usati; nomi e primi 25 file e cartelle degli 8 progetti più recenti; i primi 600 caratteri del `CLAUDE.md` di quei progetti e i primi 1.000 di `~/.claude/CLAUDE.md`.
- **Consigli:** il profilo (automatico e scritto a mano), il nome del progetto aperto con i suoi primi 40 nomi di file, l'elenco dei plugin disponibili nei marketplace configurati e quelli che hai nascosto.

Niente conversazioni, niente contenuto dei file oltre all'inizio dei `CLAUDE.md`.

### Disattivare il profilo automatico
Apri `~/.claude/strumenti-profilo.md` (pulsante **correggi** nel pannello) e scrivi, su una riga a sé fuori dai commenti:

```
automatico: no
```

Dalla prossima apertura del pannello il profilo non viene più ricavato e non si manda nulla a Haiku per il profilo, neanche i `CLAUDE.md`. I consigli continuano a usare solo le voci che scrivi tu nel file. Per riaccenderlo togli la riga.

## Cosa scrive
- `.claude/settings.local.json` del progetto, solo dopo la tua conferma.
- In `~/.claude/strumenti-cache/`:
  - `descrizioni-<lingua>.json` per le traduzioni;
  - `profilo-<lingua>.json` per il profilo automatico;
  - `consigli-<lingua>.json` per i consigli, divisi per progetto;
  - `nascosti.json` per i plugin che hai nascosto.
- `~/.claude/strumenti-profilo.md`, un modello vuoto, solo se non esiste.

## Quanto costa
Tutte le chiamate usano Haiku con poco ragionamento. Con un abbonamento Claude i token vengono contati nel tuo utilizzo; con una chiave API sono fatturati ai prezzi di Haiku. Ogni aggiornamento scrive nella conversazione una riga grigia con i token usati.
- **Descrizioni tradotte:** circa 1 centesimo di dollaro la prima volta per ogni lingua. Poi vengono tradotte solo le descrizioni nuove o cambiate. Una descrizione che fallisce 3 volte di fila non viene più ritentata, finché la descrizione originale non cambia.
- **Profilo automatico:** circa 0,04 centesimi. Si rifà al massimo una volta a settimana, o prima se gli strumenti installati cambiano molto.
- **Consigli:** circa 0,2 centesimi. Si rifanno al massimo una volta al giorno per progetto, o prima se cambia il profilo.

## Installazione
Il repository è sia il plugin sia un marketplace (`claude-toolbox`). In Claude Code:

```
/plugin marketplace add theveldtstudio/claude-toolbox
/plugin install toolbox@claude-toolbox
```

Poi apri una nuova sessione e lancia `/toolbox`.

Per aggiornare: `/plugin marketplace update claude-toolbox`, poi apri una nuova sessione.

## Sviluppo
Dopo aver modificato i file alza `version` in `.claude-plugin/plugin.json`. Controlli: `claude plugin validate .` e `claude plugin test .`.

## Licenza
MIT, vedi [LICENSE](LICENSE).
