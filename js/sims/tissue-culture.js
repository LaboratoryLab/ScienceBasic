// 分化と遺伝子の発現：植物の組織培養で切片から植物体が再生する流れ、根と葉の細胞の DNA・mRNA のくらべ、
// 条件を1つだけ変える対照実験の組み立てを、1つの画面で切り替えて見る。
import { createCanvas, controls, slider, select, note, loop, text, arrow, roundRect, clamp, COLORS } from "./lib.js";

// 細胞がもつ遺伝子（説明のための代表例）。どの細胞も6つすべてをもち、発現するものが細胞ごとにちがう
const GENES = [
  { k: "resp", short: "呼吸", name: "呼吸の酵素" },
  { k: "wall", short: "細胞壁", name: "細胞壁の成分" },
  { k: "div", short: "分裂", name: "細胞分裂を進める" },
  { k: "photo", short: "葉緑体", name: "葉緑体のタンパク質" },
  { k: "hair", short: "根毛", name: "根毛をつくる" },
  { k: "flower", short: "花", name: "花をつくる" },
];
// 細胞の種類ごとに発現している遺伝子
const EXPR = {
  root: ["resp", "wall", "hair"],
  leaf: ["resp", "wall", "photo"],
  callus: ["resp", "wall", "div"],
};
const BROWN = "#8a6a3a";
const GENE_COLOR = { resp: COLORS.orange, wall: BROWN, div: COLORS.purple, photo: COLORS.green, hair: COLORS.blue, flower: COLORS.red };

const PLANTS = { carrot: "ニンジン", tobacco: "タバコ" };
const PART = { root: "根", leaf: "葉" };
const FACTORS = [
  { k: "part", name: "切片の種類" },
  { k: "hormone", name: "植物ホルモン" },
  { k: "light", name: "光" },
];

// 問題データの simPresets で選べる名前
export const PRESETS = ["totipotency-01", "totipotency-01-p"];
const PRESET_STATE = {
  "totipotency-01": {
    tag: "授業用の問題の条件",
    plant: "carrot",
    part: "root",
    cols: [
      ["root", "もとの根"],
      ["leaf", "もとの葉"],
      ["leaf", "再生した葉"],
    ],
    purpose: "hormone",
    A: { part: "root", hormone: "yes", light: "light" },
    B: { part: "leaf", hormone: "no", light: "light" },
  },
  "totipotency-01-p": {
    tag: "問題演習の条件",
    plant: "tobacco",
    part: "leaf",
    cols: [
      ["leaf", "もとの葉"],
      ["root", "再生した根"],
      ["leaf", "再生した葉"],
    ],
    purpose: "light",
    A: { part: "leaf", hormone: "yes", light: "light" },
    B: { part: "root", hormone: "yes", light: "dark" },
  },
};
const DEFAULT = {
  tag: "",
  plant: "carrot",
  part: "root",
  cols: [
    ["root", "もとの根"],
    ["leaf", "もとの葉"],
    ["leaf", "再生した葉"],
  ],
  purpose: "hormone",
  A: { part: "root", hormone: "yes", light: "light" },
  B: { part: "root", hormone: "no", light: "light" },
};

// 培養した日数から、いまの段階（0 切片／1 カルス／2 芽・根の分化／3 植物体）
export function stageOf(day) {
  return day < 5 ? 0 : day < 25 ? 1 : day < 45 ? 2 : 3;
}
// 培地の条件から、60日後の結果
export function outcome({ hormone, light }) {
  if (hormone === "no") return { regen: false, green: false, text: ["カルスができず、", "植物体は再生しない"] };
  if (light === "dark") return { regen: true, green: false, text: ["芽や根はできるが、", "芽は白っぽい（緑にならない）"] };
  return { regen: true, green: true, text: ["カルスから芽と根ができ、", "緑の植物体が再生する"] };
}
// 対照実験の判定
export function judge(purpose, A, B) {
  const diff = FACTORS.filter((f) => A[f.k] !== B[f.k]);
  const target = FACTORS.find((f) => f.k === purpose);
  const names = diff.map((f) => f.name).join("と");
  if (diff.length === 0) return { ok: false, lines: ["AとBの条件がすべて同じなので、", "何も比べられない。"] };
  if (diff.length === 1 && diff[0].k === purpose)
    return { ok: true, lines: [`変えた条件は${target.name}だけ。`, `→ 結果の差は${target.name}による`, "　と判断できる（対照実験）。"] };
  if (diff.some((f) => f.k === purpose))
    return { ok: false, lines: [`${names}の`, `${diff.length}つが同時に変わっている。`, "→ 差がどの条件によるのか", "　判断できない。"] };
  return {
    ok: false,
    lines: [
      `確かめたい${target.name}の条件は`,
      "AとBで同じで、",
      ...(names.length > 8 ? [`${names}が`, "変わっている。"] : [`${names}が変わっている。`]),
      `→ ${target.name}の影響は`,
      "　調べられない。",
    ],
  };
}

export default {
  mount(root, { preset } = {}) {
    const P = PRESET_STATE[preset] || DEFAULT;
    const st = {
      mode: preset === "totipotency-01-p" ? "compare" : "culture",
      plant: P.plant,
      part: P.part,
      day: 60,
      look: "mRNA",
      purpose: P.purpose,
      A: { ...P.A },
      B: { ...P.B },
    };
    if (preset === "totipotency-01") st.look = "DNA";
    const { ctx, W, H } = createCanvas(root, 720, 460, "植物の組織培養と、細胞ごとの遺伝子の発現");
    const ui = controls(root);
    const redraw = () => draw();

    select(ui, {
      label: "場面",
      options: [
        { value: "culture", label: "組織培養で再生させる" },
        { value: "compare", label: "根と葉の細胞を比べる" },
        { value: "plan", label: "対照実験を組み立てる" },
      ],
      value: st.mode,
      onChange: (v) => ((st.mode = v), show(), redraw()),
    });
    const cPlant = select(ui, {
      label: "植物",
      options: Object.entries(PLANTS).map(([value, label]) => ({ value, label })),
      value: st.plant,
      onChange: (v) => ((st.plant = v), redraw()),
    });
    const cPart = select(ui, {
      label: "切り取る部分",
      options: Object.entries(PART).map(([value, label]) => ({ value, label })),
      value: st.part,
      onChange: (v) => ((st.part = v), redraw()),
    });
    const cDay = slider(ui, {
      label: "培養した日数",
      min: 0,
      max: 60,
      value: st.day,
      format: (v) => `${v}日`,
      onInput: (v) => ((st.day = v), redraw()),
    });
    const cLook = select(ui, {
      label: "取り出して調べるもの",
      options: [
        { value: "DNA", label: "DNA" },
        { value: "mRNA", label: "mRNA" },
      ],
      value: st.look,
      onChange: (v) => ((st.look = v), redraw()),
    });
    const cPurpose = select(ui, {
      label: "確かめたいこと",
      options: [
        { value: "hormone", label: "再生に植物ホルモンが必要か" },
        { value: "light", label: "芽が緑になるには光が必要か" },
      ],
      value: st.purpose,
      onChange: (v) => ((st.purpose = v), redraw()),
    });
    const plateSel = [];
    for (const key of ["A", "B"]) {
      plateSel.push(
        select(ui, {
          label: `${key}の切片`,
          options: [
            { value: "root", label: "根" },
            { value: "leaf", label: "葉" },
          ],
          value: st[key].part,
          onChange: (v) => ((st[key].part = v), redraw()),
        }),
        select(ui, {
          label: `${key}の植物ホルモン`,
          options: [
            { value: "yes", label: "あり" },
            { value: "no", label: "なし" },
          ],
          value: st[key].hormone,
          onChange: (v) => ((st[key].hormone = v), redraw()),
        }),
        select(ui, {
          label: `${key}の光`,
          options: [
            { value: "light", label: "明所" },
            { value: "dark", label: "暗所" },
          ],
          value: st[key].light,
          onChange: (v) => ((st[key].light = v), redraw()),
        }),
      );
    }
    function show() {
      cPlant.parentNode.hidden = st.mode !== "culture";
      cPart.parentNode.hidden = st.mode !== "culture";
      cDay.input.parentNode.hidden = st.mode !== "culture";
      cLook.parentNode.hidden = st.mode !== "compare";
      cPurpose.parentNode.hidden = st.mode !== "plan";
      plateSel.forEach((s) => (s.parentNode.hidden = st.mode !== "plan"));
    }
    show();

    note(
      root,
      "遺伝子は説明のための代表例で、実際には数万個ある。<strong>体細胞はどれも受精卵と同じ遺伝情報（DNA）をもち</strong>、細胞ごとに発現する遺伝子（つくられる mRNA）がちがう（分化）。切片は植物ホルモンを含む培地で無菌的に培養すると、未分化な細胞のかたまり（カルス）になり、そこから芽や根が分化する。対照実験では、確かめたい条件<strong>だけ</strong>を変え、ほかの条件はそろえる。",
    );

    // ── 部品 ──
    const GREEN = COLORS.green;
    const PALE = "#e6e2b8";
    function leafShape(x, y, len, ang, color) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(ang);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(len * 0.5, -len * 0.32, len, 0);
      ctx.quadraticCurveTo(len * 0.5, len * 0.32, 0, 0);
      ctx.fill();
      ctx.restore();
    }
    // 小さな植物体（base：根元の位置、s：大きさ0〜1、green：緑か）
    function plantlet(x, y, s, green, rootDown = 1) {
      if (s <= 0) return;
      const col = green ? GREEN : PALE;
      ctx.strokeStyle = col;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y - 60 * s);
      ctx.stroke();
      leafShape(x, y - 30 * s, 34 * s, -0.5, col);
      leafShape(x, y - 42 * s, 34 * s, Math.PI + 0.5, col);
      leafShape(x, y - 60 * s, 26 * s, -Math.PI / 2 - 0.2, col);
      // 根
      ctx.strokeStyle = "#f4f1e6";
      ctx.lineWidth = 2;
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x + i * 10 * s, y + 18 * s * rootDown, x + i * 18 * s, y + 36 * s * rootDown);
        ctx.stroke();
      }
      ctx.strokeStyle = "#b9b39a";
      ctx.lineWidth = 1;
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x + i * 10 * s, y + 18 * s * rootDown, x + i * 18 * s, y + 36 * s * rootDown);
        ctx.stroke();
      }
    }
    function callus(x, y, r) {
      if (r <= 0) return;
      ctx.fillStyle = "#efe3a6";
      ctx.strokeStyle = "#c7b56a";
      ctx.lineWidth = 1.2;
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI - Math.PI;
        ctx.beginPath();
        ctx.arc(x + Math.cos(a) * r * 0.7, y + Math.sin(a) * r * 0.45, r * 0.45, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }
    function explant(x, y, part, fade = 0, brown = false) {
      const c = part === "root" ? (st.plant === "carrot" ? [230, 130, 40] : [225, 220, 200]) : [70, 150, 70];
      const b = brown ? [150, 110, 70] : c;
      const mix = (i) => Math.round(c[i] + (b[i] - c[i]) * fade);
      ctx.fillStyle = `rgb(${mix(0)},${mix(1)},${mix(2)})`;
      if (part === "root") {
        ctx.beginPath();
        ctx.ellipse(x, y - 6, 18, 8, 0, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillRect(x - 16, y - 10, 32, 10);
      }
    }
    function jar(x, y, w, h, dark = false) {
      ctx.fillStyle = dark ? "#3b3f47" : "#fbfcfd";
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = "#f3e7b8";
      ctx.fillRect(x + 2, y + h - 50, w - 4, 48);
      ctx.strokeStyle = COLORS.muted;
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y, w, h);
      ctx.fillStyle = COLORS.muted;
      ctx.fillRect(x - 4, y - 8, w + 8, 8);
      return y + h - 50; // 培地の表面
    }
    function geneBar(x, y, kind, box = 40) {
      const on = EXPR[kind];
      GENES.forEach((g, i) => {
        const bx = x + i * box;
        const e = on.includes(g.k);
        ctx.fillStyle = e ? GENE_COLOR[g.k] : "#eceeed";
        ctx.fillRect(bx, y, box - 2, 22);
        ctx.strokeStyle = e ? GENE_COLOR[g.k] : "#b9bfbc";
        ctx.lineWidth = 1;
        ctx.strokeRect(bx + 0.5, y + 0.5, box - 3, 21);
        text(ctx, g.short, bx + (box - 2) / 2, y + 16, { size: 12, align: "center", color: e ? "#fff" : COLORS.muted });
      });
    }
    function panel() {
      ctx.fillStyle = "#f3f7f5";
      ctx.fillRect(462, 0, W - 462, H);
      if (P.tag) text(ctx, P.tag, 474, 20, { size: 12, bold: true, color: COLORS.blue });
    }
    function lines(arr, x, y, step = 22, opt = {}) {
      arr.forEach((l, i) => {
        const o = typeof l === "string" ? { s: l } : l;
        text(ctx, o.s, x, y + i * step, { size: 13, ...opt, ...o.opt });
      });
    }

    // ── 場面1：組織培養 ──
    function drawCulture() {
      const day = st.day;
      const stage = stageOf(day);
      // もとの植物
      const px = 80,
        ground = 210;
      text(ctx, `もとの${PLANTS[st.plant]}`, px, 30, { size: 13, align: "center", bold: true });
      ctx.fillStyle = "#c9b08a";
      ctx.fillRect(10, ground, 140, 4);
      if (st.plant === "carrot") {
        ctx.fillStyle = "#e88a2e";
        ctx.beginPath();
        ctx.moveTo(px - 18, ground);
        ctx.lineTo(px + 18, ground);
        ctx.lineTo(px + 2, ground + 120);
        ctx.closePath();
        ctx.fill();
        for (let i = -2; i <= 2; i++) leafShape(px, ground, 70, -Math.PI / 2 + i * 0.28, GREEN);
      } else {
        ctx.strokeStyle = GREEN;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(px, ground);
        ctx.lineTo(px, ground - 140);
        ctx.stroke();
        for (let i = 0; i < 4; i++) {
          leafShape(px, ground - 30 - i * 30, 62 - i * 8, -0.35, GREEN);
          leafShape(px, ground - 30 - i * 30, 62 - i * 8, Math.PI + 0.35, GREEN);
        }
        ctx.strokeStyle = "#cdbf9e";
        ctx.lineWidth = 2;
        for (let i = -2; i <= 2; i++) {
          ctx.beginPath();
          ctx.moveTo(px, ground);
          ctx.quadraticCurveTo(px + i * 12, ground + 50, px + i * 22, ground + 100);
          ctx.stroke();
        }
      }
      // 切り取る場所
      const cut =
        st.part === "root"
          ? { x: px - 14, y: ground + 30, w: 30, h: 26 }
          : st.plant === "carrot"
            ? { x: px - 50, y: ground - 70, w: 30, h: 26 }
            : { x: px + 20, y: ground - 68, w: 30, h: 26 };
      ctx.setLineDash([4, 3]);
      ctx.strokeStyle = COLORS.red;
      ctx.lineWidth = 2;
      ctx.strokeRect(cut.x, cut.y, cut.w, cut.h);
      ctx.setLineDash([]);
      text(ctx, `${PART[st.part]}を切り取る`, px, ground + 150, { size: 13, align: "center", color: COLORS.red, bold: true });
      arrow(ctx, 160, 200, 205, 200, { color: COLORS.muted });

      // 培養びん
      const jx = 215,
        jy = 60,
        jw = 230,
        jh = 260;
      const surf = jar(jx, jy, jw, jh);
      text(ctx, "植物ホルモンを含む培地（無菌）", jx + jw / 2, jy + jh + 20, { size: 12, align: "center", color: COLORS.muted });
      const cx = jx + jw / 2;
      const cal = clamp((day - 5) / 20, 0, 1);
      const sprout = clamp((day - 25) / 20, 0, 1);
      const grow = clamp((day - 45) / 15, 0, 1);
      explant(cx, surf, st.part, cal);
      callus(cx, surf, 10 + 34 * cal * (1 - 0.2 * grow));
      if (sprout > 0) {
        plantlet(cx - 10, surf - 18 * cal, 0.35 + 0.35 * sprout + 0.9 * grow, true);
      }
      text(ctx, `${day}日目`, jx + 10, jy + 22, { size: 13, bold: true });
      const stageName = ["切片を置いた", "細胞が分裂してカルスができる", "カルスから芽と根が分化する", "根・茎・葉をもつ植物体が再生"][
        stage
      ];
      text(ctx, stageName, cx, jy + 44, { size: 13, align: "center", bold: true, color: COLORS.blue });

      // 段階の帯
      const names = ["切片", "カルス", "芽・根の分化", "植物体"];
      const xs = [30, 130, 230, 360];
      names.forEach((n, i) => {
        const on = i === stage;
        ctx.fillStyle = on ? COLORS.blue : "#e8ecea";
        roundRect(ctx, xs[i] - 4, 392, n.length * 13 + 16, 26, 6);
        ctx.fill();
        text(ctx, n, xs[i] + 4, 410, { size: 13, color: on ? "#fff" : COLORS.ink, bold: on });
        if (i < 3) arrow(ctx, xs[i] + n.length * 13 + 16, 405, xs[i + 1] - 8, 405, { color: COLORS.muted, width: 1.5, head: 6 });
      });
      text(ctx, "カルス：未分化な細胞のかたまり", 30, 440, { size: 12, color: COLORS.muted });

      // 右：遺伝情報
      panel();
      text(ctx, "細胞がもつ遺伝子", 474, 44, { size: 15, bold: true });
      const other = st.part === "root" ? "leaf" : "root";
      const rows = [[st.part, `もとの${PART[st.part]}の細胞（切片）`, 0]];
      rows.push(["callus", "カルスの細胞", 1]);
      rows.push([other, `再生した${PART[other]}の細胞`, 3]);
      rows.push([st.part, `再生した${PART[st.part]}の細胞`, 3]);
      rows.forEach(([kind, label, need], i) => {
        const y = 68 + i * 48;
        if (stage < need) {
          text(ctx, `${label}（まだない）`, 474, y, { size: 12, color: COLORS.muted });
          return;
        }
        text(ctx, label, 474, y, { size: 12, bold: true });
        geneBar(474, y + 6, kind);
      });
      ctx.fillStyle = COLORS.green;
      ctx.fillRect(474, 268, 14, 14);
      text(ctx, "色つき：発現している", 494, 280, { size: 12 });
      ctx.fillStyle = "#eceeed";
      ctx.fillRect(474, 290, 14, 14);
      ctx.strokeStyle = "#b9bfbc";
      ctx.strokeRect(474.5, 290.5, 13, 13);
      text(ctx, "灰色：もっているが発現していない", 494, 302, { size: 12 });
      lines(
        [
          { s: "どの細胞も6つの遺伝子を", opt: { bold: true } },
          { s: "すべてもっている（同じ遺伝情報）。", opt: { bold: true } },
          "体細胞分裂でできた細胞は、",
          "もとの細胞と同じDNAを受けつぐ。",
          { s: "→ ちがうのは発現する遺伝子だけ。", opt: { bold: true, color: COLORS.green } },
        ],
        474,
        334,
        22,
      );
    }

    // ── 場面2：根と葉の細胞の DNA・mRNA ──
    function cellDraw(x, y, w, h, kind, label) {
      ctx.fillStyle = "#fbfcf6";
      ctx.fillRect(x, y, w, h);
      // 細胞壁
      ctx.strokeStyle = BROWN;
      ctx.lineWidth = 5;
      ctx.strokeRect(x, y, w, h);
      // 液胞
      ctx.fillStyle = "rgba(120,170,220,0.25)";
      roundRect(ctx, x + 14, y + 14, w * 0.55, h - 28, 14);
      ctx.fill();
      // 核
      ctx.fillStyle = "rgba(123,75,179,0.8)";
      ctx.beginPath();
      ctx.arc(x + w - 30, y + 34, 13, 0, Math.PI * 2);
      ctx.fill();
      if (kind === "leaf") {
        ctx.fillStyle = GREEN;
        for (const [dx, dy] of [
          [0.2, 0.08],
          [0.75, 0.62],
          [0.85, 0.85],
          [0.62, 0.88],
          [0.08, 0.9],
          [0.72, 0.4],
        ]) {
          ctx.beginPath();
          ctx.ellipse(x + 10 + dx * (w - 20), y + 8 + dy * (h - 16), 9, 5, 0.4, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      text(ctx, label, x + w / 2, y - 10, { size: 13, align: "center", bold: true });
    }
    function drawCompare() {
      const cols = P.cols;
      // 細胞の絵（根と葉）
      cellDraw(40, 52, 150, 110, "root", "根の細胞");
      cellDraw(260, 52, 150, 110, "leaf", "葉の細胞");
      text(ctx, "細胞壁", 40, 184, { size: 12, color: BROWN });
      text(ctx, "液胞", 98, 184, { size: 12, color: COLORS.blue });
      text(ctx, "核", 148, 184, { size: 12, color: COLORS.purple });
      text(ctx, "葉緑体", 260, 184, { size: 12, color: GREEN });
      text(ctx, "葉緑体はほとんどない", 40, 202, { size: 12, color: COLORS.muted });
      text(ctx, "どちらも細胞壁・液胞がある", 260, 202, { size: 12, color: COLORS.muted });

      // 表
      const tx = 20,
        ty = 236,
        cx0 = 170,
        cw = 96;
      text(ctx, st.look === "DNA" ? "取り出したDNAにある遺伝子" : "取り出したmRNA（どの遺伝子のものか）", tx, ty - 6, {
        size: 13,
        bold: true,
      });
      cols.forEach(([, name], i) => text(ctx, name, cx0 + i * cw + cw / 2, ty + 16, { size: 12, align: "center", bold: true }));
      GENES.forEach((g, r) => {
        const y = ty + 26 + r * 26;
        if (r % 2 === 0) {
          ctx.fillStyle = "#f4f6f5";
          ctx.fillRect(tx, y, cx0 + cols.length * cw - tx, 26);
        }
        text(ctx, g.name, tx + 4, y + 18, { size: 12 });
        cols.forEach(([kind], i) => {
          const x = cx0 + i * cw + cw / 2;
          if (st.look === "DNA") {
            text(ctx, "● ある", x, y + 18, { size: 12, align: "center", color: COLORS.ink });
          } else {
            const on = EXPR[kind].includes(g.k);
            text(ctx, on ? "● 多い" : "－ ほとんどない", x, y + 18, {
              size: 12,
              align: "center",
              color: on ? GENE_COLOR[g.k] : COLORS.muted,
              bold: on,
            });
          }
        });
      });
      if (st.look === "DNA") {
        const y = ty + 26 + GENES.length * 26 + 20;
        text(ctx, "DNAの量（相対値）", tx + 4, y, { size: 12, bold: true });
        cols.forEach((_, i) => text(ctx, "2", cx0 + i * cw + cw / 2, y, { size: 13, align: "center", bold: true }));
      }

      panel();
      text(ctx, "根と葉の細胞を比べる", 474, 44, { size: 15, bold: true });
      const L =
        st.look === "DNA"
          ? [
              "取り出したDNAを比べると、",
              "どの細胞にも6つの遺伝子が",
              "すべてあり、DNAの量も同じ。",
              { s: "→ DNAを比べても、発現の", opt: { bold: true, color: COLORS.red } },
              { s: "　ちがいはわからない。", opt: { bold: true, color: COLORS.red } },
              "",
              "再生した植物体の細胞も、",
              "もとの細胞と同じ遺伝情報。",
            ]
          : [
              "取り出したmRNAを比べると、",
              "葉緑体のタンパク質のmRNAは",
              "葉に多く、根にはほとんどない。",
              "根毛のmRNAは根にだけある。",
              { s: "→ 細胞ごとに、一部の遺伝子", opt: { bold: true, color: COLORS.green } },
              { s: "　だけが発現している。", opt: { bold: true, color: COLORS.green } },
              "",
              "根に葉緑体がないのは、遺伝子が",
              "ないからではなく、発現して",
              "いないから。",
            ];
      lines(L, 474, 76, 24);
    }

    // ── 場面3：対照実験 ──
    function drawPlate(x, key, other) {
      const c = st[key];
      const o = st[other];
      const dark = c.light === "dark";
      const surf = jar(x, 70, 190, 170, dark);
      const res = outcome(c);
      const cx = x + 95;
      explant(cx, surf, c.part, res.regen ? 0.8 : 0.6, !res.regen);
      if (res.regen) {
        callus(cx, surf, 30);
        plantlet(cx - 8, surf - 18, 1, res.green);
      }
      text(ctx, key, x + 12, 96, { size: 18, bold: true, color: dark ? "#fff" : COLORS.ink });
      text(ctx, "60日後", x + 186, 96, { size: 12, align: "right", color: dark ? "#ddd" : COLORS.muted });
      const conds = [
        ["part", `切片：${PART[c.part]}`],
        ["hormone", `植物ホルモン：${c.hormone === "yes" ? "あり" : "なし"}`],
        ["light", `光：${c.light === "light" ? "明所" : "暗所"}`],
      ];
      conds.forEach(([k, s], i) => {
        const diff = c[k] !== o[k];
        text(ctx, s, x + 4, 270 + i * 22, { size: 13, bold: diff, color: diff ? COLORS.orange : COLORS.ink });
      });
      res.text.forEach((s, i) =>
        text(ctx, s, x + 4, 346 + i * 20, { size: 12, bold: true, color: res.regen ? (res.green ? GREEN : BROWN) : COLORS.red }),
      );
    }
    function drawPlan() {
      drawPlate(30, "A", "B");
      drawPlate(250, "B", "A");
      text(ctx, "オレンジ色：AとBでちがう条件", 30, 410, { size: 12, color: COLORS.orange, bold: true });
      text(ctx, "温度・培地の量・日数などは、AとBでそろえてある", 30, 432, { size: 12, color: COLORS.muted });

      panel();
      text(ctx, "対照実験を組み立てる", 474, 44, { size: 15, bold: true });
      const purposeText = st.purpose === "hormone" ? ["再生に植物ホルモンが", "必要か"] : ["芽が緑になるには", "光が必要か"];
      text(ctx, "確かめたいこと", 474, 74, { size: 12, color: COLORS.muted });
      lines(purposeText, 474, 94, 20, { bold: true });
      const diff = FACTORS.filter((f) => st.A[f.k] !== st.B[f.k]);
      text(ctx, "AとBでちがう条件", 474, 148, { size: 12, color: COLORS.muted });
      text(ctx, diff.length ? diff.map((f) => f.name).join("・") : "なし", 474, 168, { size: 13, bold: true, color: COLORS.orange });
      const j = judge(st.purpose, st.A, st.B);
      ctx.fillStyle = j.ok ? "rgba(46,139,87,0.1)" : "rgba(208,71,58,0.08)";
      roundRect(ctx, 470, 184, 240, 26 + j.lines.length * 21, 8);
      ctx.fill();
      text(ctx, j.ok ? "○ 対照実験になっている" : "× この比べ方では判断できない", 478, 204, {
        size: 13,
        bold: true,
        color: j.ok ? COLORS.green : COLORS.red,
      });
      lines(j.lines, 478, 226, 21);
      const y0 = 214 + j.lines.length * 21 + 26;
      if (!j.ok) {
        const t = st.purpose === "hormone" ? "植物ホルモン" : "光";
        lines(["直し方：同じ種類の切片を使い、", `${t}の条件だけを変える。`, "ほかの条件はそろえる。"], 474, y0, 21, {
          color: COLORS.blue,
        });
      } else {
        const rA = outcome(st.A),
          rB = outcome(st.B);
        const msg =
          st.purpose === "hormone"
            ? rA.regen !== rB.regen
              ? ["ホルモンなしでは再生しない", "→ 再生には植物ホルモンが必要。"]
              : ["結果に差がない。"]
            : rA.green !== rB.green
              ? ["暗所では芽が緑にならない", "→ 緑になるには光が必要。"]
              : ["結果に差がない。"];
        lines(msg, 474, y0, 21, { bold: true, color: COLORS.green });
      }
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      if (st.mode === "culture") drawCulture();
      else if (st.mode === "compare") drawCompare();
      else drawPlan();
    }
    const anim = loop(root, () => draw());
    return { destroy: () => anim.stop() };
  },
};
