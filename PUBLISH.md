# Publishing Agent Command Center to Figma Community

## Pre-flight Checklist

- [x] `manifest.json` has `documentAccess: "dynamic-page"`
- [x] `manifest.json` has `networkAccess.reasoning` explaining localhost WebSocket usage
- [x] `code.ts` compiles to `code.js` via `npx tsc`
- [x] WebSocket logic is in `ui.html` (browser iframe), not in `code.ts` (Figma sandbox)
- [x] All 35+ MCP command handlers are implemented in `code.ts`
- [x] Protocol matches `grab/cursor-talk-to-figma-mcp` (type:join, type:message with channel)
- [x] Plugin icon 128x128 (`icon.png`)
- [x] Cover image 1920x960 (`cover.png`)
- [x] 3 screenshots (`screenshot-1-skills.png`, `screenshot-2-prompt.png`, `screenshot-3-i18n.png`)

## Step 1: Get a Figma-assigned numeric ID

1. Open **Figma Desktop** (not browser — Desktop app required for plugin development)
2. Go to **Plugins → Development → Import plugin from manifest...**
3. Select the `manifest.json` file from this directory
4. Figma will assign a **numeric plugin ID** (e.g., `1234567890123456789`)
5. Copy that ID back into `manifest.json` replacing the placeholder `"0000000000000000000"`
6. Rebuild: `npx tsc`

## Step 2: Test the plugin locally

1. In Figma Desktop, run the plugin: **Plugins → Development → Agent Command Center**
2. Verify the UI appears with skill chips, language selector, and connection controls
3. Start the cursor-talk-to-figma-mcp server: `npx cursor-talk-to-figma-mcp` (or however you start it)
4. Click **Connect** in the plugin to connect to `ws://localhost:3055`
5. Enter a channel name and click **Join**
6. Click a skill chip, then **Run Skill** to test the flow
7. Test in multiple languages by changing the dropdown

## Step 3: Fill out listing content

When you click **Publish** in Figma, use:

### Tagline (80 chars max)
```
AI Command Center — control Figma with 35+ MCP tools via Cursor
```

### Description
```
Agent Command Center is a Figma plugin that serves as the UI frontend for AI agents using the cursor-talk-to-figma-mcp architecture.

🚀 What it does:
• Connects to Cursor IDE via the MCP (Model Context Protocol) WebSocket relay
• Provides 35+ pre-built skill templates covering Document, Create, Edit, Text, Components, Styling, Layout, Export, Annotations, and Prototyping commands
• Each skill chip pre-fills a prompt template that you can refine before sending to the AI agent

🌍 Multi-language support:
Auto-detects your Figma language setting. Manually switchable between English, 日本語, 한국어, 中文, Español, and Français.

⚡ How to use:
1. Install the plugin and start the cursor-talk-to-figma-mcp WebSocket server
2. Click Connect → enter your channel name → Join
3. Click any skill chip to load a prompt template
4. Refine the instructions and click Run Skill (or ⌘ Enter)
5. The AI agent in Cursor executes the Figma API commands

🔗 Requires: github.com/grab/cursor-talk-to-figma-mcp running locally
```

### Category
`Developer Tools`

### Tags
`mcp`, `cursor`, `ai`, `agent`, `automation`, `design-tools`

### Support link
`https://github.com/dieichlee-1/Cursor_Talk_to_Figma_nextgen/issues`

## Step 4: Security disclosure

When Figma asks about network access and data handling:

- **Network access**: The plugin connects to `ws://localhost:3055` only — a local WebSocket server running on the user's machine. No external servers are contacted.
- **Data collection**: The plugin does not collect, store, or transmit any user data externally. All communication stays on localhost.
- **Authentication**: No authentication or login is required.
- **Third-party services**: None. The WebSocket server is the user's own local instance of cursor-talk-to-figma-mcp.

## Step 5: Submit

1. In Figma Desktop: **Plugins → Manage plugins → select Agent Command Center → Publish**
2. Upload `icon.png` as the plugin icon
3. Upload `cover.png` as the cover image
4. Upload the 3 screenshots
5. Fill in the tagline, description, category, and tags from above
6. Complete the security disclosure
7. Click **Submit for review**

## Step 6: Review timeline

- Figma review typically takes **5–10 business days**
- If rejected, read the feedback, fix any issues, and resubmit
- Common rejection reasons: missing security disclosure, unclear description, broken functionality
