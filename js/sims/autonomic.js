// 自律神経系と体温調節：場面ごとの器官の変化と、心拍数・体温のグラフ
import { createCanvas, controls, select, button, note, loop, text, axes, plotLine, roundRect, COLORS } from "./lib.js";

export const ORGANS = ["瞳孔", "気管支", "心臓の拍動", "胃・腸の運動", "皮膚の血管", "汗腺（発汗）", "立毛筋"];
// 交感神経（sym）と副交感神経（para）のどちらが働くか、器官の状態
export const SITUATIONS = {
  rest: { label: "安静にしている", states: {}, hormone: "" },
  exercise: {
    label: "運動する",
    states: {
      瞳孔: ["sym", "拡大"],
      気管支: ["sym", "拡張"],
      心臓の拍動: ["sym", "促進"],
      "胃・腸の運動": ["sym", "抑制"],
      皮膚の血管: ["sym", "拡張（熱を逃がす）"],
      "汗腺（発汗）": ["sym", "促進"],
    },
    hormone: "アドレナリン：血糖濃度を上げる",
  },
  cold: {
    label: "寒い所に行く",
    states: {
      心臓の拍動: ["sym", "促進"],
      皮膚の血管: ["sym", "収縮"],
      "汗腺（発汗）": ["", "止まる"],
      立毛筋: ["sym", "収縮（鳥肌）"],
    },
    hormone: "アドレナリン・チロキシンなど：代謝を促し熱を産生",
  },
  hot: {
    label: "暑い所に行く",
    states: {
      皮膚の血管: ["sym", "拡張（熱を逃がす）"],
      "汗腺（発汗）": ["sym", "促進"],
    },
    hormone: "代謝がおさえられ、熱の産生が減る",
  },
  meal: {
    label: "食後にくつろぐ",
    states: {
      瞳孔: ["para", "縮小"],
      気管支: ["para", "収縮"],
      心臓の拍動: ["para", "抑制"],
      "胃・腸の運動": ["para", "促進"],
    },
    hormone: "",
  },
};
export const INTENSITY = { 1: "小さい", 2: "中程度", 3: "大きい" };
export const START = 5;
export const END = 25;
export const MINUTES = 35;

function targets(key, I) {
  switch (key) {
    case "exercise":
      return { hr: 65 + 25 * I, temp: 37 + 0.3 * I };
    case "cold":
      return { hr: 72, temp: 36.9 };
    case "hot":
      return { hr: 78, temp: 37.3 };
    case "meal":
      return { hr: 58, temp: 37 };
    default:
      return { hr: 65, temp: 37 };
  }
}

// dt 分ごとに計算した心拍数・深部体温・発汗量（相対）
export function simulate(key, I = 2, dt = 0.05) {
  let hr = 65,
    temp = 37;
  const out = [];
  for (let m = 0; m <= MINUTES + 1e-9; m += dt) {
    const on = m >= START && m < END;
    const t = on ? targets(key, I) : targets("rest", I);
    const tauHr = t.hr > hr ? 0.7 : 1.5;
    hr += ((t.hr - hr) / tauHr) * dt;
    temp += ((t.temp - temp) / 6) * dt;
    let sweat = 0;
    if (key === "hot" && on) sweat = 0.8;
    else if (key !== "cold" || !on) sweat = Math.max(0, Math.min(1, (temp - 37.1) * 1.4));
    out.push({ m, hr, temp, sweat });
  }
  return out;
}

const NERVE = { sym: COLORS.red, para: COLORS.blue };

export default {
  mount(root) {
    const { ctx, W, H } = createCanvas(root, 720, 400, "自律神経と器官のはたらきの図と、心拍数・体温のグラフ");
    const ui = controls(root);
    const st = { key: "exercise", I: 2, m: 0, data: simulate("exercise", 2) };
    const reset = () => {
      st.data = simulate(st.key, st.I);
      st.m = 0;
    };
    select(ui, {
      label: `${START}〜${END}分にすること`,
      value: st.key,
      options: Object.entries(SITUATIONS).map(([value, s]) => ({ value, label: s.label })),
      onChange: (v) => {
        st.key = v;
        reset();
      },
    });
    select(ui, {
      label: "運動の強さ",
      value: "2",
      options: Object.entries(INTENSITY).map(([value, label]) => ({ value, label })),
      onChange: (v) => {
        st.I = Number(v);
        reset();
      },
    });
    button(ui, "はじめから", reset, false);
    note(
      root,
      "<strong>交感神経</strong>（赤）は活動するとき・緊張するときに、<strong>副交感神経</strong>（青）は休むときに働く。体温や血糖濃度の変化は<strong>間脳の視床下部</strong>が感知し、心臓の拍動は<strong>延髄</strong>からの自律神経で調節される。皮膚の血管・汗腺・立毛筋には交感神経だけが分布する。暑いときに皮膚の血管が広がるのは、血管を収縮させる交感神経の働きが弱まるため。グラフの数値は教科書の傾向に合わせたモデル。",
    );

    const anim = loop(root, (dt) => {
      st.m = Math.min(MINUTES, st.m + dt * 2.2);
      draw();
    });

    function at(m) {
      return st.data[Math.min(st.data.length - 1, Math.round(m / 0.05))];
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      const on = st.m >= START && st.m < END;
      const sit = SITUATIONS[on ? st.key : "rest"];
      // 脳と脊髄
      ctx.fillStyle = "#f3eef8";
      ctx.strokeStyle = COLORS.purple;
      ctx.lineWidth = 2;
      roundRect(ctx, 14, 40, 120, 54, 12);
      ctx.fill();
      ctx.stroke();
      text(ctx, "間脳（視床下部）", 74, 62, { size: 12, bold: true, align: "center" });
      text(ctx, "延髄", 74, 82, { size: 12, align: "center" });
      ctx.strokeStyle = "#b9a6cf";
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(74, 94);
      ctx.lineTo(74, 360);
      ctx.stroke();
      text(ctx, "脊髄", 84, 372, { size: 12, color: COLORS.muted });

      ORGANS.forEach((name, i) => {
        const y = 118 + i * 34;
        const s = sit.states[name];
        const nerve = s ? s[0] : "";
        ["sym", "para"].forEach((n, j) => {
          const active = nerve === n;
          ctx.strokeStyle = NERVE[n];
          ctx.globalAlpha = active ? 1 : 0.18;
          ctx.lineWidth = active ? 3.5 : 1.5;
          ctx.beginPath();
          ctx.moveTo(78, y - 4 + j * 6);
          ctx.lineTo(160, y - 4 + j * 6);
          ctx.stroke();
          ctx.globalAlpha = 1;
        });
        text(ctx, name, 170, y + 4, { size: 13, bold: true });
        const label = s ? s[1] : "ふつう";
        text(ctx, label, 280, y + 4, { size: 13, bold: !!s, color: nerve ? NERVE[nerve] : COLORS.muted });
      });
      text(ctx, sit.label, 14, 26, { size: 17, bold: true });
      if (sit.hormone) text(ctx, sit.hormone, 14, 392, { size: 12, color: COLORS.purple });
      ctx.fillStyle = NERVE.sym;
      ctx.fillRect(250, 14, 12, 12);
      text(ctx, "交感神経", 266, 25, { size: 12 });
      ctx.fillStyle = NERVE.para;
      ctx.fillRect(330, 14, 12, 12);
      text(ctx, "副交感神経", 346, 25, { size: 12 });

      // グラフ
      const upTo = st.data.filter((d) => d.m <= st.m);
      const band = (box) => {
        ctx.fillStyle = "rgba(224, 138, 30, 0.10)";
        const x0 = box.x + (START / MINUTES) * box.w;
        const x1 = box.x + (END / MINUTES) * box.w;
        ctx.fillRect(x0, box.y, x1 - x0, box.h);
      };
      const b1 = { x: 470, y: 50, w: 225, h: 120 };
      band(b1);
      const g1 = axes(ctx, b1, { xMin: 0, xMax: MINUTES, yMin: 40, yMax: 160, yLabel: "心拍数（回/分）", yTicks: [40, 100, 160] });
      plotLine(
        ctx,
        upTo.map((d) => [d.m, d.hr]),
        g1.px,
        g1.py,
        { color: COLORS.red },
      );
      const b2 = { x: 470, y: 230, w: 225, h: 110 };
      band(b2);
      const g2 = axes(ctx, b2, {
        xMin: 0,
        xMax: MINUTES,
        yMin: 36.5,
        yMax: 38,
        xLabel: "時間（分）",
        yLabel: "深部体温（℃）",
        xTicks: [0, START, END, MINUTES],
        yTicks: [36.5, 37, 37.5, 38],
      });
      plotLine(
        ctx,
        upTo.map((d) => [d.m, d.temp]),
        g2.px,
        g2.py,
        { color: COLORS.orange },
      );
      plotLine(
        ctx,
        upTo.map((d) => [d.m, 36.5 + d.sweat * 1.2]),
        g2.px,
        g2.py,
        { color: COLORS.blue, width: 1.5, dash: [5, 4] },
      );
      const cur = at(st.m);
      text(ctx, `${Math.round(cur.hr)} 回/分`, 695, 44, { size: 12, align: "right", color: COLORS.red, bold: true });
      text(ctx, `${cur.temp.toFixed(1)} ℃`, 695, 224, { size: 12, align: "right", color: COLORS.orange, bold: true });
      text(ctx, "点線：発汗量（相対）", 470, 392, { size: 12, color: COLORS.blue });
    }

    return { destroy: () => anim.stop() };
  },
};
