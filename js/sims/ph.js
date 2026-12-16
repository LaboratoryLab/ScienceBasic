// pH と電離度：うすめたときの pH、pH による酢酸の存在割合、塩の水溶液の性質、
// 酸性の水を中和するのに必要な量、H⁺ のやりとり（ブレンステッド・ローリーの定義）
import { createCanvas, controls, slider, select, note, loop, text, axes, plotLine, rng, roundRect, arrow, COLORS } from "./lib.js";

const KW = 1e-14;
export const KA = 10 ** -4.6; // 酢酸（25℃ の目安。CH₃COOH と CH₃COO⁻ が半分ずつになる pH が 4.6）
export const KINDS = {
  hcl: { label: "塩酸 HCl（強酸・1価）", f: "HCl", color: COLORS.red },
  sulfuric: { label: "硫酸 H₂SO₄（強酸・2価）", f: "H₂SO₄", color: COLORS.purple },
  acetic: { label: "酢酸 CH₃COOH（弱酸・1価）", f: "CH₃COOH", color: COLORS.orange },
  naoh: { label: "水酸化ナトリウム NaOH（強塩基・1価）", f: "NaOH", color: COLORS.blue },
};
const C0S = [0.1, 0.05, 0.01, 0.001];

// 弱酸の [H⁺]：電荷のつり合い [H⁺] = Ka·c/(Ka+[H⁺]) + Kw/[H⁺] を二分法で解く
function weakH(c, ka = KA) {
  let lo = -14,
    hi = 0;
  for (let i = 0; i < 80; i++) {
    const m = (lo + hi) / 2,
      h = 10 ** m;
    const f = h - (ka * c) / (ka + h) - KW / h;
    f > 0 ? (hi = m) : (lo = m);
  }
  return 10 ** ((lo + hi) / 2);
}
const strongH = (c) => (c + Math.sqrt(c * c + 4 * KW)) / 2;
export function hOf(kind, c, ka = KA) {
  if (kind === "hcl") return strongH(c);
  if (kind === "sulfuric") return strongH(2 * c);
  if (kind === "naoh") return KW / strongH(c);
  return weakH(c, ka);
}
export const phOf = (kind, c, ka = KA) => -Math.log10(hOf(kind, c, ka));
export const alphaOf = (c, ka = KA) => ka / (ka + weakH(c, ka));
// pH での酢酸イオン CH₃COO⁻ の割合
export const ionFraction = (ph) => 1 / (1 + 10 ** (-Math.log10(KA) - ph));

// 塩の水溶液（0.10 mol/L の pH は目安）
export const SALTS = {
  nacl: { f: "NaCl", acid: "HCl（強酸）", base: "NaOH（強塩基）", type: "正塩", nature: "中性", ph: 7.0 },
  kno3: { f: "KNO₃", acid: "HNO₃（強酸）", base: "KOH（強塩基）", type: "正塩", nature: "中性", ph: 7.0 },
  nano3: { f: "NaNO₃", acid: "HNO₃（強酸）", base: "NaOH（強塩基）", type: "正塩", nature: "中性", ph: 7.0 },
  k2so4: { f: "K₂SO₄", acid: "H₂SO₄（強酸）", base: "KOH（強塩基）", type: "正塩", nature: "中性", ph: 7.0 },
  ch3coona: { f: "CH₃COONa", acid: "CH₃COOH（弱酸）", base: "NaOH（強塩基）", type: "正塩", nature: "塩基性", ph: 8.8 },
  na2co3: { f: "Na₂CO₃", acid: "H₂CO₃（弱酸）", base: "NaOH（強塩基）", type: "正塩", nature: "塩基性", ph: 11.6 },
  nh4cl: { f: "NH₄Cl", acid: "HCl（強酸）", base: "NH₃（弱塩基）", type: "正塩", nature: "酸性", ph: 5.1 },
  nahco3: { f: "NaHCO₃", acid: "H₂CO₃（弱酸）", base: "NaOH（強塩基）", type: "酸性塩", nature: "弱い塩基性", ph: 8.3 },
  nahso4: { f: "NaHSO₄", acid: "H₂SO₄（強酸）", base: "NaOH（強塩基）", type: "酸性塩", nature: "酸性", ph: 1.6 },
};
const SALT_WHY = {
  nacl: "強酸と強塩基の正塩。どちらのイオンも水と反応しないので中性。",
  kno3: "強酸と強塩基の正塩。どちらのイオンも水と反応しないので中性。",
  nano3: "強酸と強塩基の正塩。どちらのイオンも水と反応しないので中性。",
  k2so4: "強酸と強塩基の正塩。どちらのイオンも水と反応しないので中性。",
  ch3coona: "CH₃COO⁻ が水から H⁺ を受け取り OH⁻ ができる（CH₃COO⁻ ＋ H₂O ⇄ CH₃COOH ＋ OH⁻）。",
  na2co3: "CO₃²⁻ が水から H⁺ を受け取り OH⁻ ができる（CO₃²⁻ ＋ H₂O ⇄ HCO₃⁻ ＋ OH⁻）。",
  nh4cl: "NH₄⁺ が水に H⁺ を与える（NH₄⁺ ＋ H₂O ⇄ NH₃ ＋ H₃O⁺）。",
  nahco3: "H を含む酸性塩だが、HCO₃⁻ は H⁺ を受け取るはたらきのほうが強く、弱い塩基性。",
  nahso4: "H を含む酸性塩。HSO₄⁻ が H⁺ を出す（HSO₄⁻ → H⁺ ＋ SO₄²⁻）ので酸性。",
};

// 中和に必要な量
const N_ACIDS = {
  sulfuric: { label: "硫酸 H₂SO₄（2価の強酸）", f: "H₂SO₄", n: 2 },
  hcl: { label: "塩酸 HCl（1価の強酸）", f: "HCl", n: 1 },
  acetic: { label: "酢酸 CH₃COOH（1価の弱酸）", f: "CH₃COOH", n: 1 },
};
const N_BASES = {
  caco3: { label: "炭酸カルシウム CaCO₃（石灰石）", f: "CaCO₃", k: 2, M: 100 },
  caoh2: { label: "水酸化カルシウム Ca(OH)₂（消石灰）", f: "Ca(OH)₂", k: 2, M: 74 },
  naoh: { label: "水酸化ナトリウム NaOH", f: "NaOH", k: 1, M: 40 },
};
const EQS = {
  "sulfuric-caco3": "CaCO₃ ＋ H₂SO₄ → CaSO₄ ＋ H₂O ＋ CO₂",
  "hcl-caco3": "CaCO₃ ＋ 2HCl → CaCl₂ ＋ H₂O ＋ CO₂",
  "acetic-caco3": "CaCO₃ ＋ 2CH₃COOH → (CH₃COO)₂Ca ＋ H₂O ＋ CO₂",
  "sulfuric-caoh2": "Ca(OH)₂ ＋ H₂SO₄ → CaSO₄ ＋ 2H₂O",
  "hcl-caoh2": "Ca(OH)₂ ＋ 2HCl → CaCl₂ ＋ 2H₂O",
  "acetic-caoh2": "Ca(OH)₂ ＋ 2CH₃COOH → (CH₃COO)₂Ca ＋ 2H₂O",
  "sulfuric-naoh": "2NaOH ＋ H₂SO₄ → Na₂SO₄ ＋ 2H₂O",
  "hcl-naoh": "NaOH ＋ HCl → NaCl ＋ H₂O",
  "acetic-naoh": "NaOH ＋ CH₃COOH → CH₃COONa ＋ H₂O",
};
const VOLS = [10, 100, 1000, 2000, 5000];

// H⁺ のやりとり。r: 反応物、p: 生成物、d: H⁺ を与える反応物、pa: H⁺ を受け取ってできたもの、pd: H⁺ を失ってできたもの
const RXNS = {
  hcl: { r: ["HCl", "H₂O"], p: ["H₃O⁺", "Cl⁻"], d: 0, pa: 0, pd: 1, eq: "→" },
  nh3: { r: ["NH₃", "H₂O"], p: ["NH₄⁺", "OH⁻"], d: 1, pa: 0, pd: 1, eq: "⇄" },
  acetic: { r: ["CH₃COOH", "H₂O"], p: ["CH₃COO⁻", "H₃O⁺"], d: 0, pa: 1, pd: 0, eq: "⇄" },
  co3: { r: ["CO₃²⁻", "H₂O"], p: ["HCO₃⁻", "OH⁻"], d: 1, pa: 0, pd: 1, eq: "⇄" },
};
const rxnLabel = (k) => `${RXNS[k].r.join(" ＋ ")} ${RXNS[k].eq} ${RXNS[k].p.join(" ＋ ")}`;

const MODES = [
  { value: "dilute", label: "うすめたときの pH" },
  { value: "fraction", label: "pH と酢酸の存在割合" },
  { value: "salt", label: "塩の水溶液の性質" },
  { value: "neutral", label: "酸性の水の中和に必要な量" },
  { value: "bronsted", label: "H⁺ のやりとり（酸と塩基の定義）" },
];

const DEFAULT = {
  mode: "dilute",
  kind: "hcl",
  c0: 0.1,
  n: 0,
  fix: "off",
  ph: 4.6,
  fr: "naoh",
  salts: Object.keys(SALTS),
  salt: "ch3coona",
  nAcid: "sulfuric",
  nPH: 2.0,
  nVol: 1000,
  nBase: "caco3",
  rxn: "hcl",
};

// 問題の場面（simPresets の名前 → 小問ごとの条件）。fixAlpha：酢酸の電離度を問題の値に合わせる
const SCENES = {
  "ph-01": [
    { label: "問1：0.010 mol/L 塩酸", cfg: { kind: "hcl", c0: 0.01 } },
    { label: "問2：この塩酸を 100 倍にうすめる", cfg: { kind: "hcl", c0: 0.01, n: 2 } },
    { label: "問3：この塩酸を 10⁶ 倍にうすめる", cfg: { kind: "hcl", c0: 0.01, n: 6 } },
    { label: "問4：0.10 mol/L 酢酸水溶液（電離度 0.016）", cfg: { kind: "acetic", c0: 0.1 } },
  ],
  "ph-01-p": [
    { label: "問1：0.0010 mol/L NaOH 水溶液", cfg: { kind: "naoh", c0: 0.001 } },
    { label: "問2：この水溶液を 100 倍にうすめる", cfg: { kind: "naoh", c0: 0.001, n: 2 } },
    { label: "問3：この水溶液を 10⁶ 倍にうすめる", cfg: { kind: "naoh", c0: 0.001, n: 6 } },
    { label: "問4：0.050 mol/L 酢酸水溶液（電離度 0.020）", cfg: { kind: "acetic", c0: 0.05, fix: "on" } },
  ],
  "salt-01": [
    { label: "問1：食酢（pH 約2.9）の中の酢酸", cfg: { mode: "fraction", fr: "naoh", ph: 2.9 } },
    { label: "問2：NaOH を加えて中和点（pH 約8.7）に", cfg: { mode: "fraction", fr: "naoh", ph: 8.7 } },
    { label: "問3：塩の水溶液の性質", cfg: { mode: "salt", salts: ["ch3coona", "nh4cl", "nacl", "na2co3", "kno3"], salt: "ch3coona" } },
  ],
  "salt-01-p": [
    { label: "問1・問2：酢酸ナトリウムに塩酸を加えて pH 4.0 に", cfg: { mode: "fraction", fr: "hcl", ph: 4.0 } },
    { label: "問3：塩の水溶液の性質", cfg: { mode: "salt", salts: ["ch3coona", "k2so4", "nh4cl", "nahco3", "nano3"], salt: "k2so4" } },
  ],
  "volcano-01": [
    {
      label: "問4：pH 2.0 の川の水 1000 L を CaCO₃ で中和",
      cfg: { mode: "neutral", nAcid: "sulfuric", nPH: 2.0, nVol: 1000, nBase: "caco3" },
    },
    { label: "問5ア：pH 2 の塩酸を 100 倍にうすめる", cfg: { kind: "hcl", c0: 0.01, n: 2 } },
    { label: "問5ウ：同じ濃度の塩酸と酢酸の pH", cfg: { kind: "acetic", c0: 0.1 } },
    { label: "問6：塩の水溶液の性質", cfg: { mode: "salt", salts: ["k2so4", "nahso4", "na2co3", "nh4cl", "ch3coona"], salt: "k2so4" } },
  ],
  "volcano-01-p": [
    {
      label: "問4：pH 3.0 の川の水 2000 L を Ca(OH)₂ で中和",
      cfg: { mode: "neutral", nAcid: "hcl", nPH: 3.0, nVol: 2000, nBase: "caoh2" },
    },
    { label: "問5ア：pH 3 の塩酸を 10 倍にうすめる", cfg: { kind: "hcl", c0: 0.001, n: 1 } },
    { label: "問5イ：pH 3 の酢酸水溶液を中和すると", cfg: { mode: "neutral", nAcid: "acetic", nPH: 3.0, nVol: 2000, nBase: "caoh2" } },
    { label: "問5ウ：同じ濃度の塩酸と硫酸の pH", cfg: { kind: "sulfuric", c0: 0.1 } },
  ],
  "acid-base-def-01": [
    { label: "問1：反応1（HCl と H₂O）", cfg: { mode: "bronsted", rxn: "hcl" } },
    { label: "問1：反応2（NH₃ と H₂O）", cfg: { mode: "bronsted", rxn: "nh3" } },
    { label: "問3：塩の分類と水溶液の性質", cfg: { mode: "salt", salts: ["nahco3", "nahso4", "nh4cl", "na2co3"], salt: "nahso4" } },
  ],
  "acid-base-def-01-p": [
    { label: "問1：反応1（CH₃COOH と H₂O）", cfg: { mode: "bronsted", rxn: "acetic" } },
    { label: "問1：反応2（CO₃²⁻ と H₂O）", cfg: { mode: "bronsted", rxn: "co3" } },
    { label: "問3：弱酸の塩に強酸を加える", cfg: { mode: "fraction", fr: "hcl", ph: 3.0 } },
  ],
  "titration-02": [
    { label: "問4：塩の水溶液の性質", cfg: { mode: "salt", salts: ["nh4cl", "na2co3", "kno3", "nacl", "ch3coona"], salt: "nh4cl" } },
  ],
  "titration-02-p": [
    { label: "問4：塩の水溶液の性質", cfg: { mode: "salt", salts: ["nahso4", "nahco3", "kno3", "nh4cl", "ch3coona"], salt: "nahso4" } },
  ],
};
export const PRESETS = Object.keys(SCENES);

// 1.6×10⁻³ の形
const SUP = "⁰¹²³⁴⁵⁶⁷⁸⁹";
export function sci(x, d = 2) {
  if (x === 0) return "0";
  let e = Math.floor(Math.log10(x));
  let m = x / 10 ** e;
  if (Number(m.toFixed(d - 1)) >= 10) {
    m /= 10;
    e += 1;
  }
  if (e === 0) return m.toFixed(d - 1);
  const sup = (e < 0 ? "⁻" : "") + [...String(Math.abs(e))].map((ch) => SUP[ch]).join("");
  return `${m.toFixed(d - 1)}×10${sup}`;
}
// 0.50、5.0、500 の形（有効数字2桁。範囲の外は 10 の累乗）
export const plain = (x) => (x >= 0.01 && x < 1e4 ? x.toFixed(Math.max(0, 1 - Math.floor(Math.log10(x) + 1e-9))) : sci(x));
const cText = (c) => (c >= 0.01 ? c.toFixed(c >= 0.1 ? 2 : 3) : c.toFixed(4));

export default {
  mount(root, { preset } = {}) {
    const { ctx, W, H } = createCanvas(root, 720, 430, "水溶液の pH、酢酸の存在割合、塩の水溶液の性質、中和に必要な量、H⁺ のやりとり");
    const scenes = SCENES[preset] || null;
    const st = { ...DEFAULT, scene: 0 };
    // 問題で電離度が与えられたとき：その濃度で電離度が問題の値になる Ka を使う
    const fixKa = preset === "ph-01-p" ? (0.05 * 0.02 ** 2) / (1 - 0.02) : null;
    const ka = () => (st.fix === "on" && fixKa ? fixKa : KA);
    const R = rng(7);
    const dots = Array.from({ length: 60 }, () => ({ x: R(), y: R() }));
    const wrap = (el) => el.parentNode;
    const fill = (sel, options, value) => {
      sel.innerHTML = "";
      for (const o of options) {
        const el = document.createElement("option");
        el.value = o.value;
        el.textContent = o.label;
        sel.appendChild(el);
      }
      sel.value = value;
    };

    const ui = controls(root);
    if (scenes)
      select(ui, {
        label: "問題の場面",
        value: "0",
        options: scenes.map((s, i) => ({ value: String(i), label: s.label })),
        onChange: (v) => apply(Number(v)),
      });
    const modeSel = select(ui, { label: "表示", value: st.mode, options: MODES, onChange: (v) => ((st.mode = v), sync()) });
    const ui2 = controls(root);
    // うすめる
    const kindSel = select(ui2, {
      label: "水溶液",
      value: st.kind,
      options: Object.entries(KINDS).map(([value, k]) => ({ value, label: k.label })),
      onChange: (v) => (st.kind = v),
    });
    const c0Sel = select(ui2, {
      label: "はじめの濃度",
      value: "0.1",
      options: C0S.map((c) => ({ value: String(c), label: `${cText(c)} mol/L` })),
      onChange: (v) => (st.c0 = Number(v)),
    });
    const nSl = slider(ui2, {
      label: "水でうすめる倍率",
      min: 0,
      max: 8,
      value: 0,
      format: (v) => (v ? `10${SUP[v]} 倍` : "うすめない"),
      onInput: (v) => (st.n = v),
    });
    const fixSel = select(ui2, {
      label: "酢酸の電離度",
      value: "off",
      options: [
        { value: "off", label: "このモデルの値" },
        { value: "on", label: "問題の値（0.050 mol/L で 0.020）に合わせる" },
      ],
      onChange: (v) => (st.fix = v),
    });
    // 存在割合
    const frSel = select(ui2, {
      label: "pH を変える操作",
      value: st.fr,
      options: [
        { value: "naoh", label: "酢酸水溶液に NaOH 水溶液を加える（pH が上がる）" },
        { value: "hcl", label: "酢酸ナトリウム水溶液に塩酸を加える（pH が下がる）" },
      ],
      onChange: (v) => (st.fr = v),
    });
    const phSl = slider(ui2, {
      label: "pH",
      min: 2,
      max: 9,
      step: 0.1,
      value: st.ph,
      format: (v) => v.toFixed(1),
      onInput: (v) => (st.ph = v),
    });
    // 塩
    const saltSel = select(ui2, { label: "塩", value: st.salt, options: [], onChange: (v) => (st.salt = v) });
    // 中和に必要な量
    const nAcidSel = select(ui2, {
      label: "酸性のもと",
      value: st.nAcid,
      options: Object.entries(N_ACIDS).map(([value, a]) => ({ value, label: a.label })),
      onChange: (v) => (st.nAcid = v),
    });
    const nPHSl = slider(ui2, {
      label: "水の pH",
      min: 1,
      max: 5,
      step: 0.1,
      value: st.nPH,
      format: (v) => v.toFixed(1),
      onInput: (v) => (st.nPH = v),
    });
    const nVolSel = select(ui2, {
      label: "水の体積",
      value: String(st.nVol),
      options: VOLS.map((v) => ({ value: String(v), label: `${v} L` })),
      onChange: (v) => (st.nVol = Number(v)),
    });
    const nBaseSel = select(ui2, {
      label: "中和に使う物質",
      value: st.nBase,
      options: Object.entries(N_BASES).map(([value, b]) => ({ value, label: b.label })),
      onChange: (v) => (st.nBase = v),
    });
    // H⁺ のやりとり
    const rxnSel = select(ui2, {
      label: "反応",
      value: st.rxn,
      options: Object.keys(RXNS).map((k) => ({ value: k, label: rxnLabel(k) })),
      onChange: (v) => (st.rxn = v),
    });
    const groups = {
      dilute: [kindSel, c0Sel, nSl.input, ...(fixKa ? [fixSel] : [])],
      fraction: [frSel, phSl.input],
      salt: [saltSel],
      neutral: [nAcidSel, nPHSl.input, nVolSel, nBaseSel],
      bronsted: [rxnSel],
    };
    if (!fixKa) wrap(fixSel).hidden = true;

    function sync() {
      modeSel.value = st.mode;
      for (const [m, els] of Object.entries(groups)) for (const el of els) wrap(el).hidden = m !== st.mode;
      kindSel.value = st.kind;
      c0Sel.value = String(st.c0);
      nSl.value = st.n;
      fixSel.value = st.fix;
      frSel.value = st.fr;
      phSl.value = st.ph;
      fill(
        saltSel,
        st.salts.map((k) => ({ value: k, label: SALTS[k].f })),
        st.salt,
      );
      nAcidSel.value = st.nAcid;
      nPHSl.value = st.nPH;
      nVolSel.value = String(st.nVol);
      nBaseSel.value = st.nBase;
      rxnSel.value = st.rxn;
    }
    function apply(i) {
      st.scene = i;
      Object.assign(st, DEFAULT, scenes[i].cfg);
      sync();
    }
    if (scenes) apply(0);
    else sync();

    note(
      root,
      "pH ＝ −log₁₀[H⁺]。強酸はほぼ完全に電離するので、10倍にうすめるごとに pH が1大きくなる（塩基は1小さくなる）。弱酸の酢酸は一部しか電離せず（[H⁺] ＝ 濃度 × 電離度）、同じ濃度でも pH は強酸より大きい。酸をいくらうすめても pH は 7 を超えない（塩基では 7 を下回らない）。酢酸は pH 4.6 で CH₃COOH と CH₃COO⁻ が半分ずつになるモデル。塩の水溶液の pH は 0.10 mol/L の目安。数値は 25℃ の目安。",
    );
    const anim = loop(root, () => draw());

    // 粒子：[色, 半径, 数] の並び
    function beaker(groupsOfDots, label) {
      ctx.fillStyle = COLORS.water;
      ctx.fillRect(40, 90, 220, 200);
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 2;
      ctx.strokeRect(40, 60, 220, 230);
      let i = 0;
      for (const [color, r, n, pair] of groupsOfDots) {
        for (let k = 0; k < n && i < dots.length; k++, i++) {
          const x = 52 + dots[i].x * 190;
          const y = 102 + dots[i].y * 176;
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.arc(x, y, r, 0, Math.PI * 2);
          if (pair) ctx.arc(x + 9, y, r - 1, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      text(ctx, label, 150, 312, { size: 12, color: COLORS.muted, align: "center" });
    }

    // pH のものさし（0〜14）
    function phBar(p, refs = true) {
      const x0 = 40;
      const x1 = 680;
      const y = 380;
      const X = (v) => x0 + ((x1 - x0) * v) / 14;
      for (let v = 0; v < 14; v += 0.25) {
        const t = v / 14;
        ctx.fillStyle = `hsl(${Math.round(t * 240)},65%,${t > 0.45 && t < 0.55 ? 50 : 55}%)`;
        ctx.fillRect(X(v), y, X(0.25) - X(0) + 0.5, 12);
      }
      ctx.strokeStyle = COLORS.muted;
      ctx.lineWidth = 1;
      ctx.strokeRect(x0, y, x1 - x0, 12);
      text(ctx, "0　酸性", x0, y + 28, { size: 12, color: COLORS.muted });
      text(ctx, "塩基性　14", x1, y + 28, { size: 12, color: COLORS.muted, align: "right" });
      if (refs) {
        ctx.fillStyle = COLORS.ink;
        for (const v of [5.6, 7]) {
          ctx.beginPath();
          ctx.moveTo(X(v), y + 13);
          ctx.lineTo(X(v) - 5, y + 20);
          ctx.lineTo(X(v) + 5, y + 20);
          ctx.fill();
        }
        text(ctx, "雨水（CO₂ が溶けている）約5.6", X(5.6) - 8, y + 32, { size: 12, color: COLORS.muted, align: "right" });
        text(ctx, "純水 7", X(7) + 8, y + 32, { size: 12, color: COLORS.muted });
      }
      if (p != null) {
        const px = X(Math.max(0, Math.min(14, p)));
        ctx.fillStyle = COLORS.ink;
        ctx.beginPath();
        ctx.moveTo(px, y - 1);
        ctx.lineTo(px - 7, y - 11);
        ctx.lineTo(px + 7, y - 11);
        ctx.fill();
      }
    }

    function pHText(ph) {
      return Math.abs(ph - 7) < 0.05 ? ph.toFixed(4) : ph.toFixed(2);
    }

    function drawDilute() {
      const c = st.c0 / 10 ** st.n;
      const h = hOf(st.kind, c, ka());
      const ph = -Math.log10(h);
      // 粒子の数は 0.10 mol/L のときを 24 個として濃度に比例（見やすさのため最低限は残す）
      const scale = Math.max(0.12, (st.c0 / 0.1) ** 0.35 / 10 ** (st.n * 0.35));
      const total = Math.max(2, Math.round(24 * scale));
      const GRAY = "#8a948f";
      if (st.kind === "acetic") {
        const ion = Math.max(1, Math.round(total * alphaOf(c, ka())));
        beaker(
          [
            [GRAY, 6, total - ion, true],
            [COLORS.red, 5, ion],
            [COLORS.green, 6, ion],
          ],
          "灰：CH₃COOH 分子　赤：H⁺　緑：CH₃COO⁻",
        );
      } else if (st.kind === "hcl")
        beaker(
          [
            [COLORS.red, 5, total],
            [COLORS.green, 6, total],
          ],
          "赤：H⁺　緑：Cl⁻（すべて電離）",
        );
      else if (st.kind === "sulfuric")
        beaker(
          [
            [COLORS.red, 5, Math.min(40, 2 * total)],
            [COLORS.green, 7, total],
          ],
          "赤：H⁺　緑：SO₄²⁻（すべて電離）",
        );
      else
        beaker(
          [
            [COLORS.purple, 5, total],
            [COLORS.blue, 6, total],
          ],
          "紫：Na⁺　青：OH⁻（すべて電離）",
        );
      const x0 = 300;
      const base = st.kind === "naoh";
      text(ctx, `濃度 ${c >= 0.001 ? c.toPrecision(2) : sci(c)} mol/L`, x0, 40, { size: 13 });
      if (st.n) text(ctx, `（${cText(st.c0)} mol/L を 10${SUP[st.n]} 倍）`, x0 + 170, 40, { size: 12, color: COLORS.muted });
      text(ctx, `pH ${pHText(ph)}`, x0, 72, { size: 22, bold: true, color: ph < 7 ? COLORS.red : ph > 7 ? COLORS.blue : COLORS.green });
      text(ctx, base ? `[OH⁻] ${sci(KW / h)} mol/L` : `[H⁺] ${sci(h)} mol/L`, x0 + 170, 70, { size: 14, bold: true });
      let sub = "";
      if (Math.abs(ph - 7) < 0.3)
        sub = ph < 7 ? "7 よりわずかに小さい（酸はうすめても 7 を超えない）" : "7 よりわずかに大きい（塩基はうすめても 7 を下回らない）";
      else if (st.kind === "acetic")
        sub = `電離度 ${alphaOf(c, ka()).toFixed(3)}　[H⁺] ＝ 濃度 × 電離度${st.fix === "on" ? "（問題の値に合わせた）" : ""}`;
      else if (base) sub = `[H⁺] ＝ 1.0×10⁻¹⁴ ÷ [OH⁻] ＝ ${sci(h)} mol/L`;
      else if (st.kind === "sulfuric") sub = "硫酸は2価：[H⁺] ＝ 2 × 濃度";
      else sub = "強酸はすべて電離：[H⁺] ＝ 濃度";
      text(ctx, sub, x0, 98, { size: 13, color: COLORS.muted });
      const box = { x: 340, y: 130, w: 340, h: 185 };
      const a = axes(ctx, box, {
        xMin: 0,
        xMax: 8,
        yMin: 0,
        yMax: 14,
        xLabel: "うすめた倍率（10 の何乗倍か）",
        yLabel: "pH",
        xTicks: [0, 1, 2, 3, 4, 5, 6, 7, 8],
        yTicks: [0, 2, 4, 7, 10, 12, 14],
      });
      ctx.strokeStyle = COLORS.muted;
      ctx.setLineDash([3, 4]);
      ctx.beginPath();
      ctx.moveTo(box.x, a.py(7));
      ctx.lineTo(box.x + box.w, a.py(7));
      ctx.stroke();
      ctx.setLineDash([]);
      for (const k of Object.keys(KINDS)) {
        const pts = [];
        for (let n = 0; n <= 8.001; n += 0.1) pts.push([n, phOf(k, st.c0 / 10 ** n, ka())]);
        plotLine(ctx, pts, a.px, a.py, { color: KINDS[k].color, width: k === st.kind ? 3 : 1.2, dash: k === st.kind ? [] : [4, 4] });
      }
      // 凡例（グラフの上に横に並べる）
      let lx = box.x + box.w;
      for (const k of Object.keys(KINDS).reverse()) {
        const w = KINDS[k].f.length * 8 + 26;
        lx -= w;
        ctx.strokeStyle = KINDS[k].color;
        ctx.lineWidth = k === st.kind ? 3 : 1.5;
        ctx.beginPath();
        ctx.moveTo(lx, box.y - 12);
        ctx.lineTo(lx + 14, box.y - 12);
        ctx.stroke();
        text(ctx, KINDS[k].f, lx + 18, box.y - 8, { size: 12, color: KINDS[k].color, bold: k === st.kind });
      }
      ctx.fillStyle = KINDS[st.kind].color;
      ctx.beginPath();
      ctx.arc(a.px(st.n), a.py(ph), 6, 0, Math.PI * 2);
      ctx.fill();
      phBar(ph);
    }

    function drawFraction() {
      const f = ionFraction(st.ph);
      const n = 24;
      const ion = Math.round(n * f);
      beaker(
        [
          ["#8a948f", 6, n - ion, true],
          [COLORS.green, 6, ion],
        ],
        "灰：CH₃COOH 分子　緑：CH₃COO⁻",
      );
      const x0 = 300;
      text(ctx, `pH ${st.ph.toFixed(1)}`, x0, 48, { size: 20, bold: true });
      text(ctx, `CH₃COOH ${(100 * (1 - f)).toFixed(0)}％　CH₃COO⁻ ${(100 * f).toFixed(0)}％`, x0 + 100, 48, { size: 14, bold: true });
      const r = (1 - f) / f;
      const ratio =
        f < 0.005
          ? "ほとんどが CH₃COOH"
          : f > 0.995
            ? "ほとんどが CH₃COO⁻"
            : r >= 1
              ? `約 ${r.toFixed(1)}：1`
              : `約 1：${(1 / r).toFixed(1)}`;
      text(ctx, `物質量の比 CH₃COOH：CH₃COO⁻ ＝ ${ratio}`, x0, 72, { size: 13, color: COLORS.purple, bold: true });
      const [eq, why] =
        st.fr === "naoh"
          ? ["CH₃COOH ＋ NaOH → CH₃COONa ＋ H₂O", "NaOH を加えるほど pH が上がり、CH₃COO⁻ が増える"]
          : ["CH₃COONa ＋ HCl → CH₃COOH ＋ NaCl", "弱酸の塩に強酸を加えると弱酸が遊離する（CH₃COOH が増える）"];
      text(ctx, eq, x0, 94, { size: 13, bold: true });
      text(ctx, why, x0, 114, { size: 12, color: COLORS.muted });
      const box = { x: 340, y: 145, w: 340, h: 158 };
      const a = axes(ctx, box, {
        xMin: 2,
        xMax: 9,
        yMin: 0,
        yMax: 100,
        xLabel: "pH",
        yLabel: "存在割合（％）",
        xTicks: [2, 3, 4, 5, 6, 7, 8, 9],
        yTicks: [0, 50, 100],
      });
      const p1 = [],
        p2 = [];
      for (let p = 2; p <= 9.001; p += 0.05) {
        p1.push([p, 100 * (1 - ionFraction(p))]);
        p2.push([p, 100 * ionFraction(p)]);
      }
      plotLine(ctx, p1, a.px, a.py, { color: "#8a948f" });
      plotLine(ctx, p2, a.px, a.py, { color: COLORS.green });
      text(ctx, "CH₃COOH", a.px(2.2), a.py(88), { size: 12, color: COLORS.muted });
      text(ctx, "CH₃COO⁻", a.px(7.2), a.py(88), { size: 12, color: COLORS.green });
      ctx.strokeStyle = COLORS.ink;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(a.px(st.ph), box.y);
      ctx.lineTo(a.px(st.ph), box.y + box.h);
      ctx.stroke();
      ctx.setLineDash([]);
      roundRect(ctx, 40, 345, 640, 26, 8);
      ctx.fillStyle = "#f6faf8";
      ctx.fill();
      text(ctx, "半分ずつになる pH は 4.6。それより pH が小さいと CH₃COOH、大きいと CH₃COO⁻ が多い。", 50, 363, {
        size: 12,
        color: COLORS.green,
        bold: true,
      });
      phBar(st.ph, false);
    }

    function drawSalt() {
      const cols = [
        ["塩", 30],
        ["もとの酸", 150],
        ["もとの塩基", 290],
        ["分類", 430],
        ["水溶液", 510],
        ["pH の目安", 620],
      ];
      text(ctx, "塩の水溶液（0.10 mol/L）", 30, 26, { size: 14, bold: true, color: COLORS.green });
      for (const [h, x] of cols) text(ctx, h, x, 56, { size: 12, color: COLORS.muted, bold: true });
      ctx.strokeStyle = COLORS.line;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(24, 64);
      ctx.lineTo(W - 24, 64);
      ctx.stroke();
      const rowH = Math.min(28, 200 / st.salts.length);
      st.salts.forEach((k, i) => {
        const s = SALTS[k];
        const y = 88 + i * rowH;
        if (k === st.salt) {
          roundRect(ctx, 24, y - 19, W - 48, 26, 6);
          ctx.fillStyle = "#eaf3ee";
          ctx.fill();
        }
        const col = s.nature.includes("塩基") ? COLORS.blue : s.nature === "酸性" ? COLORS.red : COLORS.green;
        const vals = [s.f, s.acid, s.base, s.type, s.nature, s.ph.toFixed(1)];
        vals.forEach((v, j) => text(ctx, v, cols[j][1], y, { size: 13, bold: j === 0 || j === 4, color: j >= 4 ? col : COLORS.ink }));
      });
      const s = SALTS[st.salt];
      const y0 = 92 + (st.salts.length - 1) * rowH + 28;
      text(ctx, `${s.f}：${SALT_WHY[st.salt]}`, 30, y0 + 8, { size: 13, bold: true });
      text(ctx, "正塩の水溶液は、もとの酸と塩基のうち強いほうの性質を示す（強酸と強塩基なら中性）。", 30, y0 + 32, {
        size: 12,
        color: COLORS.muted,
      });
      text(ctx, "「酸性塩」「正塩」は H が残っているかどうかの分類で、水溶液の性質とは別。", 30, y0 + 52, {
        size: 12,
        color: COLORS.muted,
      });
      phBar(s.ph, false);
      text(ctx, `${s.f} の pH の目安 ${s.ph.toFixed(1)}`, 40 + (640 * s.ph) / 14, 362, {
        size: 12,
        align: s.ph > 10 ? "right" : s.ph < 3 ? "left" : "center",
        bold: true,
      });
    }

    function drawNeutral() {
      const A = N_ACIDS[st.nAcid];
      const B = N_BASES[st.nBase];
      const h = 10 ** -st.nPH;
      const c = st.nAcid === "acetic" ? h + (h * h) / KA : h / A.n;
      const nAcid = c * st.nVol;
      const nH = A.n * nAcid;
      const nB = nH / B.k;
      const g = nB * B.M;
      // 水そう
      ctx.fillStyle = "rgba(240,200,120,0.35)";
      ctx.fillRect(40, 70, 220, 150);
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 2;
      ctx.strokeRect(40, 50, 220, 170);
      text(ctx, `酸性の水 ${st.nVol} L`, 150, 120, { size: 15, bold: true, align: "center" });
      text(ctx, `pH ${st.nPH.toFixed(1)}（${A.f}）`, 150, 146, { size: 14, align: "center", color: COLORS.red });
      arrow(ctx, 270, 135, 330, 135, { color: COLORS.muted });
      roundRect(ctx, 340, 95, 200, 80, 10);
      ctx.fillStyle = "#f3efe6";
      ctx.fill();
      text(ctx, `加える ${B.f}`, 440, 125, { size: 14, bold: true, align: "center" });
      text(ctx, g >= 100 ? `${plain(g)} g ＝ ${plain(g / 1000)} kg` : `${plain(g)} g`, 440, 155, {
        size: 16,
        bold: true,
        color: COLORS.red,
        align: "center",
      });
      text(ctx, "中和の量の求め方", 30, 22, { size: 14, bold: true, color: COLORS.green });
      let y = 252;
      const line = (s, o = {}) => {
        text(ctx, s, 30, y, { size: 13, ...o });
        y += 23;
      };
      line(`① pH ${st.nPH.toFixed(1)} → [H⁺] ＝ ${sci(h)} mol/L`);
      if (st.nAcid === "sulfuric") line(`② 硫酸は2価の強酸 → 硫酸の濃度 ＝ [H⁺] ÷ 2 ＝ ${sci(c)} mol/L`);
      else if (st.nAcid === "hcl") line(`② 塩酸は1価の強酸 → HCl の濃度 ＝ [H⁺] ＝ ${sci(c)} mol/L`);
      else line(`② 酢酸は一部しか電離しない → 濃度 ≒ ${sci(c)} mol/L（[H⁺] の約${Math.round(c / h)}倍）`, { color: COLORS.purple });
      line(`③ ${st.nVol} L 中の ${A.f}：${sci(c)} × ${st.nVol} ＝ ${plain(nAcid)} mol（中和する H⁺ は ${plain(nH)} mol）`);
      line(`④ ${EQS[`${st.nAcid}-${st.nBase}`]} → ${B.f} は ${plain(nB)} mol`);
      line(`⑤ ${B.f}（${B.M} g/mol）：${plain(nB)} × ${B.M} ＝ ${plain(g)} g${g >= 100 ? ` ＝ ${plain(g / 1000)} kg` : ""}`, {
        bold: true,
        color: COLORS.red,
      });
      text(ctx, `${B.f} 1 mol は H⁺ ${B.k} mol を中和する（${B.k}価の塩基としてはたらく）。`, 30, y + 6, { size: 12, color: COLORS.muted });
    }

    function drawBronsted() {
      const R0 = RXNS[st.rxn];
      const xs = [110, 270, 470, 630];
      const y = 140;
      text(ctx, "ブレンステッド・ローリーの定義：H⁺ を与える物質が酸、受け取る物質が塩基", 30, 26, {
        size: 14,
        bold: true,
        color: COLORS.green,
      });
      const names = [...R0.r, ...R0.p];
      names.forEach((s, i) => {
        roundRect(ctx, xs[i] - 62, y - 22, 124, 40, 10);
        ctx.fillStyle = i < 2 ? "#eef4fb" : "#f3efe6";
        ctx.fill();
        text(ctx, s, xs[i], y + 6, { size: 18, bold: true, align: "center" });
      });
      text(ctx, "＋", (xs[0] + xs[1]) / 2, y + 6, { size: 18, align: "center" });
      text(ctx, "＋", (xs[2] + xs[3]) / 2, y + 6, { size: 18, align: "center" });
      text(ctx, R0.eq, (xs[1] + xs[2]) / 2, y + 6, { size: 22, align: "center", bold: true });
      // H⁺ の移動（与える → 受け取る）
      const from = xs[R0.d];
      const to = xs[1 - R0.d];
      ctx.strokeStyle = COLORS.red;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(from, y - 26);
      ctx.quadraticCurveTo((from + to) / 2, y - 80, to, y - 28);
      ctx.stroke();
      arrow(ctx, to + (from < to ? -6 : 6), y - 36, to, y - 26, { color: COLORS.red, width: 2.5 });
      text(ctx, "H⁺", (from + to) / 2, y - 60, { size: 16, bold: true, color: COLORS.red, align: "center" });
      // はたらき
      for (let i = 0; i < 2; i++) {
        const acid = i === R0.d;
        text(ctx, acid ? "酸" : "塩基", xs[i], y + 46, { size: 16, bold: true, align: "center", color: acid ? COLORS.red : COLORS.blue });
        text(ctx, acid ? "（H⁺ を与える）" : "（H⁺ を受け取る）", xs[i], y + 66, { size: 12, align: "center", color: COLORS.muted });
      }
      text(ctx, "H⁺ を受け取った", xs[2 + R0.pa], y + 46, { size: 12, align: "center", color: COLORS.muted });
      text(ctx, "H⁺ を失った", xs[2 + R0.pd], y + 46, { size: 12, align: "center", color: COLORS.muted });
      let yy = 270;
      const water = R0.r[R0.d] === "H₂O" ? "この反応では H₂O は酸としてはたらいている。" : "この反応では H₂O は塩基としてはたらいている。";
      text(ctx, water, 30, yy, { size: 14, bold: true });
      yy += 26;
      text(ctx, "H₂O は、相手によって酸にも塩基にもなる（HCl には塩基、NH₃ には酸）。", 30, yy, { size: 13, color: COLORS.muted });
      yy += 24;
      if (R0.eq === "⇄")
        text(ctx, `逆向きの反応では ${R0.p[R0.pa]} が酸（H⁺ を与える）、${R0.p[R0.pd]} が塩基としてはたらく。`, 30, yy, {
          size: 13,
          color: COLORS.muted,
        });
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      if (st.mode === "dilute") drawDilute();
      else if (st.mode === "fraction") drawFraction();
      else if (st.mode === "salt") drawSalt();
      else if (st.mode === "neutral") drawNeutral();
      else drawBronsted();
      if (!scenes) return;
      const head = `問題の条件　${scenes[st.scene].label}`;
      if (st.mode === "dilute" || st.mode === "fraction") text(ctx, head, 30, 20, { size: 13, bold: true, color: COLORS.green });
      else if (st.mode === "bronsted") text(ctx, head, W - 20, H - 14, { size: 13, bold: true, color: COLORS.green, align: "right" });
      else text(ctx, head, W - 20, 24, { size: 12, bold: true, color: COLORS.green, align: "right" });
    }
    return { destroy: () => anim.stop() };
  },
};
