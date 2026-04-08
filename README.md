# Agent Command Center

[![GitHub](https://img.shields.io/github/license/dieichlee-1/Cursor_Talk_to_Figma_nextgen)](https://github.com/dieichlee-1/Cursor_Talk_to_Figma_nextgen/blob/main/LICENSE)

**AI-powered command center for Figma — control your canvas with 35+ MCP tools via Cursor.**

Built on [grab/cursor-talk-to-figma-mcp](https://github.com/grab/cursor-talk-to-figma-mcp), this Figma plugin gives you a visual interface to every MCP tool your AI agent can use. Click a skill chip, refine the prompt, and let Cursor do the rest.

> **Repository:** [github.com/dieichlee-1/Cursor_Talk_to_Figma_nextgen](https://github.com/dieichlee-1/Cursor_Talk_to_Figma_nextgen)

## Features

- **35+ MCP tool templates** — Document queries, node creation, styling, auto layout, text editing, components, annotations, prototyping, export, and more
- **One-click prompt loading** — Each skill chip pre-fills a ready-to-run prompt template
- **Real-time WebSocket bridge** — Connects directly to the cursor-talk-to-figma-mcp relay server on `localhost:3055`
- **Multi-language UI** — Auto-detects your Figma locale. Supports English, Japanese, Korean, Chinese, Spanish, and French
- **Airbnb-inspired design** — Clean light-mode interface with Plus Jakarta Sans, warm neutrals, and rose accent
- **Cursor skills in the plugin** — Load `SKILL.md` files from disk via a small local HTTP API, or paste/import skills; stored imports persist in Figma (no Cursor window required to pick a prompt)

## Architecture

```
Cursor (MCP Agent)
    ↕ WebSocket
cursor-talk-to-figma-mcp server (:3055)
    ↕ WebSocket
ui.html (browser iframe) ←→ code.ts (Figma sandbox)
         ↕ HTTP GET (optional)              ↕
cursor-skills-http (:3056)            Figma clientStorage
    ↕ read-only fs
~/.cursor/skills, ~/.codex/skills
```

- `ui.html` manages the WebSocket connection and renders the UI
- `code.ts` is a pure Figma API executor — receives commands, calls Figma APIs, returns results
- The WebSocket protocol matches the grab repo exactly (`type: "join"`, `type: "message"` with channel routing)
- **Cursor skills:** the plugin calls `GET /api/cursor-skills` on **`localhost`** — first on the **same port as the WebSocket** (if your relay adds that route), then on **3056** via the bundled `scripts/cursor-skills-http.mjs`. Responses are **not** sent through the agent channel (only HTTP). Figma’s manifest allows `http://localhost` patterns only (not numeric `127.0.0.1`).

## Prerequisites

- [Figma Desktop](https://www.figma.com/downloads/) (required for plugin development)
- [Node.js](https://nodejs.org/) v18+
- [cursor-talk-to-figma-mcp](https://github.com/grab/cursor-talk-to-figma-mcp) server running locally

## Getting Started

### 1. Clone and install

```bash
git clone https://github.com/dieichlee-1/Cursor_Talk_to_Figma_nextgen.git
cd Cursor_Talk_to_Figma_nextgen
npm install
```

### 2. Build

```bash
npm run build
```

This transpiles `code.ts` into `code.js` (see `package.json`).

### 3. Load in Figma

1. Open **Figma Desktop**
2. Go to **Plugins > Development > Import plugin from manifest...**
3. Select the `manifest.json` file from this directory
4. Run the plugin: **Plugins > Development > Agent Command Center**

### 4. Connect to Cursor

1. Start the cursor-talk-to-figma-mcp WebSocket server (default port 3055)
2. (Optional) Start the **skills HTTP server** so the plugin can list Cursor/Codex skills from disk:

   ```bash
   npm run skills-server
   ```

   Defaults: listens on **3056**, scans `~/.cursor/skills` and `~/.codex/skills`. Override with:

   - `CURSOR_SKILLS_HTTP_PORT` — port (default `3056`)
   - `CURSOR_SKILLS_PATHS` — extra roots, separated by `:` or `;` (e.g. `/path/to/project/.cursor/skills`)

   If you add `GET /api/cursor-skills` to your relay on port **3055**, the plugin will use that first and you may not need the companion server.

3. In the plugin, click **Connect**
4. Enter a channel name (e.g. `figma-dev`) and click **Join**
5. Open Cursor and connect to the same channel

### 5. Cursor skills (without opening Cursor)

1. After **Join**, the plugin tries to **refresh** skills from the HTTP API (or use **Refresh** manually).
2. Click a **Cursor skills** chip to load the skill body into the prompt area, then **Run Skill** as usual.
3. Use **Import…** to paste a full `SKILL.md` (optional YAML frontmatter: `name`, `description`). Imports are saved in **Figma clientStorage** (~450KB cap).

### 6. Use MCP skill chips

1. Browse the 10 skill categories and click any chip
2. The prompt textarea auto-fills with a template
3. Edit the details (node IDs, values, etc.)
4. Click **Run Skill** or press **Cmd+Enter**

## Supported Commands

| Category | Commands |
|---|---|
| Document & Selection | `get_document_info`, `get_selection`, `read_my_design`, `get_node_info`, `get_nodes_info`, `set_focus`, `set_selections` |
| Annotations | `get_annotations`, `set_annotation`, `set_multiple_annotations`, `scan_nodes_by_types` |
| Prototyping | `get_reactions`, `set_default_connector`, `create_connections` |
| Create | `create_rectangle`, `create_frame`, `create_text` |
| Text | `scan_text_nodes`, `set_text_content`, `set_multiple_text_contents` |
| Auto Layout | `set_layout_mode`, `set_padding`, `set_axis_align`, `set_layout_sizing`, `set_item_spacing` |
| Styling | `set_fill_color`, `set_stroke_color`, `set_corner_radius` |
| Organization | `move_node`, `resize_node`, `clone_node`, `delete_node`, `delete_multiple_nodes` |
| Components | `get_styles`, `get_local_components`, `create_component_instance`, `get_instance_overrides`, `set_instance_overrides` |
| Export | `export_node_as_image` (PNG, SVG, PDF) |

## Project Structure

```
Cursor_Talk_to_Figma_nextgen/
├── manifest.json       # Figma plugin manifest (incl. http://localhost:3055–3056 for skills API)
├── code.ts             # Figma sandbox — API executor (35+ commands)
├── code.js             # Compiled output (do not edit)
├── ui.html             # Plugin UI — WebSocket + i18n + MCP chips + Cursor skills
├── scripts/
│   └── cursor-skills-http.mjs   # Optional local GET /api/cursor-skills
├── package.json        # Dependencies & build script
├── tsconfig.json       # TypeScript config
├── icon.png            # Plugin icon (128x128)
├── cover.png           # Community listing cover (1920x960)
├── screenshot-*.png    # Community listing screenshots
├── PUBLISH.md          # Step-by-step publishing guide
└── README.md           # This file
```

## Languages

| Language | Code | Status |
|---|---|---|
| English | `en` | Complete |
| Japanese (日本語) | `ja` | Complete |
| Korean (한국어) | `ko` | Complete |
| Chinese (中文) | `zh` | Complete |
| Spanish (Español) | `es` | Complete |
| French (Français) | `fr` | Complete |

The plugin auto-detects your Figma locale on first launch. You can manually switch at any time using the dropdown in the top bar.

## Publishing

See [PUBLISH.md](PUBLISH.md) for the full step-by-step guide to submit this plugin to the Figma Community.

## License

MIT

---

---

# Agent Command Center (에이전트 커맨드 센터)

**AI 기반 Figma 커맨드 센터 — Cursor를 통해 35개 이상의 MCP 도구로 캔버스를 제어하세요.**

[grab/cursor-talk-to-figma-mcp](https://github.com/grab/cursor-talk-to-figma-mcp) 기반으로 제작된 이 Figma 플러그인은 AI 에이전트가 사용할 수 있는 모든 MCP 도구에 대한 시각적 인터페이스를 제공합니다. 스킬 칩을 클릭하고, 프롬프트를 수정한 다음, Cursor가 나머지를 처리하도록 하세요.

> **저장소:** [github.com/dieichlee-1/Cursor_Talk_to_Figma_nextgen](https://github.com/dieichlee-1/Cursor_Talk_to_Figma_nextgen)

## 주요 기능

- **35개 이상의 MCP 도구 템플릿** — 문서 쿼리, 노드 생성, 스타일링, 오토 레이아웃, 텍스트 편집, 컴포넌트, 주석, 프로토타이핑, 내보내기 등
- **원클릭 프롬프트 로딩** — 각 스킬 칩이 바로 실행 가능한 프롬프트 템플릿을 자동으로 채워줍니다
- **실시간 WebSocket 브릿지** — `localhost:3055`의 cursor-talk-to-figma-mcp 릴레이 서버에 직접 연결
- **다국어 UI** — Figma 로케일을 자동 감지합니다. 영어, 일본어, 한국어, 중국어, 스페인어, 프랑스어 지원
- **에어비앤비 스타일 디자인** — Plus Jakarta Sans 폰트, 따뜻한 중성 톤, 로즈 액센트의 깔끔한 라이트 모드 인터페이스

## 아키텍처

```
Cursor (MCP 에이전트)
    ↕ WebSocket
cursor-talk-to-figma-mcp 서버 (:3055)
    ↕ WebSocket
ui.html (브라우저 iframe) ←→ code.ts (Figma 샌드박스)
                                  ↕
                            Figma Plugin API
```

- `ui.html` — WebSocket 연결을 관리하고 UI를 렌더링합니다
- `code.ts` — 순수 Figma API 실행기입니다. 명령을 수신하고, Figma API를 호출하고, 결과를 반환합니다
- WebSocket 프로토콜은 grab 레포와 정확히 일치합니다 (`type: "join"`, 채널 라우팅이 포함된 `type: "message"`)

## 사전 요구사항

- [Figma Desktop](https://www.figma.com/downloads/) (플러그인 개발에 필요)
- [Node.js](https://nodejs.org/) v18 이상
- 로컬에서 실행 중인 [cursor-talk-to-figma-mcp](https://github.com/grab/cursor-talk-to-figma-mcp) 서버

## 시작하기

### 1. 클론 및 설치

```bash
git clone https://github.com/dieichlee-1/Cursor_Talk_to_Figma_nextgen.git
cd Cursor_Talk_to_Figma_nextgen
npm install
```

### 2. 빌드

```bash
npx tsc
```

`code.ts`를 `code.js`로 컴파일합니다.

### 3. Figma에서 로드

1. **Figma Desktop**을 엽니다
2. **Plugins > Development > Import plugin from manifest...** 로 이동합니다
3. 이 디렉토리의 `manifest.json` 파일을 선택합니다
4. 플러그인을 실행합니다: **Plugins > Development > Agent Command Center**

### 4. Cursor에 연결

1. cursor-talk-to-figma-mcp WebSocket 서버를 시작합니다 (기본 포트 3055)
2. 플러그인에서 **연결** 버튼을 클릭합니다
3. 채널 이름(예: `figma-dev`)을 입력하고 **참가**를 클릭합니다
4. Cursor를 열고 같은 채널에 연결합니다

### 5. 스킬 칩 사용

1. 10개의 스킬 카테고리를 탐색하고 원하는 칩을 클릭합니다
2. 프롬프트 텍스트 영역에 템플릿이 자동으로 채워집니다
3. 세부 사항(노드 ID, 값 등)을 편집합니다
4. **스킬 실행** 버튼을 클릭하거나 **Cmd+Enter**를 누릅니다

## 지원 명령어

| 카테고리 | 명령어 |
|---|---|
| 문서 & 선택 | `get_document_info`, `get_selection`, `read_my_design`, `get_node_info`, `get_nodes_info`, `set_focus`, `set_selections` |
| 주석 | `get_annotations`, `set_annotation`, `set_multiple_annotations`, `scan_nodes_by_types` |
| 프로토타이핑 | `get_reactions`, `set_default_connector`, `create_connections` |
| 생성 | `create_rectangle`, `create_frame`, `create_text` |
| 텍스트 | `scan_text_nodes`, `set_text_content`, `set_multiple_text_contents` |
| 오토 레이아웃 | `set_layout_mode`, `set_padding`, `set_axis_align`, `set_layout_sizing`, `set_item_spacing` |
| 스타일링 | `set_fill_color`, `set_stroke_color`, `set_corner_radius` |
| 정리 | `move_node`, `resize_node`, `clone_node`, `delete_node`, `delete_multiple_nodes` |
| 컴포넌트 | `get_styles`, `get_local_components`, `create_component_instance`, `get_instance_overrides`, `set_instance_overrides` |
| 내보내기 | `export_node_as_image` (PNG, SVG, PDF) |

## 프로젝트 구조

```
Cursor_Talk_to_Figma_nextgen/
├── manifest.json       # Figma 플러그인 매니페스트
├── code.ts             # Figma 샌드박스 — API 실행기 (35개 이상 명령어)
├── code.js             # 컴파일된 출력 (직접 수정 금지)
├── ui.html             # 플러그인 UI — WebSocket + 다국어 + 스킬 칩
├── package.json        # 의존성 & 빌드 스크립트
├── tsconfig.json       # TypeScript 설정
├── icon.png            # 플러그인 아이콘 (128x128)
├── cover.png           # 커뮤니티 리스팅 커버 (1920x960)
├── screenshot-*.png    # 커뮤니티 리스팅 스크린샷
├── PUBLISH.md          # 단계별 퍼블리싱 가이드
└── README.md           # 이 파일
```

## 지원 언어

| 언어 | 코드 | 상태 |
|---|---|---|
| 영어 (English) | `en` | 완료 |
| 일본어 (日本語) | `ja` | 완료 |
| 한국어 | `ko` | 완료 |
| 중국어 (中文) | `zh` | 완료 |
| 스페인어 (Español) | `es` | 완료 |
| 프랑스어 (Français) | `fr` | 완료 |

플러그인은 첫 실행 시 Figma 로케일을 자동으로 감지합니다. 상단 바의 드롭다운을 사용하여 언제든지 수동으로 전환할 수 있습니다.

## 퍼블리싱

Figma 커뮤니티에 이 플러그인을 제출하는 전체 단계별 가이드는 [PUBLISH.md](PUBLISH.md)를 참조하세요.

## 라이선스

MIT

---

## Author

**Daehee Lee**

- [LinkedIn](https://www.linkedin.com/in/dieichlee)
- [Website](http://daehee.work)
