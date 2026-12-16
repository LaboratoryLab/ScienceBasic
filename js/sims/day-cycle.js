// 池の水の1日の変化：光合成と呼吸による溶存酸素とpHの日周変動
// 溶存酸素の増え方 ＝ 池全体の光合成量 − 池全体の呼吸量。
// 光合成量は光（天気・時刻）で変わるが、呼吸量は光に関係せず、生物の量で決まる（1日中ほぼ一定）。
import { createCanvas, controls, select, note, loop, text, axes, plotLine, rng, clamp, COLORS } from "./lib.js";

export const WEATHER = { sunny: { label: "晴れ", light: 1 }, cloudy: { label: "くもり", light: 0.48 } };

// 池のモデル。shape：光の強さの1日の形（sin の何乗か）、a：晴れの日の正午の光合成量（mg/L・時）、
// R：呼吸量（mg/L・時、天気・時刻によらない）、o0：0時の溶存酸素。値は問題の測定値に合うように選んだ。
export const PONDS = {
  "pond-01": {
    label: "授業用の問題",
    shape: 0.5,
    a: 0.92,
    R: 0.305,
    o0: 5.8,
    days: ["sunny"],
    pts: [
      [
        [0, 5.8],
        [4, 4.5],
        [6, 3.9],
        [10, 5.6],
        [14, 8.0],
        [18, 8.8],
        [22, 7.0],
      ],
    ],
    ph: [
      [0, 7.3],
      [4, 6.9],
      [6, 6.8],
      [10, 7.3],
      [14, 8.1],
      [18, 8.4],
      [22, 7.7],
    ],
  },
  "pond-01-p": {
    label: "問題演習",
    shape: 1,
    a: 1.04,
    R: 0.23,
    o0: 6.0,
    days: ["sunny", "cloudy"],
    pts: [
      [
        [0, 6.0],
        [4, 4.9],
        [6, 4.6],
        [8, 5.3],
        [12, 7.8],
        [16, 10.2],
        [20, 8.6],
      ],
      [
        [0, 6.0],
        [4, 4.9],
        [6, 4.6],
        [8, 4.4],
        [12, 5.0],
        [16, 5.9],
        [20, 5.3],
      ],
    ],
  },
};
// 問題データの simPresets で選べる名前
export const PRESETS = Object.keys(PONDS);

// 数日の変化を見るときの池（晴れの日は光合成量の合計と呼吸量の合計が等しく、1日で元にもどるとした）
export const MULTI = {
  normal: { label: "ふつうの池", a: 0.5, o0: 6.5 },
  eutro: { label: "富栄養化した池（プランクトン・分解者が多い）", a: 2, o0: 9 },
};
MULTI.normal.R = MULTI.normal.a / Math.PI;
MULTI.eutro.R = MULTI.eutro.a / Math.PI;
export const SEQS = {
  sss: { label: "晴れ → 晴れ → 晴れ", days: ["sunny", "sunny", "sunny"] },
  scc: { label: "晴れ → くもり → くもり", days: ["sunny", "cloudy", "cloudy"] },
  scs: { label: "晴れ → くもり → 晴れ", days: ["sunny", "cloudy", "sunny"] },
};
export const DANGER = 2; // 多くの魚が生きられなくなる目安（mg/L）

// 光の強さ（0〜1）。日の出6時・日の入り18時
export const lightAt = (h, shape = 1) => {
  const x = ((h % 24) + 24) % 24;
  return x > 6 && x < 18 ? Math.pow(Math.sin(((x - 6) / 12) * Math.PI), shape) : 0;
};
export const toPH = (o2) => clamp(5.5 + 0.33 * o2, 6, 9);

// 天気の並び days で、0時から 24×days.length 時までを計算する。
// 溶存酸素の変化 ＝（光合成量 − 呼吸量）× 時間。呼吸量 R は天気によらない。
export function run(p, days, dt = 0.05) {
  const out = [];
  let o = p.o0;
  const end = 24 * days.length;
  for (let h = 0; h <= end + 1e-9; h += dt) {
    const d = Math.min(days.length - 1, Math.floor(h / 24));
    const photo = p.a * WEATHER[days[d]].light * lightAt(h, p.shape || 1);
    out.push({ h, o2: o, ph: toPH(o), photo, resp: p.R });
    o = Math.max(0, o + (photo - p.R) * dt);
  }
  return out;
}
// day 日目の、0時〜12時で溶存酸素が最も少ない点（＝光合成量が呼吸量を上回りはじめる時刻）と、
// 12時〜24時で最も多い点（＝光合成量が呼吸量を下回りはじめる時刻）
export function extremes(series, day = 0) {
  const am = series.filter((x) => x.h >= day * 24 && x.h <= day * 24 + 12);
  const pm = series.filter((x) => x.h >= day * 24 + 12 && x.h <= day * 24 + 24);
  const min = am.reduce((m, x) => (x.o2 < m.o2 ? x : m), am[0]);
  const max = pm.reduce((m, x) => (x.o2 > m.o2 ? x : m), pm[0]);
  return { min, max };
}

const DAY_COLOR = [COLORS.blue, COLORS.orange];

export default {
  mount(root, { preset } = {}) {
    const { ctx, W, H } = createCanvas(root, 760, 440, "池の水の溶存酸素とpHの1日の変化と、光合成量・呼吸量のグラフ");
    const ui = controls(root);
    const first = PONDS[preset] ? preset : null;
    const pond = PONDS[first || "pond-01-p"];
    const st = {
      mode: "day",
      d1: pond.days[0],
      d2: first ? pond.days[1] || "none" : "cloudy",
      pond: "eutro",
      seq: "scc",
      t: 0,
    };
    select(ui, {
      label: "見るもの",
      value: st.mode,
      options: [
        { value: "day", label: "1日の変化（晴れとくもり）" },
        { value: "multi", label: "くもりが続くと（3日間）" },
      ],
      onChange: (v) => {
        st.mode = v;
        st.t = 0;
        show();
      },
    });
    const dayBox = document.createElement("span");
    ui.appendChild(dayBox);
    const wOpts = Object.entries(WEATHER).map(([value, w]) => ({ value, label: w.label }));
    select(dayBox, { label: "日1の天気", value: st.d1, options: wOpts, onChange: (v) => (st.d1 = v) });
    select(dayBox, {
      label: "日2の天気（重ねて表示）",
      value: st.d2,
      options: [{ value: "none", label: "表示しない" }, ...wOpts],
      onChange: (v) => (st.d2 = v),
    });
    const multiBox = document.createElement("span");
    ui.appendChild(multiBox);
    select(multiBox, {
      label: "池",
      value: st.pond,
      options: Object.entries(MULTI).map(([value, m]) => ({ value, label: m.label })),
      onChange: (v) => ((st.pond = v), (st.t = 0)),
    });
    select(multiBox, {
      label: "天気の並び",
      value: st.seq,
      options: Object.entries(SEQS).map(([value, s]) => ({ value, label: s.label })),
      onChange: (v) => ((st.seq = v), (st.t = 0)),
    });
    function show() {
      dayBox.hidden = st.mode !== "day";
      multiBox.hidden = st.mode !== "multi";
    }
    show();
    note(
      root,
      "溶存酸素の増え方 ＝ 池全体の<strong>光合成量</strong> − 池全体の<strong>呼吸量</strong>。光合成量は光の強さで変わり、くもりの日は小さい。<strong>呼吸は光に関係なく昼も夜も行われ</strong>、呼吸量は水草・プランクトン・分解者などの生物の量で決まるので、天気によらず一定とした。光合成量が呼吸量を上回る間は O₂ が増え、CO₂ が減って pH が上がる。夜は呼吸だけなので O₂ が減り、pH が下がる。<strong>O₂ が最も少ないのは、光合成量が呼吸量を上回りはじめる時刻</strong>（ふつうは明け方）、<strong>最も多いのは、光合成量が呼吸量を下回りはじめる時刻</strong>（夕方）。●は問題の測定値、線はモデル（空気との酸素の出入りは省いた）。",
    );
    const R = rng(5);
    const bubbles = Array.from({ length: 30 }, () => ({ x: R(), y: R() }));
    const fishPos = Array.from({ length: 5 }, () => ({ x: R(), y: R() }));
    const anim = loop(root, (dt) => {
      const end = st.mode === "multi" ? 72 : 24;
      st.t = (st.t + dt * (st.mode === "multi" ? 4.8 : 1.6)) % end;
      bubbles.forEach((b) => (b.y = (b.y + dt * 0.3) % 1));
      draw();
    });

    function pondPic(photo, resp, L, o2, label, fish) {
      const sky = 0.35 + 0.65 * L;
      ctx.fillStyle = `rgb(${Math.round(150 + 90 * sky)}, ${Math.round(165 + 80 * sky)}, ${Math.round(200 + 50 * sky)})`;
      ctx.fillRect(16, 40, 240, 80);
      ctx.fillStyle = L > 0 ? (L > 0.6 ? "#ffd24a" : "#e8d9a0") : "#cfd6e6";
      ctx.beginPath();
      ctx.arc(220, 70, 15, 0, Math.PI * 2);
      ctx.fill();
      if (L > 0 && L < 0.6) {
        ctx.fillStyle = "rgba(240,244,248,0.95)";
        ctx.beginPath();
        ctx.ellipse(200, 78, 34, 13, 0, 0, Math.PI * 2);
        ctx.ellipse(232, 72, 24, 11, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = COLORS.water;
      ctx.fillRect(16, 120, 240, 150);
      ctx.strokeStyle = COLORS.green;
      ctx.lineWidth = 3;
      for (let i = 0; i < 8; i++) {
        ctx.beginPath();
        ctx.moveTo(32 + i * 28, 270);
        ctx.quadraticCurveTo(22 + i * 28, 210, 38 + i * 28, 165);
        ctx.stroke();
      }
      ctx.fillStyle = "rgba(255,255,255,0.9)";
      const nb = Math.round(Math.max(0, photo - resp) * 30);
      bubbles.slice(0, Math.min(30, nb)).forEach((b) => {
        ctx.beginPath();
        ctx.arc(32 + b.x * 210, 265 - b.y * 140, 3, 0, Math.PI * 2);
        ctx.fill();
      });
      if (fish) {
        const weak = o2 < DANGER;
        fishPos.forEach((f, i) => {
          const x = 50 + f.x * 170;
          const y = weak ? 128 + i * 2 : 150 + f.y * 90;
          ctx.fillStyle = weak ? "#9aa59f" : COLORS.purple;
          ctx.beginPath();
          ctx.ellipse(x, y, 11, 5, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.beginPath();
          ctx.moveTo(x + 9, y);
          ctx.lineTo(x + 17, y - 5);
          ctx.lineTo(x + 17, y + 5);
          ctx.fill();
        });
      }
      text(ctx, label, 24, 62, { size: 15, bold: true });
      // 光合成量と呼吸量の棒
      const bx = 16,
        by = 290,
        sc = 70;
      text(ctx, "光合成量", bx, by + 12, { size: 12, color: COLORS.green, bold: true });
      ctx.fillStyle = COLORS.green;
      ctx.fillRect(bx + 64, by + 1, Math.min(180, photo * sc), 14);
      text(ctx, "呼吸量", bx, by + 34, { size: 12, color: COLORS.red, bold: true });
      ctx.fillStyle = COLORS.red;
      ctx.fillRect(bx + 64, by + 23, Math.min(180, resp * sc), 14);
      const up = photo > resp + 1e-6;
      text(ctx, up ? "光合成量 ＞ 呼吸量：O₂ が増える" : "光合成量 ＜ 呼吸量：O₂ が減る", bx, by + 62, {
        size: 13,
        bold: true,
        color: up ? COLORS.green : COLORS.red,
      });
      text(ctx, `溶存酸素 ${o2.toFixed(1)} mg/L　pH ${toPH(o2).toFixed(1)}`, bx, by + 86, { size: 13 });
    }

    function cursor(g, box, h) {
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(g.px(h), box.y);
      ctx.lineTo(g.px(h), box.y + box.h);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    function dots(g, pts, color) {
      pts.forEach(([h, v]) => {
        ctx.fillStyle = "#ffffff";
        ctx.strokeStyle = color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(g.px(h), g.py(v), 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      });
    }

    function drawDay() {
      const ds = [st.d1, ...(st.d2 !== "none" ? [st.d2] : [])];
      const series = ds.map((w) => run(pond, [w]));
      const i = Math.min(series[0].length - 1, Math.round(st.t / 0.05));
      const cur = series[0][i];
      pondPic(
        cur.photo,
        cur.resp,
        WEATHER[st.d1].light * lightAt(st.t, pond.shape),
        cur.o2,
        `${Math.floor(st.t)}時（日1：${WEATHER[st.d1].label}）`,
        false,
      );
      if (first) text(ctx, `${pond.label}の条件（●は表の測定値）`, 16, 22, { size: 12, color: COLORS.blue, bold: true });

      const X = 330,
        GW = 400;
      // 光合成量と呼吸量
      const b0 = { x: X, y: 34, w: GW, h: 92 };
      const g0 = axes(ctx, b0, {
        xMin: 0,
        xMax: 24,
        yMin: 0,
        yMax: 1.2,
        yLabel: "池全体の光合成量・呼吸量（mg/L・時）",
        yTicks: [0, 0.5, 1],
      });
      series.forEach((s, k) =>
        plotLine(
          ctx,
          s.map((x) => [x.h, x.photo]),
          g0.px,
          g0.py,
          { color: COLORS.green, width: 2.5, dash: k ? [6, 4] : [] },
        ),
      );
      plotLine(
        ctx,
        [
          [0, pond.R],
          [24, pond.R],
        ],
        g0.px,
        g0.py,
        { color: COLORS.red, width: 2.5 },
      );
      text(ctx, "呼吸量（天気によらず一定）", g0.px(24) - 2, g0.py(pond.R) - 5, {
        size: 12,
        color: COLORS.red,
        align: "right",
        bold: true,
      });
      text(ctx, "光合成量", g0.px(12) + 36, g0.py(pond.a * WEATHER[st.d1].light) + 4, { size: 12, color: COLORS.green, bold: true });
      cursor(g0, b0, st.t);
      // 溶存酸素
      const b1 = { x: X, y: 160, w: GW, h: 130 };
      const g1 = axes(ctx, b1, { xMin: 0, xMax: 24, yMin: 2, yMax: 12, yLabel: "溶存酸素（mg/L）", yTicks: [2, 4, 6, 8, 10, 12] });
      series.forEach((s, k) => {
        plotLine(
          ctx,
          s.map((x) => [x.h, x.o2]),
          g1.px,
          g1.py,
          { color: DAY_COLOR[k], width: 2.5, dash: k ? [6, 4] : [] },
        );
        if (first && pond.days[k] === ds[k] && pond.pts[k]) dots(g1, pond.pts[k], DAY_COLOR[k]);
        const e = extremes(s);
        const lab = (x, above) => {
          ctx.fillStyle = DAY_COLOR[k];
          ctx.beginPath();
          ctx.arc(g1.px(x.h), g1.py(x.o2), 3, 0, Math.PI * 2);
          ctx.fill();
          // 日1は最大を上・最小を左下、日2は最大を下・最小を右下に書いて重ならないようにする
          const dx = above ? 0 : k ? 8 : -8;
          const dy = above ? (k ? 22 : -10) : 18;
          text(ctx, `${above ? "最大" : "最小"} ${x.h.toFixed(1)}時`, g1.px(x.h) + dx, g1.py(x.o2) + dy, {
            size: 12,
            color: DAY_COLOR[k],
            bold: true,
            align: above ? "center" : k ? "left" : "right",
          });
        };
        lab(e.min, false);
        lab(e.max, true);
      });
      // 光合成量が呼吸量を上回る時間帯の帯
      series.forEach((s, k) => {
        const on = s.filter((x) => x.photo > x.resp);
        if (!on.length) return;
        const y = b1.y + b1.h + 22 + k * 8;
        ctx.fillStyle = DAY_COLOR[k];
        ctx.globalAlpha = 0.45;
        ctx.fillRect(g1.px(on[0].h), y - 5, g1.px(on[on.length - 1].h) - g1.px(on[0].h), 6);
        ctx.globalAlpha = 1;
      });
      cursor(g1, b1, st.t);
      text(ctx, "時刻（時）　帯：光合成量 ＞ 呼吸量の時間", X + GW, b1.y + b1.h + 46, { size: 12, color: COLORS.muted, align: "right" });
      // 凡例
      ds.forEach((w, k) => {
        const lx = X + 10 + k * 160;
        ctx.strokeStyle = DAY_COLOR[k];
        ctx.lineWidth = 2.5;
        ctx.setLineDash(k ? [6, 4] : []);
        ctx.beginPath();
        ctx.moveTo(lx, 360);
        ctx.lineTo(lx + 24, 360);
        ctx.stroke();
        ctx.setLineDash([]);
        text(ctx, `日${k + 1}：${WEATHER[w].label}`, lx + 30, 364, { size: 12, color: DAY_COLOR[k], bold: true });
      });
      // pH
      const b2 = { x: X, y: 384, w: GW, h: 42 };
      const g2 = axes(ctx, b2, { xMin: 0, xMax: 24, yMin: 6.5, yMax: 8.5, yTicks: [7, 8] });
      text(ctx, "pH", X - 34, b2.y + 26, { size: 12, color: COLORS.purple, bold: true });
      series.forEach((s, k) =>
        plotLine(
          ctx,
          s.map((x) => [x.h, x.ph]),
          g2.px,
          g2.py,
          { color: COLORS.purple, width: 2, dash: k ? [6, 4] : [] },
        ),
      );
      if (first && pond.ph && ds[0] === "sunny") dots(g2, pond.ph, COLORS.purple);
      cursor(g2, b2, st.t);
    }

    function drawMulti() {
      const p = MULTI[st.pond];
      const days = SEQS[st.seq].days;
      const s = run(p, days);
      const i = Math.min(s.length - 1, Math.round(st.t / 0.05));
      const cur = s[i];
      const d = Math.min(2, Math.floor(st.t / 24));
      pondPic(
        cur.photo,
        cur.resp,
        WEATHER[days[d]].light * lightAt(st.t),
        cur.o2,
        `${d + 1}日目 ${Math.floor(st.t % 24)}時（${WEATHER[days[d]].label}）`,
        true,
      );
      const X = 330,
        GW = 400;
      const b0 = { x: X, y: 34, w: GW, h: 100 };
      const g0 = axes(ctx, b0, {
        xMin: 0,
        xMax: 72,
        yMin: 0,
        yMax: 2.2,
        yLabel: "池全体の光合成量・呼吸量（mg/L・時）",
        yTicks: [0, 1, 2],
      });
      plotLine(
        ctx,
        s.map((x) => [x.h, x.photo]),
        g0.px,
        g0.py,
        { color: COLORS.green },
      );
      plotLine(
        ctx,
        [
          [0, p.R],
          [72, p.R],
        ],
        g0.px,
        g0.py,
        { color: COLORS.red },
      );
      text(ctx, `呼吸量 ${p.R.toFixed(2)}（一定）`, g0.px(72) - 2, g0.py(p.R) - 5, {
        size: 12,
        color: COLORS.red,
        align: "right",
        bold: true,
      });
      cursor(g0, b0, st.t);
      const b1 = { x: X, y: 182, w: GW, h: 160 };
      const g1 = axes(ctx, b1, {
        xMin: 0,
        xMax: 72,
        yMin: 0,
        yMax: 14,
        xLabel: "時間（時）",
        yLabel: "溶存酸素（mg/L）",
        xTicks: [0, 24, 48, 72],
        yTicks: [0, 2, 4, 6, 8, 10, 12, 14],
      });
      ctx.fillStyle = "rgba(208,71,58,0.12)";
      ctx.fillRect(b1.x, g1.py(DANGER), b1.w, g1.py(0) - g1.py(DANGER));
      text(ctx, `${DANGER} mg/L 未満：多くの魚が生きられない`, b1.x + 6, g1.py(DANGER) + 15, { size: 12, color: COLORS.red });
      plotLine(
        ctx,
        s.map((x) => [x.h, x.o2]),
        g1.px,
        g1.py,
        { color: COLORS.blue },
      );
      days.forEach((w, k) => {
        text(ctx, `${k + 1}日目 ${WEATHER[w].label}`, g1.px(k * 24 + 12), b0.y + b0.h + 18, {
          size: 12,
          align: "center",
          color: COLORS.muted,
          bold: true,
        });
        const e = extremes(s, k);
        ctx.fillStyle = COLORS.blue;
        ctx.beginPath();
        ctx.arc(g1.px(e.min.h), g1.py(e.min.o2), 3.5, 0, Math.PI * 2);
        ctx.fill();
        text(ctx, e.min.o2.toFixed(1), g1.px(e.min.h) + 6, g1.py(e.min.o2) + 16, { size: 12, color: COLORS.blue, bold: true });
      });
      cursor(g1, b1, st.t);
      const daySum = (w) => (24 / Math.PI) * p.a * WEATHER[w].light;
      text(
        ctx,
        `1日の合計（mg/L）　光合成量：晴れ ${daySum("sunny").toFixed(1)}・くもり ${daySum("cloudy").toFixed(1)}　呼吸量：${(24 * p.R).toFixed(1)}`,
        X - 10,
        384,
        {
          size: 12,
        },
      );
      text(ctx, "くもりの日は呼吸量の合計が上回り、次の明け方の O₂ がさらに減る。", X - 10, 406, { size: 12, color: COLORS.muted });
      if (cur.o2 < DANGER) text(ctx, "O₂ が足りず、魚が水面に集まって死んでしまう", 16, 428, { size: 13, bold: true, color: COLORS.red });
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      if (st.mode === "multi") drawMulti();
      else drawDay();
    }
    return { destroy: () => anim.stop() };
  },
};
