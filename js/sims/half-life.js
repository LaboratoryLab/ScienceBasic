// 放射性同位体の半減期：経過時間と残る量（1/2 ずつ減る）、原子核の陽子と中性子
import { createCanvas, controls, slider, select, note, loop, text, axes, plotLine, roundRect, rng, COLORS } from "./lib.js";

const SUPS = "⁰¹²³⁴⁵⁶⁷⁸⁹";
const supNum = (n) => [...String(n)].map((c) => SUPS[Number(c)]).join("");

// 放射性同位体と、比べる安定な同位体
export const NUCLIDES = {
  c14: {
    label: "炭素 ¹⁴C（半減期 5730 年）",
    sym: "C",
    z: 6,
    a: 14,
    stable: 12,
    T: 5730,
    unit: "年",
    amount: "生きている植物と比べた ¹⁴C の割合",
  },
  i131: { label: "ヨウ素 ¹³¹I（半減期 8 日）", sym: "I", z: 53, a: 131, stable: 127, T: 8, unit: "日", amount: "¹³¹I の量" },
  free: { label: "半減期を自分で決める", sym: "", z: 0, a: 0, stable: 0, T: 8, unit: "日", amount: "放射性同位体の量" },
};

const SCENES = {
  "half-life-01": [
    { label: "問1・2 木片の ¹⁴C が 1/8 になった", key: "c14", n: 3, m0: 100, T: 5730 },
    { label: "問3 1/16 になるまで 32 日かかった同位体", key: "free", n: 4, m0: 100, T: 8 },
  ],
  "half-life-01-p": [{ label: "問1・2 ¹³¹I 64 mg が 2.0 mg に減る", key: "i131", n: 5, m0: 64, T: 8 }],
};
export const PRESETS = Object.keys(SCENES);

const NMAX = 6; // 横軸は半減期の 6 回分まで

export default {
  mount(root, { preset } = {}) {
    const { ctx, W, H } = createCanvas(root, 760, 480, "放射性同位体の量が半減期ごとに半分になっていく様子とグラフ");
    const scenes = SCENES[preset] || null;
    const ui = controls(root);
    const st = { key: "c14", n: 0, m0: 100, T: 8, scene: 0 };
    if (scenes)
      select(ui, {
        label: "問題の場面",
        value: "0",
        options: scenes.map((s, i) => ({ value: String(i), label: s.label })),
        onChange: (v) => applyScene(Number(v)),
      });
    const keySel = select(ui, {
      label: "同位体",
      value: st.key,
      options: Object.entries(NUCLIDES).map(([value, d]) => ({ value, label: d.label })),
      onChange: (v) => {
        st.key = v;
        st.T = NUCLIDES[v].T;
        build();
      },
    });
    const holder = document.createElement("div");
    holder.className = "sim-controls-inner";
    ui.appendChild(holder);

    function applyScene(i) {
      st.scene = i;
      Object.assign(st, scenes[i], { scene: i });
      keySel.value = st.key;
      build();
    }
    function build() {
      holder.innerHTML = "";
      const d = NUCLIDES[st.key];
      if (st.key === "free")
        slider(holder, { label: "半減期", min: 1, max: 30, step: 1, value: st.T, format: (v) => `${v} 日`, onInput: (v) => (st.T = v) });
      slider(holder, {
        label: "経過時間（半減期の何回分か）",
        min: 0,
        max: NMAX,
        step: 0.1,
        value: st.n,
        format: (v) => `${v.toFixed(1)} 回分 ＝ ${Math.round(v * st.T * 10) / 10} ${d.unit}`,
        onInput: (v) => (st.n = v),
      });
      slider(holder, {
        label: "はじめの量",
        min: 1,
        max: 128,
        step: 1,
        value: st.m0,
        format: (v) => (st.key === "c14" ? `${v} （割合の基準）` : `${v} mg`),
        onInput: (v) => (st.m0 = v),
      });
    }
    if (scenes) applyScene(0);
    else build();

    note(
      root,
      "放射性同位体は放射線を出して別の原子に変わる（壊変）。量がはじめの半分になるまでの時間が<strong>半減期</strong>で、半減期ごとに 1/2、1/4、1/8 … と減る（残る割合 ＝ (1/2)<sup>経過時間÷半減期</sup>）。半減期は同位体の種類で決まり、<strong>温度や化合物かどうか、はじめの量によらない</strong>。半減期の2倍の時間がたっても 0 にはならず 1/4 が残る。同位体どうしは陽子の数（＝電子の数）が同じで中性子の数がちがい、化学的な性質はほぼ同じ。ダイヤモンドと黒鉛は同じ元素の単体どうし（<strong>同素体</strong>）で、同位体ではない。ます目の点は原子のつもりで、どの原子がいつ変わるかは偶然に決まる。",
    );
    const anim = loop(root, () => draw());

    // 64 個の点がどの順で壊変するか（偶然の順）
    const r = rng(7);
    const order = Array.from({ length: 64 }, (_, i) => [r(), i])
      .sort((a, b) => a[0] - b[0])
      .map(([, i]) => i);

    function draw() {
      ctx.clearRect(0, 0, W, H);
      const d = NUCLIDES[st.key];
      const T = st.T;
      if (scenes) {
        const tag = preset.endsWith("-p") ? "問題演習の条件" : "授業用の条件";
        text(ctx, `${tag}：${scenes[st.scene].label}`, 14, 22, { size: 13, bold: true, color: COLORS.green });
      }
      const frac = Math.pow(0.5, st.n);
      // 原子核（放射性と安定）
      if (d.z) {
        const items = [
          [d.stable, "安定", COLORS.blue],
          [d.a, "放射性", COLORS.red],
        ];
        items.forEach(([a, k, c], i) => {
          const x = 14 + i * 170,
            y = 36;
          roundRect(ctx, x, y, 160, 76, 8);
          ctx.fillStyle = "#f6faf8";
          ctx.fill();
          ctx.strokeStyle = c;
          ctx.lineWidth = 2;
          ctx.stroke();
          text(ctx, `${supNum(a)}${d.sym}（${k}）`, x + 10, y + 22, { size: 14, bold: true, color: c });
          text(ctx, `陽子 ${d.z}　電子 ${d.z}`, x + 10, y + 44, { size: 13 });
          text(ctx, `中性子 ${a} − ${d.z} ＝ ${a - d.z}`, x + 10, y + 64, { size: 13, bold: true });
        });
      } else text(ctx, "半減期を変えて、残る割合と時間の関係を確かめる", 14, 60, { size: 13, color: COLORS.muted });
      // ます目（64個の原子）
      const left = Math.round(64 * frac);
      const gx = 30,
        gy = 134,
        gs = 25;
      for (let i = 0; i < 64; i++) {
        const k = order.indexOf(i);
        const alive = k < left;
        ctx.fillStyle = alive ? COLORS.red : "#d9e0dc";
        ctx.beginPath();
        ctx.arc(gx + (i % 8) * gs + 10, gy + Math.floor(i / 8) * gs + 10, 9, 0, Math.PI * 2);
        ctx.fill();
      }
      text(ctx, `赤：まだ変わっていない原子 ${left} / 64 個`, 14, gy + 8 * gs + 16, { size: 13, bold: true, color: COLORS.red });

      // グラフ
      const box = { x: 300, y: 150, w: 250, h: 180 };
      const yMax = st.m0;
      const { px, py } = axes(ctx, box, {
        xMin: 0,
        xMax: NMAX * T,
        yMin: 0,
        yMax,
        xLabel: `経過時間（${d.unit}）`,
        yLabel: st.key === "c14" ? "¹⁴C の割合（はじめ＝100）" : d.amount + (st.key === "i131" ? "（mg）" : ""),
        xTicks: [0, 2 * T, 4 * T, 6 * T].map((v) => Math.round(v)),
        yTicks: [0, yMax / 2, yMax].map((v) => +v.toFixed(1)),
      });
      // 半減期ごとの補助線
      ctx.setLineDash([3, 3]);
      ctx.strokeStyle = COLORS.line;
      ctx.lineWidth = 1;
      for (let k = 1; k <= NMAX; k++) {
        ctx.beginPath();
        ctx.moveTo(px(k * T), py(0));
        ctx.lineTo(px(k * T), py(yMax * Math.pow(0.5, k)));
        ctx.lineTo(px(0), py(yMax * Math.pow(0.5, k)));
        ctx.stroke();
      }
      ctx.setLineDash([]);
      const pts = [];
      for (let i = 0; i <= 200; i++) {
        const t = (NMAX * T * i) / 200;
        pts.push([t, yMax * Math.pow(0.5, t / T)]);
      }
      plotLine(ctx, pts, px, py, { color: COLORS.red, width: 3 });
      ctx.fillStyle = COLORS.orange;
      ctx.beginPath();
      ctx.arc(px(st.n * T), py(yMax * frac), 6, 0, Math.PI * 2);
      ctx.fill();

      // 表：半減期の回数・残る割合・時間
      const tx = 590,
        ty = 150;
      text(ctx, "回数", tx, ty, { size: 12, bold: true, color: COLORS.muted });
      text(ctx, "残る割合", tx + 40, ty, { size: 12, bold: true, color: COLORS.muted });
      text(ctx, "時間", tx + 110, ty, { size: 12, bold: true, color: COLORS.muted });
      for (let k = 0; k <= NMAX; k++) {
        const y = ty + 24 + k * 24;
        const on = Math.abs(st.n - k) < 0.05;
        if (on) {
          ctx.fillStyle = "#fff1d6";
          ctx.fillRect(tx - 6, y - 16, 170, 22);
        }
        text(ctx, `${k}`, tx + 8, y, { size: 13, bold: on });
        text(ctx, k ? `1/${2 ** k}` : "1", tx + 40, y, { size: 13, bold: on, color: COLORS.red });
        text(ctx, `${Math.round(k * T * 10) / 10} ${d.unit}`, tx + 110, y, { size: 13, bold: on });
      }

      // いまの計算
      const t = st.n * T;
      const amt = st.m0 * frac;
      const k = Math.round(st.n);
      const exact = Math.abs(st.n - k) < 0.05;
      const y0 = 392;
      text(ctx, `経過時間 ${Math.round(t * 10) / 10} ${d.unit} ＝ 半減期 ${T} ${d.unit} × ${st.n.toFixed(1)} 回`, 300, y0, {
        size: 14,
        bold: true,
      });
      text(
        ctx,
        exact ? `残る割合 ＝ (1/2)${supNum(k)} ＝ 1/${2 ** k}` : `残る割合 ＝ (1/2)^${st.n.toFixed(1)} ≒ ${frac.toFixed(3)}`,
        300,
        y0 + 26,
        { size: 14, color: COLORS.red, bold: true },
      );
      const unitAmt = st.key === "i131" ? " mg" : st.key === "c14" ? "（はじめを 100 として）" : "";
      text(
        ctx,
        `残る量 ＝ ${st.m0} × ${exact ? `1/${2 ** k}` : frac.toFixed(3)} ＝ ${Math.round(amt * 100) / 100}${unitAmt}`,
        300,
        y0 + 52,
        { size: 14 },
      );
      if (exact && k > 0)
        text(
          ctx,
          `1/${2 ** k} ＝ (1/2)${supNum(k)} → 半減期 ${k} 回分 → ${T} × ${k} ＝ ${Math.round(k * T * 10) / 10} ${d.unit}`,
          300,
          y0 + 78,
          {
            size: 13,
            color: COLORS.green,
            bold: true,
          },
        );
    }
    return { destroy: () => anim.stop() };
  },
};
