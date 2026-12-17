// 元素分析：有機化合物を完全燃焼させ、吸収管の質量の増加から C・H・O の質量 → 組成式 → 分子式 → 消費した O₂ をたどる
import { createCanvas, controls, slider, select, button, note, loop, text, arrow, roundRect, COLORS } from "./lib.js";

// 化合物（C・H・O の数）
export const COMPOUNDS = {
  ch4: { name: "メタン", c: 1, h: 4, o: 0 },
  c2h4: { name: "エチレン（エテン）", c: 2, h: 4, o: 0 },
  c2h6: { name: "エタン", c: 2, h: 6, o: 0 },
  c3h8: { name: "プロパン", c: 3, h: 8, o: 0 },
  c2h6o: { name: "エタノール", c: 2, h: 6, o: 1 },
  c2h4o2: { name: "酢酸", c: 2, h: 4, o: 2 },
  c3h8o: { name: "1-プロパノール", c: 3, h: 8, o: 1 },
};
const AW = { C: 12, H: 1.0, O: 16 };
export const molarMass = (d) => AW.C * d.c + AW.H * d.h + AW.O * d.o;

const SUB = "₀₁₂₃₄₅₆₇₈₉";
const sub = (n) => (n === 1 ? "" : [...String(n)].map((c) => SUB[Number(c)]).join(""));
export const formula = (d) => `C${sub(d.c)}H${sub(d.h)}${d.o ? `O${sub(d.o)}` : ""}`;
const gcd = (a, b) => (b ? gcd(b, a % b) : a);
const coef = (n) => (n === 1 ? "" : String(n));

// 完全燃焼の式の係数（いちばん小さい整数）
export function combustion(d) {
  // CcHhOo ＋ (c ＋ h/4 − o/2) O₂ → c CO₂ ＋ h/2 H₂O を 4 倍して約分
  const k = [4, 4 * d.c + d.h - 2 * d.o, 4 * d.c, 2 * d.h];
  const g = k.reduce((a, b) => gcd(a, b));
  return k.map((v) => v / g);
}

const SCENES = {
  "combustion-01": [{ label: "問3・4 化合物 X 0.30 g → CO₂ 0.88 g・H₂O 0.54 g（分子量 30）", key: "x", xKey: "c2h6", m: 0.3, rev: false }],
  "combustion-01-p": [
    { label: "問3・5 化合物 X 0.92 g → CO₂ 1.76 g・H₂O 1.08 g（分子量 46）", key: "x", xKey: "c2h6o", m: 0.92, rev: false },
    { label: "問4 吸収管の順を逆にすると", key: "x", xKey: "c2h6o", m: 0.92, rev: true },
  ],
};
export const PRESETS = Object.keys(SCENES);

const g2 = (v) => (Math.abs(v) < 1e-9 ? "0" : Math.abs(v) < 0.1 ? v.toFixed(3) : v.toFixed(2)); // 質量
const n2 = (v) => (v === 0 ? "0" : v.toPrecision(2)); // 物質量
const NSTEP = 6;

export default {
  mount(root, { preset } = {}) {
    const { ctx, W, H } = createCanvas(root, 760, 500, "有機化合物の燃焼と吸収管による元素分析の手順");
    const scenes = SCENES[preset] || null;
    const st = { key: "c2h6", xKey: "c2h6", m: 0.3, rev: false, step: 1, scene: 0 };
    const ui = controls(root);
    if (scenes)
      select(ui, {
        label: "問題の場面",
        value: "0",
        options: scenes.map((s, i) => ({ value: String(i), label: s.label })),
        onChange: (v) => applyScene(Number(v)),
      });
    const opts = Object.entries(COMPOUNDS).map(([value, d]) => ({ value, label: `${formula(d)}（${d.name}）` }));
    if (scenes) opts.unshift({ value: "x", label: "問題の化合物 X（式は伏せる）" });
    const keySel = select(ui, {
      label: "燃やす化合物",
      value: scenes ? "x" : st.key,
      options: opts,
      onChange: (v) => {
        st.key = v;
        st.step = 1;
      },
    });
    const mSl = slider(ui, {
      label: "試料の質量",
      min: 0.1,
      max: 2,
      step: 0.01,
      value: st.m,
      format: (v) => `${v.toFixed(2)} g`,
      onInput: (v) => (st.m = v),
    });
    const revSel = select(ui, {
      label: "吸収管の順",
      value: "ok",
      options: [
        { value: "ok", label: "塩化カルシウム管 → ソーダ石灰管" },
        { value: "rev", label: "ソーダ石灰管 → 塩化カルシウム管（逆）" },
      ],
      onChange: (v) => ((st.rev = v === "rev"), (st.step = 1)),
    });
    const ui2 = controls(root);
    button(ui2, "← 前へ", () => (st.step = Math.max(1, st.step - 1)));
    button(ui2, "次へ →", () => (st.step = Math.min(NSTEP, st.step + 1)), false);
    note(
      root,
      "試料を乾いた O₂ の中で完全燃焼させ、生じた H₂O を塩化カルシウム管に、CO₂ をソーダ石灰管に吸収させる。ソーダ石灰は CO₂ と H₂O の両方を吸収するので、塩化カルシウム管を先にする。吸収管の質量の増加から、C ＝ CO₂ × 12/44、H ＝ H₂O × 2.0/18、O ＝ 試料 − C − H と求める。燃焼に使った O₂ の O もふくまれるので、O は引き算で出す。原子量 H 1.0、C 12、O 16。気体の体積は 0℃・1.013×10⁵ Pa で 22.4 L/mol。",
    );

    function applyScene(i) {
      Object.assign(st, scenes[i], { scene: i, step: 1 });
      keySel.value = st.key;
      mSl.value = st.m;
      revSel.value = st.rev ? "rev" : "ok";
    }
    if (scenes) applyScene(0);

    const anim = loop(root, () => draw());

    function draw() {
      ctx.clearRect(0, 0, W, H);
      const hidden = st.key === "x";
      const d = COMPOUNDS[hidden ? st.xKey : st.key];
      const M = molarMass(d);
      const n = st.m / M;
      const co2 = n * d.c * 44;
      const h2o = ((n * d.h) / 2) * 18;
      if (scenes) {
        const lab = preset.endsWith("-p") ? "問題演習の条件" : "授業用の条件";
        text(ctx, `${lab}：${scenes[st.scene].label}`, 20, 22, { size: 13, bold: true, color: COLORS.green });
      }
      drawApparatus(co2, h2o, hidden ? "化合物 X" : formula(d));

      // ---- 手順 ----
      ctx.strokeStyle = COLORS.line;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(20, 214);
      ctx.lineTo(W - 20, 214);
      ctx.stroke();
      text(ctx, `手順 ${st.step} / ${NSTEP}`, W - 20, 236, { size: 13, bold: true, color: COLORS.muted, align: "right" });

      const mC = co2 * (12 / 44);
      const mH = h2o * (2.0 / 18);
      const mO = Math.max(0, st.m - mC - mH);
      const nC = mC / 12;
      const nH = mH / 1.0;
      const nO = mO / 16;
      const g = [d.c, d.h, d.o].reduce((a, b) => gcd(a, b));
      const emp = { c: d.c / g, h: d.h / g, o: d.o / g };
      const Me = molarMass(emp);
      const [ka, ko, kc, kw] = combustion(d);
      const nO2 = n * (ko / ka);
      const steps = [];
      if (st.rev) {
        steps.push([
          { s: `① 燃焼：CO₂ ${g2(co2)} g と H₂O ${g2(h2o)} g が生じる` },
          { s: `ソーダ石灰管が CO₂ と H₂O の両方を吸収して ＋${g2(co2 + h2o)} g、塩化カルシウム管は ＋0 g`, c: COLORS.red },
          { s: "→ CO₂ と H₂O を別々に量れない。塩化カルシウム管（H₂O だけを吸収）を先にする", c: COLORS.red, b: true },
        ]);
      } else {
        steps.push([{ s: `① 燃焼：塩化カルシウム管が H₂O を ＋${g2(h2o)} g、ソーダ石灰管が CO₂ を ＋${g2(co2)} g 吸収` }]);
        steps.push([
          { s: `② C ＝ CO₂ × 12/44 ＝ ${g2(co2)} × 12/44 ＝ ${g2(mC)} g　　H ＝ H₂O × 2.0/18 ＝ ${g2(h2o)} × 2.0/18 ＝ ${g2(mH)} g` },
        ]);
        steps.push([
          {
            s: `③ O ＝ 試料 − C − H ＝ ${g2(st.m)} − ${g2(mC)} − ${g2(mH)} ＝ ${mO < 1e-6 ? "0（O をふくまない）" : `${g2(mO)} g`}`,
          },
        ]);
        const ratio = `${n2(nC)} ： ${n2(nH)}${d.o ? ` ： ${n2(nO)}` : ""}`;
        const simple = `${emp.c} ： ${emp.h}${d.o ? ` ： ${emp.o}` : ""}`;
        steps.push([
          { s: `④ 物質量の比 C：H${d.o ? "：O" : ""} ＝ ${g2(mC)}/12 ： ${g2(mH)}/1.0${d.o ? ` ： ${g2(mO)}/16` : ""} ＝ ${ratio}` },
          { s: `　 ＝ ${simple} → 組成式 ${formula(emp)}（式量 ${Me}）`, b: true },
        ]);
        steps.push([{ s: `⑤ 分子量 ${M} ÷ 式量 ${Me} ＝ ${M / Me} → 分子式 ${formula(d)}`, c: COLORS.red, b: true }]);
        steps.push([
          { s: `⑥ ${coef(ka)}${formula(d)} ＋ ${coef(ko)}O₂ → ${coef(kc)}CO₂ ＋ ${coef(kw)}H₂O` },
          {
            s: `X：${g2(st.m)} ÷ ${M} ＝ ${n2(n)} mol → O₂：${n2(n)} × ${ka === 1 ? ko : `${ko}/${ka}`} ＝ ${n2(nO2)} mol → ${n2(nO2)} × 22.4 ＝ ${(nO2 * 22.4).toFixed(3)} L`,
            c: COLORS.red,
            b: true,
          },
          {
            s: `（確かめ：生成物の O ${g2((co2 * 32) / 44 + (h2o * 16) / 18)} g − 試料の O ${g2(mO)} g ＝ ${g2(nO2 * 32)} g ＝ O₂ ${n2(nO2)} mol）`,
            c: COLORS.muted,
          },
        ]);
      }
      let y = 262;
      steps.forEach((lines, i) => {
        if (i >= st.step) return;
        const cur = i === st.step - 1;
        lines.forEach((l) => {
          text(ctx, l.s, 20, y, { size: 14, bold: cur || !!l.b, color: l.c || (cur ? COLORS.ink : COLORS.muted) });
          y += 24;
        });
        y += 4;
      });
      if (st.rev && st.step > 1) text(ctx, "（吸収管の順を正しくすると、先の手順に進める）", 20, y + 6, { size: 13, color: COLORS.muted });
    }

    function drawApparatus(co2, h2o, label) {
      const y = 110;
      // O₂ の入口
      arrow(ctx, 20, y, 66, y, { color: COLORS.blue });
      text(ctx, "乾いた O₂", 20, y - 26, { size: 12, color: COLORS.blue });
      // 燃焼管
      ctx.fillStyle = "#f3f8fb";
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 1.5;
      roundRect(ctx, 70, y - 16, 210, 32, 8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#e9e4da";
      ctx.fillRect(120, y + 2, 60, 10);
      ctx.strokeRect(120, y + 2, 60, 10);
      text(ctx, label, 150, y - 2, { size: 12, align: "center", bold: true });
      text(ctx, `${st.m.toFixed(2)} g`, 150, y + 34, { size: 12, align: "center", color: COLORS.muted });
      ctx.fillStyle = "#2b2b2b";
      ctx.fillRect(205, y - 6, 50, 14);
      text(ctx, "CuO", 230, y - 20, { size: 12, align: "center", color: COLORS.muted });
      // バーナー
      ctx.fillStyle = COLORS.orange;
      for (const x of [150, 230]) {
        ctx.beginPath();
        ctx.moveTo(x - 8, y + 76);
        ctx.quadraticCurveTo(x - 10, y + 56, x, y + 42);
        ctx.quadraticCurveTo(x + 10, y + 56, x + 8, y + 76);
        ctx.fill();
      }
      ctx.fillStyle = "#555";
      ctx.fillRect(130, y + 76, 120, 12);
      text(ctx, "燃焼管", 72, y + 34, { size: 12, color: COLORS.muted });

      // 吸収管 2 本
      const tubes = st.rev
        ? [
            { name: "ソーダ石灰管", fill: "#dfe7d8", gain: co2 + h2o, what: "CO₂ ＋ H₂O" },
            { name: "塩化カルシウム管", fill: "#f1efe6", gain: 0, what: "なし" },
          ]
        : [
            { name: "塩化カルシウム管", fill: "#f1efe6", gain: h2o, what: "H₂O" },
            { name: "ソーダ石灰管", fill: "#dfe7d8", gain: co2, what: "CO₂" },
          ];
      arrow(ctx, 282, y, 318, y, { color: COLORS.muted, width: 1.5 });
      tubes.forEach((t, i) => {
        const x = 322 + i * 160;
        ctx.fillStyle = t.fill;
        ctx.strokeStyle = COLORS.ink;
        ctx.lineWidth = 1.5;
        roundRect(ctx, x, y - 22, 120, 44, 10);
        ctx.fill();
        ctx.stroke();
        text(ctx, t.name, x + 60, y - 32, { size: 12, align: "center", bold: true });
        text(ctx, i === 0 ? "1 本目" : "2 本目", x + 60, y + 5, { size: 13, align: "center", color: COLORS.muted });
        const bad = st.rev;
        text(ctx, `＋${g2(t.gain)} g`, x + 60, y + 44, { size: 14, align: "center", bold: true, color: bad ? COLORS.red : COLORS.blue });
        text(ctx, `（${t.what}）`, x + 60, y + 62, { size: 12, align: "center", color: bad ? COLORS.red : COLORS.muted });
        if (i === 0) arrow(ctx, x + 122, y, x + 158, y, { color: COLORS.muted, width: 1.5 });
      });
      arrow(ctx, 644, y, 672, y, { color: COLORS.muted, width: 1.5 });
      text(ctx, "残りの O₂", 676, y + 4, { size: 12, color: COLORS.muted });
    }
    return { destroy: () => anim.stop() };
  },
};
