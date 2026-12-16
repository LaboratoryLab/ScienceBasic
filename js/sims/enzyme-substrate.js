// 酵素と基質を見分ける：2つの液の片方を煮沸してから混ぜ、反応するかを比べる。
// 反応が止まったあとに足すと再開するほうが「なくなったもの」。基質特異性・最適pHも確かめる。
import { createCanvas, controls, select, button, note, loop, text, roundRect, rng, COLORS, FONT } from "./lib.js";

// 液の中身：S＝基質、E＝はたらく酵素、D＝煮沸して変性した酵素、O＝基質ではない物質（デンプンなど）
const CONFIGS = {
  "browning-01": {
    head: "授業用の条件：リンゴからつくった液 X・Y を混ぜ、30分後の色を見る",
    kind: "browning",
    liquids: {
      X: { label: "X", S: 1 },
      Xb: { label: "煮沸して冷ました X", S: 1 },
      Y: { label: "Y", E: 1 },
      Yb: { label: "煮沸して冷ました Y", D: 1 },
      water: { label: "水" },
      starch: { label: "デンプン溶液", O: 1 },
    },
    first: ["X", "Y"],
    addBtns: ["X", "Y"],
    enzymeName: "Y",
    subName: "X",
  },
  "browning-01-p": {
    head: "問題演習の条件：植物からつくった液 M・N を混ぜ、35℃で30分置いてヨウ素液を加える",
    kind: "iodine",
    liquids: {
      M: { label: "M", S: 1 },
      Mb: { label: "煮沸して冷ました M", S: 1 },
      N: { label: "N", E: 1 },
      Nb: { label: "煮沸して冷ました N", D: 1 },
      water: { label: "水" },
    },
    first: ["M", "N"],
    addBtns: ["M", "N"],
    enzymeName: "N",
    subName: "M",
  },
};
// 問題データの simPresets で選べる名前
export const PRESETS = Object.keys(CONFIGS);

const RATE = 0.22; // 1分あたり（相対値）
const phFactor = (pH) => Math.exp(-Math.pow((pH - 7) / 1.6, 2));

export function mix(cfg, a, b) {
  const L = cfg.liquids;
  const s = { S: 0, E: 0, D: 0, O: 0, P: 0 };
  for (const k of [a, b]) for (const q of ["S", "E", "D", "O"]) s[q] += L[k][q] || 0;
  return s;
}
// dt 分進める
export function react(s, pH, dt) {
  const v = RATE * s.E * phFactor(pH) * (s.S / (s.S + 0.15));
  const d = Math.min(s.S, v * dt);
  s.S -= d;
  s.P += d;
  return v;
}
export function resultWord(cfg, s) {
  if (cfg.kind === "browning") return s.P > 0.3 ? "茶色になった" : s.P > 0.05 ? "少し茶色になった" : "変化しなかった";
  return s.S > 0.15 ? "青紫色になった" : "青紫色にならなかった";
}

function wrap(ctx, str, x, y, maxW, lineH, o = {}) {
  ctx.font = `${o.bold ? "700 " : ""}${Math.max(o.size || 13, 12)}px ${FONT}`;
  const lines = [];
  let cur = "";
  for (const ch of str) {
    if (ctx.measureText(cur + ch).width > maxW && cur) {
      lines.push(cur);
      cur = ch;
    } else cur += ch;
  }
  lines.push(cur);
  lines.forEach((l, i) => text(ctx, l, x, y + i * lineH, o));
  return lines.length;
}

export default {
  mount(root, { preset } = {}) {
    const C = CONFIGS[preset] || CONFIGS["browning-01"];
    const { ctx, W, H } = createCanvas(root, 760, 470, "2つの液を混ぜたときの色の変化と、酵素と基質の分子のようす、実験の結果の表");
    const st = { a: C.first[0], b: C.first[1], pH: 7, t: 0, adds: [], log: [] };
    let s = mix(C, st.a, st.b);
    const ui = controls(root);
    const opts = Object.entries(C.liquids).map(([value, l]) => ({ value, label: l.label }));
    const reset = () => {
      s = mix(C, st.a, st.b);
      st.t = 0;
      st.adds = [];
    };
    select(ui, { label: "1つめの液", value: st.a, options: opts, onChange: (v) => ((st.a = v), reset()) });
    select(ui, { label: "2つめの液", value: st.b, options: opts, onChange: (v) => ((st.b = v), reset()) });
    select(ui, {
      label: "pH",
      value: "7",
      options: [
        { value: "2", label: "2（強い酸性）" },
        { value: "7", label: "7（中性）" },
        { value: "11", label: "11（強い塩基性）" },
      ],
      onChange: (v) => ((st.pH = Number(v)), reset()),
    });
    const ops = controls(root);
    button(ops, "はじめから", reset, false);
    for (const k of C.addBtns)
      button(ops, `止まったあとに ${C.liquids[k].label} を足す`, () => {
        const L = C.liquids[k];
        for (const q of ["S", "E", "D", "O"]) s[q] += L[q] || 0;
        st.adds.push([st.t, k]);
      });
    button(ops, "表を消す", () => (st.log = []));
    note(
      root,
      "<strong>酵素</strong>の本体はタンパク質なので、煮沸すると立体構造が変わり（<strong>変性</strong>）、はたらかなくなる（<strong>失活</strong>）。一方、<strong>基質</strong>は熱で変わらないことが多い。そこで、片方ずつ煮沸してから混ぜ、反応しなくなるほうを探すと、酵素を含む液がわかる。反応が止まったあとに何かを足して再開すれば、なくなっていたのはその液に含まれるもの（基質）である。酵素は反応の前後で変化せず、くり返しはたらく。また、酵素は形が合う決まった物質（基質）にだけはたらく（<strong>基質特異性</strong>）。図の分子の形や数はしくみを示すためのモデル。",
    );

    const R = rng(7);
    const spots = Array.from({ length: 60 }, () => ({ x: R(), y: R() }));
    const anim = loop(root, (dt) => {
      const sdt = dt * 3; // 1秒で3分
      if (sdt > 0 && st.t < 60) {
        react(s, st.pH, sdt);
        st.t += sdt;
        if (st.t >= 30 && !st.adds.length) record();
      }
      draw();
    });

    function record() {
      const row = [`${C.liquids[st.a].label} ＋ ${C.liquids[st.b].label}${st.pH !== 7 ? `（pH ${st.pH}）` : ""}`, resultWord(C, s)];
      if (st.log.some((r) => r[0] === row[0])) return;
      st.log.push(row);
      if (st.log.length > 7) st.log.shift();
    }

    function tubeColor() {
      if (C.kind === "browning") {
        const k = Math.min(1, s.P / 1);
        const c0 = [250, 244, 214],
          c1 = [150, 95, 45];
        return `rgb(${c0.map((v, i) => Math.round(v + (c1[i] - v) * k)).join(",")})`;
      }
      if (st.t < 30) return "rgb(244, 244, 236)";
      // ヨウ素液を加えたあと：デンプンが残っていれば青紫色
      const k = Math.min(1, s.S / 0.6);
      const c0 = [214, 170, 90],
        c1 = [70, 50, 140];
      return `rgb(${c0.map((v, i) => Math.round(v + (c1[i] - v) * k)).join(",")})`;
    }

    function drawTube() {
      const x = 50,
        y = 70,
        w = 70,
        h = 230;
      ctx.fillStyle = tubeColor();
      ctx.beginPath();
      ctx.moveTo(x + 2, y + 50);
      ctx.lineTo(x + 2, y + h - 35);
      ctx.arc(x + w / 2, y + h - 35, w / 2 - 2, Math.PI, 0, true);
      ctx.lineTo(x + w - 2, y + 50);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = COLORS.muted;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + h - 35);
      ctx.arc(x + w / 2, y + h - 35, w / 2, Math.PI, 0, true);
      ctx.lineTo(x + w, y);
      ctx.stroke();
      text(ctx, `${Math.min(30, Math.round(st.t))}分${st.t > 30.5 ? `（＋${Math.round(st.t - 30)}分）` : ""}`, x + w / 2, y - 10, {
        size: 13,
        align: "center",
        bold: true,
      });
      if (C.kind === "iodine")
        text(ctx, st.t >= 30 ? "ヨウ素液を加えた" : "30分後にヨウ素液", x + w / 2, y + h + 22, {
          size: 12,
          align: "center",
          color: COLORS.muted,
        });
      if (st.t >= 30) text(ctx, resultWord(C, s), x + w / 2, y + h + 42, { size: 13, align: "center", bold: true, color: COLORS.purple });
    }

    // 酵素（くぼみのある形）と基質（くぼみに合う形）
    function enzyme(x, y, active, holding) {
      ctx.fillStyle = active ? "#7fb3e0" : "#b9c3cc";
      ctx.beginPath();
      if (active) {
        ctx.moveTo(x - 16, y - 12);
        ctx.lineTo(x - 4, y - 12);
        ctx.lineTo(x, y - 4);
        ctx.lineTo(x + 4, y - 12);
        ctx.lineTo(x + 16, y - 12);
        ctx.lineTo(x + 16, y + 12);
        ctx.lineTo(x - 16, y + 12);
      } else {
        ctx.ellipse(x, y, 17, 12, 0.3, 0, Math.PI * 2);
      }
      ctx.closePath();
      ctx.fill();
      if (holding) sub(x, y - 16);
    }
    function sub(x, y) {
      ctx.fillStyle = "#e8a54a";
      ctx.beginPath();
      ctx.moveTo(x - 8, y - 6);
      ctx.lineTo(x + 8, y - 6);
      ctx.lineTo(x + 8, y + 1);
      ctx.lineTo(x + 4, y + 1);
      ctx.lineTo(x, y + 9);
      ctx.lineTo(x - 4, y + 1);
      ctx.lineTo(x - 8, y + 1);
      ctx.closePath();
      ctx.fill();
    }
    function other(x, y) {
      ctx.fillStyle = "#a99ad6";
      ctx.beginPath();
      ctx.arc(x - 6, y, 5, 0, Math.PI * 2);
      ctx.arc(x + 4, y, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    function product(x, y) {
      ctx.fillStyle = C.kind === "browning" ? "#8a5a2b" : "#e9c46a";
      ctx.beginPath();
      ctx.arc(x, y, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    function drawMolecules() {
      const bx = 170,
        by = 50,
        bw = 300,
        bh = 250;
      ctx.fillStyle = "#f6f8f7";
      roundRect(ctx, bx, by, bw, bh, 10);
      ctx.fill();
      text(ctx, "液の中の分子（拡大した図）", bx + 10, by + 20, { size: 12, bold: true, color: COLORS.muted });
      const v = RATE * s.E * phFactor(st.pH) * (s.S / (s.S + 0.15));
      const pos = (i) => [bx + 22 + spots[i].x * (bw - 44), by + 44 + spots[i].y * (bh - 64)];
      let i = 0;
      const nE = Math.round(s.E * 4),
        nD = Math.round(s.D * 4);
      for (let k = 0; k < nE; k++) {
        const [x, y] = pos(i++);
        enzyme(x, y, phFactor(st.pH) > 0.2, v > 0.01 && k < Math.ceil(nE / 2));
      }
      for (let k = 0; k < nD; k++) enzyme(...pos(i++), false, false);
      const nS = Math.round(s.S * 12);
      for (let k = 0; k < nS; k++) sub(...pos(i++));
      for (let k = 0; k < Math.round(s.O * 10); k++) other(...pos(i++));
      for (let k = 0; k < Math.min(30, Math.round(s.P * 12)); k++) product(...pos(i++ % 60 || 1));
      // 凡例
      const ly = by + bh + 22;
      enzyme(bx + 16, ly, true, false);
      text(ctx, "酵素", bx + 38, ly + 5, { size: 12 });
      enzyme(bx + 92, ly, false, false);
      text(ctx, "変性した酵素", bx + 114, ly + 5, { size: 12 });
      sub(bx + 210, ly);
      text(ctx, "基質", bx + 222, ly + 5, { size: 12 });
      if (C.liquids.starch) {
        other(bx + 268, ly);
        text(ctx, "デンプン", bx + 280, ly + 5, { size: 12 });
      }
      product(bx + 16, ly + 22);
      text(ctx, C.kind === "browning" ? "反応でできた茶色の物質" : "デンプンが分解されてできた糖", bx + 26, ly + 27, { size: 12 });
    }

    function explain() {
      const L = C.liquids;
      const names = [st.a, st.b];
      const lines = [];
      if (st.t < 30) return ["「▶ スタート」で混ぜて30分置く"];
      const reacted = C.kind === "browning" ? s.P > 0.3 : s.S <= 0.15 && s.P > 0.3;
      const boiled = names.find((k) => k.endsWith("b"));
      if (st.pH !== 7 && s.E > 0) lines.push(`pH ${st.pH} では酵素の立体構造が変わってはたらけない（最適pHは中性付近）。`);
      else if (boiled && L[boiled].D)
        lines.push(
          `煮沸した ${L[boiled.slice(0, -1)].label} では反応しない → ${L[boiled.slice(0, -1)].label} に熱で失活するもの（酵素）がある。`,
        );
      else if (boiled && L[boiled].S && reacted)
        lines.push(
          `煮沸した ${L[boiled.slice(0, -1)].label} でも反応する → ${L[boiled.slice(0, -1)].label} の成分は熱で変わらない（基質）。`,
        );
      else if (s.O > 0 && s.S === 0 && s.P === 0) lines.push("デンプンは、この酵素の形に合わないので反応しない（基質特異性）。");
      else if (C.kind === "iodine" && names.includes("water")) {
        const other = names.find((k) => k !== "water");
        lines.push(
          L[other].S
            ? `${L[other].label} だけで青紫色 → ${L[other].label} にデンプン（基質）がある。`
            : `${L[other].label} だけでは青紫色にならない → ${L[other].label} にデンプンはない。`,
        );
      } else if (!s.E && !s.S && !s.P) lines.push("酵素も基質も入っていない。");
      else if (!s.E) lines.push("酵素がないので反応しない。");
      else if (!s.S && !s.P) lines.push("基質がないので反応しない。");
      else lines.push("酵素と基質がそろったので反応した。");
      if (st.adds.length) {
        const last = st.adds[st.adds.length - 1][1];
        const restart = s.S > 0.05 && s.E > 0;
        lines.push(
          L[last].S
            ? `${L[last].label}（基質）を足すと${restart || s.P > 0 ? "再び反応した" : "反応しない"} → 止まった原因は基質がなくなったこと。`
            : `${L[last].label}（酵素）を足しても、基質が残っていなければ反応しない。酵素は反応の前後で変化しない。`,
        );
      } else if (reacted && s.S < 0.05 && st.t >= 30)
        lines.push("基質が使い尽くされて反応が止まった。上のボタンで液を足して、再開するかを確かめよう。");
      return lines;
    }

    function drawLog() {
      const x0 = 490,
        y0 = 50;
      text(ctx, "実験の結果", x0, y0 + 14, { size: 13, bold: true });
      ctx.fillStyle = "#eef4f1";
      ctx.fillRect(x0, y0 + 22, 260, 20);
      text(ctx, "混ぜたもの", x0 + 4, y0 + 37, { size: 12, bold: true });
      text(ctx, C.kind === "browning" ? "30分後の色" : "ヨウ素液の色", x0 + 160, y0 + 37, { size: 12, bold: true });
      st.log.forEach(([a, r], i) => {
        const y = y0 + 62 + i * 34;
        wrap(ctx, a, x0 + 4, y, 150, 15, { size: 12 });
        wrap(ctx, r, x0 + 160, y, 100, 15, { size: 12, bold: true, color: COLORS.purple });
      });
      if (!st.log.length) text(ctx, "30分たつと記録される", x0 + 4, y0 + 62, { size: 12, color: COLORS.muted });
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      text(ctx, C.head, 14, 22, { size: 13, bold: true, color: preset in CONFIGS ? COLORS.purple : COLORS.muted });
      drawTube();
      drawMolecules();
      drawLog();
      let y = 372;
      for (const l of explain()) y += wrap(ctx, l, 14, y, 730, 20, { size: 13, bold: true, color: COLORS.green }) * 20 + 4;
      text(ctx, `わかったこと：酵素を含むのは煮沸すると反応しなくなる液、基質を含むのは煮沸しても反応する液`, 14, 456, {
        size: 12,
        color: COLORS.muted,
      });
    }
    return { destroy: () => anim.stop() };
  },
};
