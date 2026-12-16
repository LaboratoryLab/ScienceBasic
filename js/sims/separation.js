// 混合物の分離操作：ろ過・蒸留・分留・昇華・抽出（分液漏斗）・ペーパークロマトグラフィー
// それぞれ「どんな性質の差を使うか」と、器具の正しい扱いを図で確かめる。
import { createCanvas, controls, select, slider, button, note, loop, text, arrow, roundRect, rng, COLORS } from "./lib.js";

export const SCENES = {
  filter: { label: "ろ過", diff: "粒子の大きさ（溶けるか溶けないか）" },
  distill: { label: "蒸留", diff: "沸点の差" },
  fraction: { label: "分留（液体空気）", diff: "沸点の差（複数の液体）" },
  sublime: { label: "昇華法", diff: "昇華しやすさ" },
  extract: { label: "抽出（分液漏斗）", diff: "溶媒への溶けやすさの差" },
  chrom: { label: "ペーパークロマトグラフィー", diff: "ろ紙への吸着のされやすさの差" },
};

// ろ過する液
const FILTER_ITEMS = {
  crystal: {
    label: "KNO₃ の結晶を含む液（再結晶のあと）",
    solid: "KNO₃ の結晶",
    ions: ["K⁺", "NO₃⁻", "Na⁺", "Cl⁻"],
    solidColor: "#ffffff",
  },
  mud: { label: "泥水", solid: "泥", ions: [], solidColor: "#8a6a45" },
  sea: { label: "海水", solid: "", ions: ["Na⁺", "Cl⁻", "Mg²⁺"], solidColor: "" },
};

// クロマトグラフィーの色素（R_f 値）
const DYES = [
  { name: "青", color: "#2f6fb3" },
  { name: "赤", color: "#d0473a" },
  { name: "黄", color: "#d6a21a" },
];

const EXTRACT_STEPS = [
  "① ヨウ素水（褐色）とヘキサン（無色）を分液漏斗に入れる",
  "② 栓と活栓を押さえて振り混ぜる。ときどき活栓を開いて気体を逃がす",
  "③ 静置すると2層に分かれる。ヨウ素はヘキサンの層に移る",
  "④ 上の栓を外し、下の層（水）を活栓から流し出す",
  "⑤ 上の層（ヘキサン）は、上の口から別の容器に注ぎ出す",
];

const PRESET_DATA = {
  "separation-01": { scene: "distill", liquid: "filtrate", tag: "授業用の問題 問4：ろ液から水を取り出す（蒸留）" },
  "separation-01-p": { scene: "filter", item: "crystal", tag: "問題演習 問2・問4：結晶とろ液をろ過で分ける" },
  "separation-02": {
    scene: "sublime",
    marks: { sublime: "(a)", extract: "(b)", chrom: "(c)" },
    rf: [0.25, 0.6, 0.85],
    d: 8,
    dye: 0,
    tag: "授業用の問題：(a) 昇華法 (b) 抽出 (c) クロマトグラフィー（溶媒 8.0 cm）",
  },
  "separation-02-p": {
    scene: "distill",
    liquid: "sea",
    item: "mud",
    marks: { distill: "(a)", fraction: "(b)", filter: "(c)", extract: "問2", chrom: "問3" },
    rf: [0.4, 0.7, 0.9],
    d: 6,
    dye: 1,
    tag: "問題演習：(a) 蒸留 (b) 分留 (c) ろ過、分液漏斗、クロマトグラフィー（溶媒 6.0 cm）",
  },
};
export const PRESETS = Object.keys(PRESET_DATA);

export default {
  mount(root, { preset } = {}) {
    const pd = PRESET_DATA[preset] || {};
    const { ctx, W, H } = createCanvas(root, 760, 470, "混合物の分離操作の器具と、分かれるようす");
    const st = {
      scene: pd.scene || "filter",
      item: pd.item || "crystal",
      liquid: pd.liquid || "sea",
      water: "bottom",
      T: -200,
      heat: false,
      step: 0,
      d: pd.d ?? 8,
      rf: pd.rf || [0.25, 0.6, 0.85],
      dye: pd.dye ?? 0,
    };
    const marks = pd.marks || {};
    const ui = controls(root);
    select(ui, {
      label: "操作",
      value: st.scene,
      options: Object.entries(SCENES).map(([value, s]) => ({ value, label: `${marks[value] ? marks[value] + " " : ""}${s.label}` })),
      onChange: (v) => ((st.scene = v), refresh()),
    });
    // 場面ごとの操作部品
    const parts = {};
    const box = (k) => ((parts[k] = controls(root)), parts[k]);
    select(box("filter"), {
      label: "ろ過するもの",
      value: st.item,
      options: Object.entries(FILTER_ITEMS).map(([value, o]) => ({ value, label: o.label })),
      onChange: (v) => (st.item = v),
    });
    const bd = box("distill");
    select(bd, {
      label: "フラスコの液",
      value: st.liquid,
      options: [
        { value: "sea", label: "海水" },
        { value: "filtrate", label: "再結晶のろ液（KNO₃・NaCl の水溶液）" },
      ],
      onChange: (v) => (st.liquid = v),
    });
    select(bd, {
      label: "冷却水の入れ方",
      value: st.water,
      options: [
        { value: "bottom", label: "下の口から入れて上の口から出す" },
        { value: "top", label: "上の口から入れて下の口から出す" },
      ],
      onChange: (v) => (st.water = v),
    });
    slider(box("fraction"), {
      label: "液体空気の温度",
      min: -200,
      max: -175,
      step: 1,
      value: st.T,
      format: (v) => `${v} ℃`,
      onInput: (v) => (st.T = v),
    });
    const hb = button(box("sublime"), "加熱する", () => {
      st.heat = !st.heat;
      hb.textContent = st.heat ? "加熱する前にもどす" : "加熱する";
    });
    const be = box("extract");
    const back = button(be, "← 前へ", () => ((st.step = Math.max(0, st.step - 1)), draw()));
    const fwd = button(be, "次へ →", () => ((st.step = Math.min(EXTRACT_STEPS.length - 1, st.step + 1)), draw()), false);
    const bc = box("chrom");
    slider(bc, {
      label: "溶媒の移動距離",
      min: 0,
      max: 10,
      step: 0.1,
      value: st.d,
      format: (v) => `${v.toFixed(1)} cm`,
      onInput: (v) => (st.d = v),
    });
    select(bc, {
      label: "注目する色素",
      value: String(st.dye),
      options: DYES.map((d, i) => ({ value: String(i), label: `${d.name}（Rf ＝ ${st.rf[i].toFixed(2)}）` })),
      onChange: (v) => (st.dye = Number(v)),
    });
    function refresh() {
      for (const [k, el] of Object.entries(parts)) el.style.display = k === st.scene ? "" : "none";
    }
    refresh();
    note(
      root,
      "混合物の分離は「どんな性質の差を使うか」で方法を選ぶ。<strong>ろ過</strong>：溶けていない固体と液体を分ける（溶けている物質はろ紙を通りぬける）。<strong>蒸留</strong>：沸点の差で液体を取り出す。<strong>分留</strong>：沸点の差で複数の液体を分ける（液体空気・原油）。<strong>昇華法</strong>：昇華しやすい物質（ヨウ素・ナフタレン）を取り出す。<strong>抽出</strong>：溶媒への溶けやすさの差で別の溶媒に移す。<strong>クロマトグラフィー</strong>：ろ紙への吸着のされやすさの差で分ける。R<sub>f</sub> 値 ＝ 色素の移動距離 ÷ 溶媒の移動距離。器具の図は模式図。",
    );
    const anim = loop(root, () => draw());

    // 引き出し線つきの説明
    function callout(n, s, x, y, tx, ty, color = COLORS.ink) {
      ctx.strokeStyle = COLORS.muted;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(tx - 4, ty - 4);
      ctx.stroke();
      ctx.fillStyle = COLORS.orange;
      ctx.beginPath();
      ctx.arc(x, y, 3, 0, Math.PI * 2);
      ctx.fill();
      text(ctx, `${n} ${s}`, tx, ty, { size: 13, color, bold: true });
    }

    function drawFilter() {
      const it = FILTER_ITEMS[st.item];
      // スタンドとろうと
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(250, 112);
      ctx.lineTo(390, 112);
      ctx.moveTo(250, 112);
      ctx.lineTo(320, 222);
      ctx.lineTo(390, 112);
      ctx.moveTo(316, 222);
      ctx.lineTo(316, 312);
      ctx.moveTo(324, 222);
      ctx.lineTo(324, 304);
      ctx.lineTo(316, 312);
      ctx.stroke();
      // ろ紙（ぬらして密着）と中の液（ろ紙の縁より下）
      ctx.fillStyle = "#f4f1e8";
      ctx.beginPath();
      ctx.moveTo(258, 118);
      ctx.lineTo(382, 118);
      ctx.lineTo(320, 214);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = st.item === "mud" ? "rgba(150,115,70,0.55)" : "rgba(120,180,220,0.5)";
      ctx.beginPath();
      ctx.moveTo(277, 148);
      ctx.lineTo(363, 148);
      ctx.lineTo(320, 214);
      ctx.closePath();
      ctx.fill();
      // ろ紙の上に残る固体
      if (it.solid) {
        ctx.fillStyle = it.solidColor;
        ctx.strokeStyle = COLORS.muted;
        for (let i = 0; i < 12; i++) {
          const x = 304 + ((i * 11) % 32),
            y = 196 + ((i * 7) % 14) - (i % 4) * 3;
          ctx.beginPath();
          ctx.arc(x, y, 3.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      }
      // ガラス棒と注ぐ液
      ctx.strokeStyle = "#8aa0a8";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(196, 50);
      ctx.lineTo(290, 150);
      ctx.stroke();
      ctx.strokeStyle = "rgba(80,150,210,0.8)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(206, 56);
      ctx.lineTo(288, 146);
      ctx.stroke();
      text(ctx, "ガラス棒", 150, 46, { size: 12, color: COLORS.muted });
      // 受けるビーカー（内壁に漏斗の先をつける）
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(318, 290);
      ctx.lineTo(318, 420);
      ctx.lineTo(450, 420);
      ctx.lineTo(450, 290);
      ctx.stroke();
      ctx.fillStyle = st.item === "mud" ? "rgba(140,190,225,0.35)" : "rgba(120,180,220,0.5)";
      ctx.fillRect(319, 370, 130, 49);
      // しずく
      ctx.fillStyle = "rgba(80,150,210,0.8)";
      ctx.beginPath();
      ctx.arc(318, 330, 3, 0, Math.PI * 2);
      ctx.arc(318, 352, 3, 0, Math.PI * 2);
      ctx.fill();
      text(ctx, "ろ液", 400, 400, { size: 13, bold: true, align: "center" });
      callout("①", "ろ紙は水でぬらして漏斗に密着させる", 262, 122, 40, 250);
      callout("②", "液はガラス棒を伝わらせ、ろ紙の重なった部分に少しずつ注ぐ", 270, 128, 40, 86);
      callout("③", "液の高さは、ろ紙の縁をこえないようにする", 360, 150, 400, 150);
      callout("④", "漏斗の先のとがったほうを、ビーカーの内壁につける", 318, 312, 40, 452);
      // 拡大図：ろ紙のすき間
      const bx = 490,
        by = 196;
      ctx.strokeStyle = COLORS.line;
      ctx.lineWidth = 1;
      roundRect(ctx, bx, by, 250, 190, 10);
      ctx.stroke();
      text(ctx, "ろ紙のすき間（拡大）", bx + 10, by + 20, { size: 13, bold: true });
      ctx.fillStyle = "#e5dcc6";
      for (let i = 0; i < 6; i++) ctx.fillRect(bx + 14 + i * 40, by + 100, 26, 14);
      if (it.solid) {
        ctx.fillStyle = it.solidColor;
        ctx.strokeStyle = COLORS.muted;
        for (let i = 0; i < 5; i++) {
          ctx.beginPath();
          ctx.arc(bx + 40 + i * 42, by + 78, 13, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        text(ctx, `${it.solid}：大きくて通れない`, bx + 10, by + 50, { size: 12, color: COLORS.red, bold: true });
      }
      it.ions.forEach((s, i) => {
        const x = bx + 34 + i * 54,
          y = by + 140 + (i % 2) * 18;
        ctx.fillStyle = "#5b8fc9";
        roundRect(ctx, x - 18, y - 9, 36, 18, 9);
        ctx.fill();
        text(ctx, s, x, y + 4, { size: 12, color: "#fff", bold: true, align: "center" });
      });
      if (it.ions.length) text(ctx, "溶けているイオン：通りぬける", bx + 10, by + 182, { size: 12, color: COLORS.blue, bold: true });
      const res =
        st.item === "sea"
          ? "海水に溶けている塩類はろ紙を通りぬける\n→ 純粋な水は得られない（蒸留を使う）"
          : st.item === "mud"
            ? "水に溶けない泥はろ紙の上に残り、\nろ液は透明な水になる"
            : "KNO₃ の結晶はろ紙の上に残り、\n溶けている KNO₃・NaCl はろ液に出る";
      res.split("\n").forEach((r, i) => text(ctx, r, 490, 414 + i * 20, { size: 13, color: COLORS.ink, bold: true }));
    }

    function drawDistill() {
      const ok = st.water === "bottom";
      // 加熱器
      ctx.fillStyle = "#c9d6cf";
      ctx.fillRect(100, 392, 100, 16);
      text(ctx, "加熱", 150, 428, { size: 12, align: "center", color: COLORS.muted });
      // 枝付きフラスコ
      ctx.fillStyle = st.liquid === "sea" ? "rgba(110,170,215,0.55)" : "rgba(150,190,215,0.55)";
      ctx.beginPath();
      ctx.arc(150, 330, 56, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(150, 330, 56, -0.42 * Math.PI, 1.42 * Math.PI);
      ctx.moveTo(136, 277);
      ctx.lineTo(136, 170);
      ctx.moveTo(164, 277);
      ctx.lineTo(164, 214);
      ctx.lineTo(250, 246);
      ctx.moveTo(164, 200);
      ctx.lineTo(164, 170);
      ctx.moveTo(164, 200);
      ctx.lineTo(250, 232);
      ctx.stroke();
      // 沸騰石
      ctx.fillStyle = "#777";
      for (const [x, y] of [
        [138, 372],
        [152, 376],
        [164, 371],
      ]) {
        ctx.beginPath();
        ctx.arc(x, y, 3, 0, Math.PI * 2);
        ctx.fill();
      }
      // 温度計（球部は枝の付け根）
      ctx.fillStyle = "#555";
      ctx.fillRect(130, 160, 40, 10);
      ctx.strokeStyle = COLORS.red;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(150, 120);
      ctx.lineTo(150, 202);
      ctx.stroke();
      ctx.fillStyle = COLORS.red;
      ctx.beginPath();
      ctx.arc(150, 206, 5, 0, Math.PI * 2);
      ctx.fill();
      // リービッヒ冷却器（250,232〜520,330 の斜めの管）
      const x1 = 250,
        y1 = 239,
        x2 = 520,
        y2 = 330;
      const ang = Math.atan2(y2 - y1, x2 - x1),
        len = Math.hypot(x2 - x1, y2 - y1);
      ctx.save();
      ctx.translate(x1, y1);
      ctx.rotate(ang);
      // 外とう管と冷却水（上から入れると満ちない）
      ctx.fillStyle = "rgba(120,190,235,0.6)";
      if (ok) ctx.fillRect(30, -18, len - 60, 36);
      else ctx.fillRect(30, 4, len - 60, 14);
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 2;
      ctx.strokeRect(30, -18, len - 60, 36);
      ctx.beginPath();
      ctx.moveTo(0, -6);
      ctx.lineTo(len + 20, -6);
      ctx.moveTo(0, 6);
      ctx.lineTo(len + 20, 6);
      // 冷却水の口：上の口（上流の上側）と下の口（下流の下側）
      ctx.moveTo(50, -18);
      ctx.lineTo(50, -36);
      ctx.moveTo(len - 50, 18);
      ctx.lineTo(len - 50, 36);
      ctx.stroke();
      ctx.restore();
      const up = { x: x1 + Math.cos(ang) * 50 + Math.sin(ang) * 36, y: y1 + Math.sin(ang) * 50 - Math.cos(ang) * 36 };
      const low = { x: x1 + Math.cos(ang) * (len - 50) - Math.sin(ang) * 36, y: y1 + Math.sin(ang) * (len - 50) + Math.cos(ang) * 36 };
      const [inP, outP] = ok ? [low, up] : [up, low];
      arrow(ctx, inP.x + (ok ? 0 : 0), inP.y + (ok ? 30 : -30), inP.x, inP.y, { color: COLORS.blue });
      arrow(ctx, outP.x, outP.y, outP.x, outP.y + (ok ? -30 : 30), { color: COLORS.blue });
      text(ctx, "冷却水 入", inP.x + 8, inP.y + (ok ? 30 : -22), { size: 12, color: COLORS.blue, bold: true });
      text(ctx, "出", outP.x + 8, outP.y + (ok ? -20 : 30), { size: 12, color: COLORS.blue, bold: true });
      // 受け器（密閉しない）
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(536, 332);
      ctx.lineTo(584, 382);
      ctx.moveTo(544, 326);
      ctx.lineTo(592, 376);
      ctx.moveTo(586, 360);
      ctx.lineTo(586, 372);
      ctx.lineTo(546, 430);
      ctx.lineTo(626, 430);
      ctx.lineTo(598, 372);
      ctx.lineTo(598, 360);
      ctx.stroke();
      ctx.fillStyle = "rgba(160,205,235,0.6)";
      ctx.beginPath();
      ctx.moveTo(556, 416);
      ctx.lineTo(616, 416);
      ctx.lineTo(626, 430);
      ctx.lineTo(546, 430);
      ctx.closePath();
      ctx.fill();
      text(ctx, "純粋な水", 586, 450, { size: 12, align: "center", bold: true, color: COLORS.blue });
      text(ctx, st.liquid === "sea" ? "海水（塩類は残る）" : "ろ液（KNO₃・NaCl は残る）", 150, 454, {
        size: 12,
        align: "center",
        color: COLORS.muted,
      });
      callout("①", "温度計の球部は枝の付け根の高さ（出ていく蒸気の温度をはかる）", 156, 206, 200, 76);
      callout("②", "沸騰石を入れる（突沸を防ぐ）", 166, 371, 230, 410);
      callout("③", "液の量はフラスコの半分以下", 98, 330, 14, 250);
      callout(
        "④",
        ok ? "冷却水は下の口から入れて上の口から出す" : "上の口から入れると、冷却器の中が水で満たされない（誤り）",
        low.x - 20,
        low.y - 10,
        330,
        104,
        ok ? COLORS.ink : COLORS.red,
      );
      callout("⑤", "受け器はゴム栓で密閉しない", 596, 366, 560, 300);
      text(ctx, "水（沸点 100℃）だけが蒸気になり、冷やされて液体にもどる", 330, 138, { size: 13, bold: true, color: COLORS.blue });
    }

    function drawFraction() {
      const T = st.T;
      const n2 = T < -196,
        o2 = T < -183;
      // 温度の目盛り
      const ty = (t) => 400 - ((t + 200) / 25) * 300;
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(110, ty(-200));
      ctx.lineTo(110, ty(-175));
      ctx.stroke();
      for (let t = -200; t <= -175; t += 5) text(ctx, `${t}℃`, 100, ty(t) + 4, { size: 12, align: "right", color: COLORS.muted });
      for (const [t, s, c] of [
        [-196, "N₂ の沸点 −196℃", COLORS.blue],
        [-183, "O₂ の沸点 −183℃", COLORS.red],
      ]) {
        ctx.strokeStyle = c;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.moveTo(110, ty(t));
        ctx.lineTo(260, ty(t));
        ctx.stroke();
        ctx.setLineDash([]);
        text(ctx, s, 120, ty(t) - 6, { size: 12, color: c, bold: true });
      }
      ctx.fillStyle = COLORS.orange;
      ctx.beginPath();
      ctx.moveTo(106, ty(T));
      ctx.lineTo(94, ty(T) - 7);
      ctx.lineTo(94, ty(T) + 7);
      ctx.fill();
      // 容器と液体
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 2;
      ctx.strokeRect(330, 160, 160, 240);
      const parts = [
        [n2, 0.78, "N₂", COLORS.blue],
        [o2, 0.22, "O₂", COLORS.red],
      ].filter((p) => p[0]);
      let y = 398;
      for (const [, f, s, c] of parts) {
        const h = f * 200;
        ctx.fillStyle = c;
        ctx.globalAlpha = 0.35;
        ctx.fillRect(332, y - h, 156, h);
        ctx.globalAlpha = 1;
        text(ctx, `液体の ${s}`, 410, y - h / 2 + 4, { size: 13, align: "center", bold: true });
        y -= h;
      }
      text(ctx, "液体空気（おもに N₂ と O₂）", 410, 150, { size: 13, align: "center", bold: true });
      // 出てくる気体
      const out = !n2 && o2 ? "N₂" : !o2 ? "O₂（N₂ はすでに出ていった）" : "まだ沸騰しない";
      text(ctx, `いま出てくる気体：${out}`, 510, 220, {
        size: 15,
        bold: true,
        color: !n2 && o2 ? COLORS.blue : !o2 ? COLORS.red : COLORS.muted,
      });
      text(ctx, "温度を少しずつ上げると、沸点の", 510, 260, { size: 13 });
      text(ctx, "低いものから順に気体になって", 510, 282, { size: 13 });
      text(ctx, "出ていく（分留）。", 510, 304, { size: 13 });
      text(ctx, "原油からガソリン・灯油・軽油を", 510, 338, { size: 13, color: COLORS.muted });
      text(ctx, "分けるのも分留。", 510, 360, { size: 13, color: COLORS.muted });
    }

    function drawSublime() {
      const h = st.heat;
      // 加熱器
      ctx.fillStyle = h ? "#f0b48a" : "#c9d6cf";
      ctx.fillRect(220, 400, 200, 14);
      text(ctx, h ? "加熱している" : "加熱していない", 320, 436, { size: 12, align: "center", color: COLORS.muted });
      // ビーカー
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(240, 220);
      ctx.lineTo(240, 398);
      ctx.lineTo(400, 398);
      ctx.lineTo(400, 220);
      ctx.stroke();
      // 砂とヨウ素
      const R = rng(7);
      for (let i = 0; i < 90; i++) {
        const x = 248 + R() * 144,
          y = 368 + R() * 24;
        const iod = i % 3 === 0;
        if (iod && h) continue;
        ctx.fillStyle = iod ? "#3d2a52" : "#d8c49a";
        ctx.fillRect(x, y, iod ? 6 : 4, iod ? 4 : 4);
      }
      // 冷水を入れた丸底フラスコ
      ctx.fillStyle = COLORS.water;
      ctx.beginPath();
      ctx.arc(320, 180, 60, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = COLORS.ink;
      ctx.beginPath();
      ctx.arc(320, 180, 60, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeRect(306, 80, 28, 44);
      text(ctx, "冷水", 320, 184, { size: 13, align: "center", bold: true, color: COLORS.blue });
      if (h) {
        ctx.fillStyle = "rgba(140,70,170,0.25)";
        ctx.fillRect(242, 250, 156, 120);
        for (let i = 0; i < 14; i++) {
          ctx.fillStyle = "#3d2a52";
          ctx.fillRect(282 + ((i * 23) % 76), 236 + ((i * 7) % 6), 6, 4);
        }
        text(ctx, "紫色の気体", 410, 310, { size: 13, color: COLORS.purple, bold: true });
        text(ctx, "← 冷やされて固体のヨウ素が付く", 390, 240, { size: 13, color: COLORS.purple, bold: true });
      }
      text(ctx, "ヨウ素（黒紫色）＋ 砂", 410, 384, { size: 13 });
      text(
        ctx,
        h ? "ヨウ素は固体から直接気体になり（昇華）、冷たい面で固体にもどる。砂は残る。" : "ヨウ素は昇華しやすい。加熱するとどうなるか。",
        14,
        68,
        {
          size: 14,
          bold: true,
          color: h ? COLORS.green : COLORS.ink,
        },
      );
    }

    function drawExtract() {
      const s = st.step;
      back.disabled = s === 0;
      fwd.disabled = s === EXTRACT_STEPS.length - 1;
      text(ctx, `${EXTRACT_STEPS[s]}（${s + 1}/${EXTRACT_STEPS.length}）`, 14, 68, { size: 14, bold: true, color: COLORS.ink });
      const cx = 260;
      // 分液漏斗の形
      const shape = () => {
        ctx.beginPath();
        ctx.moveTo(cx - 14, 96);
        ctx.lineTo(cx - 14, 120);
        ctx.quadraticCurveTo(cx - 90, 200, cx - 18, 300);
        ctx.lineTo(cx + 18, 300);
        ctx.quadraticCurveTo(cx + 90, 200, cx + 14, 120);
        ctx.lineTo(cx + 14, 96);
      };
      ctx.save();
      shape();
      ctx.clip();
      const top = 160,
        mid = 240,
        bot = 300;
      const drained = s >= 4;
      if (s === 0) {
        ctx.fillStyle = "rgba(255,255,255,1)";
        ctx.fillRect(cx - 90, top, 180, mid - top);
        ctx.fillStyle = "rgba(190,130,60,0.6)";
        ctx.fillRect(cx - 90, mid, 180, bot - mid);
      } else if (s === 1) {
        for (let i = 0; i < 80; i++) {
          ctx.fillStyle = i % 2 ? "rgba(150,80,170,0.45)" : "rgba(200,170,110,0.45)";
          ctx.beginPath();
          ctx.arc(cx - 60 + ((i * 29) % 120), top + ((i * 17) % (bot - top)), 7, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        if (s < 5) {
          ctx.fillStyle = "rgba(150,80,170,0.6)";
          ctx.fillRect(cx - 90, drained ? top + 60 : top, 180, mid - top);
        }
        if (!drained) {
          ctx.fillStyle = "rgba(230,215,180,0.6)";
          ctx.fillRect(cx - 90, mid, 180, bot - mid);
        }
      }
      ctx.restore();
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 2;
      shape();
      ctx.stroke();
      // 足と活栓
      ctx.beginPath();
      ctx.moveTo(cx - 4, 300);
      ctx.lineTo(cx - 4, 380);
      ctx.moveTo(cx + 4, 300);
      ctx.lineTo(cx + 4, 380);
      ctx.stroke();
      ctx.fillStyle = s >= 3 ? COLORS.green : "#555";
      ctx.fillRect(cx - 16, 318, 32, 8);
      text(ctx, s >= 3 && s < 4 ? "活栓を開く" : "活栓", cx + 22, 326, { size: 12, color: COLORS.muted });
      // 栓
      if (s < 3) {
        ctx.fillStyle = "#555";
        ctx.fillRect(cx - 12, 84, 24, 14);
        text(ctx, "栓", cx + 20, 96, { size: 12, color: COLORS.muted });
      } else text(ctx, "栓を外す", cx - 20, 96, { size: 12, align: "right", color: COLORS.red, bold: true });
      // 層の説明
      if (s >= 2 && s < 5) {
        if (!drained)
          text(ctx, "上の層：ヘキサン（密度が小さい）＋ ヨウ素 → 赤紫色", cx + 70, 200, { size: 13, bold: true, color: COLORS.purple });

        if (!drained) text(ctx, "下の層：水（ヨウ素が移ってうすい色に）", cx + 70, 276, { size: 13, bold: true, color: COLORS.muted });
      }
      if (s === 0) {
        text(ctx, "ヘキサン（無色、水より密度が小さい）", cx + 70, 200, { size: 13 });
        text(ctx, "ヨウ素水（褐色）", cx + 70, 276, { size: 13 });
      }
      if (s === 1) {
        text(ctx, "振り混ぜるとヘキサンの蒸気で中の圧力が上がる", cx + 70, 200, { size: 13 });
        text(ctx, "→ 足を上に向けて活栓を開き、気体を逃がす", cx + 70, 224, { size: 13, color: COLORS.red, bold: true });
      }
      // 下の容器
      ctx.strokeStyle = COLORS.ink;
      ctx.strokeRect(cx - 40, 396, 80, 50);
      if (s >= 3) {
        ctx.fillStyle = "rgba(230,215,180,0.6)";
        ctx.fillRect(cx - 39, s >= 4 ? 414 : 434, 78, s >= 4 ? 31 : 11);
        text(ctx, "下の層（水）", cx + 50, 430, { size: 12 });
      }
      if (s === 3) text(ctx, "栓を外さないと中が減圧になり、液が出にくい", cx + 70, 360, { size: 13, color: COLORS.red, bold: true });
      if (s === 4) {
        text(ctx, "上の層を活栓から出すと、足に残った", cx + 180, 120, { size: 13, color: COLORS.red, bold: true });
        text(ctx, "下の層の液が混じってしまう", cx + 180, 144, { size: 13, color: COLORS.red, bold: true });
        text(ctx, "→ 上の層は上の口から注ぎ出す", cx + 180, 168, { size: 13, color: COLORS.red, bold: true });
        arrow(ctx, cx + 10, 90, cx + 120, 300, { color: COLORS.purple });
        ctx.strokeStyle = COLORS.ink;
        ctx.strokeRect(cx + 100, 310, 80, 50);
        ctx.fillStyle = "rgba(150,80,170,0.6)";
        ctx.fillRect(cx + 101, 330, 78, 29);
        text(ctx, "ヘキサン層（ヨウ素）", cx + 190, 345, { size: 12, color: COLORS.purple });
      }
    }

    function drawChrom() {
      const d = st.d,
        S = 30; // 1 cm ＝ 30 px
      const ox = 260,
        oy = 390;
      // 容器と溶媒
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 2;
      ctx.strokeRect(180, 60, 240, 370);
      ctx.fillStyle = "rgba(150,200,230,0.5)";
      ctx.fillRect(182, 404, 236, 25);
      // ろ紙
      ctx.fillStyle = "#faf8f2";
      ctx.fillRect(ox - 40, 70, 80, 350);
      ctx.strokeStyle = COLORS.line;
      ctx.lineWidth = 1;
      ctx.strokeRect(ox - 40, 70, 80, 350);
      // 溶媒のしみた部分と前線
      ctx.fillStyle = "rgba(150,200,230,0.3)";
      ctx.fillRect(ox - 40, oy - d * S, 80, 420 - (oy - d * S));
      ctx.strokeStyle = COLORS.blue;
      ctx.setLineDash([5, 3]);
      ctx.beginPath();
      ctx.moveTo(ox - 52, oy - d * S);
      ctx.lineTo(ox + 52, oy - d * S);
      ctx.stroke();
      ctx.setLineDash([]);
      text(ctx, "溶媒の前線", ox + 56, oy - d * S + 4, { size: 12, color: COLORS.blue, bold: true });
      // 原点
      ctx.strokeStyle = COLORS.muted;
      ctx.beginPath();
      ctx.moveTo(ox - 40, oy);
      ctx.lineTo(ox + 40, oy);
      ctx.stroke();
      text(ctx, "原点（鉛筆の線）", ox + 56, oy + 4, { size: 12, color: COLORS.muted });
      // 目盛り
      ctx.strokeStyle = COLORS.ink;
      ctx.beginPath();
      ctx.moveTo(206, oy);
      ctx.lineTo(206, oy - 10 * S);
      ctx.stroke();
      for (let c = 0; c <= 10; c++) {
        ctx.beginPath();
        ctx.moveTo(200, oy - c * S);
        ctx.lineTo(212, oy - c * S);
        ctx.stroke();
        if (c % 2 === 0) text(ctx, `${c}`, 196, oy - c * S + 4, { size: 12, align: "right", color: COLORS.muted });
      }
      text(ctx, "cm", 172, oy - 10 * S - 12, { size: 12, color: COLORS.muted });
      // 色素
      DYES.forEach((dye, i) => {
        const y = oy - st.rf[i] * d * S;
        ctx.fillStyle = dye.color;
        ctx.globalAlpha = d < 0.2 ? 0.5 : 0.85;
        ctx.beginPath();
        ctx.ellipse(ox, y, 12, 7, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
        if (i === st.dye && d > 0) {
          ctx.strokeStyle = COLORS.ink;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.ellipse(ox, y, 16, 10, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
      });
      // 計算
      const x0 = 450;
      const rf = st.rf[st.dye],
        a = rf * d;
      text(ctx, `注目する色素：${DYES[st.dye].name}`, x0, 120, { size: 14, bold: true, color: DYES[st.dye].color });
      text(ctx, `溶媒の移動距離：${d.toFixed(1)} cm`, x0, 156, { size: 13 });
      text(ctx, `色素の移動距離：${a.toFixed(1)} cm`, x0, 180, { size: 13 });
      text(ctx, "Rf ＝ 色素の移動距離 ÷ 溶媒の移動距離", x0, 216, { size: 13, bold: true });
      text(ctx, d > 0 ? `　　＝ ${a.toFixed(1)} ÷ ${d.toFixed(1)} ＝ ${rf.toFixed(2)}` : "　　（溶媒が上がると決まる）", x0, 240, {
        size: 13,
        bold: true,
      });
      text(ctx, "色素の移動距離 ＝ Rf × 溶媒の移動距離", x0, 276, { size: 13, color: COLORS.muted });
      text(ctx, d > 0 ? `　　＝ ${rf.toFixed(2)} × ${d.toFixed(1)} ＝ ${a.toFixed(1)} cm` : "", x0, 300, { size: 13, color: COLORS.muted });
      text(ctx, "ろ紙に吸着されにくい色素ほど", x0, 340, { size: 13 });
      text(ctx, "遠くまで動き、Rf 値が大きい。", x0, 362, { size: 13 });
      text(ctx, "水性ペンのインク（黒）が色素に分かれる", 450, 90, { size: 13, color: COLORS.muted });
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      const sc = SCENES[st.scene];
      if (pd.tag) text(ctx, pd.tag, 14, 18, { size: 13, bold: true, color: COLORS.purple });
      text(ctx, `${marks[st.scene] ? marks[st.scene] + " " : ""}${sc.label}：${sc.diff}を利用`, 14, pd.tag ? 42 : 20, {
        size: 14,
        bold: true,
        color: COLORS.green,
      });
      if (st.scene === "filter") drawFilter();
      else if (st.scene === "distill") drawDistill();
      else if (st.scene === "fraction") drawFraction();
      else if (st.scene === "sublime") drawSublime();
      else if (st.scene === "extract") drawExtract();
      else drawChrom();
    }
    return { destroy: () => anim.stop() };
  },
};
