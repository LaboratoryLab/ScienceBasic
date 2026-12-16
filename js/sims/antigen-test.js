// 抗原検査キット（イムノクロマト法）：検体が流れて、判定ライン・確認ラインに色がつくしくみ
import { createCanvas, controls, select, button, note, loop, text, roundRect, rng, COLORS } from "./lib.js";

export const CASES = {
  positive: { label: "ウイルスを多く含む検体", virus: 26, reach: 1 },
  few: { label: "ウイルスがごく少ない検体", virus: 3, reach: 1 },
  negative: { label: "ウイルスを含まない検体", virus: 0, reach: 1 },
  dry: { label: "液の量が少なすぎた（途中で止まる）", virus: 26, reach: 0.42 },
};
export const THRESHOLD = 8; // ラインが目に見えるのに必要な、とらえられた標識抗体の数

// 判定：判定ライン(T)と確認ライン(C)に、とらえられた標識抗体の数からラインが見えるかを決める
export function judge(tCount, cCount) {
  const T = tCount >= THRESHOLD;
  const C = cCount >= THRESHOLD;
  if (!C) return { T, C, result: "判定できない（無効）" };
  return { T, C, result: T ? "陽性（ウイルスあり）" : "陰性（検出できる量のウイルスなし）" };
}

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
  for (let i = 0; i < 40; i++) parts.push({ kind: "ab", x: PAD - 30 + r() * 60, y: Y - 16 + r() * 32, v: 0.85 + r() * 0.3, bound: null, stuck: null });
  for (let i = 0; i < c.virus; i++) parts.push({ kind: "virus", x: X0 + 10 + r() * 60, y: Y - 16 + r() * 32, v: 0.85 + r() * 0.3, bound: null, stuck: null });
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
          else if (!a.bound && a.x >= CL - 3) a.stuck = "C";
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
  mount(root) {
    const { ctx, W, H } = createCanvas(root, 720, 380, "抗原検査キットのろ紙を検体が流れ、判定ラインと確認ラインに色がつく様子");
    const ui = controls(root);
    const st = { kase: "positive", t: 0, parts: [] };
    select(ui, {
      label: "検体",
      value: st.kase,
      options: Object.entries(CASES).map(([value, c]) => ({ value, label: c.label })),
      onChange: (v) => {
        st.kase = v;
        reset();
      },
    });
    button(ui, "はじめから", () => reset(), false);
    note(
      root,
      "検体のウイルスは、ろ紙にしみこませてある<strong>標識抗体</strong>（色素をつけた抗体）と結合し、液といっしょに流れる。<strong>判定ライン</strong>にはウイルスに結合する別の抗体が固定されていて、ウイルスと結合した標識抗体だけがとらえられて色がつく。<strong>確認ライン</strong>には標識抗体そのものに結合する抗体が固定されていて、ウイルスがなくても標識抗体が流れてくれば色がつく。確認ラインが出ないときは、標識抗体がそこまで届いていないので結果は無効になる。",
    );

    let strip = makeStrip(st.kase);
    function reset() {
      strip = makeStrip(st.kase);
    }

    const anim = loop(root, (dt) => {
      strip.step(dt);
      st.t = strip.t;
      st.parts = strip.parts;
      draw();
    });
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
      text(ctx, `判定ラインにとらえられた数：${tCount}　確認ラインにとらえられた数：${cCount}`, 340, ly + 4, { size: 12, color: COLORS.muted });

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
          ? "標識抗体が確認ラインまで届いていないので、ウイルスの有無は判断できない。"
          : j.T
            ? "ウイルスと結合した標識抗体が判定ラインにとらえられた。"
            : tCount > 0
              ? "判定ラインにとらえられた標識抗体が少なく、ラインとして見えない。"
              : "ウイルスがないので、標識抗体はすべて判定ラインを通りすぎた。";
        text(ctx, why, 290, 340, { size: 12 });
      } else {
        text(ctx, "流れている途中…", 290, 312, { size: 14, color: COLORS.muted });
      }
    }
    return { destroy: () => anim.stop() };
  },
};
