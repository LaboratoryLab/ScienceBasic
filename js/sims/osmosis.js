// 細胞と浸透：赤血球（NaCl水溶液）と植物細胞（スクロース水溶液）
import {
  createCanvas,
  controls,
  slider,
  select,
  note,
  loop,
  text,
  axes,
  plotLine,
  arrow,
  roundRect,
  rng,
  clamp,
  lerp,
  COLORS,
} from "./lib.js";

const MODES = {
  rbc: {
    label: "ヒトの赤血球（NaCl水溶液）",
    unit: "%",
    min: 0,
    max: 2,
    step: 0.05,
    value: 0.9,
    iso: 0.9,
    fmt: (v) => `${v.toFixed(2)} %`,
    target: (c) => clamp(0.9 / Math.max(c, 0.01), 0.5, 1.75),
  },
  plant: {
    label: "植物細胞（スクロース水溶液）",
    unit: "mol/L",
    min: 0,
    max: 0.8,
    step: 0.02,
    value: 0.2,
    iso: 0.3,
    fmt: (v) => `${v.toFixed(2)} mol/L`,
    // 細胞壁があるので、低張液でも原形質はそれ以上ふくらまない（膨圧が生じる）
    target: (c) => clamp(0.3 / Math.max(c, 0.01), 0.45, 1),
  },
};

export default {
  mount(root) {
    const { ctx, W, H } = createCanvas(root, 720, 360, "外液の濃度を変えたときの細胞の形の変化と、体積のグラフ");
    const ui = controls(root);
    const r = rng(5);
    const cells = Array.from({ length: 7 }, (_, i) => ({
      x: 70 + (i % 4) * 85 + (i >= 4 ? 42 : 0),
      y: 110 + Math.floor(i / 4) * 120,
      th: 0.38 + r() * 0.1, // 溶血する濃度（細胞ごとに少し違う）
      v: 1,
      lysed: false,
      rot: r() * Math.PI,
    }));
    const st = { mode: "rbc", c: 0.9, tint: 0 };

    select(ui, {
      label: "細胞",
      options: Object.entries(MODES).map(([value, m]) => ({ value, label: m.label })),
      onChange: (v) => {
        st.mode = v;
        const m = MODES[v];
        Object.assign(conc.input, { min: m.min, max: m.max, step: m.step });
        conc.value = m.value;
        st.c = m.value;
        cells.forEach((c) => {
          c.v = m.target(m.value);
          c.lysed = false;
        });
        st.tint = 0;
        setNote();
      },
    });
    const conc = slider(ui, {
      label: "外液の濃度",
      min: 0,
      max: 2,
      step: 0.05,
      value: 0.9,
      format: (v) => MODES[st.mode].fmt(v),
      onInput: (v) => (st.c = v),
    });
    const noteEl = note(root, "");
    function setNote() {
      noteEl.innerHTML =
        st.mode === "rbc"
          ? "ヒトの赤血球は約0.9％のNaCl水溶液（生理食塩水）と<strong>等張</strong>。低張液では水が入ってふくらみ、さらに薄いと細胞膜が破れて<strong>溶血</strong>する（液が赤く透明になる）。高張液では水が出て縮み、表面に突起ができる。"
          : "植物細胞は<strong>細胞壁</strong>があるので低張液でも破裂せず、細胞壁を押す<strong>膨圧</strong>が生じる。高張液では水が出て細胞膜が細胞壁から離れる<strong>原形質分離</strong>が起こる。細胞壁は水も溶質も通す（全透性）。等張の濃度は例として0.3 mol/Lとした。";
    }
    setNote();

    const anim = loop(root, (dt) => {
      const m = MODES[st.mode];
      const target = m.target(st.c);
      cells.forEach((c) => {
        // 一度溶血した細胞は元に戻らない（細胞の種類を選び直すとリセット）
        if (st.mode === "rbc" && st.c < c.th) c.lysed = true;
        c.v = lerp(c.v, target, Math.min(1, dt * 2.5));
      });
      const lysedFrac = st.mode === "rbc" ? cells.filter((c) => c.lysed).length / cells.length : 0;
      st.tint = lerp(st.tint, lysedFrac, Math.min(1, dt * 1.5));
      draw();
    });

    function drawRBC(c) {
      const base = 26;
      const rad = base * Math.sqrt(c.v);
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(c.rot);
      if (c.lysed) {
        ctx.strokeStyle = "rgba(200,80,80,0.35)";
        ctx.setLineDash([3, 4]);
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(0, 0, base * 1.3, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
        return;
      }
      const shrink = clamp((1 - c.v) / 0.5, 0, 1); // 高張で縮む度合い
      ctx.beginPath();
      const n = 14;
      for (let i = 0; i <= 120; i++) {
        const a = (i / 120) * Math.PI * 2;
        const rr = rad * (1 + 0.12 * shrink * Math.max(0, Math.sin(a * n)));
        const x = Math.cos(a) * rr,
          y = Math.sin(a) * rr;
        i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      }
      ctx.closePath();
      ctx.fillStyle = "#d9534f";
      ctx.fill();
      ctx.strokeStyle = "#a33";
      ctx.lineWidth = 1.5;
      ctx.stroke();
      // 中央のくぼみ（ふくらむと消える）
      const pallor = clamp((1.35 - c.v) / 0.35, 0, 1) * (1 - shrink * 0.6);
      if (pallor > 0.02) {
        ctx.fillStyle = `rgba(255,190,180,${0.7 * pallor})`;
        ctx.beginPath();
        ctx.arc(0, 0, rad * 0.42, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    function drawPlant(c) {
      const w = 74,
        h = 54;
      const x = c.x - w / 2,
        y = c.y - h / 2;
      // 細胞壁
      ctx.strokeStyle = "#6a9a5b";
      ctx.lineWidth = 4;
      ctx.strokeRect(x, y, w, h);
      // 原形質（細胞膜に包まれた部分）
      const s = Math.sqrt(c.v);
      const pw = (w - 6) * s,
        ph = (h - 6) * s;
      roundRect(ctx, c.x - pw / 2, c.y - ph / 2, pw, ph, c.v > 0.97 ? 2 : 14);
      ctx.fillStyle = "#f2fbef";
      ctx.fill();
      ctx.strokeStyle = "#3f7d3a";
      ctx.lineWidth = 1.5;
      ctx.stroke();
      // 液胞（アントシアンで色づいたもの）
      const dark = clamp(1.15 - c.v, 0.35, 0.95);
      roundRect(ctx, c.x - pw * 0.4, c.y - ph * 0.38, pw * 0.8, ph * 0.76, c.v > 0.97 ? 4 : 12);
      ctx.fillStyle = `rgba(150,60,160,${dark})`;
      ctx.fill();
      // 外液（細胞壁と細胞膜のすき間）
      if (c.v < 0.97) {
        ctx.fillStyle = "rgba(47,111,179,0.08)";
        ctx.fillRect(x + 2, y + 2, w - 4, h - 4);
      }
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      const m = MODES[st.mode];
      // 視野
      ctx.fillStyle = `rgba(220,80,80,${0.28 * st.tint})`;
      ctx.fillRect(0, 0, 420, H);
      ctx.strokeStyle = COLORS.line;
      ctx.strokeRect(0.5, 0.5, 419, H - 1);
      cells.forEach((c) => (st.mode === "rbc" ? drawRBC(c) : drawPlant(c)));
      // 水の出入り
      const diff = st.c - m.iso;
      const label = Math.abs(diff) < m.iso * 0.06 ? "等張：出入りがつり合う" : diff < 0 ? "低張：水が細胞に入る" : "高張：水が細胞から出る";
      text(ctx, label, 210, 30, {
        align: "center",
        size: 15,
        bold: true,
        color: Math.abs(diff) < m.iso * 0.06 ? COLORS.green : diff < 0 ? COLORS.blue : COLORS.orange,
      });
      if (Math.abs(diff) >= m.iso * 0.06) {
        const c0 = cells[5];
        const inward = diff < 0;
        for (const a of [0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2]) {
          const r1 = 62,
            r2 = 42;
          const [ra, rb] = inward ? [r1, r2] : [r2, r1];
          arrow(ctx, c0.x + Math.cos(a) * ra, c0.y + Math.sin(a) * ra, c0.x + Math.cos(a) * rb, c0.y + Math.sin(a) * rb, {
            color: COLORS.blue,
            width: 2,
          });
        }
      }
      if (st.mode === "rbc") {
        const n = cells.filter((c) => c.lysed).length;
        if (n)
          text(ctx, `溶血した赤血球：${n} / ${cells.length}（一度破れると元に戻らない）`, 210, H - 14, {
            align: "center",
            size: 12,
            color: COLORS.red,
          });
      } else if (st.c > m.iso * 1.06) {
        text(ctx, "原形質分離", 210, H - 14, { align: "center", size: 13, color: COLORS.purple, bold: true });
      } else if (st.c < m.iso * 0.94) {
        text(ctx, "細胞壁が内側から押される（膨圧）", 210, H - 14, { align: "center", size: 13, color: COLORS.green, bold: true });
      }

      // グラフ
      const box = { x: 470, y: 50, w: 220, h: 230 };
      const yMax = st.mode === "rbc" ? 2 : 1.2;
      const { px, py } = axes(ctx, box, {
        xMin: m.min,
        xMax: m.max,
        yMin: 0,
        yMax,
        xLabel: `外液の濃度（${m.unit}）`,
        yLabel: st.mode === "rbc" ? "赤血球の体積（相対値）" : "原形質の体積（相対値）",
        xTicks: st.mode === "rbc" ? [0, 0.5, 1, 1.5, 2] : [0, 0.2, 0.4, 0.6, 0.8],
        yTicks: st.mode === "rbc" ? [0, 0.5, 1, 1.5, 2] : [0, 0.5, 1],
      });
      if (st.mode === "rbc") {
        ctx.fillStyle = "rgba(208,71,58,0.1)";
        ctx.fillRect(px(0), box.y, px(0.43) - px(0), box.h);
        text(ctx, "溶血", px(0.2), box.y + 16, { align: "center", size: 12, color: COLORS.red });
      }
      const pts = [];
      for (let c = st.mode === "rbc" ? 0.43 : m.min; c <= m.max + 1e-9; c += (m.max - m.min) / 120) pts.push([c, m.target(c)]);
      plotLine(ctx, pts, px, py, { color: COLORS.blue });
      ctx.strokeStyle = COLORS.muted;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(px(m.iso), box.y);
      ctx.lineTo(px(m.iso), box.y + box.h);
      ctx.stroke();
      ctx.setLineDash([]);
      text(ctx, "等張", px(m.iso) + 4, box.y + box.h - 6, { size: 11, color: COLORS.muted });
      ctx.fillStyle = COLORS.orange;
      ctx.beginPath();
      ctx.arc(px(st.c), py(st.mode === "rbc" && st.c < 0.43 ? 0 : m.target(st.c)), 6, 0, Math.PI * 2);
      ctx.fill();
    }

    return { destroy: () => anim.stop() };
  },
};
