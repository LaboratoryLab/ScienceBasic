// 心拍出量：1回拍出量 × 心拍数 ＝ 心拍出量、血液量 ÷ 心拍出量 ＝ 全身の血液を送り出す時間
import { createCanvas, controls, select, slider, button, note, loop, text, roundRect, arrow, clamp, COLORS } from "./lib.js";

// 問題の条件。given：問題で与えられている値（それ以外を求める）
const SETS = {
  default: {
    title: "",
    blood: 5,
    states: [
      { label: "安静時", hr: 70, sv: 70 },
      { label: "運動中", hr: 150, sv: 110 },
    ],
  },
  "cardiac-output-01": {
    title: "授業用の問題の条件",
    blood: 5,
    states: [
      { label: "安静時", hr: 60, sv: 75 },
      { label: "運動中", hr: 160, sv: 120 },
    ],
    ratio: true,
  },
  "cardiac-output-01-p": {
    title: "問題演習の条件（からだの血液 5.5 L）",
    blood: 5.5,
    states: [
      { label: "安静時", hr: 64, sv: 75, co: 4.8, find: "sv" },
      { label: "運動中", hr: 150, sv: 110 },
    ],
    circ: 1,
  },
};
export const PRESETS = ["cardiac-output-01", "cardiac-output-01-p"];

const r1 = (v) => String(Math.round(v * 10) / 10);
const r2 = (v) => String(Math.round(v * 100) / 100);

export default {
  mount(root, { preset } = {}) {
    const { ctx, W, H } = createCanvas(root, 760, 440, "心臓が1回に送り出す血液の量と心拍数から、1分間に送り出す血液の量を求める図");
    const set = SETS[preset] || SETS.default;
    const st = {
      states: set.states.map((s) => ({ ...s, orig: { hr: s.hr, sv: s.sv } })),
      sel: set.circ !== undefined ? set.circ : 0,
      blood: set.blood,
      t: 0,
      beats: 0,
      phase: 0,
    };
    const ui = controls(root);
    select(ui, {
      label: "動かす状態",
      value: String(st.sel),
      options: st.states.map((s, i) => ({ value: String(i), label: s.label })),
      onChange: (v) => {
        st.sel = Number(v);
        hr.value = cur().hr;
        sv.value = cur().sv;
        reset();
      },
    });
    const hr = slider(ui, {
      label: "心拍数",
      min: 40,
      max: 200,
      step: 1,
      value: st.states[st.sel].hr,
      format: (v) => `${v} 回/分`,
      onInput: (v) => ((cur().hr = v), reset()),
    });
    const sv = slider(ui, {
      label: "1回拍出量",
      min: 40,
      max: 160,
      step: 1,
      value: st.states[st.sel].sv,
      format: (v) => `${v} mL`,
      onInput: (v) => ((cur().sv = v), reset()),
    });
    slider(ui, {
      label: "からだの血液の量",
      min: 4,
      max: 6,
      step: 0.1,
      value: st.blood,
      format: (v) => `${v.toFixed(1)} L`,
      onInput: (v) => ((st.blood = v), reset()),
    });
    button(ui, "はじめから", () => reset(), false);
    note(
      root,
      "<strong>心拍出量</strong>（1分間に心臓（左心室）が送り出す血液の量）＝ <strong>1回拍出量 × 心拍数</strong>。mL を L にするときは 1000 で割る。からだの血液の量を心拍出量で割ると、その量の血液を送り出すのにかかる時間（分）が出る（60 をかけると秒）。心臓は右心房にある<strong>ペースメーカー（洞房結節）</strong>のリズムで自ら拍動し、交感神経は拍動を速く、副交感神経はおそくする。動きは1分間を6秒に縮めて見せている。数値は問題の条件に合わせた例。",
    );

    function cur() {
      return st.states[st.sel];
    }
    function reset() {
      st.t = 0;
      st.beats = 0;
      st.phase = 0;
    }
    const co = (s) => (s.hr * s.sv) / 1000; // L/分

    const anim = loop(root, (dt) => {
      // 1分間を6秒で見せる
      const minutes = dt / 6;
      const s = cur();
      const tEnd = Math.max(1, st.blood / co(s));
      if (st.t < tEnd) {
        st.t = Math.min(tEnd, st.t + minutes);
        st.phase += minutes * s.hr;
        st.beats = Math.floor(st.t * s.hr + 1e-9);
      }
      draw();
    });

    function heart(cx, cy, pump) {
      const k = 1 - 0.08 * pump;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(k, k);
      ctx.fillStyle = "#f1b4a8";
      ctx.strokeStyle = COLORS.red;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, 90);
      ctx.bezierCurveTo(-120, 10, -100, -80, -30, -70);
      ctx.bezierCurveTo(-10, -68, 0, -55, 0, -45);
      ctx.bezierCurveTo(0, -55, 10, -68, 30, -70);
      ctx.bezierCurveTo(100, -80, 120, 10, 0, 90);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = "#c9786a";
      ctx.beginPath();
      ctx.moveTo(0, -45);
      ctx.lineTo(0, 85);
      ctx.moveTo(-80, -10);
      ctx.lineTo(80, -10);
      ctx.stroke();
      ctx.restore();
      // 見る人から見て左が右心房・右心室
      text(ctx, "右心房", cx - 44, cy - 30, { size: 12, align: "center" });
      text(ctx, "左心房", cx + 44, cy - 30, { size: 12, align: "center" });
      text(ctx, "右心室", cx - 40, cy + 26, { size: 12, align: "center" });
      text(ctx, "左心室", cx + 40, cy + 26, { size: 12, align: "center", bold: true, color: COLORS.red });
      ctx.fillStyle = COLORS.orange;
      ctx.beginPath();
      ctx.arc(cx - 60, cy - 50, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = COLORS.orange;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx - 60, cy - 55);
      ctx.lineTo(cx - 60, cy - 92);
      ctx.stroke();
      text(ctx, "洞房結節（ペースメーカー）", cx - 120, cy - 96, { size: 12, color: COLORS.orange });
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      if (set.title) text(ctx, set.title, 14, 20, { size: 13, bold: true, color: COLORS.purple });
      const s = cur();
      const beatFrac = st.phase % 1;
      const pump = st.t > 0 ? Math.max(0, 1 - beatFrac * 4) : 0;
      heart(150, 160, pump);
      arrow(ctx, 210, 190, 280, 150, { color: COLORS.red, width: 2 + 6 * pump, head: 12 });
      text(ctx, "全身へ", 284, 148, { size: 13, bold: true, color: COLORS.red });
      text(ctx, `${s.label}：${s.hr} 回/分・1回 ${s.sv} mL`, 30, 282, { size: 14, bold: true });

      // 1分間に送り出した量（タンク）
      const tank = { x: 40, y: 326, w: 330, h: 34 };
      const maxL = Math.max(st.blood, co(s)) * 1.15;
      const pumped = co(s) * st.t;
      ctx.fillStyle = "#f6f8f7";
      ctx.fillRect(tank.x, tank.y, tank.w, tank.h);
      ctx.fillStyle = "rgba(208,71,58,0.55)";
      ctx.fillRect(tank.x, tank.y, (tank.w * clamp(pumped, 0, maxL)) / maxL, tank.h);
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 1;
      ctx.strokeRect(tank.x, tank.y, tank.w, tank.h);
      const bx = tank.x + (tank.w * st.blood) / maxL;
      ctx.strokeStyle = COLORS.blue;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(bx, tank.y - 6);
      ctx.lineTo(bx, tank.y + tank.h + 6);
      ctx.stroke();
      text(ctx, `からだの血液 ${st.blood.toFixed(1)} L`, bx, tank.y + tank.h + 22, { size: 12, align: "center", color: COLORS.blue });
      const sec = st.t * 60;
      text(ctx, `送り出した血液 ${r2(pumped)} L（${Math.round(sec)} 秒・${st.beats} 回）`, tank.x, tank.y - 8, {
        size: 13,
        bold: true,
        color: COLORS.red,
      });
      const reach = (st.blood / co(s)) * 60;
      if (sec >= reach - 1e-6)
        text(ctx, `からだの血液と同じ量を ${r1(reach)} 秒で送り出した`, tank.x, tank.y + tank.h + 44, {
          size: 13,
          bold: true,
          color: COLORS.blue,
        });
      else text(ctx, "▶ スタートで1拍ごとに送り出す量を積み上げる", tank.x, tank.y + tank.h + 44, { size: 12, color: COLORS.muted });

      // 右：計算
      const x0 = 410;
      let y = st.title ? 54 : 36;
      st.states.forEach((q, i) => {
        const L = co(q);
        const unchanged = q.find && q.hr === q.orig.hr && q.sv === q.orig.sv;
        roundRect(ctx, x0 - 8, y - 20, 350, unchanged ? 98 : 78, 10);
        ctx.fillStyle = i === st.sel ? "#fbefe6" : "#f6f8f7";
        ctx.fill();
        text(ctx, q.label, x0, y, { size: 14, bold: true });
        if (unchanged) {
          text(ctx, `心拍出量 ${q.co} L/分 ＝ 1回拍出量 × ${q.hr} 回/分`, x0, y + 22, { size: 13 });
          text(ctx, `1回拍出量 ＝ ${q.co} L ÷ ${q.hr} ＝ ${(q.co / q.hr).toFixed(3)} L`, x0, y + 44, { size: 13 });
          text(ctx, `＝ ${Math.round((q.co / q.hr) * 1000)} mL`, x0 + 92, y + 66, { size: 15, bold: true, color: COLORS.red });
          y += 112;
        } else {
          text(ctx, `${q.sv} mL × ${q.hr} 回/分 ＝ ${q.sv * q.hr} mL/分`, x0, y + 22, { size: 13 });
          text(ctx, `心拍出量 ＝ ${r2(L)} L/分`, x0, y + 46, { size: 15, bold: true, color: COLORS.red });
          y += 92;
        }
      });
      if (set.ratio || !set.circ) {
        const a = co(st.states[0]),
          b = co(st.states[1]);
        text(ctx, `${st.states[1].label} ÷ ${st.states[0].label} ＝ ${r2(b)} ÷ ${r2(a)} ＝ ${r1(b / a)} 倍`, x0, y, {
          size: 14,
          bold: true,
          color: COLORS.purple,
        });
        y += 28;
      }
      const q = cur();
      const L = co(q);
      text(ctx, `${q.label}に ${st.blood.toFixed(1)} L を送り出す時間`, x0, y + 4, { size: 13, bold: true, color: COLORS.blue });
      text(ctx, `${st.blood.toFixed(1)} L ÷ ${r2(L)} L/分 ＝ ${r2(st.blood / L)} 分 ＝ ${r1((st.blood / L) * 60)} 秒`, x0, y + 26, {
        size: 14,
        bold: true,
        color: COLORS.blue,
      });
    }

    return { destroy: () => anim.stop() };
  },
};
