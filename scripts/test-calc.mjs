#!/usr/bin/env node
// 計算問題の自動生成（js/calc-gen.js）のテスト。各種類を何度もつくり、次を確かめる：
//   答えが正の有限の数 / display が答えと合う（isCorrect で正解になる）/ 10 の指数が 0 以上 /
//   途中式・解説・問題文がある / 本文に未定義（undefined・NaN）が出ない / 同じ問題ばかりにならない
// 使い方：node scripts/test-calc.mjs [回数（既定 300）]
import { KINDS, generate, isCorrect, makeOne, levelCounts } from "../js/calc-gen.js";
import { JISSEN, generateJissen } from "../js/calc-jissen.js";

const N = Number(process.argv[2]) || 300;
const errors = [];
for (const kind of KINDS) {
  for (const t of [...kind.types, ...(kind.levels || [])]) {
    const prompts = new Set();
    for (let i = 0; i < N; i++) {
      let q;
      try {
        q = makeOne(kind, t);
      } catch (e) {
        errors.push(`${kind.id}/${t.id}: ${e.message}`);
        break;
      }
      const where = `${kind.id}/${t.id}: ${q.prompt}`;
      const text = [q.prompt, q.display, q.unit, q.format, ...q.steps, q.explanation].join("\n");
      if (!(Number.isFinite(q.answer) && q.answer > 0)) errors.push(`答えが正でない ${where} → ${q.answer}`);
      const shown = Number(q.display.replace("×10^{", "e").replace("}", ""));
      if (!Number.isFinite(shown)) errors.push(`display が数値でない ${where} → ${q.display}`);
      if (!isCorrect(shown, q)) errors.push(`display が正解にならない ${where} → ${q.display} / ${q.answer}`);
      if (Math.abs(shown - q.answer) > 0.025 * q.answer) errors.push(`丸めの差が大きい ${where} → ${q.display} / ${q.answer}`);
      if (q.sci && /10\^\{-/.test(q.display)) errors.push(`指数が負 ${where}`);
      if (/undefined|NaN|null|\[object/.test(text)) errors.push(`本文に未定義の値 ${where}\n${text}`);
      if (q.steps.length < 2 || !q.explanation || !q.format) errors.push(`途中式・解説・指示が足りない ${where}`);
      prompts.add(q.prompt);
    }
    if (prompts.size < Math.min(8, N / 4)) errors.push(`${kind.id}/${t.id}: 問題の種類が少ない（${prompts.size}通り）`);
  }
}
// 10問・20問をまとめてつくれるか
for (const kind of KINDS)
  generate(
    kind,
    kind.types.map((t) => t.id),
    20,
  );
if (errors.length) {
  console.error([...new Set(errors)].slice(0, 40).join("\n\n"));
  console.error(`\n${errors.length} 件の問題があります`);
  process.exit(1);
}
console.log(
  `OK（${KINDS.length} 分野・基礎 ${KINDS.reduce((a, k) => a + k.types.length, 0)} 種類・中高 ${KINDS.reduce((a, k) => a + (k.levels || []).length, 0)} 種類を各 ${N} 回）`,
);
