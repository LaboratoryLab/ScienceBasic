// 体細胞分裂：1個の細胞の分裂の様子とDNA量の変化、根端の顕微鏡像での観察
import { createCanvas, controls, slider, select, button, note, loop, text, axes, plotLine, rng, lerp, ease, clamp, COLORS } from "./lib.js";

// アニメーション上の長さ（秒）。実際の細胞では間期がずっと長い。
const PHASES = [
  { key: "G1", name: "間期（G₁期）", dur: 2.5 },
  { key: "S", name: "間期（S期：DNAの複製）", dur: 2.5 },
  { key: "G2", name: "間期（G₂期）", dur: 1.5 },
  { key: "pro", name: "分裂期：前期", dur: 2.5 },
  { key: "meta", name: "分裂期：中期", dur: 2 },
  { key: "ana", name: "分裂期：後期", dur: 2 },
  { key: "telo", name: "分裂期：終期（細胞質分裂）", dur: 2.5 },
];
const TOTAL = PHASES.reduce((s, p) => s + p.dur, 0);

// 染色体（2n = 4）：長い相同染色体2本、短い相同染色体2本。
// start は間期の核の中での位置と向き、plate は中期に赤道面で並ぶ高さ、waves・phase は間期の糸のうねり。
const CHROMS = [
  { len: 46, color: "#d0473a", start: [-18, -30, 0.35], plate: -72, waves: 2.2, phase: 0.3 },
  { len: 46, color: "#e98b3a", start: [14, 30, -0.35], plate: 24, waves: 2.4, phase: 1.9 },
  { len: 28, color: "#2f6fb3", start: [44, -6, 1.45], plate: -24, waves: 1.6, phase: 0.8 },
  { len: 28, color: "#3aa0c8", start: [-44, 10, 1.65], plate: 66, waves: 1.5, phase: 2.6 },
];

// 顕微鏡像での各時期の割合（観察される細胞数の割合 ≒ 各時期の長さの割合）
const FIELD_RATIO = [
  ["inter", "間期", 0.86],
  ["pro", "前期", 0.07],
  ["meta", "中期", 0.025],
  ["ana", "後期", 0.015],
  ["telo", "終期", 0.03],
];

function phaseAt(t) {
  let acc = 0;
  for (const p of PHASES) {
    if (t < acc + p.dur) return { ...p, p: (t - acc) / p.dur, start: acc };
    acc += p.dur;
  }
  return { ...PHASES[PHASES.length - 1], p: 1, start: TOTAL - PHASES[PHASES.length - 1].dur };
}

function dnaAt(t) {
  const ph = phaseAt(t);
  if (ph.key === "G1") return 2;
  if (ph.key === "S") return 2 + 2 * ph.p;
  if (ph.key === "telo" && ph.p > 0.85) return 2;
  return 4;
}

// 染色体を1本の「ひも」として描く。間期から分裂期まで同じ描き方で、凝縮の度合いなどを連続的に変える。
//   cond：凝縮の度合い（0＝細い糸状に広がる、1＝太く短い）
//   rep：DNAの複製が済んだ割合（0〜1）。複製された部分は2本（染色分体）に分かれて見える
//   bend：後期に極へ引かれる染色分体の「く」の字の曲がり（dir は引かれる向き、-1 左・1 右）
const ORIGINS = [0.18, 0.5, 0.82]; // 複製起点（1本の染色体に複数ある）
const smooth = (t) => {
  const u = clamp(t, 0, 1);
  return u * u * (3 - 2 * u);
};
function repShape(u, rep) {
  if (rep <= 0) return 0;
  if (rep >= 1) return 1;
  const h = rep * 0.2;
  let f = 0;
  for (const o of ORIGINS) f = Math.max(f, smooth((h - Math.abs(u - o)) / 0.035));
  return f;
}
function drawStrand(ctx, c, { x, y, ang, cond = 0, rep = 0, bend = 0, dir = 1, scale = 1, alpha = 1, sisters = true, gapScale = 1, wave = 1 }) {
  const L = lerp(c.len * 1.7, c.len, cond) * scale;
  const A = 7 * (1 - cond) * scale * wave;
  const lw = lerp(2, 3.4, cond) * Math.sqrt(scale);
  const gap = lerp(2.4, 2.4, cond) * Math.sqrt(scale) * gapScale;
  const ax = Math.cos(ang),
    ay = Math.sin(ang),
    nx = -ay,
    ny = ax;
  const N = 48;
  const point = (u, off) => {
    const along = (u - 0.5) * L;
    const perp = A * Math.sin(u * Math.PI * 2 * c.waves + c.phase) + dir * bend * Math.abs(u - 0.5) * L * 0.75 + off;
    return [x + ax * along + nx * perp, y + ay * along + ny * perp];
  };
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = c.color;
  ctx.lineWidth = lw;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (const s of sisters ? [-1, 1] : [0]) {
    ctx.beginPath();
    for (let i = 0; i <= N; i++) {
      const u = i / N;
      const [px, py] = point(u, s * gap * repShape(u, rep));
      i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
    }
    ctx.stroke();
  }
  // 動原体（染色分体どうしがくっついている所）
  const [mx, my] = point(0.5, 0);
  ctx.fillStyle = "#333";
  ctx.beginPath();
  ctx.arc(mx, my, lerp(2, 3.4, cond) * Math.sqrt(scale), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export default {
  mount(root) {
    const { canvas, ctx, W, H } = createCanvas(root, 720, 400, "体細胞分裂のアニメーションとDNA量のグラフ、または根端の顕微鏡像");
    const ui = controls(root);
    const st = { mode: "cell", t: 0, playing: false, started: false, seed: 7, counted: false, cycle: 20, picked: null };
    let field = makeField(st.seed);

    select(ui, {
      label: "表示",
      options: [
        { value: "cell", label: "1個の細胞の分裂とDNA量" },
        { value: "field", label: "根の先端（顕微鏡像）" },
      ],
      onChange: (v) => {
        st.mode = v;
        renderControls();
      },
    });
    const sub = document.createElement("div");
    root.appendChild(sub);
    const noteEl = note(root, "");

    function renderControls() {
      sub.innerHTML = "";
      const c = controls(sub);
      if (st.mode === "cell") {
        const pb = button(c, (st.started ? (st.playing ? "⏸ 一時停止" : "▶ 再開") : "▶ スタート"), () => {
          st.playing = !st.playing;
          st.started = true;
          pb.textContent = (st.started ? (st.playing ? "⏸ 一時停止" : "▶ 再開") : "▶ スタート");
        }, false);
        noteEl.innerHTML =
          "S期にDNAが複製されて2倍になり、分裂期の終わりに2つの娘細胞に等しく分配されて元の量に戻る。前期に染色体が凝縮し、中期に赤道面に並び、後期に染色分体が両極へ分かれる。植物細胞では終期に<strong>細胞板</strong>ができて細胞質が分かれる。";
      } else {
        button(c, "時期ごとに数える", () => (st.counted = true), false);
        button(c, "別の視野を見る", () => {
          st.seed += 1;
          field = makeField(st.seed);
          st.counted = false;
          st.picked = null;
        });
        slider(c, {
          label: "細胞周期の長さ",
          min: 10,
          max: 30,
          step: 1,
          value: st.cycle,
          format: (v) => `${v} 時間`,
          onInput: (v) => (st.cycle = v),
        });
        noteEl.innerHTML =
          "細胞をタップすると時期を表示する。分裂がさかんな根端分裂組織では、ある時期の細胞数の割合は、その時期にかかる時間の割合にほぼ等しい。<strong>各時期の時間 ＝ 細胞周期 × その時期の細胞数 ÷ 全細胞数</strong>。観察前に固定（酢酸アルコールなど）・解離（約60℃の希塩酸）・染色（酢酸オルセインなど）・押しつぶしを行う。";
      }
    }
    renderControls();

    canvas.addEventListener("click", (e) => {
      if (st.mode !== "field") return;
      const r = canvas.getBoundingClientRect();
      const x = ((e.clientX - r.left) / r.width) * W;
      const y = ((e.clientY - r.top) / r.height) * H;
      st.picked = field.cells.find((c) => x >= c.x && x <= c.x + c.w && y >= c.y && y <= c.y + c.h && c.inside) || null;
    });

    const anim = loop(
      root,
      (dt) => {
      if (st.mode === "cell" && st.playing) st.t = (st.t + dt) % TOTAL;
      ctx.clearRect(0, 0, W, H);
      if (st.mode === "cell") drawCellMode();
      else drawFieldMode();
      },
      { player: false },
    );

    // ---------- 1個の細胞 ----------
    function drawCellMode() {
      const ph = phaseAt(st.t);
      const cx = 220,
        cy = 200;
      // 細胞壁・細胞膜
      ctx.fillStyle = "#f3faf1";
      ctx.strokeStyle = "#6a9a5b";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.rect(40, 70, 360, 260);
      ctx.fill();
      ctx.stroke();
      text(ctx, ph.name, 220, 50, { align: "center", size: 16, bold: true });

      const poleL = 70,
        poleR = 370;
      const plateX = cx;
      const k = ph.key;
      const R_NUC = 75;
      const nucleus = (x, y, r, a) => {
        ctx.fillStyle = `rgba(239,228,245,${a})`;
        ctx.strokeStyle = `rgba(138,106,166,${a})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      };
      const nucleolus = (x, y, r, a) => {
        ctx.fillStyle = `rgba(168,136,192,${a})`;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      };
      // 赤の染色体を拡大して、複製で2本の染色分体になる様子を見せる（間期〜前期のはじめ）
      const inset = (cond, rep, a) => {
        if (a <= 0) return;
        const c = CHROMS[0];
        const bx = 300,
          by = 80,
          bw = 92,
          bh = 246;
        ctx.save();
        ctx.globalAlpha = a;
        ctx.strokeStyle = "rgba(208,71,58,0.45)";
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.moveTo(cx + c.start[0] + 30, cy + c.start[1] - 8);
        ctx.lineTo(bx, by + 30);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = "#ffffff";
        ctx.strokeStyle = COLORS.line;
        ctx.beginPath();
        ctx.rect(bx, by, bw, bh);
        ctx.fill();
        ctx.stroke();
        text(ctx, "赤の染色体", bx + bw / 2, by + 18, { align: "center", size: 12, color: COLORS.muted });
        text(ctx, "を拡大", bx + bw / 2, by + 33, { align: "center", size: 12, color: COLORS.muted });
        ctx.restore();
        drawStrand(ctx, c, { x: bx + bw / 2, y: by + 140, ang: Math.PI / 2, cond, rep, scale: 2.3, gapScale: 1.6, wave: 0.45, alpha: a });
      };
      const caption = (s) => text(ctx, s, cx, 358, { align: "center", size: 13, color: COLORS.purple, bold: true });

      // 紡錘体（前期に現れ、後期まで）
      if (k === "pro" || k === "meta" || k === "ana") {
        const a = k === "pro" ? clamp((ph.p - 0.3) / 0.7, 0, 1) : 1;
        ctx.strokeStyle = `rgba(90,110,100,${0.35 * a})`;
        ctx.lineWidth = 1;
        for (let i = -4; i <= 4; i++) {
          ctx.beginPath();
          ctx.moveTo(poleL, cy);
          ctx.quadraticCurveTo(plateX, cy + i * 28, poleR, cy);
          ctx.stroke();
        }
      }

      if (k === "G1" || k === "S" || k === "G2") {
        nucleus(cx, cy, R_NUC, 1);
        nucleolus(cx + 8, cy + 2, 10, 1);
        const rep = k === "G1" ? 0 : k === "S" ? ph.p : 1;
        CHROMS.forEach((c) => {
          const [sx, sy, ang] = c.start;
          drawStrand(ctx, c, { x: cx + sx, y: cy + sy, ang, cond: 0, rep });
        });
        inset(0, rep, 1);
        if (k === "G1") caption("染色体は細い糸状にほどけて核の中に広がっている");
        else if (k === "S") caption("複製起点から複製が進み、複製された部分が2本に分かれる");
        else caption("複製が終わり、どの染色体も2本の染色分体がくっついている");
      } else if (k === "pro") {
        // 核膜と核小体が消え、同じ染色体がその場で凝縮して太く短くなる
        nucleus(cx, cy, R_NUC, 1 - ph.p);
        nucleolus(cx + 8, cy + 2, 10, 1 - ph.p);
        const cond = ease(ph.p);
        CHROMS.forEach((c) => {
          const [sx, sy, ang] = c.start;
          drawStrand(ctx, c, { x: cx + sx, y: cy + sy, ang, cond, rep: 1 });
        });
        inset(cond, 1, 1 - clamp(ph.p / 0.4, 0, 1));
        caption("染色体が凝縮して太く短くなり、核膜が消える");
      } else if (k === "meta") {
        const m = ease(clamp(ph.p / 0.5, 0, 1));
        CHROMS.forEach((c) => {
          const [sx, sy, ang] = c.start;
          const x = lerp(cx + sx, plateX, m);
          const y = lerp(cy + sy, cy + c.plate, m);
          if (m > 0.6) {
            ctx.strokeStyle = "rgba(60,80,70,0.6)";
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(poleL, cy);
            ctx.lineTo(x - 4, y);
            ctx.moveTo(poleR, cy);
            ctx.lineTo(x + 4, y);
            ctx.stroke();
          }
          drawStrand(ctx, c, { x, y, ang: lerp(ang, Math.PI / 2, m), cond: 1, rep: 1 });
        });
        if (m > 0.8) text(ctx, "赤道面", plateX, 92, { align: "center", color: COLORS.muted, size: 12 });
        caption("染色体が赤道面に並ぶ");
      } else if (k === "ana") {
        // 2本の染色分体が分かれ、それぞれ1本の染色体として両極へ引かれる
        const m = ease(ph.p);
        CHROMS.forEach((c) => {
          const y = cy + c.plate * lerp(1, 0.55, m);
          const xl = lerp(plateX - 2.4, 105, m);
          const xr = lerp(plateX + 2.4, 335, m);
          const bend = clamp(m * 3, 0, 1);
          ctx.strokeStyle = "rgba(60,80,70,0.6)";
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(poleL, cy);
          ctx.lineTo(xl, y);
          ctx.moveTo(poleR, cy);
          ctx.lineTo(xr, y);
          ctx.stroke();
          drawStrand(ctx, c, { x: xl, y, ang: Math.PI / 2, cond: 1, sisters: false, bend, dir: -1 });
          drawStrand(ctx, c, { x: xr, y, ang: Math.PI / 2, cond: 1, sisters: false, bend, dir: 1 });
        });
        caption("染色分体が分かれて両極へ移動する");
      } else if (k === "telo") {
        // 極に着いた染色体が、間期と同じ糸状にほどけて新しい核に包まれる
        const m = ease(ph.p);
        const S = 0.68;
        [
          [110, 105, -1],
          [330, 335, 1],
        ].forEach(([nx, ex, dir]) => {
          nucleus(nx, cy, 55, m);
          nucleolus(nx + 8 * S, cy + 2 * S, 7, clamp((m - 0.6) / 0.4, 0, 1));
          CHROMS.forEach((c) => {
            const [sx, sy, ang] = c.start;
            drawStrand(ctx, c, {
              x: lerp(ex, nx + sx * S, m),
              y: lerp(cy + c.plate * 0.55, cy + sy * S, m),
              ang: lerp(Math.PI / 2, ang, m),
              cond: 1 - m,
              bend: 1 - m,
              dir,
              scale: lerp(1, S, m),
              sisters: false,
            });
          });
        });
        // 細胞板：中央から外側へ広がる
        const half = 130 * m;
        ctx.strokeStyle = "#4f7f44";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(plateX, cy - half);
        ctx.lineTo(plateX, cy + half);
        ctx.stroke();
        if (m > 0.3) text(ctx, "細胞板", plateX + 6, cy - half + 14, { color: "#4f7f44", size: 12, bold: true });
        caption("染色体がほどけて核ができ、細胞板で細胞質が分かれる");
      }

      // DNA量のグラフ
      const box = { x: 470, y: 90, w: 220, h: 210 };
      const { px, py } = axes(ctx, box, {
        xMin: 0,
        xMax: TOTAL,
        yMin: 0,
        yMax: 4.6,
        xLabel: "時間",
        yLabel: "細胞1個あたりのDNA量（相対値）",
        yTicks: [0, 2, 4],
      });
      const pts = [];
      for (let t = 0; t <= TOTAL; t += 0.05) pts.push([t, dnaAt(t)]);
      plotLine(ctx, pts, px, py, { color: COLORS.line, width: 2 });
      plotLine(
        ctx,
        pts.filter(([t]) => t <= st.t),
        px,
        py,
        { color: COLORS.purple, width: 3 },
      );
      ctx.fillStyle = COLORS.purple;
      ctx.beginPath();
      ctx.arc(px(st.t), py(dnaAt(st.t)), 5, 0, Math.PI * 2);
      ctx.fill();
      // 時期の帯
      let acc = 0;
      for (const p of PHASES) {
        const label = { G1: "G₁", S: "S", G2: "G₂", pro: "前", meta: "中", ana: "後", telo: "終" }[p.key];
        text(ctx, label, px(acc + p.dur / 2), box.y + box.h + 14, {
          size: 11,
          align: "center",
          color: p.key === phaseAt(st.t).key ? COLORS.ink : COLORS.muted,
          bold: p.key === phaseAt(st.t).key,
        });
        acc += p.dur;
      }
      text(ctx, "※アニメーションでは間期を短く表示", box.x, box.y + box.h + 50, { size: 11, color: COLORS.muted });
    }

    // ---------- 顕微鏡像 ----------
    function makeField(seed) {
      const r = rng(seed * 9973);
      const cells = [];
      const cw = 38,
        ch = 30;
      for (let row = 0; row < 13; row++) {
        for (let col = 0; col < 12; col++) {
          const x = 20 + col * cw + (row % 2) * (cw / 2) - cw / 2;
          const y = 10 + row * ch;
          let u = r(),
            kind = "inter";
          for (const [k, , ratio] of FIELD_RATIO) {
            if (u < ratio) {
              kind = k;
              break;
            }
            u -= ratio;
          }
          const cxm = x + cw / 2,
            cym = y + ch / 2;
          const inside = Math.hypot(cxm - 200, cym - 200) < 180;
          cells.push({ x, y, w: cw, h: ch, kind, inside, jitter: r() });
        }
      }
      return { cells };
    }

    function drawFieldMode() {
      ctx.save();
      ctx.fillStyle = "#222";
      ctx.fillRect(0, 0, 410, H);
      ctx.beginPath();
      ctx.arc(200, 200, 185, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = "#fbf6f3";
      ctx.fillRect(0, 0, 410, H);
      const stain = "#a3245a";
      for (const c of field.cells) {
        ctx.strokeStyle = "#cdb9b3";
        ctx.lineWidth = 1.2;
        ctx.strokeRect(c.x, c.y, c.w, c.h);
        const mx = c.x + c.w / 2,
          my = c.y + c.h / 2;
        ctx.fillStyle = stain;
        ctx.strokeStyle = stain;
        if (c.kind === "inter") {
          ctx.globalAlpha = 0.55;
          ctx.beginPath();
          ctx.ellipse(mx + (c.jitter - 0.5) * 6, my, 8, 7, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 1;
          ctx.beginPath();
          ctx.arc(mx + (c.jitter - 0.5) * 6 + 2, my - 1, 2, 0, Math.PI * 2);
          ctx.fill();
        } else if (c.kind === "pro") {
          ctx.lineWidth = 1.6;
          for (let i = 0; i < 6; i++) {
            const a = i + c.jitter * 6;
            ctx.beginPath();
            ctx.moveTo(mx + Math.cos(a) * 3, my + Math.sin(a) * 3);
            ctx.quadraticCurveTo(mx + Math.cos(a + 1) * 9, my + Math.sin(a + 1) * 7, mx + Math.cos(a) * 8, my + Math.sin(a) * 7);
            ctx.stroke();
          }
        } else if (c.kind === "meta") {
          ctx.lineWidth = 2;
          for (let i = -3; i <= 3; i++) {
            ctx.beginPath();
            ctx.moveTo(mx - 2, my + i * 3);
            ctx.lineTo(mx + 2, my + i * 3 + 1);
            ctx.stroke();
          }
        } else if (c.kind === "ana") {
          ctx.lineWidth = 2;
          for (const d of [-1, 1]) {
            for (let i = -2; i <= 2; i++) {
              ctx.beginPath();
              ctx.moveTo(mx + d * 6, my + i * 3);
              ctx.lineTo(mx + d * 10, my + i * 3.5);
              ctx.stroke();
            }
          }
        } else if (c.kind === "telo") {
          ctx.globalAlpha = 0.8;
          for (const d of [-1, 1]) {
            ctx.beginPath();
            ctx.ellipse(mx + d * 10, my, 5, 6, 0, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.globalAlpha = 1;
          ctx.strokeStyle = "#9b8a84";
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(mx, my - 9);
          ctx.lineTo(mx, my + 9);
          ctx.stroke();
        }
        if (st.picked === c) {
          ctx.strokeStyle = COLORS.orange;
          ctx.lineWidth = 3;
          ctx.strokeRect(c.x + 1, c.y + 1, c.w - 2, c.h - 2);
        }
      }
      ctx.restore();
      text(ctx, "酢酸オルセインで染色（×400 相当）", 200, H - 6, { align: "center", size: 11, color: "#ddd" });

      // 右側：結果
      const x0 = 430;
      text(ctx, "観察結果", x0, 40, { size: 15, bold: true });
      if (st.picked) {
        const name = FIELD_RATIO.find(([k]) => k === st.picked.kind)[1];
        text(ctx, `選んだ細胞：${name}`, x0, 64, { size: 13, color: COLORS.orange, bold: true });
      }
      const inside = field.cells.filter((c) => c.inside);
      if (!st.counted) {
        text(ctx, "「時期ごとに数える」を押すと", x0, 100, { size: 13, color: COLORS.muted });
        text(ctx, "視野内の細胞数と各時期の時間を表示", x0, 120, { size: 13, color: COLORS.muted });
        return;
      }
      const N = inside.length;
      text(ctx, "時期", x0, 96, { size: 12, color: COLORS.muted });
      text(ctx, "細胞数", x0 + 90, 96, { size: 12, color: COLORS.muted, align: "right" });
      text(ctx, `時間（周期 ${st.cycle} 時間）`, x0 + 270, 96, { size: 12, color: COLORS.muted, align: "right" });
      FIELD_RATIO.forEach(([k, name], i) => {
        const n = inside.filter((c) => c.kind === k).length;
        const y = 122 + i * 26;
        const hours = (st.cycle * n) / N;
        text(ctx, name, x0, y, { size: 14 });
        text(ctx, `${n}`, x0 + 90, y, { size: 14, align: "right", bold: true });
        text(ctx, hours >= 1 ? `${hours.toFixed(1)} 時間` : `${Math.round(hours * 60)} 分`, x0 + 270, y, { size: 14, align: "right" });
      });
      text(ctx, `合計 ${N} 個`, x0, 122 + 5 * 26 + 6, { size: 14, bold: true });
      text(ctx, "例：前期の時間", x0, 300, { size: 12, color: COLORS.muted });
      const np = inside.filter((c) => c.kind === "pro").length;
      text(ctx, `＝ ${st.cycle} 時間 × ${np} ÷ ${N}`, x0, 320, { size: 13 });
    }

    return { destroy: () => anim.stop() };
  },
};
