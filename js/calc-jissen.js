// 化学基礎の実践的な計算問題（#c-calc-jissen）。共通テスト・模試の形に近い大問を、数値を変えて毎回つくる。
// 大問は { theme, title, lead, graphs, questions }。lead は js/text.js の記法（| の表も使える）、graphs は js/graph.js の図。
// 小問は計算問題と同じ形 { prompt, answer, display, unit, sci, format, steps, explanation } に加えて、
// 選んで答える小問（マーク式）は { choices: [文字列], correct: 番号(1〜) } を持つ（answer は使わない）。
// 実験の場面・表やグラフの読み取り・複数の段階をつなぐ計算を入れる。数値・文章はすべてオリジナル。
import { pick, shuffle, clean, giv, fits3, need, answer, eq, Retry, VM, STD, fmtSig } from "./calc-gen.js";

// 数値の選択肢（マーク式）。正解とよくある間違いの値を、小さい順に並べる
function numChoices(correct, wrongs, fmt, unit = "") {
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
const f2 = (v) => fmtSig(v, 2);
// 軸の目盛り：最大値 m に合う区切り（8目盛り以内）
function axis(m) {
  for (const s of [0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100, 200, 500, 1000]) {
    const max = Math.ceil((m * 1.15) / s) * s;
    if (max / s <= 8) return { min: 0, max: clean(max), step: s };
  }
  return { min: 0, max: m * 1.2, step: m / 4 };
}

// ---------- 1. マグネシウムと塩酸（表とグラフ） ----------
const mgHcl = {
  id: "mg-hcl",
  name: "金属と塩酸：グラフの折れ曲がり",
  gen() {
    const c = pick([0.4, 0.5, 0.6, 0.8, 1, 1.2, 1.5, 2]);
    const V = pick([20, 25, 30, 40, 50]);
    const nH2 = (c * V) / 2000;
    const mStar = clean(nH2 * 24);
    const Vmax = clean(nH2 * VM * 1000);
    const step = pick([0.05, 0.1, 0.2, 0.3]);
    const xs = [1, 2, 3, 4, 5, 6].map((k) => clean(k * step));
    need(mStar > xs[1] && mStar < xs[4] && xs.every((x) => Math.abs(x - mStar) > step * 0.2));
    const y = (x) => clean(Number((Math.min(x / 24, nH2) * VM * 1000).toPrecision(3)));
    const rows = xs.map((x) => [x, y(x)]);
    const zn = pick([0.325, 0.65, 0.975, 1.3, 1.625, 1.95]);
    const nZn = zn / 65;
    need(Math.abs(nZn - nH2 / 2) > nH2 * 0.1); // どちらかが余るようにする
    const H = Math.min(nZn, nH2 / 2) * VM * 1000; // 濃度を半分にした塩酸
    const lim = nZn < nH2 / 2 ? "Zn" : "HCl";
    const a2 = answer(c, { unit: "mol/L" });
    const a3 = answer(H, { unit: "mL" });
    const q1 = numChoices(mStar, [mStar * 2, mStar / 2, xs[2], xs[3], mStar * 1.5, nH2 * 2 * 24], f2, "g");
    return {
      theme: "mg-hcl",
      title: "マグネシウムと塩酸の反応",
      lead: `ある生徒が、濃度のわからない塩酸 ${V}.0 mL を入れた容器を6つ用意し、それぞれに質量の異なるマグネシウム Mg を加えて反応が終わるまで置き、発生した水素の体積を ${STD} に換算して求めた。結果を表と図に示す。

| 加えた Mg の質量（g） | ${rows.map((r) => r[0].toFixed(2)).join(" | ")} |
| 水素の体積（mL） | ${rows.map((r) => giv(r[1], 3)).join(" | ")} |

反応は Mg ＋ 2HCl → MgCl_{2} ＋ H_{2} で表される。`,
      graphs: [
        {
          id: "g1",
          title: "図　加えた Mg の質量と発生した水素の体積",
          kind: "line",
          x: { label: "加えた Mg の質量（g）", min: 0, max: clean(step * 7), step },
          y: { label: "水素の体積（mL）", ...axis(Vmax) },
          series: [{ name: "水素", legend: false, points: [[0, 0], ...rows] }],
        },
      ],
      questions: [
        {
          prompt: `この塩酸 ${V}.0 mL と過不足なく反応する Mg の質量は何 g か。最も適当なものを選べ。`,
          ...q1,
          steps: [
            `Mg が少ないうちは、水素は Mg の量に比例して増える（Mg がすべて反応）`,
            `水素が ${giv(Vmax, 3)} mL で増えなくなる → HCl がなくなった。このとき H_{2} ＝ ${giv(Vmax, 3)} ÷ 22400 ＝ ${giv(nH2)} mol`,
            `Mg ＝ H_{2} と同じ ${giv(nH2)} mol → ${giv(nH2)} × 24 ＝ ${giv(mStar)} g（グラフの2本の直線が交わる点）`,
          ],
          explanation:
            "グラフの折れ曲がる点が、塩酸とマグネシウムが過不足なく反応する点。表の値の中に折れ曲がる点がちょうどあるとは限らないので、水素の最大量から計算で求める。",
        },
        {
          prompt: "この塩酸のモル濃度は何 mol/L か。",
          ...a2,
          steps: [
            `水素の最大量 ${giv(Vmax, 3)} mL ＝ ${giv(nH2)} mol（HCl がすべて反応したときの量）`,
            `係数の比 HCl : H_{2} ＝ 2 : 1 → HCl ＝ ${giv(clean(nH2 * 2))} mol`,
            `${giv(clean(nH2 * 2))} mol ÷ ${giv(V / 1000)} L ＝ ${eq(c, a2)} mol/L`,
          ],
          explanation: "水素が増えなくなったあとの値は、塩酸の量で決まる。HCl は H_{2} の2倍の物質量。",
        },
        {
          prompt: `この塩酸を水で2倍にうすめ、その ${V}.0 mL に亜鉛 Zn ${giv(zn, 3)} g を加えて完全に反応させた（Zn ＋ 2HCl → ZnCl_{2} ＋ H_{2}）。発生する水素の体積は ${STD} で何 mL か。Zn＝65 とする。`,
          ...a3,
          steps: [
            `うすめた塩酸 ${V}.0 mL の HCl ＝ ${giv(clean(nH2))} mol → これで出せる H_{2} は最大 ${giv(clean(nH2 / 2))} mol`,
            `Zn ＝ ${giv(zn, 3)} ÷ 65 ＝ ${giv(clean(nZn))} mol → Zn だけなら H_{2} は ${giv(clean(nZn))} mol まで`,
            `少ない方（${lim === "Zn" ? "Zn" : "HCl"}）で決まる：${giv(clean(Math.min(nZn, nH2 / 2)))} mol × 22400 ＝ ${eq(H, a3)} mL`,
          ],
          explanation:
            "濃度が半分になると、同じ体積の塩酸から出る水素の最大量も半分になる。金属と塩酸の両方から出せる量を比べ、少ない方で決まる。",
        },
      ],
    };
  },
};

// ---------- 2. 食酢の中和滴定（測定値の表） ----------
const vinegar = {
  id: "vinegar",
  name: "食酢の中和滴定：測定値の表",
  gen() {
    const cOrig = pick([0.55, 0.6, 0.65, 0.7, 0.72, 0.75, 0.78, 0.8, 0.84, 0.85, 0.9, 0.95]);
    const cb = pick([0.05, 0.1]);
    const cd = cOrig / 10;
    const Vavg = clean((cd * 10) / cb);
    need(Vavg >= 5 && Vavg <= 20 && fits3(Vavg));
    const d = pick([0, 0.02, 0.04]);
    const vols = [clean(Vavg + pick([0.42, 0.55, 0.68])), clean(Vavg - d), clean(Vavg + d)];
    const starts = [0, 0, 0].map(() => clean(Math.floor(Math.random() * 150) / 100));
    const ends = vols.map((v, i) => clean(starts[i] + v));
    const pct = (cOrig * 60) / 10;
    const a1 = answer(Vavg, { dp: 2, unit: "mL" });
    const a2 = answer(cOrig, { unit: "mol/L" });
    const q3 = numChoices(pct, [pct / 10, pct * 2, pct / 2, pct * 10], f2, "％");
    return {
      theme: "vinegar",
      title: "食酢に含まれる酢酸の定量",
      lead: `食酢に含まれる酢酸 CH_{3}COOH の濃度を調べるため、次の実験を行った。

操作1　食酢 10.0 mL をホールピペットではかり取り、100 mL のメスフラスコに入れ、標線まで水を加えて 10 倍にうすめた。
操作2　うすめた水溶液 10.0 mL をコニカルビーカーにとり、指示薬を加え、${giv(cb)} mol/L の水酸化ナトリウム水溶液をビュレットから滴下した。これを3回行った。1回目は、色が変わったのに気づくのが遅れ、終点を過ぎてしまった。

| ビュレットの目盛り（mL） | 1回目 | 2回目 | 3回目 |
| 滴下前 | ${starts.map((x) => x.toFixed(2)).join(" | ")} |
| 終点 | ${ends.map((x) => x.toFixed(2)).join(" | ")} |

食酢中の酸は酢酸だけとし、食酢の密度は 1.0 g/cm^{3}、CH_{3}COOH の分子量は 60 とする。`,
      graphs: [],
      questions: [
        {
          prompt: "中和に要した水酸化ナトリウム水溶液の体積として使う値は何 mL か。信頼できる測定値の平均で答えよ。",
          ...a1,
          steps: [
            "1回目は終点を過ぎたので使わない",
            `2回目：${ends[1].toFixed(2)} − ${starts[1].toFixed(2)} ＝ ${vols[1].toFixed(2)} mL、3回目：${ends[2].toFixed(2)} − ${starts[2].toFixed(2)} ＝ ${vols[2].toFixed(2)} mL`,
            `平均 ＝ (${vols[1].toFixed(2)} ＋ ${vols[2].toFixed(2)}) ÷ 2 ＝ ${a1.display} mL`,
          ],
          explanation: "滴下量は「終点の目盛り − 滴下前の目盛り」。終点を過ぎた測定は大きすぎる値になるので、平均に入れない。",
        },
        {
          prompt: "うすめる前の食酢に含まれる酢酸のモル濃度は何 mol/L か。",
          ...a2,
          steps: [
            `CH_{3}COOH も NaOH も1価：c × 10.0 ＝ ${giv(cb)} × ${a1.display}`,
            `c ＝ ${giv(clean(cd))} mol/L（うすめたあとの濃度）`,
            `もとの食酢は 10 倍：${giv(clean(cd))} × 10 ＝ ${eq(cOrig, a2)} mol/L`,
          ],
          explanation: "滴定でわかるのは、うすめたあとの水溶液の濃度。操作1で10倍にうすめたので、最後に10倍する。",
        },
        {
          prompt: "もとの食酢に含まれる酢酸の質量パーセント濃度は何％か。最も適当なものを選べ。",
          ...q3,
          steps: [
            `食酢 1 L（1000 cm^{3}）の質量 ＝ 1000 g`,
            `酢酸 ＝ ${giv(cOrig)} mol × 60 g/mol ＝ ${giv(clean(cOrig * 60))} g`,
            `${giv(clean(cOrig * 60))} ÷ 1000 × 100 ＝ ${f2(pct)} ％`,
          ],
          explanation: "食酢 1 L で考えると、モル濃度から酢酸の質量が出る。うすめた倍率をかけ忘れると 1/10 の値になる。",
        },
      ],
    };
  },
};

// ---------- 3. 炭酸カルシウムと塩酸（質量の測定） ----------
const caco3 = {
  id: "caco3",
  name: "炭酸カルシウムと塩酸：質量の変化",
  gen() {
    const c = pick([0.5, 0.8, 1, 1.2, 1.5, 2]);
    const V = pick([40, 50, 60, 80, 100]);
    const nHCl = (c * V) / 1000;
    const xMax = clean((nHCl / 2) * 100);
    const CO2max = clean((nHCl / 2) * 44);
    const step = pick([0.5, 1, 1.5, 2]);
    const xs = [1, 2, 3, 4, 5, 6].map((k) => clean(k * step));
    need(xMax > xs[1] && xMax < xs[4] && xs.every((x) => Math.abs(x - xMax) > step * 0.2));
    const W = clean(Math.round((80 + Math.random() * 40) * 100) / 100);
    const co2 = (x) => clean(Math.min(x / 100, nHCl / 2) * 44);
    const after = xs.map((x) => clean(Math.round((W + x - co2(x)) * 100) / 100));
    const xq = xs[0];
    const a1 = answer(co2(xq), { unit: "g" });
    const a2 = answer(c, { unit: "mol/L" });
    const q3 = numChoices(xMax, [xMax * 2, xMax / 2, xs[2], xs[3], (CO2max / 44) * 100 * 2], f2, "g");
    return {
      theme: "caco3",
      title: "炭酸カルシウムと塩酸の反応による質量の変化",
      lead: `ビーカーに濃度のわからない塩酸 ${V} mL を入れ、ビーカーを含めた全体の質量をはかると ${W.toFixed(2)} g だった。同じものを6つ用意し、それぞれに質量の異なる炭酸カルシウム CaCO_{3} を加え、気体が出なくなってから全体の質量をはかった。

| 加えた CaCO_{3}（g） | ${xs.map((x) => x.toFixed(2)).join(" | ")} |
| 反応後の全体の質量（g） | ${after.map((x) => x.toFixed(2)).join(" | ")} |

反応は CaCO_{3} ＋ 2HCl → CaCl_{2} ＋ H_{2}O ＋ CO_{2} で表され、発生した CO_{2} はすべて空気中に出ていったものとする。`,
      graphs: [],
      questions: [
        {
          prompt: `CaCO_{3} を ${xq.toFixed(2)} g 加えたとき、発生した CO_{2} は何 g か。`,
          ...a1,
          steps: [
            "出ていった CO_{2} の質量 ＝（反応前の全体 ＋ 加えた CaCO_{3}）− 反応後の全体",
            `＝ (${W.toFixed(2)} ＋ ${xq.toFixed(2)}) − ${after[0].toFixed(2)}`,
            `＝ ${eq(co2(xq), a1)} g`,
          ],
          explanation: "質量保存の法則により、反応の前後で減った質量が、空気中に出ていった CO_{2} の質量になる。",
        },
        {
          prompt: "この塩酸のモル濃度は何 mol/L か。",
          ...a2,
          steps: [
            `CaCO_{3} を多く加えた結果から、発生した CO_{2} は最大 ${giv(CO2max)} g で頭打ちになる（例：(${W.toFixed(2)} ＋ ${xs[5].toFixed(2)}) − ${after[5].toFixed(2)}）`,
            `CO_{2} ＝ ${giv(CO2max)} ÷ 44 ＝ ${giv(clean(nHCl / 2))} mol → HCl はその2倍の ${giv(clean(nHCl))} mol`,
            `${giv(clean(nHCl))} mol ÷ ${giv(V / 1000)} L ＝ ${eq(c, a2)} mol/L`,
          ],
          explanation:
            "CaCO_{3} を増やしても CO_{2} が増えなくなったところでは、塩酸がすべて反応している。その CO_{2} の量から HCl の量がわかる。",
        },
        {
          prompt: `この塩酸 ${V} mL と過不足なく反応する CaCO_{3} は何 g か。最も適当なものを選べ。`,
          ...q3,
          steps: [
            `塩酸がすべて反応したときの CO_{2} ＝ ${giv(clean(nHCl / 2))} mol`,
            `CaCO_{3} : CO_{2} ＝ 1 : 1 → CaCO_{3} ＝ ${giv(clean(nHCl / 2))} mol`,
            `× 100 g/mol ＝ ${f2(xMax)} g`,
          ],
          explanation: "表の CaCO_{3} の値のどれかがちょうど過不足のない点とは限らない。発生した CO_{2} の最大量から計算する。",
        },
      ],
    };
  },
};

// ---------- 4. 金属の酸化（不十分な加熱） ----------
const oxide = {
  id: "oxide",
  name: "金属の酸化：反応しなかった金属",
  gen() {
    const cu = Math.random() < 0.5;
    const M = cu
      ? { name: "銅", f: "Cu", ox: "CuO", m: 64, r: "4 : 1", wrong: ["1 : 4", "4 : 5", "5 : 4"], base: [0.4, 0.8, 1.2, 1.6] }
      : { name: "マグネシウム", f: "Mg", ox: "MgO", m: 24, r: "3 : 2", wrong: ["2 : 3", "3 : 5", "5 : 3"], base: [0.3, 0.6, 0.9, 1.2] };
    const oxOf = (x) => clean((x * (M.m + 16)) / M.m);
    const a0 = pick(cu ? [1.6, 2, 2.4, 3.2, 4] : [1.2, 1.5, 1.8, 2.4, 3]);
    const f = pick([0.5, 0.6, 0.75, 0.8, 0.9]);
    const reacted = clean(a0 * f);
    const b = clean(a0 + (reacted * 16) / M.m);
    need(fits3(b) && fits3(reacted));
    const opts = shuffle([M.r, ...M.wrong]);
    const a2 = answer(reacted, { unit: "g" });
    const a3 = answer((1 - f) * 100, { dp: 0, unit: "％" });
    return {
      theme: "oxide",
      title: `${M.name}の酸化と質量の変化`,
      lead: `${M.name}の粉末をステンレス皿にのせ、質量が変化しなくなるまで十分に加熱して、すべて酸化物 ${M.ox} にした。${M.name}の質量を変えて行った結果を表に示す。

| ${M.name}の質量（g） | ${M.base.map((x) => x.toFixed(2)).join(" | ")} |
| 加熱後の質量（g） | ${M.base.map((x) => oxOf(x).toFixed(2)).join(" | ")} |

次に、${M.name}の粉末 ${giv(a0, 3)} g を同じように加熱したが、加熱が不十分だったため、加熱後の質量は ${giv(b, 3)} g だった。`,
      graphs: [],
      questions: [
        {
          prompt: `${M.name}と、それに結びつく酸素の質量の比（${M.name} : 酸素）として最も適当なものを選べ。`,
          choices: opts,
          correct: opts.indexOf(M.r) + 1,
          steps: [
            `表より ${M.base[0].toFixed(2)} g の${M.name}が ${oxOf(M.base[0]).toFixed(2)} g になる`,
            `結びついた酸素 ＝ ${oxOf(M.base[0]).toFixed(2)} − ${M.base[0].toFixed(2)} ＝ ${clean(oxOf(M.base[0]) - M.base[0]).toFixed(2)} g`,
            `${M.name} : 酸素 ＝ ${M.base[0].toFixed(2)} : ${clean(oxOf(M.base[0]) - M.base[0]).toFixed(2)} ＝ ${M.r}`,
          ],
          explanation: `増えた質量は、結びついた酸素の質量。原子量でも確かめられる：${M.f} : O ＝ ${M.m} : 16 ＝ ${M.r}。`,
        },
        {
          prompt: `加熱後の ${giv(b, 3)} g の中で、酸素と結びついた${M.name}は何 g か。`,
          ...a2,
          steps: [
            `結びついた酸素 ＝ ${giv(b, 3)} − ${giv(a0, 3)} ＝ ${giv(clean(b - a0))} g`,
            `${M.name} : 酸素 ＝ ${M.r} より、反応した${M.name} ＝ ${giv(clean(b - a0))} × ${M.m}/16`,
            `＝ ${eq(reacted, a2)} g`,
          ],
          explanation: "加熱が不十分でも、増えた質量は結びついた酸素の分だけ。酸素の質量から、比を使って反応した金属の質量を求める。",
        },
        {
          prompt: `はじめの${M.name} ${giv(a0, 3)} g のうち、酸化されずに残った${M.name}は質量で何％か。`,
          ...a3,
          steps: [
            `反応した${M.name} ＝ ${giv(reacted)} g`,
            `残った${M.name} ＝ ${giv(a0, 3)} − ${giv(reacted)} ＝ ${giv(clean(a0 - reacted))} g`,
            `${giv(clean(a0 - reacted))} ÷ ${giv(a0, 3)} × 100 ＝ ${a3.display} ％`,
          ],
          explanation: "はじめの金属から、酸素と結びついた分を引いた残りが、反応しなかった金属。",
        },
      ],
    };
  },
};

// ---------- 5. 水和物の加熱（結晶水の数） ----------
const HYD = [
  { name: "硫酸銅(Ⅱ)", anh: "CuSO_{4}", aM: 160, n: 5 },
  { name: "硫酸マグネシウム", anh: "MgSO_{4}", aM: 120, n: 7 },
  { name: "硫酸亜鉛", anh: "ZnSO_{4}", aM: 161, n: 7 },
  { name: "塩化バリウム", anh: "BaCl_{2}", aM: 208, n: 2 },
  { name: "硫酸ナトリウム", anh: "Na_{2}SO_{4}", aM: 142, n: 10 },
  { name: "炭酸ナトリウム", anh: "Na_{2}CO_{3}", aM: 106, n: 10 },
];
const hydrate = {
  id: "hydrate",
  name: "水和物の加熱：結晶水の数",
  gen() {
    const h = pick(HYD);
    const M = h.aM + 18 * h.n;
    const s = pick([0.005, 0.01, 0.015, 0.02, 0.025]);
    const m0 = clean(s * M);
    const mf = clean(s * h.aM);
    need(fits3(m0) && fits3(mf));
    const V = pick([100, 200, 250]);
    const c = (s / V) * 1000;
    const pct = ((18 * h.n) / M) * 100;
    const a1 = answer(h.n, { dp: 0 });
    const a2 = answer(c, { unit: "mol/L" });
    const a3 = answer(pct, { unit: "％" });
    return {
      theme: "hydrate",
      title: `${h.name}の水和物に含まれる水`,
      lead: `${h.name}の水和物 ${h.anh}・nH_{2}O の結晶をるつぼに入れて質量をはかり、十分に加熱して水和水をすべて失わせたあと、再び質量をはかった。

| | 質量（g） |
| 加熱前の結晶 | ${giv(m0, 3)} |
| 加熱後に残った ${h.anh} | ${giv(mf, 3)} |

${h.anh} の式量は ${h.aM}、H_{2}O の分子量は 18 とする。`,
      graphs: [],
      questions: [
        {
          prompt: "n の値はいくらか。",
          ...a1,
          unit: "",
          steps: [
            `失った水 ＝ ${giv(m0, 3)} − ${giv(mf, 3)} ＝ ${giv(clean(m0 - mf))} g → ${giv(clean(m0 - mf))} ÷ 18 ＝ ${giv(clean(s * h.n))} mol`,
            `${h.anh} ＝ ${giv(mf, 3)} ÷ ${h.aM} ＝ ${giv(s)} mol`,
            `n ＝ ${giv(clean(s * h.n))} ÷ ${giv(s)} ＝ ${h.n}`,
          ],
          explanation: "加熱で減った質量が水和水。水和水と、残った無水物の物質量の比が n になる。",
        },
        {
          prompt: `加熱前と同じ質量（${giv(m0, 3)} g）のこの結晶を水に溶かして ${V} mL にすると、${h.anh} のモル濃度は何 mol/L か。`,
          ...a2,
          steps: [
            `水和物の式量 ＝ ${h.aM} ＋ 18 × ${h.n} ＝ ${M}`,
            `${giv(m0, 3)} ÷ ${M} ＝ ${giv(s)} mol（水和物 1 mol に ${h.anh} 1 mol）`,
            `${giv(s)} ÷ ${giv(V / 1000)} L ＝ ${eq(c, a2)} mol/L`,
          ],
          explanation: "水和物を溶かしたときの溶質の物質量は、水和水を含めた式量で割って求める。水和水は溶媒の水になる。",
        },
        {
          prompt: "この結晶に含まれる水和水の質量の割合は何％か。",
          ...a3,
          steps: [
            `水和物 1 mol（${M} g）に水 ${h.n} mol（${18 * h.n} g）`,
            `${18 * h.n} ÷ ${M} × 100`,
            `＝ ${eq(pct, a3)} ％（実験値でも ${giv(clean(m0 - mf))} ÷ ${giv(m0, 3)} × 100 で同じ）`,
          ],
          explanation: "式量から計算しても、実験の質量の減少から計算しても同じ値になる。",
        },
      ],
    };
  },
};

// ---------- 6. 肥料に含まれる窒素（逆滴定） ----------
const fertilizer = {
  id: "fertilizer",
  name: "肥料に含まれる窒素：逆滴定",
  gen() {
    const nN = pick([0.0015, 0.002, 0.0025, 0.003, 0.0035, 0.004, 0.005, 0.006]);
    const p = pick([75, 80, 84, 85, 88, 90, 92, 95, 96]);
    const m = clean(((nN / 2) * 132 * 100) / p);
    need(fits3(m));
    const c1 = pick([0.05, 0.1]);
    const V1 = pick([25, 40, 50]);
    const nH = clean((2 * c1 * V1) / 1000);
    need(nN < nH * 0.85);
    const c2 = pick([0.05, 0.1, 0.2]);
    const V2 = clean(((nH - nN) / c2) * 1000);
    need(V2 >= 5 && V2 <= 40 && Number((V2 * 10).toFixed(6)) % 1 === 0);
    const pctN = ((nN * 14) / m) * 100;
    const a1 = answer(nN, { unit: "mol" });
    const a2 = answer(pctN, { unit: "％" });
    const a3 = answer(p, { unit: "％" });
    return {
      theme: "fertilizer",
      title: "肥料に含まれる窒素の定量",
      lead: `硫酸アンモニウム (NH_{4})_{2}SO_{4} を主成分とする肥料 ${giv(m, 3)} g に、十分な量の水酸化ナトリウム水溶液を加えて加熱し、発生したアンモニアを ${giv(c1)} mol/L の硫酸 ${V1}.0 mL にすべて吸収させた。

(NH_{4})_{2}SO_{4} ＋ 2NaOH → Na_{2}SO_{4} ＋ 2H_{2}O ＋ 2NH_{3}

吸収後の溶液に残った硫酸を ${giv(c2)} mol/L の水酸化ナトリウム水溶液で滴定すると、中和に ${V2.toFixed(1)} mL を要した。肥料中の窒素はすべて (NH_{4})_{2}SO_{4} として含まれ、ほかの成分はアンモニアを出さないものとする。(NH_{4})_{2}SO_{4} の式量は 132、N＝14 とする。`,
      graphs: [],
      questions: [
        {
          prompt: "発生したアンモニアは何 mol か。",
          ...a1,
          steps: [
            `硫酸の H^{+} ＝ 2 × ${giv(c1)} × ${V1}.0/1000 ＝ ${giv(nH)} mol`,
            `滴定の NaOH ＝ ${giv(c2)} × ${V2.toFixed(1)}/1000 ＝ ${giv(clean(nH - nN))} mol`,
            `H^{+} ＝ NH_{3} ＋ NaOH より、NH_{3} ＝ ${giv(nH)} − ${giv(clean(nH - nN))} ＝ ${eq(nN, a1)} mol`,
          ],
          explanation: "逆滴定：硫酸の H^{+} は、アンモニアと滴定の水酸化ナトリウムの両方を中和している。どちらも1価の塩基。",
        },
        {
          prompt: "この肥料に含まれる窒素の質量の割合は何％か。",
          ...a2,
          steps: [
            `窒素原子は NH_{3} と同じ物質量：${giv(nN)} mol`,
            `${giv(nN)} × 14 ＝ ${giv(clean(nN * 14))} g`,
            `${giv(clean(nN * 14))} ÷ ${giv(m, 3)} × 100 ＝ ${eq(pctN, a2)} ％`,
          ],
          explanation: "NH_{3} 1 分子に N 原子は1個。窒素の質量を肥料全体の質量で割る。",
        },
        {
          prompt: "この肥料に含まれる (NH_{4})_{2}SO_{4} の質量の割合は何％か。",
          ...a3,
          steps: [
            `(NH_{4})_{2}SO_{4} 1 mol から NH_{3} は 2 mol → (NH_{4})_{2}SO_{4} ＝ ${giv(nN)} ÷ 2 ＝ ${giv(clean(nN / 2))} mol`,
            `${giv(clean(nN / 2))} × 132 ＝ ${giv(clean((nN / 2) * 132))} g`,
            `${giv(clean((nN / 2) * 132))} ÷ ${giv(m, 3)} × 100 ＝ ${eq(p, a3)} ％`,
          ],
          explanation: "化学反応式の係数から、(NH_{4})_{2}SO_{4} は NH_{3} の半分の物質量。2で割るのを忘れやすい。",
        },
      ],
    };
  },
};

export const JISSEN = [mgHcl, vinegar, caco3, oxide, hydrate, fertilizer];

// 選んだテーマから大問を n 個つくる（同じテーマが続かないようにまぜる）
export function generateJissen(themeIds, n) {
  const themes = JISSEN.filter((t) => themeIds.includes(t.id));
  if (!themes.length) return [];
  const order = [];
  while (order.length < n) order.push(...shuffle(themes));
  return order.slice(0, n).map((t) => {
    for (let i = 0; i < 500; i++) {
      try {
        const set = t.gen();
        set.questions = set.questions.map((q, k) => ({ ...q, id: `q${k + 1}` }));
        return set;
      } catch (e) {
        if (!(e instanceof Retry)) throw e;
      }
    }
    throw new Error(`実践問題「${t.name}」をつくれませんでした`);
  });
}
