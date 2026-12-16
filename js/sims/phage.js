// ハーシーとチェイスの実験（T2ファージ）を1段階ずつ再現する
import { createCanvas, controls, select, button, note, loop, text, axes, clamp, ease, lerp, rng, COLORS } from "./lib.js";

// 放射能の割合（%）。説明用の目安。
export const RESULT = {
  N: { label: "標識なし", sup: 0, pellet: 0, progeny: false },
  P: { label: "³²P（DNAを標識）", sup: 30, pellet: 70, progeny: true },
  S: { label: "³⁵S（タンパク質を標識）", sup: 80, pellet: 20, progeny: false },
};
// 問題演習の表の値（撹拌したとき）
const PRACTICE_RESULT = {
  N: RESULT.N,
  P: { ...RESULT.P, sup: 25, pellet: 75 },
  S: { ...RESULT.S, sup: 80, pellet: 20 },
};
// 撹拌しないとき（目安）：殻も大腸菌に付いたまま沈む
export const NOSTIR_RESULT = { N: { sup: 0, pellet: 0 }, P: { sup: 15, pellet: 85 }, S: { sup: 10, pellet: 90 } };

// 問題データの simPresets で選べる名前（問題演習の表の割合で開く）
export const PRESETS = ["phage-01-p"];
export const resultFor = (preset) => (preset === "phage-01-p" ? PRACTICE_RESULT : RESULT);

const STEPS = [
  {
    title: "① ファージを標識する",
    lines: [
      "T2ファージはDNAとタンパク質",
      "だけでできている。",
      "DNAはリン(P)を含むが、",
      "硫黄(S)をほとんど含まない。",
      "タンパク質はSを含むが、",
      "Pをほとんど含まない。",
      "³²P か ³⁵S で、どちらか一方",
      "だけに目印をつける。",
    ],
  },
  { title: "② 大腸菌に感染させる", lines: ["標識したファージを大腸菌と", "混ぜる。ファージは尾部で", "大腸菌の表面に付着する。"] },
  { title: "③ 中身を注入する", lines: ["ファージは頭部の中身だけを", "大腸菌の中に入れる。", "殻（タンパク質）は外に残る。"] },
  {
    title: "④ 撹拌・遠心分離する",
    lines: [
      "ミキサーで撹拌して、大腸菌の",
      "表面に付いた殻を外す。",
      "遠心分離すると、大腸菌",
      "（中にDNA）は沈殿し、",
      "殻（タンパク質）は上澄みに残る。",
      "↓ くわしい様子は、下の",
      "「撹拌と遠心分離」で見られる。",
    ],
  },
  {
    title: "⑤ 放射能を測定する",
    lines: ["³²P は主に沈殿（大腸菌）、", "³⁵S は主に上澄み（殻）から", "検出される。", "→ 大腸菌の中に入ったのは", "　DNA。"],
  },
  {
    title: "⑥ 子ファージができる",
    lines: [
      "大腸菌の中で、入ったDNAを",
      "もとに子ファージ（DNAも殻も）",
      "がつくられる。",
      "子ファージの一部から ³²P は",
      "検出されるが、³⁵S は",
      "検出されない。",
      "→ 遺伝子の本体はDNA。",
    ],
  },
];

// 撹拌と遠心分離の場面の説明（phage-separation で使う）
export const SEPARATION_STEPS = [
  {
    title: "1 ミキサーで撹拌する",
    dur: 5,
    lines: [
      "激しく混ぜて、大腸菌の表面に",
      "付いている殻を振り落とす。",
      "DNAはすでに大腸菌の中に",
      "入っているので、大腸菌と",
      "いっしょに動く。",
      "殻（タンパク質）だけが",
      "液の中に散らばる。",
    ],
  },
  {
    title: "2 遠心分離する",
    dur: 6,
    lines: [
      "遠心分離機で高速で回すと、",
      "重い大腸菌（中にDNA）は",
      "管の底に沈む（沈殿）。",
      "軽いファージの殻（タンパク質）",
      "は液に残る（上澄み）。",
      "→ タンパク質とDNAが",
      "　上下に分かれる。",
    ],
  },
];

// 撹拌しないときの説明（phage-separation で使う）
export const NOSTIR_STEPS = [
  {
    title: "1 撹拌しない",
    lines: ["ミキサーで撹拌しないと、", "大腸菌の表面に付いている殻は", "外れないまま残る。", "DNAは大腸菌の中にある。"],
  },
  {
    title: "2 遠心分離する",
    lines: [
      "遠心分離すると、大腸菌は",
      "表面に付いた殻ごと沈む（沈殿）。",
      "上澄みにはほとんど残らない。",
      "→ 殻（³⁵S）も沈殿から検出され、",
      "　殻が中に入ったのか外に残った",
      "　のかを区別できない。",
    ],
  },
];

export default {
  mount(root, { preset } = {}) {
    const RES = resultFor(preset);
    const { ctx, W, H } = createCanvas(root, 720, 380, "T2ファージが大腸菌に感染し、DNAを注入する様子と、遠心分離・放射能の測定");
    const ui = controls(root);
    const st = { step: 0, t: 0, label: "N" };

    select(ui, {
      label: "標識",
      options: Object.entries(RESULT).map(([value, o]) => ({ value, label: o.label })),
      onChange: (v) => {
        st.label = v;
        st.t = 0;
      },
    });
    const prev = button(ui, "← 前へ", () => go(st.step - 1));
    button(ui, "もう一度", () => (st.t = 0));
    const next = button(ui, "次へ →", () => go(st.step + 1), false);
    note(
      root,
      "<strong>赤</strong>が放射性同位体で標識した部分。DNAとタンパク質を別々に標識できるのは、DNAにはPが、タンパク質にはSが含まれるため。放射能の割合は説明用の目安。「標識なし」では目印がないので放射能はどこからも検出されず、DNAとタンパク質の行き先を見分けられない。³²P・³⁵S に切り替えて、赤い部分のゆくえを追ってみよう。",
    );

    function go(i) {
      st.step = clamp(i, 0, STEPS.length - 1);
      st.t = 0;
      prev.disabled = st.step === 0;
      next.disabled = st.step === STEPS.length - 1;
    }
    go(0);

    const anim = loop(root, (dt) => {
      st.t = Math.min(1, st.t + dt / (STEPS[st.step].dur || 3));
      draw();
    });

    const art = phageArt(ctx, st);
    const { RED, DNA, phage, ecoli, isP, isS, infectionScene } = art;

    function chart(t) {
      const bars =
        st.label === "N"
          ? [
              ["N", "sup", "上澄み"],
              ["N", "pellet", "沈殿"],
            ]
          : [
              ["P", "sup", "³²P 上澄み"],
              ["P", "pellet", "³²P 沈殿"],
              ["S", "sup", "³⁵S 上澄み"],
              ["S", "pellet", "³⁵S 沈殿"],
            ];
      const box = { x: 70, y: 60, w: 300, h: 240 };
      const { px, py } = axes(ctx, box, {
        xMin: 0,
        xMax: bars.length,
        yMin: 0,
        yMax: 100,
        yLabel: "放射能の割合（%）",
        yTicks: [0, 25, 50, 75, 100],
      });
      const e = ease(t);
      bars.forEach(([lab, key, name], k) => {
        const v = RES[lab][key] * e;
        const on = lab === st.label;
        ctx.fillStyle = on ? (key === "pellet" ? RED : "#e8928a") : "#cfd8d3";
        const x = px(k + 0.2),
          w = px(k + 0.8) - x;
        ctx.fillRect(x, py(v), w, py(0) - py(v));
        text(ctx, name, x + w / 2, box.y + box.h + 16, { size: 12, align: "center", bold: on });
        if (t > 0.9) text(ctx, `${RES[lab][key]}%`, x + w / 2, py(v) - 6, { size: 12, align: "center" });
      });
      if (RES !== RESULT) text(ctx, "問題演習の表の割合", box.x + box.w, 30, { size: 13, align: "right", bold: true, color: COLORS.blue });
      if (st.label === "N" && t > 0.5)
        text(ctx, "標識なし：上澄みからも沈殿からも放射能は検出されない（0%）", 20, 360, { size: 13, bold: true, color: COLORS.muted });
    }

    function progeny(t) {
      const P = isP();
      const ex = 210,
        ey = 220;
      const burst = t > 0.55;
      ecoli(ex, ey, 300, 110, burst ? 1 - (t - 0.55) * 2 : 1);
      const n = 8;
      for (let k = 0; k < n; k++) {
        const a = (k / n) * Math.PI * 2;
        const spread = burst ? ease((t - 0.55) / 0.45) * 90 : 0;
        const x = ex + Math.cos(a) * (60 + spread) * (k % 2 ? 1 : 0.7);
        const y = ey + 25 + Math.sin(a) * (20 + spread * 0.6);
        const show = t > (k / n) * 0.5;
        if (!show) continue;
        // ³²P は子ファージの一部に入る。³⁵S は入らない。
        phage(x, y, 0.9, { dnaRed: P && k % 3 === 0 });
      }
      if (t > 0.9) {
        text(
          ctx,
          P ? "一部の子ファージのDNAに ³²P" : isS() ? "子ファージに ³⁵S は入らない" : "標識なし：子ファージにも放射能はない",
          ex,
          360,
          {
            size: 13,
            align: "center",
            bold: true,
            color: P ? RED : COLORS.muted,
          },
        );
      }
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      const t = st.t;
      const s = st.step;
      if (s === 0) {
        phage(140, 290, 4, { shellRed: isS(), dnaRed: isP() });
        text(ctx, "頭部（タンパク質の殻）", 230, 110, { size: 13, color: isS() ? RED : COLORS.ink });
        text(ctx, "中身：DNA", 230, 140, { size: 13, color: isP() ? RED : DNA, bold: true });
        text(ctx, "尾部（タンパク質）", 230, 230, { size: 13, color: isS() ? RED : COLORS.ink });
        if (st.label === "N") text(ctx, "標識なし：どこにも目印をつけない", 230, 300, { size: 14, bold: true, color: COLORS.muted });
        else text(ctx, `標識：${RESULT[st.label].label}`, 230, 300, { size: 14, bold: true, color: RED });
      } else if (s <= 3) infectionScene(t, s);
      else if (s === 4) chart(t);
      else progeny(t);

      // 説明
      const x = 450;
      const stp = STEPS[s];
      text(ctx, stp.title, x, 44, { size: 16, bold: true, color: COLORS.green });
      stp.lines.forEach((l, k) => text(ctx, l, x, 76 + k * 22, { size: 13 }));
      text(ctx, `${s + 1} / ${STEPS.length}`, 700, 366, { size: 12, align: "right", color: COLORS.muted });
    }

    return { destroy: () => anim.stop() };
  },
};

// ファージ・大腸菌・試験管などの絵。st.label（N/P/S）と st.t を見て描く。phage-separation でも使う。
export function phageArt(ctx, st) {
  const r = rng(7);
  // 試験管の中の粒：大腸菌（中にファージのDNA）と、ファージの殻
  const cells = Array.from({ length: 11 }, () => ({ x: r(), y: r(), a: r() * 6.28, d: r() }));
  const shells = Array.from({ length: 22 }, (_, k) => ({ host: k % 11, side: k < 11 ? -1 : 1, x: r(), y: r(), d: r() }));
  const RED = COLORS.red;
  const GRAY = "#8c9a93";
  const DNA = "#3a4a8c";

  // ファージ1つ。x,y は尾の先端。s は大きさ。
  function phage(x, y, s, { empty = false, shellRed = false, dnaRed = false, angle = 0 } = {}) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(s, s);
    ctx.lineWidth = 2 / s;
    const shell = shellRed ? RED : GRAY;
    ctx.strokeStyle = shell;
    // 尾繊維
    ctx.beginPath();
    ctx.moveTo(-3, 0);
    ctx.lineTo(-12, 8);
    ctx.moveTo(3, 0);
    ctx.lineTo(12, 8);
    ctx.stroke();
    // 尾部
    ctx.fillStyle = shellRed ? "#f3c2bd" : "#d9e0dc";
    ctx.fillRect(-3, -26, 6, 26);
    ctx.strokeRect(-3, -26, 6, 26);
    // 頭部（六角形）
    ctx.beginPath();
    for (let k = 0; k < 6; k++) {
      const a = Math.PI / 6 + (k * Math.PI) / 3;
      const px = 15 * Math.cos(a),
        py = -42 + 15 * Math.sin(a);
      k ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = shellRed ? "#fbe3e0" : "#eef2f0";
    ctx.fill();
    ctx.stroke();
    if (!empty) {
      ctx.strokeStyle = dnaRed ? RED : DNA;
      ctx.lineWidth = 2.2 / s;
      ctx.beginPath();
      for (let k = 0; k <= 20; k++) {
        const a = k * 0.9;
        const px = Math.cos(a) * (8 - k * 0.25),
          py = -42 + Math.sin(a) * (8 - k * 0.25);
        k ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  function ecoli(x, y, w, h, alpha = 1) {
    ctx.globalAlpha = alpha;
    ctx.fillStyle = "#e9f3dc";
    ctx.strokeStyle = "#6c8f3d";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(x, y, w / 2, h / 2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  function wavy(x0, y0, len, color, phase = 0) {
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    for (let k = 0; k <= len; k += 2) {
      const px = x0 + k,
        py = y0 + Math.sin((k + phase) / 5) * 4;
      k ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
    }
    ctx.stroke();
  }

  const isP = () => st.label === "P";
  const isS = () => st.label === "S";

  function infectionScene(t, phase) {
    const P = isP(),
      S = isS();
    const ex = 210,
      ey = 250;
    ecoli(ex, ey, 300, 110);
    text(ctx, "大腸菌", ex, ey + 74, { size: 12, align: "center", color: "#4d6b28" });
    const spots = [-90, -30, 30, 90];
    spots.forEach((dx, k) => {
      const surfaceY = ey - 55 * Math.sqrt(1 - (dx / 150) ** 2);
      let y = surfaceY,
        x = ex + dx,
        angle = 0;
      let empty = phase >= 2;
      if (phase === 1) y = lerp(60 + k * 8, surfaceY, ease(t));
      if (phase === 2) empty = t > 0.5;
      if (phase === 3) {
        const e = ease(t);
        y = surfaceY - e * (110 + k * 15);
        x = ex + dx + e * (k - 1.5) * 50;
        angle = e * (k % 2 ? 1 : -1) * 1.2;
      }
      phage(x, y, 1.3, { empty, shellRed: S, dnaRed: P, angle });
      // 注入されたDNA
      if (phase >= 2) {
        const grow = phase === 2 ? ease(t) : 1;
        wavy(ex + dx - 20, ey - 10 + (k % 2) * 22, 40 * grow, P ? RED : DNA, k * 7);
      }
    });
    if (phase === 3) text(ctx, "撹拌で殻が外れる", ex, 40, { size: 13, align: "center", bold: true, color: S ? RED : GRAY });
  }

  // 小さな大腸菌（中に入ったファージのDNAを描く）
  function miniCell(x, y, s = 1, ang = 0) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang);
    ctx.scale(s, s);
    ctx.fillStyle = "#e9f3dc";
    ctx.strokeStyle = "#6c8f3d";
    ctx.lineWidth = 1.4 / s;
    ctx.beginPath();
    ctx.ellipse(0, 0, 13, 6.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = isP() ? RED : DNA;
    ctx.lineWidth = 1.8 / s;
    ctx.beginPath();
    for (let k = 0; k <= 16; k++) {
      const px = -8 + k,
        py = Math.sin(k * 0.9) * 2.2;
      k ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
    }
    ctx.stroke();
    ctx.restore();
  }
  // 小さな殻（中身が空のファージ）
  const miniShell = (x, y, ang = 0, s = 0.36) => phage(x, y, s, { empty: true, shellRed: isS(), angle: ang });

  // 試験管（液とその輪郭）
  function tubeShape(tx, ty, tw, th, sup = null) {
    ctx.fillStyle = "rgba(214,236,247,0.55)";
    ctx.fillRect(tx, ty + 24, tw, th - 24 - tw / 2);
    ctx.beginPath();
    ctx.arc(tx + tw / 2, ty + th - tw / 2, tw / 2, 0, Math.PI);
    ctx.fill();
    ctx.strokeStyle = COLORS.muted;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(tx, ty);
    ctx.lineTo(tx, ty + th - tw / 2);
    ctx.arc(tx + tw / 2, ty + th - tw / 2, tw / 2, Math.PI, 0, true);
    ctx.lineTo(tx + tw, ty);
    ctx.stroke();
  }

  // ④ 撹拌：試験管の中で、大腸菌に付いていた殻が外れて散らばる。右は1個を拡大した図
  function stirScene(t) {
    const stir = st.stir !== false;
    if (!stir) t = 0;
    const tx = 30,
      ty = 50,
      tw = 120,
      th = 280;
    tubeShape(tx, ty, tw, th);
    const cx = tx + tw / 2,
      cy = ty + 150;
    const spin = t * 9; // 渦の回転
    const pos = (p, extra = 0) => {
      const rad = 16 + p.d * 38 + extra;
      const a = p.a + spin * (1.2 - p.d * 0.5);
      return [cx + Math.cos(a) * rad * 1.05, cy + Math.sin(a) * rad * 2.1 + (p.y - 0.5) * 30];
    };
    // 渦の矢印
    ctx.strokeStyle = "rgba(80,110,130,0.35)";
    ctx.lineWidth = 1.5;
    for (let k = 0; stir && k < 3; k++) {
      ctx.beginPath();
      ctx.ellipse(cx, cy - 70 + k * 70, 44, 9, 0, spin + k, spin + k + 4);
      ctx.stroke();
    }
    cells.forEach((p) => {
      const [x, y] = pos(p);
      miniCell(x, y, 0.9, p.a + spin);
    });
    shells.forEach((q) => {
      const host = cells[q.host];
      const [hx, hy] = pos(host);
      const off = stir ? clamp((t - 0.15 - q.d * 0.35) / 0.35, 0, 1) : 0; // 外れる割合
      const ang = host.a + spin;
      // 付いている位置：菌の表面
      const ax = hx + Math.cos(ang) * 7 * q.side,
        ay = hy + Math.sin(ang) * 3 * q.side - 2;
      // 外れたあとに漂う位置
      const fx = tx + 14 + q.x * (tw - 28) + Math.sin(spin * 0.7 + q.d * 9) * 10,
        fy = ty + 50 + q.y * (th - 120);
      const e = ease(off);
      miniShell(lerp(ax, fx, e), lerp(ay, fy, e), (q.side < 0 ? Math.PI : 0) * (1 - e) + ang * (1 - e) + e * q.d * 6);
    });
    text(ctx, stir ? "ミキサーで撹拌" : "撹拌しない", cx, ty - 12, {
      size: 13,
      align: "center",
      bold: true,
      color: stir ? COLORS.ink : COLORS.red,
    });

    // 拡大図
    const bx = 182,
      by = 50,
      bw = 250,
      bh = 280;
    ctx.save();
    ctx.strokeStyle = COLORS.line;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(bx, by, bw, bh);
    ctx.beginPath();
    ctx.rect(bx, by, bw, bh);
    ctx.clip();
    ctx.translate(bx + bw / 2 - 210 * 0.72, by + 205 - 250 * 0.72);
    ctx.scale(0.72, 0.72);
    if (stir) infectionScene(t, 3);
    else infectionScene(1, 2);
    ctx.restore();
    text(ctx, "大腸菌1個を拡大", bx + bw / 2, by - 12, { size: 13, align: "center", bold: true });
    // 拡大のしるし
    ctx.strokeStyle = "rgba(120,130,125,0.5)";
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(tx + tw, ty + 40);
    ctx.lineTo(bx, by);
    ctx.moveTo(tx + tw, ty + th - 60);
    ctx.lineTo(bx, by + bh);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // ⑤ 遠心分離：回してから、試験管の中で大腸菌が沈み、殻が上澄みに残る
  function centrifugeScene(t) {
    const SPIN = 0.3;
    if (t < SPIN) {
      const u = t / SPIN;
      const cx = 200,
        cy = 200,
        R = 120;
      ctx.fillStyle = "#eef2f0";
      ctx.strokeStyle = COLORS.muted;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      const ang = u * u * 30;
      for (let k = 0; k < 4; k++) {
        const a = ang + (k * Math.PI) / 2;
        ctx.save();
        ctx.translate(cx + Math.cos(a) * 70, cy + Math.sin(a) * 70);
        ctx.rotate(a + Math.PI / 2);
        ctx.fillStyle = k === 0 ? "rgba(214,236,247,0.95)" : "#ffffff";
        ctx.strokeStyle = COLORS.muted;
        ctx.fillRect(-11, -34, 22, 68);
        ctx.strokeRect(-11, -34, 22, 68);
        ctx.restore();
      }
      ctx.fillStyle = COLORS.muted;
      ctx.beginPath();
      ctx.arc(cx, cy, 8, 0, Math.PI * 2);
      ctx.fill();
      text(ctx, "遠心分離機で高速回転", cx, 50, { size: 14, align: "center", bold: true });
      text(ctx, "（重いものほど底へ押しやられる）", cx, 352, { size: 12, align: "center", color: COLORS.muted });
      return;
    }
    const u = (t - SPIN) / (1 - SPIN);
    const e = ease(clamp(u / 0.75, 0, 1));
    const tx = 40,
      ty = 40,
      tw = 120,
      th = 300;
    tubeShape(tx, ty, tw, th);
    const bottom = ty + th - 14;
    const stir = st.stir !== false;
    // 大腸菌は底へ沈む
    const cellAt = (p, k) => {
      const x0 = tx + 18 + p.x * (tw - 36),
        y0 = ty + 50 + p.y * (th - 120);
      const row = Math.floor(k / 4),
        col = k % 4;
      const x1 = tx + tw / 2 + (col - 1.5) * 22 + (row % 2) * 8,
        y1 = bottom - 12 - row * 11;
      return [lerp(x0, x1, e), lerp(y0, y1, e), lerp(p.a, 0, e)];
    };
    cells.forEach((p, k) => {
      const [x, y, a] = cellAt(p, k);
      miniCell(x, y, 0.85, a);
    });
    shells.forEach((q) => {
      if (stir) {
        // 殻は上澄みに残る
        const x = tx + 14 + q.x * (tw - 28) + Math.sin(st.t * 12 + q.d * 9) * 2,
          y = ty + 40 + q.y * (th - 150);
        miniShell(x, y, q.d * 6);
      } else {
        // 撹拌しないと、殻は大腸菌に付いたまま沈む
        const [x, y, a] = cellAt(cells[q.host], q.host);
        miniShell(x + Math.cos(a) * 9 * q.side, y - 3, (q.side < 0 ? Math.PI : 0) + a, 0.3);
      }
    });
    if (u > 0.6) {
      // 境目
      ctx.strokeStyle = "rgba(90,110,100,0.5)";
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(tx - 6, bottom - 52);
      ctx.lineTo(tx + tw + 6, bottom - 52);
      ctx.stroke();
      ctx.setLineDash([]);
      const S = isS(),
        P = isP();
      const lx = tx + tw + 18;
      text(ctx, "上澄み", lx, ty + 70, { size: 14, bold: true });
      if (stir) {
        miniShell(lx + 14, ty + 118, 0, 0.6);
        text(ctx, "ファージの殻（タンパク質）", lx + 36, ty + 100, { size: 13, bold: true, color: S ? RED : COLORS.ink });
        text(ctx, S ? "³⁵S の放射能はここ" : "軽いので沈まない", lx + 36, ty + 120, { size: 12, color: S ? RED : COLORS.muted });
      } else {
        text(ctx, "ほとんど何も残らない", lx + 36, ty + 100, { size: 13, bold: true });
        text(ctx, "殻も大腸菌といっしょに沈む", lx + 36, ty + 120, { size: 12, color: COLORS.muted });
      }
      text(ctx, "沈殿", lx, bottom - 66, { size: 14, bold: true });
      miniCell(lx + 14, bottom - 30, 1.2);
      if (!stir) miniShell(lx + 26, bottom - 36, 0, 0.45);
      text(ctx, stir ? "大腸菌（中にファージのDNA）" : "大腸菌＋表面に付いた殻", lx + 36, bottom - 36, {
        size: 13,
        bold: true,
        color: P || (S && !stir) ? RED : COLORS.ink,
      });
      text(ctx, P ? "³²P の放射能はここ" : S && !stir ? "³⁵S の放射能もここ" : "重いので底に沈む", lx + 36, bottom - 16, {
        size: 12,
        color: P || (S && !stir) ? RED : COLORS.muted,
      });
      if (!P && !S) text(ctx, "目印がないので、測定ではどちらにDNAがあるか分からない", 20, 372, { size: 12, color: COLORS.muted });
    }
  }

  return { RED, GRAY, DNA, phage, ecoli, wavy, isP, isS, infectionScene, miniCell, miniShell, tubeShape, stirScene, centrifugeScene };
}
