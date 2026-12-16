// 化学反応の量的関係（過不足のある反応とグラフ）
// 金属と酸、炭酸カルシウムと塩酸、気体どうしの反応（H₂＋O₂、CO＋O₂）、アルカンの混合気体の燃焼
import { createCanvas, controls, slider, select, note, loop, text, axes, plotLine, roundRect, COLORS } from "./lib.js";

const GRAY = "#8a948f";
const EPS = 1e-9;
const VM = 22.4; // L/mol（0℃・1.013×10⁵ Pa）
const r3 = (v) => (!Number.isFinite(v) ? "—" : Math.abs(v) < 1e-9 ? "0" : String(parseFloat(v.toPrecision(3))));
const f = (v, d) => (Math.abs(v) < 1e-9 ? 0 : v).toFixed(d);

// 金属（価数と原子量は問題の値）
export const METALS = {
  mg: { label: "マグネシウム Mg", s: "Mg", M: 24, z: 2, ion: "Mg²⁺" },
  al: { label: "アルミニウム Al", s: "Al", M: 27, z: 3, ion: "Al³⁺" },
  fe: { label: "鉄 Fe（Fe²⁺ になる）", s: "Fe", M: 56, z: 2, ion: "Fe²⁺" },
  zn: { label: "亜鉛 Zn", s: "Zn", M: 65, z: 2, ion: "Zn²⁺" },
  cu: { label: "銅 Cu", s: "Cu", M: 64, z: 0, ion: "" },
  x: { label: "金属 M（2価・原子量を求める）", s: "M", M: 0, z: 2, ion: "M²⁺" },
};
const EQ_METAL = {
  hcl: {
    mg: "Mg ＋ 2HCl → MgCl₂ ＋ H₂",
    al: "2Al ＋ 6HCl → 2AlCl₃ ＋ 3H₂",
    fe: "Fe ＋ 2HCl → FeCl₂ ＋ H₂",
    zn: "Zn ＋ 2HCl → ZnCl₂ ＋ H₂",
    x: "M ＋ 2HCl → MCl₂ ＋ H₂",
  },
  h2so4: {
    mg: "Mg ＋ H₂SO₄ → MgSO₄ ＋ H₂",
    al: "2Al ＋ 3H₂SO₄ → Al₂(SO₄)₃ ＋ 3H₂",
    fe: "Fe ＋ H₂SO₄ → FeSO₄ ＋ H₂",
    zn: "Zn ＋ H₂SO₄ → ZnSO₄ ＋ H₂",
    x: "M ＋ H₂SO₄ → MSO₄ ＋ H₂",
  },
};
// アルカン（1 mol を完全燃焼させたときの CO₂・H₂O・O₂ の物質量）
const ALKANES = {
  ch4: { f: "CH₄", c: 1, h: 4, eq: "CH₄ ＋ 2O₂ → CO₂ ＋ 2H₂O" },
  c2h6: { f: "C₂H₆", c: 2, h: 6, eq: "2C₂H₆ ＋ 7O₂ → 4CO₂ ＋ 6H₂O" },
  c3h8: { f: "C₃H₈", c: 3, h: 8, eq: "C₃H₈ ＋ 5O₂ → 3CO₂ ＋ 4H₂O" },
};
const o2Of = (a) => a.c + a.h / 4;
const PAIRS = {
  c3h8: { label: "メタン CH₄ ＋ プロパン C₃H₈", a: "ch4", b: "c3h8" },
  c2h6: { label: "メタン CH₄ ＋ エタン C₂H₆", a: "ch4", b: "c2h6" },
};
const ALK_Y = {
  co2L: { label: "生じた CO₂ の体積（L）", unit: "L" },
  h2oG: { label: "生じた H₂O の質量（g）", unit: "g" },
  o2mol: { label: "必要な O₂ の物質量（mol）", unit: "mol" },
  o2L: { label: "必要な O₂ の体積（L）", unit: "L" },
};

// ---------- 各反応 ----------
// controls：操作部品、compute(p)：反応前後の量とグラフの値、graph(p)：グラフの設定、info(p, c)：計算の行
export const REACTIONS = {
  mg: {
    label: "マグネシウム＋塩酸 → 水素",
    equation: () => "Mg ＋ 2HCl → MgCl₂ ＋ H₂",
    unit: "mol",
    controls: [
      { k: "x", label: "加えた Mg", min: 0, max: 1.5, step: 0.01, fmt: (v) => `${v.toFixed(2)} g` },
      { k: "c", label: "塩酸の濃度", min: 0.5, max: 3, step: 0.1, fmt: (v) => `${v.toFixed(1)} mol/L` },
      { k: "v", label: "塩酸の体積", min: 10, max: 100, step: 10, fmt: (v) => `${v} mL` },
    ],
    init: { x: 0.3, c: 1.0, v: 50 },
    compute(p) {
      const mg = p.x / 24;
      const hcl = (p.c * p.v) / 1000;
      const r = Math.min(mg, hcl / 2);
      return {
        before: [
          { name: "Mg", mol: mg, color: GRAY },
          { name: "HCl", mol: hcl, color: COLORS.green },
        ],
        after: [
          { name: "Mg", mol: mg - r, color: GRAY },
          { name: "HCl", mol: hcl - 2 * r, color: COLORS.green },
          { name: "MgCl₂", mol: r, color: COLORS.purple },
          { name: "H₂", mol: r, color: COLORS.blue },
        ],
        y: 22400 * r,
        just: (24 * hcl) / 2,
        rest: mg - r > EPS ? "Mg が残る（HCl が不足）" : hcl - 2 * r > EPS ? "HCl が残る（Mg が不足）" : "過不足なく反応",
      };
    },
    maxMol: () => 0.15,
    graph: (p, R) => ({
      xMin: 0,
      xMax: 1.5,
      yMax: 1400,
      xLabel: "加えた Mg（g）",
      yLabel: "発生した H₂（mL）",
      xTicks: [0, 0.5, 1, 1.5],
      yTicks: [0, 400, 800, 1200],
      yFmt: (v) => `${Math.round(v)} mL`,
      ref:
        p.ref && (p.ref.c !== p.c || p.ref.v !== p.v)
          ? { f: (x) => R.compute({ ...p, ...p.ref, x }).y, label: `はじめの条件（${p.ref.c.toFixed(1)} mol/L・${p.ref.v} mL）` }
          : null,
    }),
    info(p, c) {
      const hcl = (p.c * p.v) / 1000;
      const mg = p.x / 24;
      const r = Math.min(mg, hcl / 2);
      const L = [
        `HCl ＝ ${p.c.toFixed(1)} mol/L × ${p.v}/1000 L ＝ ${r3(hcl)} mol`,
        `HCl と過不足なく反応する Mg ＝ ${r3(hcl)} ÷ 2 ＝ ${r3(hcl / 2)} mol ＝ ${r3(hcl / 2)} × 24 ＝ ${r3(c.just)} g`,
        `加えた Mg ＝ ${p.x.toFixed(2)} ÷ 24 ＝ ${r3(mg)} mol → H₂ ＝ ${r3(r)} mol × 22.4 L/mol ＝ ${Math.round(c.y)} mL`,
      ];
      if (mg - r > EPS) L.push(`残った Mg ＝ ${p.x.toFixed(2)} − ${r3(c.just)} ＝ ${r3(p.x - c.just)} g（${r3(mg - r)} mol）`);
      else if (hcl - 2 * r > EPS) L.push(`残った HCl ＝ ${r3(hcl)} − ${r3(2 * r)} ＝ ${r3(hcl - 2 * r)} mol`);
      return L;
    },
  },
  caco3: {
    label: "炭酸カルシウム＋塩酸 → 二酸化炭素",
    equation: () => "CaCO₃ ＋ 2HCl → CaCl₂ ＋ H₂O ＋ CO₂",
    unit: "mol",
    controls: [
      { k: "x", label: "加えた CaCO₃", min: 0, max: 8, step: 0.1, fmt: (v) => `${v.toFixed(1)} g` },
      { k: "c", label: "塩酸の濃度", min: 0.5, max: 3, step: 0.1, fmt: (v) => `${v.toFixed(1)} mol/L` },
      { k: "v", label: "塩酸の体積", min: 10, max: 100, step: 10, fmt: (v) => `${v} mL` },
    ],
    init: { x: 2, c: 2.0, v: 40 },
    compute(p) {
      const ca = p.x / 100;
      const hcl = (p.c * p.v) / 1000;
      const r = Math.min(ca, hcl / 2);
      return {
        before: [
          { name: "CaCO₃", mol: ca, color: "#c9b48a" },
          { name: "HCl", mol: hcl, color: COLORS.green },
        ],
        after: [
          { name: "CaCO₃", mol: ca - r, color: "#c9b48a" },
          { name: "HCl", mol: hcl - 2 * r, color: COLORS.green },
          { name: "CaCl₂", mol: r, color: COLORS.purple },
          { name: "CO₂", mol: r, color: COLORS.orange },
        ],
        y: 44 * r,
        just: (100 * hcl) / 2,
        rest: ca - r > EPS ? "CaCO₃ が残る（HCl が不足）" : hcl - 2 * r > EPS ? "HCl が残る（CaCO₃ が不足）" : "過不足なく反応",
      };
    },
    maxMol: () => 0.16,
    graph: (p, R) => ({
      xMin: 0,
      xMax: 8,
      yMax: 4.4,
      xLabel: "加えた CaCO₃（g）",
      yLabel: "発生した CO₂ の質量（g）",
      xTicks: [0, 2, 4, 6, 8],
      yTicks: [0, 1, 2, 3, 4],
      yFmt: (v) => `${v.toFixed(2)} g`,
      ref: p.ref && (p.ref.c !== p.c || p.ref.v !== p.v) ? { f: (x) => R.compute({ ...p, ...p.ref, x }).y, label: "はじめの条件" } : null,
    }),
    info(p, c) {
      const hcl = (p.c * p.v) / 1000;
      const ca = p.x / 100;
      const r = Math.min(ca, hcl / 2);
      const L = [
        `HCl ＝ ${p.c.toFixed(1)} mol/L × ${p.v}/1000 L ＝ ${r3(hcl)} mol`,
        `過不足なく反応する CaCO₃ ＝ ${r3(hcl)} ÷ 2 ＝ ${r3(hcl / 2)} mol ＝ ${r3(c.just)} g（式量 100）`,
        `加えた CaCO₃ ＝ ${p.x.toFixed(1)} ÷ 100 ＝ ${r3(ca)} mol → CO₂ ＝ ${r3(r)} mol × 44 ＝ ${c.y.toFixed(2)} g`,
      ];
      if (ca - r > EPS) L.push(`残った CaCO₃ ＝ ${p.x.toFixed(1)} − ${r3(c.just)} ＝ ${r3(p.x - c.just)} g`);
      else if (hcl - 2 * r > EPS) L.push(`反応した HCl ＝ ${r3(ca)} × 2 ＝ ${r3(2 * r)} mol → 残った HCl ＝ ${r3(hcl - 2 * r)} mol`);
      return L;
    },
  },
  h2o2: {
    label: "水素と酸素の混合気体の燃焼",
    equation: () => "2H₂ ＋ O₂ → 2H₂O（水は液体）",
    unit: "mL",
    controls: [
      {
        k: "x",
        label: "混合気体 30 mL 中の H₂",
        min: 0,
        max: 30,
        step: 0.5,
        fmt: (v) => `${v.toFixed(1)} mL（O₂ ${(30 - v).toFixed(1)} mL）`,
      },
    ],
    init: { x: 10 },
    compute(p) {
      const h2 = p.x;
      const o2 = 30 - p.x;
      const r = Math.min(h2 / 2, o2); // 反応した O₂（mL）
      return {
        before: [
          { name: "H₂", mol: h2, color: COLORS.blue },
          { name: "O₂", mol: o2, color: COLORS.red },
        ],
        after: [
          { name: "H₂", mol: h2 - 2 * r, color: COLORS.blue },
          { name: "O₂", mol: o2 - r, color: COLORS.red },
          { name: "H₂O（液体）", mol: 2 * r, color: COLORS.water, liquid: true },
        ],
        y: h2 - 2 * r + (o2 - r),
        just: 20,
        rest: h2 - 2 * r > EPS ? "H₂ が残る（O₂ が不足）" : o2 - r > EPS ? "O₂ が残る（H₂ が不足）" : "過不足なく反応",
      };
    },
    maxMol: () => 30,
    graph: () => ({
      xMin: 0,
      xMax: 30,
      yMax: 30,
      xLabel: "はじめの H₂（mL）",
      yLabel: "反応後に残る気体（mL）",
      xTicks: [0, 10, 20, 30],
      yTicks: [0, 10, 20, 30],
      yFmt: (v) => `${r3(v)} mL`,
    }),
    info(p, c) {
      const h2 = p.x,
        o2 = 30 - p.x;
      const r = Math.min(h2 / 2, o2);
      return [
        `H₂ ${r3(h2)} mL、O₂ ${r3(o2)} mL（体積の比 ＝ 物質量の比、H₂：O₂ ＝ 2：1 で反応）`,
        h2 / 2 <= o2
          ? `H₂ ${r3(h2)} mL と反応する O₂ ＝ ${r3(h2)} ÷ 2 ＝ ${r3(r)} mL → 残る O₂ ＝ ${r3(o2)} − ${r3(r)} ＝ ${r3(o2 - r)} mL`
          : `O₂ ${r3(o2)} mL と反応する H₂ ＝ ${r3(o2)} × 2 ＝ ${r3(2 * r)} mL → 残る H₂ ＝ ${r3(h2)} − ${r3(2 * r)} ＝ ${r3(h2 - 2 * r)} mL`,
        `反応後に残る気体 ＝ ${r3(c.y)} mL（水は液体なので体積に入れない）`,
      ];
    },
  },
  co: {
    label: "一酸化炭素と酸素の混合気体の燃焼",
    equation: () => "2CO ＋ O₂ → 2CO₂（CO₂ は気体）",
    unit: "mL",
    controls: [
      {
        k: "x",
        label: "混合気体 45 mL 中の CO",
        min: 0,
        max: 45,
        step: 0.5,
        fmt: (v) => `${v.toFixed(1)} mL（O₂ ${(45 - v).toFixed(1)} mL）`,
      },
      {
        k: "naoh",
        type: "select",
        label: "反応後の気体",
        options: [
          { value: "before", label: "そのまま（NaOH 水溶液に通す前）" },
          { value: "after", label: "NaOH 水溶液に通して CO₂ を吸収させたあと" },
        ],
      },
    ],
    init: { x: 18, naoh: "before" },
    compute(p) {
      const co = p.x;
      const o2 = 45 - p.x;
      const r = Math.min(co / 2, o2); // 反応した O₂（mL）
      const after = p.naoh === "after";
      return {
        before: [
          { name: "CO", mol: co, color: GRAY },
          { name: "O₂", mol: o2, color: COLORS.red },
        ],
        after: [
          { name: "CO", mol: co - 2 * r, color: GRAY },
          { name: "O₂", mol: o2 - r, color: COLORS.red },
          { name: after ? "CO₂（NaOH に吸収）" : "CO₂", mol: 2 * r, color: COLORS.orange, gone: after },
        ],
        y: after ? 45 - 3 * r : 45 - r,
        yBefore: 45 - r,
        yAfter: 45 - 3 * r,
        just: 30,
        rest: co - 2 * r > EPS ? "CO が残る（O₂ が不足）" : o2 - r > EPS ? "O₂ が残る（CO が不足）" : "過不足なく反応",
      };
    },
    maxMol: () => 45,
    graph: (p, R) => ({
      xMin: 0,
      xMax: 45,
      yMax: 45,
      xLabel: "はじめの CO（mL）",
      yLabel: "反応後の気体（mL）",
      xTicks: [0, 15, 30, 45],
      yTicks: [0, 15, 30, 45],
      yFmt: (v) => `${r3(v)} mL`,
      // 通す前と通したあとの両方を描く（いま見ている方を太く）
      extra: {
        f: (x) => R.compute({ ...p, naoh: p.naoh === "after" ? "before" : "after", x }).y,
        label: p.naoh === "after" ? "通す前" : "通したあと",
      },
    }),
    info(p, c) {
      const co = p.x,
        o2 = 45 - p.x;
      const r = Math.min(co / 2, o2);
      return [
        `CO ${r3(co)} mL、O₂ ${r3(o2)} mL（CO：O₂ ＝ 2：1 で反応し、CO と同じ体積の CO₂ ができる）`,
        co / 2 <= o2
          ? `CO ${r3(co)} mL と反応する O₂ ＝ ${r3(r)} mL、CO₂ ${r3(2 * r)} mL ができ、O₂ ${r3(o2 - r)} mL が残る`
          : `O₂ ${r3(o2)} mL と反応する CO ＝ ${r3(2 * r)} mL、CO₂ ${r3(2 * r)} mL ができ、CO ${r3(co - 2 * r)} mL が残る`,
        `通す前 ＝ 45 − ${r3(r)}（反応した O₂ のぶん減る）＝ ${r3(c.yBefore)} mL`,
        `NaOH 水溶液に通したあと（CO₂ を除く）＝ ${r3(c.yAfter)} mL`,
      ];
    },
  },
  metal: {
    label: "金属＋酸 → 水素（金属を比べる）",
    equation: (p) => (p.metal === "cu" ? "Cu は塩酸・希硫酸と反応しない" : EQ_METAL[p.acid][p.metal]),
    unit: "mol",
    controls: [
      { k: "metal", type: "select", label: "金属", options: Object.entries(METALS).map(([value, m]) => ({ value, label: m.label })) },
      {
        k: "acid",
        type: "select",
        label: "酸（十分な量）",
        options: [
          { value: "hcl", label: "塩酸" },
          { value: "h2so4", label: "希硫酸" },
        ],
      },
      { k: "x", label: "金属の質量", min: 0, max: 1.5, step: 0.01, fmt: (v) => `${v.toFixed(2)} g` },
      { k: "h", label: "H₂ の体積（比べる量／金属 M で測った量）", min: 0, max: 2000, step: 1, fmt: (v) => `${v} mL` },
    ],
    init: { metal: "mg", acid: "hcl", x: 0.54, h: 224 },
    compute(p) {
      const m = METALS[p.metal];
      // 金属 M は測った H₂ から物質量を決める
      const nH2 = p.metal === "x" ? p.h / 22400 : m.z ? ((p.x / m.M) * m.z) / 2 : 0;
      const nM = p.metal === "x" ? nH2 : m.M ? p.x / m.M : 0;
      return {
        before: [{ name: m.s, mol: nM, color: GRAY }],
        after: m.z
          ? [
              { name: m.ion, mol: nM, color: COLORS.purple },
              { name: "H₂", mol: nH2, color: COLORS.blue },
            ]
          : [{ name: "Cu（変化なし）", mol: nM, color: GRAY }],
        y: nH2 * 22400,
        just: null,
        rest: m.z ? "酸は十分にあるので、金属がすべて反応する" : "Cu は水素よりイオン化傾向が小さく、H⁺ に電子を与えない",
      };
    },
    maxMol: () => 0.06,
    graph: (p) => ({
      xMin: 0,
      xMax: 1.5,
      yMax: 2000,
      xLabel: "金属の質量（g）",
      yLabel: "発生する H₂（mL）",
      xTicks: [0, 0.5, 1, 1.5],
      yTicks: [0, 500, 1000, 1500, 2000],
      yFmt: (v) => `${Math.round(v)} mL`,
      metals: true,
    }),
    info(p, c) {
      const m = METALS[p.metal];
      if (p.metal === "x") {
        const n = p.h / 22400;
        const M = n > 0 ? p.x / n : NaN;
        return [
          `H₂ ＝ ${p.h} mL ÷ 22400 mL/mol ＝ ${r3(n)} mol`,
          `M は2価なので M：H₂ ＝ 1：1 → M も ${r3(n)} mol`,
          `原子量 ＝ ${p.x.toFixed(2)} g ÷ ${r3(n)} mol ＝ ${r3(M)} → ${
            [
              ["Mg", 24],
              ["Fe", 56],
              ["Zn", 65],
            ]
              .filter(([, a]) => Math.abs(a - M) < 1.5)
              .map(([s]) => `${s} と同じ`)
              .join("") || "Mg 24・Fe 56・Zn 65 のどれとも合わない"
          }`,
        ];
      }
      if (!m.z)
        return [
          "銅は水素よりイオン化傾向が小さいので、塩酸や希硫酸の H⁺ とは反応しない。",
          "（酸化力の強い硝酸や熱濃硫酸には溶けるが、水素は発生しない）",
        ];
      const n = p.x / m.M;
      return [
        `${m.s} ＝ ${p.x.toFixed(2)} g ÷ ${m.M} g/mol ＝ ${r3(n)} mol`,
        `${m.s}：H₂ ＝ ${m.z === 3 ? "2：3" : "1：1"} → H₂ ＝ ${r3(n)} × ${m.z === 3 ? "3/2" : "1"} ＝ ${r3((n * m.z) / 2)} mol`,
        `H₂ の体積 ＝ ${r3((n * m.z) / 2)} mol × 22.4 L/mol ＝ ${r3(c.y)} mL`,
      ];
    },
  },
  alkane: {
    label: "アルカンの混合気体の燃焼",
    equation: (p) => `${ALKANES[PAIRS[p.pair].a].eq}　　${ALKANES[PAIRS[p.pair].b].eq}`,
    unit: "mol",
    controls: [
      { k: "pair", type: "select", label: "混合気体", options: Object.entries(PAIRS).map(([value, q]) => ({ value, label: q.label })) },
      { k: "t", label: "混合気体の物質量", min: 0.1, max: 2, step: 0.01, fmt: (v) => `${v.toFixed(2)} mol` },
      { k: "q", label: "2つめの気体の割合", min: 0, max: 100, step: 1, fmt: (v) => `${v} ％` },
      { k: "gy", type: "select", label: "グラフの縦軸", options: Object.entries(ALK_Y).map(([value, o]) => ({ value, label: o.label })) },
    ],
    init: { pair: "c3h8", t: 1.0, q: 40, gy: "co2L" },
    amounts(p, q = p.q) {
      const A = ALKANES[PAIRS[p.pair].a],
        B = ALKANES[PAIRS[p.pair].b];
      const nb = (p.t * q) / 100,
        na = p.t - nb;
      const co2 = na * A.c + nb * B.c;
      const h2o = (na * A.h + nb * B.h) / 2;
      const o2 = na * o2Of(A) + nb * o2Of(B);
      return { A, B, na, nb, co2, h2o, o2 };
    },
    yOf(p, q) {
      const a = this.amounts(p, q);
      return { co2L: a.co2 * VM, h2oG: a.h2o * 18, o2mol: a.o2, o2L: a.o2 * VM }[p.gy];
    },
    compute(p) {
      const a = this.amounts(p);
      return {
        before: [
          { name: a.A.f, mol: a.na, color: GRAY },
          { name: a.B.f, mol: a.nb, color: "#6b5b3e" },
          { name: "O₂（必要な量）", mol: a.o2, color: COLORS.red },
        ],
        after: [
          { name: "CO₂", mol: a.co2, color: COLORS.orange },
          { name: "H₂O", mol: a.h2o, color: COLORS.water },
        ],
        y: this.yOf(p, p.q),
        just: null,
        rest: "完全燃焼：C はすべて CO₂、H はすべて H₂O になる",
      };
    },
    maxMol: (p) => Math.max(o2Of(ALKANES[PAIRS[p.pair].b]), 2) * p.t,
    graph(p) {
      const yMaxRaw = Math.max(this.yOf(p, 0), this.yOf(p, 100), 1e-6);
      const yMax = Math.ceil((yMaxRaw * 1.15) / 5) * 5 || 5;
      return {
        xMin: 0,
        xMax: 100,
        yMax,
        xLabel: `${ALKANES[PAIRS[p.pair].b].f} の割合（％）`,
        yLabel: ALK_Y[p.gy].label,
        xTicks: [0, 50, 100],
        yTicks: [0, yMax / 2, yMax].map((v) => +v.toFixed(2)),
        yFmt: (v) => `${r3(v)} ${ALK_Y[p.gy].unit}`,
        line: (q) => this.yOf(p, q),
      };
    },
    info(p) {
      const a = this.amounts(p);
      return [
        `${a.A.f} ${r3(a.na)} mol ＋ ${a.B.f} ${r3(a.nb)} mol（合計 ${r3(p.t)} mol）`,
        `CO₂ ＝ ${r3(a.na)}×${a.A.c} ＋ ${r3(a.nb)}×${a.B.c} ＝ ${r3(a.co2)} mol（${r3(a.co2 * VM)} L）`,
        `H₂O ＝ ${r3(a.na)}×${a.A.h / 2} ＋ ${r3(a.nb)}×${a.B.h / 2} ＝ ${r3(a.h2o)} mol（${r3(a.h2o * 18)} g）`,
        `O₂ ＝ ${r3(a.na)}×${o2Of(a.A)} ＋ ${r3(a.nb)}×${o2Of(a.B)} ＝ ${r3(a.o2)} mol（${r3(a.o2 * VM)} L）`,
      ];
    },
  },
};

// 問題の数値で開く場面
const SCENES = {
  "stoich-01": [
    {
      label: "問1〜3 1.0 mol/L 塩酸 50 mL に Mg 0.96 g",
      key: "mg",
      p: { x: 0.96, c: 1.0, v: 50, ref: { c: 1.0, v: 50 } },
      points: [
        [0.12, 112],
        [0.24, 224],
        [0.48, 448],
        [0.72, 560],
        [0.96, 560],
      ],
    },
    {
      label: "問4 塩酸を 2.0 mol/L 50 mL にかえる",
      key: "mg",
      p: { x: 0.96, c: 2.0, v: 50, ref: { c: 1.0, v: 50 } },
      points: [
        [0.12, 112],
        [0.24, 224],
        [0.48, 448],
        [0.72, 560],
        [0.96, 560],
      ],
    },
  ],
  "stoich-01-p": [
    {
      label: "問1・2 2.0 mol/L 塩酸 40 mL に CaCO₃ 1.0 g",
      key: "caco3",
      p: { x: 1.0, c: 2.0, v: 40, ref: { c: 2.0, v: 40 } },
      points: [
        [1, 0.44],
        [2, 0.88],
        [3, 1.32],
        [5, 1.76],
        [6, 1.76],
      ],
    },
    {
      label: "問3 CaCO₃ 6.0 g を加えた",
      key: "caco3",
      p: { x: 6.0, c: 2.0, v: 40, ref: { c: 2.0, v: 40 } },
      points: [
        [1, 0.44],
        [2, 0.88],
        [3, 1.32],
        [5, 1.76],
        [6, 1.76],
      ],
    },
  ],
  "stoich-02": [
    { label: "問1 H₂ 10 mL（O₂ 20 mL）", key: "h2o2", p: { x: 10 } },
    { label: "問2 残る気体が最も少なくなる H₂", key: "h2o2", p: { x: 20 } },
    { label: "問3 H₂ 26 mL（O₂ 4 mL）", key: "h2o2", p: { x: 26 } },
    { label: "問4 9 mL 残り、線香が激しく燃えた", key: "h2o2", p: { x: 14 }, target: 9 },
  ],
  "stoich-02-p": [
    { label: "問1 CO 18 mL（NaOH 水溶液に通す前）", key: "co", p: { x: 18, naoh: "before" } },
    { label: "問2 通したあと気体が残らない", key: "co", p: { x: 30, naoh: "after" }, target: 0 },
    { label: "問3 CO 39 mL（NaOH 水溶液に通したあと）", key: "co", p: { x: 39, naoh: "after" } },
    { label: "問4 反応後 39 mL、O₂ が残った", key: "co", p: { x: 12, naoh: "before" }, target: 39 },
  ],
  "metal-hydrogen-01": [
    { label: "問1 アルミニウム 0.54 g（塩酸）", key: "metal", p: { metal: "al", acid: "hcl", x: 0.54, h: 672 } },
    {
      label: "問2 同じ 0.54 g の Al・Mg・Zn を比べる",
      key: "metal",
      p: { metal: "mg", acid: "hcl", x: 0.54, h: 672 },
      only: ["al", "mg", "zn"],
    },
    { label: "問3 銅を塩酸に入れる", key: "metal", p: { metal: "cu", acid: "hcl", x: 0.54, h: 672 } },
  ],
  "metal-hydrogen-01-p": [
    { label: "問1 金属 M 1.30 g から H₂ 448 mL", key: "metal", p: { metal: "x", acid: "h2so4", x: 1.3, h: 448 }, only: ["mg", "fe", "zn"] },
    {
      label: "問2 H₂ 224 mL を得るのに必要な質量",
      key: "metal",
      p: { metal: "al", acid: "h2so4", x: 0.18, h: 224 },
      only: ["mg", "al", "fe", "zn"],
    },
    { label: "問3 銅を希硫酸に入れる", key: "metal", p: { metal: "cu", acid: "h2so4", x: 0.5, h: 224 } },
  ],
  "mixgas-01": [
    { label: "問2 CH₄ と C₃H₈ 1.00 mol から CO₂ 40.3 L", key: "alkane", p: { pair: "c3h8", t: 1.0, q: 40, gy: "co2L" }, target: 40.3 },
    { label: "問3 必要な O₂ の物質量", key: "alkane", p: { pair: "c3h8", t: 1.0, q: 40, gy: "o2mol" } },
  ],
  "mixgas-01-p": [
    { label: "問2 CH₄ と C₂H₆ 0.50 mol から H₂O 21.6 g", key: "alkane", p: { pair: "c2h6", t: 0.5, q: 40, gy: "h2oG" }, target: 21.6 },
    { label: "問3 必要な O₂ の体積", key: "alkane", p: { pair: "c2h6", t: 0.5, q: 40, gy: "o2L" } },
  ],
};
export const PRESETS = Object.keys(SCENES);

export default {
  mount(root, { preset } = {}) {
    const { ctx, W, H } = createCanvas(root, 760, 530, "反応前後の粒子の数と、加えた量と生成物の量のグラフ");
    const scenes = SCENES[preset] || null;
    const ui = controls(root);
    const st = { key: "mg", scene: 0, points: null, target: null, only: null };
    const params = {};
    for (const [k, R] of Object.entries(REACTIONS)) params[k] = { ...R.init };
    if (scenes) {
      select(ui, {
        label: "問題の場面",
        value: "0",
        options: scenes.map((s, i) => ({ value: String(i), label: s.label })),
        onChange: (v) => applyScene(Number(v)),
      });
    }
    const keySel = select(ui, {
      label: "反応",
      value: st.key,
      options: Object.entries(REACTIONS).map(([value, r]) => ({ value, label: r.label })),
      onChange: (v) => {
        st.points = null;
        st.target = null;
        st.only = null;
        setup(v);
      },
    });
    const holder = document.createElement("div");
    holder.className = "sim-controls-inner";
    ui.appendChild(holder);

    function applyScene(i) {
      const s = scenes[i];
      st.scene = i;
      st.points = s.points || null;
      st.target = s.target ?? null;
      st.only = s.only || null;
      params[s.key] = { ...REACTIONS[s.key].init, ...s.p };
      keySel.value = s.key;
      setup(s.key);
    }

    function setup(key) {
      st.key = key;
      const R = REACTIONS[key];
      const p = params[key];
      holder.innerHTML = "";
      for (const c of R.controls) {
        if (c.type === "select") select(holder, { label: c.label, value: p[c.k], options: c.options, onChange: (v) => (p[c.k] = v) });
        else
          slider(holder, {
            label: c.label,
            min: c.min,
            max: c.max,
            step: c.step,
            value: p[c.k],
            format: c.fmt,
            onInput: (v) => (p[c.k] = v),
          });
      }
    }
    if (scenes) applyScene(0);
    else setup("mg");

    note(
      root,
      "化学反応式の係数の比＝反応する物質量の比（気体どうしなら、同温・同圧で体積の比）。一方が足りなくなると反応はそこで止まり、もう一方が残る（過不足）。グラフが折れ曲がる点が、2つの物質が<strong>過不足なく</strong>反応する点で、そこから先は加えた物質が反応しないで残る。金属と酸では、価数が大きく原子量が小さい金属ほど、同じ質量から多くの H₂ が出る。粒子の数は物質量（気体は体積）に比例させて表している。",
    );

    const anim = loop(root, () => draw());

    function particles(list, x0, y0, w, h, k) {
      roundRect(ctx, x0, y0, w, h, 8);
      ctx.fillStyle = "#fff";
      ctx.fill();
      ctx.strokeStyle = COLORS.line;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      const cols = 9;
      let i = 0;
      for (const s of list) {
        const n = Math.round(s.mol * k);
        for (let j = 0; j < n && i < 54; j++, i++) {
          const cx = x0 + 14 + (i % cols) * ((w - 28) / (cols - 1));
          const cy = y0 + 15 + Math.floor(i / cols) * 17;
          ctx.globalAlpha = s.gone ? 0.25 : 1;
          ctx.fillStyle = s.color;
          ctx.beginPath();
          ctx.arc(cx, cy, 6.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = "rgba(0,0,0,0.25)";
          ctx.lineWidth = 1;
          ctx.stroke();
          ctx.globalAlpha = 1;
        }
      }
    }

    function legend(list, x, y, unit) {
      list.forEach((s, i) => {
        const yy = y + i * 18;
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(x + 6, yy - 4, 5.5, 0, Math.PI * 2);
        ctx.fill();
        const v = s.mol < EPS ? 0 : s.mol;
        const val = s.liquid ? "（液体。体積は無視）" : unit === "mL" ? `${r3(v)} mL` : `${f(v, 4)} mol`;
        text(ctx, `${s.name}　${val}`, x + 16, yy, { size: 12, color: s.gone ? COLORS.muted : COLORS.ink });
      });
    }

    function hline(px, py, box, y, color, label) {
      ctx.setLineDash([5, 4]);
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(box.x, py(y));
      ctx.lineTo(box.x + box.w, py(y));
      ctx.stroke();
      ctx.setLineDash([]);
      text(ctx, label, box.x + 4, py(y) - 5, { size: 12, color, bold: true });
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      const R = REACTIONS[st.key];
      const p = params[st.key];
      const c = R.compute(p);
      if (scenes) {
        const tag = preset.endsWith("-p") ? "問題演習の条件" : "授業用の条件";
        text(ctx, `${tag}：${scenes[st.scene].label}`, 14, 22, { size: 13, bold: true, color: COLORS.green });
      }
      text(ctx, R.equation(p), 14, 48, { size: 15, bold: true });
      const k = 26 / R.maxMol(p);
      text(ctx, "反応前", 14, 74, { size: 13, bold: true, color: COLORS.muted });
      particles(c.before, 14, 80, 180, 104, k);
      legend(c.before, 204, 98, R.unit);
      if (st.key === "metal")
        text(ctx, `${p.acid === "hcl" ? "塩酸" : "希硫酸"}は十分な量`, 204, 98 + c.before.length * 18, { size: 12, color: COLORS.muted });
      text(ctx, "反応後", 14, 204, { size: 13, bold: true, color: COLORS.muted });
      particles(c.after, 14, 210, 180, 104, k);
      legend(c.after, 204, 228, R.unit);
      text(ctx, c.rest, 14, 336, { size: 14, bold: true, color: c.rest === "過不足なく反応" ? COLORS.green : COLORS.red });
      ctx.strokeStyle = COLORS.grid;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(14, 430);
      ctx.lineTo(W - 14, 430);
      ctx.stroke();
      R.info(p, c).forEach((l, i) => text(ctx, l, 14, 452 + i * 22, { size: 13, color: COLORS.ink }));

      // グラフ
      const G = R.graph(p, R);
      const box = { x: 500, y: 76, w: 236, h: 200 };
      const { px, py } = axes(ctx, box, {
        xMin: G.xMin,
        xMax: G.xMax,
        yMin: 0,
        yMax: G.yMax,
        xLabel: G.xLabel,
        yLabel: G.yLabel,
        xTicks: G.xTicks,
        yTicks: G.yTicks,
      });
      const curve = (fn) => {
        const pts = [];
        for (let i = 0; i <= 240; i++) {
          const x = G.xMin + ((G.xMax - G.xMin) * i) / 240;
          pts.push([x, Math.max(0, Math.min(G.yMax, fn(x)))]);
        }
        return pts;
      };
      const xKey = st.key === "alkane" ? "q" : "x";
      const yAt = G.line ? G.line : (x) => R.compute({ ...p, [xKey]: x }).y;
      if (G.metals) {
        // 金属ごとの直線（同じ質量で比べる・同じ体積で比べる）
        const keys = st.only || ["mg", "al", "fe", "zn", "cu"];
        const colors = { mg: COLORS.blue, al: COLORS.green, fe: COLORS.orange, zn: COLORS.purple, cu: COLORS.red };
        const ends = [];
        keys.forEach((mk) => {
          const m = METALS[mk];
          const fn = (x) => (m.z ? ((x / m.M) * m.z * 22400) / 2 : 0);
          plotLine(ctx, curve(fn), px, py, { color: colors[mk], width: mk === p.metal ? 3.5 : 1.8 });
          const xe = Math.min(G.xMax, m.z ? (G.yMax * 2 * m.M) / (m.z * 22400) : G.xMax);
          ends.push({ mk, x: px(xe), y: py(Math.min(G.yMax, fn(xe))), right: xe >= G.xMax - 1e-9 });
        });
        // 右端の名前は重ならないように上下にずらす
        const right = ends.filter((e) => e.right).sort((a, b) => a.y - b.y);
        for (let i = 1; i < right.length; i++) if (right[i].y - right[i - 1].y < 14) right[i].y = right[i - 1].y + 14;
        for (const e of ends)
          text(ctx, METALS[e.mk].s, e.right ? e.x + 4 : e.x, e.right ? e.y + 4 : e.y - 6, {
            size: 12,
            bold: true,
            color: colors[e.mk],
            align: e.right ? "left" : "center",
          });
        // 同じ質量の縦線と、同じ H₂ の横線
        ctx.setLineDash([4, 4]);
        ctx.strokeStyle = COLORS.muted;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(px(p.x), py(0));
        ctx.lineTo(px(p.x), py(G.yMax));
        ctx.stroke();
        ctx.setLineDash([]);
        hline(px, py, box, Math.min(p.h, G.yMax), COLORS.red, `H₂ ${p.h} mL`);
        // 表：同じ質量からの H₂ と、H₂ p.h mL に必要な質量
        const tx = 470,
          ty = 326;
        text(ctx, "金属", tx, ty, { size: 12, bold: true, color: COLORS.muted });
        text(ctx, `${p.x.toFixed(2)} g から H₂`, tx + 70, ty, { size: 12, bold: true, color: COLORS.muted });
        text(ctx, `H₂ ${p.h} mL に必要`, tx + 180, ty, { size: 12, bold: true, color: COLORS.muted });
        keys.forEach((mk, i) => {
          const m = METALS[mk];
          const y = ty + 20 + i * 18;
          const sel = mk === p.metal;
          text(ctx, m.z ? `${m.s}（${m.M}・${m.z}価）` : `${m.s}（${m.M}）`, tx, y, { size: 12, bold: sel, color: colors[mk] });
          text(ctx, m.z ? `${Math.round(((p.x / m.M) * m.z * 22400) / 2)} mL` : "0 mL", tx + 100, y, { size: 12, bold: sel });
          text(
            ctx,
            m.z ? `${((p.h / 22400) * 2 * m.M) / m.z >= 0 ? (((p.h / 22400) * 2 * m.M) / m.z).toFixed(3) : "—"} g` : "出ない",
            tx + 196,
            y,
            {
              size: 12,
              bold: sel,
            },
          );
        });
        if (p.metal === "x") {
          ctx.fillStyle = COLORS.ink;
          ctx.beginPath();
          ctx.arc(px(Math.min(p.x, G.xMax)), py(Math.min(p.h, G.yMax)), 6, 0, Math.PI * 2);
          ctx.fill();
          const mx = px(Math.min(p.x, G.xMax));
          text(ctx, "金属 M の測定値", mx > box.x + box.w / 2 ? mx - 8 : mx + 8, py(Math.min(p.h, G.yMax)) + 18, {
            size: 12,
            bold: true,
            align: mx > box.x + box.w / 2 ? "right" : "left",
          });
        }
        return;
      }
      if (G.ref) {
        plotLine(ctx, curve(G.ref.f), px, py, { color: GRAY, width: 2, dash: [6, 4] });
        text(ctx, `点線：${G.ref.label}`, box.x, box.y + box.h + 62, { size: 12, color: GRAY });
      }
      if (G.extra) {
        plotLine(ctx, curve(G.extra.f), px, py, { color: GRAY, width: 2, dash: [6, 4] });
        text(ctx, `点線：${G.extra.label}`, box.x, box.y + box.h + 62, { size: 12, color: GRAY });
      }
      plotLine(ctx, curve(yAt), px, py, { color: COLORS.blue, width: 3 });
      if (st.points) {
        for (const [x, y] of st.points) {
          ctx.strokeStyle = COLORS.ink;
          ctx.fillStyle = "#fff";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(px(x), py(Math.min(y, G.yMax)), 4.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        text(ctx, "○ 問題の表の値", box.x + box.w, box.y - 24, { size: 12, align: "right", color: COLORS.ink });
      }
      if (c.just != null) {
        if (c.just >= G.xMin && c.just <= G.xMax) {
          const yj = Math.min(G.yMax, yAt(c.just));
          ctx.setLineDash([4, 4]);
          ctx.strokeStyle = COLORS.red;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(px(c.just), py(0));
          ctx.lineTo(px(c.just), py(yj));
          ctx.stroke();
          ctx.setLineDash([]);
          const dg = st.key === "mg" ? 2 : 1;
          const u = st.key === "mg" || st.key === "caco3" ? "g" : "mL";
          text(ctx, `過不足なし ${c.just.toFixed(dg)} ${u}`, box.x, box.y + box.h + 44, { size: 12, color: COLORS.red, bold: true });
        } else text(ctx, "この範囲では過不足なく反応する点に届かない", box.x - 30, box.y + box.h + 44, { size: 12, color: COLORS.red });
      }
      // 問題で与えられた値（横線）と交わる点
      if (st.target != null) {
        hline(px, py, box, st.target, COLORS.orange, `${r3(st.target)}`);
        const xs = [];
        let prev = yAt(G.xMin) - st.target;
        for (let i = 1; i <= 900; i++) {
          const x = G.xMin + ((G.xMax - G.xMin) * i) / 900;
          const d = yAt(x) - st.target;
          if ((prev > 0 && d <= 0) || (prev < 0 && d >= 0) || Math.abs(d) < 1e-9) xs.push(x);
          prev = d;
        }
        const uniq = xs.filter((x, i) => !i || x - xs[i - 1] > (G.xMax - G.xMin) / 50);
        text(ctx, `${G.yLabel.replace(/（.*/, "")}が ${G.yFmt(st.target)} になる点`, box.x - 30, box.y + box.h + 80, {
          size: 12,
          color: COLORS.orange,
        });
        uniq.slice(0, 2).forEach((x, i) => {
          ctx.fillStyle = COLORS.orange;
          ctx.beginPath();
          ctx.arc(px(x), py(st.target), 5, 0, Math.PI * 2);
          ctx.fill();
          const rest = R.compute({ ...p, [xKey]: x }).rest.replace(/（.*/, "");
          const xr = Math.round(x * 2) / 2;
          const lab = st.key === "alkane" ? `${r3((p.t * x) / 100)} mol（${Math.round(x)} ％）` : `${r3(xr)} mL：${rest}`;
          text(ctx, `● ${lab}`, box.x - 30, box.y + box.h + 98 + i * 18, { size: 12, color: COLORS.orange, bold: true });
        });
      }
      ctx.fillStyle = COLORS.orange;
      ctx.beginPath();
      ctx.arc(px(p[xKey]), py(Math.min(c.y, G.yMax)), 6, 0, Math.PI * 2);
      ctx.fill();
      text(ctx, `いま：${G.yFmt(c.y)}`, box.x + box.w, box.y - 8, { size: 13, bold: true, align: "right", color: COLORS.orange });
    }

    return { destroy: () => anim.stop() };
  },
};
