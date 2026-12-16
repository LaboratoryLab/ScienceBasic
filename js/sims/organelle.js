// 細胞分画で取り出した細胞小器官と ATP の合成（呼吸・光合成）
import { createCanvas, controls, select, button, note, loop, text, axes, plotLine, roundRect, arrow, rng, COLORS } from "./lib.js";

export const SAMPLES = {
  cyto: { label: "細胞質基質（上澄み）だけ" },
  mito: { label: "ミトコンドリアだけ" },
  both: { label: "細胞質基質＋ミトコンドリア" },
  chloro: { label: "葉緑体だけ" },
};
export const SUBSTRATES = {
  glucose: { label: "グルコース" },
  pyruvate: { label: "ピルビン酸（グルコースが分解されてできる物質）" },
  none: { label: "何も加えない" },
};

// 1分あたりの ATP 合成量（相対値）と、気体の出入り（＋は放出、−は吸収）
export function rates(sample, sub, o2, light) {
  const r = { atp: 0, o2: 0, co2: 0, why: "" };
  if (sample === "chloro") {
    if (light) Object.assign(r, { atp: 8, o2: 6, co2: -6, why: "光のエネルギーで ATP がつくられ、水が分解されて O₂ が出る" });
    else r.why = "光がないので、光のエネルギーを使う反応が進まない";
    return r;
  }
  const glyco = (sample === "cyto" || sample === "both") && sub === "glucose";
  const mitoFuel = (sample === "mito" && sub === "pyruvate") || (sample === "both" && sub !== "none");
  if (glyco) Object.assign(r, { atp: 2, co2: o2 ? 0 : 1, why: "細胞質基質でグルコースが分解され、ATP が少しできる" });
  if (mitoFuel && o2) {
    Object.assign(r, { atp: r.atp + 12, o2: -6, co2: 6, why: "ミトコンドリアで有機物が O₂ を使って分解され、ATP が多くできる" });
  } else if (mitoFuel && !o2) {
    if (!glyco) r.why = "O₂ がないので、ミトコンドリアでの分解が進まない";
    else r.why += "（O₂ がないので、ミトコンドリアでは進まない）";
  } else if (sample === "mito" && sub === "glucose") {
    r.why = "グルコースは、細胞質基質で分解されてからでないとミトコンドリアで使われない";
  } else if (!glyco && !r.why) {
    r.why = sample === "cyto" ? "細胞質基質だけでは、ピルビン酸からほとんど ATP をつくれない" : "分解する有機物がない";
  }
  return r;
}

// 問題の表と同じ言葉で
export const atpWord = (a) => (a >= 8 ? "大きく増加" : a > 0 ? "少し増加" : "ほとんど変化なし");
export const o2Word = (v) => (v < 0 ? "減少" : v > 0 ? "増加" : "変化なし");

const CONFIGS = {
  "organelle-01": {
    head: "授業用の条件：ホウレンソウの葉から取り出した葉緑体・ミトコンドリア（表の試験管1〜5）",
    start: { sample: "chloro", sub: "none", o2: "yes", light: "light" },
  },
  "organelle-01-p": {
    head: "問題演習の条件：ラットの肝臓から分けた細胞質基質・ミトコンドリア（表の試験管1〜6）",
    start: { sample: "both", sub: "glucose", o2: "yes", light: "dark" },
  },
};
// 問題データの simPresets で選べる名前
export const PRESETS = Object.keys(CONFIGS);

export default {
  mount(root, { preset } = {}) {
    const P = CONFIGS[preset];
    const { ctx, W, H } = createCanvas(root, 760, 560, "取り出した細胞小器官に物質を加えたときの、ATPと気体の変化と、結果の表");
    const ui = controls(root);
    const st = { sample: "both", sub: "glucose", o2: "yes", light: "dark", ...(P ? P.start : {}), t: 0, prev: null, log: [] };
    const R = rng(4);
    const dots = Array.from({ length: 40 }, () => ({ x: R(), y: R(), p: R() }));
    const keep = () => {
      st.prev = { pts: curve(), label: SAMPLES[st.sample].label };
      st.t = 0;
    };
    const cur = () => rates(st.sample, st.sub, st.o2 === "yes", st.light === "light");
    const curve = () => {
      const r = cur();
      return Array.from({ length: 21 }, (_, i) => [i / 2, Math.min(100, r.atp * (i / 2))]);
    };
    select(ui, {
      label: "試料",
      value: st.sample,
      options: Object.entries(SAMPLES).map(([value, s]) => ({ value, label: s.label })),
      onChange: (v) => (keep(), (st.sample = v)),
    });
    select(ui, {
      label: "加える物質",
      value: st.sub,
      options: Object.entries(SUBSTRATES).map(([value, s]) => ({ value, label: s.label })),
      onChange: (v) => (keep(), (st.sub = v)),
    });
    select(ui, {
      label: "酸素",
      value: st.o2,
      options: [
        { value: "yes", label: "あり" },
        { value: "no", label: "なし" },
      ],
      onChange: (v) => (keep(), (st.o2 = v)),
    });
    select(ui, {
      label: "光",
      value: st.light,
      options: [
        { value: "dark", label: "暗所" },
        { value: "light", label: "光を当てる" },
      ],
      onChange: (v) => (keep(), (st.light = v)),
    });
    button(ui, "はじめから", () => (st.t = 0), false);
    button(ui, "表を消す", () => (st.log = []));
    note(
      root,
      "細胞をすりつぶして遠心分離すると、核・葉緑体・ミトコンドリア・細胞質基質（上澄み）を分けて取り出せる（<strong>細胞分画法</strong>）。ミトコンドリアでは O₂ を使って有機物を分解し、多くの ATP をつくる（<strong>呼吸</strong>）。葉緑体では光のエネルギーで ATP をつくり、それを使って CO₂ から有機物を合成する（<strong>光合成</strong>）。グルコースはまず細胞質基質で分解され、できたピルビン酸がミトコンドリアで使われる（くわしくは「生物」で学ぶ）。ミトコンドリアと葉緑体はどちらも<strong>二重の膜</strong>に囲まれ、独自の <strong>DNA</strong> をもつ。10分たつと右下の表に結果が記録される。灰色の線は直前の条件。数値はしくみを示すためのモデル。",
    );

    const anim = loop(root, (dt) => {
      st.t = Math.min(10, st.t + dt * 1.2);
      dots.forEach((d) => (d.p = (d.p + dt * 0.25) % 1));
      if (st.t >= 10) record();
      draw();
    });

    function record() {
      const r = cur();
      const row = [
        SAMPLES[st.sample].label.replace("（上澄み）", ""),
        st.sample === "chloro" ? "―" : SUBSTRATES[st.sub].label.replace(/（.*）/, ""),
        st.sample === "chloro" ? "―" : st.o2 === "yes" ? "あり" : "なし",
        st.sample === "chloro" ? (st.light === "light" ? "光" : "暗所") : "―",
        atpWord(r.atp),
        o2Word(r.o2),
      ];
      const k = row.slice(0, 4).join("|");
      if (st.log.some((x) => x.slice(0, 4).join("|") === k)) return;
      st.log.push(row);
      if (st.log.length > 6) st.log.shift();
    }

    // 二重の膜と DNA（小さな輪）
    function dna(x, y) {
      ctx.strokeStyle = COLORS.purple;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(x, y, 9, 6, 0.4, 0, Math.PI * 2);
      ctx.stroke();
    }

    function drawOrganelle(r) {
      const cx = 170,
        cy = 170;
      ctx.fillStyle = "#f3f7f5";
      roundRect(ctx, 20, 40, 300, 280, 12);
      ctx.fill();
      text(ctx, "試験管の中のようす", 30, 62, { size: 13, bold: true });
      if (st.sample === "chloro") {
        ctx.fillStyle = "#7fbf7a";
        ctx.strokeStyle = "#2f6b37";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(cx, cy, 112, 62, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(cx, cy, 106, 56, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = "#3f8f4a";
        for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) ctx.fillRect(cx - 76 + i * 30, cy - 30 + j * 22, 18, 10);
        dna(cx + 70, cy + 28);
        text(ctx, "葉緑体", cx, cy + 84, { size: 13, align: "center", bold: true });
        if (st.light === "light") {
          ctx.strokeStyle = COLORS.orange;
          ctx.lineWidth = 2;
          for (let i = 0; i < 5; i++) {
            ctx.beginPath();
            ctx.moveTo(cx - 90 + i * 45, 70);
            ctx.lineTo(cx - 80 + i * 45, 100);
            ctx.stroke();
          }
        }
      } else {
        if (st.sample !== "mito") {
          ctx.fillStyle = "rgba(240, 200, 120, 0.35)";
          roundRect(ctx, 40, 76, 260, 200, 10);
          ctx.fill();
          text(ctx, "細胞質基質", 50, 96, { size: 12, color: COLORS.muted });
        }
        if (st.sample !== "cyto") {
          ctx.fillStyle = "#e8a28a";
          ctx.strokeStyle = "#a8523b";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.ellipse(cx, cy + 10, 96, 50, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.beginPath();
          ctx.ellipse(cx, cy + 10, 89, 44, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.beginPath();
          for (let i = 0; i <= 8; i++) {
            const x = cx - 72 + i * 18;
            ctx.lineTo(x, cy + 10 + (i % 2 ? 28 : -28));
          }
          ctx.stroke();
          dna(cx + 58, cy + 30);
          text(ctx, "ミトコンドリア", cx, cy + 80, { size: 13, align: "center", bold: true });
        }
      }
      if (st.sample !== "cyto") {
        text(ctx, "二重の膜", 230, 110, { size: 12, color: COLORS.muted });
        text(ctx, "○ DNA", 238, st.sample === "chloro" ? 262 : 262, { size: 12, color: COLORS.purple });
      }
      // ATP の粒
      const n = Math.round((r.atp / 14) * dots.length);
      ctx.fillStyle = "#e0b416";
      dots.slice(0, n).forEach((d) => {
        ctx.beginPath();
        ctx.arc(40 + d.x * 260, 300 - d.p * 210, 4, 0, Math.PI * 2);
        ctx.fill();
      });
      text(ctx, "● ATP", 252, 310, { size: 12, color: "#9a7b0c" });
      const gas = (v, label, y) => {
        const s = v > 0 ? `${label} 放出` : v < 0 ? `${label} 吸収` : `${label} 変化なし`;
        text(ctx, s, 30, y, { size: 13, color: v > 0 ? COLORS.blue : v < 0 ? COLORS.red : COLORS.muted });
      };
      gas(r.o2, "O₂", 342);
      gas(r.co2, "CO₂", 362);
      // 呼吸の場所の流れ
      if (st.sample === "both" && st.sub === "glucose") {
        const y = 342;
        text(ctx, "グルコース", 150, y, { size: 12 });
        arrow(ctx, 214, y - 4, 236, y - 4, { color: COLORS.muted, width: 1.5, head: 6 });
        text(ctx, "ピルビン酸", 240, y, { size: 12 });
        text(ctx, "細胞質基質で分解", 150, y + 18, { size: 12, color: COLORS.orange });
        text(ctx, st.o2 === "yes" ? "→ ミトコンドリアで O₂ を使って分解" : "→ O₂ がないので先へ進まない", 150, y + 36, {
          size: 12,
          color: st.o2 === "yes" ? "#a8523b" : COLORS.red,
        });
      }
    }

    function drawTable() {
      const x0 = 20,
        y0 = 420;
      const cols = [
        ["入れたもの", 230],
        ["加えた物質", 120],
        ["O₂", 60],
        ["光", 70],
        ["ATPの量", 140],
        ["液中の O₂ の量", 110],
      ];
      text(ctx, "結果の表（10分後）", x0, y0 - 8, { size: 13, bold: true });
      let x = x0;
      ctx.fillStyle = "#eef4f1";
      ctx.fillRect(
        x0,
        y0,
        cols.reduce((a, c) => a + c[1], 0),
        20,
      );
      cols.forEach(([h, w]) => {
        text(ctx, h, x + 4, y0 + 15, { size: 12, bold: true });
        x += w;
      });
      st.log.forEach((row, i) => {
        let x = x0;
        const y = y0 + 20 + i * 18 + 14;
        row.forEach((c, j) => {
          const col = j === 4 ? (c === "ほとんど変化なし" ? COLORS.muted : COLORS.green) : COLORS.ink;
          text(ctx, c, x + 4, y, { size: 12, color: col, bold: j === 4 });
          x += cols[j][1];
        });
      });
      if (!st.log.length) text(ctx, "（条件を選んで「▶ スタート」）", x0 + 4, y0 + 36, { size: 12, color: COLORS.muted });
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      if (P) text(ctx, P.head, 20, 22, { size: 13, bold: true, color: COLORS.purple });
      const r = cur();
      drawOrganelle(r);
      const box = { x: 400, y: 62, w: 330, h: 170 };
      const { px, py } = axes(ctx, box, {
        xMin: 0,
        xMax: 10,
        yMin: 0,
        yMax: 100,
        xLabel: "時間（分）",
        yLabel: "できたATPの量（相対値）",
        xTicks: [0, 2, 4, 6, 8, 10],
        yTicks: [0, 50, 100],
      });
      if (st.prev) plotLine(ctx, st.prev.pts, px, py, { color: "#b5c0ba", width: 2 });
      plotLine(
        ctx,
        curve().filter(([x]) => x <= st.t),
        px,
        py,
        { color: COLORS.orange },
      );
      drawTable();
      text(ctx, r.why, 20, 392, { size: 13, bold: true, color: COLORS.ink });
    }
    return { destroy: () => anim.stop() };
  },
};
