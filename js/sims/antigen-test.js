// 抗原検査キット（イムノクロマト法）：検体が流れて、判定ライン・確認ラインに色がつくしくみ
import { createCanvas, controls, select, slider, button, note, loop, text, roundRect, rng, COLORS } from "./lib.js";

export const CASES = {
  positive: { label: "ウイルスを多く含む検体", virus: 26, reach: 1 },
  few: { label: "ウイルスがごく少ない検体", virus: 3, reach: 1 },
  negative: { label: "ウイルスを含まない検体", virus: 0, reach: 1 },
  dry: { label: "液の量が少なすぎた（途中で止まる）", virus: 26, reach: 0.42 },
  broken: { label: "確認ラインの抗体が劣化したキットに、ウイルスを多く含む検体", virus: 26, reach: 1, cDead: true },
};
export const THRESHOLD = 8; // ラインが目に見えるのに必要な、とらえられた標識抗体の数

// 判定：判定ライン(T)と確認ライン(C)に、とらえられた標識抗体の数からラインが見えるかを決める
export function judge(tCount, cCount) {
  const T = tCount >= THRESHOLD;
  const C = cCount >= THRESHOLD;
  if (!C) return { T, C, result: "判定できない（無効）" };
  return { T, C, result: T ? "陽性（ウイルスあり）" : "陰性（検出できる量のウイルスなし）" };
}

// 感染後の日数と検査（問題の表）。ウイルス量が thrAg 以上で抗原検査、thrPcr 以上で PCR検査が陽性。
// 抗体は abStart 日目ごろから増えはじめ、その後数か月残る
const COURSES = {
  "antigen-test-01": {
    title: "授業用の問題の条件",
    days: [0, 2, 4, 6, 8, 10, 12, 14],
    virus: [1, 30, 100, 70, 35, 12, 4, 0.5],
    lessThan: { 14: "1未満" },
    thrAg: 20,
    thrPcr: 2,
    abStart: 7,
  },
  "antigen-test-01-p": {
    title: "問題演習の条件",
    days: [0, 1, 2, 3, 5, 7, 9, 11],
    virus: [1, 8, 60, 150, 90, 25, 6, 2],
    lessThan: {},
    thrAg: 50,
    thrPcr: 5,
    abStart: 6,
  },
};
export const PRESETS = Object.keys(COURSES);
// 表の日のあいだは対数でつなぐ。最後の日のあとは2日ごとに半分に減っていくとする
export function virusOn(c, d) {
  const { days, virus } = c;
  if (d <= days[0]) return virus[0];
  for (let i = 1; i < days.length; i++)
    if (d <= days[i]) {
      const k = (d - days[i - 1]) / (days[i] - days[i - 1]);
      return Math.exp(Math.log(virus[i - 1]) * (1 - k) + Math.log(virus[i]) * k);
    }
  return virus[virus.length - 1] * Math.pow(0.5, (d - days[days.length - 1]) / 2);
}
// 抗体の量（相対値 0〜100）。抗体検査は 20 以上で陽性とする（目安）
export const antibodyOn = (c, d) => Math.max(0, Math.min(100, ((d - c.abStart) / 6) * 100));

// 帯状のろ紙の位置（論理座標）
const X0 = 60;
const X1 = 680;
const PAD = 200; // 標識抗体がしみこませてある所
const TL = 440; // 判定ライン（ウイルスに結合する抗体を固定）
const CL = 560; // 確認ライン（標識抗体に結合する抗体を固定）
const Y = 150;

// 1回分の検査（粒子の動き）。描画とは分けてあるので、node でも結果を確かめられる
export function makeStrip(kase) {
  const r = rng(7);
  const c = CASES[kase];
  const parts = [];
  // 標識抗体（金色）。はじめはパッドにとどまっている
  for (let i = 0; i < 40; i++)
    parts.push({ kind: "ab", x: PAD - 30 + r() * 60, y: Y - 16 + r() * 32, v: 0.85 + r() * 0.3, bound: null, stuck: null });
  for (let i = 0; i < c.virus; i++)
    parts.push({ kind: "virus", x: X0 + 10 + r() * 60, y: Y - 16 + r() * 32, v: 0.85 + r() * 0.3, bound: null, stuck: null });
  const s = {
    t: 0,
    parts,
    // 液の先端の位置。時間とともに右へ進む（液が少ないと途中で止まる）
    front: () => Math.min(X0 + (X1 - X0) * c.reach, X0 + s.t * 70),
    step(dt) {
      if (!dt) return;
      s.t += dt;
      const f = s.front();
      const speed = 75;
      for (const p of parts) {
        if (p.stuck || (p.kind === "virus" && p.bound)) continue; // 結合したウイルスは標識抗体といっしょに動く
        // 標識抗体はパッドから少しずつ溶け出すので、ウイルスより遅く進む（ウイルスが追いついて結合できる）
        const k = p.kind === "ab" ? 0.65 : 1;
        if (p.x < f - 6) p.x += speed * k * p.v * dt;
        p.x = Math.min(p.x, f - 4);
      }
      // ウイルスが標識抗体に出会ったら結合する
      for (const v of parts) {
        if (v.kind !== "virus" || v.bound) continue;
        const ab = parts.find((a) => a.kind === "ab" && !a.bound && !a.stuck && Math.abs(a.x - v.x) < 10 && Math.abs(a.y - v.y) < 18);
        if (ab) {
          ab.bound = v;
          v.bound = ab;
        }
      }
      for (const a of parts) {
        if (a.kind !== "ab") continue;
        if (!a.stuck) {
          // 判定ライン：ウイルスと結合した標識抗体だけをとらえる
          if (a.bound && a.x >= TL - 3 && a.x <= TL + 8) a.stuck = "T";
          // 確認ライン：ウイルスと結合していない標識抗体をとらえる
          else if (!a.bound && !c.cDead && a.x >= CL - 3) a.stuck = "C";
          if (a.stuck) a.x = (a.stuck === "T" ? TL : CL) + (r() - 0.5) * 4;
        }
        if (a.bound) {
          a.bound.x = a.x + 7;
          a.bound.y = a.y;
        }
      }
    },
  };
  return s;
}

export default {
  mount(root, { preset } = {}) {
    const { ctx, W, H } = createCanvas(
      root,
      720,
      380,
      "抗原検査キットのろ紙を検体が流れ、判定ラインと確認ラインに色がつく様子と、感染後の日数と検査の結果",
    );
    const course = COURSES[preset] || COURSES["antigen-test-01"];
    const ui = controls(root);
    const st = {
      mode: COURSES[preset] ? "days" : "strip",
      kase: preset === "antigen-test-01-p" ? "broken" : "positive",
      t: 0,
      parts: [],
      day: course.days[1],
    };
    select(ui, {
      label: "見るもの",
      value: st.mode,
      options: [
        { value: "strip", label: "検査キットのしくみ" },
        { value: "days", label: "感染後の日数と検査の結果" },
      ],
      onChange: (v) => {
        st.mode = v;
        show();
      },
    });
    const daysUi = controls(root);
    slider(daysUi, {
      label: "検査する日",
      min: 0,
      max: 30,
      value: st.day,
      format: (v) => `感染から ${v} 日目`,
      onInput: (v) => (st.day = v),
    });
    const stripUi = controls(root);
    select(stripUi, {
      label: "検体",
      value: st.kase,
      options: Object.entries(CASES).map(([value, c]) => ({ value, label: c.label })),
      onChange: (v) => {
        st.kase = v;
        reset();
      },
    });
    button(stripUi, "はじめから", () => reset(), false);
    function show() {
      daysUi.hidden = st.mode !== "days";
      stripUi.hidden = st.mode !== "strip";
      const pl = root.querySelector(".player");
      if (pl) pl.hidden = st.mode !== "strip";
    }
    note(
      root,
      "検体のウイルスは、ろ紙にしみこませてある<strong>標識抗体</strong>（色素をつけた抗体）と結合し、液といっしょに流れる。<strong>判定ライン</strong>にはウイルスに結合する別の抗体が固定されていて、ウイルスと結合した標識抗体だけがとらえられて色がつく。<strong>確認ライン</strong>には標識抗体そのものに結合する抗体が固定されていて、ウイルスがなくても標識抗体が流れてくれば色がつく。確認ラインが出ないときは、標識抗体がそこまで届いていないか、キットが正しくはたらいていないので、結果は無効になる。<br><strong>感染後の日数と検査</strong>：抗原検査はウイルスのタンパク質、PCR検査はウイルスの遺伝子を調べる。PCR検査は少ない量でも検出できるので、検出できる期間が長い。抗体は感染から1週間ほどで増え、ウイルスがいなくなっても長く残る。表の日のあいだの値と、表の最後の日のあとの値はモデル。グラフの16日目より後は縮めて描いてある。",
    );

    let strip = makeStrip(st.kase);
    function reset() {
      strip = makeStrip(st.kase);
    }

    const anim = loop(root, (dt) => {
      if (st.mode === "strip") {
        strip.step(dt);
        st.t = strip.t;
        st.parts = strip.parts;
        draw();
      } else drawDays();
    });
    show();
    const front = () => strip.front();

    function draw() {
      ctx.clearRect(0, 0, W, H);
      const f = front();
      text(ctx, "抗原検査キットのろ紙（検体は左から右へ流れる）", 20, 30, { size: 14, bold: true });
      // ろ紙
      ctx.fillStyle = "#fbfaf6";
      roundRect(ctx, X0, Y - 30, X1 - X0, 60, 6);
      ctx.fill();
      ctx.strokeStyle = COLORS.line;
      ctx.stroke();
      // 液のしみた部分
      ctx.fillStyle = "rgba(47, 111, 179, 0.12)";
      ctx.fillRect(X0, Y - 30, Math.max(0, f - X0), 60);
      // 区画のラベル
      text(ctx, "検体を滴下", X0 + 40, Y + 52, { size: 12, color: COLORS.muted, align: "center" });
      text(ctx, "標識抗体", PAD, Y + 52, { size: 12, color: COLORS.orange, align: "center" });
      text(ctx, "判定ライン T", TL, Y + 52, { size: 12, color: COLORS.red, align: "center" });
      text(ctx, "確認ライン C", CL, Y + 52, { size: 12, color: COLORS.purple, align: "center" });
      text(ctx, "吸収パッド", 640, Y + 52, { size: 12, color: COLORS.muted, align: "center" });
      // ラインに固定された抗体（Y字）
      const yshape = (x, y, col) => {
        ctx.strokeStyle = col;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x, y + 6);
        ctx.lineTo(x, y);
        ctx.lineTo(x - 4, y - 5);
        ctx.moveTo(x, y);
        ctx.lineTo(x + 4, y - 5);
        ctx.stroke();
      };
      for (let i = 0; i < 5; i++) {
        yshape(TL, Y - 22 + i * 11, "rgba(208,71,58,0.5)");
        yshape(CL, Y - 22 + i * 11, "rgba(123,75,179,0.5)");
      }
      // ラインで結合しているもの
      text(ctx, "固定された抗体 ― ウイルス ― 標識抗体", TL, Y - 58, { size: 12, color: COLORS.red, align: "center" });
      text(ctx, "固定された抗体 ― 標識抗体", CL + 20, Y - 40, { size: 12, color: COLORS.purple, align: "center" });
      // ラインの色（とらえられた標識抗体の数で濃くなる）
      const tCount = st.parts.filter((p) => p.stuck === "T").length;
      const cCount = st.parts.filter((p) => p.stuck === "C").length;
      const band = (x, n) => {
        const a = Math.min(1, n / (THRESHOLD * 1.6));
        ctx.fillStyle = `rgba(196, 40, 90, ${n >= THRESHOLD ? 0.25 + 0.6 * a : 0.08 * a})`;
        ctx.fillRect(x - 6, Y - 30, 12, 60);
      };
      band(TL, tCount);
      band(CL, cCount);
      // 粒子
      for (const p of st.parts) {
        if (p.kind === "virus") {
          ctx.fillStyle = COLORS.red;
          ctx.beginPath();
          ctx.arc(p.x, p.y, 4.5, 0, Math.PI * 2);
          ctx.fill();
          for (let k = 0; k < 6; k++) {
            const a = (k * Math.PI) / 3;
            ctx.fillRect(p.x + Math.cos(a) * 6 - 1, p.y + Math.sin(a) * 6 - 1, 2, 2);
          }
        } else {
          ctx.fillStyle = "#d4a017";
          ctx.beginPath();
          ctx.arc(p.x, p.y, 3.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      // 凡例
      const ly = 250;
      ctx.fillStyle = COLORS.red;
      ctx.beginPath();
      ctx.arc(70, ly, 5, 0, Math.PI * 2);
      ctx.fill();
      text(ctx, "ウイルス", 82, ly + 4, { size: 12 });
      ctx.fillStyle = "#d4a017";
      ctx.beginPath();
      ctx.arc(170, ly, 4, 0, Math.PI * 2);
      ctx.fill();
      text(ctx, "標識抗体（色素つき）", 182, ly + 4, { size: 12 });
      text(ctx, `判定ラインにとらえられた数：${tCount}　確認ラインにとらえられた数：${cCount}`, 340, ly + 4, {
        size: 12,
        color: COLORS.muted,
      });

      // 判定（流れ終わってから）
      const done = st.t > 12;
      const j = judge(tCount, cCount);
      // 判定窓の絵
      ctx.fillStyle = "#fff";
      roundRect(ctx, 60, 280, 200, 70, 8);
      ctx.fill();
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      text(ctx, "C", 120, 296, { size: 12, color: COLORS.muted, align: "center" });
      text(ctx, "T", 200, 296, { size: 12, color: COLORS.muted, align: "center" });
      if (j.C) {
        ctx.fillStyle = "#c4285a";
        ctx.fillRect(114, 302, 12, 40);
      }
      if (j.T) {
        ctx.fillStyle = "#c4285a";
        ctx.fillRect(194, 302, 12, 40);
      }
      text(ctx, "判定窓（上から見た図）", 160, 368, { size: 11, color: COLORS.muted, align: "center" });
      if (done) {
        const col = !j.C ? COLORS.orange : j.T ? COLORS.red : COLORS.blue;
        text(ctx, j.result, 290, 312, { size: 18, bold: true, color: col });
        const why = !j.C
          ? CASES[st.kase].cDead
            ? "確認ラインに色がつかないので、正しく検査できたか確かめられない。判定ラインの色も信頼できない。"
            : "標識抗体が確認ラインまで届いていないので、ウイルスの有無は判断できない。"
          : j.T
            ? "ウイルスと結合した標識抗体が判定ラインにとらえられた。"
            : tCount > 0
              ? "判定ラインにとらえられた標識抗体が少なく、ラインとして見えない。"
              : "ウイルスがないので、標識抗体はすべて判定ラインを通りすぎた。";
        why
          .split("。")
          .filter(Boolean)
          .forEach((x, i) => text(ctx, `${x}。`, 290, 338 + i * 18, { size: 12 }));
      } else {
        text(ctx, "流れている途中…", 290, 312, { size: 14, color: COLORS.muted });
      }
    }
    function drawDays() {
      ctx.clearRect(0, 0, W, H);
      const c = course;
      const box = { x: 70, y: 40, w: 400, h: 180 };
      // 0〜16日目を広く、16〜30日目は縮めて描く
      const px = (d) => box.x + (d <= 16 ? (d / 16) * 0.82 : 0.82 + ((d - 16) / 14) * 0.18) * box.w;
      const py = (v) => box.y + box.h - ((Math.log10(Math.max(v, 0.1)) + 1) / 4) * box.h;
      text(ctx, "ウイルス量（相対値・対数目盛）", box.x, box.y - 12, { size: 12, color: COLORS.muted });
      text(ctx, c.title, W - 10, 18, { size: 12, color: COLORS.muted, align: "right" });
      ctx.lineWidth = 1;
      for (const v of [0.1, 1, 10, 100, 1000]) {
        ctx.strokeStyle = COLORS.grid;
        ctx.beginPath();
        ctx.moveTo(box.x, py(v));
        ctx.lineTo(box.x + box.w, py(v));
        ctx.stroke();
        text(ctx, String(v), box.x - 6, py(v) + 4, { size: 12, color: COLORS.muted, align: "right" });
      }
      ctx.strokeStyle = COLORS.ink;
      ctx.beginPath();
      ctx.moveTo(box.x, box.y);
      ctx.lineTo(box.x, box.y + box.h);
      ctx.lineTo(box.x + box.w, box.y + box.h);
      ctx.stroke();
      // 検出できる量の線
      const thr = (v, col, s) => {
        ctx.strokeStyle = col;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.moveTo(box.x, py(v));
        ctx.lineTo(box.x + box.w, py(v));
        ctx.stroke();
        ctx.setLineDash([]);
        text(ctx, s, box.x + box.w - 4, py(v) - 5, { size: 12, color: col, align: "right", bold: true });
      };
      thr(c.thrAg, COLORS.orange, `抗原検査で検出できる量（${c.thrAg}）`);
      thr(c.thrPcr, COLORS.blue, `PCR検査で検出できる量（${c.thrPcr}）`);
      // ウイルス量（表の点と、モデルの線）
      ctx.strokeStyle = COLORS.red;
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let d = 0; d <= 30; d += 0.25) d ? ctx.lineTo(px(d), py(virusOn(c, d))) : ctx.moveTo(px(d), py(virusOn(c, d)));
      ctx.stroke();
      c.days.forEach((d, i) => {
        ctx.fillStyle = COLORS.red;
        ctx.beginPath();
        ctx.arc(px(d), py(c.virus[i]), 4, 0, Math.PI * 2);
        ctx.fill();
      });
      // 抗体（右の目盛なしの相対値）
      ctx.strokeStyle = COLORS.purple;
      ctx.lineWidth = 2;
      ctx.setLineDash([2, 3]);
      ctx.beginPath();
      for (let d = 0; d <= 30; d += 0.25) {
        const y = box.y + box.h - (antibodyOn(c, d) / 100) * box.h * 0.9;
        d ? ctx.lineTo(px(d), y) : ctx.moveTo(px(d), y);
      }
      ctx.stroke();
      ctx.setLineDash([]);
      text(ctx, `抗体（${c.abStart}日目ごろから増える）`, px(30), box.y + box.h * 0.1 - 6, {
        size: 12,
        color: COLORS.purple,
        bold: true,
        align: "right",
      });
      // 日
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(px(st.day), box.y);
      ctx.lineTo(px(st.day), 318);
      ctx.stroke();
      // 表の日ごとの検査結果（●陽性 ○陰性）
      const rows = [
        ["抗原検査", (d, v) => v >= c.thrAg, COLORS.orange],
        ["PCR検査", (d, v) => v >= c.thrPcr, COLORS.blue],
        ["抗体検査", (d) => antibodyOn(c, d) >= 20, COLORS.purple],
      ];
      const ry = box.y + box.h + 40;
      text(ctx, "日目", box.x - 8, box.y + box.h + 18, { size: 12, color: COLORS.muted, align: "right" });
      const dd = [...c.days, 30];
      dd.forEach((d) => text(ctx, String(d), px(d), box.y + box.h + 18, { size: 12, color: COLORS.muted, align: "center" }));
      rows.forEach(([name, pos, col], i) => {
        const y = ry + i * 24;
        text(ctx, name, box.x - 8, y + 4, { size: 12, color: col, align: "right", bold: true });
        dd.forEach((d) => {
          const k = c.days.indexOf(d);
          const v = k >= 0 ? c.virus[k] : virusOn(c, d);
          const on = pos(d, v);
          ctx.strokeStyle = col;
          ctx.fillStyle = col;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(px(d), y, 6, 0, Math.PI * 2);
          on ? ctx.fill() : ctx.stroke();
        });
      });
      text(ctx, "● 検出される（陽性）　○ 検出されない（陰性）　抗体検査は目安", box.x, ry + 82, { size: 12, color: COLORS.muted });
      // 右：選んだ日の結果
      const x0 = 520;
      const d = st.day;
      const k = c.days.indexOf(d);
      const v = k >= 0 ? c.virus[k] : virusOn(c, d);
      const vs =
        k >= 0 && c.lessThan[d]
          ? c.lessThan[d]
          : k >= 0
            ? String(v)
            : v < 0.1
              ? "0.1 未満（モデル）"
              : `約 ${v < 1 ? v.toFixed(1) : v.toFixed(0)}（モデル）`;
      text(ctx, `感染から ${d} 日目`, x0, 60, { size: 15, bold: true });
      text(ctx, `ウイルス量：${vs}`, x0, 88, { size: 13 });
      rows.forEach(([name, pos, col], i) => {
        const on = pos(d, v);
        text(ctx, `${name}：${on ? "陽性" : "陰性"}`, x0, 124 + i * 28, { size: 15, bold: true, color: on ? col : COLORS.muted });
      });
      const hint =
        d < c.abStart
          ? ["抗体はまだ増えていない。", "今ウイルスがいるかは", "抗原検査・PCR検査で調べる。"]
          : virusOn(c, d) < c.thrPcr
            ? ["ウイルスはいなくなったが、", "抗体は残っている。抗体検査は", "過去の感染を調べるのに向く。"]
            : ["ウイルスと抗体の両方がある。"];
      hint.forEach((s, i) => text(ctx, s, x0, 228 + i * 20, { size: 12, color: COLORS.muted }));
    }

    return { destroy: () => anim.stop() };
  },
};
