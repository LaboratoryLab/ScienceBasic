// 内分泌系のしくみ：神経系との速さ・続く時間の比較、標的細胞と受容体、内分泌腺と外分泌腺、視床下部と脳下垂体
import { createCanvas, controls, select, button, note, loop, text, wrapLines, roundRect, arrow, clamp, COLORS } from "./lib.js";

// 時間軸は log10（秒）。-2（0.01秒）〜 4.4（約7時間）
const LMIN = -2,
  LMAX = 4.4;
const TICKS = [
  [-2, "0.01秒"],
  [-1, "0.1秒"],
  [0, "1秒"],
  [1, "10秒"],
  [Math.log10(60), "1分"],
  [Math.log10(600), "10分"],
  [Math.log10(3600), "1時間"],
  [Math.log10(18000), "5時間"],
];
const sig = (x) => 1 / (1 + Math.exp(-x));
// 効果の大きさ（最大1）。神経はすぐに現れてすぐ消える。ホルモンは現れるまでに時間がかかり、長く続く。
export const nerveEffect = (L) => sig((L + 1.6) * 8) * sig((-0.2 - L) * 6);
export const hormoneEffect = (L) => sig((L - 1.9) * 4) * sig((3.9 - L) * 4);

// 標的細胞：ホルモンと、その受容体をもつ細胞
const HORMONES_T = {
  vaso: { name: "バソプレシン", from: "脳下垂体後葉", target: 0, shape: "tri", color: COLORS.purple, effect: "水の再吸収が増える" },
  tsh: { name: "甲状腺刺激ホルモン", from: "脳下垂体前葉", target: 1, shape: "sq", color: COLORS.orange, effect: "チロキシンを分泌する" },
  glucagon: {
    name: "グルカゴン",
    from: "すい臓のランゲルハンス島A細胞",
    target: 2,
    shape: "circ",
    color: COLORS.green,
    effect: "グリコーゲンを分解する",
  },
};
const CELLS = [
  { name: "腎臓の集合管の細胞", rec: "tri" },
  { name: "甲状腺の細胞", rec: "sq" },
  { name: "肝臓の細胞", rec: "circ" },
];

// おもな内分泌腺とホルモン（からだの図の位置）
const GLANDS = {
  hypo: { name: "間脳の視床下部", x: 160, y: 92 },
  ant: { name: "脳下垂体前葉", x: 150, y: 112 },
  post: { name: "脳下垂体後葉", x: 172, y: 112 },
  thy: { name: "甲状腺", x: 153, y: 152 },
  para: { name: "副甲状腺", x: 168, y: 152 },
  adm: { name: "副腎髄質", x: 132, y: 288 },
  adc: { name: "副腎皮質", x: 132, y: 288 },
  pan: { name: "すい臓のランゲルハンス島", x: 182, y: 300 },
};
const HORMONES = [
  { name: "成長ホルモン", g: "ant", fn: "骨や筋肉などの成長を促す" },
  { name: "甲状腺刺激ホルモン", g: "ant", fn: "甲状腺からのチロキシンの分泌を促す" },
  { name: "副腎皮質刺激ホルモン", g: "ant", fn: "副腎皮質からの糖質コルチコイドの分泌を促す" },
  { name: "バソプレシン", g: "post", fn: "腎臓の集合管での水の再吸収を促す", note: "つくるのは視床下部の神経分泌細胞" },
  { name: "チロキシン", g: "thy", fn: "代謝（化学反応）を促す" },
  { name: "パラトルモン", g: "para", fn: "血液中のカルシウムイオン濃度を上げる" },
  { name: "アドレナリン", g: "adm", fn: "グリコーゲンの分解を促し、血糖濃度を上げる" },
  { name: "糖質コルチコイド", g: "adc", fn: "タンパク質からグルコースをつくり、血糖濃度を上げる" },
  { name: "鉱質コルチコイド", g: "adc", fn: "細尿管での Na⁺ の再吸収を促す" },
  { name: "インスリン", g: "pan", fn: "血糖濃度を下げる（B細胞から）" },
  { name: "グルカゴン", g: "pan", fn: "血糖濃度を上げる（A細胞から）" },
];

export const PRESETS = ["endocrine-01", "endocrine-01-p", "hibernation-01", "hibernation-01-p", "parabiosis-01", "parabiosis-01-p"];
const PRESET_INFO = {
  "endocrine-01": { view: "speed", title: "授業用の問題：神経系と内分泌系の比較" },
  "endocrine-01-p": { view: "glands", title: "問題演習：内分泌腺とホルモン" },
  "hibernation-01": { view: "target", title: "授業用の問題：ホルモンがはたらく細胞" },
  "hibernation-01-p": { view: "glands", hormone: 7, title: "問題演習：糖質コルチコイド" },
  "parabiosis-01": { view: "target", title: "授業用の問題：ホルモンがはたらく細胞" },
  "parabiosis-01-p": { view: "glands", hormone: 3, title: "問題演習：内分泌腺とホルモン" },
};

export default {
  mount(root, { preset } = {}) {
    const { ctx, W, H } = createCanvas(
      root,
      760,
      470,
      "ホルモンによる調節のしくみを、神経との比較・標的細胞・内分泌腺・脳下垂体の場面で示す図",
    );
    const info = PRESET_INFO[preset] || { view: "speed", title: "" };
    const st = {
      view: info.view,
      title: info.title,
      L: LMIN,
      playing: false,
      started: false,
      hormoneT: "vaso",
      hormone: info.hormone || 0,
    };
    const ui = controls(root);
    select(ui, {
      label: "見るもの",
      value: st.view,
      options: [
        { value: "speed", label: "神経とホルモンの速さ・続く時間" },
        { value: "target", label: "標的細胞と受容体" },
        { value: "glands", label: "内分泌腺とホルモン" },
        { value: "pituitary", label: "視床下部と脳下垂体" },
      ],
      onChange: (v) => {
        st.view = v;
        layout();
      },
    });
    const selT = select(ui, {
      label: "血液中のホルモン",
      value: st.hormoneT,
      options: Object.entries(HORMONES_T).map(([k, h]) => ({ value: k, label: h.name })),
      onChange: (v) => (st.hormoneT = v),
    });
    const selG = select(ui, {
      label: "ホルモン",
      value: String(st.hormone),
      options: HORMONES.map((h, i) => ({ value: String(i), label: h.name })),
      onChange: (v) => (st.hormone = Number(v)),
    });
    const ui2 = controls(root);
    const pb = button(
      ui2,
      "▶ スタート",
      () => {
        if (st.L >= LMAX) st.L = LMIN;
        st.playing = !st.playing;
        st.started = true;
        label();
      },
      false,
    );
    const rb = button(ui2, "はじめから", () => {
      st.L = LMIN;
      st.playing = false;
      st.started = false;
      label();
    });
    const label = () => {
      pb.textContent = !st.started ? "▶ スタート" : st.playing ? "⏸ 一時停止" : "▶ 再開";
      rb.hidden = !st.started;
    };
    label();
    function layout() {
      selT.parentNode.hidden = st.view !== "target";
      selG.parentNode.hidden = st.view !== "glands";
      ui2.hidden = st.view !== "speed";
    }
    layout();
    note(
      root,
      "<strong>神経系</strong>は神経を伝わる電気的な信号で特定の器官にすばやく伝えるが、効果は短い。<strong>内分泌系</strong>は内分泌腺から<strong>血液中</strong>に分泌されたホルモンが全身に運ばれ、<strong>受容体</strong>をもつ<strong>標的細胞</strong>だけにはたらく。効果が現れるまでに時間がかかるが、長く続く。内分泌腺には<strong>排出管がない</strong>（だ腺・汗腺などの外分泌腺は排出管から分泌物を出す）。間脳の<strong>視床下部</strong>は自律神経の中枢で、<strong>神経分泌細胞</strong>が脳下垂体前葉のホルモン分泌を調節し、後葉からはその神経分泌細胞がつくったバソプレシンが分泌される。速さの図の時間軸は目盛りが10倍ずつの目安。",
    );

    const anim = loop(
      root,
      (dt) => {
        if (st.playing && st.view === "speed") {
          st.L = Math.min(LMAX, st.L + dt * 0.8);
          if (st.L >= LMAX) {
            st.playing = false;
            label();
          }
        }
        draw();
      },
      { player: false },
    );

    function panel(x, y, w, h, fill = "#ffffff", stroke = COLORS.line) {
      roundRect(ctx, x, y, w, h, 10);
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    // ---------- 神経とホルモンの速さ ----------
    function drawSpeed() {
      const L = st.L;
      // 上：神経の経路
      const y1 = 70,
        y2 = 160;
      text(ctx, "神経系", 14, y1 + 5, { size: 13, bold: true, color: COLORS.blue });
      panel(70, y1 - 22, 90, 44);
      text(ctx, "中枢", 115, y1 + 5, { size: 12, align: "center" });
      ctx.strokeStyle = COLORS.blue;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(160, y1);
      ctx.lineTo(560, y1);
      ctx.stroke();
      text(ctx, "神経（電気的な信号が伝わる）", 360, y1 - 10, { size: 12, align: "center", color: COLORS.blue });
      // 信号は約0.01〜0.05秒で届く
      const pn = clamp((L - LMIN) / 1.2, 0, 1);
      if (L > LMIN && pn < 1) {
        ctx.fillStyle = COLORS.blue;
        ctx.beginPath();
        ctx.arc(160 + 400 * pn, y1, 7, 0, Math.PI * 2);
        ctx.fill();
      }
      const ne = nerveEffect(L);
      panel(560, y1 - 22, 180, 44, `rgba(47,111,179,${0.08 + 0.5 * ne})`, COLORS.blue);
      text(ctx, "特定の器官", 650, y1 + 5, { size: 12, align: "center", bold: ne > 0.3 });

      text(ctx, "内分泌系", 14, y2 + 5, { size: 13, bold: true, color: COLORS.orange });
      panel(70, y2 - 22, 90, 44);
      text(ctx, "内分泌腺", 115, y2 + 5, { size: 12, align: "center" });
      ctx.fillStyle = "rgba(208,71,58,0.15)";
      ctx.fillRect(160, y2 - 12, 400, 24);
      text(ctx, "血液で全身に運ばれる", 360, y2 - 18, { size: 12, align: "center", color: COLORS.red });
      // 血流で約1分かけて広がる。分泌は10分ほど続く
      const amount = sig((L - 0.6) * 4) * sig((3.4 - L) * 3);
      const spread = clamp((L - 0.3) / 1.6, 0, 1);
      for (let i = 0; i < 24; i++) {
        const f = (i + 0.5) / 24;
        if (f > spread || i / 24 > amount * 1.05) continue;
        ctx.fillStyle = COLORS.orange;
        ctx.beginPath();
        ctx.arc(166 + 388 * f, y2 + ((i * 7) % 3) * 6 - 6, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
      const he = hormoneEffect(L);
      panel(560, y2 - 22, 180, 44, `rgba(224,138,30,${0.08 + 0.5 * he})`, COLORS.orange);
      text(ctx, "標的器官", 650, y2 + 5, { size: 12, align: "center", bold: he > 0.3 });

      // 下：効果の大きさのグラフ
      const gx = 80,
        gy = 220,
        gw = 640,
        gh = 180;
      const px = (l) => gx + ((l - LMIN) / (LMAX - LMIN)) * gw;
      const py = (v) => gy + gh - v * gh * 0.9;
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(gx, gy);
      ctx.lineTo(gx, gy + gh);
      ctx.lineTo(gx + gw, gy + gh);
      ctx.stroke();
      for (const [l, s] of TICKS) {
        ctx.strokeStyle = COLORS.grid;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(px(l), gy);
        ctx.lineTo(px(l), gy + gh);
        ctx.stroke();
        text(ctx, s, px(l), gy + gh + 18, { size: 12, align: "center", color: COLORS.muted });
      }
      text(ctx, "刺激してからの時間（目盛りは10倍ずつ）", gx + gw / 2, gy + gh + 38, { size: 12, align: "center", color: COLORS.muted });
      text(ctx, "効果", gx - 10, gy + 24, { size: 12, align: "right", color: COLORS.muted });
      const curve = (f, color) => {
        ctx.strokeStyle = color;
        ctx.lineWidth = 3;
        ctx.beginPath();
        for (let l = LMIN; l <= L + 1e-9; l += 0.02) {
          const X = px(l),
            Y = py(f(l));
          l === LMIN ? ctx.moveTo(X, Y) : ctx.lineTo(X, Y);
        }
        ctx.stroke();
      };
      curve(nerveEffect, COLORS.blue);
      curve(hormoneEffect, COLORS.orange);
      if (L > LMIN) {
        ctx.strokeStyle = COLORS.muted;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(px(L), gy);
        ctx.lineTo(px(L), gy + gh);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      if (L > -0.6) text(ctx, "神経：すぐ現れ、すぐ消える", px(-1.9), gy - 6, { size: 12, color: COLORS.blue, bold: true });
      if (L > 3.2) text(ctx, "ホルモン：現れるのはおそいが、長く続く", px(1.6), gy - 6, { size: 12, color: COLORS.orange, bold: true });
    }

    // ---------- 標的細胞と受容体 ----------
    function recShape(shape, x, y, s, color, fill) {
      ctx.fillStyle = fill ? color : "#ffffff";
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      if (shape === "tri") {
        ctx.moveTo(x, y - s);
        ctx.lineTo(x + s, y + s);
        ctx.lineTo(x - s, y + s);
        ctx.closePath();
      } else if (shape === "sq") ctx.rect(x - s, y - s, 2 * s, 2 * s);
      else ctx.arc(x, y, s, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    function drawTarget() {
      const h = HORMONES_T[st.hormoneT];
      const shapeColor = { tri: COLORS.purple, sq: COLORS.orange, circ: COLORS.green };
      // 血管
      ctx.fillStyle = "rgba(208,71,58,0.12)";
      ctx.fillRect(30, 60, 700, 70);
      text(ctx, `血液（${h.name}が全身に運ばれる）`, 40, 52, { size: 13, bold: true, color: COLORS.red });
      text(ctx, `分泌：${h.from}`, 730, 52, { size: 12, align: "right", color: COLORS.muted });
      for (let i = 0; i < 22; i++) recShape(h.shape, 50 + i * 31, 80 + (i % 2) * 28, 6, h.color, true);
      // 3つの細胞
      CELLS.forEach((c, i) => {
        const cx = 140 + i * 240,
          cy = 280;
        const on = c.rec === h.shape;
        ctx.fillStyle = on ? "rgba(224,138,30,0.18)" : "#f4f6f5";
        ctx.strokeStyle = on ? COLORS.orange : COLORS.muted;
        ctx.lineWidth = on ? 3 : 1.5;
        ctx.beginPath();
        ctx.ellipse(cx, cy, 95, 70, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        text(ctx, c.name, cx, cy + 6, { size: 13, align: "center", bold: true });
        // 受容体（細胞の表面）
        recShape(c.rec, cx, cy - 78, 9, shapeColor[c.rec], false);
        text(ctx, "受容体", cx + 16, cy - 74, { size: 12, color: COLORS.muted });
        if (on) {
          recShape(h.shape, cx, cy - 106, 6, h.color, true);
          arrow(ctx, cx, cy - 140, cx, cy - 116, { color: h.color, width: 2 });
          text(ctx, "結合する", cx, cy + 30, { size: 12, align: "center", color: COLORS.orange, bold: true });
          text(ctx, h.effect, cx, cy + 50, { size: 12, align: "center", color: COLORS.orange });
        } else {
          text(ctx, "受容体の形が合わない", cx, cy + 30, { size: 12, align: "center", color: COLORS.muted });
          text(ctx, "→ 反応しない", cx, cy + 50, { size: 12, align: "center", color: COLORS.muted });
        }
      });
      text(ctx, "ホルモンは全身の細胞のそばに届くが、そのホルモンの受容体をもつ細胞（標的細胞）だけが反応する。", 380, 420, {
        size: 12,
        align: "center",
      });
      text(ctx, "形は受容体を区別するための目印", 380, 444, { size: 12, align: "center", color: COLORS.muted });
    }

    // ---------- 内分泌腺とホルモン ----------
    function body(ox) {
      ctx.strokeStyle = COLORS.muted;
      ctx.lineWidth = 2;
      ctx.fillStyle = "#faf6f0";
      ctx.beginPath();
      ctx.arc(ox + 160, 100, 46, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      roundRect(ctx, ox + 100, 160, 120, 270, 30);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#faf6f0";
      ctx.fillRect(ox + 145, 140, 30, 24);
      ctx.beginPath();
      ctx.moveTo(ox + 145, 140);
      ctx.lineTo(ox + 145, 164);
      ctx.moveTo(ox + 175, 140);
      ctx.lineTo(ox + 175, 164);
      ctx.stroke();
    }
    function drawGlands() {
      const hsel = HORMONES[st.hormone];
      body(0);
      const seen = new Set();
      for (const [k, g] of Object.entries(GLANDS)) {
        const on = hsel.g === k;
        const key = `${g.x},${g.y}`;
        ctx.fillStyle = on ? COLORS.orange : "rgba(93,107,99,0.35)";
        ctx.beginPath();
        ctx.arc(g.x, g.y, on ? 8 : 5, 0, Math.PI * 2);
        ctx.fill();
        if (on) {
          seen.add(key);
          const lx = 236;
          ctx.strokeStyle = COLORS.orange;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(g.x + 8, g.y);
          ctx.lineTo(lx - 4, g.y);
          ctx.stroke();
          text(ctx, g.name, lx, g.y + 5, { size: 12, bold: true, color: COLORS.orange });
        }
      }
      // 右：選んだホルモン
      panel(380, 40, 366, 120, "#ffffff", COLORS.orange);
      text(ctx, hsel.name, 396, 68, { size: 15, bold: true, color: COLORS.orange });
      text(ctx, `分泌する内分泌腺：${GLANDS[hsel.g].name}`, 396, 96, { size: 12 });
      const fnLines = wrapLines(ctx, `はたらき：${hsel.fn}`, 340, { size: 12 });
      fnLines.forEach((l, i) => text(ctx, l, 396, 120 + i * 17, { size: 12 }));
      if (hsel.note) text(ctx, hsel.note, 396, 144 + (fnLines.length - 1) * 17, { size: 12, color: COLORS.purple });
      // 内分泌腺と外分泌腺
      text(ctx, "内分泌腺と外分泌腺のちがい", 380, 192, { size: 13, bold: true });
      // 内分泌腺
      panel(380, 202, 176, 228);
      text(ctx, "内分泌腺", 468, 224, { size: 13, align: "center", bold: true, color: COLORS.orange });
      ctx.fillStyle = "rgba(224,138,30,0.25)";
      ctx.beginPath();
      ctx.arc(440, 300, 34, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(208,71,58,0.2)";
      ctx.fillRect(498, 240, 22, 140);
      text(ctx, "血管", 509, 396, { size: 12, align: "center", color: COLORS.red });
      for (let i = 0; i < 4; i++) {
        ctx.fillStyle = COLORS.orange;
        ctx.beginPath();
        ctx.arc(484 + (i % 2) * 22, 286 + i * 10, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
      arrow(ctx, 474, 300, 496, 300, { color: COLORS.orange, width: 2 });
      text(ctx, "排出管がない", 468, 418, { size: 12, align: "center", bold: true });
      // 外分泌腺
      panel(570, 202, 176, 228);
      text(ctx, "外分泌腺（だ腺・汗腺）", 658, 224, { size: 12, align: "center", bold: true, color: COLORS.blue });
      ctx.fillStyle = "rgba(47,111,179,0.2)";
      ctx.beginPath();
      ctx.arc(658, 340, 34, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = COLORS.blue;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(658, 306);
      ctx.lineTo(658, 250);
      ctx.stroke();
      ctx.fillStyle = COLORS.muted;
      ctx.fillRect(586, 244, 144, 6);
      text(ctx, "体の表面や消化管へ", 658, 394, { size: 12, align: "center", color: COLORS.blue });
      text(ctx, "排出管", 668, 296, { size: 12, color: COLORS.blue });
      text(ctx, "排出管から出す", 658, 418, { size: 12, align: "center", bold: true });
    }

    // ---------- 視床下部と脳下垂体 ----------
    function drawPituitary() {
      // 脳の断面のおおまかな形
      ctx.fillStyle = "#f4efe8";
      ctx.strokeStyle = COLORS.muted;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(250, 170, 210, 120, 0, Math.PI, 2 * Math.PI);
      ctx.lineTo(460, 230);
      ctx.lineTo(40, 230);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      text(ctx, "大脳", 250, 110, { size: 13, align: "center", color: COLORS.muted });
      // 間脳（視床下部）
      panel(180, 146, 150, 84, "rgba(123,75,179,0.12)", COLORS.purple);
      text(ctx, "間脳の視床下部", 255, 166, { size: 12, align: "center", bold: true, color: COLORS.purple });
      text(ctx, "自律神経の中枢", 255, 184, { size: 12, align: "center", color: COLORS.purple });
      // 脳幹（延髄）
      ctx.fillStyle = "#ece4d8";
      ctx.fillRect(350, 230, 46, 150);
      ctx.strokeRect(350, 230, 46, 150);
      text(ctx, "延髄", 406, 360, { size: 12, color: COLORS.muted });
      text(ctx, "（心臓の拍動・呼吸の中枢）", 406, 378, { size: 12, color: COLORS.muted });
      // 脳下垂体（視床下部の下にぶら下がる）
      ctx.strokeStyle = COLORS.muted;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(240, 230);
      ctx.lineTo(240, 280);
      ctx.moveTo(270, 230);
      ctx.lineTo(270, 280);
      ctx.stroke();
      ctx.fillStyle = "rgba(224,138,30,0.2)";
      ctx.beginPath();
      ctx.ellipse(210, 318, 46, 38, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "rgba(123,75,179,0.15)";
      ctx.beginPath();
      ctx.ellipse(296, 318, 40, 36, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      text(ctx, "前葉", 196, 312, { size: 13, align: "center", bold: true, color: COLORS.orange });
      text(ctx, "後葉", 300, 322, { size: 13, align: "center", bold: true, color: COLORS.purple });
      text(ctx, "脳下垂体", 250, 380, { size: 13, align: "center", bold: true });
      // 神経分泌細胞1：放出ホルモン → 血管 → 前葉
      ctx.strokeStyle = COLORS.purple;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(225, 210, 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(228, 216);
      ctx.lineTo(244, 258);
      ctx.stroke();
      ctx.strokeStyle = COLORS.red;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(250, 262);
      ctx.bezierCurveTo(240, 280, 222, 286, 214, 300);
      ctx.stroke();
      // 神経分泌細胞2：軸索が後葉まで伸びる
      ctx.strokeStyle = COLORS.purple;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(292, 210, 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(290, 216);
      ctx.lineTo(268, 250);
      ctx.lineTo(292, 312);
      ctx.stroke();
      // 説明（右側）
      const x = 470;
      panel(x, 40, 276, 140, "#ffffff", COLORS.orange);
      text(ctx, "前葉", x + 14, 64, { size: 13, bold: true, color: COLORS.orange });
      text(ctx, "視床下部の神経分泌細胞が、", x + 14, 88, { size: 12 });
      text(ctx, "放出ホルモンを血管へ出す", x + 14, 106, { size: 12 });
      text(ctx, "→ 前葉の細胞がホルモンを分泌", x + 14, 128, { size: 12, color: COLORS.orange });
      text(ctx, "甲状腺刺激ホルモン・成長ホルモン・", x + 14, 150, { size: 12, color: COLORS.muted });
      text(ctx, "副腎皮質刺激ホルモン など", x + 14, 168, { size: 12, color: COLORS.muted });
      panel(x, 196, 276, 118, "#ffffff", COLORS.purple);
      text(ctx, "後葉", x + 14, 220, { size: 13, bold: true, color: COLORS.purple });
      text(ctx, "視床下部の神経分泌細胞がつくった", x + 14, 244, { size: 12 });
      text(ctx, "バソプレシンが、軸索を通って後葉へ", x + 14, 262, { size: 12 });
      text(ctx, "→ 後葉から血液中に分泌される", x + 14, 284, { size: 12, color: COLORS.purple });
      text(ctx, "（後葉の細胞がつくるのではない）", x + 14, 302, { size: 12, color: COLORS.muted });
      text(ctx, "神経分泌細胞", 150, 178, { size: 12, color: COLORS.purple, align: "right" });
      ctx.strokeStyle = COLORS.purple;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(152, 174);
      ctx.lineTo(218, 208);
      ctx.stroke();
      text(ctx, "血管", 186, 274, { size: 12, color: COLORS.red, align: "right" });
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      if (st.view === "speed") drawSpeed();
      else if (st.view === "target") drawTarget();
      else if (st.view === "glands") drawGlands();
      else drawPituitary();
      if (st.title) text(ctx, st.title, 14, 20, { size: 13, bold: true, color: COLORS.purple });
    }

    return { destroy: () => anim.stop() };
  },
};
