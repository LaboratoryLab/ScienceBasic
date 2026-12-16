// ハーシーとチェイスの実験（T2ファージ）を1段階ずつ再現する
import { createCanvas, controls, select, button, note, loop, text, axes, clamp, ease, lerp, rng, COLORS } from "./lib.js";

// 放射能の割合（%）。説明用の目安。
export const RESULT = {
  P: { label: "³²P（DNAを標識）", sup: 30, pellet: 70, progeny: true },
  S: { label: "³⁵S（タンパク質を標識）", sup: 80, pellet: 20, progeny: false },
};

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
  { title: "④ ミキサーで撹拌する", lines: ["大腸菌の表面に付いている", "殻を振り落とす。"] },
  { title: "⑤ 遠心分離する", lines: ["重い大腸菌は沈殿し、", "軽いファージの殻は", "上澄みに残る。"] },
  {
    title: "⑥ 放射能を測定する",
    lines: ["³²P は主に沈殿（大腸菌）、", "³⁵S は主に上澄み（殻）から", "検出される。", "→ 大腸菌の中に入ったのは", "　DNA。"],
  },
  {
    title: "⑦ 子ファージができる",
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

export default {
  mount(root) {
    const { ctx, W, H } = createCanvas(root, 720, 380, "T2ファージが大腸菌に感染し、DNAを注入する様子と、遠心分離・放射能の測定");
    const ui = controls(root);
    const st = { step: 0, t: 0, label: "P" };
    const r = rng(7);
    const parts = Array.from({ length: 26 }, () => ({ x: r(), y: r(), k: r() }));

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
      "<strong>赤</strong>が放射性同位体で標識した部分。DNAとタンパク質を別々に標識できるのは、DNAにはPが、タンパク質にはSが含まれるため。放射能の割合は説明用の目安。",
    );

    function go(i) {
      st.step = clamp(i, 0, STEPS.length - 1);
      st.t = 0;
      prev.disabled = st.step === 0;
      next.disabled = st.step === STEPS.length - 1;
    }
    go(0);

    const anim = loop(root, (dt) => {
      st.t = Math.min(1, st.t + dt / 3);
      draw();
    });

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

    function infectionScene(t, phase) {
      const P = st.label === "P";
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
        phage(x, y, 1.3, { empty, shellRed: !P, dnaRed: P, angle });
        // 注入されたDNA
        if (phase >= 2) {
          const grow = phase === 2 ? ease(t) : 1;
          wavy(ex + dx - 20, ey - 10 + (k % 2) * 22, 40 * grow, P ? RED : DNA, k * 7);
        }
      });
      if (phase === 3) text(ctx, "殻が外れる", ex, 40, { size: 13, align: "center", bold: true, color: P ? GRAY : RED });
    }

    function tube(t) {
      const P = st.label === "P";
      const tx = 150,
        ty = 40,
        tw = 120,
        th = 300;
      ctx.fillStyle = "rgba(214,236,247,0.6)";
      ctx.fillRect(tx, ty + 30, tw, th - 50);
      ctx.beginPath();
      ctx.arc(tx + tw / 2, ty + th - 20, tw / 2, 0, Math.PI);
      ctx.fill();
      ctx.strokeStyle = COLORS.muted;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(tx, ty + th - 20);
      ctx.arc(tx + tw / 2, ty + th - 20, tw / 2, Math.PI, 0, true);
      ctx.lineTo(tx + tw, ty);
      ctx.stroke();
      const e = ease(t);
      for (const p of parts) {
        const isCell = p.k < 0.5;
        const x = tx + 14 + p.x * (tw - 28);
        const y0 = ty + 50 + p.y * (th - 110);
        if (isCell) {
          const y = lerp(y0, ty + th - 22 - p.y * 18, e);
          ctx.fillStyle = P ? "#e9a39a" : "#cfe3b4";
          ctx.strokeStyle = P ? RED : "#6c8f3d";
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.ellipse(lerp(x, tx + tw / 2 + (p.x - 0.5) * 70, e), y, 9, 4.5, 0.3, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        } else {
          phage(x, y0 + Math.sin(p.k * 20 + st.t * 6) * 3, 0.45, { empty: true, shellRed: !P });
        }
      }
      if (t > 0.8) {
        text(ctx, "上澄み：ファージの殻", tx + tw + 14, ty + 110, { size: 13, bold: true, color: P ? GRAY : RED });
        text(ctx, "沈殿：大腸菌", tx + tw + 14, ty + th - 26, { size: 13, bold: true, color: P ? RED : "#4d6b28" });
        text(ctx, "（中に入ったDNAを含む）", tx + tw + 14, ty + th - 8, { size: 12, color: COLORS.muted });
      }
    }

    function chart(t) {
      const box = { x: 70, y: 60, w: 300, h: 240 };
      const { px, py } = axes(ctx, box, {
        xMin: 0,
        xMax: 4,
        yMin: 0,
        yMax: 100,
        yLabel: "放射能の割合（%）",
        yTicks: [0, 25, 50, 75, 100],
      });
      const e = ease(t);
      const bars = [
        ["P", "sup", "³²P 上澄み"],
        ["P", "pellet", "³²P 沈殿"],
        ["S", "sup", "³⁵S 上澄み"],
        ["S", "pellet", "³⁵S 沈殿"],
      ];
      bars.forEach(([lab, key, name], k) => {
        const v = RESULT[lab][key] * e;
        const on = lab === st.label;
        ctx.fillStyle = on ? (key === "pellet" ? RED : "#e8928a") : "#cfd8d3";
        const x = px(k + 0.2),
          w = px(k + 0.8) - x;
        ctx.fillRect(x, py(v), w, py(0) - py(v));
        text(ctx, name, x + w / 2, box.y + box.h + 16, { size: 12, align: "center", bold: on });
        if (t > 0.9) text(ctx, `${RESULT[lab][key]}%`, x + w / 2, py(v) - 6, { size: 12, align: "center" });
      });
    }

    function progeny(t) {
      const P = st.label === "P";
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
        text(ctx, P ? "一部の子ファージのDNAに ³²P" : "子ファージに ³⁵S は入らない", ex, 360, {
          size: 13,
          align: "center",
          bold: true,
          color: P ? RED : COLORS.muted,
        });
      }
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      const t = st.t;
      const s = st.step;
      if (s === 0) {
        phage(140, 290, 4, { shellRed: st.label === "S", dnaRed: st.label === "P" });
        text(ctx, "頭部（タンパク質の殻）", 230, 110, { size: 13 });
        text(ctx, "中身：DNA", 230, 140, { size: 13, color: st.label === "P" ? RED : DNA, bold: true });
        text(ctx, "尾部（タンパク質）", 230, 230, { size: 13 });
        text(ctx, `標識：${RESULT[st.label].label}`, 230, 300, { size: 14, bold: true, color: RED });
      } else if (s <= 3) infectionScene(t, s);
      else if (s === 4) tube(t);
      else if (s === 5) chart(t);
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
