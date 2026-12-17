// 体細胞分裂：1個の細胞の分裂の様子とDNA量の変化、根端の顕微鏡像での観察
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
  lerp,
  ease,
  clamp,
  COLORS,
} from "./lib.js";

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

// 問題の表の細胞数（間期・前期・中期・後期・終期）
const TABLES = {
  lesson: { label: "授業用の問題の表（タマネギ・400個）", tag: "授業用の問題の条件", counts: [352, 24, 8, 6, 10] },
  practice: { label: "問題演習の表（ニンニク・600個）", tag: "問題演習の条件", counts: [540, 30, 12, 6, 12] },
};

// 観察の手順で使う材料と薬品（授業用・問題演習）
const PROCS = {
  lesson: {
    label: "授業用の問題（タマネギ・操作1〜4）",
    tag: "授業用の問題の条件",
    plant: "タマネギ",
    ops: ["操作1", "操作2", "操作3", "操作4"],
    fix: "45％酢酸に10分間浸す",
    fixShort: "45％酢酸",
    mac: "約60℃の3％塩酸に数分間浸し、水で洗う",
    macShort: "3％塩酸（約60℃）",
    stain: "酢酸オルセイン",
  },
  practice: {
    label: "問題演習（ニンニク・操作ア〜エ）",
    tag: "問題演習の条件",
    plant: "ニンニク",
    ops: ["操作イ", "操作エ", "操作ア", "操作ウ"],
    fix: "酢酸・エタノール（1：3）の液に浸す",
    fixShort: "酢酸：エタノール＝1：3",
    mac: "約60℃の希塩酸に数分間浸し、水で洗う",
    macShort: "希塩酸（約60℃）",
    stain: "酢酸カーミン",
  },
};

// 問題データの simPresets で選べる名前
export const PRESETS = ["mitosis-01", "mitosis-01-p", "mitosis-02", "mitosis-02-p"];
const PRESET_STATE = {
  "mitosis-01": { mode: "proc", proc: "lesson" },
  "mitosis-01-p": { mode: "proc", proc: "practice" },
  "mitosis-02": { mode: "field", table: "lesson", known: "cycle", cycle: 20 },
  "mitosis-02-p": { mode: "field", table: "practice", known: "meta", meta: 18 },
};

const PROC_STEPS = [
  { key: "cut", title: "根の先端を切り取る" },
  { key: "fix", title: "固定", op: 0 },
  { key: "mac", title: "解離", op: 1 },
  { key: "stain", title: "染色", op: 2 },
  { key: "squash", title: "押しつぶし", op: 3 },
  { key: "scope", title: "顕微鏡で観察する" },
];

const fmtTime = (h) => (h >= 1 ? `${Math.round(h * 10) / 10} 時間` : `${Math.round(h * 600) / 10} 分`);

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
function drawStrand(
  ctx,
  c,
  { x, y, ang, cond = 0, rep = 0, bend = 0, dir = 1, scale = 1, alpha = 1, sisters = true, gapScale = 1, wave = 1 },
) {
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
  mount(root, { preset } = {}) {
    const { canvas, ctx, W, H } = createCanvas(
      root,
      720,
      400,
      "体細胞分裂のアニメーションとDNA量のグラフ、根端の顕微鏡像と細胞数からの時間の求め方、観察の手順",
    );
    const ui = controls(root);
    const st = {
      mode: "cell",
      t: 0,
      playing: false,
      started: false,
      seed: 7,
      counted: false,
      cycle: 20,
      meta: 18,
      known: "cycle",
      table: "field",
      picked: null,
      kind: "plant",
      proc: "lesson",
      step: 0,
      ...(PRESET_STATE[preset] || {}),
    };
    if (PRESET_STATE[preset] && st.mode === "field") st.counted = true;
    let field = makeField(st.seed);

    select(ui, {
      label: "表示",
      value: st.mode,
      options: [
        { value: "cell", label: "1個の細胞の分裂とDNA量" },
        { value: "field", label: "根の先端（顕微鏡像）と各時期の時間" },
        { value: "proc", label: "観察の手順（固定・解離・染色・押しつぶし）" },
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
        const pb = button(
          c,
          st.started ? (st.playing ? "⏸ 一時停止" : "▶ 再開") : "▶ スタート",
          () => {
            st.playing = !st.playing;
            st.started = true;
            pb.textContent = st.started ? (st.playing ? "⏸ 一時停止" : "▶ 再開") : "▶ スタート";
          },
          false,
        );
        select(c, {
          label: "細胞",
          value: st.kind,
          options: [
            { value: "plant", label: "植物細胞（細胞壁あり）" },
            { value: "animal", label: "動物細胞" },
          ],
          onChange: (v) => (st.kind = v),
        });
        noteEl.innerHTML =
          "S期にDNAが複製されて2倍になり、分裂期の終わりに2つの娘細胞に等しく分配されて元の量に戻る。前期に染色体が凝縮し、中期に赤道面に並び、後期に染色分体が両極へ分かれる。終期の細胞質分裂は、植物細胞では中央に<strong>細胞板</strong>ができて仕切られ、動物細胞では<strong>細胞膜が外側からくびれて</strong>分かれる。動物細胞では中心体が紡錘体の両極になる。";
      } else if (st.mode === "field") {
        select(c, {
          label: "数える細胞",
          value: st.table,
          options: [
            { value: "field", label: "この視野の細胞" },
            ...Object.entries(TABLES).map(([value, t]) => ({ value, label: t.label })),
          ],
          onChange: (v) => {
            st.table = v;
            st.counted = v !== "field" || st.counted;
          },
        });
        button(c, "時期ごとに数える", () => (st.counted = true), false);
        button(c, "別の視野を見る", () => {
          st.seed += 1;
          field = makeField(st.seed);
          st.counted = st.table !== "field" && st.counted;
          st.picked = null;
        });
        const c2 = controls(sub);
        select(c2, {
          label: "わかっている時間",
          value: st.known,
          options: [
            { value: "cycle", label: "細胞周期の長さ" },
            { value: "meta", label: "中期の長さ" },
          ],
          onChange: (v) => {
            st.known = v;
            renderControls();
          },
        });
        if (st.known === "cycle")
          slider(c2, {
            label: "細胞周期の長さ",
            min: 10,
            max: 30,
            step: 1,
            value: st.cycle,
            format: (v) => `${v} 時間`,
            onInput: (v) => (st.cycle = v),
          });
        else
          slider(c2, {
            label: "中期の長さ",
            min: 5,
            max: 60,
            step: 1,
            value: st.meta,
            format: (v) => `${v} 分`,
            onInput: (v) => (st.meta = v),
          });
        noteEl.innerHTML =
          "細胞をタップすると時期を表示する。分裂がさかんな根端分裂組織では、細胞がばらばらの時期にあるので、ある時期の細胞数の割合は、その時期にかかる時間の割合にほぼ等しい。<strong>各時期の時間 ＝ 細胞周期 × その時期の細胞数 ÷ 全細胞数</strong>。逆に、ある時期の時間がわかっていれば <strong>細胞周期 ＝ その時期の時間 × 全細胞数 ÷ その時期の細胞数</strong>。問題の表の数は、いくつもの視野で数えた合計（図の視野は例）。";
      } else {
        select(c, {
          label: "材料と薬品",
          value: st.proc,
          options: Object.entries(PROCS).map(([value, p]) => ({ value, label: p.label })),
          onChange: (v) => ((st.proc = v), go(0)),
        });
        const back = button(c, "← 前へ", () => go(st.step - 1));
        const fwd = button(c, "次へ →", () => go(st.step + 1), false);
        const go = (i) => {
          st.step = clamp(i, 0, PROC_STEPS.length - 1);
          back.disabled = st.step === 0;
          fwd.disabled = st.step === PROC_STEPS.length - 1;
        };
        go(st.step);
        noteEl.innerHTML =
          "観察の手順は <strong>固定 → 解離 → 染色 → 押しつぶし</strong>。固定で細胞をそのときの状態に保ち、解離で細胞どうしを離れやすくし、染色で核や染色体を赤く染め、押しつぶして細胞を一層に広げる。顕微鏡は低倍率で目的の細胞を探して視野の中央に移してから高倍率に替える。";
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
        else if (st.mode === "field") drawFieldMode();
        else drawProcMode();
      },
      { player: false },
    );

    // ---------- 1個の細胞 ----------
    function drawCellMode() {
      const ph = phaseAt(st.t);
      const cx = 220,
        cy = 200;
      const animal = st.kind === "animal";
      // 動物細胞のくびれ（終期に細胞膜が外側から中央へくびれる）
      const furrow = animal && ph.key === "telo" ? ease(ph.p) : 0;
      if (!animal) {
        // 細胞壁・細胞膜
        ctx.fillStyle = "#f3faf1";
        ctx.strokeStyle = "#6a9a5b";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.rect(40, 70, 360, 260);
        ctx.fill();
        ctx.stroke();
      } else {
        // 細胞膜だけ（細胞壁はない）
        ctx.fillStyle = "#fdf3ef";
        ctx.strokeStyle = "#c0786a";
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let i = 0; i <= 120; i++) {
          const a = (i / 120) * Math.PI * 2;
          const pinch = 1 - furrow * 0.9 * Math.exp(-((Math.cos(a) / 0.28) ** 2));
          const x = cx + 178 * Math.cos(a),
            y = cy + 128 * Math.sin(a) * pinch;
          i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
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

      if (animal && (k === "pro" || k === "meta" || k === "ana")) {
        ctx.fillStyle = "#5a6e64";
        for (const px of [poleL, poleR]) {
          ctx.beginPath();
          ctx.arc(px, cy, 4, 0, Math.PI * 2);
          ctx.fill();
        }
        if (k === "meta") text(ctx, "中心体", poleL, cy + 22, { align: "center", size: 12, color: COLORS.muted });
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
        if (!animal) {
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
        } else {
          if (m > 0.3) {
            arrow(ctx, plateX, 58, plateX, cy - 128 * (1 - m * 0.9) - 4, { color: "#c0786a", width: 2, head: 7 });
            arrow(ctx, plateX, 342, plateX, cy + 128 * (1 - m * 0.9) + 4, { color: "#c0786a", width: 2, head: 7 });
          }
          caption("染色体がほどけて核ができ、細胞膜が外側からくびれて分かれる");
        }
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
      text(ctx, "染色した根端の細胞（×400 相当）", 200, H - 6, { align: "center", size: 12, color: "#ddd" });

      // 右側：結果
      const x0 = 430;
      const tb = TABLES[st.table];
      if (tb) {
        text(ctx, tb.tag, x0, 24, { size: 13, bold: true, color: COLORS.blue });
        text(ctx, "問題の表の細胞数（視野の図は例）", x0, 44, { size: 13, bold: true });
      } else text(ctx, "観察結果（この視野）", x0, 40, { size: 15, bold: true });
      if (st.picked) {
        const name = FIELD_RATIO.find(([k]) => k === st.picked.kind)[1];
        text(ctx, `選んだ細胞：${name}`, x0, 66, { size: 13, color: COLORS.orange, bold: true });
      }
      if (!st.counted) {
        text(ctx, "「時期ごとに数える」を押すと", x0, 100, { size: 13, color: COLORS.muted });
        text(ctx, "視野内の細胞数と各時期の時間を表示", x0, 120, { size: 13, color: COLORS.muted });
        return;
      }
      const inside = field.cells.filter((c) => c.inside);
      const counts = tb ? tb.counts : FIELD_RATIO.map(([k]) => inside.filter((c) => c.kind === k).length);
      const N = counts.reduce((a, b) => a + b, 0);
      const nDiv = counts.slice(1).reduce((a, b) => a + b, 0);
      // 細胞周期の長さ（時間）。中期の長さがわかっているときは逆算する
      const nMeta = counts[2];
      const cycle = st.known === "cycle" ? st.cycle : nMeta ? ((st.meta / 60) * N) / nMeta : null;
      text(ctx, "時期", x0, 92, { size: 12, color: COLORS.muted });
      text(ctx, "細胞数", x0 + 120, 92, { size: 12, color: COLORS.muted, align: "right" });
      text(ctx, "時間", x0 + 270, 92, { size: 12, color: COLORS.muted, align: "right" });
      const row = (name, n, y, bold = false) => {
        text(ctx, name, x0, y, { size: 14, bold });
        text(ctx, `${n}`, x0 + 120, y, { size: 14, align: "right", bold: true });
        if (cycle) text(ctx, fmtTime((cycle * n) / N), x0 + 270, y, { size: 14, align: "right", bold });
      };
      FIELD_RATIO.forEach(([, name], i) => row(name, counts[i], 114 + i * 23));
      ctx.strokeStyle = COLORS.line;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x0, 216);
      ctx.lineTo(x0 + 275, 216);
      ctx.stroke();
      row("分裂期の合計", nDiv, 236, true);
      text(ctx, `合計 ${N} 個`, x0, 262, { size: 14, bold: true });
      if (cycle) text(ctx, `細胞周期 ${fmtTime(cycle)}`, x0 + 270, 262, { size: 14, align: "right", bold: true, color: COLORS.purple });

      // 求め方
      const lines = [];
      if (st.known === "cycle") {
        lines.push(["時間 ＝ 細胞周期 × 細胞数 ÷ 全細胞数", COLORS.purple]);
        lines.push([`分裂期 ＝ ${st.cycle}時間 × ${nDiv} ÷ ${N} ＝ ${fmtTime((st.cycle * nDiv) / N)}`]);
        lines.push([`中期 ＝ ${st.cycle}時間 × ${nMeta} ÷ ${N} ＝ ${fmtTime((st.cycle * nMeta) / N)}`]);
      } else if (cycle) {
        const min = (cycle * 60).toFixed(0);
        lines.push(["中期の時間から細胞周期を逆算する", COLORS.purple]);
        lines.push([`細胞周期 ＝ ${st.meta}分 × ${N} ÷ ${nMeta}`]);
        lines.push([`　　　　 ＝ ${min}分 ＝ ${fmtTime(cycle)}`]);
        lines.push([`後期 ＝ ${min}分 × ${counts[3]} ÷ ${N} ＝ ${fmtTime((cycle * counts[3]) / N)}`]);
      } else lines.push(["この視野には中期の細胞がない。別の視野を見る", COLORS.red]);
      lines.forEach(([l, color], i) => text(ctx, l, x0, 298 + i * 23, { size: 13, color: color || COLORS.ink, bold: i === 0 }));
    }

    // ---------- 観察の手順 ----------
    const STAIN = "#a3245a";
    // 小さな細胞の集まり。gap：細胞どうしのすき間、stained：核が染まっているか、layers：重なり
    function cellPatch(x, y, cols, rows, size, { gap = 0, stained = false, figure = true, jitter = 0 } = {}) {
      const r = rng(11);
      for (let j = 0; j < rows; j++)
        for (let i = 0; i < cols; i++) {
          const dx = (r() - 0.5) * jitter,
            dy = (r() - 0.5) * jitter;
          const cxp = x + i * (size + gap) + dx,
            cyp = y + j * (size + gap) + dy;
          ctx.fillStyle = "#fbf6f3";
          ctx.strokeStyle = "#b9a49c";
          ctx.lineWidth = 1.2;
          ctx.fillRect(cxp, cyp, size, size);
          ctx.strokeRect(cxp, cyp, size, size);
          const mx = cxp + size / 2,
            my = cyp + size / 2;
          const col = stained ? STAIN : "#c9bfc6";
          ctx.fillStyle = col;
          ctx.strokeStyle = col;
          if (figure && (i + j * 3) % 7 === 3) {
            // 分裂中の細胞（中期の染色体）
            ctx.lineWidth = 2;
            for (let k = -2; k <= 2; k++) {
              ctx.beginPath();
              ctx.moveTo(mx - 2, my + k * size * 0.1);
              ctx.lineTo(mx + 2, my + k * size * 0.1 + 1);
              ctx.stroke();
            }
          } else {
            ctx.globalAlpha = stained ? 0.7 : 0.6;
            ctx.beginPath();
            ctx.arc(mx, my, size * 0.2, 0, Math.PI * 2);
            ctx.fill();
            ctx.globalAlpha = 1;
          }
        }
    }

    function vial(x, y, w, h, liquid, label) {
      ctx.fillStyle = liquid;
      ctx.fillRect(x + 2, y + h * 0.35, w - 4, h * 0.65 - 2);
      ctx.strokeStyle = COLORS.muted;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + h);
      ctx.lineTo(x + w, y + h);
      ctx.lineTo(x + w, y);
      ctx.stroke();
      // 根の先端（白い小片）
      for (let i = 0; i < 3; i++) {
        ctx.fillStyle = "#f6efe2";
        ctx.strokeStyle = "#b89a7a";
        ctx.lineWidth = 1.2;
        roundRect(ctx, x + 14 + (i * (w - 36)) / 2, y + h * 0.55 + (i % 2) * 14, 8, 26, 4);
        ctx.fill();
        ctx.stroke();
      }
      text(ctx, label, x + w / 2, y + h + 22, { size: 13, align: "center", bold: true, color: COLORS.purple });
    }

    function zoomFrame(x, y, w, h, title) {
      ctx.strokeStyle = COLORS.line;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x, y, w, h);
      text(ctx, title, x + w / 2, y - 8, { size: 12, align: "center", color: COLORS.muted });
    }

    // 根の縦断面（先端が下）
    function rootDiagram(x, yTop, yTip) {
      const hw = 34;
      const outline = () => {
        ctx.beginPath();
        ctx.moveTo(x - hw, yTop);
        ctx.lineTo(x - hw, yTip - 46);
        ctx.quadraticCurveTo(x - hw, yTip, x, yTip);
        ctx.quadraticCurveTo(x + hw, yTip, x + hw, yTip - 46);
        ctx.lineTo(x + hw, yTop);
      };
      // 根毛
      ctx.strokeStyle = "#c9b393";
      ctx.lineWidth = 1.2;
      for (let y = yTop + 8; y < yTop + 90; y += 9) {
        for (const d of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(x + d * hw, y);
          ctx.lineTo(x + d * (hw + 16 + ((y * 7) % 9)), y - 5);
          ctx.stroke();
        }
      }
      ctx.save();
      outline();
      ctx.closePath();
      ctx.fillStyle = "#fbf3e6";
      ctx.fill();
      ctx.clip();
      // 細胞の行：上から 成熟した部分 → 伸長帯 → 分裂組織 → 根冠
      const zMer = yTip - 98,
        zCap = yTip - 34;
      let y = yTop;
      const cols = 6,
        cw = (hw * 2) / cols;
      while (y < zCap) {
        const hgt = y < zMer - 120 ? 30 : y < zMer ? lerp(30, 10, (y - (zMer - 120)) / 120) : 9.5;
        for (let i = 0; i < cols; i++) {
          const x1 = x - hw + i * cw;
          ctx.strokeStyle = "#c9b393";
          ctx.lineWidth = 1;
          ctx.strokeRect(x1, y, cw, hgt);
          const mer = y >= zMer;
          ctx.fillStyle = mer ? "rgba(163,36,90,0.55)" : "rgba(163,36,90,0.25)";
          ctx.beginPath();
          ctx.arc(x1 + cw / 2, y + hgt / 2, mer ? 2.4 : 1.8, 0, Math.PI * 2);
          ctx.fill();
          if (mer && (i * 5 + Math.round(y)) % 4 === 0) {
            ctx.strokeStyle = STAIN;
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.moveTo(x1 + cw / 2 - 3, y + hgt / 2);
            ctx.lineTo(x1 + cw / 2 + 3, y + hgt / 2);
            ctx.stroke();
          }
        }
        y += hgt;
      }
      // 根冠
      ctx.fillStyle = "#efe3cf";
      ctx.fillRect(x - hw, zCap, hw * 2, yTip - zCap);
      ctx.strokeStyle = "#c9b393";
      for (let k = 0; k < 4; k++) {
        ctx.beginPath();
        ctx.arc(x, zCap - 30, 34 + k * 9, Math.PI * 0.2, Math.PI * 0.8);
        ctx.stroke();
      }
      ctx.restore();
      ctx.strokeStyle = "#b89a7a";
      ctx.lineWidth = 2;
      outline();
      ctx.stroke();
      // 分裂組織を囲む
      ctx.strokeStyle = COLORS.orange;
      ctx.lineWidth = 2.5;
      ctx.strokeRect(x - hw - 4, zMer - 2, hw * 2 + 8, zCap - zMer + 4);
      // ラベル
      const lab = (yy, ty, s1, s2, color = COLORS.ink) => {
        ctx.strokeStyle = COLORS.muted;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x + hw + 6, yy);
        ctx.lineTo(x + hw + 40, ty - 4);
        ctx.stroke();
        text(ctx, s1, x + hw + 46, ty, { size: 13, bold: true, color });
        if (s2) text(ctx, s2, x + hw + 46, ty + 18, { size: 12, color: COLORS.muted });
      };
      lab(yTop + 50, yTop + 40, "根毛のある部分", "");
      lab(zMer - 70, zMer - 76, "伸長帯", "細胞が縦に長く伸びる");
      lab((zMer + zCap) / 2, zMer + 6, "分裂組織（根端分裂組織）", "分裂中の細胞が多い", COLORS.orange);
      lab(yTip - 16, yTip - 4, "根冠", "分裂組織を保護する");
      return { zMer, zCap };
    }

    function drawProcMode() {
      const P = PROCS[st.proc];
      const stp = PROC_STEPS[st.step];
      const x0 = 452;
      ctx.fillStyle = "#f3f7f5";
      ctx.fillRect(440, 0, 280, H);
      text(ctx, P.tag, x0, 24, { size: 13, bold: true, color: COLORS.blue });
      const opLabel = stp.op !== undefined ? `（${P.ops[stp.op]}）` : "";
      text(ctx, `${["①", "②", "③", "④", "⑤", "⑥"][st.step]} ${stp.title}${opLabel}`, x0, 52, { size: 17, bold: true, color: COLORS.green });
      const say = (lines) => lines.forEach(([l, o = {}], i) => text(ctx, l, x0, 84 + i * 22, { size: 13, ...o }));
      // 手順の流れ（下）
      ["固定", "解離", "染色", "押しつぶし"].forEach((name, i) => {
        const on = stp.op === i;
        const bx = x0 + i * 64;
        text(ctx, `${P.ops[i].replace("操作", "")}`, bx, H - 40, { size: 12, color: on ? COLORS.green : COLORS.muted, bold: on });
        text(ctx, name, bx, H - 20, { size: 13, color: on ? COLORS.green : COLORS.muted, bold: on });
        if (i < 3) text(ctx, "→", bx + (name.length > 2 ? 60 : 36), H - 20, { size: 12, color: COLORS.muted });
      });

      if (stp.key === "cut") {
        rootDiagram(110, 20, 372);
        ctx.strokeStyle = COLORS.red;
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.moveTo(60, 200);
        ctx.lineTo(160, 200);
        ctx.stroke();
        ctx.setLineDash([]);
        text(ctx, "ここで切る", 8, 220, { size: 12, color: COLORS.red, bold: true });
        say([
          [`${P.plant}の根の先端を切り取る。`],
          [st.proc === "practice" ? "（先端から約5 mm）" : "", { color: COLORS.muted }],
          ["分裂しているのは、根冠のすぐ内側の"],
          ["分裂組織（根端分裂組織）の細胞。", { bold: true, color: COLORS.orange }],
          ["根冠は分裂組織を保護する部分で、"],
          ["先端から離れた部分（伸長帯より上）"],
          ["では分裂はほとんど見られない。"],
        ]);
      } else if (stp.key === "fix") {
        vial(60, 120, 110, 150, "rgba(214,236,247,0.8)", P.fixShort);
        zoomFrame(220, 90, 190, 190, "細胞（拡大）");
        cellPatch(236, 106, 5, 5, 31, { stained: false });
        text(ctx, "分裂の途中の形のまま止まる", 315, 306, { size: 13, align: "center", bold: true, color: COLORS.purple });
        say([
          [`${P.fix}。`, { bold: true, color: COLORS.purple }],
          ["目的：細胞を殺して生命活動を止め、"],
          ["そのときの状態（分裂の途中の形）", { bold: true }],
          ["に保つ。", { bold: true }],
          ["固定しないと、観察の途中で細胞の"],
          ["状態が変わってしまう。"],
        ]);
      } else if (stp.key === "mac") {
        // 湯せん
        ctx.fillStyle = "rgba(240,180,140,0.35)";
        ctx.fillRect(40, 190, 160, 88);
        ctx.strokeStyle = COLORS.muted;
        ctx.lineWidth = 2;
        ctx.strokeRect(40, 190, 160, 88);
        vial(85, 130, 70, 140, "rgba(230,240,214,0.9)", P.macShort);
        text(ctx, "約60℃の湯で温める", 120, 318, { size: 12, align: "center", color: COLORS.red });
        zoomFrame(236, 70, 180, 116, "解離の前");
        cellPatch(250, 82, 5, 3, 30, { stained: false });
        zoomFrame(236, 214, 180, 130, "解離の後");
        cellPatch(244, 224, 5, 3, 30, { gap: 6, jitter: 6, stained: false });
        text(ctx, "細胞どうしが離れやすくなる", 326, 364, { size: 13, align: "center", bold: true, color: COLORS.purple });
        say([
          [`${P.mac}。`, { bold: true, color: COLORS.purple }],
          ["目的：細胞どうしを接着している物質を"],
          ["分解して、細胞を離れやすくする。", { bold: true }],
          ["こうしておくと、押しつぶしたときに"],
          ["細胞がばらばらになって一層に広がる。"],
          ["塩酸が残ると染色しにくいので水で洗う。", { color: COLORS.muted }],
        ]);
      } else if (stp.key === "stain") {
        // スライドガラスと染色液
        ctx.fillStyle = "rgba(214,236,247,0.6)";
        ctx.fillRect(30, 230, 180, 16);
        ctx.strokeStyle = COLORS.muted;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(30, 230, 180, 16);
        ctx.fillStyle = "#f6efe2";
        roundRect(ctx, 108, 218, 26, 12, 5);
        ctx.fill();
        ctx.fillStyle = "rgba(163,36,90,0.45)";
        ctx.beginPath();
        ctx.ellipse(121, 224, 22, 9, 0, 0, Math.PI * 2);
        ctx.fill();
        // スポイト
        ctx.fillStyle = "#e9e1d6";
        ctx.strokeStyle = COLORS.muted;
        ctx.fillRect(115, 90, 12, 90);
        ctx.strokeRect(115, 90, 12, 90);
        ctx.fillStyle = "#c9a0b0";
        roundRect(ctx, 110, 70, 22, 26, 8);
        ctx.fill();
        ctx.fillStyle = STAIN;
        ctx.beginPath();
        ctx.arc(121, 200, 5, 0, Math.PI * 2);
        ctx.fill();
        text(ctx, P.stain, 121, 280, { size: 13, align: "center", bold: true, color: STAIN });
        zoomFrame(236, 90, 190, 190, "細胞（拡大）");
        cellPatch(252, 106, 5, 5, 31, { stained: true, gap: 0 });
        text(ctx, "核と染色体が赤く染まる", 331, 306, { size: 13, align: "center", bold: true, color: STAIN });
        say([
          [`スライドガラスにのせ、${P.stain}`, { bold: true, color: COLORS.purple }],
          ["を1滴落として数分間おく。", { bold: true, color: COLORS.purple }],
          ["目的：核や染色体を赤く染めて、"],
          ["見やすくする。", { bold: true }],
          ["細胞質はほとんど染まらないので、"],
          ["染色体の形から時期を見分けられる。"],
        ]);
      } else if (stp.key === "squash") {
        // 横から見た図：指・ろ紙・カバーガラス・根・スライドガラス
        ctx.fillStyle = "rgba(214,236,247,0.6)";
        ctx.fillRect(20, 250, 150, 14);
        ctx.strokeStyle = COLORS.muted;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(20, 250, 150, 14);
        ctx.fillStyle = "rgba(163,36,90,0.5)";
        ctx.fillRect(62, 244, 66, 6);
        ctx.fillStyle = "rgba(214,236,247,0.9)";
        ctx.fillRect(48, 239, 94, 5);
        ctx.strokeRect(48, 239, 94, 5);
        ctx.fillStyle = "#f4f1e8";
        ctx.fillRect(40, 230, 110, 9);
        ctx.strokeRect(40, 230, 110, 9);
        ctx.fillStyle = "#f2cfb8";
        ctx.strokeStyle = "#b98d70";
        roundRect(ctx, 70, 150, 50, 78, 20);
        ctx.fill();
        ctx.stroke();
        arrow(ctx, 95, 110, 95, 146, { color: COLORS.red, width: 3 });
        text(ctx, "上から指で押す", 95, 100, { size: 12, align: "center", color: COLORS.red, bold: true });
        text(ctx, "ろ紙", 176, 236, { size: 12, color: COLORS.muted });
        text(ctx, "カバーガラス", 176, 256, { size: 12, color: COLORS.muted });
        text(ctx, "根の先端", 4, 214, { size: 12, color: COLORS.muted });
        ctx.strokeStyle = COLORS.muted;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(30, 218);
        ctx.lineTo(64, 246);
        ctx.stroke();
        text(ctx, "スライドガラス", 95, 284, { size: 12, align: "center", color: COLORS.muted });
        zoomFrame(250, 70, 170, 110, "押しつぶす前（重なっている）");
        for (let L = 0; L < 3; L++) {
          ctx.globalAlpha = 0.55;
          cellPatch(262 + L * 9, 82 + L * 9, 4, 2, 32, { stained: true });
        }
        ctx.globalAlpha = 1;
        zoomFrame(250, 214, 170, 130, "押しつぶした後（一層）");
        cellPatch(260, 224, 5, 4, 28, { stained: true, gap: 1, jitter: 3 });
        say([
          ["カバーガラスをかけ、ろ紙をのせて", { bold: true, color: COLORS.purple }],
          ["上から指で押しつぶす。", { bold: true, color: COLORS.purple }],
          ["目的：細胞を一層に広げ、重なりを"],
          ["なくして観察しやすくする。", { bold: true }],
          ["解離の前に押しつぶしても、細胞が"],
          ["離れないのできれいに広がらない。"],
          ["→ 順は 固定 → 解離 → 染色 → 押しつぶし", { bold: true, color: COLORS.green }],
        ]);
      } else {
        // 低倍率と高倍率の視野
        const view = (cx, cy, r, title, sub, dark) => {
          ctx.save();
          ctx.beginPath();
          ctx.arc(cx, cy, r, 0, Math.PI * 2);
          ctx.clip();
          ctx.fillStyle = "#fbf6f3";
          ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
          return () => {
            if (dark) {
              ctx.fillStyle = "rgba(40,30,30,0.28)";
              ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
            }
            ctx.restore();
            ctx.strokeStyle = COLORS.ink;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(cx, cy, r, 0, Math.PI * 2);
            ctx.stroke();
            text(ctx, title, cx, cy + r + 22, { size: 13, align: "center", bold: true });
            text(ctx, sub, cx, cy + r + 40, { size: 12, align: "center", color: COLORS.muted });
          };
        };
        const low = view(112, 150, 92, "低倍率（×100）", "視野が広く明るい", false);
        cellPatch(20, 58, 16, 16, 11.5, { stained: true });
        // 目的の細胞（右上）
        ctx.strokeStyle = COLORS.orange;
        ctx.lineWidth = 2.5;
        ctx.strokeRect(150, 84, 16, 16);
        low();
        arrow(ctx, 154, 104, 118, 144, { color: COLORS.orange, width: 2.5 });
        text(ctx, "右上の細胞の像を中央へ", 112, 46, { size: 13, align: "center", color: COLORS.orange, bold: true });
        const high = view(330, 150, 92, "高倍率（×400）", "視野がせまく暗い", true);
        cellPatch(250, 70, 4, 4, 46, { stained: true, figure: false });
        // 中央の分裂中の細胞（中期）
        ctx.fillStyle = "#fbf6f3";
        ctx.fillRect(308, 128, 46, 46);
        ctx.strokeStyle = "#b9a49c";
        ctx.strokeRect(308, 128, 46, 46);
        ctx.strokeStyle = STAIN;
        ctx.lineWidth = 2.6;
        for (let k = -3; k <= 3; k++) {
          ctx.beginPath();
          ctx.moveTo(328, 151 + k * 4);
          ctx.lineTo(334, 152 + k * 4);
          ctx.stroke();
        }
        high();
        arrow(ctx, 208, 150, 234, 150, { color: COLORS.muted, width: 2 });
        say([
          ["① 低倍率で、分裂している細胞を探す。"],
          ["② 見たい細胞を視野の中央に移す。"],
          ["　 像は上下左右が逆なので、右上の像を", { color: COLORS.muted }],
          ["　 中央へ移すには、プレパラートを", { color: COLORS.muted }],
          ["　 右上へ動かす。", { color: COLORS.muted, bold: true }],
          ["③ レボルバーを回して高倍率に替える。"],
          ["高倍率では視野がせまく暗くなるので、"],
          ["しぼりなどで明るさを調節する。"],
        ]);
      }
    }

    return { destroy: () => anim.stop() };
  },
};
