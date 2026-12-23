#!/usr/bin/env node
// Claude Code の PostToolUse フック（.claude/settings.json から呼ばれる）。
// ファイルを編集・作成したあとに機械的に実行する：
//   1. Prettier があれば整形（なければ何もしない。インストールはしない）
//   2. JS ファイルの構文チェック（node --check）
//   3. 問題データやシミュレーション一覧を変えたら scripts/validate.mjs で検証
//   4. 計算問題の生成（js/calc-gen.js・js/calc-jissen.js・js/jissen/）を変えたら scripts/test-calc.mjs で確かめる
// 問題が見つかったら終了コード2で Claude に内容を返す。
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { join, relative, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

let input = "";
for await (const chunk of process.stdin) input += chunk;
let filePath;
try {
  const data = JSON.parse(input || "{}");
  filePath = data.tool_input && (data.tool_input.file_path || data.tool_input.path);
} catch {
  process.exit(0);
}
if (!filePath) process.exit(0);
const abs = resolve(ROOT, filePath);
const rel = relative(ROOT, abs).split("\\").join("/");
if (rel.startsWith("..") || !existsSync(abs)) process.exit(0);

const problems = [];

// 1. 整形
if (/\.(js|mjs|json|css|html|md)$/.test(rel)) {
  const local = join(ROOT, "node_modules/.bin/prettier");
  const cmd = existsSync(local) ? local : "prettier";
  const r = spawnSync(cmd, ["--write", "--log-level", "warn", abs], { cwd: ROOT, encoding: "utf8" });
  if (r.status && r.status !== 0 && !r.error) problems.push(`Prettier: ${r.stderr || r.stdout}`.trim());
}

// 2. 構文チェック
if (/\.(js|mjs)$/.test(rel)) {
  const r = spawnSync(process.execPath, ["--check", abs], { encoding: "utf8" });
  if (r.status !== 0) problems.push(`構文エラー（${rel}）:\n${r.stderr}`.trim());
}

// 3. 問題データの検証
if (rel.startsWith("data/") || rel === "js/sims/registry.js" || rel === "js/subjects.js" || rel.startsWith("assets/")) {
  const r = spawnSync(process.execPath, [join(ROOT, "scripts/validate.mjs")], { encoding: "utf8" });
  if (r.status !== 0) problems.push((r.stderr || r.stdout).trim());
}

// 4. 計算問題の生成を変えたら scripts/test-calc.mjs で確かめる
if (rel === "js/calc-gen.js" || rel === "js/calc-jissen.js" || rel.startsWith("js/jissen/")) {
  const r = spawnSync(process.execPath, [join(ROOT, "scripts/test-calc.mjs"), "150"], { encoding: "utf8" });
  if (r.status !== 0) problems.push((r.stderr || r.stdout).trim());
}

if (problems.length) {
  console.error(problems.join("\n\n"));
  process.exit(2);
}
