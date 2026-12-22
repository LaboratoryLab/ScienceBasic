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
let jissenTotal = 0;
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
    if (q.choiceGraphs !== undefined) {
      // 選択肢がグラフの問題（③④）：choices は書かず、choiceGraphs.options の数が選択肢の数
      if (q.choices !== undefined) err(file, `${w} は choiceGraphs があるので choices は書かない`);
      if (q.type !== "choice") err(file, `${w} の choiceGraphs は type "choice" で使う`);
      const cg = q.choiceGraphs;
      if (!cg || !cg.base || !Array.isArray(cg.options) || cg.options.length < 2 || cg.options.length > 6) {
        err(file, `${w}.choiceGraphs は { base, options: [2〜6個] } にする`);
        return;
      }
      cg.options.forEach((o, k) =>
        checkGraph(file, `${w}.choiceGraphs.options[${k}]`, { ...cg.base, series: [...(cg.base.series || []), ...(o.series || [])] }, true),
      );
      checkAnswer(file, w, q, cg.options.length);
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
    checkAnswer(file, w, q, q.choices.length);
  });
}

function checkAnswer(file, w, q, n) {
  if (!Array.isArray(q.answer) || !q.answer.length) {
    err(file, `${w}.answer は正解の番号の配列にする（例：[2]）`);
    return;
  }
  for (const a of q.answer) {
    if (!Number.isInteger(a) || a < 1 || a > n) err(file, `${w}.answer の ${a} は 1〜${n} の整数にする（①が1）`);
  }
  if (new Set(q.answer).size !== q.answer.length) err(file, `${w}.answer に同じ番号がある`);
  if (q.type === "choice" && q.answer.length !== 1) err(file, `${w} は "choice" なので answer は1つだけ（複数なら type を "multi" に）`);
  if (q.type === "multi" && q.answer.length < 2) err(file, `${w} は "multi" なので answer を2つ以上にする`);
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
  // format は問題文の下にそのまま出る指示文（「整数で答えよ。」など）。英語の書式名を書かない
  if (typeof q.format === "string" && !/[ぁ-んァ-ヶ一-龠]/.test(q.format))
    err(file, `${w}.format は画面に出る指示文（例：「整数で答えよ。」）にする`);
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

// ---------- ③実践解説・④実践演習（js/subjects.js の jissen.dir） ----------
// 形は①②の問題と同じ（直下が③、practice が④）。グラフ（graphs）と段階的な解説（guide・walkthrough）を持つ。
const JISSEN_PRACTICE_KEYS = ["title", "experiment", "graphs", "leadGraphs", "lead", "questions", "commentary", "points"];
const KINDS = ["line", "scatter", "bar", "hist"];
const MARK_TYPES = ["series", "vline", "hline", "point", "xband", "yband", "line", "text", "bar", "focus"];

function checkAxis(file, w, ax, categorical) {
  if (!ax || typeof ax !== "object") return err(file, `${w} がない`);
  if (ax.label !== undefined && (typeof ax.label !== "string" || !ax.label.trim())) err(file, `${w}.label が空`);
  if (categorical) {
    if (!Array.isArray(ax.categories) || !ax.categories.length) err(file, `${w}.categories（棒グラフの項目）がない`);
    return;
  }
  if (typeof ax.min !== "number" || typeof ax.max !== "number" || !(ax.min < ax.max)) return err(file, `${w} の min < max にする`);
  if (!(typeof ax.step === "number" && ax.step > 0)) return err(file, `${w}.step は正の数にする`);
  const n = (ax.max - ax.min) / ax.step;
  if (Math.abs(n - Math.round(n)) > 1e-6) err(file, `${w}: (max − min) が step で割り切れない`);
  if (n > 12) err(file, `${w}: 目盛りが ${Math.round(n)} 本で多すぎる（スマホで読めるよう12本まで）`);
  if (ax.minor !== undefined) {
    const k = ax.step / ax.minor;
    if (!(ax.minor > 0) || Math.abs(k - Math.round(k)) > 1e-6) err(file, `${w}.minor は step を割り切る正の数にする`);
  }
}

const inRange = (ax, v) => typeof v === "number" && v >= ax.min - 1e-9 && v <= ax.max + 1e-9;

function checkGraph(file, w, g, mini = false) {
  if (!g || typeof g !== "object") return err(file, `${w} がない`);
  const kind = g.kind || "line";
  if (!KINDS.includes(kind)) err(file, `${w}.kind は ${KINDS.join(" / ")}`);
  if (!mini && g.title !== undefined && (typeof g.title !== "string" || !g.title.trim())) err(file, `${w}.title が空`);
  checkAxis(file, `${w}.x`, g.x, kind === "bar");
  checkAxis(file, `${w}.y`, g.y, false);
  if (!Array.isArray(g.series) || !g.series.length) return err(file, `${w}.series が空`);
  // split: true …… 比べる系列ごとのパネルに分けて横に並べる（参考線でない系列が2つ以上いる）
  if (g.split !== undefined && (g.split !== true || mini || g.series.filter((s) => !s.ref).length < 2))
    err(file, `${w}.split は true だけ書け、参考線でない系列が2つ以上ある図に使う（選択肢のグラフには使わない）`);
  const names = new Set();
  g.series.forEach((s, i) => {
    const sw = `${w}.series[${i}]`;
    if (typeof s.name !== "string" || !s.name.trim()) err(file, `${sw}.name が空`);
    else if (names.has(s.name)) err(file, `${sw}.name "${s.name}" が重複`);
    names.add(s.name);
    if (kind === "bar" || kind === "hist") {
      const n = kind === "bar" ? (g.x.categories || []).length : Math.round((g.x.max - g.x.min) / (g.x.bin || g.x.step));
      if (!Array.isArray(s.values) || s.values.length !== n) err(file, `${sw}.values は ${n} 個の数にする`);
      else s.values.forEach((v) => !inRange(g.y, v) && err(file, `${sw}.values の ${v} が縦軸の範囲外`));
    } else {
      if (!Array.isArray(s.points) || !s.points.length) return err(file, `${sw}.points が空`);
      s.points.forEach((pt, k) => {
        if (!Array.isArray(pt) || pt.length !== 2) return err(file, `${sw}.points[${k}] は [x, y] にする`);
        if (!inRange(g.x, pt[0])) err(file, `${sw}.points[${k}] の x=${pt[0]} が横軸の範囲外`);
        if (!inRange(g.y, pt[1])) err(file, `${sw}.points[${k}] の y=${pt[1]} が縦軸の範囲外`);
        if (kind === "line" && k > 0 && !(pt[0] > s.points[k - 1][0])) err(file, `${sw}.points は x の小さい順に並べる`);
      });
    }
  });
  return names;
}

function checkGraphs(file, pre, graphs) {
  const specs = {};
  if (!Array.isArray(graphs) || !graphs.length) {
    err(file, `${pre}graphs（グラフのデータ）がない`);
    return specs;
  }
  graphs.forEach((g, i) => {
    const w = `${pre}graphs[${i}]`;
    if (typeof g.id !== "string" || !/^[a-z0-9-]+$/.test(g.id)) return err(file, `${w}.id は半角英小文字・数字・ハイフン`);
    if (specs[g.id]) err(file, `${w}.id "${g.id}" が重複`);
    specs[g.id] = g;
    checkGraph(file, `${w}（${g.id}）`, g);
  });
  return specs;
}

const refOk = (file, w, specs, id) => (specs[id] ? true : (err(file, `${w}: グラフ "${id}" が graphs にない`), false));

// 段階的な解説（guide・walkthrough）。各段階は text と、graphs（省くと前の段階と同じ）・marks
function checkWalk(file, w, steps, specs) {
  if (!Array.isArray(steps) || !steps.length) return err(file, `${w}（段階的な解説）がない`);
  let cur = null;
  steps.forEach((st, i) => {
    const sw = `${w}[${i}]`;
    str(file, st, "text", `${sw}.text`);
    if (st.graphs !== undefined) {
      if (!Array.isArray(st.graphs) || !st.graphs.length) err(file, `${sw}.graphs はグラフの id の配列`);
      else if (st.graphs.every((id) => refOk(file, sw, specs, id))) cur = st.graphs;
    }
    if (!cur) return err(file, `${sw}: 最初の段階に graphs を書く`);
    for (const m of st.marks || []) {
      if (!MARK_TYPES.includes(m.type)) {
        err(file, `${sw}.marks の type "${m.type}" は ${MARK_TYPES.join(" / ")}`);
        continue;
      }
      const gid = m.graph ?? cur[0];
      if (!cur.includes(gid)) {
        err(file, `${sw}.marks: グラフ "${gid}" はこの段階に表示されていない（graphs: ${cur.join(", ")}）`);
        continue;
      }
      const g = specs[gid];
      const names = (g.series || []).map((s) => s.name);
      if ((m.type === "series" && !names.includes(m.name)) || (m.type === "point" && m.series !== undefined && !names.includes(m.series)))
        err(file, `${sw}.marks: 系列 "${m.name ?? m.series}" は ${gid} にない（${names.join(" / ")}）`);
      if (m.panel !== undefined && !(g.split && g.series.some((s) => !s.ref && s.name === m.panel)))
        err(file, `${sw}.marks: panel "${m.panel}" は split の図 ${gid} の系列の名前にする`);
      if (m.type === "focus" && m.panel === undefined) err(file, `${sw}.marks: focus には panel（見せるパネルの系列の名前）を書く`);
      if (["vline"].includes(m.type) && !g.x.categories && !inRange(g.x, m.x)) err(file, `${sw}.marks: x=${m.x} が横軸の範囲外`);
      if (m.type === "hline" && !inRange(g.y, m.y)) err(file, `${sw}.marks: y=${m.y} が縦軸の範囲外`);
      if (m.type === "point") {
        if (!inRange(g.x, m.x)) err(file, `${sw}.marks: 点の x=${m.x} が横軸の範囲外`);
        if (m.y === undefined) {
          const s = g.series.find((x) => x.name === m.series);
          if (!s) err(file, `${sw}.marks: 点に y も series もない`);
          else if (!s.points.some((pt) => pt[0] === m.x))
            err(file, `${sw}.marks: 系列 "${m.series}" に x=${m.x} の点がない（y を書くか、測定点にする）`);
        }
      }
      if (
        (m.type === "xband" && !(inRange(g.x, m.from) && inRange(g.x, m.to) && m.from < m.to)) ||
        (m.type === "yband" && !(inRange(g.y, m.from) && inRange(g.y, m.to) && m.from < m.to))
      )
        err(file, `${sw}.marks: ${m.type} の from < to を軸の範囲内にする`);
    }
  });
}

function checkJissenBody(file, p, pre, specs) {
  checkBody(file, { simulations: [], ...p }, pre);
  if (!Array.isArray(p.leadGraphs) || !p.leadGraphs.length) err(file, `${pre}leadGraphs（リード文の下に出す図）がない`);
  else p.leadGraphs.forEach((id) => refOk(file, `${pre}leadGraphs`, specs, id));
  (p.questions || []).forEach((q, i) => {
    const w = `${pre}questions[${i}]`;
    if (q.graphs !== undefined) (Array.isArray(q.graphs) ? q.graphs : []).forEach((id) => refOk(file, `${w}.graphs`, specs, id));
    checkWalk(file, `${w}.walkthrough`, q.walkthrough, specs);
  });
}

for (const subj of SUBJECTS.filter((x) => x.jissen)) {
  const J = subj.jissen;
  const INDEX = `${J.dir}/index.json`;
  const DIR = join(ROOT, J.dir);
  if (!existsSync(join(DIR, "index.json"))) {
    err(INDEX, "ファイルがない");
    continue;
  }
  const index = readJson(join(DIR, "index.json"), INDEX);
  const listed = index && Array.isArray(index.files) ? index.files : [];
  const onDisk = readdirSync(DIR).filter((f) => f.endsWith(".json") && f !== "index.json");
  for (const f of onDisk) if (!listed.includes(f)) err(INDEX, `${f} が files に書かれていない（アプリに表示されない）`);
  for (const f of listed) if (!onDisk.includes(f)) err(INDEX, `${f} が見つからない`);
  const skillNos = J.skills.map((x) => x.no);
  for (const f of listed.filter((x) => onDisk.includes(x))) {
    const file = `${J.dir}/${f}`;
    const p = readJson(join(DIR, f), file);
    if (!p) continue;
    jissenTotal++;
    // 型の番号は作問・集計用。画面に出る文（問題文・解説・ガイドなど）に「型1」などを書かない
    {
      const { skills: _skills, ...shown } = p;
      if (/型\s*[0-9０-９]/.test(JSON.stringify(shown)))
        err(file, "画面に出る文に「型1」などの型の番号を書かない（番号は skills だけに書く）");
    }
    if (str(file, p, "id")) {
      if (`${p.id}.json` !== f) err(file, `id "${p.id}" とファイル名が一致しない（${p.id}.json にする）`);
      if (!/^[a-z0-9-]+$/.test(p.id)) err(file, "id は半角英小文字・数字・ハイフンだけにする");
      if (ids.has(p.id)) err(file, `id "${p.id}" が ${ids.get(p.id)} と重複（学習記録が混ざるので重複させない）`);
      ids.set(p.id, file);
    }
    for (const k of ["title", "unit", "experiment", "source"]) str(file, p, k);
    if (typeof p.unit === "string" && !subj.units.includes(p.unit)) err(file, `unit "${p.unit}" は${subj.name}の単元にない`);
    if (![1, 2, 3].includes(p.difficulty)) err(file, "difficulty は 1・2・3 のどれか");
    if (!Array.isArray(p.skills) || !p.skills.length || p.skills.some((n) => !skillNos.includes(n)))
      err(file, `skills は読み取りの型の番号の配列（${skillNos.join("・")}）`);
    for (const k of ["simulations", "questionSimulations", "simPresets", "daimon", "parent", "media"])
      if (p[k] !== undefined) err(file, `${k} は③④の問題には書かない`);
    // 画面の幅で並び方が変わるので、並べ方に頼る言い方（上の図・左右など）を使わない（図1・図2と呼ぶ）
    const pos = JSON.stringify(p).match(/(上|下|左|右)の(図|グラフ)|(上下|左右)(で|に)(見比べ|並)/g);
    if (pos) err(file, `並べ方に頼る言い方「${[...new Set(pos)].join("・")}」がある（図1・図2のように番号で呼ぶ）`);
    const specs = checkGraphs(file, "", p.graphs);
    checkWalk(file, "guide", p.guide, specs);
    checkJissenBody(file, p, "", specs);
    if (!p.practice || typeof p.practice !== "object") {
      err(file, "practice（④実践演習の類題）がない");
      continue;
    }
    for (const k of Object.keys(p.practice))
      if (!JISSEN_PRACTICE_KEYS.includes(k)) err(file, `practice.${k} は書けない（${JISSEN_PRACTICE_KEYS.join(" / ")}）`);
    for (const k of ["title", "experiment"]) if (p.practice[k] !== undefined) str(file, p.practice, k, `practice.${k}`);
    const pspecs = p.practice.graphs !== undefined ? checkGraphs(file, "practice.", p.practice.graphs) : specs;
    checkJissenBody(file, { leadGraphs: p.leadGraphs, ...p.practice }, "practice.", pspecs);
    if (p.practice.lead === p.lead) err(file, "practice.lead が③（もとの lead）と同じ。題材や数値を変える");
  }
}

// ---------- 用語集（js/subjects.js の glossary.dir） ----------
const TOPIC_KEYS = ["id", "unit", "topic", "tables", "terms"];
const TABLE_KEYS = ["id", "title", "facts", "headers", "rows"];
const TERM_KEYS = ["id", "term", "yomi", "aliases", "brief", "questions", "confusables", "links", "table"];
const QUESTION_KEYS = ["stem", "choices", "point"];
const CHOICE_KEYS = ["text", "ok", "about", "example", "why"];
// 出どころ（模試・試験の名前や年度）は公開データに書かない（kyoutsu-kiso/glossary-notes.md に控える）
const SOURCE_WORDS = /模試|本試|追試|過去問|センター試験|\d{4}\s*年度/;
let glossaryTotal = 0;
for (const subj of SUBJECTS.filter((x) => x.glossary)) {
  const G = subj.glossary;
  const INDEX = `${G.dir}/index.json`;
  const DIR = join(ROOT, G.dir);
  if (!existsSync(join(DIR, "index.json"))) {
    err(INDEX, "ファイルがない");
    continue;
  }
  const index = readJson(join(DIR, "index.json"), INDEX);
  const listed = index && Array.isArray(index.files) ? index.files : [];
  const onDisk = readdirSync(DIR).filter((f) => f.endsWith(".json") && f !== "index.json");
  for (const f of onDisk) if (!listed.includes(f)) err(INDEX, `${f} が files に書かれていない（アプリに表示されない）`);
  for (const f of listed) if (!onDisk.includes(f)) err(INDEX, `${f} が見つからない`);

  // リンク先の本文（語がそこに出てくるかを確かめる）
  const textOf = new Map(); // "problem:<id>" など → 本文
  const addDir = (kind, dir) => {
    const idx = existsSync(join(ROOT, dir, "index.json")) ? readJson(join(ROOT, dir, "index.json"), `${dir}/index.json`) : null;
    for (const f of (idx && idx.files) || []) {
      if (!existsSync(join(ROOT, dir, f))) continue;
      const raw = readFileSync(join(ROOT, dir, f), "utf8");
      try {
        textOf.set(`${kind}:${JSON.parse(raw).id}`, raw);
      } catch {
        // 読めないファイルは上の検証で報告される
      }
    }
  };
  addDir("problem", subj.dir);
  if (subj.jissen) addDir("jissen", subj.jissen.dir);
  for (const sm of SIMS.filter((x) => x.subject === subj.key)) {
    const f = join(ROOT, "js/sims", `${sm.id}.js`);
    textOf.set(`sim:${sm.id}`, `${sm.title}\n${sm.summary}\n${existsSync(f) ? readFileSync(f, "utf8") : ""}`);
  }

  const terms = []; // [file, term]
  const termIds = new Map();
  for (const f of listed.filter((x) => onDisk.includes(x))) {
    const file = `${G.dir}/${f}`;
    const tp = readJson(join(DIR, f), file);
    if (!tp) continue;
    for (const k of Object.keys(tp)) if (!TOPIC_KEYS.includes(k)) err(file, `${k} は書けない（${TOPIC_KEYS.join(" / ")}）`);
    if (str(file, tp, "id") && `${tp.id}.json` !== f) err(file, `id "${tp.id}" とファイル名が一致しない（${tp.id}.json にする）`);
    if (str(file, tp, "unit") && !subj.units.includes(tp.unit))
      err(file, `unit "${tp.unit}" は${subj.name}の単元にない（${subj.units.join(" / ")}）`);
    str(file, tp, "topic");
    // 一覧の表（まとめのあとに出す）：語の table にこの id を書く
    const tableIds = new Set();
    if (tp.tables !== undefined) {
      if (!Array.isArray(tp.tables)) err(file, "tables は配列にする");
      else
        tp.tables.forEach((tb, k) => {
          const tw = `tables[${k}]`;
          if (!tb || typeof tb !== "object") return err(file, `${tw} がオブジェクトでない`);
          for (const key of Object.keys(tb))
            if (!TABLE_KEYS.includes(key)) err(file, `${tw}.${key} は書けない（${TABLE_KEYS.join(" / ")}）`);
          if (str(file, tb, "id", `${tw}.id`)) {
            if (tableIds.has(tb.id)) err(file, `${tw}.id "${tb.id}" が重複`);
            tableIds.add(tb.id);
          }
          str(file, tb, "title", `${tw}.title`);
          if (
            tb.facts !== undefined &&
            (!Array.isArray(tb.facts) ||
              !tb.facts.every((r) => Array.isArray(r) && r.length === 2 && r.every((c) => typeof c === "string" && c)))
          )
            err(file, `${tw}.facts は [見出し, 文] の組の配列にする`);
          const cols = Array.isArray(tb.headers) ? tb.headers.length : 0;
          if (cols < 2 || !tb.headers.every((h) => typeof h === "string" && h)) err(file, `${tw}.headers は2つ以上の見出しの配列にする`);
          if (!Array.isArray(tb.rows) || !tb.rows.length) err(file, `${tw}.rows が空`);
          else
            tb.rows.forEach((r, ri) => {
              if (!Array.isArray(r) || r.length !== cols || !r.every((c) => typeof c === "string" && c))
                err(file, `${tw}.rows[${ri}] は見出しと同じ数（${cols}）の文字列にする`);
            });
        });
    }
    for (const x of Array.isArray(tp.terms) ? tp.terms : [])
      if (x && x.table !== undefined && !tableIds.has(x.table))
        err(file, `語 ${x.id} の table "${x.table}" がこのファイルの tables にない`);
    if (!Array.isArray(tp.terms) || !tp.terms.length) {
      err(file, "terms（語の配列）が空");
      continue;
    }
    if (SOURCE_WORDS.test(JSON.stringify(tp))) err(file, "模試・試験の名前や年度を書かない（出どころは非公開の控えに書く）");
    tp.terms.forEach((t, i) => {
      const w = `terms[${i}]${t && t.id ? `（${t.id}）` : ""}`;
      if (!t || typeof t !== "object") return err(file, `${w} がオブジェクトでない`);
      for (const k of Object.keys(t)) if (!TERM_KEYS.includes(k)) err(file, `${w}.${k} は書けない（${TERM_KEYS.join(" / ")}）`);
      if (str(file, t, "id", `${w}.id`)) {
        if (!/^[a-z0-9-]+$/.test(t.id)) err(file, `${w}.id は半角英小文字・数字・ハイフンだけにする`);
        if (termIds.has(t.id)) err(file, `${w}.id が ${termIds.get(t.id)} と重複`);
        termIds.set(t.id, file);
      }
      str(file, t, "term", `${w}.term`);
      if (str(file, t, "yomi", `${w}.yomi`) && !/^[ぁ-ゖー・]+$/.test(t.yomi)) err(file, `${w}.yomi はひらがなで書く（検索に使う）`);
      str(file, t, "brief", `${w}.brief`);
      if (t.aliases !== undefined && (!Array.isArray(t.aliases) || t.aliases.some((a) => typeof a !== "string" || !a.trim())))
        err(file, `${w}.aliases は文字列の配列にする`);
      terms.push([file, w, t]);
    });
  }

  const allOkPos = [];
  const extraBrief = new Map(); // 用語集にない紛らわしい語 → [file, brief]
  for (const [file, w, t] of terms) {
    glossaryTotal++;
    // 問：4択で正解は1つ。誤りの選択肢には why（どこが違うか）。about は用語集の語の id か、まだない語の名前
    const qs = Array.isArray(t.questions) ? t.questions : [];
    if (!qs.length) err(file, `${w}.questions（問の配列）が空`);
    const okPos = [];
    qs.forEach((q, j) => {
      const qw = `${w}.questions[${j}]（問${j + 1}）`;
      if (!q || typeof q !== "object") return err(file, `${qw} がオブジェクトでない`);
      for (const k of Object.keys(q)) if (!QUESTION_KEYS.includes(k)) err(file, `${qw}.${k} は書けない（${QUESTION_KEYS.join(" / ")}）`);
      str(file, q, "stem", `${qw}.stem`);
      str(file, q, "point", `${qw}.point`);
      if (!Array.isArray(q.choices) || q.choices.length !== 4) return err(file, `${qw}.choices は4つにする`);
      const oks = q.choices.map((c, m) => (c && c.ok === true ? m + 1 : 0)).filter(Boolean);
      if (oks.length !== 1) err(file, `${qw} の正解（ok: true）はちょうど1つにする`);
      else okPos.push(oks[0]);
      q.choices.forEach((c, m) => {
        const cw = `${qw}.choices[${m}]`;
        if (!c || typeof c !== "object") return err(file, `${cw} がオブジェクトでない`);
        for (const k of Object.keys(c)) if (!CHOICE_KEYS.includes(k)) err(file, `${cw}.${k} は書けない（${CHOICE_KEYS.join(" / ")}）`);
        str(file, c, "text", `${cw}.text`);
        if (c.ok !== undefined && c.ok !== true) err(file, `${cw}.ok は true だけ書く（誤りの選択肢には書かない）`);
        if (c.ok) {
          if (c.about !== undefined) err(file, `${cw} 正解の選択肢に about は書かない`);
          if (c.example !== undefined) err(file, `${cw} 正解の選択肢に example は書かない`);
          if (c.why !== undefined) str(file, c, "why", `${cw}.why`);
        } else {
          // about があれば画面に「〇〇の説明。」と出るので、why は足すことがあるときだけ（同じ文をくり返さない）
          if (c.about === undefined || c.why !== undefined) str(file, c, "why", `${cw}.why`);
          if (c.about !== undefined && typeof c.why === "string" && c.why.startsWith(`${c.about}の説明`))
            err(file, `${cw}.why が about と同じ書き出し（画面では「〇〇の説明。」のあとに続く）`);
          if (c.example !== undefined && c.example !== true) err(file, `${cw}.example は true だけ書く`);
          if (c.example && c.about === undefined) err(file, `${cw}.example は about といっしょに書く`);
          if (c.about !== undefined && str(file, c, "about", `${cw}.about`)) {
            if (c.about === t.id) err(file, `${cw}.about が自分自身`);
            const same = !termIds.has(c.about) && terms.find(([, , x]) => x.term === c.about);
            if (same) err(file, `${cw}.about "${c.about}" は用語集にあるので id "${same[2].id}" で書く`);
          }
        }
      });
      const texts = q.choices.map((c) => c && c.text);
      if (new Set(texts).size !== texts.length) err(file, `${qw} に同じ選択肢がある`);
    });
    // 正解の位置は散らす（問が3つ以上ある語で、すべて同じ番号にしない）
    if (okPos.length >= 3 && new Set(okPos).size === 1) err(file, `${w} の正解がすべて ${okPos[0]} 番`);
    allOkPos.push(...okPos);

    // 紛らわしい語：id（用語集の語）か、name とまとめの文 brief（まだない語）
    if (!Array.isArray(t.confusables) || !t.confusables.length) err(file, `${w}.confusables（紛らわしい語）が空`);
    (Array.isArray(t.confusables) ? t.confusables : []).forEach((c, j) => {
      const cw = `${w}.confusables[${j}]`;
      if (!c || typeof c !== "object") return err(file, `${cw} がオブジェクトでない`);
      for (const k of Object.keys(c)) if (!["id", "name", "brief"].includes(k)) err(file, `${cw}.${k} は書けない（id / name / brief）`);
      if (c.id !== undefined) {
        if (c.name !== undefined || c.brief !== undefined) err(file, `${cw} は id だけか、name と brief を書く`);
        if (!termIds.has(c.id)) err(file, `${cw}.id "${c.id}" は用語集にない（まだない語は name と brief で書く）`);
        if (c.id === t.id) err(file, `${cw}.id が自分自身`);
      } else if (str(file, c, "name", `${cw}.name`) && str(file, c, "brief", `${cw}.brief`)) {
        const same = terms.find(([, , x]) => x.term === c.name);
        if (same) err(file, `${cw}.name "${c.name}" は用語集にあるので id "${same[2].id}" で書く`);
        // 同じ語のまとめは、どの語のページでも同じ文にする
        if (!extraBrief.has(c.name)) extraBrief.set(c.name, [file, c.brief]);
        else if (extraBrief.get(c.name)[1] !== c.brief)
          err(file, `${cw} "${c.name}" の brief が ${extraBrief.get(c.name)[0]} と違う（同じ文にする）`);
      }
    });
    // アプリへのリンク：problem（①②）・jissen（③④）・sim のどれか1つ。語（か別名・word）がリンク先に出てくること
    if (t.links !== undefined && !Array.isArray(t.links)) err(file, `${w}.links は配列にする`);
    const seen = new Set();
    (Array.isArray(t.links) ? t.links : []).forEach((l, j) => {
      const lw = `${w}.links[${j}]`;
      if (!l || typeof l !== "object") return err(file, `${lw} がオブジェクトでない`);
      for (const k of Object.keys(l))
        if (!["problem", "jissen", "sim", "word"].includes(k)) err(file, `${lw}.${k} は書けない（problem / jissen / sim / word）`);
      const kinds = ["problem", "jissen", "sim"].filter((k) => l[k] !== undefined);
      if (kinds.length !== 1) return err(file, `${lw} は problem・jissen・sim のどれか1つを書く`);
      const key = `${kinds[0]}:${l[kinds[0]]}`;
      if (seen.has(key)) err(file, `${lw} が同じリンク先を2回書いている`);
      seen.add(key);
      const body = textOf.get(key);
      if (body === undefined) return err(file, `${lw} のリンク先 ${key} が${subj.name}にない`);
      const words = l.word !== undefined ? [l.word] : [t.term, ...(t.aliases || [])];
      if (l.word !== undefined && (typeof l.word !== "string" || !l.word.trim())) return err(file, `${lw}.word が空`);
      if (!words.some((x) => body.includes(x)))
        err(file, `${lw}：リンク先 ${key} に「${words.join("・")}」が出てこない（関係する語をそこに見せたいときは word に書く）`);
    });
  }
  // 用語集全体で、正解の番号が偏らないこと（どの番号も15〜35%）
  if (allOkPos.length >= 8)
    for (const n of [1, 2, 3, 4]) {
      const r = allOkPos.filter((x) => x === n).length / allOkPos.length;
      if (r < 0.15 || r > 0.35) err(G.dir, `用語集の正解が ${n} 番に偏っている（${Math.round(r * 100)}%）`);
    }
}

if (errors.length) {
  console.error(`問題データに ${errors.length} 件の不備があります:\n` + errors.map((e) => `  - ${e}`).join("\n"));
  process.exit(1);
}
const per = SUBJECTS.map((subj) => `${subj.name} ${SIMS.filter((x) => x.subject === subj.key).length}`).join("・");
console.log(
  `OK: ${total} 問（一覧 ${total - parents.length}・類似問題 ${parents.length}）、実践 ${jissenTotal} 問、用語 ${glossaryTotal} 語、シミュレーション ${sims.size} 種類（${per}）`,
);
