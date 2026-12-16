// カタラーゼ（肝臓片・ジャガイモ片）・酸化マンガン(IV) による過酸化水素の分解
// 2H₂O₂ → 2H₂O + O₂。分解の速さ ＝ 速さの定数 × はたらく触媒の量 × 温度・pHの影響 × c/(c+1)（c：H₂O₂の濃度）とする簡単なモデル。
// 酵素は約60℃を超えると変性して失活し、冷やしても元に戻らない。低温でははたらきが弱まるだけで、温めると戻る。
import { createCanvas, controls, slider, select, button, note, loop, text, axes, plotLine, roundRect, COLORS, clamp } from "./lib.js";

const CATALYSTS = {
  liver: { label: "肝臓片（生）", enzyme: true, k: 1, color: "#8a2b2b" },
  liverBoiled: { label: "煮沸した肝臓片", enzyme: true, k: 1, dead: true, color: "#a68a7a" },
  potato: { label: "ジャガイモ片（生）", enzyme: true, k: 0.8, color: "#e3cf8f" },
  potatoBoiled: { label: "煮沸したジャガイモ片", enzyme: true, k: 0.8, dead: true, color: "#c9b98f" },
  mno2: { label: "酸化マンガン(IV)", enzyme: false, k: 0.7, color: "#2b2b2b" },
  mno2Heated: { label: "加熱した酸化マンガン(IV)", enzyme: false, k: 0.7, color: "#2b2b2b" },
  sand: { label: "石英砂（対照）", enzyme: false, k: 0, color: "#e9e2c9" },
};

const KCAT = 10; // 速さの定数（%・mL／分）
const KM = 1; // 濃度の影響が半分になる濃度（%）
const UNIT = 15; // 3％×5 mL のH₂O₂がすべて分解したときの酸素を 1 とする
const TMAX = 20; // 分
const DENATURE = 60; // この温度を超えた酵素はすぐに変性して失活する

// 温度の影響（失活を除く。変性は別に扱う）：酵素は約37℃で最大。無機触媒は温度が高いほど速い。
export function tempFactor(T, enzyme) {
  const q = Math.pow(2, (T - 37) / 10);
  if (!enzyme) return q;
  return T <= 37 ? q : q * clamp(1 - Math.pow((T - 37) / 23, 2), 0, 1);
}
// pHの影響：カタラーゼの最適pHは約7。無機触媒は小さいものとして無視する。
export const phFactor = (pH, enzyme) => (enzyme ? Math.exp(-Math.pow((pH - 7) / 2.2, 2)) : 1);
// 45℃を超えると少しずつ、60℃を超えるとすぐに変性する（1分あたりの失活の割合）
const denatureRate = (T) => (T <= 45 ? 0 : T > DENATURE ? Infinity : 0.02 * Math.exp((T - 45) / 2.5));

// 1分あたりに分解される H₂O₂ の量（%・mL）
export function rate(s) {
  const c = CATALYSTS[s.cat];
  const conc = s.V > 0 ? s.S / s.V : 0;
  return KCAT * c.k * s.Eact * tempFactor(s.T, c.enzyme) * phFactor(s.pH, c.enzyme) * (conc / (conc + KM));
}

// 時間を dt 分進める
export function step(s, dt) {
  const c = CATALYSTS[s.cat];
  if (c.enzyme) {
    const kd = denatureRate(s.T);
    s.Eact = kd === Infinity ? 0 : s.Eact * Math.exp(-kd * dt);
  }
  const v = rate(s);
  const dS = Math.min(s.S, v * dt);
  s.S -= dS;
  s.O2 += dS / UNIT;
  s.t += dt;
  return v;
}

export function initial(cond) {
  const c = CATALYSTS[cond.cat];
  const S = cond.conc * cond.vol;
  const s = { ...cond, S, V: cond.vol, Etot: cond.E, Eact: c.dead ? 0 : cond.E, O2: 0, t: 0, total: S / UNIT };
  if (c.enzyme && cond.T > DENATURE) s.Eact = 0;
  return s;
}

// 条件 cond で最後まで反応させたときの曲線（比べるための曲線に使う）
export function simulate(cond) {
  const s = initial(cond);
  const pts = [[0, 0]];
  while (s.t < TMAX - 1e-9) {
    for (let i = 0; i < 10; i++) step(s, 0.01);
    pts.push([s.t, s.O2]);
  }
  return pts;
}

const condText = (c) => `${CATALYSTS[c.cat].label}×${c.E}・${c.conc}％ ${c.vol} mL・${c.T}℃・pH ${c.pH}`;

const PRESETS_DEF = {
  "catalase-01": {
    cond: { cat: "liver", E: 1, conc: 3, vol: 5, T: 25, pH: 7 },
    head: "授業用の条件：3％過酸化水素水 5 mL・室温（約25℃）",
    tip: "試験管A〜Eは「入れるもの」で、Fは pH を 2 にして確かめる",
  },
  "catalase-01-p": {
    cond: { cat: "potato", E: 1, conc: 3, vol: 4, T: 35, pH: 7 },
    head: "問題演習の条件：3％過酸化水素水 4 mL・35℃",
    tip: "Bは0℃で始めて途中で35℃に、Cは煮沸したジャガイモ片、Eは pH 12",
  },
  "catalase-02": {
    cond: { cat: "liver", E: 1, conc: 3, vol: 5, T: 30, pH: 7 },
    refName: "曲線P",
    head: "授業用の条件：曲線P（肝臓片×1・3％ 5 mL・30℃）を灰色の点線で表示",
    tip: "条件を一つだけ変えて「▶ スタート」。曲線Pと、はじめの増え方・最終的な量を比べる",
  },
  "catalase-02-p": {
    cond: { cat: "liver", E: 1, conc: 2, vol: 10, T: 35, pH: 7 },
    refName: "曲線Q",
    head: "問題演習の条件：曲線Q（肝臓片×1・2％ 10 mL・35℃・pH 7）を灰色の点線で表示",
    tip: "条件を一つだけ変えて「▶ スタート」。曲線Qと、はじめの増え方・最終的な量を比べる",
  },
};
// 問題データの simPresets で選べる名前
export const PRESETS = Object.keys(PRESETS_DEF);

// 曲線の時刻 t での値（線形補間）
function valueAt(pts, t) {
  for (let i = 1; i < pts.length; i++)
    if (pts[i][0] >= t) {
      const [t0, y0] = pts[i - 1],
        [t1, y1] = pts[i];
      return y0 + ((y1 - y0) * (t - t0)) / (t1 - t0 || 1);
    }
  return pts.length ? pts[pts.length - 1][1] : 0;
}
const fmt = (v) => (Math.abs(v) < 0.005 ? "0" : v.toFixed(2));

export default {
  mount(root, { preset } = {}) {
    const P = PRESETS_DEF[preset];
    const { ctx, W, H } = createCanvas(root, 720, 420, "試験管で過酸化水素水から気泡が出る様子と、発生した酸素の量のグラフ");
    const cond = { cat: "liver", E: 1, conc: 3, vol: 5, T: 35, pH: 7, ...(P ? P.cond : {}) };
    let s = initial(cond);
    let history = [[0, 0]];
    let events = [];
    let bubbles = [];
    let foam = 0;
    let ref = P && P.refName ? { pts: simulate(cond), label: `${P.refName}（${condText(cond)}）`, fixed: true } : null;

    const ui = controls(root);
    select(ui, {
      label: "入れるもの",
      options: Object.entries(CATALYSTS).map(([value, c]) => ({ value, label: c.label })),
      value: cond.cat,
      onChange: (v) => ((cond.cat = v), reset()),
    });
    slider(ui, {
      label: "触媒の量",
      min: 0.5,
      max: 3,
      step: 0.5,
      value: cond.E,
      format: (v) => `×${v}`,
      onInput: (v) => ((cond.E = v), reset()),
    });
    slider(ui, {
      label: "過酸化水素水の濃度",
      min: 1,
      max: 6,
      step: 1,
      value: cond.conc,
      format: (v) => `${v} ％`,
      onInput: (v) => ((cond.conc = v), reset()),
    });
    slider(ui, {
      label: "過酸化水素水の体積",
      min: 2,
      max: 30,
      step: 1,
      value: cond.vol,
      format: (v) => `${v} mL`,
      onInput: (v) => ((cond.vol = v), reset()),
    });
    const ctl2 = controls(root);
    slider(ctl2, {
      label: "温度（途中で変えられる）",
      min: 0,
      max: 90,
      step: 1,
      value: cond.T,
      format: (v) => `${v} ℃`,
      onInput: (v) => {
        cond.T = v;
        s.T = v;
        if (CATALYSTS[s.cat].enzyme && v > DENATURE && s.Eact > 0) {
          s.Eact = 0;
          events.push([s.t, `${v}℃で失活`]);
        }
      },
    });
    slider(ctl2, {
      label: "pH",
      min: 1,
      max: 13,
      step: 0.5,
      value: cond.pH,
      format: (v) => v.toFixed(1),
      onInput: (v) => ((cond.pH = v), (s.pH = v)),
    });
    const ops = controls(root);
    button(ops, "過酸化水素水を追加", () => {
      s.S += cond.conc * cond.vol;
      s.V += cond.vol;
      s.total += (cond.conc * cond.vol) / UNIT;
      events.push([s.t, "H₂O₂追加"]);
    });
    button(ops, "触媒（同じもの）を追加", () => {
      const c = CATALYSTS[s.cat];
      s.Etot += cond.E;
      if (!c.dead && !(c.enzyme && s.T > DENATURE)) s.Eact += cond.E;
      events.push([s.t, "触媒追加"]);
    });
    button(ops, "今の曲線を基準として残す", () => {
      ref = { pts: [...history, [s.t, s.O2]], label: `基準（${condText(s)}）`, fixed: true };
    });
    button(ops, "はじめから", reset);
    note(
      root,
      "発生する酸素の<strong>総量</strong>は、加えた過酸化水素（基質）の量＝<strong>濃度×体積</strong>で決まる。触媒の量・温度・pH・基質の濃度は、はじめの増え方（<strong>反応速度</strong>）を変える。酵素（カタラーゼ）はタンパク質なので、約60℃を超えると<strong>変性して失活</strong>し、冷やしても元に戻らない。低温でははたらきが弱まるだけで、温めると戻る。灰色の点線は比べるための曲線（基準がないときは、条件を変えると直前の曲線が残る）。数値はしくみを示すためのモデル。",
    );

    function reset() {
      if (!(ref && ref.fixed) && s.t > 0.2) ref = { pts: [...history, [s.t, s.O2]], label: `直前（${condText(s)}）`, fixed: false };
      s = initial(cond);
      history = [[0, 0]];
      events = [];
      bubbles = [];
      foam = 0;
    }

    let v = 0;
    const anim = loop(root, (dt) => {
      const sdt = dt * 0.75; // 1秒で0.75分進める
      if (sdt > 0 && s.t < TMAX) {
        const n = Math.max(1, Math.ceil(sdt / 0.01));
        for (let i = 0; i < n; i++) v = step(s, sdt / n);
        const last = history[history.length - 1];
        if (s.t - last[0] >= 0.1) history.push([s.t, s.O2]);
        const k = (v / 6) * dt * 60;
        const count = Math.floor(k) + (Math.random() < k % 1 ? 1 : 0);
        for (let i = 0; i < count; i++) {
          bubbles.push({ x: 150 + (Math.random() - 0.5) * 50, y: 330, r: 2 + Math.random() * 3.5, v: 40 + Math.random() * 60 });
          if (bubbles.length > 400) bubbles.shift();
        }
        foam = clamp(foam + (v / 6) * dt * 1.5 - dt * 0.15, 0, 1);
      } else v = rate(s);
      bubbles.forEach((b) => {
        b.y -= b.v * dt;
        b.x += Math.sin(b.y / 9) * 0.3;
      });
      bubbles = bubbles.filter((b) => b.y > 162);
      draw();
    });

    // 気泡の出方を問題の言葉で（1分あたりに分解する H₂O₂ の量で分ける）
    function bubbleWord(r) {
      if (r > 2) return ["さかん", COLORS.blue];
      if (r > 0.6) return ["少し出る", COLORS.blue];
      if (r > 0.05) return ["わずか", COLORS.muted];
      return ["ほとんどない", COLORS.muted];
    }
    function stateWord() {
      const c = CATALYSTS[s.cat];
      if (c.k === 0) return ["触媒のはたらきがない（対照）", COLORS.muted];
      if (!c.enzyme) return ["無機触媒：熱で失活しない（温度が高いほど速い）", COLORS.ink];
      if (s.Eact < 0.02 * s.Etot) return ["酵素は変性して失活（冷やしても戻らない）", COLORS.red];
      if (s.Eact < 0.98 * s.Etot) return [`酵素の一部が変性（はたらく量 ${Math.round((s.Eact / s.Etot) * 100)}％）`, COLORS.orange];
      if (phFactor(s.pH, true) < 0.1) return ["最適pH（約7）から外れて、酵素がはたらけない", COLORS.red];
      if (s.T < 15) return ["低温で酵素のはたらきが弱い（温めると戻る）", COLORS.orange];
      if (s.T > 45) return ["最適温度より高い（このまま置くと変性が進む）", COLORS.orange];
      return ["酵素がはたらいている", COLORS.green];
    }

    function drawTube() {
      const x = 110,
        y = 90,
        w = 80,
        h = 260;
      ctx.fillStyle = "#fff";
      ctx.strokeStyle = COLORS.muted;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + h - 40);
      ctx.arc(x + w / 2, y + h - 40, w / 2, Math.PI, 0, true);
      ctx.lineTo(x + w, y);
      ctx.stroke();
      const liquidTop = 160;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(x + 2, liquidTop);
      ctx.lineTo(x + 2, y + h - 40);
      ctx.arc(x + w / 2, y + h - 40, w / 2 - 2, Math.PI, 0, true);
      ctx.lineTo(x + w - 2, liquidTop);
      ctx.closePath();
      ctx.fillStyle = COLORS.water;
      ctx.fill();
      ctx.clip();
      const c = CATALYSTS[s.cat];
      const pieces = Math.min(9, Math.round(s.Etot * 2));
      for (let i = 0; i < pieces; i++) {
        const cx = 132 + (i % 3) * 18,
          cy = 332 - Math.floor(i / 3) * 12;
        ctx.fillStyle = c.enzyme && s.Eact < 0.02 * s.Etot && !c.dead ? "#a68a7a" : c.color;
        if (!c.enzyme) {
          for (let k = 0; k < 14; k++) ctx.fillRect(cx - 10 + ((k * 7) % 20), cy - 4 + ((k * 3) % 8), 3, 3);
        } else {
          roundRect(ctx, cx - 9, cy - 5, 18, 10, 4);
          ctx.fill();
        }
      }
      ctx.strokeStyle = "rgba(47,111,179,0.8)";
      ctx.lineWidth = 1.2;
      ctx.fillStyle = "rgba(255,255,255,0.7)";
      for (const b of bubbles) {
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
      if (foam > 0.02) {
        const fh = 40 * foam;
        ctx.fillStyle = "rgba(255,255,255,0.95)";
        ctx.strokeStyle = "rgba(47,111,179,0.5)";
        for (let i = 0; i < 26; i++) {
          const bx = x + 8 + ((i * 13) % (w - 16));
          const by = liquidTop - (i % 4) * (fh / 4);
          ctx.beginPath();
          ctx.arc(bx, by, 6, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      }
      text(ctx, CATALYSTS[s.cat].label, x + w / 2, 372, { align: "center", size: 13, bold: true });
      text(ctx, `${s.T}℃ / pH ${s.pH.toFixed(1)}`, x + w / 2, 80, { align: "center", size: 12, color: COLORS.muted });
      const [bw, bc] = bubbleWord(v);
      text(ctx, `気泡：${bw}`, x + w / 2, 394, { align: "center", size: 13, bold: true, color: bc });
      if (v > 0.3) text(ctx, "線香を近づけると激しく燃える（O₂）", x + w / 2, 62, { align: "center", size: 12, color: COLORS.orange });
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      if (P) {
        text(ctx, P.head, 14, 20, { size: 13, bold: true, color: COLORS.purple });
        text(ctx, P.tip, 14, 38, { size: 12, color: COLORS.muted });
      }
      drawTube();
      const box = { x: 330, y: 78, w: 360, h: 196 };
      const top = Math.max(s.total, ref ? ref.pts[ref.pts.length - 1][1] : 0, 1);
      const yMax = Math.ceil((top * 1.1) / 0.5) * 0.5;
      const stepY = yMax <= 2 ? 0.5 : yMax <= 4 ? 1 : 2;
      const yTicks = [];
      for (let y = 0; y <= yMax + 1e-9; y += stepY) yTicks.push(+y.toFixed(1));
      const { px, py } = axes(ctx, box, {
        xMin: 0,
        xMax: TMAX,
        yMin: 0,
        yMax,
        xLabel: "時間（分）",
        yLabel: "発生した酸素の量（相対値）",
        xTicks: [0, 5, 10, 15, 20],
        yTicks,
      });
      for (const [t] of events) {
        ctx.strokeStyle = COLORS.orange;
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(px(t), box.y);
        ctx.lineTo(px(t), box.y + box.h);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      events.forEach(([t, label], i) => text(ctx, label, px(t) + 3, box.y + 14 + (i % 3) * 15, { size: 12, color: COLORS.orange }));
      if (ref) plotLine(ctx, ref.pts, px, py, { color: "#9aa7a0", width: 2.5, dash: [6, 4] });
      const cur = [...history, [s.t, s.O2]];
      plotLine(ctx, cur, px, py, { color: COLORS.blue });

      // 比べる
      const x = 240;
      let y = 322;
      const [sw, sc] = stateWord();
      text(ctx, sw, x, y, { size: 13, bold: true, color: sc });
      y += 21;
      const left = s.S / (s.S + s.O2 * UNIT || 1);
      text(
        ctx,
        `青（今の実験）：はじめ1分 ${s.t >= 1 ? fmt(valueAt(cur, 1)) : "…"}　いまの量 ${fmt(s.O2)}　残りの H₂O₂ ${Math.round(left * 100)}％`,
        x,
        y,
        {
          size: 12,
          color: COLORS.blue,
        },
      );
      if (ref) {
        const rf = ref.pts[ref.pts.length - 1][1];
        y += 18;
        text(ctx, `灰色：${ref.label}`, x, y, { size: 12, color: COLORS.muted });
        y += 17;
        text(ctx, `　　　はじめ1分 ${fmt(valueAt(ref.pts, 1))}　最終 ${fmt(rf)}`, x, y, { size: 12, color: COLORS.muted });
        if (s.t >= 1 && rf > 0.01) {
          const r1 = valueAt(cur, 1) / (valueAt(ref.pts, 1) || 1);
          const done = s.t >= TMAX - 0.05 || s.S < 0.002 * s.total * UNIT;
          const msg = `灰色と比べて：はじめの増え方 ×${r1.toFixed(1)}　${done ? `最終的な量 ×${(s.O2 / rf).toFixed(1)}` : "最終的な量は反応が終わってから"}`;
          text(ctx, msg, x, y + 21, { size: 13, bold: true, color: COLORS.green });
        }
      }
    }

    return { destroy: () => anim.stop() };
  },
};
