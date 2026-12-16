// 化学反応の量的関係（過不足のある反応とグラフ）
import { createCanvas, controls, slider, select, note, loop, text, axes, plotLine, roundRect, COLORS } from "./lib.js";

const GRAY = "#8a948f";
// 各反応：x（横軸に取る量）と param（もう一方の量）から、反応前後の物質量とグラフの値 y を返す
export const REACTIONS = {
  mg: {
    label: "マグネシウム＋塩酸 → 水素",
    equation: "Mg ＋ 2HCl → MgCl₂ ＋ H₂",
    x: { label: "加えた Mg", unit: "g", min: 0, max: 1.5, step: 0.01, value: 0.3, digits: 2 },
    param: { label: "1.0 mol/L 塩酸", unit: "mL", min: 20, max: 100, step: 10, value: 50 },
    y: { label: "発生した H₂（mL, 0℃・1.013×10⁵ Pa）", max: 1400, ticks: [0, 400, 800, 1200] },
    compute(x, v) {
      const mg = x / 24;
      const hcl = (1.0 * v) / 1000;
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
        just: (24 * hcl) / 2, // 過不足なく反応する x
        rest: mg - r > 1e-9 ? "Mg が残る" : hcl - 2 * r > 1e-9 ? "HCl が残る" : "過不足なく反応",
      };
    },
  },
  caco3: {
    label: "炭酸カルシウム＋塩酸 → 二酸化炭素",
    equation: "CaCO₃ ＋ 2HCl → CaCl₂ ＋ H₂O ＋ CO₂",
    x: { label: "加えた CaCO₃", unit: "g", min: 0, max: 10, step: 0.1, value: 2, digits: 1 },
    param: { label: "2.0 mol/L 塩酸", unit: "mL", min: 20, max: 100, step: 10, value: 50 },
    y: { label: "発生した CO₂ の質量（g）", max: 4.4, ticks: [0, 1, 2, 3, 4] },
    compute(x, v) {
      const ca = x / 100;
      const hcl = (2.0 * v) / 1000;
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
        rest: ca - r > 1e-9 ? "CaCO₃ が残る" : hcl - 2 * r > 1e-9 ? "HCl が残る" : "過不足なく反応",
      };
    },
  },
  h2o2: {
    label: "水素と酸素の混合気体の燃焼",
    equation: "2H₂ ＋ O₂ → 2H₂O（水は液体）",
    x: { label: "混合気体 30 mL 中の H₂", unit: "mL", min: 0, max: 30, step: 0.5, value: 10, digits: 1 },
    param: null,
    y: { label: "反応後に残る気体（mL）", max: 30, ticks: [0, 10, 20, 30] },
    compute(x) {
      const h2 = x;
      const o2 = 30 - x;
      const r = Math.min(h2 / 2, o2); // 反応した O₂（mL）
      return {
        before: [
          { name: "H₂", mol: h2, color: COLORS.blue },
          { name: "O₂", mol: o2, color: COLORS.red },
        ],
        after: [
          { name: "H₂", mol: h2 - 2 * r, color: COLORS.blue },
          { name: "O₂", mol: o2 - r, color: COLORS.red },
          { name: "H₂O", mol: 2 * r, color: COLORS.water },
        ],
        y: h2 - 2 * r + (o2 - r),
        just: 20,
        rest: h2 - 2 * r > 1e-9 ? "H₂ が残る" : o2 - r > 1e-9 ? "O₂ が残る" : "過不足なく反応",
      };
    },
  },
};

export default {
  mount(root) {
    const { ctx, W, H } = createCanvas(root, 720, 400, "反応前後の粒子の数と、加えた量と生成物の量のグラフ");
    const ui = controls(root);
    const st = { key: "mg", x: 0, p: 0 };
    let xs = null;
    let ps = null;
    const holder = document.createElement("div");
    holder.className = "sim-controls-inner";

    select(ui, {
      label: "反応",
      options: Object.entries(REACTIONS).map(([value, r]) => ({ value, label: r.label })),
      onChange: (v) => setup(v),
    });
    ui.appendChild(holder);

    function setup(key) {
      st.key = key;
      const R = REACTIONS[key];
      holder.innerHTML = "";
      st.x = R.x.value;
      xs = slider(holder, {
        ...R.x,
        format: (v) => `${v.toFixed(R.x.digits)} ${R.x.unit}`,
        onInput: (v) => (st.x = v),
      });
      if (R.param) {
        st.p = R.param.value;
        ps = slider(holder, { ...R.param, format: (v) => `${v} ${R.param.unit}`, onInput: (v) => (st.p = v) });
      } else ps = null;
    }
    setup("mg");

    note(
      root,
      "化学反応式の係数の比＝反応する物質量の比。一方が足りなくなると反応はそこで止まり、もう一方が残る（過不足）。グラフが折れ曲がる点が、2つの物質が<strong>過不足なく</strong>反応する点。そこから先は、加えた物質が反応しないで残るので、生成物は増えない。粒子の数は物質量に比例させて表している。",
    );

    const anim = loop(root, () => draw());

    function particles(list, x0, y0, w, h, k) {
      roundRect(ctx, x0, y0, w, h, 8);
      ctx.fillStyle = "#fff";
      ctx.fill();
      ctx.strokeStyle = COLORS.line;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      const cols = 8;
      let i = 0;
      for (const s of list) {
        const n = Math.round(s.mol * k);
        for (let j = 0; j < n && i < 48; j++, i++) {
          const cx = x0 + 14 + (i % cols) * ((w - 28) / (cols - 1));
          const cy = y0 + 16 + Math.floor(i / cols) * 18;
          ctx.fillStyle = s.color;
          ctx.beginPath();
          ctx.arc(cx, cy, 6.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = "rgba(0,0,0,0.25)";
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      }
    }

    function legend(list, x, y) {
      list.forEach((s, i) => {
        const yy = y + i * 17;
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(x + 6, yy - 4, 5.5, 0, Math.PI * 2);
        ctx.fill();
        const v = s.mol < 1e-9 ? 0 : s.mol;
        const val = st.key === "h2o2" ? `${v.toFixed(1)} mL` : `${v.toFixed(4)} mol`;
        text(ctx, `${s.name} ${val}`, x + 16, yy, { size: 12 });
      });
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      const R = REACTIONS[st.key];
      const c = R.compute(st.x, st.p);
      text(ctx, R.equation, 20, 26, { size: 15, bold: true });
      // 粒子の数：反応前のいちばん多い物質を 20 個ほどにする（反応式の比が見えるように同じ倍率を使う）
      const maxMol = Math.max(...R.compute(R.x.max, R.param ? R.param.max : 0).before.map((s) => s.mol), 1e-9);
      const k = 22 / maxMol;
      text(ctx, "反応前", 20, 56, { size: 13, bold: true, color: COLORS.muted });
      particles(c.before, 20, 64, 170, 116, k);
      legend(c.before, 200, 84);
      text(ctx, "反応後", 20, 214, { size: 13, bold: true, color: COLORS.muted });
      particles(c.after, 20, 222, 170, 116, k);
      legend(c.after, 200, 242);
      text(ctx, c.rest, 20, 362, { size: 14, bold: true, color: c.rest === "過不足なく反応" ? COLORS.green : COLORS.red });

      // グラフ
      const box = { x: 420, y: 50, w: 270, h: 270 };
      const { px, py } = axes(ctx, box, {
        xMin: R.x.min,
        xMax: R.x.max,
        yMin: 0,
        yMax: R.y.max,
        xLabel: `${R.x.label}（${R.x.unit}）`,
        yLabel: R.y.label,
        xTicks: [0, 0.25, 0.5, 0.75, 1].map((t) => +(R.x.min + t * (R.x.max - R.x.min)).toFixed(2)),
        yTicks: R.y.ticks,
      });
      const pts = [];
      for (let i = 0; i <= 200; i++) {
        const x = R.x.min + ((R.x.max - R.x.min) * i) / 200;
        pts.push([x, Math.min(R.y.max, R.compute(x, st.p).y)]);
      }
      plotLine(ctx, pts, px, py, { color: COLORS.blue, width: 3 });
      if (c.just >= R.x.min && c.just <= R.x.max) {
        const yj = R.compute(c.just, st.p).y;
        ctx.setLineDash([4, 4]);
        ctx.strokeStyle = COLORS.red;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(px(c.just), py(0));
        ctx.lineTo(px(c.just), py(Math.min(yj, R.y.max)));
        ctx.stroke();
        ctx.setLineDash([]);
        text(ctx, `過不足なし ${c.just.toFixed(R.x.digits)} ${R.x.unit}`, px(c.just), box.y + box.h + 44, {
          size: 12,
          color: COLORS.red,
          align: "center",
        });
      } else {
        text(ctx, "この範囲では過不足なく反応する点に届かない", box.x, box.y + box.h + 44, { size: 12, color: COLORS.red });
      }
      ctx.fillStyle = COLORS.orange;
      ctx.beginPath();
      ctx.arc(px(st.x), py(Math.min(c.y, R.y.max)), 6, 0, Math.PI * 2);
      ctx.fill();
      const yText = st.key === "caco3" ? `${c.y.toFixed(2)} g` : `${c.y.toFixed(st.key === "mg" ? 0 : 1)} mL`;
      text(ctx, `いま：${yText}`, box.x + box.w, box.y - 24, { size: 13, bold: true, align: "right", color: COLORS.orange });
    }

    return { destroy: () => anim.stop() };
  },
};
