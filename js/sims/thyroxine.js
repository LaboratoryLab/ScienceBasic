// チロキシンの分泌調節（負のフィードバック）：処理を組み合わせたときの時間の変化と、群どうしの比較
import { createCanvas, controls, select, button, note, loop, text, axes, plotLine, arrow, roundRect, clamp, COLORS } from "./lib.js";

export const START = 5; // 処理を始める日
export const RESTORE = 22; // ヨウ素を十分に含む餌にもどす日
export const DAYS = 40;

// 処理の選択肢
const OPTIONS = {
  thyroid: {
    label: "甲状腺",
    items: {
      normal: "正常",
      removed: "除去する",
      low: "はたらきが低下",
      hyper: "はたらきが亢進（多く分泌し続ける）",
      iodine: "ヨウ素をほとんど含まない餌",
      restore: `ヨウ素不足の餌 → ${RESTORE}日目から十分な餌`,
    },
  },
  pit: { label: "脳下垂体前葉", items: { normal: "正常", removed: "除去する（はたらかない）" } },
  hypo: { label: "視床下部", items: { normal: "正常", low: "はたらきが低下" } },
  inject: { label: "毎日の注射", items: { none: "なし", t4: "チロキシンを注射", tsh: "TSH を注射" } },
  temp: { label: "飼育温度", items: { warm: "25 ℃", cold: "5 ℃（寒冷）" } },
};
const NORMAL = { thyroid: "normal", pit: "normal", hypo: "normal", inject: "none", temp: "warm" };

// 正常を1とした相対量。TRH・TSH はチロキシンが多いほど分泌が抑えられる（負のフィードバック）
export function simulate(cond, days = DAYS, dt = 0.05) {
  const c = { ...NORMAL, ...cond };
  let trh = 1,
    tshOwn = 1,
    t4own = 1,
    size = 1;
  const out = [];
  for (let d = 0; d <= days + 1e-9; d += dt) {
    const on = d >= START;
    const cold = on && c.temp === "cold" ? 1.6 : 1;
    const hyp = on && c.hypo === "low" ? 0.3 : 1;
    const pit = !(on && c.pit === "removed");
    const injT4 = on && c.inject === "t4" ? 1.2 : 0;
    const injTSH = on && c.inject === "tsh" ? 2.5 : 0;
    const T4 = t4own + injT4;
    const trhT = (hyp * 2 * cold) / (1 + T4);
    const x = pit ? (2 * trh) / (1 + T4) : 0;
    const tshT = (5 * x) / (4 + x);
    trh += ((trhT - trh) / 0.5) * dt;
    tshOwn += ((tshT - tshOwn) / 1) * dt;
    const tsh = tshOwn + injTSH;
    let th = on ? c.thyroid : "normal";
    if (th === "restore") th = d >= RESTORE ? "normal" : "iodine";
    const sec = { normal: tsh, removed: 0, low: 0.25 * tsh, iodine: 0.2 * tsh, hyper: 3 }[th];
    t4own += ((sec - t4own) / 3) * dt;
    const sizeT = th === "removed" ? 0 : th === "hyper" ? 1.6 : Math.pow(tsh, 1.3);
    size += ((sizeT - size) / 5) * dt;
    const T = t4own + injT4;
    const coldOn = cold > 1;
    const m = Math.min(T, 1);
    const o2 = 72 + 28 * T + (coldOn ? 18 + 13 * m : 0);
    const temp = 37.5 + 0.25 * clamp(T - 1, 0, 2) - (coldOn ? 0.3 + 2.7 * (1 - m) : 0.8 * (1 - m));
    const hr = clamp(100 * (0.7 + 0.3 * T), 50, 200);
    out.push({ d, trh, tsh, t4: T, t4own, injT4, size, o2, temp, hr, removed: th === "removed" });
  }
  return out;
}

// 群を比べるときの一覧（問題の条件）
const GROUPS = {
  default: [
    ["正常", {}],
    ["甲状腺を除去", { thyroid: "removed" }],
    ["チロキシンを毎日注射", { inject: "t4" }],
    ["脳下垂体を除去", { pit: "removed" }],
    ["寒い環境（5 ℃）", { temp: "cold" }],
  ],
  "thyroxine-01": [
    ["正常なラット", {}],
    ["実験1：甲状腺を除去", { thyroid: "removed" }],
    ["実験2：チロキシンを毎日注射", { inject: "t4" }],
    ["実験3：脳下垂体を除去", { pit: "removed" }],
  ],
  "thyroxine-01-p": [
    ["正常なラット", {}],
    ["甲状腺のはたらきが低下", { thyroid: "low" }],
    ["脳下垂体前葉のはたらきが低下", { pit: "removed" }],
    ["視床下部のはたらきが低下", { hypo: "low" }],
    ["甲状腺のはたらきが亢進", { thyroid: "hyper" }],
    ["前葉が低下＋TSH を毎日注射", { pit: "removed", inject: "tsh" }],
  ],
  "metabolism-01": [
    ["A 何もしない", {}],
    ["B 甲状腺を除去", { thyroid: "removed" }],
    ["C 除去＋チロキシン注射", { thyroid: "removed", inject: "t4" }],
    ["D ヨウ素不足の餌", { thyroid: "iodine" }],
    ["D のあと十分な餌にもどす", { thyroid: "restore" }],
  ],
  "metabolism-01-p": [
    ["A 25 ℃で飼育", {}],
    ["B 5 ℃で飼育", { temp: "cold" }],
    ["C 甲状腺を除去＋5 ℃", { thyroid: "removed", temp: "cold" }],
  ],
};
// 問題の表の値（ある場合だけ、比べる表に並べて示す）
const TABLE = {
  "thyroxine-01-p": {
    cols: ["trh", "tsh", "t4"],
    rows: { 1: ["高い", "高い", "低い"], 2: ["高い", "低い", "低い"], 4: ["低い", "低い", "高い"] },
    names: { 1: "ラットA", 2: "ラットB", 4: "ラットC" },
  },
  "metabolism-01": { cols: ["o2", "size"], rows: { 0: [100, 100], 1: [72, "－"], 2: [104, "－"], 3: [78, 230] } },
  "metabolism-01-p": {
    cols: ["tsh", "t4", "o2", "temp"],
    rows: { 0: [100, 100, 100, 37.5], 1: [170, 150, 145, 37.2], 2: [320, "ほぼ0", 90, 34.5] },
  },
};

export const PRESETS = ["thyroxine-01", "thyroxine-01-p", "metabolism-01", "metabolism-01-p"];
const PRESET_TITLE = {
  "thyroxine-01": "授業用の問題の条件：実験1〜3 と正常なラットを比べる",
  "thyroxine-01-p": "問題演習の条件：異常が1か所だけあるラット A〜C",
  "metabolism-01": "授業用の問題の条件：群 A〜D（3週間飼育）",
  "metabolism-01-p": "問題演習の条件：群 A〜C（2週間飼育）",
};

const C = { trh: COLORS.blue, tsh: COLORS.purple, t4: COLORS.orange, o2: COLORS.green };

export default {
  mount(root, { preset } = {}) {
    const { ctx, W, H } = createCanvas(root, 760, 470, "視床下部・脳下垂体・甲状腺のホルモンの流れと、ホルモン量・酸素消費量の変化");
    const st = {
      view: PRESET_TITLE[preset] ? "compare" : "time",
      cond: { ...NORMAL },
      day: 0,
      groups: GROUPS[preset] || GROUPS.default,
      table: TABLE[preset] || null,
      title: PRESET_TITLE[preset] || "",
      group: 1,
    };
    st.data = simulate(st.cond);
    const ui = controls(root);
    select(ui, {
      label: "見かた",
      value: st.view,
      options: [
        { value: "time", label: "処理をして日数を追う" },
        { value: "compare", label: "群を並べて比べる" },
      ],
      onChange: (v) => ((st.view = v), layout()),
    });
    const groupSel = select(ui, {
      label: "日数を追う群",
      value: "",
      options: [{ value: "", label: "（自分で組み合わせる）" }, ...st.groups.map(([l], i) => ({ value: String(i), label: l }))],
      onChange: (v) => {
        if (v === "") return;
        st.cond = { ...NORMAL, ...st.groups[Number(v)][1] };
        for (const k of Object.keys(sels)) sels[k].value = st.cond[k];
        rerun();
      },
    });
    const ui2 = controls(root);
    const sels = {};
    for (const [k, o] of Object.entries(OPTIONS)) {
      sels[k] = select(ui2, {
        label: o.label,
        value: st.cond[k],
        options: Object.entries(o.items).map(([value, label]) => ({ value, label })),
        onChange: (v) => {
          st.cond[k] = v;
          groupSel.value = "";
          rerun();
        },
      });
    }
    button(ui2, "はじめから", () => (st.day = 0), false);
    note(
      root,
      "視床下部の<strong>甲状腺刺激ホルモン放出ホルモン（TRH）</strong>→脳下垂体前葉の<strong>甲状腺刺激ホルモン（TSH）</strong>→甲状腺の<strong>チロキシン</strong>の順に分泌が促される。チロキシンが増えると視床下部と脳下垂体前葉の分泌が抑えられる（<strong>負のフィードバック</strong>）。チロキシンはヨウ素を含み、全身の細胞の代謝（呼吸）を促して酸素消費量を増やす。TSH は甲状腺を刺激して大きくもする。寒いときは視床下部が TRH の分泌を増やす。数値は正常（25 ℃）＝100 とした説明用のモデル。",
    );

    function rerun() {
      st.data = simulate(st.cond);
      st.day = 0;
    }
    function layout() {
      groupSel.parentNode.hidden = st.view !== "time";
      ui2.hidden = st.view !== "time";
    }
    layout();

    const anim = loop(root, (dt) => {
      if (st.view === "time") st.day = Math.min(DAYS, st.day + dt * 4);
      draw();
    });

    const at = (day) => st.data[Math.min(st.data.length - 1, Math.round(day / 0.05))];

    function organ(x, y, w, label, alive, color, sub = "") {
      ctx.fillStyle = alive ? "#ffffff" : "#eceeed";
      ctx.strokeStyle = alive ? color : "#b8c2bd";
      ctx.lineWidth = 2;
      roundRect(ctx, x - w / 2, y - 20, w, 40, 10);
      ctx.fill();
      ctx.stroke();
      text(ctx, label, x, y + (sub ? -2 : 5), { size: 14, bold: true, align: "center", color: alive ? COLORS.ink : "#9aa59f" });
      if (sub) text(ctx, sub, x, y + 14, { size: 12, align: "center", color: COLORS.muted });
      if (!alive) {
        ctx.strokeStyle = COLORS.red;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(x - 22, y - 16);
        ctx.lineTo(x + 22, y + 16);
        ctx.moveTo(x + 22, y - 16);
        ctx.lineTo(x - 22, y + 16);
        ctx.stroke();
      }
    }
    function flow(x, y1, y2, v, color, label) {
      const w = Math.max(0.5, Math.min(12, v * 4));
      if (v > 0.03) arrow(ctx, x, y1, x, y2, { color, width: w, head: 8 + w });
      if (label) text(ctx, `${label} ${Math.round(v * 100)}`, x + 16, (y1 + y2) / 2 + 5, { size: 13, bold: true, color });
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      if (st.title) text(ctx, st.title, 14, 20, { size: 13, bold: true, color: COLORS.purple });
      if (st.view === "time") drawTime();
      else drawCompare();
    }

    // ---------- 日数を追う ----------
    function drawTime() {
      const c = st.cond;
      const on = st.day >= START;
      const v = at(st.day);
      const X = 110;
      const top = st.title ? 46 : 30;
      if (on && c.temp === "cold") text(ctx, "寒冷刺激", X + 80, top - 4, { size: 13, bold: true, color: COLORS.blue });
      organ(X, top + 20, 150, "視床下部", true, COLORS.blue, c.hypo === "low" && on ? "はたらきが低下" : "");
      organ(X, top + 110, 150, "脳下垂体前葉", !(on && c.pit === "removed"), COLORS.purple);
      const thySub = on
        ? { low: "はたらきが低下", hyper: "はたらきが亢進", iodine: "ヨウ素不足", restore: st.day < RESTORE ? "ヨウ素不足" : "十分な餌" }[
            c.thyroid
          ]
        : "";
      organ(X, top + 200, 150, "甲状腺", !v.removed, COLORS.orange, thySub || "");
      organ(X, top + 300, 170, "全身の細胞", true, COLORS.green, "代謝（呼吸）・熱の発生");
      flow(X, top + 42, top + 88, v.trh, C.trh, "TRH");
      flow(X, top + 132, top + 178, v.tsh, C.tsh, "TSH");
      flow(X - 30, top + 222, top + 278, v.t4own, C.t4, "");
      text(ctx, `甲状腺から ${Math.round(v.t4own * 100)}`, X - 22, top + 256, { size: 12, bold: true, color: C.t4 });
      if (v.injT4 > 0) {
        arrow(ctx, X + 120, top + 236, X + 70, top + 282, { color: C.t4, width: 4 });
        text(ctx, `注射 ${Math.round(v.injT4 * 100)}`, X + 92, top + 232, { size: 12, bold: true, color: C.t4 });
      }
      if (on && c.inject === "tsh") {
        arrow(ctx, X + 140, top + 150, X + 80, top + 186, { color: C.tsh, width: 4 });
        text(ctx, "TSH を注射", X + 104, top + 146, { size: 12, bold: true, color: C.tsh });
      }
      // 負のフィードバック
      ctx.strokeStyle = COLORS.red;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(18, top + 270);
      ctx.lineTo(18, top + 20);
      ctx.lineTo(34, top + 20);
      ctx.moveTo(18, top + 110);
      ctx.lineTo(34, top + 110);
      ctx.stroke();
      ctx.setLineDash([]);
      text(ctx, "抑制", 22, top + 68, { size: 12, bold: true, color: COLORS.red });
      text(ctx, "−", 24, top + 14, { size: 16, bold: true, color: COLORS.red });
      text(ctx, "−", 24, top + 104, { size: 16, bold: true, color: COLORS.red });
      text(ctx, `チロキシン合計 ${Math.round(v.t4 * 100)}`, 18, top + 360, { size: 13, bold: true, color: C.t4 });

      // グラフ
      const box = { x: 400, y: 50, w: 340, h: 230 };
      const { px, py } = axes(ctx, box, {
        xMin: 0,
        xMax: DAYS,
        yMin: 0,
        yMax: 350,
        xLabel: "日数",
        yLabel: "相対値（正常＝100）",
        xTicks: [0, 10, 20, 30, 40],
        yTicks: [0, 100, 200, 300],
      });
      ctx.strokeStyle = COLORS.muted;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(px(START), box.y);
      ctx.lineTo(px(START), box.y + box.h);
      if (c.thyroid === "restore") {
        ctx.moveTo(px(RESTORE), box.y);
        ctx.lineTo(px(RESTORE), box.y + box.h);
      }
      ctx.stroke();
      ctx.setLineDash([]);
      text(ctx, "処理", px(START) + 4, box.y + 14, { size: 12, color: COLORS.muted });
      if (c.thyroid === "restore") text(ctx, "餌をもどす", px(RESTORE) + 4, box.y + 14, { size: 12, color: COLORS.muted });
      const shown = st.data.filter((p) => p.d <= st.day);
      for (const k of ["trh", "tsh", "t4", "o2"])
        plotLine(
          ctx,
          shown.map((p) => [p.d, Math.min(350, k === "o2" ? p.o2 : p[k] * 100)]),
          px,
          py,
          { color: C[k], dash: k === "o2" ? [6, 4] : [] },
        );
      [
        ["trh", "TRH"],
        ["tsh", "TSH"],
        ["t4", "チロキシン（合計）"],
        ["o2", "酸素消費量（点線）"],
      ].forEach(([k, name], i) => {
        const lx = box.x + (i % 2) * 170;
        const ly = box.y + box.h + 40 + Math.floor(i / 2) * 18;
        ctx.fillStyle = C[k];
        ctx.fillRect(lx, ly - 5, 14, 4);
        text(ctx, name, lx + 18, ly, { size: 12, color: C[k], bold: true });
      });
      text(ctx, `${Math.floor(st.day)}日目`, box.x + box.w, box.y - 8, { size: 12, align: "right", color: COLORS.muted });
      // 体のようす
      const y0 = 380;
      const items = [
        ["酸素消費量", Math.round(v.o2)],
        ["体温", `${v.temp.toFixed(1)} ℃`],
        ["甲状腺の大きさ", v.removed ? "－" : Math.round(v.size * 100)],
        ["心拍数", Math.round(v.hr)],
      ];
      items.forEach(([k, val], i) => {
        const x = 400 + (i % 2) * 170;
        const y = y0 + Math.floor(i / 2) * 24;
        text(ctx, k, x, y, { size: 13, color: COLORS.muted });
        text(ctx, String(val), x + 150, y, { size: 13, bold: true, align: "right" });
      });
      let msg = "";
      if (v.t4 > 1.8) msg = "代謝が高まり、安静でも心拍数が多い。体重が減りやすい";
      else if (v.t4 < 0.5 && on) msg = "代謝が低下し、体温が下がりやすく寒さに弱い";
      if (msg) text(ctx, msg, 400, y0 + 54, { size: 12, color: COLORS.red, bold: true });
    }

    // ---------- 群を比べる ----------
    function drawCompare() {
      const cols = [
        ["trh", "TRH"],
        ["tsh", "TSH"],
        ["t4own", "甲状腺から"],
        ["injT4", "注射"],
        ["o2", "酸素消費量"],
        ["temp", "体温"],
        ["size", "甲状腺の大きさ"],
      ];
      const x0 = 14,
        xs = [250, 312, 378, 440, 512, 586, 676];
      const top = 58;
      text(ctx, "モデルの値（正常＝100、体温は℃）", x0, top - 18, { size: 12, color: COLORS.muted });
      cols.forEach(([, h], i) => text(ctx, h, xs[i], top, { size: 12, bold: true, align: "center", color: COLORS.muted }));
      text(ctx, "チロキシン", (xs[2] + xs[3]) / 2, top - 18, { size: 12, align: "center", color: COLORS.orange, bold: true });
      const memo = (st.memo ||= {});
      const run = (cond, days) => (memo[JSON.stringify(cond) + days] ||= simulate(cond, days).at(-1));
      const base = run({}, 30);
      const rowH = st.table ? 56 : 44;
      st.groups.forEach(([label, cond], j) => {
        const v = run(cond, cond.thyroid === "restore" ? RESTORE + 6 : 30);
        const y = top + 30 + j * rowH;
        if (j % 2 === 0) {
          ctx.fillStyle = "rgba(230,238,234,0.55)";
          ctx.fillRect(8, y - 18, 744, rowH);
        }
        text(ctx, label, x0, y, { size: 13, bold: true });
        cols.forEach(([k], i) => {
          let val, b;
          if (k === "temp") {
            val = v.temp.toFixed(1);
            b = base.temp;
            text(ctx, val, xs[i], y, { size: 13, align: "center", bold: true, color: tone(v.temp - b, 0.15) });
            return;
          }
          if (k === "size" && v.removed) return text(ctx, "－", xs[i], y, { size: 13, align: "center" });
          if (k === "o2") {
            val = v.o2;
            b = base.o2;
          } else {
            val = v[k] * 100;
            b = k === "injT4" ? 0 : base[k] * 100;
          }
          if (k === "injT4" && val === 0) return text(ctx, "－", xs[i], y, { size: 13, align: "center", color: COLORS.muted });
          const d = val - b;
          const mark = k === "injT4" ? "" : d > 8 ? "↑" : d < -8 ? "↓" : "";
          text(ctx, `${Math.round(val)}${mark}`, xs[i], y, {
            size: 13,
            align: "center",
            bold: !!mark,
            color: k === "injT4" ? COLORS.orange : tone(d, 8),
          });
        });
        // 問題の表の値
        const tr = st.table && st.table.rows[j];
        if (tr) {
          const names = { trh: 0, tsh: 1, t4: 2, o2: 4, temp: 5, size: 6 };
          const nm = st.table.names && st.table.names[j];
          text(ctx, nm ? `表（${nm}）` : "表の値", x0 + 14, y + 20, { size: 12, color: COLORS.muted });
          st.table.cols.forEach((k, i) => {
            const col = k === "t4" ? (xs[2] + xs[3]) / 2 : xs[names[k]];
            text(ctx, String(tr[i]), col, y + 20, { size: 12, align: "center", color: COLORS.muted });
          });
        }
      });
      const yb = top + 30 + st.groups.length * rowH + 4;
      text(ctx, "↑↓：正常と比べて増える・減る（赤：増える、青：減る）", x0, yb, { size: 12, color: COLORS.muted });
      text(ctx, "「日数を追う群」でえらぶと、その群の変化を日ごとに見られる", x0, yb + 18, { size: 12, color: COLORS.muted });
    }
    function tone(d, th) {
      return d > th ? COLORS.red : d < -th ? COLORS.blue : COLORS.ink;
    }

    return { destroy: () => anim.stop() };
  },
};
