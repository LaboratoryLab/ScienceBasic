// 生態系のバランスとキーストーン種
// 岩礁：ヒトデを取り除き続ける区画（除去区）と何もしない区画（対照区）を並べて比べる。
// 海藻の林：ラッコ → ウニ → 海藻 → 海藻を住みかにする魚（間接効果）。
import { createCanvas, controls, select, slider, button, note, loop, text, axes, plotLine, rng, clamp, COLORS } from "./lib.js";

// 折れ線の値を読む（pts は [x, y] の昇順）
export function interp(pts, x) {
  if (x <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) {
    if (x <= pts[i][0]) {
      const [x0, y0] = pts[i - 1];
      const [x1, y1] = pts[i];
      return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
    }
  }
  return pts[pts.length - 1][1];
}

// ---------- 岩礁の実験データ ----------
// cover：イガイが岩を覆う割合（％）、species：見られる種の数。table：問題の表の値（○で示す）。
export const SHORE = {
  "keystone-01": {
    label: "授業用の問題",
    years: 10,
    grazer: "カサガイ類",
    sessile: ["フジツボ類", "カメノテ", "紅藻類"],
    control: {
      cover: [
        [0, 12],
        [1, 14],
        [2, 11],
        [3, 13],
        [4, 15],
        [5, 12],
        [6, 10],
        [7, 13],
        [8, 14],
        [9, 12],
        [10, 13],
      ],
      species: [
        [0, 15],
        [10, 15],
      ],
    },
    removal: {
      cover: [
        [0, 12],
        [1, 30],
        [2, 50],
        [3, 68],
        [4, 81],
        [5, 90],
        [7, 93],
        [10, 95],
      ],
      species: [
        [0, 15],
        [1, 14],
        [2, 12],
        [3, 10],
        [4, 8],
        [5, 6],
        [7, 5],
        [10, 5],
      ],
    },
    // 表：対照区は 10〜15％、除去区は 5年後に約90％
    band: [10, 15],
    table: { removalCover: [[5, 90]] },
    speciesNote: "種の数は表に数値がないので例",
  },
  "keystone-01-p": {
    label: "問題演習",
    years: 6,
    grazer: "ヒザラガイ類",
    sessile: ["フジツボ類", "カメノテ", "紅藻類"],
    control: {
      cover: [
        [0, 15],
        [1, 13],
        [2, 16],
        [3, 14],
        [4, 12],
        [5, 15],
        [6, 14],
      ],
      species: [
        [0, 15],
        [2, 15],
        [4, 14],
        [6, 15],
      ],
    },
    removal: {
      cover: [
        [0, 15],
        [2, 45],
        [4, 75],
        [6, 90],
      ],
      species: [
        [0, 15],
        [2, 12],
        [4, 8],
        [6, 5],
      ],
    },
    band: null,
    table: {
      removalCover: [
        [0, 15],
        [2, 45],
        [4, 75],
        [6, 90],
      ],
      control: [
        [0, 15],
        [2, 15],
        [4, 14],
        [6, 15],
      ],
      removal: [
        [0, 15],
        [2, 12],
        [4, 8],
        [6, 5],
      ],
    },
    speciesNote: "対照区のイガイの割合は表にないので例",
  },
};

// ---------- 海藻の林：ラッコ・ウニ・海藻 ----------
export const KELP_YEARS = 20;
export const KELP_EVENT = 5;
export const KELP_PLANS = {
  lose: { label: "ラッコが急に減る（5年目）" },
  back: { label: "いなかったラッコが戻る（5年目）" },
};
export function otterAt(plan, t) {
  return plan === "lose" ? t < KELP_EVENT : t >= KELP_EVENT;
}
export function simulateKelp(plan, dt = 0.05) {
  // ラッコがいるときの落ち着いた状態から始めるか、いないときの状態から始める
  let K = plan === "lose" ? 0.85 : 0.03,
    U = plan === "lose" ? 0.1 : 0.97;
  const out = [];
  for (let t = 0; t <= KELP_YEARS + 1e-9; t += dt) {
    const O = otterAt(plan, t) ? 1 : 0;
    const dK = 0.8 * K * (1 - K) - 0.9 * U * K + 0.01 * (1 - K);
    const dU = U * (0.6 * (1 - U) - 0.55 * O) + 0.002;
    out.push({ t, K, U, O, fish: 3 + 12 * K });
    K = clamp(K + dK * dt, 0, 1);
    U = clamp(U + dU * dt, 0, 1);
  }
  return out;
}

export const PRESETS = Object.keys(SHORE);

// 岩のマス目：イガイは集まって広がるので、左下から順に覆うように並べる
const GW = 15;
const GH = 11;
const CS = 14;
function makeRock(seed) {
  const R = rng(seed);
  const cells = [];
  for (let i = 0; i < GW * GH; i++) {
    const x = i % GW;
    const y = Math.floor(i / GW);
    const d = Math.hypot(x / GW, (GH - 1 - y) / GH);
    cells.push({ i, score: 0.55 * d + 0.45 * R(), kind: R(), grazer: R() });
  }
  const order = cells.slice().sort((a, b) => a.score - b.score);
  order.forEach((c, k) => (c.rank = k / cells.length));
  return cells;
}

const KIND_COLORS = { mussel: "#3b3f63", フジツボ類: "#d8cfb8", カメノテ: "#9b7a52", 紅藻類: "#c0566b", grazer: "#6b5a2e" };

export default {
  mount(root, { preset } = {}) {
    const { ctx, W, H } = createCanvas(root, 760, 440, "対照区と除去区の岩の様子と、イガイの割合・種の数のグラフ");
    const ui = controls(root);
    const first = SHORE[preset] ? preset : null;
    const st = { place: "shore", data: first || "keystone-01-p", plan: "lose", t: 0 };
    const yearsOf = () => (st.place === "shore" ? SHORE[st.data].years : KELP_YEARS);
    const kelp = { lose: simulateKelp("lose"), back: simulateKelp("back") };

    select(ui, {
      label: "場所",
      value: st.place,
      options: [
        { value: "shore", label: "岩礁（ヒトデの除去実験）" },
        { value: "kelp", label: "海藻の林（ラッコ）" },
      ],
      onChange: (v) => {
        st.place = v;
        reset();
        show();
      },
    });
    const shoreBox = document.createElement("span");
    ui.appendChild(shoreBox);
    select(shoreBox, {
      label: "データ",
      value: st.data,
      options: Object.entries(SHORE).map(([value, s]) => ({ value, label: `${s.label}の表（${s.years}年間）` })),
      onChange: (v) => {
        st.data = v;
        reset();
      },
    });
    const kelpBox = document.createElement("span");
    ui.appendChild(kelpBox);
    select(kelpBox, {
      label: "できごと",
      value: st.plan,
      options: Object.entries(KELP_PLANS).map(([value, p]) => ({ value, label: p.label })),
      onChange: (v) => {
        st.plan = v;
        reset();
      },
    });
    const year = slider(ui, {
      label: "調査開始からの年数",
      min: 0,
      max: 20,
      step: 1,
      value: 0,
      format: (v) => `${v} 年`,
      onInput: (v) => (st.t = v),
    });
    button(ui, "はじめから", () => reset(), false);
    function reset() {
      st.t = 0;
      year.input.max = yearsOf();
      year.value = 0;
    }
    function show() {
      shoreBox.hidden = st.place !== "shore";
      kelpBox.hidden = st.place !== "kelp";
    }
    reset();
    show();
    note(
      root,
      "岩礁では、固着する生物が<strong>岩の場所</strong>を奪い合う。イガイはこの競争に強く、ヒトデがいないと岩を独占して、フジツボ類や紅藻類が付く場所がなくなり、藻類を食べるカサガイ類・ヒザラガイ類も暮らせなくなる。ヒトデはイガイを食べて場所を空け、多くの種が共存できるようにしている。このように、食物網の上位にいて生態系のバランスを保つのに大きな役割を果たす種を<strong>キーストーン種</strong>という。ヒトデが直接食べない生物にまで影響が及ぶことを<strong>間接効果</strong>という。<strong>対照区</strong>を同時に調べると、変化が天候などではなくヒトデの除去によることがわかる。海藻の林では、ラッコがウニを食べることで海藻が保たれる。○は問題の表の値、線と図はそれに合わせたモデル。",
    );

    const anim = loop(root, (dt) => {
      const end = yearsOf();
      if (st.t < end) {
        st.t = Math.min(end, st.t + dt * (st.place === "shore" ? 1 : 2.5));
        if (Math.floor(st.t) !== year.value) year.value = Math.floor(st.t);
      }
      draw();
    });

    const rocks = [makeRock(7), makeRock(19)];
    const tagText = () => {
      if (!first || st.place !== "shore" || st.data !== first) return "";
      return first.endsWith("-p") ? "問題演習の条件（○は表の値）" : "授業用の問題の条件（○は表の値）";
    };

    function star(x, y, r = 13) {
      ctx.fillStyle = COLORS.orange;
      ctx.beginPath();
      for (let k = 0; k < 10; k++) {
        const rr = k % 2 ? r * 0.4 : r;
        const a = (Math.PI * k) / 5 - Math.PI / 2;
        ctx.lineTo(x + rr * Math.cos(a), y + rr * Math.sin(a));
      }
      ctx.closePath();
      ctx.fill();
    }

    function ring(x, y, col) {
      ctx.fillStyle = "#fff";
      ctx.strokeStyle = col;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    function cursor(b, px) {
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(px, b.y);
      ctx.lineTo(px, b.y + b.h);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // 1つの区画の岩を描く
    function plot(ox, oy, cells, cover, withStar, d, removal) {
      ctx.fillStyle = "#8d8a86";
      ctx.fillRect(ox - 3, oy - 3, GW * CS + 6, GH * CS + 6);
      const c = cover / 100;
      // 除去区ではイガイが増えるにつれ、ほかの固着生物が付く場所がなくなる（紅藻類→フジツボ類の順）
      const gone = removal ? { 紅藻類: c > 0.6, フジツボ類: c > 0.8 } : {};
      const nGraz = Math.round(7 * clamp((1 - c - 0.12) / 0.75, 0, 1));
      let grazers = 0;
      cells.forEach((cell) => {
        const x = ox + (cell.i % GW) * CS;
        const y = oy + Math.floor(cell.i / GW) * CS;
        if (cell.rank < c) {
          ctx.fillStyle = KIND_COLORS.mussel;
          ctx.beginPath();
          ctx.ellipse(x + CS / 2, y + CS / 2, CS / 2 - 1, CS / 3, 0.6, 0, Math.PI * 2);
          ctx.fill();
          return;
        }
        if (cell.kind < 0.25) {
          // 空いた岩：藻類の芽生えがあり、カサガイ類などが食べに来る
          if (grazers < nGraz && cell.grazer < 0.5) {
            grazers++;
            ctx.fillStyle = KIND_COLORS.grazer;
            ctx.beginPath();
            ctx.arc(x + CS / 2, y + CS / 2 + 2, CS / 2 - 2, Math.PI, 0);
            ctx.closePath();
            ctx.fill();
          }
          return;
        }
        const k = d.sessile[Math.floor(((cell.kind - 0.25) / 0.75) * d.sessile.length)];
        if (gone[k]) return;
        ctx.fillStyle = KIND_COLORS[k];
        if (k === "紅藻類") ctx.fillRect(x + 5, y + 1, 4, CS - 2);
        else if (k === "カメノテ") {
          ctx.beginPath();
          ctx.moveTo(x + CS / 2, y + 2);
          ctx.lineTo(x + CS - 3, y + CS - 2);
          ctx.lineTo(x + 3, y + CS - 2);
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.arc(x + CS / 2, y + CS / 2, CS / 2 - 2, 0, Math.PI * 2);
          ctx.fill();
        }
      });
      if (withStar) {
        star(ox + 60, oy + 40);
        star(ox + 160, oy + 110);
      }
      return nGraz;
    }

    function drawShore() {
      const d = SHORE[st.data];
      const t = st.t;
      const tag = tagText();
      if (tag) text(ctx, tag, 14, 20, { size: 12, color: COLORS.blue, bold: true });
      text(ctx, `調査開始から ${Math.floor(t)} 年`, 14, 44, { size: 16, bold: true });
      const cc = interp(d.control.cover, t);
      const rc = interp(d.removal.cover, t);
      const cs = interp(d.control.species, t);
      const rs = interp(d.removal.species, t);
      const ox = [14, 262];
      const oy = 80;
      text(ctx, "対照区（何もしない）", ox[0], 68, { size: 13, bold: true });
      text(ctx, "除去区（ヒトデを除き続ける）", ox[1], 68, { size: 13, bold: true, color: COLORS.red });
      const gz1 = plot(ox[0], oy, rocks[0], cc, true, d, false);
      const gz2 = plot(ox[1], oy, rocks[1], rc, false, d, true);
      const yb = oy + GH * CS + 24;
      [
        [ox[0], cc, cs, gz1],
        [ox[1], rc, rs, gz2],
      ].forEach(([x, cov, sp, gz]) => {
        text(ctx, `イガイが覆う割合 ${Math.round(cov)}％`, x, yb, { size: 13, bold: true, color: KIND_COLORS.mussel });
        text(ctx, `見られる種の数 ${Math.round(sp)}`, x, yb + 19, { size: 13, bold: true, color: COLORS.green });
        text(ctx, `${d.grazer}：${gz >= 4 ? "多い" : gz >= 1 ? "少ない" : "ほとんどいない"}`, x, yb + 38, {
          size: 12,
          color: COLORS.muted,
        });
      });
      // 凡例
      const ly = yb + 64;
      const items = [["イガイ", KIND_COLORS.mussel], ...d.sessile.map((s) => [s, KIND_COLORS[s]]), [d.grazer, KIND_COLORS.grazer]];
      let lx = 14;
      items.forEach(([s, col]) => {
        ctx.fillStyle = col;
        ctx.fillRect(lx, ly - 10, 12, 12);
        text(ctx, s, lx + 16, ly, { size: 12 });
        lx += 16 + s.length * 12 + 12;
      });
      star(lx + 7, ly - 4, 8);
      text(ctx, "ヒトデ", lx + 18, ly, { size: 12 });
      // まとめ
      const my = ly + 26;
      if (rc >= 70) {
        text(ctx, "除去区：イガイが岩を独占 → ほかの固着生物が付く場所がない", 14, my, { size: 12, color: COLORS.red });
        text(ctx, `→ 藻類を食べる${d.grazer}も暮らせない → 種の数が減る`, 14, my + 17, { size: 12, color: COLORS.red });
      } else {
        text(ctx, "ヒトデがイガイを食べて岩の場所を空けるので、多くの種が共存できる", 14, my, { size: 12, color: COLORS.muted });
      }

      // グラフ
      const X = 530;
      const ticks = d.years === 6 ? [0, 2, 4, 6] : [0, 5, 10];
      const b1 = { x: X, y: 50, w: 210, h: 130 };
      const g1 = axes(ctx, b1, {
        xMin: 0,
        xMax: d.years,
        yMin: 0,
        yMax: 100,
        yLabel: "イガイが岩を覆う割合（％）",
        yTicks: [0, 50, 100],
        xTicks: ticks,
      });
      if (d.band) {
        ctx.fillStyle = "rgba(120,120,120,0.18)";
        ctx.fillRect(b1.x, g1.py(d.band[1]), b1.w, g1.py(d.band[0]) - g1.py(d.band[1]));
      }
      const upto = (pts) => {
        const out = pts.filter(([x]) => x <= t);
        out.push([t, interp(pts, t)]);
        return out;
      };
      plotLine(ctx, upto(d.control.cover), g1.px, g1.py, { color: COLORS.muted, dash: [5, 4] });
      plotLine(ctx, upto(d.removal.cover), g1.px, g1.py, { color: COLORS.red });
      d.table.removalCover.forEach(([x, y]) => ring(g1.px(x), g1.py(y), COLORS.red));
      const b2 = { x: X, y: 254, w: 210, h: 120 };
      const g2 = axes(ctx, b2, {
        xMin: 0,
        xMax: d.years,
        yMin: 0,
        yMax: 16,
        xLabel: "調査開始からの年数",
        yLabel: "見られる種の数",
        yTicks: [0, 5, 10, 15],
        xTicks: ticks,
      });
      plotLine(ctx, upto(d.control.species), g2.px, g2.py, { color: COLORS.muted, dash: [5, 4] });
      plotLine(ctx, upto(d.removal.species), g2.px, g2.py, { color: COLORS.red });
      (d.table.control || []).forEach(([x, y]) => ring(g2.px(x), g2.py(y), COLORS.muted));
      (d.table.removal || []).forEach(([x, y]) => ring(g2.px(x), g2.py(y), COLORS.red));
      cursor(b1, g1.px(t));
      cursor(b2, g2.px(t));
      if (d.band) {
        const ty = g1.py(d.band[1]) - 6;
        ctx.fillStyle = "rgba(255,255,255,0.9)";
        ctx.fillRect(b1.x + b1.w - 116, ty - 13, 116, 17);
        text(ctx, "表：対照区 10〜15％", b1.x + b1.w, ty, { size: 12, color: COLORS.muted, align: "right" });
      }
      // 線の凡例
      ctx.lineWidth = 2;
      ctx.strokeStyle = COLORS.muted;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(X, 218);
      ctx.lineTo(X + 24, 218);
      ctx.stroke();
      ctx.setLineDash([]);
      text(ctx, "対照区", X + 28, 222, { size: 12, color: COLORS.muted });
      ctx.strokeStyle = COLORS.red;
      ctx.beginPath();
      ctx.moveTo(X + 90, 218);
      ctx.lineTo(X + 114, 218);
      ctx.stroke();
      text(ctx, "除去区", X + 118, 222, { size: 12, color: COLORS.red });
      text(ctx, d.speciesNote, X + b1.w, 428, { size: 12, color: COLORS.muted, align: "right" });
    }

    const R = rng(11);
    const pos = Array.from({ length: 40 }, () => ({ x: R(), y: R(), h: R() }));
    function drawKelp() {
      const series = kelp[st.plan];
      const d = series[Math.min(series.length - 1, Math.round(st.t / 0.05))];
      text(ctx, `${Math.floor(st.t)} 年目　ラッコ：${d.O ? "いる" : "いない"}`, 14, 34, { size: 16, bold: true });
      ctx.fillStyle = COLORS.water;
      ctx.fillRect(14, 60, 420, 260);
      ctx.fillStyle = "#c8b99a";
      ctx.fillRect(14, 306, 420, 14);
      const nK = Math.round(15 * d.K);
      for (let i = 0; i < nK; i++) {
        const x = 30 + i * 27;
        const h = 140 + pos[i].h * 90;
        ctx.strokeStyle = "#6b8e3a";
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(x, 306);
        ctx.quadraticCurveTo(x + 12, 306 - h / 2, x, 306 - h);
        ctx.stroke();
      }
      const nU = Math.round(34 * d.U);
      for (let i = 0; i < nU; i++) {
        ctx.fillStyle = "#4a2c4f";
        ctx.beginPath();
        ctx.arc(24 + pos[i].x * 400, 300, 6, 0, Math.PI * 2);
        ctx.fill();
      }
      const nF = Math.round(d.fish / 2);
      for (let i = 0; i < nF; i++) {
        const x = 50 + pos[i + 10].x * 350;
        const y = 100 + pos[i + 10].y * 150;
        ctx.fillStyle = COLORS.blue;
        ctx.beginPath();
        ctx.ellipse(x, y, 9, 4, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      if (d.O) {
        ctx.fillStyle = "#7a5a3a";
        ctx.beginPath();
        ctx.ellipse(130, 66, 24, 8, 0, 0, Math.PI * 2);
        ctx.ellipse(300, 66, 24, 8, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      text(ctx, "茶：ラッコ　紫：ウニ　緑：海藻　青：海藻を住みかにする魚", 14, 342, { size: 12, color: COLORS.muted });
      text(ctx, "ラッコはウニを食べ、ウニは海藻を食べる", 14, 366, { size: 13 });
      if (st.t >= KELP_EVENT + 4) {
        const msg =
          st.plan === "lose"
            ? "ラッコが減る → ウニが増える → 海藻が減る → 魚も減る"
            : "ラッコが戻る → ウニが減る → 海藻が増える → 魚も増える";
        text(ctx, msg, 14, 392, { size: 13, bold: true, color: COLORS.red });
      }

      const X = 530;
      const ticks = [0, KELP_EVENT, 10, 20];
      const b1 = { x: X, y: 50, w: 210, h: 130 };
      const g1 = axes(ctx, b1, { xMin: 0, xMax: KELP_YEARS, yMin: 0, yMax: 1, yLabel: "量（相対値）", yTicks: [0, 0.5, 1], xTicks: ticks });
      const upTo = series.filter((e) => e.t <= st.t);
      plotLine(
        ctx,
        upTo.map((e) => [e.t, e.K]),
        g1.px,
        g1.py,
        { color: "#6b8e3a" },
      );
      plotLine(
        ctx,
        upTo.map((e) => [e.t, e.U]),
        g1.px,
        g1.py,
        { color: "#4a2c4f" },
      );
      text(ctx, "海藻", X, 222, { size: 12, color: "#6b8e3a", bold: true });
      text(ctx, "ウニ", X + 44, 222, { size: 12, color: "#4a2c4f", bold: true });
      const b2 = { x: X, y: 254, w: 210, h: 120 };
      const g2 = axes(ctx, b2, {
        xMin: 0,
        xMax: KELP_YEARS,
        yMin: 0,
        yMax: 16,
        xLabel: "年",
        yLabel: "魚の種数（相対値）",
        xTicks: ticks,
        yTicks: [0, 8, 16],
      });
      plotLine(
        ctx,
        upTo.map((e) => [e.t, e.fish]),
        g2.px,
        g2.py,
        { color: COLORS.blue },
      );
      cursor(b1, g1.px(st.t));
      cursor(b2, g2.px(st.t));
      text(ctx, "数値はしくみを示すモデル", X + b1.w, 428, { size: 12, color: COLORS.muted, align: "right" });
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      if (st.place === "kelp") drawKelp();
      else drawShore();
    }

    return { destroy: () => anim.stop() };
  },
};
