# 📘 Agent Desktop – User Guide

**Version 1.0.0** · Electron-based desktop app for multiple LLM providers

### Lesefluss im Chat

Neue und geladene Nachrichten verwenden dieselben Textabstände: Zeilenhöhe
1.5, klar getrennte Markdownabsätze und kompakte Listen mit hängendem Umbruch.
Die gewählte Schriftgröße bleibt erhalten. Nutzertext behält eingegebene
Zeilenumbrüche; Markdown, Codeeinrückungen und Tabellen bleiben unverändert
interpretierbar. Lange Links umbrechen, Codeblöcke und Tabellen bleiben bei
Bedarf horizontal scrollbar.

### Claude Code: mitgelieferte Runtime

Die App liefert Claude ACP **0.97.0**, Agent SDK **0.3.310** und die passende
native CLI **2.1.310** gemeinsam aus. App-Updates bringen die geprüfte Runtime;
alte Adapter-Versionspräferenzen blockieren dies nicht. Lokaler Start benötigt
keine npm-/npx-Installation und keine separat installierte `claude`-CLI.
Anmeldung und Modellkommunikation benötigen weiterhin Internet.

Unter **Einstellungen → Provider → Claude Code → Anmelden** öffnet sich die
mitgelieferte CLI im Terminal. Danach **Status prüfen**. **Trennen** meldet über
dieselbe CLI ab; die übliche Claude-Anmeldung kann mit anderen Claude-Werkzeugen
geteilt sein. Die App aktualisiert keine separate System-Claude-Installation.
Fehlt die mitgelieferte Runtime, App neu installieren statt globale CLI updaten.

Der eigene Claude-Code-Reiter und die Auswahl für neue Chats erscheinen nur
bei vorhandener Runtime und bestätigter Anmeldung. **Status prüfen** zieht
die Reiter nach Anmeldung oder Abmeldung nach. Die Anmeldemöglichkeit unter
**Provider** bleibt auch ohne Verbindung sichtbar. Bestehende Chats und
gespeicherte Einstellungen werden beim Ausblenden nicht gelöscht.

Nur im **Entwicklermodus** kann eine exakte andere Adapterversion bewusst getestet
werden (Download möglich). Die Einstellungen zeigen Release und aktiven
**Entwickler-Override**. Zum Zurücksetzen die angezeigte Release-Version eingeben
und bestätigen. Ohne Entwicklermodus gilt wieder das App-Release. Bereits laufende
Prozesse bleiben bei ihrer Version bis zum regulären Neustart; nichts wird im
Gespräch ausgetauscht. Es gibt kein automatisches npm-latest-Runtimeupdate.

**Claude Code (SSH)** läuft auf dem Remotehost mit derselben ausgewählten
Adapterversion, nicht mit den lokalen App-Dateien. Dort sind Node ≥22, npm,
gegebenenfalls Downloadzugang und eine Remote-Claude-Anmeldung nötig.
Die App richtet ohne ausdrückliche Aktion keinen Remotehost ein.

---

## Table of contents

1. [Overview](#overview)
2. [Getting started](#getting-started)
   - [Requirements](#requirements)
   - [Installation](#installation)
   - [Initial configuration](#initial-configuration)
   - [First chat](#first-chat)
3. [User interface](#user-interface)
   - [Titlebar](#titlebar)
   - [Sidebar](#sidebar)
   - [Main area](#main-area)
   - [Session statusbar](#session-statusbar)
4. [Features in detail](#features-in-detail)
   - [Multi-session management](#multi-session-management)
   - [Chat](#chat)
   - [File drag & drop](#file-drag--drop)
   - [Skills](#skills)
   - [Agents](#agents)
   - [MCP servers](#mcp-servers-anbindungen)
   - [Backlog](#backlog)
   - [Session actions](#session-actions)
   - [Session resume](#session-resume)
   - [Settings](#settings)
   - [Themes](#themes)
5. [Keyboard shortcuts](#keyboard-shortcuts)

---

## Overview

Agent Desktop wraps multiple LLM providers (primarily the GitHub Copilot CLI, plus Anthropic, Gemini, OpenAI, GLM, Ollama) in a modern chat interface. Instead of working on the command line, you interact through a graphical application — including multi-session tabs, a sidebar for sessions, skills and todos, context monitoring, and cost tracking.

---

## Getting started

### Requirements

| Requirement | Details |
|---|---|
| Operating system | Windows 11 (primary), Linux, macOS |
| License | GitHub Copilot (active subscription) — only for the Copilot provider |
| Runtime | Node.js 22 or higher for source checkout / SSH; packaged app includes its runtime |
| CLI | GitHub CLI with the Copilot extension installed (optional; only for Copilot) |

### Installation

```powershell
git clone https://github.com/JoeJohn1985/agent-desktop.git
cd agent-desktop
.\setup.ps1    # or manually: npm install
npm start
```

> **Tip:** the setup script `setup.ps1` installs all dependencies automatically.

### Initial configuration

The app opens directly in the chat interface, including on first launch.
Select and configure your provider in Settings; the regular provider login
and API-key controls remain available. Working directories and skill/agent
folders can be configured through the existing settings.
No setup wizard, tutorial popups or automatic starter-file generation runs.

### First chat

1. **Start the app** — an empty "New chat" tab opens automatically.
2. **Type a message** and send it with **Enter**.
3. The provider responds in streaming mode — you see the answer appear in real time.
4. The session is created automatically and appears in the sidebar.

---

## User interface

The interface consists of a sidebar, main area with tabs, and statusbar. There is no separate titlebar.

```
┌─────────────────────────────────────────────────────────────────┐
│            │  Tab 1 │ Tab 2 │ ➕                     _ □ ✕      │  ← Tabs / window controls
│ Funktionen ├────────────────────────────────────────────────────┤
│            │  🧠 Sonnet  🤖 Agent  📊 18%             ~12.5C  │  ← Session actions
│  Project   ├────────────────────────────────────────────────────┤
│            │                                                    │
│  Backlog   │                  Chat area                         │
│            │                                                    │
│  Images    ├────────────────────────────────────────────────────┤
│            │  📤 [  Type a message…                        ] ➤  │  ← Chat input
│  ⚙️        ├────────────────────────────────────────────────────┤
│            │  🔌 3  🛠 5  📂 ~/Projects                        │  ← Statusbar
└────────────┴────────────────────────────────────────────────────┘
```

### Tabs and window controls

The frameless window places minimize, maximize/restore and close controls at the right of the tab row. They remain visible while overflowing tabs scroll independently. Drag the free area between tabs and controls to move the window. The separate app-name/icon titlebar has been removed; the version remains in the sidebar footer.

The settings gear is in the tab row, immediately left of the right-sidebar toggle.

### Sidebar

The sidebar starts with the app icon and **Agent Desktop**. Below it, **Neuer Chat** and **Funktionen** form a compact vertical icon-and-text navigation list. The window controls remain in the tab row; there is no separate titlebar.

**+ Neuer Chat**, above **Funktionen**, opens the same provider chooser as the tab-row plus button. Choosing a provider opens a new chat, including when a functions page is active. Existing chats remain unchanged; the tab-row plus button and `Ctrl+T` remain available.

The sidebar is on the left edge. **Funktionen**, above **Project**, opens a full-page area with four subpages: **Skills**, **Anbindungen**, **Plugins**, and **Kostenübersicht**. The sidebar remains available. The last visited subpage is remembered until the app closes. Close the page or select a chat tab to return without losing the draft or stopping the session. Skills and MCP lists are no longer separate sidebar sections; Plugins no longer has a fixed chat tab.

#### 📂 Project

- **Session cards** show the provider icon and name. Hover a card to reveal its **⋮ menu**: **✏️ Umbenennen** (rename in place), **📁 Ordner festlegen/ändern**, **🗑️ Session löschen**.
- **Click** a card to open the session in a new tab.
- The header's **⋮ menu** holds the **search field** — opens with the input already focused, filters the list live while typing, and resets back to the full list once the menu is closed (it's a "find & open" tool, not a persistent filter).

> **Note:** only named sessions are shown in the sidebar. Unnamed sessions exist only as open tabs.

#### 🧠 Skills (Funktionen)

- Lists only user-wide skills, grouped by provider and source directory, independently of the active chat (also works without a chat). Copilot uses the actual native CLI catalog (personal, custom and plugin sources), not an app-configured folder the CLI may not discover; Claude Code uses `~/.claude/skills/`; API providers use their existing app-managed directories.
- The model decides on its own whether a skill is relevant and reads it via its file tool — nothing is force-fed into every prompt by default.
- All skill rows use the app-standard toggle. Copilot's **Aktiv / Deaktiviert** toggles persist the native CLI configuration by skill **name**, across all same-name sources, including project skills. Status comes from `copilot skill list --json`, never an app preference. Failures are shown. Other providers and unsupported shared sources show a disabled, indeterminate toggle with an explicit unavailable/unknown-status label; this does not imply the skill is disabled or add a new activation backend.
- This is separate from the **🛠️ Skills** dropdown in Session Actions, which controls only the active tab's explicit prompt overrides. Disabled Copilot names are filtered from discovery and checked again before prompt enrichment. Other selections survive reloads and tab switches.
- Previously loaded instructions are not erased. **Do not assume restart, resume or a new session removes a disabled skill from Copilot ACP:** the isolated live probe did not establish runtime exclusion. See [live evidence and limits](NATIVE-SKILLS-LIVE-TEST.md).
- Project skills, CLI builtins and remote SSH sources are not user-wide local management sources. Equal names across providers remain separate; an identical shared directory is displayed once with its provider identities.
- The header's **⋮ menu** holds **↻ Skills neu laden**. Skill files are managed in the provider's folders.

#### 🔌 Anbindungen (Funktionen)

- Shows app-managed and native MCP servers with their source and live status. Central management is available regardless of the active chat provider; using the connections in a chat remains Copilot-only.
- **Server verwalten / hinzufügen** opens the existing server editor. Per-server menus retain connection, editing, enable/disable, logout and removal actions.

#### Chat-Info

The right sidebar shows **Chat-Info** above the backlog for the selected chat:

- **Arbeitsverzeichnis (CWD)** shows the full working directory, wrapping long paths.
- **MCP-Server** counts servers confirmed available to this chat. Configured-only, disabled or failed servers are not counted; app bridges are counted once as their logical server.
- Missing session data shows **Noch nicht bekannt**, not zero. A confirmed empty list shows **0 verfügbar**. Providers without live MCP status remain unknown.

The information follows tab changes and live session updates without additional connection probes or model requests.

#### ✅ Backlog

Backlog is in the right sidebar, not the left navigation. The icon immediately left of minimize toggles this sidebar. It starts closed; its state is not saved across app restarts. It sits beside the chat or functions page without covering the content.

> This section is only visible when a session is loaded.

- **Todo list** with checkboxes and drag & drop to reorder.
- The header's **⋮ menu** holds the **"New todo…" input** (press `Enter` to add — no separate button) and **🔄 Nächste 5 Todos an Chat senden** (sends the next 5 open todos as a prompt).

#### 🖼️ Images

- **Thumbnail gallery** of images from the configured images folder.
- **Click** opens the lightbox view.
- 🗑️ **Delete** and an **"Open folder"** button.

#### Footer

- ⚙️ **Settings button** — opens the settings.

### Main area

#### Tab bar

- Each tab corresponds to its own chat session.
- ➕ **New tab** — creates a new, empty session.
- **Double-click** a tab title to rename it.
- ✕ **Close button** per tab.
- **Status badge** "Working" while the provider is responding.

#### Session actions bar

Immediately above the entire message input bar you control the active session.
The actions remain outside the text editor and share the lower input area's
background and top boundary; the conversation scrolls independently above it.
On narrow windows the actions wrap. Model, mode and context menus open upwards
when there is more room above, stay within the viewport and scroll if needed.
Reasoning choices open in a separate panel beside the model menu, switching to
the left when space on the right is insufficient. Both panels stay above the
composer and scroll independently when needed.
Left to right: provider label, model, mode/agent and approval controls, followed
by Gemini's provider-specific action when applicable. Context and today's costs
sit on the right. The cost amount itself opens the existing cost overview
(click, Enter or Space); there is no separate cost icon. Usage details remain
available in its tooltip.

| Element | Description |
|---|---|
| **🔌 Provider** | Read-only backend label for this tab, chosen when creating it. API providers need a key (Settings → API providers) |
| **🧠 Model name** | Opens the model dropdown (shows only the selected provider's models; per tab, persistent) |
| **🤖 Mode** | Opens the mode/agent selection dropdown |
| **📊 XX%** | Context dropdown — shows usage, opens a detail panel, or runs compact/clear |
| **Heute: XX.XX AIC · $X.XX** | Opens the cost overview. Copilot: today's CLI-recorded consumption for this session and its USD equivalent (100 AIC = $1); total consumption remains in the tooltip. Other API providers retain their daily token-based estimates; subscriptions show their quota status. |

#### Chat area

- **User messages** appear on the right, **assistant responses** on the left.
- Messages are rendered as **Markdown** with syntax highlighting.
- **"Thinking" sections** show the AI's reasoning (collapsible).
- **Tool calls** show a short, length-capped summary line (both the call and its result); click to expand the full, untruncated text — nothing is lost, just not dumped as a wall of text by default.
- **Skill/Agent tags** show which skills/agents were force-activated via the sidebar toggle when sending (automatic, model-chosen skills/agents don't show a tag).
- **Chat search** via `Ctrl+F`.
- A **scroll-to-bottom button** jumps to the end of the chat.

#### Chat input

- **Textarea** with the placeholder "Type a message…"
- **Rich-text toggle** (✏️) — switches to the rich-text editor.
- **Send button** (or `Enter`).
- `Shift+Enter` for a line break (textarea mode).

##### Rich-text editor

Clicking the ✏️ button enables rich-text mode:

- **Formatting toolbar**: **B**old, *I*talic, bullet list (UL), numbered list (OL).
- **Send:** `Ctrl+Enter` (Enter = line break).
- Formatting is automatically converted to Markdown on send.

### Session statusbar

At the bottom, the statusbar shows contextual information about the active session:

| Icon | Information |
|---|---|
| 🔌 | Number of connected MCP servers |
| 🛠 | Number of active skills |
| 📂 | Current working directory (CWD) — click to change |

---

## Features in detail

### Multi-session management

| Action | How to |
|---|---|
| **New session** | Click the ➕ tab → send a message → the session is created automatically |
| **Resume session** | Click the session card in the sidebar |
| **Rename session** | Double-click the tab title, or hover a session card → ⋮ → ✏️ Umbenennen |
| **Delete session** | Hover the session card → ⋮ → 🗑️ Session löschen → confirmation dialog |
| **Choose CWD** | Click 📂 in the statusbar, or hover a session card → ⋮ → 📁 Ordner festlegen/ändern |

Both rename entrypoints update the same saved name, sidebar and all matching
open tabs. A name is shown as saved only after persistence succeeds. Failed
renames keep the input available for retry.

Naming a chat before its first message saves an app-managed draft, not an
empty Copilot session. It remains available in the sidebar with its chosen
provider and folder; the real provider session is created on the first message.
Unnamed chats also retain their folder, provider, model/reasoning and approval
setting when open tabs are restored.

Existing session preferences are migrated without deleting their old entries
or changing native transcripts. Missing local CWD metadata is read from the
provider's own stored files where available. Remote SSH paths are never inferred
from local folders; unavailable metadata is reported, not replaced with a
supposedly confirmed default. A saved SSH session is not reopened against a
different configured host.

Changing the folder of an existing Claude Code session starts a new session
with the current name and configuration. The name follows the new chat in the
sidebar; the old native session and its metadata remain intact without a
duplicate sidebar card. Folder changes are refused while a reply is running.

### Chat

- Messages are rendered as **Markdown** with full syntax highlighting.
- **"Thinking" blocks** — collapsible for more transparency.
- **Tool calls** as collapsible cards.
- **Search:** `Ctrl+F` opens the chat search.

### File drag & drop

Drag files directly into the chat area — the file paths are sent as context to the provider.

### Skills

- Skills are `SKILL.md` files. Copilot reads its own `~/.copilot/skills/`;
  Claude Code reads its own native `~/.claude/skills/` (Claude Code discovers
  these itself — we don't inject an index for it, that would just load the
  same skills twice). Anthropic, OpenAI, GLM and Ollama each have their own
  app-managed `~/.agent-desktop/<provider>/skills/` — created automatically on
  first launch.
- Exposed to the model as a lazy index (name + description + file path), not
  inlined eagerly. The model reads a specific `SKILL.md` itself, via its file
  tool, only once it judges it relevant to the current task.
- Functions / Skills lists user-wide local sources only, including empty directories and source-specific errors.
- **Toggle switch** in the Session Actions dropdown force-activates a skill for the next
  message — an explicit override on top of the automatic, model-driven
  selection.
- Files are managed in provider folders; this page adds no editor. Copilot alone offers native, name-scoped global enable/disable configuration; this is not the per-tab prompt override.
- Project skills remain available in Session Actions through each provider's existing discovery rules.

### Agents

- Same folder structure as Skills — Copilot's own `~/.copilot/agents/`, every
  other provider's own `~/.agent-desktop/<provider>/agents/`. Files follow the
  `*.agent.md` format with YAML frontmatter (`name`, `description`, `tools`).
- Unlike Skills, agents are a **persona switch**: once the model judges a task
  matches an agent's description (from the same lazy index as Skills), it
  reads that agent's file and adopts its approach for the rest of the task —
  within the same conversation, not a delegated, isolated sub-agent run (that
  is a separate, not-yet-built feature).
- Agents are no longer listed or toggled in the sidebar. Agent files and
  provider-native discovery remain available.
- **Project agents**: from `.github/agents/` in the active CWD.

### Instructions

- Direct-API providers only (Anthropic, OpenAI, GLM, Ollama) — Copilot and
  Claude Code already have their own native instructions discovery
  (`.github/copilot-instructions.md` / `CLAUDE.md`, read by the CLI itself)
  and don't need this.
- Each provider gets its own `~/.agent-desktop/<provider>/instructions/` with
  flat `*.instructions.md` files (YAML frontmatter `name`/`description` + a
  markdown body).
- **No sidebar UI and no on/off toggle**: every file present is always
  inlined in full into the system prompt for every message — unlike
  Skills/Agents, there's no "the model decides whether to read it" step,
  since instructions are meant to apply unconditionally. Dropping a file into
  the folder activates it; removing it deactivates it.
- **Not** additive to Copilot's global `copilot-instructions.md` — each
  direct-API provider uses only its own instructions folder, kept separate so
  it's clear which instructions apply to which provider. Settings → Features
  shows which providers support it.

### MCP servers (Anbindungen)

- **App-managed servers:** Open **Funktionen → Anbindungen → Server verwalten / hinzufügen**.
  Enter a unique name, the HTTPS endpoint and its transport (**HTTP** for
  Streamable HTTP, or **SSE** for legacy SSE), then save and click **Verbinden**.
  Complete the authorization in your browser if the server requires OAuth.
  The app stores credentials with OS encryption and refreshes tokens itself.
  Plain HTTP is supported only for local endpoints.
- **Automatic startup:** Enabled servers connect in the background when the app
  starts, using saved credentials and token refresh. Disabled servers are skipped.
  Startup never opens an authorization browser; if a new login is required, the
  status shows **Anmeldung erforderlich**.
- **Server actions:** Use the **⋮** menu directly next to the server in the sidebar
  or management dialog to connect, disconnect, edit, enable/disable, log out or
  remove it. **Bearbeiten** opens the form; ⚙ remains available for adding servers.
- **Trennen / Anmeldung abbrechen** closes the connection or cancels a pending
  login; **Abmelden** additionally clears saved credentials. Disabling a server
  removes its tools from subsequent Copilot sessions. Changes apply before the
  next message, preserving the existing native session.
- The `(App)` badge and status describe the remote connection, not merely
  Copilot's connection to the local bridge. Empty Copilot MCP sections remain
  visible so the management button stays accessible.
- App-managed connections are currently **Copilot-only** and support anonymous
  servers or OAuth with dynamic client registration. Static client credentials,
  custom authentication headers, sampling, elicitation, resource subscriptions,
  logging control and experimental tasks are not supported.
- The **badge** shows `connected/total`.
- **Project MCP** (`Project` badge): from `.github/mcp.json` in the active CWD.
- **Copilot connection:** Copilot CLI loads its user, workspace, and plugin MCP
  configuration itself. Agent Desktop does not resend those servers through
  ACP; the sidebar still reads the CLI configuration. This avoids duplicate
  configuration conflicts. For app-managed servers, Copilot receives only local
  stdio bridges through an app-owned startup configuration
  (`--additional-mcp-config`), not through ACP's server list; the app performs
  remote OAuth. Remove duplicate native remote
  entries yourself if necessary; the app never edits the CLI configuration.
  Compatibility with your particular remote server must still be verified.
- An empty native server list must remain valid JSON: `{"mcpServers":{}}`.
  Leaving `~/.copilot/mcp-config.json` as a zero-byte file causes the CLI to
  reject its MCP configuration, including startup loading.

### Backlog

| Action | How to |
|---|---|
| **New todo** | Type text → ➕ or `Enter` |
| **Check off** | Click the checkbox |
| **Delete** | 🗑️ button |
| **Reorder** | Drag & drop |
| **Sync** | 🔄 button → first 5 open todos as a prompt |

### Plans (across providers)

Plans are ordinary markdown files under `plans/` in your project — one file per
plan, e.g. `plans/reasoning-effort.md`. They exist so you can work something out
in one provider's session and continue it in another's: ask one agent to write a
plan, then in a session with a different provider ask it to carry that plan out.

There is nothing to click. The agents know the convention because Agent Desktop
keeps it in their own global instruction files:

| File | Written when |
|---|---|
| `~/.claude/CLAUDE.md` | the `claude` CLI is installed |
| `~/.copilot/copilot-instructions.md` | the `copilot` CLI is installed |

The app only ever touches a marked block in those files
(`<!-- agent-desktop:plans:start … end -->`) — everything else you have written
there stays untouched. The text itself comes from `~/.agent-desktop/plans.md`,
which is created on first start and never overwritten afterwards: **edit that
file if you want to change the wording or the rules.** Changes inside the block
in the target files are replaced on the next start, so make them in the source.

The `plans/` folder is not created up front — the agent creates it when it
writes the first plan.

Two current limits: the direct API providers (Anthropic, OpenAI, GLM, Ollama,
Gemini) don't get the convention yet, and for Claude Code over SSH the
instruction file lives on the remote host, which the app can't write to.

### Session actions

#### 🧠 Model selection

Opening the Copilot model dropdown (or focusing its default-model field in
settings) refreshes the signed-in account's catalog
through a separate, prompt-free CLI discovery. The saved list stays usable
while loading; the open menu and settings update when discovery completes.
Successful results are cached for one minute; failures are shown explicitly
and leave the previous list intact. No existing chat is restarted, no selected
model is changed, and no CLI update is installed by discovery. Sending another
message in a running chat is not a catalog refresh. Duplicate model IDs
(including `auto`) are shown only once, also when restoring a saved catalog.

Chat, default-model settings and the automatic-compaction model selector share
the same current catalog and ordering. Models are grouped by manufacturer:
Claude Haiku → Sonnet → Opus, GPT Luna → Terra → Sol, then other GPT models;
Auto stays first. AIC/subscription badges are not repeated on model entries:
billing follows the provider integration. Catalog refresh also updates an open
compaction selector without changing its selected rule or unsaved threshold.

Opens the tab-specific model dropdown. Every model entry also shows its saved
reasoning level (`Standard`, `low`, `medium`, `high`, `xhigh` or `max`). Hover
over an entry or focus it with the keyboard to open its reasoning submenu.
Selecting a level selects the model and reasoning combination together.

This works identically for GitHub Copilot and Claude Code (both the local and
the SSH variant) — the reasoning levels are the same fixed set for every
model, no per-model or per-session lookup needed.

- Per tab; persistent across app restarts
- Default: `claude-sonnet-4.6`
- Each model keeps its own reasoning level within the tab/session
- `Standard` uses the backend's own default and does not add an override
- Changing reasoning takes effect before the next prompt; the current prompt is
  not interrupted
- On Copilot, a reasoning change transparently restarts the ACP process (a
  spawn-time flag); a model-only change does not. On Claude Code, reasoning is
  applied as a live session setting — no restart either way.

Direct API providers (Anthropic, OpenAI, GLM, Ollama, Gemini) keep their
existing model selection without a reasoning submenu.

**Defaults per provider.** Settings → the provider's own tab has both a
*Standard-Modell* and a *Standard-Reasoning*. A newly opened tab of that
provider starts on that combination; the 🧠 menu still overrides it per tab and
model at any time. `Standard` means no override is sent at all, leaving the
choice to the backend. Reopened or resumed tabs are unaffected — the levels
they already carry per model are the more specific answer and keep priority.

#### 🤖 Mode

Selects the mode/agent for the active tab (e.g. Agent, Autopilot).

#### 📊 Context dropdown

Clicking the button (`📊 18%`) opens a dropdown with three actions:

**Show context**
- Detail panel with token usage, categories, and percentage
- Color coding: 🟢 green (≤ 60%), 🟡 yellow (61–80%), 🔴 red (> 80%)

**Compact**
- Summarizes the conversation so far and frees up context
- The % display updates automatically afterwards

**Clear**
- Clears the entire session context
- After clearing, `/context` is queried automatically — if the value drops to 0%, the button shows `📊 0%`

> **Tip:** when usage is red, use **Compact** or **Clear** to make room.

**Provider-specific automatic compaction**

Each provider's settings tab has **Automatische Komprimierung** beside model
and reasoning. Activation applies to the provider. The usual utilization rule
is an integer **1–95%**, default **50%**. Copilot additionally offers a model
selector and a read-only unit derived from pricing: **Tokens** with a price
boundary, otherwise **%**. The model selector edits its
rule, it does not change your chat model. Rules apply to existing/new tabs,
model switches and scheduled tasks through the same main-process path.

For a Copilot model with an official price tier and no saved policy in the matching unit,
the default is **240000 current-context tokens** at a **272000 input-token
price boundary**. All price boundaries use 88%, rounded to the nearest step
with two significant decimal positions (for example 400000 → 350000).
Official model entries without an increased tier use the normal 50% rule and
are identified as a known uniform tariff, including entries without a `tier`
field. Only a missing official model match is labelled “Preis unbekannt”;
static or LiteLLM fallback prices are not official evidence.
The source and its last successful retrieval time are displayed. Official
prices refresh daily through the existing cached pricing loader, independently
of the weekly LiteLLM fallback. Offline use retains the original cache timestamp.
Automatic defaults follow updated prices and model selection without storing
the suggestion as a custom value, including when toggling activation.
**Zurück zur Automatik** removes the selected model's override (or explicitly
opts that model out of a legacy provider rule), preserving every other rule.
Saved rules remain stored. A rule in a different unit is not converted or used:
the displayed automatic suggestion applies instead, with an explanatory notice.
Matching-unit custom thresholds and provider activation remain effective.
Editing one model preserves all other model rules.

The price boundary is shown from GitHub's official pricing YAML, not inferred
from the context-window size. Higher thresholds are **allowed**, with a visible
“Kosten können steigen” warning. There is **no hidden price cap**. Percentage
rules cannot be converted to input tokens without a backend-reported window;
settings warn about that uncertainty, and the actual end-of-turn check warns
when a measured window puts the configured percentage over the price boundary.
Token rules need a current used-token measurement, not lifetime input/output
totals. Invalid values and save failures are displayed.

The app checks only after the complete successful response, including every
tool, has settled. It skips running, cancelled, failed or tool-limit-exhausted
response runs. Questions in the response, earlier permission requests and
individual tool failures do not suppress the check after the whole prompt
has completed successfully. Completion is determined by the backend lifecycle,
not by interpreting the answer text.

This applies equally to background tabs and scheduled sessions without
bringing successful runs to the foreground. Prompts and silent commands wait
until the check, compaction and context refresh finish. Duplicate completion
events and compaction's own completion cannot create a repeat loop.

For Copilot, percentages refer to the context utilization actually reported by
the backend (`/context`, or native context usage), not an assumed 272k/922k
window. Every Copilot session starts with `--context long_context`, requesting
the largest window for any model (CLI ≥1.0.95 applies it to new and resumed
ACP sessions). Verified with CLI 1.0.98: a model without a larger window
(GPT-5.3-Codex) starts and runs normally and reports its 272k default window,
so the flag is a safe request, not a guarantee. The effective window is always
the one reported by `/context`. With CLI 1.0.104, even selecting the already
active model via ACP resets Sol from 922k to 272k. The app now trusts the model
confirmed by new/load and skips that redundant selection. Isolated tests with
the corrected app client report 922k for both new and resumed Sol sessions.
Real Copilot model changes now restart only the tab's CLI process before the
next prompt, then reload the same session with the selected `--model` and
`--context long_context`, without ACP model selection. Running requests are
not interrupted. Identical models do not restart; a simultaneous reasoning
change shares the same restart. Existing MCP/approval restarts also use the
new selection. A failed resume or missing/contradictory model confirmation
is reported as an error rather than silently replacing history or selecting
the model through ACP. Other providers retain their existing behavior.
An isolated CLI 1.0.104 test verified Sol → Sonnet 5.5 → Sol with `/context`
936k → 922k; Sonnet's ACP usage separately reported 872k. This is not a
provider-window guarantee for other models or CLI versions.
The existing context check warns once per observed Sol 272k fallback, and the
context detail panel retains that warning alongside the actual CLI output.
This diagnostic uses the reproduced Sol comparison, not a universal model
capacity assumption; other models are not flagged based on their window size.
Effective capacity and compaction calculations remain backend-reported.
Missing usage explicitly skips automatic compaction; no model-window guess
is used for Copilot. Native CLI compaction and manual **Compact** remain
independent of this setting.

This is not a hard cost limit: one task can cross a price boundary before the
app is allowed to compact, and the summarization request itself can incur costs.
Enabling long context alone is not the same as crossing the per-request input
price tier; accumulated session tokens are not the pricing threshold.

Direct APIs summarize through their own provider without executing tools;
these summary requests can incur API costs and their reported tokens are
included in usage accounting. After summarization, utilization
is unknown until the next measured request, rather than displaying a fictitious
0%. Compaction failures appear in the chat and, for scheduled sessions, in
the run history with an attention marker. There is no automatic retry within
the same response.

#### 🔧 Session tools

Opens a popup for session-specific tool denials:

- **Add tool:** enter a shell command (without `shell(...)`) and click ➕
- **Toggle:** turn a denial on/off
- **Delete:** 🗑️ button

> **Note:** every change restarts the ACP process automatically. The session is preserved — no data loss.

#### Cost display and cost page (📈)

For Copilot, the session bar shows **today's CLI-recorded AIC consumption
for this session** and its USD equivalent, including use before an app restart.
Today is a **working day**: it runs from 05:00 local time (inclusive) to the
next 05:00 (exclusive), so work past midnight stays in the same day (23/25-hour
DST days are handled). The cost page chart and its day/week/month periods use
the same 05:00 boundary. The tooltip retains the entire
session total; the cost page remains available.
The source is `session.usage_checkpoint.data.totalNanoAiu` in that session's
`events.jsonl`, not a token-price estimate. The tooltip includes the checkpoint
time. This is recorded consumption, not proof of a GitHub account charge.
Missing or unsupported data displays **Verbrauch nicht verfügbar**; the app
does not fall back to an estimate or silently show zero.

CLI-reported per-call Nano-AIC amounts keep their exact time when they
reconcile with a checkpoint increment. Calls without their own usage record
(for example context compaction) only show up in the checkpoint increment:
recorded calls keep their exact time, and the remainder counts at the time of
the checkpoint that reports it (working-day baseline, no guessing about
midnight). Only a checkpoint without a known start (no previous checkpoint and
no `session.start`) is not charged to today; then the bar shows
**Heute: mindestens X AIC · $Y** (or **Heute: Kosten nicht vollständig
zuordenbar** if nothing is safely assigned), with the details in the tooltip.
Pending records without a confirming checkpoint also prevent a complete daily
figure until the checkpoint arrives. The display updates at 05:00 and on window
focus without a new prompt.

After a session's CLI data is loaded, the cost page uses checkpoint increments
at their original timestamps. Older estimates for that session are excluded
from the chart but retained in storage. Repeated reads do not duplicate costs.
Clearing history removes stored entries; loading a Copilot session again
reimports its CLI-recorded history. Direct-API session bars sum today's
persisted, timestamped USD entries for that session (still marked as token-price
estimates); their accounting and the Claude subscription quota display are unchanged.

The **📈 icon** next to it opens the **cost page** — a dedicated full-screen page (like the plugin marketplace, not a modal) with:

- **Day/week view** (toggle in the header)
- **Stacked bar chart**: each session has its own color
- **Breakdown**: cost per session + grand total
- **🗑️ Clear history** and **✕ Close** in the header

### Session resume

Reopening a saved session restores its full history in the tab and scrolls to the latest message — for every provider, each reading from that provider's own history store (Copilot's `events.jsonl`, Claude Code's own transcript, or the direct-API session store).

### Costs and token usage

The costs page (💰 in the session-actions bar) charts spend in USD per period,
broken down by provider or by session.

Below that, **Claude tokens per 5-hour window** lists how many tokens were
consumed in each of Claude's subscription limit windows. Hover a row for the
split into input, output, cache read and cache write.

Two things worth knowing about that list:

- **It only covers usage since this feature was installed.** Claude's `/usage`
  reports the *current* window and the running session's totals — there is no
  history to fetch, so the app builds one by recording what it observes after
  each turn. It starts empty.
- **Windows are grouped by the reset time Claude reported**, not by counting
  back in 5-hour blocks. Claude's windows start with your first message and so
  don't tile the clock without gaps; computing boundaries would invent windows
  that never existed.

Clearing the cost log (🗑️) clears this list too.

### Settings

Open the settings via the ⚙️ icon in the sidebar footer. Settings are organized by scope — app-wide, then one tab per actually-connected provider — rather than one grab-bag of mixed global/provider-specific options:

#### App tab

Everything that applies across every provider, not to one specific backend.

| Setting | Options |
|---|---|
| **Theme** | Light, Dark |
| **Chat font size** | 12–24 px (slider) |
| **Notification sound** | On / Off |
| **Default provider** | Provider new tabs and "+" start with |
| **CWD** | Working directory every provider uses by default (requires an app restart) |
| **Images folder** | Gallery folder, provider-independent (requires an app restart) |
| **Developer mode** | Enables the test runner (🧪) and developer console (🖥️) in the sidebar, and the update notice for the Claude Code ACP adapter (see below) |

Every setting here auto-saves the moment you change it — no separate "Save" button. CWD/Images folder still need a full app restart to actually take effect (shown via a toast), since those are read once at startup.

**On the Claude Code adapter update notice:** the app pins one exact version of
the `@agentclientprotocol/claude-agent-acp` package — the one verified to work.
That package releases often, and its releases have broken things here before
(0.75.0 changed the `/usage` output format, which silently emptied the
subscription display). Updating it is therefore not a routine action, and the
notice only appears in developer mode. Without developer mode the app simply
stays on its pinned, working version — no check runs and nothing is shown.

#### Provider tab

Here you store API keys for the direct LLM providers (e.g. Anthropic). The keys are stored **encrypted via the OS keychain** and never leave the main process.

- One masked key field per provider with **Save**/**Delete** and status (set/empty).
- Once a key is set, the provider can be selected in the session bar (🔌) — and gets its own settings tab, see below.
- Direct-API tabs run fully agentic (own tool loop) with exact token cost accounting, prompt caching, and automatic context compaction. Every direct-API provider persists its conversation history under the hood, but session resume (rename → sidebar list → reopen) is currently only exposed for **Gemini**, alongside Copilot and Claude Code.

#### Per-provider tabs

A dedicated tab per provider that's actually usable right now: **Copilot** is always present (static, its native CLI configuration); **Claude Code** appears when its bundled runtime is available; the direct-API providers appear once a key is stored. Ollama needs no key, so its equivalent signal is a saved base URL on the Provider tab (defaults to `http://localhost:11434/v1`) — the tab appears once you've saved one. Each tab only shows what applies to that provider:

| Tab | Contains |
|---|---|
| **Copilot** | Default model, its native Sessions/Skills/Agents folders (browse, auto-saves), its own `copilot-instructions.md` editor, "allow all paths", additional directories, manual-approval default, its own **Verbotene Shell-Tools** deny list |
| **Claude Code** | Default model, its native `~/.claude/skills/` (read-only, opens in the file explorer — Claude discovers this on its own), its app-managed Agents folder, and its own `~/.claude/CLAUDE.md` editor (same idea as Copilot's) |
| **Anthropic / OpenAI / GLM / Ollama** | Default model, its Skills/Agents/Instructions folders (auto-created under `~/.agent-desktop/<provider>/`, read-only, opens in the file explorer), and its own **Verbotene Shell-Tools** deny list |
| **Gemini** | Default model, session resume (rename a tab to save it, reopen from the sidebar) — kept context-light otherwise, no Skills/Agents/Instructions/deny list (no shell tool) |

Each provider's shell-tool deny list is fully independent — blocking `git push` for Anthropic doesn't affect Copilot or any other provider. Claude Code has its own approval mechanism instead and isn't part of this at all.

Tool blocking is configured only in the provider settings, not separately for
individual chat tabs. Previously saved session-specific tool blocks are ignored;
the per-tab approval toggle and native permission requests remain available.

#### Features tab

A comparison matrix of which core features each provider currently supports — unsupported ones are automatically hidden in that provider's active tab.

#### Shortcuts tab

Allows customizing all configurable shortcuts. Click **"Change"**, press the new combination (`Esc` cancels). **"🔄 Reset all"** restores all defaults.

> **Note:** the cost history is no longer a settings item but a dedicated page — see [Cost display and cost page](#cost-display-and-cost-page-) under session actions.

### Shortcut help

The ⌨️ icon in the sidebar footer (or `Ctrl+/`) opens an overlay with all currently active shortcuts, grouped by category. Changed shortcuts are highlighted.

### Themes

| Theme | Description |
|---|---|
| **Light** | Light default theme |
| **Dark** | Dark theme |

Switch via: **Settings → App → Theme**.

---

## Keyboard shortcuts

Configurable shortcuts can be customized via **Settings → Shortcuts**.

### Configurable

| Shortcut (default) | Action | Category |
|---|---|---|
| `Ctrl+T` | New tab | Tabs |
| `Ctrl+W` | Close tab | Tabs |
| `Ctrl+Tab` | Next tab | Tabs |
| `Ctrl+Shift+Tab` | Previous tab | Tabs |
| `Ctrl+L` | Focus input | Chat |
| `Ctrl+F` | Search chat | Chat |
| `Ctrl+/` | Shortcut help | UI |

### Hard-wired

| Shortcut | Action |
|---|---|
| `Ctrl+1` … `Ctrl+8` | Jump directly to tab 1–8 |
| `Ctrl+9` | Last tab |
| `Enter` | Send message |
| `Shift+Enter` | Line break in the message |
| `Escape` | Cancel action / close overlay |

---

> **Agent Desktop**
# Geplante Aufgaben

Unter **Funktionen → Geplante Aufgaben** lassen sich Copilot-Aufgaben anlegen,
bearbeiten, pausieren und löschen. Name, Prompt, Projektordner, Copilot-Modell
und erste lokale Datum/Uhrzeit sind Pflichtfelder. Die Auswahl **Wiederholung**
zeigt nur die jeweils passenden Felder:
- **Einmalig:** genau ein Termin.
- **Täglich:** ausgewählte Wochentage (standardmäßig alle, zum Beispiel nur
  Montag bis Freitag für Werktage).
- **Wöchentlich:** alle N Wochen an ausgewählten Wochentagen. Die Woche beginnt
  montags; das Raster bleibt an der Woche des Startdatums verankert.
- **Monatlich:** alle N Monate am Tag aus dem Feld Datum/Uhrzeit.
- **Jährlich:** alle N Jahre an Monat und Tag aus dem Feld Datum/Uhrzeit.
  Änderungen dieses Datums werden beim Speichern in die Wiederholungsregel übernommen.
  Bestehende komplexe Regeln bleiben beim Öffnen unverändert und werden in der Liste
  weiterhin vollständig beschrieben. Erst ausdrückliches Speichern ersetzt sie durch
  die aus dem Datum abgeleitete Regel; darauf weist das Formular hin.

N ist eine ganze Zahl von 1 bis 520. Jede sichtbare Wochentagsauswahl braucht
mindestens einen Eintrag. Das Startdatum mit Uhrzeit ist die Untergrenze,
nicht zwingend der erste passende Termin. Fehlende Kalendertage werden
übersprungen, nicht verschoben: der 31. entfällt in Monaten mit weniger Tagen,
der 29. Februar außerhalb von Schaltjahren. Ein Plan ohne mögliche Termine
(etwa ausschließlich 30. Februar) wird abgelehnt. Bestehende Wochenaufgaben
behalten ihre bisherigen Termine auch beim Bearbeiten von Name oder Prompt.
Die Zeitzone wird nicht angezeigt; die bei Anlage intern gespeicherte lokale Zeitzone bleibt auch nach einem Ortswechsel
maßgeblich. Bei Sommerzeitwechsel bleibt die lokale Uhrzeit gleich; eine nicht
existierende Wiederholungsstunde wird für diesen Termin um eine Stunde verschoben.
Eine doppelte Stunde im Herbst wird nur einmal ausgeführt. Ein Startdatum in
einer nicht existierenden Stunde wird als ungültig abgelehnt.

Die App muss laufen (minimiert genügt). Bei Start oder Aufwachen verpasste
Termine erscheinen als Erinnerung in der Funktionen-Navigation und als Anzahl
bei der Aufgabe. **Nachholen** verlangt eine ausdrückliche Bestätigung und
startet genau einen gebündelten Lauf, ohne das Wiederholungsraster zu ändern.

## Automodus und Verwaltung durch Copilot

Jede Aufgabe hat einen **Automodus** (Standard: aus). Ist er aus, verlangt der
Lauf wie bisher manuelle Werkzeugfreigaben und bleibt bei Rückfragen stehen.
Ist er ein, läuft die Aufgabe ohne Rückfrage: sie darf Dateien ändern, Befehle
ausführen und Webadressen aufrufen. Eingeschaltet wird er nur in der Aufgabenliste
(**Automodus einschalten**, mit Bestätigung und vollständigem Prompt), nie
durch Copilot. Beim Speichern im Formular bleibt der Automodus erhalten; neue
Aufgaben starten immer ohne ihn.

Copilot kann Aufgaben über die eingebauten Werkzeuge `scheduled_task_list`,
`_create`, `_update`, `_pause` und `_delete` verwalten, auch von dir angelegte.
Jede Änderung durch Copilot schaltet den Automodus wieder aus; die Liste zeigt
„Zuletzt geändert von: Copilot“. Für unbeaufsichtigte Läufe brauchst du nach
jeder Copilot-Änderung eine neue Bestätigung. Pausieren ändert den Automodus
nicht. Geplante Läufe selbst haben keinen Zugriff auf diese Werkzeuge. Die
Werkzeuge stehen neuen Copilot-Sitzungen zur Verfügung (bereits laufende
Sitzungen übernehmen sie nach Neustart der Sitzung).
Pausierte fällige Termine zählen ebenfalls als verpasst.

Jeder Lauf verwendet eine frische Copilot-Sitzung im Hintergrund. Chat und
Entwurf bleiben unangetastet. Werkzeugfreigaben sind immer manuell. Bei
Anmeldung, Fehlern, Freigaben oder erkannten Rückfragen wird die Sitzung
geöffnet und das Fenster fordert Aufmerksamkeit an. Ein Fragezeichen oder
eine typische Bestätigungsaufforderung in der Antwort wird vorsichtshalber
als Rückfrage behandelt; das kann auch bei rein informativen Antworten passieren.

Der Verlauf enthält Prompt, Projekt, Modell, Sitzung und Antwort. Dort lässt
sich die Sitzung öffnen. **Beendet (fachlich ungeprüft)** bestätigt nur das Ende
der Agentenantwort, nicht beispielsweise eine erfolgreiche Wiki-Veröffentlichung.
Unterbrochene Läufe werden nach App-Neustart nicht erneut gestartet. Das Löschen
einer Aufgabe löscht nicht ihren Verlauf und stoppt keinen bereits laufenden Chat.
# Skills direkt an der Session

Neben **Auto** öffnet **🧩 Skills (Anzahl)** die verfügbaren Skills des aktuellen
Providers und Projekts. Jeder Eintrag zeigt nur Name und Ein/Aus-Schalter.
Die Auswahl gilt pro Tab für folgende Prompts, bis sie ausgeschaltet wird;
die Skills-Verwaltung unter Funktionen bleibt synchron.
Während des Ladens oder bei Fehlern werden keine veralteten Skills angehängt.
Das Menü ist scrollbar: Tab oder Pfeiltasten navigieren, Enter/Leertaste
schalten um, Escape schließt und setzt den Fokus zurück. Außenklick schließt ebenfalls.
## Chat-Antwortoptionen

Nach einer vollständig abgeschlossenen Antwort kann das Modell eine hervorgehobene
Frage mit 2–6 Antwortbuttons zeigen. Klick oder Tastaturaktivierung sendet exakt
den Optionstext als normale Nachricht im Ursprungschat (inklusive vorhandener
Provider-/Skill-/Agent-Einstellungen). Ein vorhandener Eingabeentwurf bleibt beim
Buttonklick erhalten. Freitextantworten sind weiterhin möglich. Nach einer Antwort
sind alte Optionen deaktiviert; die passende Option bleibt markiert.

Der explizite Modellvertrag lautet:

````text
```agent-desktop-question
{"question":"Wie möchtest du fortfahren?","options":["Umsetzen","Zuerst erklären"]}
```
````

Genau ein eigenständiger Block am Ende der finalen Assistentenantwort, nur diese
beiden Felder, Frage maximal 500 Zeichen, 2–6 eindeutige nichtleere Optionen
je maximal 300 Zeichen, keine Steuerzeichen. Fehlerhafte/unvollständige Blöcke
bleiben lesbarer Text; gewöhnliche Listen bleiben unverändert. Während Streaming
und nach Abbruch werden keine Antwortbuttons freigeschaltet. Modelltext wird
nicht als Skript oder Button-HTML ausgeführt.

**Instructions:** Der kleine App-eigene Vertrag wird Copilot und Claude Code
(einschließlich SSH) über den bestehenden ACP-Kontextblock bei jedem normalen
Prompt mitgegeben. Dadurch gilt er auch in laufenden/resumierten Sessions ab dem
nächsten Prompt, ohne native Skills/Agents erneut einzubetten oder globale Dateien
zu ändern. Bei Anthropic, OpenAI-kompatiblen Providern (OpenAI/Ollama/GLM) und Gemini
liegt er im Systemtext; auch ältere wiederhergestellte OpenAI-Systemtexte werden
in der Laufzeitkopie ergänzt. Native `ask_user`-Tools haben Vorrang; deren Fragen
und Permission-Freigaben werden nicht zusätzlich als diese Buttons erzeugt.

**Verlauf und Grenzen:** Die Anzeige rekonstruiert Frage und beantworteten Zustand
aus vorhandenem Assistenten-/Nutzertext (einschließlich App-Skill-/Agentpräfixen),
ohne native Sessiondaten zu bearbeiten. Ältere Fragen werden nicht wieder aktiv.
Nicht verfügbare oder verdichtete Textverläufe können keine verschwundenen
Optionen rekonstruieren; für Claude-Code-SSH gibt es weiterhin keine lokale
Historienvorschau. Das Modell muss den Vertrag befolgen; ohne passenden Block
bleibt die normale Textantwort. Es werden keine zusätzlichen LLM-Anfragen benötigt.
Die neue Software muss regulär geladen werden; diese Änderung startet oder beendet
keine laufende Nutzer-App.

## Update-Recovery

**Windows, Git-Source-Checkout, kein paketierter Installer.** Ein manueller
Updatecheck bietet bei aktuellem Code ebenfalls „extern reparieren“ an.
Beide Buttons benutzen denselben Ablauf:

1. Bestätigungsdialog: App wird geschlossen; laufende Chats, MCP-/Tool- und
   Terminalanfragen werden abgebrochen. Arbeit vorher sichern! Bereits
   gespeicherte Sessions bleiben erhalten, laufende Antworten werden nicht
   automatisch fortgesetzt. Aufgabenplanung wird regulär heruntergefahren.
2. Der Helfer wird mit autonomen Prüfdateien außerhalb der Installation kopiert
   und öffnet eine eigene sichtbare PowerShell-Konsole. Die App prüft zuvor
   Git-Baum und ausführbare Systemtools (Node >= 22.12, npm); eine exklusive
   Prozesssperre des Helfers verhindert parallele Reparaturen.
   Ohne bestätigte Bereitschaft und Freigabe bleibt die App geöffnet.
3. Die App beendet ihre Backends/MCP-Verbindungen. Der Helfer wartet begrenzt
   auf App und beobachtete Nachfahren, identifiziert durch PID **und Startzeit**.
   Er beendet keine App-Prozesse gewaltsam. Bei Timeout kein Pull/Installieren.
   Der Helfer selbst führt vor vollständigem App-/Hintergrundende weder Git
   noch npm aus, auch keine Versionsabfrage.
4. Nach Prozessende: erneut sauberen Git-Baum prüfen, dann ausschließlich
   `git pull --ff-only origin main` und
   `npm ci --include=dev --include=optional --no-audit --no-fund`.
   Auch ohne neue Commits wird neu installiert. System-Node führt die lokale
   npm-CLI aus; Electron selbst ist keine Voraussetzung für die Reparatur.
5. Erst nach Dependency-/Pflichtdateiprüfung startet der Helfer direkt das
   geprüfte `node_modules\electron\dist\electron.exe` mit diesem Checkout als
   Argument und Arbeitsordner. Kein `npm start`, kein zweiter Renderer-Relaunch.

**Fehler:** Konsole offen lassen und Log prüfen. Bei npm-/Validierungsfehlern
kein automatischer Start. Gepullter Code kann schon geändert sein; es gibt
keinen automatischen Git-Reset, Stash oder atomaren Rollback. Lokale Änderungen
werden nicht überschrieben; sie müssen separat gesichert/committet werden.
Keine Administratorrechte oder globalen npm-Installationen erforderlich.
Zeitlimits von Git/npm beenden nur den vom Helfer eigens gestarteten Befehlsbaum
in einem Windows-Job; laufende Nutzer-/App-Prozesse werden nicht darin erfasst.

### Standalone-Reparatur und einmaliger Umstieg

Startet die App schon nicht mehr (z. B. „Cannot find module“), regulär alle
Instanzen dieser Installation und deren Hintergrundarbeit schließen. Danach
in einer **normalen PowerShell** im Checkout:

```powershell
Set-Location 'C:\Pfad\zum\agent-desktop'
powershell.exe -NoProfile -ExecutionPolicy Bypass -File ".\scripts\update.ps1"
```

Der Einstieg benötigt **nur PowerShell, Git, System-Node/npm**, nicht main.js,
MCP oder einen funktionsfähigen Dependencybaum. Derselbe Befehl kann nach einem
Fehler am gleichen HEAD wiederholt werden. Er verweigert die Reparatur, solange
noch Prozesse innerhalb der Installation erkennbar laufen.

Eine bereits laufende **alte** App (1.28.1) hat noch den alten Updater im
Speicher; neue Dateien ändern diesen Prozess nicht, und er installiert **immer**
per npm, auch bei laufender App. Der gestufte Brückenplan wurde am 2026-11-12
verworfen (siehe [UPDATE-ROLLOUT.md](UPDATE-ROLLOUT.md)). Für den Umstieg aus
1.28.1 gilt die [Update-Anleitung](UPDATE-ANLEITUNG.md): App schließen, Pull und
`scripts\update.ps1` in einer normalen PowerShell. Den alten Updatebutton dafür
nicht verwenden. Uncommittete lokale Änderungen blockieren absichtlich.
Diese Implementierung startet oder beendet keine bereits laufende Nutzer-App.

### Status und Prüfgrenzen

Pro Installation und Lauf liegen `update.log`, `status.json` und die kopierten
Helfer unter `%LOCALAPPDATA%\AgentDesktop\updates\<Installationshash>\<Lauf-ID>`.
Zustände: `ready` → `armed` → `updating` → `installing` → `validating` →
`validated` (vor Start persistent) → `started`, oder `failed`.
Eine zurückgelassene `update.lock`-Datei ist kein Problem: nur ein noch offenes
OS-Dateihandle sperrt, nicht der Dateiinhalt. Logs werden nicht automatisch
hochgeladen. Bei Fehlern Netzwerk-/Proxyzugang und konkrete Befehlsausgabe prüfen.
Den Helfer nicht während einer Installation schließen; nach einem Abbruch
erst sicherstellen, dass der frühere Helfer-/Befehlslauf beendet ist.

Die Nachprüfung prüft Pflichtdateien, npm-Dependencygraph und statische Imports
ohne Modulausführung. Optionale Pakete werden installiert; npm ls lässt optionale,
plattformfremde Teilbäume aus. Dies ist keine vollständige Prüfsummenprüfung,
kein Test dynamisch berechneter Imports oder aller nativen Komponenten.
`started` bestätigt einen gestarteten Prozess ohne sofortiges Ende, keinen
erfolgreichen Electron-/Provider-Livefunktionstest. Prozessbeobachtung kann keine
beliebigen, zuvor bereits abgetrennten fremden Dienste vollständig nachweisen.
