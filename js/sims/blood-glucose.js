// 血糖濃度の調節：食後（健康な人・1型・2型の比較）、空腹での運動、絶食、肝臓・腎臓を通る血液
import {
  createCanvas,
  controls,
  select,
  button,
  slider,
  note,
  loop,
  text,
  axes,
  plotLine,
  arrow,
  roundRect,
  clamp,
  COLORS,
} from "./lib.js";

// 食後のモデルの人。cap：血糖濃度に応じたインスリン分泌の大きさ、base：残っている分泌、
// S：標的細胞のインスリンへの反応のしやすさ、tauI：分泌が追いつくまでの時間（分）
export const CONDITIONS = {
  healthy: { label: "健康な人", short: "健康な人", cap: 0.95, base: 0, S: 1, tauI: 14 },
  type1: { label: "1型糖尿病（B細胞が破壊され、インスリンがほとんど出ない）", short: "1型", cap: 0, base: 0.2, S: 1, tauI: 14 },
  type2: { label: "2型糖尿病（インスリンが効きにくく、分泌も遅れる）", short: "2型", cap: 0.6, base: 0, S: 0.13, tauI: 70 },
};
const PERSON_COLOR = { healthy: COLORS.green, type1: COLORS.red, type2: COLORS.orange };

const TMAX = 240; // 分
export const KIDNEY = 170; // これを超えると尿中にグルコースが出る（再吸収の限界の目安）

// t=0 で食事（グルコースを含む）をとったときの変化を数値計算する。inject：食事の直前にインスリンを注射
export function simulate(cond, { meal = true, inject = false } = {}) {
  const { cap, base, S, tauI } = cond;
  const a = 0.013,
    b = 0.0092,
    D = 690,
    tau = 37.6;
  let G = 95,
    I = 1,
    Gn = 1,
    X = 0;
  const step = (t, dt, eat) => {
    const Ra = eat && t >= 0 ? D * (t / (tau * tau)) * Math.exp(-t / tau) : 0;
    const E = S * (I + X);
    const hepatic = 1.3 * (2 / (1 + E)) ** 1.6 * (0.6 + 0.4 * Gn);
    const uptake = G * (a + b * E);
    const renal = G > KIDNEY ? 0.05 * (G - KIDNEY) : 0;
    G += (Ra + hepatic - uptake - renal) * dt;
    const sec = base + cap * Math.max(0, (G - 60) / 35) ** 2;
    I += ((sec - I) / tauI) * dt;
    const secG = clamp(1 + (95 - G) / 12, 0.2, 3);
    Gn += ((secG - Gn) / 15) * dt;
    X -= (X / 90) * dt;
  };
  for (let t = -1500; t < 0; t += 0.5) step(t, 0.5, false);
  if (inject) X = 8;
  const out = [];
  for (let t = 0; t <= TMAX; t += 0.5) {
    if (t % 2 === 0) out.push({ t, G, I: I + X, own: I, Gn, urine: G > KIDNEY });
    step(t, 0.5, meal);
  }
  return out;
}
// インスリンは「健康な人の空腹時＝1」の相対値で表示する
const I0 = simulate(CONDITIONS.healthy)[0].I;

// 空腹で60分運動（運動前＝100の相対値）・36時間の絶食（開始時＝100）の測定値に合わせたモデル
const SCENES = {
  exercise: {
    tmax: 60,
    ticks: [0, 15, 30, 45, 60],
    points: [0, 30, 60],
    series: {
      G: [100, 97, 95],
      I: [100, 70, 50],
      Gn: [100, 140, 190],
    },
  },
  fasting: {
    tmax: 36,
    ticks: [0, 12, 24, 36],
    points: [0, 12, 24, 36],
    series: {
      G: [100, 90, 85, 82],
      I: [100, 60, 45, 40],
      Gn: [100, 150, 190, 200],
      Gly: [100, 45, 15, 10],
    },
  },
};
const SERIES_STYLE = {
  G: { label: "血糖濃度", color: COLORS.red },
  I: { label: "インスリン", color: COLORS.blue },
  Gn: { label: "グルカゴン", color: COLORS.green },
  Gly: { label: "肝臓のグリコーゲン", color: COLORS.purple },
};
// 測定点を必ず通るように、点のあいだを滑らかにつなぐ
function interp(xs, ys, x) {
  if (x <= xs[0]) return ys[0];
  for (let i = 1; i < xs.length; i++) {
    if (x <= xs[i]) {
      const u = (x - xs[i - 1]) / (xs[i] - xs[i - 1]);
      const s = u * u * (3 - 2 * u);
      return ys[i - 1] + (ys[i] - ys[i - 1]) * (0.5 * u + 0.5 * s);
    }
  }
  return ys[ys.length - 1];
}

// 肝臓・腎臓を通る血液の測定値（mg/100 mL）
const VESSELS = {
  "liver-01": {
    label: "授業用の問題（肝門脈と肝静脈）",
    times: {
      fed: { label: "食後1時間", portal: 160, hepatic: 115 },
      fast: { label: "空腹時", portal: 80, hepatic: 95 },
    },
  },
  "liver-01-p": {
    label: "問題演習（血管 a〜d・食後1時間）",
    abcd: { a: [125, 31], b: [180, 25], c: [118, 21], d: [118, 28] },
    // 実際の血管：b＝肝門脈、a＝肝静脈、d＝腎動脈、c＝腎静脈
    map: { portal: "b", hepatic: "a", renalA: "d", renalV: "c" },
  },
};

export const PRESETS = ["glucose-01-p", "glucose-02", "glucose-02-p", "liver-01", "liver-01-p"];
const PRESET_INFO = {
  "glucose-01-p": { scene: "meal", title: "問題演習の条件：人P・Q・R の測定値（記号）とモデルの3人（線）を比べる" },
  "glucose-02": { scene: "exercise", title: "授業用の問題の条件：空腹で60分間の運動" },
  "glucose-02-p": { scene: "fasting", title: "問題演習の条件：夕食の3時間後から36時間の絶食" },
  "liver-01": { scene: "vessels", data: "liver-01", title: "授業用の問題の条件：肝門脈と肝静脈のグルコース濃度" },
  "liver-01-p": { scene: "vessels", data: "liver-01-p", title: "問題演習の条件：血管 a〜d のグルコースと尿素" },
};

export default {
  mount(root, { preset } = {}) {
    const { ctx, W, H } = createCanvas(root, 760, 490, "血糖濃度とホルモン量のグラフ、およびすい臓・肝臓・筋肉・腎臓のはたらき");
    const info = PRESET_INFO[preset] || null;
    const st = {
      scene: info ? info.scene : "meal",
      cond: "healthy",
      inject: false,
      t: 0,
      playing: false,
      started: false,
      vdata: info && info.data ? info.data : "liver-01",
      vtime: "fed",
      names: false,
      title: info ? info.title : "",
      points: preset === "glucose-01-p",
    };
    const cache = {};
    const dataFor = (k, inj) => (cache[k + inj] ||= simulate(CONDITIONS[k], { inject: inj }));

    const ui = controls(root);
    select(ui, {
      label: "場面",
      value: st.scene,
      options: [
        { value: "meal", label: "食後の変化（健康な人と糖尿病）" },
        { value: "exercise", label: "空腹で60分間運動する" },
        { value: "fasting", label: "36時間絶食する" },
        { value: "vessels", label: "肝臓・腎臓を通る血液" },
      ],
      onChange: (v) => {
        st.scene = v;
        resetTime();
        layout();
      },
    });
    const condSel = select(ui, {
      label: "注目する人",
      value: st.cond,
      options: Object.entries(CONDITIONS).map(([value, c]) => ({ value, label: c.label })),
      onChange: (v) => ((st.cond = v), resetTime()),
    });
    const injSel = select(ui, {
      label: "インスリンの注射",
      value: "no",
      options: [
        { value: "no", label: "しない" },
        { value: "yes", label: "食事の直前に注射する" },
      ],
      onChange: (v) => ((st.inject = v === "yes"), resetTime()),
    });
    const dataSel = select(ui, {
      label: "測定値",
      value: st.vdata,
      options: Object.entries(VESSELS).map(([value, v]) => ({ value, label: v.label })),
      onChange: (v) => ((st.vdata = v), layout()),
    });
    const timeSel = select(ui, {
      label: "時期",
      value: st.vtime,
      options: Object.entries(VESSELS["liver-01"].times).map(([value, v]) => ({ value, label: v.label })),
      onChange: (v) => ((st.vtime = v), draw()),
    });
    const nameSel = select(ui, {
      label: "血管の名前",
      value: "no",
      options: [
        { value: "no", label: "記号だけ（考えてから表示）" },
        { value: "yes", label: "名前を表示する" },
      ],
      onChange: (v) => ((st.names = v === "yes"), draw()),
    });
    const ui2 = controls(root);
    const time = slider(ui2, {
      label: "時間",
      min: 0,
      max: TMAX,
      step: 1,
      value: 0,
      format: (v) => `${v} ${st.scene === "fasting" ? "時間" : "分"}`,
      onInput: (v) => {
        st.t = v;
        st.playing = false;
        label();
      },
    });
    const pb = button(
      ui2,
      "▶ スタート",
      () => {
        if (st.t >= tmax()) st.t = 0;
        st.playing = !st.playing;
        st.started = true;
        label();
      },
      false,
    );
    const label = () => (pb.textContent = !st.started ? "▶ スタート" : st.playing ? "⏸ 一時停止" : "▶ 再開");
    note(
      root,
      "血糖濃度が上がると、すい臓のランゲルハンス島の<strong>B細胞</strong>から<strong>インスリン</strong>が血液中に分泌され、細胞へのグルコースの取りこみと肝臓でのグリコーゲンの合成が進む。下がると、<strong>A細胞</strong>からの<strong>グルカゴン</strong>、副腎髄質からの<strong>アドレナリン</strong>（どちらもグリコーゲンの分解）、副腎皮質からの<strong>糖質コルチコイド</strong>（タンパク質からグルコースをつくる）が血糖濃度を上げる。<strong>1型糖尿病</strong>はB細胞が破壊されてインスリンがほとんど出ない。<strong>2型糖尿病</strong>は標的細胞がインスリンに反応しにくい（インスリンは出るが遅れて多くなる）。血糖濃度が約170 mg/100 mL を超えると細尿管で再吸収しきれず尿中にグルコースが出る。数値は説明用のモデル。",
    );

    function tmax() {
      return st.scene === "meal" ? TMAX : SCENES[st.scene] ? SCENES[st.scene].tmax : 0;
    }
    function resetTime() {
      st.t = 0;
      st.playing = false;
      st.started = false;
      time.value = 0;
      label();
    }
    function show(el, on) {
      el.parentNode.hidden = !on;
    }
    function layout() {
      const s = st.scene;
      show(condSel, s === "meal");
      show(injSel, s === "meal");
      show(dataSel, s === "vessels");
      show(timeSel, s === "vessels" && st.vdata === "liver-01");
      show(nameSel, s === "vessels" && st.vdata === "liver-01-p");
      ui2.hidden = s === "vessels";
      time.input.max = tmax();
      time.input.step = s === "fasting" ? 0.5 : 1;
      time.value = Math.min(st.t, tmax());
      draw();
    }

    const anim = loop(
      root,
      (dt) => {
        if (st.playing) {
          const speed = st.scene === "meal" ? 20 : st.scene === "exercise" ? 6 : 3.6;
          st.t = Math.min(tmax(), st.t + dt * speed);
          if (st.t >= tmax()) {
            st.playing = false;
            label();
          }
          time.value = Math.round(st.t * 2) / 2;
        }
        draw();
      },
      { player: false },
    );

    function at(series, t) {
      return series[clamp(Math.round(t / 2), 0, series.length - 1)];
    }

    function panel(x, y, w, h, fill, title) {
      roundRect(ctx, x, y, w, h, 10);
      ctx.fillStyle = fill;
      ctx.fill();
      if (title) text(ctx, title, x + 10, y + 19, { size: 13, bold: true });
    }
    function dot(x, y, r, color, alpha, label) {
      ctx.globalAlpha = 0.2 + 0.8 * clamp(alpha, 0, 1);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      text(ctx, label, x, y + 5, { size: 13, align: "center", color: "#fff", bold: true });
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      if (st.title) text(ctx, st.title, 14, 20, { size: 13, bold: true, color: COLORS.purple });
      if (st.scene === "meal") drawMeal();
      else if (st.scene === "vessels") drawVessels();
      else drawScene();
    }

    // ---------- 食後 ----------
    function drawMeal() {
      const t = Math.min(st.t, TMAX);
      const series = dataFor(st.cond, st.inject);
      const now = at(series, t);
      const box1 = { x: 64, y: 52, w: 370, h: 190 };
      const g = axes(ctx, box1, {
        xMin: 0,
        xMax: TMAX,
        yMin: 0,
        yMax: 300,
        yLabel: "血糖濃度（mg/100 mL）",
        xTicks: [],
        yTicks: [0, 100, 200, 300],
      });
      ctx.fillStyle = "rgba(224,138,30,0.08)";
      ctx.fillRect(box1.x, g.py(300), box1.w, g.py(KIDNEY) - g.py(300));
      ctx.strokeStyle = COLORS.orange;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(box1.x, g.py(KIDNEY));
      ctx.lineTo(box1.x + box1.w, g.py(KIDNEY));
      ctx.stroke();
      ctx.setLineDash([]);
      text(ctx, `${KIDNEY} より上：尿中にグルコースが出る`, box1.x + box1.w - 4, g.py(300) + 16, {
        size: 12,
        align: "right",
        color: COLORS.orange,
      });
      // 3人のモデル（注目する人以外は細い点線）
      for (const k of Object.keys(CONDITIONS)) {
        if (k === st.cond) continue;
        const d = dataFor(k, false);
        plotLine(
          ctx,
          d.map((p) => [p.t, p.G]),
          g.px,
          g.py,
          { color: PERSON_COLOR[k], width: 1.5, dash: [5, 4] },
        );
      }
      plotLine(
        ctx,
        series.map((d) => [d.t, d.G]),
        g.px,
        g.py,
        { color: COLORS.line, width: 2.5 },
      );
      plotLine(
        ctx,
        series.filter((d) => d.t <= t).map((d) => [d.t, d.G]),
        g.px,
        g.py,
        { color: PERSON_COLOR[st.cond], width: 3.5 },
      );
      // 線の名前（右端）
      const ends = Object.keys(CONDITIONS)
        .map((k) => ({ k, y: g.py(at(dataFor(k, k === st.cond && st.inject), TMAX).G) }))
        .sort((p, q) => p.y - q.y);
      ends.forEach((e, i) => {
        if (i && e.y - ends[i - 1].y < 15) e.y = ends[i - 1].y + 15;
        const lab = CONDITIONS[e.k].short + (e.k === st.cond && st.inject ? "＋注射" : "");
        text(ctx, lab, box1.x + box1.w + 4, e.y + 4, { size: 12, bold: e.k === st.cond, color: PERSON_COLOR[e.k] });
      });
      const shapes = { 人P: "●", 人Q: "■", 人R: "▲" };
      if (st.points) {
        // 問題演習の表の値
        const P = { 人P: [95, 150, 125, 100], 人Q: [110, 200, 230, 190], 人R: [130, 230, 260, 220] };
        for (const [name, vals] of Object.entries(P))
          [0, 30, 60, 120].forEach((tm, i) => text(ctx, shapes[name], g.px(tm), g.py(vals[i]) + 5, { size: 13, align: "center" }));
        text(ctx, "表の値：● 人P　■ 人Q　▲ 人R", box1.x + box1.w, box1.y - 8, { size: 12, bold: true, align: "right" });
      }
      text(ctx, `${Math.round(now.G)}`, g.px(t) + (t > TMAX - 40 ? -6 : 6), g.py(now.G) - 8, {
        size: 13,
        bold: true,
        color: PERSON_COLOR[st.cond],
        align: t > TMAX - 40 ? "right" : "left",
      });

      // ホルモン
      const box2 = { x: 64, y: 290, w: 370, h: 120 };
      const yMax = 12;
      const h = axes(ctx, box2, {
        xMin: 0,
        xMax: TMAX,
        yMin: 0,
        yMax,
        xLabel: "食後の時間（分）",
        yLabel: "ホルモン（インスリンは健康な人の空腹時＝1）",
        xTicks: [0, 30, 60, 120, 180, 240],
        yTicks: [0, 4, 8, 12],
      });
      if (st.points) {
        const P = { 人P: [1, 6, 4, 1.5], 人Q: [2, 5, 10, 9], 人R: [0.3, 0.4, 0.4, 0.3] };
        for (const [name, vals] of Object.entries(P))
          [0, 30, 60, 120].forEach((tm, i) => text(ctx, shapes[name], h.px(tm), h.py(vals[i]) + 5, { size: 13, align: "center" }));
      }
      const upto = series.filter((d) => d.t <= t);
      plotLine(
        ctx,
        upto.map((d) => [d.t, Math.min(d.I / I0, yMax)]),
        h.px,
        h.py,
        { color: COLORS.blue, width: 2.5 },
      );
      plotLine(
        ctx,
        upto.map((d) => [d.t, Math.min(d.Gn * 2, yMax)]),
        h.px,
        h.py,
        { color: COLORS.green, width: 2.5 },
      );
      text(ctx, "インスリン", box2.x + box2.w - 150, box2.y + 12, { size: 12, color: COLORS.blue, bold: true });
      text(ctx, "グルカゴン", box2.x + box2.w - 70, box2.y + 12, { size: 12, color: COLORS.green, bold: true });
      for (const b of [box1, box2]) {
        ctx.strokeStyle = COLORS.purple;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(g.px(t), b.y);
        ctx.lineTo(g.px(t), b.y + b.h);
        ctx.stroke();
      }

      // 右：器官のはたらき
      const x0 = 500;
      const c = CONDITIONS[st.cond];
      const ins = clamp(now.own / I0 / 5, 0, 1);
      const glu = clamp(now.Gn / 2, 0, 1);
      const eff = c.S * (now.I / I0);
      panel(x0, 34, 250, 98, "#fbefe6", "すい臓（ランゲルハンス島）");
      dot(x0 + 30, 72, 15, COLORS.blue, st.cond === "type1" ? 0 : ins, "B");
      dot(x0 + 140, 72, 15, COLORS.green, glu, "A");
      text(ctx, "インスリン", x0 + 50, 77, { size: 12, color: COLORS.blue });
      text(ctx, "グルカゴン", x0 + 160, 77, { size: 12, color: COLORS.green });
      if (st.cond === "type1") text(ctx, "B細胞が破壊されている", x0 + 10, 104, { size: 12, color: COLORS.red, bold: true });
      text(ctx, `分泌されたインスリン ${(now.own / I0).toFixed(1)}`, x0 + 10, 122, { size: 12, color: COLORS.blue });
      if (st.inject && t < 200) text(ctx, "＋注射した分", x0 + 170, 122, { size: 12, color: COLORS.purple, bold: true });

      panel(x0, 142, 250, 92, "#f4e6e6", "肝臓");
      text(ctx, "グルコース", x0 + 12, 192, { size: 12 });
      text(ctx, "グリコーゲン", x0 + 168, 192, { size: 12 });
      const store = clamp((eff - 1) / 4, 0, 1);
      if (store > 0.03) arrow(ctx, x0 + 84, 176, x0 + 162, 176, { color: COLORS.blue, width: 1 + 5 * store });
      if (glu > 0.1) arrow(ctx, x0 + 162, 206, x0 + 84, 206, { color: COLORS.green, width: 1 + 4 * glu });
      text(ctx, "合成（インスリン）", x0 + 123, 168, { size: 12, align: "center", color: COLORS.blue });
      text(ctx, "分解（グルカゴン）", x0 + 123, 226, { size: 12, align: "center", color: COLORS.green });

      panel(x0, 244, 250, 64, "#eaf1f8", "筋肉などの細胞");
      const take = eff * (c.S < 0.5 ? 0.35 : 1);
      text(ctx, `グルコースの取りこみ：${take > 3 ? "多い" : take > 1.3 ? "ふつう" : "少ない"}`, x0 + 10, 299, { size: 12 });
      if (c.S < 0.5) text(ctx, "インスリンを受け取っても反応しにくい", x0 + 10, 281, { size: 12, color: COLORS.orange, bold: true });

      panel(x0, 318, 250, 56, now.urine ? "#fdf0dd" : "#f1f4f2", "腎臓");
      text(ctx, now.urine ? "再吸収しきれず尿中にグルコースが出る" : "原尿中のグルコースはすべて再吸収", x0 + 10, 362, {
        size: 12,
        color: now.urine ? COLORS.orange : COLORS.muted,
        bold: now.urine,
      });
      panel(x0, 384, 250, 96, "#f3eef8", "血糖濃度を上げるホルモン");
      text(ctx, "グルカゴン（すい臓 A細胞）", x0 + 10, 422, { size: 12 });
      text(ctx, "アドレナリン（副腎髄質）", x0 + 10, 439, { size: 12 });
      text(ctx, "糖質コルチコイド（副腎皮質）", x0 + 10, 456, { size: 12 });
      text(ctx, "下げるのはインスリンだけ", x0 + 10, 473, { size: 12, color: COLORS.blue });
    }

    // ---------- 運動・絶食 ----------
    function drawScene() {
      const sc = SCENES[st.scene];
      const t = Math.min(st.t, sc.tmax);
      const box = { x: 64, y: 52, w: 370, h: 340 };
      const { px, py } = axes(ctx, box, {
        xMin: 0,
        xMax: sc.tmax,
        yMin: 0,
        yMax: 220,
        xLabel: st.scene === "exercise" ? "運動を始めてからの時間（分）" : "絶食を始めてからの時間（時間）",
        yLabel: `${st.scene === "exercise" ? "運動前" : "開始時"}を100とした相対値`,
        xTicks: sc.ticks,
        yTicks: [0, 50, 100, 150, 200],
      });
      ctx.strokeStyle = COLORS.muted;
      ctx.setLineDash([3, 4]);
      ctx.beginPath();
      ctx.moveTo(box.x, py(100));
      ctx.lineTo(box.x + box.w, py(100));
      ctx.stroke();
      ctx.setLineDash([]);
      const val = (k, x) => interp(sc.points, sc.series[k], x);
      const labels = [];
      for (const k of Object.keys(sc.series)) {
        const style = SERIES_STYLE[k];
        const pts = [];
        for (let x = 0; x <= t + 1e-9; x += sc.tmax / 120) pts.push([x, val(k, x)]);
        pts.push([t, val(k, t)]);
        plotLine(ctx, pts, px, py, { color: style.color, width: 3 });
        sc.points.forEach((p, i) => {
          ctx.fillStyle = style.color;
          ctx.beginPath();
          ctx.arc(px(p), py(sc.series[k][i]), 4, 0, Math.PI * 2);
          ctx.fill();
        });
        labels.push({ k, y: py(val(k, t)), v: val(k, t) });
      }
      labels.sort((p, q) => p.y - q.y);
      labels.forEach((l, i) => {
        if (i && l.y - labels[i - 1].y < 16) l.y = labels[i - 1].y + 16;
        const s = SERIES_STYLE[l.k];
        const str = `${s.label} ${Math.round(l.v)}`;
        const lx = Math.min(px(t) + 6, box.x + box.w - 140);
        ctx.fillStyle = "rgba(255,255,255,0.85)";
        ctx.fillRect(lx - 2, l.y - 17, str.length * 12.5, 17);
        text(ctx, str, lx, l.y - 4, {
          size: 12,
          bold: true,
          color: s.color,
        });
      });
      ctx.strokeStyle = COLORS.purple;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(px(t), box.y);
      ctx.lineTo(px(t), box.y + box.h);
      ctx.stroke();
      text(ctx, "●：表の測定値", box.x + 8, box.y + box.h - 8, { size: 12, color: COLORS.muted });

      // 右：しくみ
      const x0 = 470;
      const u = t / sc.tmax;
      const gn = val("Gn", t) / 100;
      const ins = val("I", t) / 100;
      panel(x0, 34, 280, 40, "#f3eef8", "");
      text(ctx, "間脳の視床下部：血糖濃度の低下を感知", x0 + 10, 59, { size: 12, bold: true, color: COLORS.purple });
      const sym = clamp((1 - val("G", t) / 100) * 12, 0, 1);
      arrow(ctx, x0 + 60, 76, x0 + 60, 120, { color: COLORS.red, width: 1 + 3 * sym });
      arrow(ctx, x0 + 200, 76, x0 + 200, 120, { color: COLORS.red, width: 1 + 3 * sym });
      text(ctx, "交感神経", x0 + 106, 102, { size: 12, color: COLORS.red, bold: true });
      panel(x0, 124, 136, 100, "#fbefe6", "すい臓");
      dot(x0 + 28, 160, 14, COLORS.green, gn - 1, "A");
      dot(x0 + 28, 196, 14, COLORS.blue, ins - 0.2, "B");
      text(ctx, "グルカゴン↑", x0 + 48, 165, { size: 12, color: COLORS.green, bold: true });
      text(ctx, "インスリン↓", x0 + 48, 201, { size: 12, color: COLORS.blue });
      panel(x0 + 144, 124, 136, 100, "#f6efe1", "副腎");
      const adr = st.scene === "exercise" ? 0.3 + 0.7 * u : 0.3 + 0.4 * u;
      const cort = st.scene === "fasting" ? clamp((u - 0.2) * 1.4, 0, 1) : 0.15;
      text(ctx, "髄質：アドレナリン", x0 + 152, 162, { size: 12, color: COLORS.orange, bold: adr > 0.5 });
      text(ctx, "皮質：糖質", x0 + 152, 184, { size: 12, color: COLORS.purple, bold: cort > 0.4 });
      text(ctx, "　コルチコイド", x0 + 152, 200, { size: 12, color: COLORS.purple, bold: cort > 0.4 });
      if (st.scene === "fasting") text(ctx, "←脳下垂体前葉の刺激", x0 + 152, 218, { size: 12, color: COLORS.muted });
      const gly = st.scene === "fasting" ? val("Gly", t) : 100 - 25 * u;
      panel(x0, 234, 280, 112, "#f4e6e6", "肝臓");
      text(ctx, `グリコーゲン ${st.scene === "fasting" ? Math.round(gly) : "（少しずつ減る）"}`, x0 + 60, 253, {
        size: 12,
        color: COLORS.purple,
      });
      ctx.fillStyle = "rgba(123,75,179,0.25)";
      ctx.fillRect(x0 + 12, 262, 120 * (gly / 100), 14);
      ctx.strokeStyle = COLORS.purple;
      ctx.lineWidth = 1;
      ctx.strokeRect(x0 + 12, 262, 120, 14);
      arrow(ctx, x0 + 140, 270, x0 + 196, 270, { color: COLORS.green, width: 1 + 4 * clamp(gn - 1, 0, 1) * (gly / 100 + 0.2) });
      text(ctx, "分解", x0 + 200, 266, { size: 12, color: COLORS.green, bold: true });
      text(ctx, "→グルコース", x0 + 200, 282, { size: 12, color: COLORS.green });
      text(ctx, "（グルカゴン・アドレナリン）", x0 + 12, 300, { size: 12, color: COLORS.green });
      arrow(ctx, x0 + 140, 320, x0 + 196, 320, { color: COLORS.purple, width: 1 + 5 * cort });
      text(ctx, "タンパク質など", x0 + 12, 324, { size: 12, color: COLORS.purple });
      text(ctx, "→グルコース", x0 + 200, 324, { size: 12, color: COLORS.purple });
      text(ctx, "（糖質コルチコイド）", x0 + 12, 341, { size: 12, color: COLORS.purple });
      panel(x0, 356, 280, 106, "#eaf1f8", "");
      const gv = val("G", t);
      text(ctx, `血糖濃度 ${Math.round(gv)}（大きくは下がらない）`, x0 + 10, 377, { size: 13, bold: true, color: COLORS.red });
      if (st.scene === "exercise") {
        text(ctx, "筋肉：グルコースを取りこんで呼吸に使う", x0 + 10, 398, { size: 12 });
        text(ctx, "→ 使った分を肝臓が出すので下がりにくい", x0 + 10, 415, { size: 12 });
        text(ctx, "インスリンは減る（運動中の筋肉は", x0 + 10, 436, { size: 12, color: COLORS.blue });
        text(ctx, "　インスリンが少なくても取りこむ）", x0 + 10, 452, { size: 12, color: COLORS.blue });
      } else {
        text(ctx, "脳などはグルコースを使い続ける", x0 + 10, 398, { size: 12 });
        if (gly > 40) text(ctx, "初め：おもにグリコーゲンの分解で補う", x0 + 10, 416, { size: 12, bold: true });
        else {
          text(ctx, "グリコーゲンが減ると、糖質コルチコイド", x0 + 10, 416, { size: 12, bold: true });
          text(ctx, "でタンパク質などからグルコースをつくる", x0 + 10, 432, { size: 12, bold: true });
        }
        text(ctx, "ホルモンは血液へ（すい液はすい管へ）", x0 + 10, 452, { size: 12, color: COLORS.muted });
      }
    }

    // ---------- 肝臓・腎臓を通る血液 ----------
    function vesselBox(x, y, name, glu, urea, color) {
      roundRect(ctx, x - 64, y - 26, 128, urea !== undefined ? 56 : 42, 8);
      ctx.fillStyle = "#ffffff";
      ctx.fill();
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.5;
      ctx.stroke();
      text(ctx, name, x, y - 8, { size: 13, bold: true, align: "center", color });
      text(ctx, `グルコース ${glu}`, x, y + 10, { size: 12, align: "center" });
      if (urea !== undefined) text(ctx, `尿素 ${urea}`, x, y + 25, { size: 12, align: "center", color: COLORS.green });
    }
    function drawVessels() {
      const V = VESSELS[st.vdata];
      const prac = st.vdata === "liver-01-p";
      const organ = (x, y, w, h, fill, name) => {
        roundRect(ctx, x, y, w, h, 14);
        ctx.fillStyle = fill;
        ctx.fill();
        text(ctx, name, x + w / 2, y + 22, { size: 14, bold: true, align: "center" });
      };
      const RED = COLORS.red,
        BLUE = COLORS.blue,
        GOLD = "#b07d12";
      const vessel = (pts, color, label, lx, ly) => {
        ctx.strokeStyle = color;
        ctx.lineWidth = 8;
        ctx.lineJoin = "round";
        ctx.globalAlpha = 0.4;
        ctx.beginPath();
        pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
        ctx.stroke();
        ctx.globalAlpha = 1;
        const [x1, y1] = pts[pts.length - 2];
        const [x2, y2] = pts[pts.length - 1];
        const u = Math.hypot(x2 - x1, y2 - y1) > 100 ? 0.5 : 0.2;
        arrow(ctx, x1 + (x2 - x1) * (u - 0.15), y1 + (y2 - y1) * (u - 0.15), x1 + (x2 - x1) * (u + 0.1), y1 + (y2 - y1) * (u + 0.1), {
          color,
          width: 3,
          head: 12,
        });
        if (label) text(ctx, label, lx, ly, { size: 12, color, bold: true });
      };
      organ(20, 170, 100, 100, "#fde4d4", "心臓");
      organ(330, 36, 200, 88, "#f4d6d0", "肝臓");
      organ(330, 212, 200, 44, "#fbefd5", "小腸など");
      organ(590, 280, 140, 84, "#e8e0f2", "腎臓");
      organ(610, 404, 100, 40, "#fff6c9", "ぼうこう");
      vessel(
        [
          [330, 58],
          [70, 58],
          [70, 170],
        ],
        BLUE,
        prac ? "" : "肝静脈",
        76,
        150,
      );
      vessel(
        [
          [120, 200],
          [290, 200],
          [290, 100],
          [330, 100],
        ],
        RED,
        "肝動脈",
        214,
        194,
      );
      vessel(
        [
          [430, 212],
          [430, 124],
        ],
        GOLD,
        "",
        0,
        0,
      );
      vessel(
        [
          [120, 245],
          [160, 245],
          [160, 300],
          [590, 300],
        ],
        RED,
        prac ? "" : "腎動脈",
        170,
        292,
      );
      vessel(
        [
          [590, 345],
          [70, 345],
          [70, 270],
        ],
        BLUE,
        prac ? "" : "腎静脈",
        170,
        337,
      );
      ctx.strokeStyle = "#c9a400";
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(660, 364);
      ctx.lineTo(660, 404);
      ctx.stroke();
      text(ctx, "尿（尿素を排出）", 652, 390, { size: 12, color: "#8a6d00", align: "right" });
      text(ctx, "吸収した栄養分", 540, 240, { size: 12, color: GOLD });

      if (!prac) {
        const tm = V.times[st.vtime];
        vesselBox(430, 170, "肝門脈（入る）", tm.portal, undefined, GOLD);
        vesselBox(200, 62, "肝静脈（出る）", tm.hepatic, undefined, BLUE);
        const diff = tm.hepatic - tm.portal;
        const fed = diff < 0;
        text(ctx, `出る − 入る ＝ ${diff > 0 ? "＋" : "−"}${Math.abs(diff)}`, 430, 84, {
          size: 13,
          bold: true,
          align: "center",
          color: fed ? COLORS.blue : COLORS.green,
        });
        text(ctx, fed ? "グルコース→グリコーゲン" : "グリコーゲン→グルコース", 430, 106, { size: 12, align: "center" });
        const lines = fed
          ? ["食後：血糖濃度が上がる → すい臓の B細胞からインスリン", "→ 肝臓がグルコースを取りこみ、グリコーゲンを合成してたくわえる"]
          : ["空腹時：A細胞からグルカゴン、副腎髄質からアドレナリン", "→ 肝臓がグリコーゲンを分解し、グルコースを血液中に出す"];
        text(ctx, lines[0], 14, 410, { size: 13, bold: true, color: fed ? COLORS.blue : COLORS.green });
        text(ctx, lines[1], 14, 430, { size: 13, color: fed ? COLORS.blue : COLORS.green });
        text(ctx, "肝臓のおもなはたらき：血糖濃度の調節・尿素の合成・解毒・胆汁の生成", 14, 462, { size: 12, color: COLORS.muted });
        text(ctx, "肝門脈：消化管で吸収した栄養分を含む血液を肝臓へ運ぶ", 14, 480, { size: 12, color: GOLD });
      } else {
        const m = V.map;
        const nm = (key, name) => (st.names ? `${m[key]}（${name}）` : `血管 ${m[key]}`);
        const v = (key) => V.abcd[m[key]];
        vesselBox(430, 170, nm("portal", "肝門脈"), v("portal")[0], v("portal")[1], GOLD);
        vesselBox(200, 62, nm("hepatic", "肝静脈"), v("hepatic")[0], v("hepatic")[1], BLUE);
        vesselBox(300, 300, nm("renalA", "腎動脈"), v("renalA")[0], v("renalA")[1], RED);
        vesselBox(470, 345, nm("renalV", "腎静脈"), v("renalV")[0], v("renalV")[1], BLUE);
        text(ctx, "肝臓でアンモニア→尿素", 430, 84, { size: 12, align: "center", color: COLORS.green });
        text(ctx, "グルコース→グリコーゲン", 430, 104, { size: 12, align: "center", color: COLORS.blue });
        text(ctx, "考え方（食後1時間）", 14, 404, { size: 13, bold: true });
        text(ctx, "・肝臓はグルコースを取りこむ（インスリン）→ 肝臓に入る血液のほうがグルコースが多い", 14, 424, { size: 12 });
        text(ctx, "・肝臓でアンモニアから尿素がつくられる → 肝臓から出る血液のほうが尿素が多い", 14, 444, {
          size: 12,
          color: COLORS.green,
        });
        text(ctx, "・腎臓で尿素がこし出されて尿へ → 腎臓から出る血液のほうが尿素が少ない", 14, 464, { size: 12, color: COLORS.green });
      }
    }

    layout();
    return { destroy: () => anim.stop() };
  },
};
