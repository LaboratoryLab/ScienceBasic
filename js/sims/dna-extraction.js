// DNAの抽出（ブロッコリー）を1段階ずつ再現する
import { createCanvas, controls, button, note, loop, text, clamp, ease, lerp, rng, COLORS } from "./lib.js";

const STEPS = [
  {
    title: "① 材料を用意する",
    lines: ["ブロッコリーの花芽（つぼみ）の", "部分を使う。", "細胞が小さく密に詰まっていて、", "同じ体積あたりの核（DNA）が多い。"],
  },
  {
    title: "② 乳鉢ですりつぶす",
    lines: ["組織をすりつぶして細胞をばらばらにし、", "抽出液が細胞にはたらきやすくする。"],
  },
  {
    title: "③ 抽出液を加えて混ぜる",
    lines: [
      "抽出液＝中性洗剤＋食塩水。",
      "洗剤：細胞膜や核膜（脂質でできている）を壊す。",
      "食塩：DNAを溶け出しやすくする",
      "（DNAに結合したタンパク質を離れやすくする）。",
    ],
  },
  {
    title: "④ ガーゼでろ過する",
    lines: ["細胞の破片などの固形物を取り除く。", "DNAはろ液の中に溶けている。"],
  },
  {
    title: "⑤ 冷やしたエタノールを静かに注ぐ",
    lines: [
      "試験管の壁を伝わせて、ろ液の上に層をつくる。",
      "DNAはエタノールに溶けにくいので、",
      "境界面に白い繊維状の物質として出てくる。",
      "冷やすのは、DNAを析出させやすくし、",
      "DNAを分解する酵素の働きを抑えるため。",
    ],
  },
  {
    title: "⑥ ガラス棒で巻き取る",
    lines: ["白い繊維状の物質を巻き取る。", "これにDNAが含まれている。", "（酢酸オルセインなどで染めると赤く染まる）"],
  },
];

export default {
  mount(root) {
    const { ctx, W, H } = createCanvas(root, 720, 380, "ブロッコリーからDNAを抽出する手順のアニメーション");
    const ui = controls(root);
    const st = { step: 0, t: 0 };
    const r = rng(42);
    const debris = Array.from({ length: 70 }, () => ({ a: r() * Math.PI * 2, d: r(), s: 0.5 + r() }));

    const prev = button(ui, "← 前へ", () => go(st.step - 1));
    const replay = button(ui, "もう一度", () => (st.t = 0));
    const next = button(ui, "次へ →", () => go(st.step + 1), false);
    note(root, "各段階の操作の<strong>目的</strong>がよく問われる。特に「洗剤」「食塩」「冷えたエタノール」の役割を区別して覚える。");

    function go(i) {
      st.step = clamp(i, 0, STEPS.length - 1);
      st.t = 0;
      prev.disabled = st.step === 0;
      next.disabled = st.step === STEPS.length - 1;
    }
    go(0);
    void replay;

    const anim = loop(root, (dt) => {
      st.t = Math.min(1, st.t + dt / 3.5);
      draw();
    });

    function beaker(x, y, w, h, level, color) {
      ctx.fillStyle = color;
      ctx.fillRect(x + 3, y + h - h * level, w - 6, h * level - 3);
      ctx.strokeStyle = COLORS.muted;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + h);
      ctx.lineTo(x + w, y + h);
      ctx.lineTo(x + w, y);
      ctx.stroke();
    }

    function tube(x, y, w, h) {
      ctx.strokeStyle = COLORS.muted;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + h - w / 2);
      ctx.arc(x + w / 2, y + h - w / 2, w / 2, Math.PI, 0, true);
      ctx.lineTo(x + w, y);
      ctx.stroke();
    }

    function tubeFill(x, y, w, h, top, bottom, color) {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(x + 2, y);
      ctx.lineTo(x + 2, y + h - w / 2);
      ctx.arc(x + w / 2, y + h - w / 2, w / 2 - 2, Math.PI, 0, true);
      ctx.lineTo(x + w - 2, y);
      ctx.clip();
      ctx.fillStyle = color;
      ctx.fillRect(x, top, w, bottom - top);
      ctx.restore();
    }

    function fibers(cx, cy, amount, spread = 40) {
      ctx.strokeStyle = "rgba(255,255,255,0.95)";
      ctx.lineWidth = 1.6;
      for (let i = 0; i < 28 * amount; i++) {
        const x = cx + Math.sin(i * 2.3) * spread * 0.5;
        ctx.beginPath();
        ctx.moveTo(x, cy);
        ctx.bezierCurveTo(x + 6, cy - 10 - (i % 5) * 4, x - 6, cy - 20 - (i % 7) * 4, x + Math.cos(i) * 5, cy - 30 - (i % 4) * 6);
        ctx.stroke();
      }
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      const t = ease(st.t);
      const s = STEPS[st.step];
      // 右側：説明
      ctx.fillStyle = "#f3f7f5";
      ctx.fillRect(450, 0, 270, H);
      text(ctx, s.title, 462, 40, { size: 16, bold: true });
      s.lines.forEach((l, i) => text(ctx, l, 462, 76 + i * 24, { size: 13 }));
      text(ctx, `${st.step + 1} / ${STEPS.length}`, 700, H - 14, { size: 12, align: "right", color: COLORS.muted });

      if (st.step === 0) {
        ctx.fillStyle = "#7da35a";
        ctx.fillRect(205, 220, 26, 120);
        for (let i = 0; i < 26; i++) {
          const a = (i / 26) * Math.PI * 2;
          const rr = 60 + (i % 3) * 12;
          ctx.fillStyle = i % 2 ? "#3f7d3a" : "#4f9447";
          ctx.beginPath();
          ctx.arc(218 + Math.cos(a) * rr * 0.9, 170 + Math.sin(a) * rr * 0.55, 26, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.strokeStyle = COLORS.orange;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(218, 170, 95 * t + 5, 0, Math.PI * 2);
        ctx.stroke();
        text(ctx, "花芽（つぼみ）を使う", 218, 300 + 10, { align: "center", color: COLORS.orange, bold: true });
      } else if (st.step === 1) {
        // 乳鉢と乳棒
        ctx.fillStyle = "#eee";
        ctx.strokeStyle = COLORS.muted;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(220, 230, 130, 30, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(90, 230);
        ctx.quadraticCurveTo(220, 400, 350, 230);
        ctx.fill();
        ctx.stroke();
        debris.forEach((d) => {
          const size = lerp(12, 3, t) * d.s;
          ctx.fillStyle = "#4f9447";
          ctx.beginPath();
          ctx.arc(220 + Math.cos(d.a) * d.d * 90, 255 + Math.sin(d.a) * d.d * 25, size, 0, Math.PI * 2);
          ctx.fill();
        });
        const ang = st.t * Math.PI * 8;
        const px = 220 + Math.cos(ang) * 40;
        ctx.strokeStyle = "#9b8a6a";
        ctx.lineWidth = 14;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(px, 250);
        ctx.lineTo(px + 60, 90);
        ctx.stroke();
        ctx.lineCap = "butt";
      } else if (st.step === 2) {
        beaker(70, 150, 180, 190, lerp(0.35, 0.6, t), "rgba(120,170,90,0.55)");
        // 注ぐ抽出液
        if (st.t < 0.6) {
          ctx.fillStyle = "rgba(170,210,240,0.9)";
          for (let i = 0; i < 6; i++) ctx.fillRect(155, 60 + ((st.t * 400 + i * 30) % 160), 6, 12);
        }
        text(ctx, "中性洗剤＋食塩水", 160, 50, { align: "center", size: 12, color: COLORS.blue, bold: true });
        // 拡大図：細胞
        const cx = 360,
          cy = 210;
        ctx.strokeStyle = COLORS.muted;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(cx, cy, 72, 0, Math.PI * 2);
        ctx.stroke();
        text(ctx, "拡大", cx, cy - 80, { align: "center", size: 11, color: COLORS.muted });
        ctx.setLineDash([6, 6 + 10 * t]);
        ctx.strokeStyle = `rgba(80,140,60,${1 - t})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(cx, cy, 55, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = `rgba(138,106,166,${1 - t})`;
        ctx.beginPath();
        ctx.arc(cx, cy, 22, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.strokeStyle = COLORS.purple;
        ctx.lineWidth = 1.5;
        for (let i = 0; i < 5; i++) {
          ctx.beginPath();
          for (let k = 0; k <= 30; k++) {
            const u = k / 30;
            const rad = lerp(4, 48, t) * u;
            const a = i * 1.26 + u * 4;
            const x = cx + Math.cos(a) * rad;
            const y = cy + Math.sin(a) * rad;
            k ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
          }
          ctx.stroke();
        }
        text(ctx, t > 0.5 ? "膜が壊れてDNAが溶け出す" : "細胞膜・核膜", cx, cy + 92, {
          align: "center",
          size: 12,
          color: COLORS.purple,
          bold: true,
        });
      } else if (st.step === 3) {
        // ろうととガーゼ
        ctx.strokeStyle = COLORS.muted;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(120, 80);
        ctx.lineTo(220, 180);
        ctx.lineTo(220, 220);
        ctx.moveTo(320, 80);
        ctx.lineTo(240, 180);
        ctx.lineTo(240, 220);
        ctx.stroke();
        ctx.strokeStyle = "#d8cdb5";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(130, 92);
        ctx.lineTo(230, 170);
        ctx.lineTo(310, 92);
        ctx.stroke();
        debris.slice(0, 30).forEach((d, i) => {
          ctx.fillStyle = "#4f9447";
          ctx.beginPath();
          ctx.arc(lerp(150, 290, d.d), lerp(100, 140, (i % 5) / 5) + d.s * 6, 4 * d.s, 0, Math.PI * 2);
          ctx.fill();
        });
        if (st.t < 0.9) {
          ctx.fillStyle = "rgba(170,210,140,0.9)";
          for (let i = 0; i < 3; i++) ctx.fillRect(227, 225 + ((st.t * 300 + i * 25) % 60), 5, 9);
        }
        tube(205, 240, 50, 120);
        tubeFill(205, 240, 50, 120, lerp(358, 290, t), 360, "rgba(190,220,160,0.7)");
        text(ctx, "ろ液（DNAが溶けている）", 260, 330, { size: 12, color: COLORS.green, bold: true });
        text(ctx, "固形物はガーゼに残る", 330, 110, { size: 12, color: COLORS.muted });
      } else if (st.step === 4) {
        const x = 190,
          y = 60,
          w = 70,
          h = 290;
        tube(x, y, w, h);
        const boundary = 250;
        tubeFill(x, y, w, h, boundary, h + y, "rgba(190,220,160,0.75)");
        const ethTop = lerp(boundary, 150, t);
        tubeFill(x, y, w, h, ethTop, boundary, "rgba(225,238,248,0.9)");
        // 壁を伝う流れ
        if (st.t < 0.9) {
          ctx.strokeStyle = "rgba(150,190,230,0.9)";
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(x + w - 4, 40);
          ctx.lineTo(x + w - 4, ethTop);
          ctx.stroke();
        }
        if (t > 0.3) fibers(x + w / 2, boundary, (t - 0.3) / 0.7, 50);
        text(ctx, "エタノール層", x + w + 12, (ethTop + boundary) / 2, { size: 12, color: COLORS.blue });
        text(ctx, "ろ液", x + w + 12, 300, { size: 12, color: COLORS.green });
        text(ctx, "白い繊維状の物質", x - 12, boundary - 10, { size: 12, align: "right", bold: true });
        text(ctx, "（冷やしたエタノール）", x + w / 2, 30, { size: 12, align: "center", color: COLORS.blue });
      } else {
        const x = 190,
          y = 60,
          w = 70,
          h = 290;
        tube(x, y, w, h);
        tubeFill(x, y, w, h, 250, h + y, "rgba(190,220,160,0.75)");
        tubeFill(x, y, w, h, 150, 250, "rgba(225,238,248,0.9)");
        fibers(x + w / 2, 250, 1 - t * 0.8, 50);
        // ガラス棒
        const rodTop = 20;
        const rodBottom = lerp(250, 140, Math.max(0, t - 0.5) * 2);
        ctx.strokeStyle = "rgba(160,190,200,0.9)";
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.moveTo(x + w / 2, rodTop);
        ctx.lineTo(x + w / 2, rodBottom);
        ctx.stroke();
        // 巻き取られた繊維
        ctx.strokeStyle = "rgba(255,255,255,1)";
        ctx.lineWidth = 2;
        const turns = Math.floor(t * 14);
        for (let i = 0; i < turns; i++) {
          ctx.beginPath();
          ctx.ellipse(x + w / 2, rodBottom - 8 - i * 1.6, 9 + (i % 3), 4, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.fillStyle = "rgba(240,240,240,0.9)";
        ctx.beginPath();
        ctx.ellipse(x + w / 2, rodBottom - 12, 8 + t * 4, 10 + t * 6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = COLORS.muted;
        ctx.lineWidth = 1;
        ctx.stroke();
        text(ctx, "巻き取ったDNA", x + w + 16, rodBottom - 10, { size: 12, bold: true });
      }
    }

    return { destroy: () => anim.stop() };
  },
};
