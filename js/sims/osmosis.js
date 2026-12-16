// 細胞と浸透：赤血球（NaCl水溶液）と植物細胞（スクロース水溶液）
import {
  createCanvas,
  controls,
  slider,
  select,
  button,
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

// 溶血は、ふくらんだ体積がその細胞の限界を超えたときに起こる。
// このモデルでは、外液が約0.6％より薄いと溶血しはじめ、0.52％より薄いとすべて溶血する。
const LYSE_LOW = 0.52;
const LYSE_HIGH = 0.6;

const MODES = {
  rbc: {
    label: "ヒトの赤血球（NaCl水溶液）",
    unit: "％",
    min: 0,
    max: 2.4,
    step: 0.05,
    value: 0.9,
    iso: 0.9,
    fmt: (v) => `${v.toFixed(2)} ％`,
    target: (c) => clamp(0.9 / Math.max(c, 0.01), 0.5, 1.85),
  },
  plant: {
    label: "植物の表皮細胞（スクロース水溶液）",
    unit: "％",
    min: 0,
    max: 40,
    step: 1,
    value: 0,
    iso: 10,
    fmt: (v) => `${v} ％`,
    // 細胞壁があるので、低張液でも原形質はそれ以上ふくらまない（膨圧が生じる）
    target: (c) => clamp(10 / Math.max(c, 0.01), 0.4, 1),
  },
};

// 問題で使う液。押すと細胞と外液の濃度がその条件になる
const SETS = {
  "osmosis-01": {
    title: "授業用の問題の条件",
    plantName: "ムラサキツユクサの表皮細胞",
    liquids: [
      { label: "0.3％", mode: "rbc", c: 0.3 },
      { label: "0.9％", mode: "rbc", c: 0.9 },
      { label: "1.5％", mode: "rbc", c: 1.5 },
      { label: "濃いスクロース水溶液（30％）", mode: "plant", c: 30 },
      { label: "→ 蒸留水に移す", mode: "plant", c: 0, move: true },
    ],
  },
  "osmosis-01-p": {
    title: "問題演習の条件",
    plantName: "赤タマネギの表皮細胞",
    liquids: [
      { label: "液X（2.0％）", mode: "rbc", c: 2.0 },
      { label: "液Y（0.5％）", mode: "rbc", c: 0.5 },
      { label: "液Z（0.9％）", mode: "rbc", c: 0.9 },
      { label: "30％スクロース水溶液", mode: "plant", c: 30 },
      { label: "→ 蒸留水に移す", mode: "plant", c: 0, move: true },
    ],
  },
};

export const PRESETS = Object.keys(SETS);

export default {
  mount(root, { preset } = {}) {
    const { ctx, W, H } = createCanvas(root, 720, 380, "外液の濃度を変えたときの細胞の形の変化と、体積のグラフ");
    const set = SETS[preset] || SETS["osmosis-01"];
    const ui = controls(root);
    const r = rng(5);
    const rbcs = Array.from({ length: 7 }, (_, i) => ({
      x: 70 + (i % 4) * 85 + (i >= 4 ? 42 : 0),
      y: 130 + Math.floor(i / 4) * 120,
      th: LYSE_LOW + r() * (LYSE_HIGH - LYSE_LOW), // これより薄い液では、ふくらみきると破れる
      v: 1,
      lysed: false,
      rot: r() * Math.PI,
    }));
    // 植物の表皮：となりあう6つの細胞
    const plants = Array.from({ length: 6 }, (_, i) => ({ col: i % 3, row: Math.floor(i / 3), v: 1 }));
    const st = { mode: "rbc", c: 0.9, tint: 0, liquid: "", wasPlasmolyzed: false };

    const modeSel = select(ui, {
      label: "細胞",
      value: st.mode,
      options: Object.entries(MODES).map(([value, m]) => ({ value, label: m.label })),
      onChange: (v) => setMode(v, MODES[v].value),
    });
    const conc = slider(ui, {
      label: "外液の濃度",
      min: 0,
      max: 2.4,
      step: 0.05,
      value: 0.9,
      format: (v) => MODES[st.mode].fmt(v),
      onInput: (v) => {
        st.c = v;
        st.liquid = "";
      },
    });
    const bar = controls(root);
    if (SETS[preset]) {
      const head = document.createElement("span");
      head.textContent = `${set.title}：`;
      bar.appendChild(head);
    }
    for (const lq of set.liquids) button(bar, lq.label, () => useLiquid(lq));

    const noteEl = note(root, "");
    function setNote() {
      noteEl.innerHTML =
        st.mode === "rbc"
          ? "ヒトの赤血球は約0.9％のNaCl水溶液（生理食塩水）と<strong>等張</strong>。低張液では水が入ってふくらみ、ふくらみきると細胞膜が破れて<strong>溶血</strong>する（液が赤く透明になる）。高張液では水が出て縮み、表面に突起ができる。溶血が始まる濃度はモデルの値（約0.6％より薄いと破れはじめる）。液のボタンを押すと、新しい血液を加えたところから始まる。"
          : "植物細胞は<strong>細胞壁</strong>があるので低張液でも破裂せず、細胞壁を押す<strong>膨圧</strong>が生じる。高張液では水が出て、細胞膜に包まれた部分（液胞を含む）が縮み、細胞膜が細胞壁から離れる<strong>原形質分離</strong>が起こる。細胞壁は水も溶質も通す（全透性）ので、細胞膜と細胞壁のすき間には<strong>外液</strong>が入る。生きている細胞を蒸留水に移すと元にもどる（<strong>原形質復帰</strong>）。等張の濃度は例として約10％（約0.3 mol/L）とした。";
    }

    function setMode(v, c, keep = false) {
      const m = MODES[v];
      const changed = st.mode !== v;
      st.mode = v;
      modeSel.value = v;
      Object.assign(conc.input, { min: m.min, max: m.max, step: m.step });
      conc.value = c;
      st.c = c;
      if (changed || !keep) {
        // 新しい試料：赤血球は新しい血液、植物は新しい表皮
        rbcs.forEach((x) => ((x.v = 1), (x.lysed = false)));
        plants.forEach((x) => (x.v = 1));
        st.tint = 0;
        st.wasPlasmolyzed = false;
      }
      st.liquid = "";
      setNote();
    }
    function useLiquid(lq) {
      setMode(lq.mode, lq.c, !!lq.move);
      st.liquid = lq.label.replace(/^→ /, "").replace(/に移す$/, "");
    }
    setNote();

    const anim = loop(root, (dt) => {
      const m = MODES[st.mode];
      const target = m.target(st.c);
      const k = Math.min(1, dt * 1.6);
      if (st.mode === "rbc") {
        rbcs.forEach((c) => {
          if (c.lysed) return;
          c.v = lerp(c.v, target, k);
          // ふくらみきって、その細胞の限界の体積を超えたら破れる（元には戻らない）
          if (st.c < c.th && c.v >= 0.9 / c.th - 0.02) c.lysed = true;
        });
        const lysedFrac = rbcs.filter((c) => c.lysed).length / rbcs.length;
        st.tint = lerp(st.tint, lysedFrac, Math.min(1, dt * 1.5));
      } else {
        plants.forEach((c) => (c.v = lerp(c.v, target, k)));
        if (plants[0].v < 0.9) st.wasPlasmolyzed = true;
      }
      draw();
    });

    function drawRBC(c) {
      const base = 24;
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

    // 植物の表皮細胞1つ。戻り値は、ラベルを付けるための位置
    const CW = 116,
      CH = 84,
      GX = 36,
      GY = 74;
    function drawPlant(c) {
      const x = GX + c.col * CW,
        y = GY + c.row * CH;
      const cx = x + CW / 2,
        cy = y + CH / 2;
      const sep = c.v < 0.97;
      // 外液（細胞壁と細胞膜のすき間）
      if (sep) {
        ctx.fillStyle = "rgba(47,111,179,0.16)";
        ctx.fillRect(x + 3, y + 3, CW - 6, CH - 6);
      }
      // 原形質（細胞膜に包まれた部分）
      const s = Math.sqrt(c.v);
      const pw = (CW - 8) * s,
        ph = (CH - 8) * s;
      roundRect(ctx, cx - pw / 2, cy - ph / 2, pw, ph, sep ? 16 : 3);
      ctx.fillStyle = "#f4f8ee";
      ctx.fill();
      ctx.strokeStyle = "#3f7d3a";
      ctx.lineWidth = 1.6;
      ctx.stroke();
      // 液胞（色素を含む細胞液）。縮むと色が濃くなる
      const dark = clamp(0.95 - c.v * 0.55, 0.38, 0.85);
      roundRect(ctx, cx - pw * 0.42, cy - ph * 0.38, pw * 0.84, ph * 0.76, sep ? 13 : 5);
      ctx.fillStyle = `rgba(150,50,150,${dark})`;
      ctx.fill();
      return { x, y, cx, cy, pw, ph };
    }

    function drawPlantField() {
      const boxes = plants.map(drawPlant);
      // 細胞壁（となりの細胞と共有）
      ctx.strokeStyle = "#6a9a5b";
      ctx.lineWidth = 4;
      for (let i = 0; i <= 3; i++) {
        ctx.beginPath();
        ctx.moveTo(GX + i * CW, GY);
        ctx.lineTo(GX + i * CW, GY + 2 * CH);
        ctx.stroke();
      }
      for (let j = 0; j <= 2; j++) {
        ctx.beginPath();
        ctx.moveTo(GX, GY + j * CH);
        ctx.lineTo(GX + 3 * CW, GY + j * CH);
        ctx.stroke();
      }
      // 下の段の細胞に名前を付ける（それぞれ真下にラベルを置く）
      const sep = plants[5].v < 0.97;
      const yb = GY + 2 * CH;
      const lab = (px, py, ly, s, color) => {
        ctx.strokeStyle = color;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px, ly - 14);
        ctx.stroke();
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(px, py, 2.5, 0, Math.PI * 2);
        ctx.fill();
        text(ctx, s, px, ly, { size: 12, color, bold: true, align: "center" });
      };
      const b3 = boxes[3],
        b4 = boxes[4],
        b5 = boxes[5];
      lab(b3.cx, b3.cy + 6, yb + 30, "液胞（色素を含む）", COLORS.purple);
      lab(b4.cx + 10, b4.cy + b4.ph / 2, yb + 30, "細胞膜", "#3f7d3a");
      lab(GX + 3 * CW, yb - 24, yb + 30, "細胞壁", "#4f7f43");
      if (sep) lab(b5.x + 14, b5.y + CH - 7, yb + 56, "すき間＝外液（スクロース水溶液）", COLORS.blue);
      else text(ctx, "細胞膜は細胞壁に押しつけられている", 210, yb + 56, { size: 12, color: COLORS.muted, align: "center" });
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      const m = MODES[st.mode];
      // 視野
      ctx.fillStyle = `rgba(220,80,80,${0.28 * st.tint})`;
      ctx.fillRect(0, 0, 420, H);
      ctx.strokeStyle = COLORS.line;
      ctx.strokeRect(0.5, 0.5, 419, H - 1);
      // 見出し：どの条件か
      const who = st.mode === "rbc" ? "ヒトの赤血球" : SETS[preset] ? set.plantName : "植物の表皮細胞";
      text(ctx, `${who}　外液：${st.liquid || m.fmt(st.c)}`, 10, 20, { size: 13, bold: true });
      if (SETS[preset]) text(ctx, set.title, 708, 20, { size: 12, color: COLORS.muted, align: "right" });
      // 水の出入り
      const diff = st.c - m.iso;
      const isoNear = Math.abs(diff) < m.iso * 0.06;
      const label = isoNear ? "等張：出入りがつり合う" : diff < 0 ? "低張：水が細胞に入る" : "高張：水が細胞から出る";
      text(ctx, label, 210, 48, {
        align: "center",
        size: 15,
        bold: true,
        color: isoNear ? COLORS.green : diff < 0 ? COLORS.blue : COLORS.orange,
      });
      if (st.mode === "rbc") {
        rbcs.forEach(drawRBC);
        if (!isoNear) {
          const c0 = rbcs[5];
          const inward = diff < 0;
          for (const a of [0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2]) {
            const r1 = 58,
              r2 = 40;
            const [ra, rb] = inward ? [r1, r2] : [r2, r1];
            arrow(ctx, c0.x + Math.cos(a) * ra, c0.y + Math.sin(a) * ra, c0.x + Math.cos(a) * rb, c0.y + Math.sin(a) * rb, {
              color: COLORS.blue,
              width: 2,
            });
          }
        }
        const n = rbcs.filter((c) => c.lysed).length;
        const v = rbcs.filter((c) => !c.lysed);
        const avg = v.length ? v.reduce((s, c) => s + c.v, 0) / v.length : 0;
        let msg = "";
        let col = COLORS.ink;
        if (n) {
          msg = `膨らみ、やがて破れた（溶血）：${n} / ${rbcs.length}`;
          col = COLORS.red;
        } else if (avg > 1.08) {
          msg = "水が入って膨らんでいる";
          col = COLORS.blue;
        } else if (avg < 0.92) {
          msg = "水が出て縮み、表面に突起ができた";
          col = COLORS.orange;
        } else msg = "ほとんど変化しない";
        text(ctx, msg, 210, H - 16, { align: "center", size: 13, color: col, bold: true });
      } else {
        drawPlantField();
        const v = plants[0].v;
        let msg = "";
        let col = COLORS.green;
        if (v < 0.9) {
          msg = "原形質分離：液胞が縮んで色が濃くなる";
          col = COLORS.purple;
        } else if (st.c < m.iso * 0.94 && st.wasPlasmolyzed) msg = "原形質復帰：水が入って元にもどる";
        else if (st.c < m.iso * 0.94) msg = "細胞壁が内側から押される（膨圧）。破裂しない";
        else if (v < 0.99) msg = "水が出ている途中";
        if (msg) text(ctx, msg, 210, H - 16, { align: "center", size: 13, color: col, bold: true });
      }

      // グラフ
      const box = { x: 480, y: 60, w: 210, h: 230 };
      const yMax = st.mode === "rbc" ? 2 : 1.2;
      const { px, py } = axes(ctx, box, {
        xMin: m.min,
        xMax: m.max,
        yMin: 0,
        yMax,
        xLabel: `外液の濃度（${m.unit}）`,
        yLabel: st.mode === "rbc" ? "赤血球の体積（相対値）" : "原形質の体積（相対値）",
        xTicks: st.mode === "rbc" ? [0, 0.5, 0.9, 1.5, 2] : [0, 10, 20, 30, 40],
        yTicks: st.mode === "rbc" ? [0, 0.5, 1, 1.5, 2] : [0, 0.5, 1],
      });
      if (st.mode === "rbc") {
        ctx.fillStyle = "rgba(208,71,58,0.16)";
        ctx.fillRect(px(0), box.y, px(LYSE_LOW) - px(0), box.h);
        ctx.fillStyle = "rgba(208,71,58,0.07)";
        ctx.fillRect(px(LYSE_LOW), box.y, px(LYSE_HIGH) - px(LYSE_LOW), box.h);
        text(ctx, "溶血", px(LYSE_LOW / 2), box.y + 16, { align: "center", size: 12, color: COLORS.red, bold: true });
      } else {
        ctx.fillStyle = "rgba(123,75,179,0.08)";
        ctx.fillRect(px(m.iso), box.y, px(m.max) - px(m.iso), box.h);
        text(ctx, "原形質分離", px(25), box.y + 16, { align: "center", size: 12, color: COLORS.purple, bold: true });
        text(ctx, "膨圧", px(m.iso / 2), box.y + 16, { align: "center", size: 12, color: COLORS.green, bold: true });
      }
      const pts = [];
      const from = st.mode === "rbc" ? LYSE_HIGH : m.min;
      for (let c = from; c <= m.max + 1e-9; c += (m.max - m.min) / 120) pts.push([c, m.target(c)]);
      plotLine(ctx, pts, px, py, { color: COLORS.blue });
      ctx.strokeStyle = COLORS.muted;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(px(m.iso), box.y + 24);
      ctx.lineTo(px(m.iso), box.y + box.h);
      ctx.stroke();
      ctx.setLineDash([]);
      text(ctx, "等張", px(m.iso) + 4, box.y + box.h - 6, { size: 12, color: COLORS.muted });
      const lysedNow = st.mode === "rbc" && st.c < LYSE_LOW;
      ctx.fillStyle = COLORS.orange;
      ctx.beginPath();
      ctx.arc(px(st.c), py(lysedNow ? 0 : m.target(st.c)), 6, 0, Math.PI * 2);
      ctx.fill();
      text(ctx, `いまの外液：${m.fmt(st.c)}`, box.x, box.y + box.h + 52, { size: 13, color: COLORS.orange, bold: true });
    }

    if (SETS[preset]) useLiquid(set.liquids[0]);

    return { destroy: () => anim.stop() };
  },
};
