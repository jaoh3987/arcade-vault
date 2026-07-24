#!/usr/bin/env node
// PostToolUse hook (Write|Edit): formats the touched file with Prettier and,
// if it's JS/TS, also runs ESLint --fix. Never fails the tool call — any
// error here is swallowed so a formatter hiccup never blocks Claude Code.

import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";

const JS_TS_EXTENSIONS = new Set([".js", ".jsx", ".ts", ".tsx", ".mjs", ".cjs"]);
const SKIP_DIRS = ["node_modules", ".next", "out", "build", "references"];

function readStdin() {
  try {
    const data = readFileSync(0, "utf8");
    return data ? JSON.parse(data) : {};
  } catch {
    return {};
  }
}

function shouldSkip(filePath) {
  const normalized = filePath.replace(/\\/g, "/");
  return SKIP_DIRS.some((dir) => normalized.includes(`/${dir}/`) || normalized.startsWith(`${dir}/`));
}

function run(command, args) {
  const result = spawnSync(command, args, {
    cwd: process.cwd(),
    stdio: "ignore",
    shell: true,
  });
  return result.status === 0;
}

const input = readStdin();
const filePath = input?.tool_input?.file_path ?? input?.tool_response?.filePath;

if (filePath && !shouldSkip(filePath)) {
  const ext = path.extname(filePath).toLowerCase();

  // Prettier handles formatting for any file type it recognizes.
  run("npx", ["--yes", "prettier", "--write", "--ignore-unknown", JSON.stringify(filePath)]);

  // ESLint --fix only makes sense for JS/TS source files.
  if (JS_TS_EXTENSIONS.has(ext)) {
    run("npx", ["--yes", "eslint", "--fix", JSON.stringify(filePath)]);
  }
}

process.exit(0);
