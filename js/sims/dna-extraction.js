// DNAの抽出を1段階ずつ再現する。材料（核をもつ細胞があるか）と、最後に注ぐ液（エタノールか水か）を変えて比べられる
import { createCanvas, controls, select, button, note, loop, text, wrapLines, clamp, ease, lerp, rng, COLORS } from "./lib.js";

// 材料。cell：細胞の描き方、dna：DNAを取り出せるか、color：すりつぶした液の色
const MATERIALS = {
  broccoli: {
    label: "ブロッコリーの花芽",
    cell: "plant",
    dna: true,
    color: "rgba(120,170,90,0.55)",
    why: ["細胞が小さく密に詰まっていて、", "同じ体積あたりの核（DNA）が多い。"],
  },
  liver: {
    label: "ニワトリの肝臓",
    cell: "animal",
    dna: true,
    color: "rgba(160,80,70,0.5)",
    why: ["核をもつ細胞が密に詰まっている。", "動物の材料でも取り出せる。"],
  },
  onion: { label: "タマネギ", cell: "plant", dna: true, color: "rgba(220,210,170,0.6)", why: ["核をもつ細胞からなる。"] },
  testis: {
    label: "サケの精巣（白子）",
    cell: "sperm",
    dna: true,
    color: "rgba(235,228,214,0.8)",
    why: ["細胞の大部分を核が占める精子などが", "密に詰まっていて、DNAがとても多い。"],
  },
  chickRBC: { label: "ニワトリの血液の赤血球", cell: "bird", dna: true, color: "rgba(190,60,60,0.5)", why: ["鳥類の赤血球は核をもつ。"] },
  humanRBC: {
    label: "ヒトの血液の赤血球",
    cell: "rbc",
    dna: false,
    color: "rgba(190,60,60,0.5)",
    why: ["哺乳類の赤血球は、成熟する途中で", "核を失うので、DNAをほぼ含まない。"],
  },
  pigRBC: {
    label: "ブタの血液の赤血球",
    cell: "rbc",
    dna: false,
    color: "rgba(190,60,60,0.5)",
    why: ["哺乳類の赤血球は、成熟する途中で", "核を失うので、DNAをほぼ含まない。"],
  },
  eggwhite: {
    label: "鶏卵の卵白",
    cell: "none",
    dna: false,
    color: "rgba(240,240,225,0.7)",
    why: ["おもにタンパク質と水で、", "細胞をほとんど含まない。"],
  },
  sugar: { label: "精製した砂糖", cell: "none", dna: false, color: "rgba(245,245,245,0.7)", why: ["糖の結晶で、生物の細胞ではない。"] },
  starch: { label: "精製したデンプン", cell: "none", dna: false, color: "rgba(245,245,240,0.7)", why: ["糖類で、細胞を含まない。"] },
  butter: { label: "バター（牛乳の脂肪）", cell: "none", dna: false, color: "rgba(245,225,150,0.6)", why: ["脂肪で、細胞を含まない。"] },
};

// 問題データの simPresets で選べる名前
export const PRESETS = ["dna-01", "dna-01-p"];
const PRESET_STATE = {
  "dna-01": { mat: "broccoli", tag: "授業用の問題の条件" },
  "dna-01-p": { mat: "liver", tag: "問題演習の条件" },
};

const STEPS = [
  {
    title: "① 材料を用意する",
    lines: [],
  },
  {
    title: "② 乳鉢ですりつぶす",
    lines: ["組織をすりつぶして細胞をばらばらにし、", "抽出液が細胞にはたらきやすくする。"],
  },
  {
    title: "③ 抽出液を加えて混ぜる",
    lines: [
      "抽出液＝中性洗剤＋食塩水。",
      "洗剤：細胞膜や核膜を壊す。",
      "　（膜は脂質でできている）",
      "食塩：DNAを溶け出しやすくする。",
      "　（DNAに結合したタンパク質を",
      "　　離れやすくする）",
    ],
  },
  {
    title: "④ ガーゼでろ過する",
    lines: ["細胞の破片などの固形物を取り除く。", "DNAはろ液の中に溶けている。"],
  },
  {
    title: "⑤ 冷やしたエタノールを静かに注ぐ",
    lines: [
      "試験管の壁を伝わせて注ぎ、",
      "ろ液の上に層をつくる。",
      "DNAはエタノールに溶けにくいので、",
      "境界面に白い繊維状になって出てくる。",
      "冷やすのは、DNAを析出させやすくし、",
      "DNAを分解する酵素の働きを抑えるため。",
    ],
  },
  {
    title: "⑥ ガラス棒で巻き取る",
    lines: ["白い繊維状の物質を巻き取る。", "これにDNAが含まれている。", "（酢酸オルセインなどで", "　染めると赤く染まる）"],
  },
];

export default {
  mount(root, { preset } = {}) {
    const { ctx, W, H } = createCanvas(root, 720, 380, "材料からDNAを抽出する手順のアニメーション");
    const ui = controls(root);
    const st = { step: 0, t: 0, mat: "broccoli", liquid: "ethanol", tag: "", ...(PRESET_STATE[preset] || {}) };
    select(ui, {
      label: "材料",
      value: st.mat,
      options: Object.entries(MATERIALS).map(([value, m]) => ({ value, label: m.label })),
      onChange: (v) => ((st.mat = v), go(0)),
    });
    select(ui, {
      label: "⑤で注ぐ液",
      value: st.liquid,
      options: [
        { value: "ethanol", label: "冷やしたエタノール" },
        { value: "water", label: "冷やした水（比較）" },
      ],
      onChange: (v) => ((st.liquid = v), go(0)),
    });
    const r = rng(42);
    const debris = Array.from({ length: 70 }, () => ({ a: r() * Math.PI * 2, d: r(), s: 0.5 + r() }));

    const prev = button(ui, "← 前へ", () => go(st.step - 1));
    const replay = button(ui, "もう一度", () => (st.t = 0));
    const next = button(ui, "次へ →", () => go(st.step + 1), false);
    note(
      root,
      "各段階の操作の<strong>目的</strong>がよく問われる。特に「洗剤」「食塩」「冷えたエタノール」の役割を区別して覚える。DNAは核の中にあるので、<strong>核をもつ細胞が多い材料</strong>を使う（哺乳類の赤血球は核をもたないが、鳥類の赤血球は核をもつ）。⑤でエタノールの代わりに冷やした水を注ぐと、DNAは水に溶けたままなので何も出てこない。",
    );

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
      const m = MATERIALS[st.mat];
      const water = st.liquid === "water";
      const fiber = m.dna && !water; // 白い繊維状の物質が出るか
      // 右側：説明
      ctx.fillStyle = "#f3f7f5";
      ctx.fillRect(450, 0, 270, H);
      if (st.tag) text(ctx, st.tag, 462, 18, { size: 12, bold: true, color: COLORS.blue });
      const title = st.step === 4 && water ? "⑤ 冷やした水を静かに注ぐ" : s.title;
      text(ctx, title, 462, 40, { size: title.length > 15 ? 14 : 16, bold: true });
      let lines = s.lines;
      if (st.step === 0) lines = [`材料：${m.label}`, ...m.why, m.dna ? "→ DNAを取り出せる" : "→ DNAはほとんど取り出せない"];
      if (st.step === 4 && water)
        lines = [
          "比較：エタノールの代わりに、",
          "冷やした水を静かに注ぐ。",
          "DNAは水に溶けるので、",
          "ろ液と水が混ざるだけで",
          "白い繊維状の物質は現れない。",
          "→ 冷やしたことではなく、",
          "　エタノールであることが原因。",
        ];
      else if (st.step === 4 && !m.dna) lines = [...s.lines.slice(0, 2), "材料にDNAがほとんどないので、", "白い繊維状の物質は現れない。"];
      else if (st.step === 5 && !m.dna) lines = ["材料にDNAがほとんどないので、", "巻き取れる物質が出てこない。"];
      else if (st.step === 5 && water) lines = ["水を注いだときは、巻き取れる", "物質が出てこない。"];
      let ly = 76;
      lines.forEach((l, i) => {
        const last = st.step === 0 && i === lines.length - 1;
        for (const part of wrapLines(ctx, l, W - 462 - 12, { size: 13, bold: last })) {
          text(ctx, part, 462, ly, { size: 13, bold: last, color: last ? (m.dna ? COLORS.green : COLORS.red) : COLORS.ink });
          ly += 22;
        }
        ly += 2;
      });
      text(ctx, `${st.step + 1} / ${STEPS.length}`, 700, H - 14, { size: 12, align: "right", color: COLORS.muted });

      if (st.step === 0 && st.mat !== "broccoli") {
        materialView(m, t);
      } else if (st.step === 0) {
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
          ctx.fillStyle = m.color.replace(/[\d.]+\)$/, "1)");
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
        beaker(70, 150, 180, 190, lerp(0.35, 0.6, t), m.color);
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
          ctx.fillStyle = m.color.replace(/[\d.]+\)$/, "1)");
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
        text(ctx, m.dna ? "ろ液（DNAが溶けている）" : "ろ液（DNAはほとんどない）", 260, 330, { size: 12, color: COLORS.green, bold: true });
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
        tubeFill(x, y, w, h, ethTop, boundary, water ? "rgba(205,228,190,0.75)" : "rgba(225,238,248,0.9)");
        // 壁を伝う流れ
        if (st.t < 0.9) {
          ctx.strokeStyle = "rgba(150,190,230,0.9)";
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(x + w - 4, 40);
          ctx.lineTo(x + w - 4, ethTop);
          ctx.stroke();
        }
        if (t > 0.3 && fiber) fibers(x + w / 2, boundary, (t - 0.3) / 0.7, 50);
        text(ctx, water ? "水（ろ液と混ざる）" : "エタノール層", x + w + 12, (ethTop + boundary) / 2, { size: 12, color: COLORS.blue });
        text(ctx, "ろ液", x + w + 12, 300, { size: 12, color: COLORS.green });
        if (fiber) text(ctx, "白い繊維状の物質", x - 12, boundary - 10, { size: 12, align: "right", bold: true });
        else if (t > 0.5) text(ctx, "何も現れない", x - 12, boundary - 10, { size: 13, align: "right", bold: true, color: COLORS.red });
        text(ctx, water ? "（冷やした水）" : "（冷やしたエタノール）", x + w / 2, 30, { size: 12, align: "center", color: COLORS.blue });
      } else {
        const x = 190,
          y = 60,
          w = 70,
          h = 290;
        tube(x, y, w, h);
        tubeFill(x, y, w, h, 250, h + y, "rgba(190,220,160,0.75)");
        tubeFill(x, y, w, h, 150, 250, water ? "rgba(205,228,190,0.75)" : "rgba(225,238,248,0.9)");
        if (fiber) fibers(x + w / 2, 250, 1 - t * 0.8, 50);
        // ガラス棒
        const rodTop = 20;
        const rodBottom = lerp(250, 140, Math.max(0, t - 0.5) * 2);
        ctx.strokeStyle = "rgba(160,190,200,0.9)";
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.moveTo(x + w / 2, rodTop);
        ctx.lineTo(x + w / 2, rodBottom);
        ctx.stroke();
        if (fiber) {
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
        } else text(ctx, "巻き取れるものがない", x + w + 16, rodBottom - 10, { size: 12, bold: true, color: COLORS.red });
      }
    }

    // ① ブロッコリー以外の材料：拡大した細胞（核があるか）
    function materialView(m, t) {
      const cx = 220,
        cy = 180,
        R = 130;
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.fillStyle = "#fbfaf6";
      ctx.fill();
      ctx.clip();
      const r = rng(3);
      const nuc = (x, y, rad) => {
        ctx.fillStyle = "rgba(123,75,179,0.75)";
        ctx.beginPath();
        ctx.arc(x, y, rad, 0, Math.PI * 2);
        ctx.fill();
      };
      if (m.cell === "plant" || m.cell === "animal") {
        const sz = m.cell === "plant" ? 44 : 40;
        for (let y = cy - R; y < cy + R; y += sz)
          for (let x = cx - R; x < cx + R; x += sz) {
            ctx.strokeStyle = m.cell === "plant" ? "#6a9a5b" : "#b07a6e";
            ctx.lineWidth = m.cell === "plant" ? 2.5 : 1.5;
            if (m.cell === "plant") ctx.strokeRect(x + 1, y + 1, sz - 2, sz - 2);
            else {
              ctx.beginPath();
              ctx.ellipse(x + sz / 2, y + sz / 2, sz / 2 - 2, sz / 2 - 4, r() * 3, 0, Math.PI * 2);
              ctx.stroke();
            }
            nuc(x + sz / 2 + (r() - 0.5) * 8, y + sz / 2 + (r() - 0.5) * 8, 7);
          }
      } else if (m.cell === "sperm") {
        for (let i = 0; i < 60; i++) {
          const x = cx + (r() - 0.5) * 2 * R,
            y = cy + (r() - 0.5) * 2 * R,
            a = r() * 6.28;
          ctx.strokeStyle = "#a99";
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.quadraticCurveTo(x + Math.cos(a) * 14, y + Math.sin(a) * 14 + 6, x + Math.cos(a) * 26, y + Math.sin(a) * 26);
          ctx.stroke();
          nuc(x, y, 5.5);
        }
      } else if (m.cell === "bird" || m.cell === "rbc") {
        for (let i = 0; i < 26; i++) {
          const x = cx + (r() - 0.5) * 2 * R,
            y = cy + (r() - 0.5) * 2 * R;
          ctx.fillStyle = "rgba(208,71,58,0.55)";
          ctx.strokeStyle = "rgba(160,40,40,0.7)";
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          if (m.cell === "bird") ctx.ellipse(x, y, 20, 13, r() * 3, 0, Math.PI * 2);
          else ctx.arc(x, y, 16, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          if (m.cell === "bird") nuc(x, y, 5);
          else {
            // 中央のくぼみ（核はない）
            ctx.fillStyle = "rgba(255,255,255,0.35)";
            ctx.beginPath();
            ctx.arc(x, y, 7, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      } else {
        // 細胞がない（結晶・粒・液）
        for (let i = 0; i < 40; i++) {
          const x = cx + (r() - 0.5) * 2 * R,
            y = cy + (r() - 0.5) * 2 * R;
          ctx.fillStyle = m.color.replace(/[\d.]+\)$/, "1)");
          ctx.strokeStyle = "#bbb";
          ctx.lineWidth = 1;
          ctx.beginPath();
          if (st.mat === "sugar") ctx.rect(x, y, 14, 14);
          else ctx.arc(x, y, st.mat === "eggwhite" ? 3 : 8, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      }
      ctx.restore();
      ctx.strokeStyle = COLORS.muted;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.stroke();
      text(ctx, `${m.label}（拡大）`, cx, 32, { size: 13, align: "center", bold: true });
      const has = m.cell === "plant" || m.cell === "animal" || m.cell === "sperm" || m.cell === "bird";
      if (t > 0.4)
        text(ctx, has ? "紫：核（DNAがある）" : m.cell === "rbc" ? "赤血球に核がない" : "細胞がない", cx, 340, {
          size: 13,
          align: "center",
          bold: true,
          color: has ? COLORS.purple : COLORS.red,
        });
    }

    return { destroy: () => anim.stop() };
  },
};
