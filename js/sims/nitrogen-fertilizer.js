// 窒素の化合物：N の酸化数、気体の体積からの質量計算（アンモニア・硝酸の合成）、肥料に含まれる窒素
import { createCanvas, controls, select, slider, note, loop, text, roundRect, COLORS } from "./lib.js";

// 原子量（問題の値）
export const AM = { H: 1.0, C: 12, N: 14, O: 16, S: 32, Cl: 35.5, K: 39 };

// 酸化数を求める物質：n は N の数、others は [元素, 数, 酸化数]、q は電荷
export const SPECIES = {
  N2: { f: "N₂", n: 2, others: [], q: 0 },
  NH3: { f: "NH₃", n: 1, others: [["H", 3, 1]], q: 0 },
  NH4: { f: "NH₄⁺", n: 1, others: [["H", 4, 1]], q: 1 },
  NO: { f: "NO", n: 1, others: [["O", 1, -2]], q: 0 },
  NO2: { f: "NO₂", n: 1, others: [["O", 2, -2]], q: 0 },
  HNO3: {
    f: "HNO₃",
    n: 1,
    others: [
      ["H", 1, 1],
      ["O", 3, -2],
    ],
    q: 0,
  },
  NO3: { f: "NO₃⁻", n: 1, others: [["O", 3, -2]], q: -1 },
};
export function oxN(key) {
  const s = SPECIES[key];
  const sum = s.others.reduce((a, [, k, o]) => a + k * o, 0);
  return (s.q - sum) / s.n;
}
const sg = (v) => (v > 0 ? `＋${v}` : v < 0 ? `−${-v}` : "0");

// 反応：気体 gas の体積から product の質量
export const REACTIONS = {
  nh3: { eq: "N₂ ＋ 3H₂ → 2NH₃", gas: "N₂", product: "NH₃", ratio: 2, M: 17, Mcalc: "14 ＋ 1.0 × 3 ＝ 17" },
  hno3: { eq: "NH₃ ＋ 2O₂ → HNO₃ ＋ H₂O", gas: "NH₃", product: "HNO₃", ratio: 1, M: 63, Mcalc: "1.0 ＋ 14 ＋ 16 × 3 ＝ 63" },
};

// 肥料：comp は [元素, 数]
export const FERT = {
  as: {
    name: "硫酸アンモニウム",
    f: "(NH₄)₂SO₄",
    comp: [
      ["N", 2],
      ["H", 8],
      ["S", 1],
      ["O", 4],
    ],
  },
  urea: {
    name: "尿素",
    f: "CO(NH₂)₂",
    comp: [
      ["C", 1],
      ["O", 1],
      ["N", 2],
      ["H", 4],
    ],
  },
  ac: {
    name: "塩化アンモニウム",
    f: "NH₄Cl",
    comp: [
      ["N", 1],
      ["H", 4],
      ["Cl", 1],
    ],
  },
  an: {
    name: "硝酸アンモニウム",
    f: "NH₄NO₃",
    comp: [
      ["N", 2],
      ["H", 4],
      ["O", 3],
    ],
  },
  kn: {
    name: "硝酸カリウム",
    f: "KNO₃",
    comp: [
      ["K", 1],
      ["N", 1],
      ["O", 3],
    ],
  },
};
export const fM = (k) => FERT[k].comp.reduce((a, [e, n]) => a + AM[e] * n, 0);
export const fN = (k) => FERT[k].comp.find((c) => c[0] === "N")[1] * AM.N;

const PRESET_DATA = {
  "nitrogen-01": {
    scene: "ox",
    ox: ["NH3", "NO", "HNO3"],
    pick: "NH3",
    rx: "nh3",
    V: 11.2,
    fert: ["as", "urea", "ac", "an"],
    fp: "urea",
    mN: 1.4,
    tag: "授業用の問題：問1 NH₃・NO・HNO₃、問2 N₂ 11.2 m³、問3 尿素で N 1.4 kg、問4 肥料 4 種",
  },
  "nitrogen-01-p": {
    scene: "ox",
    ox: ["N2", "NO2", "NH4"],
    pick: "N2",
    rx: "hno3",
    V: 4.48,
    fert: ["an", "as", "kn", "urea"],
    fp: "as",
    mN: 2.1,
    tag: "問題演習：問1 N₂・NO₂・NH₄⁺、問2 NH₃ 4.48 m³、問3 硫酸アンモニウムで N 2.1 kg、問4 肥料 4 種",
  },
};
export const PRESETS = Object.keys(PRESET_DATA);

export default {
  mount(root, { preset } = {}) {
    const pd = PRESET_DATA[preset] || {};
    const { ctx, W, H } = createCanvas(root, 760, 460, "窒素の化合物の酸化数、アンモニア・硝酸の量、肥料の窒素");
    const st = {
      scene: pd.scene || "ox",
      ox: pd.ox || ["NH3", "NO", "HNO3"],
      pick: pd.pick || "NH3",
      rx: pd.rx || "nh3",
      V: pd.V ?? 11.2,
      fert: pd.fert || ["as", "urea", "ac", "an", "kn"],
      fp: pd.fp || "urea",
      mN: pd.mN ?? 1.4,
    };
    const ui = controls(root);
    select(ui, {
      label: "場面",
      value: st.scene,
      options: [
        { value: "ox", label: "N の酸化数" },
        { value: "gas", label: "気体の体積から生成物の質量" },
        { value: "fert", label: "肥料に含まれる窒素" },
      ],
      onChange: (v) => ((st.scene = v), refresh()),
    });
    const parts = {};
    const box = (k) => ((parts[k] = controls(root)), parts[k]);
    select(box("ox"), {
      label: "物質",
      value: st.pick,
      options: Object.entries(SPECIES).map(([value, s]) => ({ value, label: s.f })),
      onChange: (v) => (st.pick = v),
    });
    const bg = box("gas");
    select(bg, {
      label: "反応",
      value: st.rx,
      options: Object.entries(REACTIONS).map(([value, r]) => ({ value, label: r.eq })),
      onChange: (v) => (st.rx = v),
    });
    slider(bg, {
      label: "反応した気体の体積（標準状態）",
      min: 0.1,
      max: 30,
      step: 0.01,
      value: st.V,
      format: (v) => `${v.toFixed(2)} m³`,
      onInput: (v) => (st.V = v),
    });
    const bf = box("fert");
    select(bf, {
      label: "肥料",
      value: st.fp,
      options: Object.entries(FERT).map(([value, f]) => ({ value, label: `${f.name} ${f.f}` })),
      onChange: (v) => (st.fp = v),
    });
    slider(bf, {
      label: "与えたい窒素",
      min: 0.1,
      max: 10,
      step: 0.1,
      value: st.mN,
      format: (v) => `${v.toFixed(1)} kg`,
      onInput: (v) => (st.mN = v),
    });
    function refresh() {
      for (const [k, el] of Object.entries(parts)) el.style.display = k === st.scene ? "" : "none";
    }
    refresh();
    note(
      root,
      "<strong>酸化数</strong>：単体の原子は 0。化合物では H は ＋1、O は −2 とし、化合物全体で合計 0、イオンでは合計がイオンの電荷になるように決める。気体は標準状態で 1 mol が 22.4 L なので、1 m³（＝1000 L）では 1000/22.4 mol。kmol（＝1000 mol）で考えると、<strong>体積（m³）÷ 22.4 ＝ 物質量（kmol）</strong>、<strong>物質量（kmol）× モル質量 ＝ 質量（kg）</strong>となり、計算がそろう。肥料の窒素の割合は、式量のうち N 原子の質量が占める割合。原子量は問題の値（H 1.0、C 12、N 14、O 16、S 32、Cl 35.5、K 39）。",
    );
    loop(root, () => draw());

    const r2 = (v) => (Math.round(v * 100) / 100).toString();
    const p3 = (v) => v.toPrecision(3);

    function calcLine(key) {
      const s = SPECIES[key];
      if (!s.others.length) return `${s.f}：単体なので 0`;
      const terms = s.others.map(([e, k, o]) => `(${sg(o)})×${k}`).join(" ＋ ");
      return `${s.f}：${terms} ＋ x ＝ ${s.q === 0 ? "0" : sg(s.q)}　→　x ＝ ${sg(oxN(key))}`;
    }

    function drawOx() {
      text(ctx, "N 原子の酸化数を x とおいて求める", 20, 60, { size: 15, bold: true });
      const list = st.ox.includes(st.pick) ? st.ox : [...st.ox, st.pick];
      list.forEach((k, i) => {
        const y = 100 + i * 32;
        const sel = k === st.pick;
        if (sel) {
          ctx.fillStyle = "#fff3d6";
          ctx.fillRect(14, y - 20, 560, 28);
        }
        text(ctx, calcLine(k), 24, y, { size: 15, bold: sel, color: st.ox.includes(k) ? COLORS.ink : COLORS.muted });
      });
      // 数直線
      const x0 = 70,
        x1 = 690,
        ly = 330;
      const px = (v) => x0 + ((v + 3) / 8) * (x1 - x0);
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x0 - 10, ly);
      ctx.lineTo(x1 + 10, ly);
      ctx.stroke();
      for (let v = -3; v <= 5; v++) {
        ctx.beginPath();
        ctx.moveTo(px(v), ly - 6);
        ctx.lineTo(px(v), ly + 6);
        ctx.stroke();
        text(ctx, sg(v), px(v), ly + 26, { size: 13, align: "center", color: COLORS.muted });
      }
      text(ctx, "N の酸化数", x0 - 10, ly + 50, { size: 12, color: COLORS.muted });
      text(ctx, "← 還元された状態", x0, ly - 70, { size: 12, color: COLORS.blue });
      text(ctx, "酸化された状態 →", x1, ly - 70, { size: 12, color: COLORS.red, align: "right" });
      // 印（同じ値が重なるときは上にずらす）
      const used = {};
      list.forEach((k) => {
        const v = oxN(k);
        const n = (used[v] = (used[v] || 0) + 1) - 1;
        const y = ly - 18 - n * 22;
        const on = st.ox.includes(k);
        ctx.fillStyle = k === st.pick ? COLORS.orange : on ? COLORS.purple : COLORS.muted;
        ctx.beginPath();
        ctx.arc(px(v), ly, 6, 0, Math.PI * 2);
        ctx.fill();
        text(ctx, SPECIES[k].f, px(v), y, { size: 14, bold: true, align: "center", color: ctx.fillStyle });
      });
    }

    function drawGas() {
      const r = REACTIONS[st.rx];
      text(ctx, r.eq, 20, 66, { size: 20, bold: true });
      const n = st.V / 22.4; // kmol
      const np = n * r.ratio;
      const m = np * r.M;
      const lines = [
        [`${r.gas}：${r2(st.V)} m³ ＝ ${r2(st.V * 1000)} L`, {}],
        [`${r.gas} の物質量：${r2(st.V)} m³ ÷ 22.4 ＝ ${p3(n)} kmol（${p3(n * 1000)} mol）`, {}],
        [`係数の比 ${r.gas} : ${r.product} ＝ 1 : ${r.ratio}　→　${r.product} ${p3(np)} kmol`, {}],
        [`${r.product} のモル質量：${r.Mcalc} g/mol`, { color: COLORS.muted }],
        [`${r.product}：${p3(np)} kmol × ${r.M} ＝ ${p3(m)} kg`, { size: 19, bold: true, color: COLORS.red }],
      ];
      lines.forEach(([s, o], i) => text(ctx, s, 20, 120 + i * 36, { size: 15, ...o }));
      // 物質量の箱
      const y = 330;
      const unit = 80;
      const scale = Math.min(1, 6 / Math.max(np, n, 0.01));
      ctx.fillStyle = "#dfe9f6";
      roundRect(ctx, 20, y, Math.max(n * unit * scale, 4), 34, 6);
      ctx.fill();
      text(ctx, `${r.gas} ${p3(n)} kmol`, 28 + Math.max(n * unit * scale, 4), y + 23, { size: 13 });
      ctx.fillStyle = "#f3d6d2";
      roundRect(ctx, 20, y + 46, Math.max(np * unit * scale, 4), 34, 6);
      ctx.fill();
      text(ctx, `${r.product} ${p3(np)} kmol`, 28 + Math.max(np * unit * scale, 4), y + 69, { size: 13 });
      text(ctx, "m³ と kmol、kg を組み合わせると 1000 倍がそろって消える", 20, y + 110, { size: 12, color: COLORS.muted });
    }

    function drawFert() {
      text(ctx, "同じ質量の肥料に含まれる窒素の割合", 20, 60, { size: 15, bold: true });
      const x0 = 190,
        bw = 260;
      const rows = st.fert.includes(st.fp) ? st.fert : [...st.fert, st.fp];
      const sorted = rows.map((k) => [k, fN(k) / fM(k)]);
      const maxK = sorted.reduce((a, b) => (b[1] > a[1] ? b : a))[0];
      const minK = sorted.reduce((a, b) => (b[1] < a[1] ? b : a))[0];
      sorted.forEach(([k, fr], i) => {
        const y = 86 + i * 40;
        const f = FERT[k];
        text(ctx, f.f, 20, y + 18, { size: 14, bold: k === st.fp });
        ctx.fillStyle = k === st.fp ? COLORS.orange : "#b9d3c6";
        ctx.fillRect(x0, y + 4, fr * bw * 2, 20);
        text(ctx, `${(fr * 100).toFixed(1)} %`, x0 + fr * bw * 2 + 8, y + 19, { size: 13 });
        const tag = k === maxK ? "最も大きい" : k === minK ? "最も小さい" : "";
        if (tag) text(ctx, tag, x0 + fr * bw * 2 + 70, y + 19, { size: 12, bold: true, color: k === maxK ? COLORS.green : COLORS.blue });
      });
      // 計算
      const k = st.fp,
        f = FERT[k],
        M = fM(k),
        mN = fN(k);
      const y = 86 + rows.length * 40 + 30;
      const show = (e) => (e === "H" ? "1.0" : String(AM[e]));
      const expr = f.comp.map(([e, n]) => `${show(e)}${n > 1 ? `×${n}` : ""}`).join(" ＋ ");
      text(ctx, `${f.name} ${f.f}`, 20, y, { size: 15, bold: true, color: COLORS.purple });
      text(ctx, `式量 ＝ ${expr} ＝ ${r2(M)}`, 20, y + 28, { size: 14 });
      text(ctx, `1 mol 中の N は ${mN / AM.N} mol ＝ ${mN} g　→　N の割合 ${mN}/${r2(M)}`, 20, y + 54, { size: 14 });
      const need = (st.mN * M) / mN;
      text(ctx, `N ${st.mN.toFixed(1)} kg に必要な量：${st.mN.toFixed(1)} × ${r2(M)}/${mN} ＝ ${need.toPrecision(2)} kg`, 20, y + 86, {
        size: 17,
        bold: true,
        color: COLORS.red,
      });
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      if (pd.tag) text(ctx, pd.tag, 14, 22, { size: 13, bold: true, color: COLORS.purple });
      if (st.scene === "ox") drawOx();
      else if (st.scene === "gas") drawGas();
      else drawFert();
    }
  },
};
