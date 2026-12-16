// 加熱による質量変化：硫酸銅(II)の水和物・炭酸水素ナトリウム（混合物も）・銅やマグネシウムの酸化
import { createCanvas, controls, slider, select, button, note, loop, text, axes, plotLine, COLORS } from "./lib.js";

const smooth = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
// 温度 T で、[t0, t1] の変化がどこまで進んだか（0〜1）
const prog = (T, [t0, t1]) => smooth((T - t0) / (t1 - t0));

// 段階的に変わる「1 mol あたりの質量」
export const CUSO4_STEPS = [
  { M: 250, y: 5, at: null },
  { M: 214, y: 3, at: [85, 105] },
  { M: 178, y: 1, at: [115, 135] },
  { M: 160, y: 0, at: [240, 270] },
];
export function cuso4M(T) {
  let M = 250;
  for (let i = 1; i < CUSO4_STEPS.length; i++) M -= (CUSO4_STEPS[i - 1].M - CUSO4_STEPS[i].M) * prog(T, CUSO4_STEPS[i].at);
  return M;
}
const NAHCO3_AT = [120, 170];
const OX_AT = [250, 350];
export const fNaHCO3 = (T) => 1 - (62 / 168) * prog(T, NAHCO3_AT); // NaHCO₃ 1 g が T℃ で何 g になるか
export const fCu = (T) => 1 + (16 / 64) * prog(T, OX_AT); // Cu 64 → CuO 80
export const fMg = (T) => 1 + (16 / 24) * prog(T, OX_AT); // Mg 24 → MgO 40

export const SAMPLES = {
  cuso4: { label: "硫酸銅(II)五水和物 CuSO₄・5H₂O", done: 270 },
  nahco3: { label: "炭酸水素ナトリウム NaHCO₃", done: 170 },
  mix: { label: "NaHCO₃ と変化しない物質の混合物", done: 170 },
  cu: { label: "銅 Cu（空気中で加熱）", done: 350 },
  mg: { label: "マグネシウム Mg（空気中で加熱）", done: 350 },
  mgcu: { label: "Mg と Cu の混合物（空気中で加熱）", done: 350 },
};
const OTHERS = { na2co3: "炭酸ナトリウム Na₂CO₃", nacl: "塩化ナトリウム NaCl" };
const OTHER_SHORT = { na2co3: "Na₂CO₃", nacl: "NaCl" };

// T℃ でのるつぼの中の質量
export function massAt(st, T) {
  switch (st.key) {
    case "cuso4":
      return (st.m0 / 250) * cuso4M(T);
    case "nahco3":
      return st.m0 * fNaHCO3(T);
    case "mix":
      return st.total - st.a + st.a * fNaHCO3(T);
    case "cu":
      return st.m0 * fCu(T);
    case "mg":
      return st.m0 * fMg(T);
    default:
      return st.a * fMg(T) + (st.total - st.a) * fCu(T);
  }
}
const startMass = (st) => (st.key === "mix" || st.key === "mgcu" ? st.total : st.m0);

const SCENES = {
  "heating-01": [
    { label: "問1 CuSO₄・xH₂O 5.00 g が 3.20 g で一定", key: "cuso4", m0: 5, hideX: true, T: 400 },
    { label: "問2 温度を上げていくときの質量（▶ で加熱）", key: "cuso4", m0: 5, hideX: true, T: 20 },
    { label: "問3 NaHCO₃ と Na₂CO₃ の混合物 10.0 g → 8.45 g", key: "mix", other: "na2co3", total: 10, a: 4.2, T: 400 },
  ],
  "heating-01-p": [
    { label: "問1 約150℃ で 3.56 g（CuSO₄・yH₂O）", key: "cuso4", m0: 5, hideX: false, T: 160 },
    { label: "問2 白色になった固体に水をたらす", key: "cuso4", m0: 5, hideX: false, T: 400 },
    { label: "問3 NaHCO₃ と NaCl の混合物 8.00 g → 6.14 g", key: "mix", other: "nacl", total: 8, a: 5.04, T: 400 },
  ],
  "combustion-01": [
    { label: "問1 Mg 3.0 g を空気中で加熱", key: "mg", m0: 3, T: 400 },
    { label: "問2 Mg と Cu の混合物 2.0 g → 3.0 g", key: "mgcu", total: 2, a: 1.2, T: 400 },
  ],
  "combustion-01-p": [
    { label: "問1 Cu 2.4 g を空気中で加熱", key: "cu", m0: 2.4, T: 400 },
    { label: "問2 Mg と Cu の混合物 4.0 g → 5.5 g", key: "mgcu", total: 4, a: 1.2, T: 400 },
  ],
};
export const PRESETS = Object.keys(SCENES);

const p3 = (v) => Number(v).toPrecision(3);
const p2 = (v) => Number(v).toPrecision(2);
const mix = (c1, c2, t) => {
  const a = [1, 3, 5].map((i) => parseInt(c1.slice(i, i + 2), 16));
  const b = [1, 3, 5].map((i) => parseInt(c2.slice(i, i + 2), 16));
  return `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(",")})`;
};
function niceStep(v) {
  const e = Math.pow(10, Math.floor(Math.log10(v)));
  for (const k of [1, 2, 2.5, 5, 10]) if (k * e >= v) return k * e;
  return 10 * e;
}

export default {
  mount(root, { preset } = {}) {
    const { ctx, W, H } = createCanvas(root, 760, 490, "加熱したときのるつぼの中の質量の変化と、物質量による計算");
    const scenes = SCENES[preset] || null;
    const st = { key: "cuso4", m0: 2.5, total: 10, a: 4, other: "na2co3", hideX: false, T: 20, wet: false, scene: 0 };
    const ui = controls(root);
    if (scenes)
      select(ui, {
        label: "問題の場面",
        value: "0",
        options: scenes.map((s, i) => ({ value: String(i), label: s.label })),
        onChange: (v) => applyScene(Number(v)),
      });
    const keySel = select(ui, {
      label: "加熱する物質",
      value: st.key,
      options: Object.entries(SAMPLES).map(([value, s]) => ({ value, label: s.label })),
      onChange: (v) => {
        st.key = v;
        st.hideX = false;
        st.wet = false;
        if (v === "mix" || v === "mgcu") st.a = Math.min(st.a, st.total);
        build();
      },
    });
    const holder = document.createElement("div");
    holder.className = "sim-controls-inner";
    ui.appendChild(holder);

    const ui2 = controls(root);
    const tSl = slider(ui2, {
      label: "温度（目安）",
      min: 20,
      max: 400,
      step: 1,
      value: st.T,
      format: (v) => `${Math.round(v)} ℃`,
      onInput: (v) => {
        st.T = v;
        if (st.T < 270) st.wet = false;
      },
    });
    button(
      ui2,
      "はじめから",
      () => {
        st.T = 20;
        st.wet = false;
        tSl.value = 20;
      },
      false,
    );

    note(
      root,
      "温度は目安。CuSO₄・5H₂O（式量250）は加熱すると水和水を段階的に失い、CuSO₄・3H₂O（214）、CuSO₄・H₂O（178）を経て、白色の CuSO₄（160）になる。加熱しても CuSO₄ の物質量は変わらない。NaHCO₃ は 2NaHCO₃ → Na₂CO₃ ＋ H₂O ＋ CO₂ と分解し、NaHCO₃ 168 g（2 mol）につき 62 g 減る。Na₂CO₃ や NaCl はこの温度では変化しない。Cu と Mg は空気中の酸素と結びつくので質量が増える（2Cu ＋ O₂ → 2CuO、2Mg ＋ O₂ → 2MgO）。原子量は H 1.0、C 12、O 16、Na 23、Mg 24、S 32、Cu 64。",
    );

    function applyScene(i) {
      const s = scenes[i];
      Object.assign(st, { hideX: false, wet: false }, s, { scene: i });
      keySel.value = st.key;
      tSl.value = st.T;
      build();
    }

    function build() {
      holder.innerHTML = "";
      const k = st.key;
      const oxide = k === "cu" || k === "mg" || k === "mgcu";
      const step = oxide ? 0.1 : 0.01;
      const fmt = (v) => `${oxide ? v.toFixed(1) : v.toFixed(2)} g`;
      if (k === "mix") {
        select(holder, {
          label: "混ぜてある物質",
          value: st.other,
          options: Object.entries(OTHERS).map(([value, label]) => ({ value, label })),
          onChange: (v) => (st.other = v),
        });
      }
      if (k === "mix" || k === "mgcu") {
        let aSl;
        slider(holder, {
          label: "混合物の質量",
          min: 1,
          max: 20,
          step,
          value: st.total,
          format: fmt,
          onInput: (v) => {
            st.total = v;
            st.a = Math.min(st.a, v);
            aSl.input.max = v;
            aSl.value = st.a;
          },
        });
        aSl = slider(holder, {
          label: k === "mix" ? "そのうち NaHCO₃" : "そのうち Mg",
          min: 0,
          max: st.total,
          step,
          value: st.a,
          format: fmt,
          onInput: (v) => (st.a = Math.min(v, st.total)),
        });
      } else {
        slider(holder, { label: "はじめの質量", min: 0.5, max: 10, step, value: st.m0, format: fmt, onInput: (v) => (st.m0 = v) });
      }
      if (k === "cuso4") {
        const sel = select(holder, {
          label: "水和水の数 x",
          value: st.hideX ? "hide" : "show",
          options: [
            { value: "show", label: "5（CuSO₄・5H₂O と書く）" },
            { value: "hide", label: "伏せる（CuSO₄・xH₂O）" },
          ],
          onChange: (v) => (st.hideX = v === "hide"),
        });
        sel.value = st.hideX ? "hide" : "show";
        button(holder, "白色の固体に水をたらす", () => {
          if (st.T >= 270) st.wet = true;
        });
      }
    }

    if (scenes) applyScene(0);
    else build();

    const anim = loop(root, (dt) => {
      if (dt && st.T < 400) {
        st.T = Math.min(400, st.T + dt * 40);
        tSl.value = st.T;
      }
      draw();
    });

    function draw() {
      ctx.clearRect(0, 0, W, H);
      const k = st.key;
      const T = st.T;
      const m = massAt(st, T);
      const mS = startMass(st);
      const mE = massAt(st, 400);
      const done = T >= SAMPLES[k].done;
      const oxide = k === "cu" || k === "mg" || k === "mgcu";
      const f = oxide ? p2 : p3;
      if (scenes) {
        const lab = preset.endsWith("-p") ? "問題演習の条件" : "授業用の条件";
        text(ctx, `${lab}：${scenes[st.scene].label}`, 20, 22, { size: 13, bold: true, color: COLORS.green });
      }

      // ---- るつぼとバーナー ----
      let color = "#f4f4f0";
      let name = "";
      if (k === "cuso4") {
        const M = cuso4M(T);
        const t = (250 - M) / 90;
        color = st.wet ? "#3f86d6" : mix("#3f86d6", "#f2f2ee", Math.pow(t, 0.8));
        if (st.wet) name = "水をたらした → 青色にもどった";
        else if (M > 249.5) name = st.hideX ? "CuSO₄・xH₂O（青色）" : "CuSO₄・5H₂O（青色）";
        else if (Math.abs(M - 214) < 0.5) name = st.hideX ? "水和水の一部を失った" : "CuSO₄・3H₂O";
        else if (Math.abs(M - 178) < 0.5) name = st.hideX ? "水和水の一部を失った" : "CuSO₄・H₂O（うすい青色）";
        else if (M < 160.5) name = "CuSO₄（無水物・白色）";
        else name = "水和水が出ていく途中";
      } else if (k === "nahco3" || k === "mix") {
        const t = prog(T, NAHCO3_AT);
        if (k === "nahco3") name = t < 0.01 ? "NaHCO₃" : t > 0.99 ? "Na₂CO₃" : "NaHCO₃ が分解している途中";
        else
          name =
            t < 0.01 ? `NaHCO₃ ＋ ${OTHER_SHORT[st.other]}` : t > 0.99 ? `Na₂CO₃ ＋ ${OTHER_SHORT[st.other]}` : "NaHCO₃ が分解している途中";
        if (k === "mix" && st.other === "na2co3" && t > 0.99) name = "Na₂CO₃ だけ";
      } else {
        const t = prog(T, OX_AT);
        if (k === "cu") {
          color = mix("#c46a3a", "#2b2b2b", t);
          name = t < 0.01 ? "Cu（赤色）" : t > 0.99 ? "CuO（黒色）" : "Cu が酸素と結びつく途中";
        } else if (k === "mg") {
          color = mix("#a9adb3", "#fbfbf8", t);
          name = t < 0.01 ? "Mg（銀白色）" : t > 0.99 ? "MgO（白色）" : "Mg が酸素と結びつく途中";
        } else {
          color = mix("#b08a6a", "#555555", t);
          name = t < 0.01 ? "Mg ＋ Cu" : t > 0.99 ? "MgO ＋ CuO" : "酸素と結びつく途中";
        }
      }
      const cx = 110;
      ctx.fillStyle = "#e9e4da";
      ctx.beginPath();
      ctx.moveTo(cx - 70, 110);
      ctx.lineTo(cx + 70, 110);
      ctx.lineTo(cx + 50, 190);
      ctx.lineTo(cx - 50, 190);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 2;
      ctx.stroke();
      const hMax = Math.max(mS, mE);
      const h = 60 * (m / hMax);
      ctx.fillStyle = color;
      ctx.fillRect(cx - 44, 186 - h, 88, h);
      ctx.strokeStyle = COLORS.muted;
      ctx.lineWidth = 1;
      ctx.strokeRect(cx - 44, 186 - h, 88, h);
      if (T > 25) {
        ctx.fillStyle = COLORS.orange;
        for (let i = 0; i < 3; i++) {
          const x = cx - 20 + i * 20;
          ctx.beginPath();
          ctx.moveTo(x - 8, 250);
          ctx.quadraticCurveTo(x - 12, 225 - 8 * Math.sin(T / 5 + i), x, 205);
          ctx.quadraticCurveTo(x + 10, 225, x + 6, 250);
          ctx.fill();
        }
      }
      ctx.fillStyle = "#555";
      ctx.fillRect(cx - 25, 250, 50, 50);
      // 出ていく気体・結びつく酸素（変化している間だけ）
      const changing = Math.abs(massAt(st, T + 3) - massAt(st, T - 3)) > 1e-4;
      if (changing) {
        const gas = k === "cuso4" ? ["H₂O", "H₂O", "H₂O"] : oxide ? ["O₂", "O₂", "O₂"] : ["H₂O", "CO₂", "CO₂"];
        gas.forEach((g, i) => {
          const y = oxide ? 64 + ((T * 2 + i * 13) % 30) : 94 - ((T * 2 + i * 13) % 30);
          text(ctx, g, cx - 40 + i * 40, y, { size: 12, color: oxide ? COLORS.red : COLORS.blue, align: "center", bold: true });
        });
        text(ctx, oxide ? "↓ 酸素と結びつく" : "↑ 出ていく", cx, 50, {
          size: 12,
          color: oxide ? COLORS.red : COLORS.blue,
          align: "center",
        });
      }
      text(ctx, `${Math.round(T)} ℃`, cx + 82, 160, { size: 16, bold: true });
      text(ctx, name, 20, 330, { size: 14, bold: true });
      text(ctx, `るつぼの中：${f(m)} g`, 20, 354, { size: 14, bold: true, color: m < mS ? COLORS.blue : m > mS ? COLORS.red : COLORS.ink });

      // ---- 温度と質量のグラフ ----
      const box = { x: 290, y: 60, w: 220, h: 220 };
      const top = Math.max(mS, mE) * 1.1;
      const stp = niceStep(top / 4);
      const yMax = Math.ceil(top / stp) * stp;
      const yTicks = [];
      for (let v = 0; v <= yMax + 1e-9; v += stp) yTicks.push(Number(v.toFixed(3)));
      const a = axes(ctx, box, {
        xMin: 0,
        xMax: 400,
        yMin: 0,
        yMax,
        xLabel: "温度（℃）",
        yLabel: "るつぼの中の質量（g）",
        xTicks: [0, 100, 200, 300, 400],
        yTicks,
      });
      const pts = [];
      for (let t = 20; t <= T; t += 2) pts.push([t, massAt(st, t)]);
      pts.push([T, m]);
      plotLine(ctx, pts, a.px, a.py, { color: oxide ? COLORS.red : COLORS.blue });
      ctx.fillStyle = COLORS.orange;
      ctx.beginPath();
      ctx.arc(a.px(T), a.py(m), 5, 0, Math.PI * 2);
      ctx.fill();
      // はじめの質量の点線
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = COLORS.muted;
      ctx.beginPath();
      ctx.moveTo(box.x, a.py(mS));
      ctx.lineTo(box.x + box.w, a.py(mS));
      ctx.stroke();
      ctx.setLineDash([]);

      // ---- 右側：段階の表／混合物のグラフ ----
      if (k === "cuso4") drawCuTable(m);
      if (k === "mix" || k === "mgcu") drawMixGraph(m, done);

      // ---- 計算 ----
      ctx.strokeStyle = COLORS.line;
      ctx.beginPath();
      ctx.moveTo(20, 374);
      ctx.lineTo(W - 20, 374);
      ctx.stroke();
      const L = calcLines(m, mS, done);
      L.forEach((l, i) => text(ctx, l.s, 20, 396 + i * 22, { size: 14, color: l.c || COLORS.ink, bold: !!l.b }));
    }

    function drawCuTable(m) {
      const n = st.m0 / 250;
      const x0 = 540;
      text(ctx, st.hideX ? "水和水の数 x は伏せている" : `CuSO₄ は ${p3(n)} mol`, x0, 64, { size: 12, color: COLORS.muted });
      if (!st.hideX) text(ctx, "（加熱しても変わらない）", x0, 80, { size: 12, color: COLORS.muted });
      if (st.hideX) {
        text(ctx, "「水和水の数 x」を 5 にすると", x0, 96, { size: 12, color: COLORS.muted });
        text(ctx, "段階ごとの質量の表が出る", x0, 114, { size: 12, color: COLORS.muted });
        return;
      }
      text(ctx, "固体", x0, 98, { size: 12, color: COLORS.muted, bold: true });
      text(ctx, "式量", x0 + 112, 98, { size: 12, color: COLORS.muted, bold: true, align: "right" });
      text(ctx, "質量", x0 + 190, 98, { size: 12, color: COLORS.muted, bold: true, align: "right" });
      CUSO4_STEPS.forEach((s, i) => {
        const y = 124 + i * 26;
        const mm = n * s.M;
        const on = Math.abs(mm - m) < 0.005;
        if (on) {
          ctx.fillStyle = "#fdf1d8";
          ctx.fillRect(x0 - 6, y - 17, 206, 24);
        }
        const nm = s.y === 0 ? "CuSO₄" : s.y === 1 ? "CuSO₄・H₂O" : `CuSO₄・${s.y}H₂O`;
        text(ctx, nm, x0, y, { size: 13, bold: on });
        text(ctx, String(s.M), x0 + 112, y, { size: 13, align: "right", bold: on });
        text(ctx, `${p3(mm)} g`, x0 + 190, y, { size: 13, align: "right", bold: on, color: on ? COLORS.red : COLORS.ink });
      });
      text(ctx, "式量 ＝ 160 ＋ 18 ×（水和水の数）", x0, 240, { size: 12, color: COLORS.muted });
      text(ctx, "質量 ＝ 物質量 × 式量", x0, 258, { size: 12, color: COLORS.muted });
    }

    // 混合物：「NaHCO₃（または Mg）の質量」と「加熱後の質量」の関係
    function drawMixGraph(m, done) {
      const k = st.key;
      const box = { x: 580, y: 76, w: 150, h: 180 };
      const after = (x) => (k === "mix" ? st.total - (62 / 168) * x : x * (40 / 24) + (st.total - x) * (80 / 64));
      const y1 = after(0);
      const y2 = after(st.total);
      const lo = Math.min(y1, y2, st.total);
      const hi = Math.max(y1, y2, st.total);
      const pad = (hi - lo) * 0.25 || 0.5;
      const yMin = Math.max(0, lo - pad);
      const yMax = hi + pad;
      const px = (v) => box.x + (v / st.total) * box.w;
      const py = (v) => box.y + box.h - ((v - yMin) / (yMax - yMin)) * box.h;
      const fm = k === "mix" ? p3 : p2;
      text(ctx, "加熱後の質量（g）", box.x - 30, box.y - 10, { size: 12, color: COLORS.muted });
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(box.x, box.y);
      ctx.lineTo(box.x, box.y + box.h);
      ctx.lineTo(box.x + box.w, box.y + box.h);
      ctx.stroke();
      text(ctx, "0", box.x, box.y + box.h + 14, { size: 12, color: COLORS.muted, align: "center" });
      text(ctx, fm(st.total), box.x + box.w, box.y + box.h + 14, { size: 12, color: COLORS.muted, align: "center" });
      text(ctx, k === "mix" ? "NaHCO₃ の質量（g）" : "Mg の質量（g）", box.x + box.w, box.y + box.h + 30, {
        size: 12,
        color: COLORS.muted,
        align: "right",
      });
      text(ctx, fm(y1), box.x - 6, py(y1), { size: 12, color: COLORS.muted, align: "right", base: "middle" });
      text(ctx, fm(y2), box.x + box.w + 4, py(y2) + (y2 > y1 ? -10 : 10), {
        size: 12,
        color: COLORS.muted,
        align: "right",
        base: "middle",
      });
      plotLine(
        ctx,
        [
          [0, y1],
          [st.total, y2],
        ],
        px,
        py,
        { color: k === "mix" ? COLORS.blue : COLORS.red, width: 2 },
      );
      if (!done) {
        text(ctx, "十分に加熱すると", box.x + 4, box.y + box.h + 50, { size: 12, color: COLORS.muted });
        text(ctx, "交点が出る", box.x + 4, box.y + box.h + 66, { size: 12, color: COLORS.muted });
        return;
      }
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = COLORS.orange;
      ctx.beginPath();
      ctx.moveTo(box.x, py(m));
      ctx.lineTo(px(st.a), py(m));
      ctx.lineTo(px(st.a), box.y + box.h);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = COLORS.orange;
      ctx.beginPath();
      ctx.arc(px(st.a), py(m), 5, 0, Math.PI * 2);
      ctx.fill();
      text(ctx, `加熱後 ${fm(m)} g → ${k === "mix" ? "NaHCO₃" : "Mg"} ${fm(st.a)} g`, box.x - 30, box.y + box.h + 50, {
        size: 12,
        color: COLORS.orange,
        bold: true,
      });
    }

    function calcLines(m, mS, done) {
      const k = st.key;
      const out = [];
      const wait = { s: "質量が一定になるまで加熱すると、物質量の比から計算できる（▶ で加熱）", c: COLORS.muted };
      if (k === "cuso4") {
        const n = st.m0 / 250;
        if (st.hideX) {
          if (!done)
            return [
              { s: `いまの固体 ${p3(m)} g（まだ水和水が残っている）`, c: COLORS.muted },
              { s: "白色になって質量が一定になるまで加熱しよう（▶ で加熱）", c: COLORS.muted },
            ];
          const nw = (mS - m) / 18;
          const nc = m / 160;
          out.push({ s: `残った ${p3(m)} g は CuSO₄（式量 160）：${p3(m)} ÷ 160 ＝ ${p3(nc)} mol` });
          out.push({ s: `失われた水：${p3(mS)} − ${p3(m)} ＝ ${p3(mS - m)} g → ${p3(mS - m)} ÷ 18 ＝ ${p3(nw)} mol` });
          out.push({
            s: `x ＝ ${p3(nw)} ÷ ${p3(nc)} ＝ ${(nw / nc).toFixed(1)}（水和水は ${Math.round(nw / nc)} 個）`,
            c: COLORS.red,
            b: true,
          });
        } else {
          const M = m / n;
          const y = (M - 160) / 18;
          out.push({ s: `はじめ：CuSO₄・5H₂O（式量 250）${p3(st.m0)} g ÷ 250 ＝ ${p3(n)} mol（CuSO₄ の物質量は変わらない）` });
          out.push({ s: `いまの固体 1 mol あたりの質量：${p3(m)} ÷ ${p3(n)} ＝ ${M.toFixed(0)} g/mol` });
          const near = Math.abs(y - Math.round(y)) < 0.02;
          out.push({
            s: `160 ＋ 18y ＝ ${M.toFixed(0)} → y ＝ ${y.toFixed(1)}${near ? `（CuSO₄・${Math.round(y) === 1 ? "" : Math.round(y)}H₂O）` : "（変わる途中：2つの水和物がまざっている）"}`.replace(
              "CuSO₄・0H₂O",
              "CuSO₄",
            ),
            c: COLORS.red,
            b: true,
          });
          if (st.wet) out.push({ s: "白色の CuSO₄ は水を吸って青色の CuSO₄・5H₂O にもどる → 水の検出に使える", c: COLORS.blue, b: true });
          else if (done) out.push({ s: "白色の CuSO₄ に水をたらすとどうなる？（ボタンで試す）", c: COLORS.muted });
        }
        return out;
      }
      if (k === "nahco3" || k === "mix") {
        const d = mS - m;
        if (d < 1e-6) return [wait];
        const n = (2 * d) / 62;
        out.push({ s: `減少した質量 ＝ ${p3(mS)} − ${p3(m)} ＝ ${p3(d)} g（H₂O と CO₂ が出ていった）${done ? "" : "（まだ途中）"}` });
        out.push({ s: "2NaHCO₃（84 × 2 ＝ 168 g）が分解すると、H₂O 18 g ＋ CO₂ 44 g ＝ 62 g 減る" });
        out.push({ s: `分解した NaHCO₃：2 × ${p3(d)} ÷ 62 ＝ ${p3(n)} mol → ${p3(n)} × 84 ＝ ${p3(n * 84)} g`, c: COLORS.red, b: true });
        if (k === "mix")
          out.push({ s: `質量の割合：${p3(n * 84)} ÷ ${p3(mS)} × 100 ＝ ${((n * 84 * 100) / mS).toFixed(0)} %`, c: COLORS.red, b: true });
        return out;
      }
      if (k === "cu" || k === "mg") {
        const [sym, A, ox, Mo] = k === "cu" ? ["Cu", 64, "CuO", 80] : ["Mg", 24, "MgO", 40];
        const n = st.m0 / A;
        out.push({ s: `2${sym} ＋ O₂ → 2${ox} より、${sym} と O（${ox}）の物質量は等しい` });
        out.push({ s: `${sym} ${p2(st.m0)} g ＝ ${p2(st.m0)} ÷ ${A} ＝ ${p3(n)} mol` });
        out.push({
          s: `結びつく O：${p3(n)} × 16 ＝ ${p2(n * 16)} g　　${ox}（式量 ${Mo}）：${p3(n)} × ${Mo} ＝ ${p2(n * Mo)} g`,
          c: COLORS.red,
          b: true,
        });
        if (!done) out.push({ s: `いまは ${p2(m - st.m0)} g 増えたところ（まだ途中）`, c: COLORS.muted });
        return out;
      }
      // Mg と Cu の混合物
      const mg = st.a;
      const cu = st.total - st.a;
      out.push({ s: `Mg を a g とすると Cu は (${p2(st.total)} − a) g。MgO ＝ a × 40/24、CuO ＝ (${p2(st.total)} − a) × 80/64` });
      out.push({
        s: `a ＝ ${p2(mg)} のとき：${p2(mg)} × 40/24 ＋ ${p2(cu)} × 80/64 ＝ ${p2((mg * 40) / 24)} ＋ ${p2(cu * 1.25)} ＝ ${p2((mg * 40) / 24 + cu * 1.25)} g`,
      });
      out.push({ s: `→ 混合物の中は Mg ${p2(mg)} g、Cu ${p2(cu)} g`, c: COLORS.red, b: true });
      if (!done) out.push({ s: "まだ酸素と結びつく途中。十分に加熱した質量で式を立てる", c: COLORS.muted });
      return out;
    }

    return { destroy: () => anim.stop() };
  },
};
