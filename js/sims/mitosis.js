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

// 染色体（2n = 4）：長い相同染色体2本、短い相同染色体2本
const CHROMS = [
  { len: 46, color: "#d0473a", start: [-30, -22, 0.6], plate: -60 },
  { len: 46, color: "#e98b3a", start: [26, 24, -0.5], plate: 20 },
  { len: 28, color: "#2f6fb3", start: [24, -30, 1.3], plate: -20 },
  { len: 28, color: "#3aa0c8", start: [-24, 28, 0.2], plate: 60 },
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

// 染色体1本（angle の向きに長さ len）。sister=true なら2本の染色分体
function drawChrom(ctx, x, y, len, angle, color, width, sister, alpha = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = color;
  ctx.lineCap = "round";
  ctx.lineWidth = width;
  const offs = sister ? [-width * 0.6, width * 0.6] : [0];
  for (const o of offs) {
    ctx.beginPath();
    ctx.moveTo(-len / 2, o);
    ctx.lineTo(len / 2, o);
    ctx.stroke();
  }
  ctx.fillStyle = "#333";
  ctx.beginPath();
  ctx.arc(0, 0, width * 0.55, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// 後期の染色分体（極の方へ引かれて「く」の字になる）
function drawPulled(ctx, x, y, len, dir, color, width) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x - dir * len * 0.35, y - len * 0.45);
  ctx.lineTo(x, y);
  ctx.lineTo(x - dir * len * 0.35, y + len * 0.45);
  ctx.stroke();
  ctx.fillStyle = "#333";
  ctx.beginPath();
  ctx.arc(x, y, width * 0.6, 0, Math.PI * 2);
  ctx.fill();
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
        { value: "field", label: "タマネギの根端（顕微鏡像）" },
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

      // 紡錘体
      if (k === "pro" || k === "meta" || k === "ana") {
        const a = k === "pro" ? ph.p : 1;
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
        // 核（染色体は糸状に広がっていて見えにくい）
        ctx.fillStyle = "#efe4f5";
        ctx.strokeStyle = "#8a6aa6";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(cx, cy, 75, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#a888c0";
        ctx.beginPath();
        ctx.arc(cx + 22, cy - 18, 13, 0, Math.PI * 2);
        ctx.fill();
        const copies = k === "G1" ? 1 : k === "S" ? 1 + ph.p : 2;
        CHROMS.forEach((c, i) => {
          for (let j = 0; j < Math.floor(copies + 0.001) + (copies % 1 > 0 ? 1 : 0); j++) {
            const a = j === 1 && copies < 2 ? copies - 1 : 1;
            ctx.globalAlpha = 0.45 * a;
            ctx.strokeStyle = c.color;
            ctx.lineWidth = 1.3;
            ctx.beginPath();
            const [sx, sy] = c.start;
            for (let s = 0; s <= 40; s++) {
              const u = s / 40;
              const x = cx + sx + Math.cos(u * 12 + i) * 18 + (u - 0.5) * 30 + j * 3;
              const y = cy + sy + Math.sin(u * 9 + i * 2) * 14 + j * 3;
              s ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
            }
            ctx.stroke();
          }
        });
        ctx.globalAlpha = 1;
        if (k === "S") text(ctx, "DNAの複製", cx, cy + 100, { align: "center", color: COLORS.purple, bold: true });
      } else if (k === "pro") {
        // 核膜が消え、染色体が凝縮して太く短くなる
        ctx.strokeStyle = `rgba(138,106,166,${1 - ph.p})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(cx, cy, 75, 0, Math.PI * 2);
        ctx.stroke();
        CHROMS.forEach((c) => {
          const [sx, sy, ang] = c.start;
          drawChrom(ctx, cx + sx, cy + sy, c.len * lerp(1.6, 1, ph.p), ang, c.color, lerp(2, 6, ph.p), true, lerp(0.4, 1, ph.p));
        });
      } else if (k === "meta") {
        const m = ease(clamp(ph.p / 0.5, 0, 1));
        CHROMS.forEach((c) => {
          const [sx, sy, ang] = c.start;
          const x = lerp(cx + sx, plateX, m);
          const y = lerp(cy + sy, cy + c.plate, m);
          drawChrom(ctx, x, y, c.len, lerp(ang, Math.PI / 2, m), c.color, 6, true);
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
        });
        if (m > 0.8) text(ctx, "赤道面", plateX, 92, { align: "center", color: COLORS.muted, size: 12 });
      } else if (k === "ana") {
        const m = ease(ph.p);
        CHROMS.forEach((c) => {
          const y = cy + c.plate * lerp(1, 0.55, m);
          const xl = lerp(plateX - 6, 105, m);
          const xr = lerp(plateX + 6, 335, m);
          drawPulled(ctx, xl, y, c.len, -1, c.color, 5);
          drawPulled(ctx, xr, y, c.len, 1, c.color, 5);
          ctx.strokeStyle = "rgba(60,80,70,0.6)";
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(poleL, cy);
          ctx.lineTo(xl, y);
          ctx.moveTo(poleR, cy);
          ctx.lineTo(xr, y);
          ctx.stroke();
        });
      } else if (k === "telo") {
        const m = ease(ph.p);
        for (const nx of [110, 330]) {
          ctx.fillStyle = `rgba(239,228,245,${m})`;
          ctx.strokeStyle = `rgba(138,106,166,${m})`;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(nx, cy, 55, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          CHROMS.forEach((c, i) => {
            drawChrom(
              ctx,
              nx + (i - 1.5) * 10,
              cy + c.plate * 0.45,
              c.len * lerp(0.9, 1.3, m),
              Math.PI / 2 + i * 0.3 * m,
              c.color,
              lerp(5, 1.5, m),
              false,
              lerp(1, 0.5, m),
            );
          });
        }
        // 細胞板：中央から外側へ広がる
        const half = 130 * m;
        ctx.strokeStyle = "#4f7f44";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(plateX, cy - half);
        ctx.lineTo(plateX, cy + half);
        ctx.stroke();
        if (m > 0.3) text(ctx, "細胞板", plateX + 6, cy - half + 14, { color: "#4f7f44", size: 12, bold: true });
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
