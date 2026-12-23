// 実践問題（js/jissen/*.js）の共通部品。計算の道具は js/calc-gen.js から使う。
import { pick, shuffle, clean, need, fmtSig } from "../calc-gen.js";

// 数値の選択肢（マーク式）。正解とよくある間違いの値を、小さい順に4〜5個並べる
export function numChoices(correct, wrongs, fmt = (v) => fmtSig(v, 2), unit = "") {
  const seen = new Set();
  const vals = [];
  for (const v of [correct, ...shuffle(wrongs)]) {
    if (!(v > 0) || !Number.isFinite(v)) continue;
    const s = fmt(v);
    if (seen.has(s)) continue;
    seen.add(s);
    vals.push([v, s]);
    if (vals.length >= 5) break;
  }
  need(vals.length >= 4);
  const cs = fmt(correct);
  vals.sort((a, b) => a[0] - b[0]);
  return { choices: vals.map(([, s]) => `${s}${unit ? ` ${unit}` : ""}`), correct: vals.findIndex(([, s]) => s === cs) + 1 };
}

// 文の選択肢。正解1つと誤り3〜4つをまぜる
export function textChoices(correct, wrongs) {
  const list = shuffle([correct, ...shuffle(wrongs).slice(0, 4)]);
  return { choices: list, correct: list.indexOf(correct) + 1 };
}

// グラフの選択肢。正解のグラフと誤りのグラフ（graph.js の図のデータ）をまぜる
export function graphChoices(correct, wrongs) {
  const list = shuffle([correct, ...wrongs]);
  return { graphChoices: list, correct: list.indexOf(correct) + 1 };
}

// 軸の目盛り：最大値 m に合う区切り（8目盛り以内）
export function axis(m, extra = 1.15) {
  for (const s of [0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100, 200, 500, 1000]) {
    const max = Math.ceil((m * extra) / s - 1e-9) * s;
    if (max / s <= 8) return { min: 0, max: clean(max), step: s };
  }
  return { min: 0, max: m * 1.2, step: m / 4 };
}

// 小問の候補から n 個を選ぶ（候補の順番＝出す順を保つ）。数値の問と選ぶ問がどちらも入るようにする
// pool の各要素は { q: 小問 } か、つくれないときに need() で Retry を投げる関数 () => 小問
export function pickQuestions(pool, n = 3) {
  const built = [];
  for (const p of pool) {
    try {
      built.push(typeof p === "function" ? p() : p);
    } catch (e) {
      if (e && e.constructor && e.constructor.name === "Retry") continue;
      throw e;
    }
  }
  need(built.length >= n);
  const isNum = (q) => !q.choices && !q.graphChoices;
  for (let t = 0; t < 30; t++) {
    const idx = shuffle(built.map((_, i) => i))
      .slice(0, n)
      .sort((a, b) => a - b);
    const qs = idx.map((i) => built[i]);
    if (qs.some(isNum) && qs.some((q) => !isNum(q))) return qs;
  }
  return built.slice(0, n);
}

export { pick };
