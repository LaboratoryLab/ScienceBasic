// 仮説を確かめる実験：脳内のタンパク質の量が状態（冬眠・過食）を引き起こすという仮説を、投与実験で確かめる
import { createCanvas, controls, select, button, note, loop, text, roundRect, arrow, COLORS } from "./lib.js";

// 仮説が正しいとしたときのモデル。脳内の物質の「はたらく量」で状態が決まる。
export const SETUPS = {
  hib: {
    animal: "Q",
    sub: "Z",
    periods: { active: "活動期", special: "冬眠期" },
    // 各時期の量（相対値）
    brain: { active: 0.2, special: 1.0 },
    blood: { active: 1.0, special: 0.2 },
    // 脳内ではたらく量が多い（> 0.6）と特別な状態になる
    high: true,
    states: { normal: "活動状態", special: "冬眠状態" },
    measure: "体温（℃）",
    value: { normal: 37, special: 5 },
    yMax: 40,
    hypothesis: "脳内の Z の量が増えることで、冬眠が引き起こされる",
  },
  eat: {
    animal: "R",
    sub: "P",
    periods: { active: "通常期", special: "過食期" },
    brain: { active: 1.0, special: 0.2 },
    blood: { active: 0.2, special: 1.0 },
    // 脳内ではたらく量が少ない（< 0.6）と特別な状態になる
    high: false,
    states: { normal: "通常の食べる量", special: "過食" },
    measure: "1日に食べる量（相対値）",
    value: { normal: 1, special: 2.2 },
    yMax: 2.5,
    hypothesis: "脳内の P の量が減ることで、過食が引き起こされる",
  },
};
export function outcome(set, period, place, thing) {
  const s = SETUPS[set];
  let brain = s.brain[period];
  if (place === "brain") {
    if (thing === "sub") brain += 1.0;
    if (thing === "anti") brain = 0;
  }
  // 血液中に入れたものは脳内へ移動しない（問題の条件）ので、脳内の量は変わらない
  const special = s.high ? brain > 0.6 : brain < 0.6;
  return { brain, special };
}

export const PRESETS = ["hibernation-01", "hibernation-01-p"];
const PRESET_INFO = {
  "hibernation-01": { set: "hib", title: "授業用の問題：Q と Z（冬眠）" },
  "hibernation-01-p": { set: "eat", title: "問題演習の条件：R と P（過食）" },
};

export default {
  mount(root, { preset } = {}) {
    const { ctx, W, H } = createCanvas(
      root,
      760,
      480,
      "脳内または血液中に物質や抗体を投与したときに状態が変わるかを、仮説が正しい場合のモデルで示す図",
    );
    const info = PRESET_INFO[preset] || { set: "hib", title: "" };
    const st = { set: info.set, title: info.title, period: "active", place: "brain", thing: "sub", rows: [] };
    const ui = controls(root);
    select(ui, {
      label: "問題の設定",
      value: st.set,
      options: [
        { value: "hib", label: "Q と Z（冬眠）" },
        { value: "eat", label: "R と P（過食）" },
      ],
      onChange: (v) => {
        st.set = v;
        st.rows = [];
        fill();
      },
    });
    const pSel = select(ui, { label: "時期", value: st.period, options: [], onChange: (v) => (st.period = v) });
    select(ui, {
      label: "投与する場所",
      value: st.place,
      options: [
        { value: "brain", label: "脳内" },
        { value: "blood", label: "血液中" },
      ],
      onChange: (v) => (st.place = v),
    });
    const tSel = select(ui, { label: "投与するもの", value: st.thing, options: [], onChange: (v) => (st.thing = v) });
    const ui2 = controls(root);
    button(
      ui2,
      "この実験を表に記録する",
      () => {
        const key = `${st.period}|${st.place}|${st.thing}`;
        st.rows = st.rows.filter((r) => r.key !== key);
        st.rows.push({ key, period: st.period, place: st.place, thing: st.thing });
        if (st.rows.length > 6) st.rows.shift();
      },
      false,
    );
    button(ui2, "記録を消す", () => (st.rows = []));
    function fill() {
      const s = SETUPS[st.set];
      pSel.innerHTML = "";
      for (const [v, l] of Object.entries(s.periods)) {
        const o = document.createElement("option");
        o.value = v;
        o.textContent = l;
        pSel.appendChild(o);
      }
      pSel.value = st.period;
      tSel.innerHTML = "";
      for (const [v, l] of [
        ["sub", s.sub],
        ["anti", `抗${s.sub}抗体`],
        ["solvent", `${s.sub} を溶かしていない溶液だけ`],
        ["none", "何もしない"],
      ]) {
        const o = document.createElement("option");
        o.value = v;
        o.textContent = l;
        tSel.appendChild(o);
      }
      tSel.value = st.thing;
    }
    fill();
    note(
      root,
      "この図は<strong>仮説が正しいとした場合</strong>に起こる結果を示すモデル。仮説を立証するには、<strong>何もしなければ起こらない変化</strong>が、脳内の量を変える操作によって起こることを示す必要がある。何もしなくても同じ状態が続く結果（例：もともとその状態の時期にさらに同じ向きの操作をする）は証拠にならない。物質や抗体は脳内と血液中の間を移動しないので、血液中への投与では脳内の量は変わらない。<strong>対照実験</strong>では、物質を溶かしていない同じ量の溶液だけを同じ場所に投与し、操作そのものの影響ではないことを確かめる。",
    );
    const anim = loop(root, () => draw());

    const thingName = (s, t) => ({ sub: s.sub, anti: `抗${s.sub}抗体`, solvent: "溶液だけ", none: "何もしない" })[t];
    function judge(s, period, place, thing) {
      const nat = outcome(st.set, period, "brain", "none").special;
      const res = outcome(st.set, period, place, thing).special;
      if (thing === "none") return { res, nat, color: COLORS.muted, msg: "何もしない個体：その時期のふだんの状態" };
      if (thing === "solvent") return { res, nat, color: COLORS.blue, msg: "対照実験：溶液を入れる操作だけでは変わらない" };
      if (place === "blood") return { res, nat, color: COLORS.muted, msg: "脳内の量は変わらない → 仮説を確かめる証拠にならない" };
      if (res !== nat) return { res, nat, color: COLORS.green, msg: "何もしなければ起こらない変化 → 仮説を立証する結果" };
      return { res, nat, color: COLORS.orange, msg: "何もしなくても同じ状態 → 証拠にならない" };
    }

    function dots(cx, cy, rx, ry, n, color, seed) {
      for (let i = 0; i < n; i++) {
        const a = (i * 2.39996 + seed) % (Math.PI * 2);
        const r = Math.sqrt((i + 0.5) / Math.max(n, 1)) * 0.8;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(cx + Math.cos(a) * r * rx, cy + Math.sin(a) * r * ry, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    function antibodies(cx, cy, rx, ry, n) {
      ctx.strokeStyle = COLORS.purple;
      ctx.lineWidth = 2;
      for (let i = 0; i < n; i++) {
        const a = (i * 2.39996 + 1) % (Math.PI * 2);
        const r = Math.sqrt((i + 0.5) / n) * 0.8;
        const x = cx + Math.cos(a) * r * rx + 6,
          y = cy + Math.sin(a) * r * ry + 6;
        ctx.beginPath();
        ctx.moveTo(x, y + 6);
        ctx.lineTo(x, y);
        ctx.lineTo(x - 4, y - 5);
        ctx.moveTo(x, y);
        ctx.lineTo(x + 4, y - 5);
        ctx.stroke();
      }
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      const s = SETUPS[st.set];
      if (st.title) text(ctx, st.title, 14, 20, { size: 13, bold: true, color: COLORS.purple });
      text(ctx, `仮説：${s.hypothesis}`, 14, 42, { size: 12, bold: true });
      const o = outcome(st.set, st.period, st.place, st.thing);
      const j = judge(s, st.period, st.place, st.thing);

      // からだの図
      ctx.fillStyle = "#faf6f0";
      ctx.strokeStyle = COLORS.muted;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(180, 170, 150, 80, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(70, 150, 48, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // 脳
      ctx.fillStyle = "rgba(123,75,179,0.12)";
      ctx.beginPath();
      ctx.ellipse(66, 140, 32, 24, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = COLORS.purple;
      ctx.stroke();
      text(ctx, "脳内", 66, 102, { size: 12, align: "center", bold: true, color: COLORS.purple });
      // 血管
      ctx.fillStyle = "rgba(208,71,58,0.15)";
      ctx.fillRect(140, 180, 170, 30);
      text(ctx, "血液中", 225, 230, { size: 12, align: "center", bold: true, color: COLORS.red });
      // 物質の量（投与後）
      const blood = s.blood[st.period] + (st.place === "blood" && st.thing === "sub" ? 1 : 0);
      const brainAmt = s.brain[st.period] + (st.place === "brain" && st.thing === "sub" ? 1 : 0);
      dots(66, 140, 30, 22, Math.round(brainAmt * 8), COLORS.orange, 0.3);
      dots(225, 195, 80, 14, Math.round(blood * 8), COLORS.orange, 1.1);
      if (st.thing === "anti") {
        if (st.place === "brain") antibodies(66, 140, 30, 22, 8);
        else antibodies(225, 195, 80, 14, 8);
      }
      // 投与の矢印
      if (st.thing !== "none") {
        const tx = st.place === "brain" ? 66 : 225,
          ty = st.place === "brain" ? 116 : 180;
        arrow(ctx, tx + 40, ty - 50, tx + 6, ty - 6, { color: COLORS.ink, width: 2 });
        text(ctx, `${thingName(s, st.thing)}を投与`, tx + 44, ty - 54, { size: 12, bold: true });
      }
      // 凡例
      ctx.fillStyle = COLORS.orange;
      ctx.beginPath();
      ctx.arc(30, 276, 4, 0, Math.PI * 2);
      ctx.fill();
      text(ctx, `${s.sub}`, 40, 280, { size: 12 });
      ctx.strokeStyle = COLORS.purple;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(80, 282);
      ctx.lineTo(80, 276);
      ctx.lineTo(76, 271);
      ctx.moveTo(80, 276);
      ctx.lineTo(84, 271);
      ctx.stroke();
      text(ctx, `抗${s.sub}抗体（${s.sub}のはたらきを妨げる）`, 92, 280, { size: 12 });
      text(ctx, `脳内ではたらく${s.sub}の量：${o.brain.toFixed(1)}`, 30, 302, { size: 12, color: COLORS.purple, bold: true });

      // グラフ：投与の前後
      const gx = 400,
        gy = 82,
        gw = 330,
        gh = 122;
      text(ctx, s.measure, gx, gy - 8, { size: 12, color: COLORS.muted });
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(gx, gy);
      ctx.lineTo(gx, gy + gh);
      ctx.lineTo(gx + gw, gy + gh);
      ctx.stroke();
      const px = (d) => gx + (d / 10) * gw;
      const py = (v) => gy + gh - (v / s.yMax) * gh;
      for (let d = 0; d <= 10; d += 2) text(ctx, `${d}日`, px(d), gy + gh + 16, { size: 12, align: "center", color: COLORS.muted });
      for (const v of [s.value.normal, s.value.special])
        text(ctx, String(v), gx - 6, py(v) + 4, { size: 12, align: "right", color: COLORS.muted });
      const val = (sp) => (sp ? s.value.special : s.value.normal);
      const series = (after) => {
        const pts = [];
        for (let d = 0; d <= 10; d += 0.1) {
          const k = Math.min(1, Math.max(0, (d - 3) / 1.5));
          pts.push([d, val(j.nat) + (val(after) - val(j.nat)) * k]);
        }
        return pts;
      };
      const plot = (pts, color, dash) => {
        ctx.strokeStyle = color;
        ctx.lineWidth = 3;
        ctx.setLineDash(dash);
        ctx.beginPath();
        pts.forEach(([d, v], i) => (i ? ctx.lineTo(px(d), py(v)) : ctx.moveTo(px(d), py(v))));
        ctx.stroke();
        ctx.setLineDash([]);
      };
      plot(series(j.nat), COLORS.muted, [6, 5]);
      plot(series(j.res), COLORS.red, []);
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(px(3), gy);
      ctx.lineTo(px(3), gy + gh);
      ctx.stroke();
      text(ctx, "投与", px(3) - 4, gy + gh - 4, { size: 12, align: "right" });
      text(ctx, "── 投与した個体", gx + gw, gy - 26, { size: 12, align: "right", color: COLORS.red });
      text(ctx, "- - 何もしない個体", gx + gw, gy - 8, { size: 12, align: "right", color: COLORS.muted });

      // 結果と判定
      roundRect(ctx, 380, 228, 366, 70, 10);
      ctx.fillStyle = "#ffffff";
      ctx.fill();
      ctx.strokeStyle = j.color;
      ctx.lineWidth = 2;
      ctx.stroke();
      text(ctx, `${s.periods[st.period]} → 投与後：${j.res ? s.states.special : s.states.normal}`, 394, 252, { size: 13, bold: true });
      text(ctx, j.msg, 394, 280, { size: 12, bold: true, color: j.color });

      // 記録の表
      const ty0 = 326;
      text(ctx, "記録した実験（仮説が正しい場合の結果）", 14, ty0, { size: 13, bold: true });
      const cols = [14, 84, 154, 300, 430, 560];
      const heads = ["時期", "場所", "投与するもの", "投与後", "何もしない場合", "判定"];
      heads.forEach((h, i) => text(ctx, h, cols[i], ty0 + 24, { size: 12, bold: true, color: COLORS.muted }));
      ctx.strokeStyle = COLORS.line;
      ctx.beginPath();
      ctx.moveTo(14, ty0 + 30);
      ctx.lineTo(746, ty0 + 30);
      ctx.stroke();
      if (!st.rows.length) text(ctx, "「この実験を表に記録する」を押すと、ここに並ぶ", 14, ty0 + 50, { size: 12, color: COLORS.muted });
      st.rows.forEach((r, i) => {
        const y = ty0 + 48 + i * 20;
        const jj = judge(s, r.period, r.place, r.thing);
        const short =
          jj.color === COLORS.green
            ? "立証する"
            : jj.color === COLORS.blue
              ? "対照"
              : jj.color === COLORS.muted && r.thing === "none"
                ? "—"
                : "証拠にならない";
        const cells = [
          s.periods[r.period],
          r.place === "brain" ? "脳内" : "血液中",
          thingName(s, r.thing),
          jj.res ? s.states.special : s.states.normal,
          jj.nat ? s.states.special : s.states.normal,
          short,
        ];
        cells.forEach((c, k) => text(ctx, c, cols[k], y, { size: 12, color: k === 5 ? jj.color : COLORS.ink, bold: k === 5 }));
      });
    }

    return { destroy: () => anim.stop() };
  },
};
