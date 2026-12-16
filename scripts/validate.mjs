#!/usr/bin/env node
// 問題データ（科目ごとのフォルダ data/<科目>/*.json）とシミュレーション一覧をチェックする。
// 科目・フォルダ・単元名は js/subjects.js、シミュレーション一覧は js/sims/registry.js から読む。
// 使い方: node scripts/validate.mjs
// 問題があれば内容を表示して終了コード1で終わる。
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const { SUBJECTS, sectionOf } = await import(pathToFileURL(join(ROOT, "js/subjects.js")));
const { SIMS } = await import(pathToFileURL(join(ROOT, "js/sims/registry.js")));
const { isClose } = await import(pathToFileURL(join(ROOT, "js/answer.js")));
const errors = [];
const PRACTICE_KEYS = ["title", "experiment", "lead", "questions", "commentary", "points", "questionSimulations", "simPresets"];
const err = (file, msg) => errors.push(`${file}: ${msg}`);

// シミュレーション一覧（registry.js）
const sims = new Map();
const simPresetNames = new Map();
for (const s of SIMS) {
  const w = "js/sims/registry.js";
  if (sims.has(s.id)) err(w, `シミュレーション "${s.id}" が2回登録されている`);
  sims.set(s.id, s);
  if (!existsSync(join(ROOT, "js/sims", `${s.id}.js`))) err(w, `シミュレーション "${s.id}" のファイル js/sims/${s.id}.js がない`);
  const subj = SUBJECTS.find((x) => x.key === s.subject);
  if (!subj) err(w, `"${s.id}" の subject "${s.subject}" は js/subjects.js にない（${SUBJECTS.map((x) => x.key).join(" / ")}）`);
  else if (!subj.units.includes(s.unit)) err(w, `"${s.id}" の unit "${s.unit}" は${subj.name}の単元にない（${subj.units.join(" / ")}）`);
  for (const k of ["title", "summary"]) if (typeof s[k] !== "string" || !s[k].trim()) err(w, `"${s.id}" の ${k} が空`);
  // 問題の数値で開くための preset の名前（シミュレーションのファイルが export const PRESETS で書く）
  if (existsSync(join(ROOT, "js/sims", `${s.id}.js`))) {
    const mod = await import(pathToFileURL(join(ROOT, "js/sims", `${s.id}.js`)));
    if (mod.PRESETS !== undefined && (!Array.isArray(mod.PRESETS) || mod.PRESETS.some((x) => typeof x !== "string")))
      err(`js/sims/${s.id}.js`, "PRESETS は文字列の配列にする");
    simPresetNames.set(s.id, Array.isArray(mod.PRESETS) ? mod.PRESETS : []);
  }
}

function readJson(path, label) {
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch (e) {
    err(label, `JSONとして読めない（${e.message}）`);
    return null;
  }
}

function checkMarkup(file, where, s) {
  if (typeof s !== "string") return;
  if ((s.match(/\*\*/g) || []).length % 2) err(file, `${where}: ** の数が対になっていない`);
  const opens = (s.match(/[_^]\{/g) || []).length;
  const closes = (s.match(/\}/g) || []).length;
  if (opens !== closes) err(file, `${where}: _{ } や ^{ } の括弧が閉じていない`);
  // 問の番号は「問1」と書く（q1 などのデータ上の id は画面に出さない）
  if (where !== "id" && !/\.id$/.test(where) && /(?<![A-Za-z_])q\d+(?![A-Za-z0-9])/.test(s))
    err(file, `${where}: 内部の id（q1 など）が書かれている。「問1」のように書く`);
  // 表（| で始まり | で終わる行が続くところ）は、どの行も列の数がそろっているか
  let cols = null;
  for (const line of s.split("\n")) {
    if (/^\s*\|.*\|\s*$/.test(line)) {
      const n = line.trim().slice(1, -1).split("|").length;
      if (cols === null) cols = n;
      else if (n !== cols) err(file, `${where}: 表の列の数がそろっていない（${cols} 列と ${n} 列）`);
    } else cols = null;
  }
}

function str(file, obj, key, where = key) {
  if (typeof obj[key] !== "string" || !obj[key].trim()) {
    err(file, `${where} が空、または文字列でない`);
    return false;
  }
  checkMarkup(file, where, obj[key]);
  return true;
}

const ids = new Map();
let total = 0;
const parents = []; // [file, 類似問題の id, parent, 科目]
const subjOf = new Map(); // 問題 id → 科目
const parentOf = new Map(); // 問題 id → parent
for (const subj of SUBJECTS) {
  const DIR = join(ROOT, subj.dir);
  const INDEX = `${subj.dir}/index.json`;
  if (!existsSync(join(DIR, "index.json"))) {
    err(INDEX, "ファイルがない");
    continue;
  }
  const index = readJson(join(DIR, "index.json"), INDEX);
  const listed = index && Array.isArray(index.files) ? index.files : [];
  if (index && !Array.isArray(index.files)) err(INDEX, `"files" が配列でない`);
  total += listed.length;

  const onDisk = readdirSync(DIR).filter((f) => f.endsWith(".json") && f !== "index.json");
  for (const f of onDisk) if (!listed.includes(f)) err(INDEX, `${f} が files に書かれていない（アプリに表示されない）`);
  for (const f of listed) if (!onDisk.includes(f)) err(INDEX, `${f} が見つからない`);
  if (new Set(listed).size !== listed.length) err(INDEX, "同じファイルが2回書かれている");

  for (const f of listed.filter((x) => onDisk.includes(x))) {
    const file = `${subj.dir}/${f}`;
    const p = readJson(join(DIR, f), file);
    if (!p) continue;

    if (str(file, p, "id")) {
      if (`${p.id}.json` !== f) err(file, `id "${p.id}" とファイル名が一致しない（${p.id}.json にする）`);
      if (!/^[a-z0-9-]+$/.test(p.id)) err(file, "id は半角英小文字・数字・ハイフンだけにする");
      if (ids.has(p.id)) err(file, `id "${p.id}" が ${ids.get(p.id)} と重複（学習記録が混ざるので科目をまたいでも重複させない）`);
      ids.set(p.id, file);
      subjOf.set(p.id, subj.key);
      if (p.parent !== undefined) {
        parents.push([file, p.id, p.parent, subj.key]);
        parentOf.set(p.id, p.parent);
      }
    }
    for (const k of ["title", "unit", "experiment", "source"]) str(file, p, k);
    if (typeof p.unit === "string" && !subj.units.includes(p.unit))
      err(file, `unit "${p.unit}" は${subj.name}の単元にない（${subj.units.join(" / ")}）`);
    if (![1, 2, 3].includes(p.difficulty)) err(file, "difficulty は 1・2・3 のどれか");

    // 共通テストの大問：units のない大問がある科目では daimon（大問の番号）が要る
    const byNumber = subj.sections.filter((x) => !x.units).map((x) => x.no);
    if (p.daimon !== undefined && !byNumber.includes(p.daimon))
      err(file, byNumber.length ? `daimon は ${byNumber.join("・")} のどれか` : `${subj.name}では daimon は書かない（単元で大問が決まる）`);
    if (typeof p.unit === "string" && !sectionOf(subj, p))
      err(
        file,
        byNumber.length
          ? `daimon（${byNumber.join("・")}）がない`
          : `unit "${p.unit}" がどの大問にも入っていない（js/subjects.js の sections）`,
      );

    if (!Array.isArray(p.simulations)) err(file, "simulations は配列にする（なければ []）");
    else
      for (const s of p.simulations) {
        if (!sims.has(s)) err(file, `simulations の "${s}" は登録されていない（js/sims/registry.js を確認）`);
        else if (sims.get(s).subject !== subj.key) err(file, `simulations の "${s}" は${subj.name}のシミュレーションではない`);
      }

    if (p.media !== undefined) {
      if (!Array.isArray(p.media)) err(file, "media は配列にする");
      else
        p.media.forEach((m, i) => {
          const w = `media[${i}]`;
          if (!["image", "video"].includes(m.type)) err(file, `${w}.type は "image" か "video"`);
          if (typeof m.src !== "string" || !m.src) err(file, `${w}.src がない`);
          else if (!/^https?:\/\//.test(m.src) && !existsSync(join(ROOT, m.src))) err(file, `${w}.src のファイル ${m.src} がない`);
          if (m.caption !== undefined) checkMarkup(file, `${w}.caption`, m.caption);
        });
    }

    checkBody(file, p, "");
    if (p.practice === undefined) err(file, "practice（問題演習用に数値や題材を変えた版）がない");
    else if (!p.practice || typeof p.practice !== "object" || Array.isArray(p.practice)) err(file, "practice はオブジェクトにする");
    else {
      for (const k of Object.keys(p.practice))
        if (!PRACTICE_KEYS.includes(k)) err(file, `practice.${k} は書けない（${PRACTICE_KEYS.join(" / ")}）`);
      for (const k of ["title", "experiment"]) if (p.practice[k] !== undefined) str(file, p.practice, k, `practice.${k}`);
      checkBody(file, { simulations: p.simulations, ...p.practice }, "practice.");
      if (p.simPresets && !p.practice.simPresets) err(file, "simPresets があるので practice.simPresets も書く（問題演習の数値で開く）");
      if (p.practice.lead === p.lead) err(file, "practice.lead が授業用（もとの lead）と同じ。数値や題材を変える");
    }
  }
}

// リード文・小問・解説（授業用のもとの問題と、問題演習用の practice の両方に使う）
function checkBody(file, p, pre) {
  for (const k of ["lead", "commentary"]) str(file, p, k, pre + k);
  if (p.questionSimulations !== undefined) {
    if (!Array.isArray(p.questionSimulations)) err(file, pre + "questionSimulations は配列にする");
    else
      for (const s of p.questionSimulations)
        if (!Array.isArray(p.simulations) || !p.simulations.includes(s))
          err(file, `${pre}questionSimulations の "${s}" は simulations にも書く`);
  }

  if (p.simPresets !== undefined) {
    if (!p.simPresets || typeof p.simPresets !== "object" || Array.isArray(p.simPresets))
      err(file, pre + "simPresets はオブジェクトにする");
    else
      for (const [s, name] of Object.entries(p.simPresets)) {
        if (!Array.isArray(p.simulations) || !p.simulations.includes(s)) err(file, `${pre}simPresets の "${s}" は simulations にも書く`);
        else if (!(simPresetNames.get(s) || []).includes(name))
          err(
            file,
            `${pre}simPresets の "${s}": "${name}" は js/sims/${s}.js の PRESETS にない（${(simPresetNames.get(s) || []).join(" / ") || "なし"}）`,
          );
      }
  }

  if (p.points !== undefined) {
    if (!Array.isArray(p.points)) err(file, pre + "points は文字列の配列にする");
    else
      p.points.forEach((t, i) =>
        typeof t === "string" ? checkMarkup(file, `${pre}points[${i}]`, t) : err(file, `${pre}points[${i}] が文字列でない`),
      );
  }

  if (!Array.isArray(p.questions) || !p.questions.length) {
    err(file, pre + "questions が空");
    return;
  }
  const qids = new Set();
  p.questions.forEach((q, i) => {
    const w = `${pre}questions[${i}]`;
    if (!str(file, q, "id", `${w}.id`)) return;
    if (qids.has(q.id)) err(file, `${w}.id "${q.id}" が重複`);
    qids.add(q.id);
    if (!["choice", "multi", "number"].includes(q.type))
      err(file, `${w}.type は "choice"（一つ選ぶ）か "multi"（複数選ぶ）か "number"（数値を入れる）`);
    str(file, q, "prompt", `${w}.prompt`);
    str(file, q, "explanation", `${w}.explanation`);
    if (q.type === "number") {
      checkNumber(file, w, q);
      return;
    }
    if (!Array.isArray(q.choices) || q.choices.length < 2) {
      err(file, `${w}.choices は2つ以上の選択肢の配列にする`);
      return;
    }
    q.choices.forEach((c, k) =>
      typeof c === "string" && c.trim() ? checkMarkup(file, `${w}.choices[${k}]`, c) : err(file, `${w}.choices[${k}] が空`),
    );
    if (q.choices.length > 20) err(file, `${w}.choices は20個まで`);
    // 組合せの選択肢：columns（列の見出し）があれば、どの選択肢も「a | b」で同じ数の列にする
    if (q.columns !== undefined) {
      if (!Array.isArray(q.columns) || q.columns.length < 2 || q.columns.some((c) => typeof c !== "string" || !c.trim()))
        err(file, `${w}.columns は2つ以上の見出し（文字列）の配列にする`);
      else
        q.choices.forEach((c, k) => {
          const n = String(c).split("|").length;
          if (n !== q.columns.length) err(file, `${w}.choices[${k}] の列の数（${n}）が columns（${q.columns.length}）と合わない`);
        });
    }
    if (!Array.isArray(q.answer) || !q.answer.length) {
      err(file, `${w}.answer は正解の番号の配列にする（例：[2]）`);
      return;
    }
    for (const a of q.answer) {
      if (!Number.isInteger(a) || a < 1 || a > q.choices.length)
        err(file, `${w}.answer の ${a} は 1〜${q.choices.length} の整数にする（①が1）`);
    }
    if (new Set(q.answer).size !== q.answer.length) err(file, `${w}.answer に同じ番号がある`);
    if (q.type === "choice" && q.answer.length !== 1) err(file, `${w} は "choice" なので answer は1つだけ（複数なら type を "multi" に）`);
    if (q.type === "multi" && q.answer.length < 2) err(file, `${w} は "multi" なので answer を2つ以上にする`);
  });
}

// 類似問題（次のステップ）：parent は同じ科目の、一覧に出る問題（それ自身は類似問題でない）
for (const [file, id, parent, key] of parents) {
  if (typeof parent !== "string" || !parent) err(file, "parent は元の問題の id（文字列）にする");
  else if (parent === id) err(file, "parent に自分自身は書けない");
  else if (!subjOf.has(parent)) err(file, `parent "${parent}" の問題がない`);
  else if (subjOf.get(parent) !== key) err(file, `parent "${parent}" は別の科目の問題`);
  else if (parentOf.has(parent)) err(file, `parent "${parent}" は類似問題なので元の問題にできない（元の問題を parent にする）`);
}

// 数値で答える問題
function checkNumber(file, w, q) {
  if (typeof q.answer !== "number" || !Number.isFinite(q.answer)) err(file, `${w}.answer は数値にする（例：0.050）`);
  if (q.choices !== undefined) err(file, `${w} は "number" なので choices は書かない`);
  if (q.tolerance !== undefined && !(typeof q.tolerance === "number" && q.tolerance > 0 && q.tolerance <= 0.2))
    err(file, `${w}.tolerance は 0 より大きく 0.2 以下の割合にする（既定 0.02 ＝ 2%）`);
  if (q.sci !== undefined && typeof q.sci !== "boolean") err(file, `${w}.sci は true か false`);
  for (const k of ["unit", "display", "format"]) {
    if (q[k] === undefined) continue;
    if (typeof q[k] !== "string" || !q[k].trim()) err(file, `${w}.${k} は空でない文字列にする`);
    else checkMarkup(file, `${w}.${k}`, q[k]);
  }
  if (!Array.isArray(q.steps) || !q.steps.length) err(file, `${w}.steps に途中式を1行ずつ書く（ヒントと解説に使う）`);
  else
    q.steps.forEach((t, i) =>
      typeof t === "string" && t.trim() ? checkMarkup(file, `${w}.steps[${i}]`, t) : err(file, `${w}.steps[${i}] が空`),
    );
  // 表示用の答え（display）が answer と食い違っていないか
  if (typeof q.display === "string" && typeof q.answer === "number") {
    const d = q.display.replace(/\^\{([^}]*)\}/g, "^$1").replace(/\s+/g, "");
    const m = d.match(/^([+-]?\d+(?:\.\d+)?)(?:×10\^([+-−]?\d+))?$/);
    if (!m) err(file, `${w}.display は「0.050」や「5.0×10^{-2}」の形にする`);
    else {
      const v = Number(m[1]) * 10 ** Number((m[2] || "0").replace("−", "-"));
      if (!isClose(v, q.answer, q.tolerance)) err(file, `${w}.display（${q.display}）と answer（${q.answer}）が合わない`);
    }
  }
}

if (errors.length) {
  console.error(`問題データに ${errors.length} 件の不備があります:\n` + errors.map((e) => `  - ${e}`).join("\n"));
  process.exit(1);
}
const per = SUBJECTS.map((subj) => `${subj.name} ${SIMS.filter((x) => x.subject === subj.key).length}`).join("・");
console.log(`OK: ${total} 問（一覧 ${total - parents.length}・類似問題 ${parents.length}）、シミュレーション ${sims.size} 種類（${per}）`);
