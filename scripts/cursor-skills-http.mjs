#!/usr/bin/env node
/**
 * Read-only HTTP API for Cursor/Codex-style SKILL.md files.
 * Run alongside cursor-talk-to-figma-mcp (default port 3056 so WS can stay on 3055).
 *
 * Env:
 *   CURSOR_SKILLS_HTTP_PORT — listen port (default 3056)
 *   CURSOR_SKILLS_PATHS — extra roots, separated by : or ; (optional)
 *
 * Defaults scan: ~/.cursor/skills, ~/.codex/skills
 *
 * GET /api/cursor-skills → { skills: [{ id, name, description, body, sourcePath }] }
 */

import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import crypto from "node:crypto";

const PORT = parseInt(process.env.CURSOR_SKILLS_HTTP_PORT || "3056", 10);
const MAX_BODY = 120_000;
const MAX_TOTAL_JSON = 4_000_000;

function expandHome(p) {
  if (p.startsWith("~/")) return path.join(os.homedir(), p.slice(2));
  return p;
}

function defaultRoots() {
  const h = os.homedir();
  return [
    path.join(h, ".cursor", "skills"),
    path.join(h, ".codex", "skills"),
  ];
}

function configuredRoots() {
  const extra = process.env.CURSOR_SKILLS_PATHS;
  const roots = defaultRoots();
  if (extra) {
    for (const part of extra.split(/[:;]/)) {
      const t = part.trim();
      if (t) roots.push(expandHome(t));
    }
  }
  return [...new Set(roots)];
}

function parseSkillMarkdown(raw, filePath) {
  let body = raw;
  let meta = {};
  const m = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);
  if (m) {
    const fm = m[1];
    body = m[2];
    for (const line of fm.split(/\r?\n/)) {
      const kv = line.match(/^(\w+):\s*(.*)$/);
      if (kv) meta[kv[1].toLowerCase()] = kv[2].trim().replace(/^["']|["']$/g, "");
    }
  }
  const base = path.basename(path.dirname(filePath));
  const name =
    meta.name ||
    meta.title ||
    base.replace(/-/g, " ");
  const description = meta.description || "";
  if (body.length > MAX_BODY) body = body.slice(0, MAX_BODY) + "\n\n… (truncated)";
  const id = "skill_" + crypto.createHash("sha256").update(filePath).digest("hex").slice(0, 16);
  return {
    id,
    name,
    description,
    body: body.trim(),
    sourcePath: filePath,
  };
}

function walkSkillFiles(root, out) {
  if (!fs.existsSync(root) || !fs.statSync(root).isDirectory()) return;
  const entries = fs.readdirSync(root, { withFileTypes: true });
  for (const e of entries) {
    const full = path.join(root, e.name);
    if (e.isDirectory()) walkSkillFiles(full, out);
    else if (e.isFile() && e.name.toLowerCase() === "skill.md") out.push(full);
  }
}

function collectSkills() {
  const files = [];
  for (const root of configuredRoots()) walkSkillFiles(root, files);
  const skills = [];
  for (const f of files) {
    try {
      const raw = fs.readFileSync(f, "utf8");
      skills.push(parseSkillMarkdown(raw, f));
    } catch {
      /* skip unreadable */
    }
  }
  return skills;
}

function sendJson(res, status, obj) {
  const data = JSON.stringify(obj);
  if (data.length > MAX_TOTAL_JSON) {
    sendJson(res, 500, { error: "Response too large", skills: [] });
    return;
  }
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
  });
  res.end(data);
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url || "/", `http://localhost`);

  if (req.method === "OPTIONS") {
    res.writeHead(204, {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    });
    res.end();
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/cursor-skills") {
    try {
      const skills = collectSkills();
      sendJson(res, 200, { skills });
    } catch (e) {
      sendJson(res, 500, { error: String(e.message || e), skills: [] });
    }
    return;
  }

  if (req.method === "GET" && url.pathname === "/health") {
    sendJson(res, 200, { ok: true, service: "cursor-skills-http" });
    return;
  }

  res.writeHead(404, { "Content-Type": "text/plain" });
  res.end("Not found");
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(
    `[cursor-skills-http] http://localhost:${PORT}/api/cursor-skills  roots=${configuredRoots().join(" | ")}`
  );
});
