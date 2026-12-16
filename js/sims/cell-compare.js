// 原核細胞と真核細胞：構造の有無の表から生物を決める、細胞のつくりと染色像、細胞・ウイルスの大きさくらべ（対数目盛り）
import { createCanvas, controls, select, note, text, roundRect, COLORS, FONT } from "./lib.js";

// nm：核膜、mt：ミトコンドリア、ch：葉緑体、wall：細胞壁、photo：光合成、size：おおよその大きさ（μm）
export const ORG = {
  ecoli: { name: "大腸菌", nm: 0, mt: 0, ch: 0, wall: 1, photo: 0, size: 3, type: "rod" },
  lactic: { name: "乳酸菌", nm: 0, mt: 0, ch: 0, wall: 1, photo: 0, size: 2, type: "rod" },
  nostoc: { name: "ネンジュモ", nm: 0, mt: 0, ch: 0, wall: 1, photo: 1, size: 5, type: "beads" },
  oscill: { name: "ユレモ", nm: 0, mt: 0, ch: 0, wall: 1, photo: 1, size: 6, type: "filament" },
  yeast: { name: "酵母", nm: 1, mt: 1, ch: 0, wall: 1, photo: 0, size: 8, type: "yeast" },
  euglena: { name: "ミドリムシ", nm: 1, mt: 1, ch: 1, wall: 0, photo: 1, size: 60, type: "euglena" },
  elodea: { name: "オオカナダモ（葉）", nm: 1, mt: 1, ch: 1, wall: 1, photo: 1, size: 80, type: "plant" },
  spinach: { name: "ホウレンソウ（葉）", nm: 1, mt: 1, ch: 1, wall: 1, photo: 1, size: 50, type: "plant" },
  human: { name: "ヒト（口の内側の上皮細胞）", nm: 1, mt: 1, ch: 0, wall: 0, photo: 0, size: 60, type: "animal" },
};
// 大きさくらべに使うもの（μm）
const SIZES = {
  virus: ["インフルエンザウイルス", 0.1],
  mito: ["ミトコンドリア", 2],
  ecoli: ["大腸菌", 3],
  lactic: ["乳酸菌", 2],
  rbc: ["ヒトの赤血球", 7.5],
  yeast: ["酵母", 8],
  cheek: ["ヒトの口の内側の上皮細胞", 60],
  egg: ["ヒトの卵", 140],
  para: ["ゾウリムシ", 200],
};

const CONFIGS = {
  "cell-type-01": {
    head: "授業用の条件：生物ア〜オの表（オは光合成を行う）",
    scene: "table",
    rows: [
      ["ア", "ecoli"],
      ["イ", "elodea"],
      ["ウ", "human"],
      ["エ", "yeast"],
      ["オ", "nostoc"],
    ],
    notes: { オ: "光合成を行う" },
    sizes: ["ecoli", "yeast", "cheek"],
    order: "small",
  },
  "cell-type-01-p": {
    head: "問題演習の条件：生物カ〜コの表（ケは光合成、キはべん毛で泳ぐ）",
    scene: "table",
    rows: [
      ["カ", "lactic"],
      ["キ", "euglena"],
      ["ク", "spinach"],
      ["ケ", "oscill"],
      ["コ", "human"],
    ],
    notes: { ケ: "光合成を行う", キ: "単細胞・べん毛で泳ぐ" },
    sizes: ["lactic", "cheek"],
    order: "small",
  },
  "cell-structure-01": {
    head: "授業用の条件：a インフルエンザウイルス b 大腸菌 c ヒトの赤血球 d ゾウリムシ",
    scene: "size",
    sizes: ["virus", "ecoli", "rbc", "para"],
    order: "small",
  },
  "cell-structure-01-p": {
    head: "問題演習の条件：a ヒトの赤血球 b ヒトの卵 c ミトコンドリア d 口の内側の上皮細胞",
    scene: "size",
    sizes: ["rbc", "egg", "mito", "cheek"],
    order: "large",
  },
};
// 問題データの simPresets で選べる名前
export const PRESETS = Object.keys(CONFIGS);

// 表の1行から、どの仲間かを決める道すじ
export function classify(o, photo) {
  if (!o.nm) return photo ? "cyano" : "bact";
  if (o.ch) return o.wall ? "plant" : "euglena";
  return o.wall ? "fungi" : "animal";
}

export default {
  mount(root, { preset } = {}) {
    const P = CONFIGS[preset];
    const C = P && P.rows ? P : CONFIGS["cell-type-01"];
    const st = {
      scene: P ? P.scene : "cell",
      row: 0,
      reveal: false,
      org: "elodea",
      stain: false,
      sizes: P ? P.sizes : ["virus", "ecoli", "rbc", "para"],
      order: P ? P.order : "small",
    };
    const { ctx, W, H } = createCanvas(root, 760, 470, "原核細胞と真核細胞のつくりの比較、表から生物を決める手順、大きさくらべ");
    const ui = controls(root);
    select(ui, {
      label: "場面",
      value: st.scene,
      options: [
        { value: "table", label: "① 表から生物を決める" },
        { value: "cell", label: "② 細胞のつくりと染色" },
        { value: "size", label: "③ 大きさくらべ" },
      ],
      onChange: (v) => ((st.scene = v), show(), draw()),
    });
    const c1 = controls(root);
    select(c1, {
      label: "表の行",
      value: "0",
      options: C.rows.map(([l], i) => ({ value: String(i), label: l })),
      onChange: (v) => ((st.row = Number(v)), draw()),
    });
    select(c1, {
      label: "生物の名前",
      value: "hide",
      options: [
        { value: "hide", label: "かくす（自分で決める）" },
        { value: "show", label: "表示する（答え合わせ）" },
      ],
      onChange: (v) => ((st.reveal = v === "show"), draw()),
    });
    const c2 = controls(root);
    select(c2, {
      label: "生物",
      value: st.org,
      options: Object.entries(ORG).map(([value, o]) => ({ value, label: o.name })),
      onChange: (v) => ((st.org = v), draw()),
    });
    select(c2, {
      label: "見え方",
      value: "plain",
      options: [
        { value: "plain", label: "つくり（電子顕微鏡などで調べた模式図）" },
        { value: "stain", label: "酢酸オルセインで染めた光学顕微鏡の像" },
      ],
      onChange: (v) => ((st.stain = v === "stain"), draw()),
    });
    const c3 = controls(root);
    const sizeSel = select(c3, {
      label: "並べるもの",
      value: P && P.scene === "size" ? preset : "all",
      options: [
        { value: "all", label: "いろいろな細胞とウイルス" },
        { value: "cell-structure-01", label: "授業用の a〜d" },
        { value: "cell-structure-01-p", label: "問題演習の a〜d" },
      ],
      onChange: (v) => {
        if (v === "all") [st.sizes, st.order] = [Object.keys(SIZES), "small"];
        else [st.sizes, st.order] = [CONFIGS[v].sizes, CONFIGS[v].order];
        draw();
      },
    });
    if (!(P && P.scene === "size")) {
      sizeSel.value = "all";
      st.sizes = Object.keys(SIZES);
    }
    function show() {
      c1.hidden = st.scene !== "table";
      c2.hidden = st.scene !== "cell";
      c3.hidden = st.scene !== "size";
    }
    show();
    note(
      root,
      "<strong>原核細胞</strong>：核膜がなく、DNA は細胞質中にある。ミトコンドリアや葉緑体などの膜で囲まれた細胞小器官もない（細菌、シアノバクテリア）。シアノバクテリアは葉緑体をもたないが、光合成色素をもち光合成をする。<strong>真核細胞</strong>：核膜に包まれた核をもつ（動物・植物・菌類・ミドリムシなど）。すべての細胞は<strong>細胞膜</strong>に囲まれ、遺伝情報として <strong>DNA</strong> をもつ。<strong>酢酸オルセイン</strong>は核（染色体）を赤く染める。大きさくらべの目盛りは、1目盛りで10倍になる（対数目盛り）。",
    );

    // ---------- ① 表から決める ----------
    function drawTable() {
      const cols = ["核膜", "ミトコンドリア", "葉緑体", "細胞壁"];
      const keys = ["nm", "mt", "ch", "wall"];
      const x0 = 20,
        y0 = 50,
        rh = 30;
      const cw = [44, 56, 104, 64, 64];
      const xs = cw.reduce((a, w) => [...a, a[a.length - 1] + w], [x0]);
      ctx.fillStyle = "#eef4f1";
      ctx.fillRect(x0, y0, xs[5] - x0, rh);
      ["生物", ...cols].forEach((h, j) => text(ctx, h, xs[j] + cw[j] / 2, y0 + 20, { size: 12, bold: true, align: "center" }));
      C.rows.forEach(([l, k], i) => {
        const y = y0 + (i + 1) * rh;
        if (i === st.row) {
          ctx.fillStyle = "rgba(47,111,179,0.12)";
          ctx.fillRect(x0, y, xs[5] - x0, rh);
        }
        text(ctx, l, xs[0] + cw[0] / 2, y + 20, { size: 13, bold: true, align: "center" });
        keys.forEach((q, j) =>
          text(ctx, ORG[k][q] ? "○" : "×", xs[j + 1] + cw[j + 1] / 2, y + 20, {
            size: 14,
            align: "center",
            color: ORG[k][q] ? COLORS.green : COLORS.red,
          }),
        );
        ctx.strokeStyle = COLORS.line;
        ctx.strokeRect(x0, y, xs[5] - x0, rh);
      });
      const names = C.rows.map(([, k]) => ORG[k].name);
      const nt = Object.entries(C.notes).map(([l, v]) => `${l}：${v}`);
      text(ctx, nt.join("　"), x0, y0 + 6 * rh + 22, { size: 12, color: COLORS.purple });
      text(ctx, `候補：${names.join("、")}`, x0, 304, { size: 12, color: COLORS.muted });

      // 判定の道すじ
      const [letter, key] = C.rows[st.row];
      const o = ORG[key];
      const path = classify(o, o.photo && !o.nm);
      const tx = 380;
      let y = 54;
      const groups = (g) =>
        C.rows
          .filter(([, k]) => classify(ORG[k], ORG[k].photo && !ORG[k].nm) === g)
          .map(([, k]) => ORG[k].name.replace(/（.*）/, ""))
          .join("・");
      const L = [
        [0, "核膜 ×（原核生物）", ["cyano", "bact"]],
        [1, "光合成する → シアノバクテリア", ["cyano"], "cyano"],
        [1, "光合成しない → 細菌", ["bact"], "bact"],
        [0, "核膜 ○（真核生物）", ["plant", "euglena", "fungi", "animal"]],
        [1, "葉緑体 ○", ["plant", "euglena"]],
        [2, "細胞壁 ○ → 植物", ["plant"], "plant"],
        [2, "細胞壁 × → ミドリムシなど", ["euglena"], "euglena"],
        [1, "葉緑体 ×", ["fungi", "animal"]],
        [2, "細胞壁 ○ → 菌類", ["fungi"], "fungi"],
        [2, "細胞壁 × → 動物", ["animal"], "animal"],
      ];
      text(ctx, `${letter} の判定の道すじ`, tx, y - 18 + 14, { size: 13, bold: true, color: COLORS.blue });
      y += 14;
      for (const [lv, s, on, g] of L) {
        y += 21;
        const hit = on.includes(path);
        const x = tx + lv * 22;
        if (lv) text(ctx, "└", x - 16, y, { size: 13, color: COLORS.muted });
        text(ctx, s, x, y, { size: 13, bold: hit, color: hit ? COLORS.blue : COLORS.muted });
        if (g) {
          const gl = groups(g);
          if (gl) {
            ctx.font = `${hit ? "700 " : ""}13px ${FONT}`;
            if (st.reveal)
              text(ctx, `（${gl}）`, x + ctx.measureText(s).width + 4, y, { size: 12, color: hit ? COLORS.green : COLORS.muted });
          }
        }
      }
      const why = {
        cyano: "核膜がない → 原核生物。光合成をするのでシアノバクテリア（葉緑体はないが光合成色素をもつ）。",
        bact: "核膜がない → 原核生物。光合成をしないので細菌。",
        plant: "核膜あり（真核）、葉緑体と細胞壁がある → 植物。",
        euglena: "核膜あり（真核）、葉緑体はあるが細胞壁がない → ミドリムシ（「細胞壁なし＝動物」と決めつけない）。",
        fungi: "核膜あり（真核）、葉緑体がなく細胞壁がある → 菌類（酵母など）。",
        animal: "核膜あり（真核）、葉緑体も細胞壁もない → 動物。",
      }[path];
      text(ctx, why, 20, 334, { size: 13, bold: true, color: COLORS.green });
      text(ctx, st.reveal ? `${letter} ＝ ${o.name}` : "「生物の名前」を表示すると答え合わせができる", 20, 360, {
        size: 14,
        bold: st.reveal,
        color: st.reveal ? COLORS.purple : COLORS.muted,
      });
      const euk = C.rows.filter(([, k]) => ORG[k].nm).map(([l]) => l);
      text(ctx, `酢酸オルセインで赤い核が見えるのは、核膜に包まれた核をもつ ${euk.join("・")}（真核生物）`, 20, 388, { size: 13 });
      text(ctx, "すべての生物に共通：細胞膜で囲まれた細胞からなる、遺伝情報として DNA をもつ、ATP を使う", 20, 412, { size: 13 });
    }

    // ---------- ② 細胞のつくり ----------
    const lab = [];
    function label(x, y, s) {
      lab.push([x, y, s]);
    }
    function nucleus(x, y, r) {
      ctx.fillStyle = st.stain ? "#b0233d" : "#c9a7d8";
      ctx.strokeStyle = "#7b4bb3";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      if (!st.stain) ctx.stroke();
      label(x, y, "核（核膜に包まれる）");
    }
    function mito(x, y) {
      if (st.stain) return;
      ctx.fillStyle = "#e8a28a";
      ctx.strokeStyle = "#a8523b";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(x, y, 14, 7, 0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    function chloro(x, y, s = 1) {
      ctx.fillStyle = st.stain ? "rgba(63,143,74,0.5)" : "#3f8f4a";
      ctx.beginPath();
      ctx.ellipse(x, y, 11 * s, 6 * s, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    function dnaFree(x, y, w) {
      ctx.strokeStyle = st.stain ? "rgba(176,35,61,0.35)" : COLORS.purple;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let i = 0; i <= 20; i++) ctx.lineTo(x - w / 2 + (w * i) / 20, y + Math.sin(i * 1.7) * 6);
      ctx.stroke();
    }
    function drawCell() {
      const o = ORG[st.org];
      lab.length = 0;
      const cx = 190,
        cy = 200;
      ctx.fillStyle = st.stain ? "#fbeef0" : "#f7faf8";
      roundRect(ctx, 20, 50, 340, 300, 12);
      ctx.fill();
      const wallC = "#8a6d3b",
        memC = "#2f6fb3";
      const cyto = st.stain ? "#f6dfe4" : "#fff7e6";
      if (o.type === "rod") {
        ctx.fillStyle = cyto;
        ctx.strokeStyle = wallC;
        ctx.lineWidth = 6;
        roundRect(ctx, cx - 120, cy - 45, 240, 90, 45);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = memC;
        ctx.lineWidth = 2;
        roundRect(ctx, cx - 113, cy - 38, 226, 76, 38);
        ctx.stroke();
        dnaFree(cx, cy, 120);
        label(cx + 40, cy + 4, "DNA（細胞質中にある）");
        label(cx + 118, cy - 18, "細胞壁");
        label(cx + 100, cy + 30, "細胞膜");
      } else if (o.type === "beads" || o.type === "filament") {
        const n = o.type === "beads" ? 5 : 6;
        const step = o.type === "beads" ? 52 : 46,
          hw = o.type === "beads" ? 24 : 21;
        const xOf = (i) => cx - ((n - 1) * step) / 2 + i * step;
        for (let i = 0; i < n; i++) {
          const x = xOf(i);
          ctx.fillStyle = st.stain ? cyto : "#d6ecd0";
          ctx.strokeStyle = wallC;
          ctx.lineWidth = 4;
          ctx.beginPath();
          if (o.type === "beads") ctx.arc(x, cy, hw, 0, Math.PI * 2);
          else ctx.rect(x - hw, cy - 34, hw * 2, 68);
          ctx.fill();
          ctx.stroke();
          ctx.strokeStyle = st.stain ? "rgba(63,143,74,0.4)" : "#3f8f4a";
          ctx.lineWidth = 1.5;
          for (let k = -1; k <= 1; k++) {
            ctx.beginPath();
            ctx.arc(x, cy, 14 + k * 4, 0.3, 2.8);
            ctx.stroke();
          }
          dnaFree(x, cy, 18);
        }
        label(xOf(n - 1) + hw, cy - 6, "細胞壁");
        label(xOf(n - 2), cy + 15, "光合成色素の膜（葉緑体ではない）");
        label(xOf(n - 1), cy, "DNA（細胞質中にある）");
      } else {
        // 真核細胞
        ctx.fillStyle = cyto;
        ctx.strokeStyle = memC;
        ctx.lineWidth = 2;
        ctx.beginPath();
        if (o.type === "yeast") ctx.ellipse(cx, cy, 110, 82, 0, 0, Math.PI * 2);
        else if (o.type === "euglena") {
          ctx.moveTo(cx - 140, cy);
          ctx.quadraticCurveTo(cx - 40, cy - 80, cx + 120, cy - 10);
          ctx.quadraticCurveTo(cx + 140, cy, cx + 120, cy + 10);
          ctx.quadraticCurveTo(cx - 40, cy + 80, cx - 140, cy);
        } else if (o.type === "plant") ctx.rect(cx - 140, cy - 90, 280, 180);
        else {
          const pts = [
            [-120, -60],
            [-20, -95],
            [110, -70],
            [135, 20],
            [60, 95],
            [-80, 85],
            [-140, 20],
          ];
          pts.forEach(([dx, dy], i) => (i ? ctx.lineTo(cx + dx, cy + dy) : ctx.moveTo(cx + dx, cy + dy)));
          ctx.closePath();
        }
        ctx.fill();
        ctx.stroke();
        label(
          o.type === "plant" ? cx + 136 : o.type === "yeast" ? cx + 104 : o.type === "euglena" ? cx + 60 : cx + 130,
          o.type === "euglena" ? cy - 40 : cy + 30,
          "細胞膜",
        );
        if (o.wall) {
          ctx.strokeStyle = wallC;
          ctx.lineWidth = 7;
          ctx.beginPath();
          if (o.type === "yeast") ctx.ellipse(cx, cy, 116, 88, 0, 0, Math.PI * 2);
          else ctx.rect(cx - 147, cy - 97, 294, 194);
          ctx.stroke();
          if (o.type === "yeast") label(cx + 116, cy - 6, "細胞壁");
          else label(cx + 147, cy - 60, "細胞壁");
        }
        if (o.type === "plant") {
          ctx.fillStyle = st.stain ? "rgba(230,240,250,0.8)" : "#dcecf7";
          ctx.strokeStyle = "#7aa6c9";
          ctx.lineWidth = 1.5;
          roundRect(ctx, cx - 100, cy - 60, 200, 120, 30);
          ctx.fill();
          ctx.stroke();
          label(cx, cy + 40, "液胞（一重の膜、細胞液）");
          for (let i = 0; i < 9; i++) chloro(cx - 120 + i * 30, cy - 76);
          for (let i = 0; i < 9; i++) chloro(cx - 120 + i * 30, cy + 76);
          label(cx + 90, cy - 76, "葉緑体（二重膜・DNA）");
          nucleus(cx + 120, cy, 16);
          mito(cx + 118, cy - 44);
          mito(cx + 118, cy + 44);
          label(cx + 118, cy + 44, "ミトコンドリア（二重膜・DNA）");
        } else if (o.type === "yeast") {
          ctx.fillStyle = st.stain ? "rgba(230,240,250,0.8)" : "#dcecf7";
          ctx.beginPath();
          ctx.arc(cx + 40, cy + 10, 34, 0, Math.PI * 2);
          ctx.fill();
          label(cx + 40, cy + 30, "液胞");
          nucleus(cx - 40, cy - 10, 22);
          mito(cx - 50, cy + 40);
          mito(cx + 40, cy - 50);
          label(cx + 40, cy - 50, "ミトコンドリア");
        } else if (o.type === "euglena") {
          nucleus(cx, cy + 4, 18);
          for (let i = 0; i < 5; i++) chloro(cx - 90 + i * 22 + (i > 2 ? 60 : 0), cy + (i % 2 ? 18 : -16), 0.9);
          label(cx - 46, cy + 18, "葉緑体");
          mito(cx + 70, cy + 4);
          label(cx + 70, cy + 4, "ミトコンドリア");
          ctx.strokeStyle = COLORS.ink;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(cx - 140, cy);
          ctx.bezierCurveTo(cx - 160, cy - 40, cx - 150, cy - 60, cx - 165, cy - 100);
          ctx.stroke();
          label(cx - 160, cy - 80, "べん毛（泳ぐ）");
          label(null, null, "細胞壁はない");
        } else {
          nucleus(cx - 10, cy, 24);
          mito(cx + 70, cy - 40);
          mito(cx - 80, cy + 40);
          mito(cx + 60, cy + 50);
          label(cx + 60, cy + 50, "ミトコンドリア");
          label(null, null, "細胞壁はない");
        }
      }
      if (st.stain && !o.nm)
        text(ctx, "核膜がないので、はっきりした核は見えない", cx, 340, { size: 13, align: "center", bold: true, color: COLORS.red });
      if (st.stain && o.nm) text(ctx, "核（染色体）が赤く染まる", cx, 340, { size: 13, align: "center", bold: true, color: "#b0233d" });
      // ラベル（右の列に並べて線でつなぐ）
      if (!st.stain) {
        lab.sort((a, b) => (a[1] ?? 999) - (b[1] ?? 999));
        lab.forEach(([x, y, s], i) => {
          const ly = 70 + i * 26;
          if (x === null) return text(ctx, s, 376, ly, { size: 12, color: COLORS.red });
          ctx.strokeStyle = "rgba(93,107,99,0.6)";
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(372, ly - 4);
          ctx.stroke();
          ctx.fillStyle = COLORS.ink;
          ctx.beginPath();
          ctx.arc(x, y, 2.5, 0, Math.PI * 2);
          ctx.fill();
          text(ctx, s, 376, ly, { size: 12 });
        });
      }
      // ○×
      const x = 586;
      const [n1, n2] = o.name.split(/(?=（)/);
      text(ctx, n1, x, 64, { size: 14, bold: true });
      const w1 = ctx.measureText(n1).width;
      if (n2) text(ctx, n2, x, 84, { size: 12, bold: true });
      text(ctx, o.nm ? "真核生物" : "原核生物", x + w1 + 10, 64, { size: 13, bold: true, color: o.nm ? COLORS.blue : COLORS.orange });
      [
        ["核膜", o.nm],
        ["ミトコンドリア", o.mt],
        ["葉緑体", o.ch],
        ["細胞壁", o.wall],
        ["光合成", o.photo],
        ["細胞膜・DNA", 1],
      ].forEach(([n, v], i) => {
        text(ctx, n, x, 112 + i * 24, { size: 13 });
        text(ctx, v ? "○" : "×", x + 124, 112 + i * 24, { size: 14, bold: true, color: v ? COLORS.green : COLORS.red });
      });
      text(ctx, `大きさ：およそ ${o.size} μm`, x, 270, { size: 13 });
      text(ctx, "図の大きさの比は実際と異なる", x, 290, { size: 12, color: COLORS.muted });
    }

    // ---------- ③ 大きさくらべ ----------
    function drawSize() {
      const x0 = 60,
        x1 = 720,
        y = 300;
      const lo = -3,
        hi = 3; // 1 nm 〜 1 mm
      const px = (um) => x0 + ((Math.log10(um) - lo) / (hi - lo)) * (x1 - x0);
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x0, y);
      ctx.lineTo(x1, y);
      ctx.stroke();
      const tick = ["1 nm", "10 nm", "0.1 μm", "1 μm", "10 μm", "100 μm", "1 mm"];
      tick.forEach((t, i) => {
        const x = x0 + (i / (hi - lo)) * (x1 - x0);
        ctx.beginPath();
        ctx.moveTo(x, y - 6);
        ctx.lineTo(x, y + 6);
        ctx.stroke();
        text(ctx, t, x, y + 24, { size: 12, align: "center", color: COLORS.muted });
      });
      // 見える限界
      const band = (a, b, s, c, yy) => {
        ctx.fillStyle = c;
        ctx.fillRect(px(a), yy, px(b) - px(a), 14);
        text(ctx, s, px(a) + 4, yy + 30, { size: 12, color: COLORS.muted });
      };
      band(0.2, 1000, "光学顕微鏡で見分けられる（約0.2 μm 以上）", "rgba(47,111,179,0.18)", 336);
      band(100, 1000, "肉眼（約0.1 mm 以上）", "rgba(224,138,30,0.3)", 382);
      // 並べるもの（大きいものほど上の段。名前は点の左に書く）
      const letters = "abcd";
      const isAll = st.sizes.length > 4;
      const items = st.sizes.map((k, i) => ({ k, name: SIZES[k][0], um: SIZES[k][1], tag: isAll ? "" : letters[i] }));
      const sorted = [...items].sort((a, b) => a.um - b.um);
      const gap = isAll ? 24 : 40;
      sorted.forEach((it, i) => {
        const x = px(it.um);
        const ly = 280 - (i + 1) * gap;
        ctx.strokeStyle = "rgba(47,125,91,0.5)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, ly - 4);
        ctx.stroke();
        ctx.fillStyle = COLORS.green;
        ctx.beginPath();
        ctx.arc(x, y, 6, 0, Math.PI * 2);
        ctx.fill();
        const s = `${it.tag ? `${it.tag} ` : ""}${it.name}（約${it.um} μm）`;
        text(ctx, s, x - 6, ly, { size: 13, align: "right", bold: !!it.tag, color: COLORS.ink });
      });
      if (!isAll) {
        const seq = (st.order === "small" ? sorted : [...sorted].reverse()).map((it) => it.tag).join(" → ");
        text(ctx, `${st.order === "small" ? "小さいもの" : "大きいもの"}から順に：${seq}`, 20, 446, {
          size: 15,
          bold: true,
          color: COLORS.green,
        });
      } else
        text(ctx, "原核細胞（細菌）は数 μm、真核細胞は数十 μm 程度。ウイルスは細胞よりずっと小さい", 20, 446, {
          size: 13,
          color: COLORS.green,
          bold: true,
        });
      text(ctx, "1目盛りで10倍（対数目盛り）", 20, 50, { size: 12, color: COLORS.muted });
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      text(ctx, P ? P.head : "生物を選んで比べる", 14, 24, { size: 13, bold: true, color: P ? COLORS.purple : COLORS.muted });
      if (st.scene === "table") drawTable();
      else if (st.scene === "cell") drawCell();
      else drawSize();
    }
    draw();
    return { destroy() {} };
  },
};
