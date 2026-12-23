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
// 実践的な計算問題：各実験を何度もつくり、数値の問・選ぶ問・グラフを選ぶ問の形と、場面の多さを確かめる
const NJ = Math.max(50, Math.round(N / 3));
const rowsOk = (lead) => {
  let cols = null;
  for (const line of lead.split("\n")) {
    if (!/^\s*\|/.test(line)) {
      cols = null;
      continue;
    }
    const c = line
      .trim()
      .replace(/^\||\|$/g, "")
      .split("|").length;
    if (cols !== null && c !== cols) return false;
    cols = c;
  }
  return true;
};
const graphOk = (g) => g && Array.isArray(g.series) && g.series.length > 0 && g.x && g.y;
for (const exp of JISSEN) {
  const leads = new Set();
  for (let i = 0; i < NJ; i++) {
    let set;
    try {
      [set] = generateJissen(
        1,
        JISSEN.filter((e) => e.id !== exp.id).map((e) => e.id),
      );
    } catch (e) {
      errors.push(`実践/${exp.id}: ${e.message}`);
      break;
    }
    const where = `実践/${exp.id}: ${set.title}`;
    if (set.exp !== exp.id) errors.push(`実践の実験の選び方がおかしい ${where}`);
    if (set.questions.length !== 3) errors.push(`小問が3つでない ${where}`);
    if (/undefined|NaN|null|\[object/.test(JSON.stringify(set))) errors.push(`未定義の値 ${where}`);
    if (!rowsOk(set.lead)) errors.push(`表の列の数がそろっていない ${where}`);
    if (!set.graphs.every(graphOk)) errors.push(`図の形がおかしい ${where}`);
    leads.add(set.lead);
    for (const q of set.questions) {
      const w = `${where} / ${q.prompt.slice(0, 40)}`;
      if (!q.prompt || !q.explanation || !(q.steps && q.steps.length >= 2)) errors.push(`問題文・途中式・解説が足りない ${w}`);
      if (q.graphChoices) {
        if (q.graphChoices.length < 3 || !q.graphChoices.every(graphOk)) errors.push(`グラフの選択肢がおかしい ${w}`);
        if (!(q.correct >= 1 && q.correct <= q.graphChoices.length)) errors.push(`正答の番号がおかしい ${w}`);
      } else if (q.choices) {
        if (q.choices.length < 4 || new Set(q.choices).size !== q.choices.length) errors.push(`選択肢がおかしい ${w}`);
        if (!(q.correct >= 1 && q.correct <= q.choices.length)) errors.push(`正答の番号がおかしい ${w}`);
      } else {
        const shown = Number(q.display.replace("×10^{", "e").replace("}", ""));
        if (!(q.answer > 0) || !isCorrect(shown, q)) errors.push(`数値の答えがおかしい ${w} → ${q.display} / ${q.answer}`);
        if (q.sci && /10\^\{-/.test(q.display)) errors.push(`指数が負 ${w}`);
      }
    }
  }
  if (leads.size < Math.min(8, NJ / 4)) errors.push(`実践/${exp.id}: 場面の種類が少ない（${leads.size}通り）`);
}
// 直前に出した実験を避けるか
{
  const recent = JISSEN.slice(0, 10).map((e) => e.id);
  const sets = generateJissen(3, recent);
  if (sets.some((x) => recent.includes(x.exp)) || new Set(sets.map((x) => x.exp)).size !== 3)
    errors.push("実践：直前に出した実験を避けていない");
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
  `OK（${KINDS.length} 分野・基礎 ${KINDS.reduce((a, k) => a + k.types.length, 0)} 種類・中高 ${KINDS.reduce((a, k) => a + (k.levels || []).length, 0)} 種類を各 ${N} 回、実践 ${JISSEN.length} 実験を各 ${NJ} 回）`,
);
