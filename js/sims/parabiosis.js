// 並体結合：2匹のマウスの血管をつないで血液を行き来させ、ホルモンをつくれない系統・受容体がない系統を見分ける
import { createCanvas, controls, select, button, note, loop, text, roundRect, clamp, COLORS } from "./lib.js";

// 自分の血液に残るホルモンの割合（つないだ血管を通る血液は一部なので、自分の分泌した分がやや多い）
const OWN = 0.5625;
export const SETUPS = {
  fat: {
    hormone: "S",
    measure: "体脂肪の量（正常なマウス＝1）",
    yMin: 0,
    yMax: 2.4,
    strains: {
      normal: { name: "正常なマウス", make: true, rec: true },
      P: { name: "系統 P", make: false, rec: true },
      Q: { name: "系統 Q", make: true, rec: false },
    },
    // ホルモンの分泌量：脂肪組織の量に比例
    prod: (x) => x,
    // ホルモンの濃度 h のときに落ち着く体脂肪の量
    target: (h, rec) => (!rec ? 2 : h < 0.4 ? 2 : h <= 1.2 ? 1 : Math.max(0.3, 1 - (h - 1.2))),
    alone: { normal: 1, P: 2, Q: 2 },
    // 問題の表（言葉）
    table: {
      "normal|P": ["変化しない", "食べる量が減り、やせた"],
      "normal|Q": ["食べる量が減り、やせた", "変化しない"],
    },
  },
  o2: {
    hormone: "K",
    measure: "酸素消費量（相対値）",
    yMin: 40,
    yMax: 140,
    strains: {
      normal: { name: "正常なマウス", make: true, rec: true },
      U: { name: "系統 U", make: true, rec: false },
      V: { name: "系統 V", make: false, rec: true },
    },
    // 代謝が低いほど分泌が増える（負のフィードバック）
    prod: (x) => (100 / x) ** 2,
    target: (h, rec) => (!rec ? 60 : h < 0.5 ? 60 + 80 * h : h <= 1.2 ? 100 : 100 + 49.3 * (h - 1.2)),
    alone: { normal: 100, U: 60, V: 60 },
    table: {
      "normal|U": [120, 60],
      "normal|V": [100, 95],
    },
  },
};
// 2匹をつないで十分に時間がたったあとの値
export function steady(set, a, b) {
  const s = SETUPS[set];
  let x = [s.alone[a], s.alone[b]];
  for (let i = 0; i < 400; i++) x = stepOnce(s, [a, b], x, 0.1).x;
  return x;
}
function stepOnce(s, ids, x, dt) {
  const p = ids.map((id, i) => (s.strains[id].make ? s.prod(x[i]) : 0));
  const h = [OWN * p[0] + (1 - OWN) * p[1], OWN * p[1] + (1 - OWN) * p[0]];
  const nx = x.map((v, i) => v + (s.target(h[i], s.strains[ids[i]].rec) - v) * Math.min(1, dt));
  return { x: nx, h };
}

export const PRESETS = ["parabiosis-01", "parabiosis-01-p"];
const PRESET_INFO = {
  "parabiosis-01": { set: "fat", a: "normal", b: "P", title: "授業用の問題：ホルモン S と系統 P・Q" },
  "parabiosis-01-p": { set: "o2", a: "normal", b: "U", title: "問題演習の条件：ホルモン K と系統 U・V" },
};
const WEEKS = 6;

export default {
  mount(root, { preset } = {}) {
    const { ctx, W, H } = createCanvas(root, 760, 480, "2匹のマウスの血管をつないだときのホルモンの濃度と体の変化を示す図");
    const info = PRESET_INFO[preset] || { set: "fat", a: "normal", b: "P", title: "" };
    const st = { set: info.set, a: info.a, b: info.b, title: info.title, reveal: false, t: 0, hist: [] };
    const ui = controls(root);
    select(ui, {
      label: "問題の設定",
      value: st.set,
      options: [
        { value: "fat", label: "ホルモン S（食欲を抑える）" },
        { value: "o2", label: "ホルモン K（代謝を高める）" },
      ],
      onChange: (v) => {
        st.set = v;
        const ids = Object.keys(SETUPS[v].strains);
        st.a = ids[0];
        st.b = ids[1];
        fill();
        reset();
      },
    });
    const aSel = select(ui, { label: "左のマウス", value: st.a, options: [], onChange: (v) => ((st.a = v), reset()) });
    const bSel = select(ui, { label: "右のマウス", value: st.b, options: [], onChange: (v) => ((st.b = v), reset()) });
    select(ui, {
      label: "系統の性質",
      value: "hide",
      options: [
        { value: "hide", label: "かくす（結果から考える）" },
        { value: "show", label: "見せる" },
      ],
      onChange: (v) => (st.reveal = v === "show"),
    });
    button(ui, "はじめから", () => reset());
    function fill() {
      const s = SETUPS[st.set];
      for (const [sel, v] of [
        [aSel, st.a],
        [bSel, st.b],
      ]) {
        sel.innerHTML = "";
        for (const [k, m] of Object.entries(s.strains)) {
          const o = document.createElement("option");
          o.value = k;
          o.textContent = m.name;
          sel.appendChild(o);
        }
        sel.value = v;
      }
    }
    fill();
    function reset() {
      const s = SETUPS[st.set];
      st.t = 0;
      st.x = [s.alone[st.a], s.alone[st.b]];
      st.hist = [[0, ...st.x]];
    }
    reset();
    note(
      root,
      "2匹の血管をつなぐと（<strong>並体結合</strong>）、ホルモンは血液にのって相手のからだにも届く。ホルモンを<strong>つくれない</strong>系統は、相手のホルモンを受け取れば反応する。<strong>受容体がない</strong>系統はホルモンがあっても反応しないので、からだの状態は変わらない。そのうえ、ホルモンが効かないために分泌を抑える調節がはたらかず（太って脂肪組織が多い・代謝が低いままなど）、血液中のホルモンが多くなり、相手のマウスに強くはたらく。数値は問題の傾向に合わせたモデル（つないだ血管を通る血液は一部なので、自分の分泌したホルモンの方がやや多く残るとした）。",
    );

    const anim = loop(root, (dt) => {
      const s = SETUPS[st.set];
      if (dt > 0 && st.t < WEEKS) {
        const step = Math.min(dt * 1.2, WEEKS - st.t);
        st.x = stepOnce(s, [st.a, st.b], st.x, step * 1.5).x;
        st.t += step;
        st.hist.push([st.t, ...st.x]);
      }
      draw();
    });

    function mouse(cx, cy, scale, label, m, conc, val, s) {
      const rx = 52 * scale,
        ry = 34 * scale;
      ctx.fillStyle = "#f1ece6";
      ctx.strokeStyle = COLORS.muted;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx + (cx < W / 2 ? -rx : rx), cy - 10, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      text(ctx, label, cx, cy - ry - 30, { size: 14, align: "center", bold: true });
      const mk = st.reveal ? (m.make ? `${s.hormone} をつくれる` : `${s.hormone} をつくれない`) : `${s.hormone} をつくれる？`;
      const rc = st.reveal ? (m.rec ? "受容体がある" : "受容体がない") : "受容体は？";
      text(ctx, `${mk}／${rc}`, cx, cy - ry - 12, {
        size: 12,
        align: "center",
        color: st.reveal ? (m.make && m.rec ? COLORS.muted : COLORS.red) : COLORS.muted,
      });
      text(ctx, `血液中の ${s.hormone}：${conc.toFixed(2)}`, cx, cy + ry + 22, {
        size: 12,
        align: "center",
        color: COLORS.orange,
        bold: true,
      });
      text(ctx, val, cx, cy + ry + 42, { size: 12, align: "center" });
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      const s = SETUPS[st.set];
      const ids = [st.a, st.b];
      if (st.title) text(ctx, st.title, 14, 20, { size: 13, bold: true, color: COLORS.purple });
      const { h } = stepOnce(s, ids, st.x, 0);
      const joined = st.t > 0;
      const shown = joined ? h : ids.map((id, i) => (s.strains[id].make ? s.prod(st.x[i]) : 0));
      // 血管
      const cy = 140;
      if (joined) {
        ctx.fillStyle = "rgba(208,71,58,0.25)";
        roundRect(ctx, 180, cy - 8, 400, 16, 8);
        ctx.fill();
        const n = Math.round(clamp((shown[0] + shown[1]) * 4, 0, 24));
        for (let i = 0; i < n; i++) {
          const f = (i / n + st.t * 0.3) % 1;
          ctx.fillStyle = COLORS.orange;
          ctx.beginPath();
          ctx.arc(256 + 248 * f, cy + ((i % 2) * 2 - 1) * 3, 3, 0, Math.PI * 2);
          ctx.fill();
        }
        text(ctx, "血管をつないだ（血液が行き来する）", 380, cy - 16, { size: 12, align: "center", color: COLORS.red });
      } else text(ctx, "▶ スタートで血管をつなぐ", 380, cy + 4, { size: 13, align: "center", color: COLORS.muted });
      ids.forEach((id, i) => {
        const m = s.strains[id];
        const scale = st.set === "fat" ? 0.7 + 0.35 * st.x[i] : 1.1;
        const val = st.set === "fat" ? `体脂肪 ${st.x[i].toFixed(2)}` : `酸素消費量 ${Math.round(st.x[i])}`;
        const label = ids[0] === ids[1] ? `${m.name}（${i ? "右" : "左"}）` : m.name;
        mouse(i ? 610 : 150, cy, scale, label, m, shown[i], val, s);
      });
      text(ctx, `${Math.min(WEEKS, st.t).toFixed(1)} 週`, 746, 20, { size: 12, align: "right", color: COLORS.muted });

      // グラフ
      const gx = 80,
        gy = 262,
        gw = 440,
        gh = 170;
      const px = (t) => gx + (t / WEEKS) * gw;
      const py = (v) => gy + gh - ((v - s.yMin) / (s.yMax - s.yMin)) * gh;
      text(ctx, s.measure, gx, gy - 8, { size: 12, color: COLORS.muted });
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(gx, gy);
      ctx.lineTo(gx, gy + gh);
      ctx.lineTo(gx + gw, gy + gh);
      ctx.stroke();
      for (let w = 0; w <= WEEKS; w += 1) text(ctx, `${w}週`, px(w), gy + gh + 16, { size: 12, align: "center", color: COLORS.muted });
      const ticks = st.set === "fat" ? [0, 1, 2] : [60, 100, 140];
      for (const v of ticks) text(ctx, String(v), gx - 6, py(v) + 4, { size: 12, align: "right", color: COLORS.muted });
      const colors = [COLORS.blue, COLORS.red];
      [0, 1].forEach((k) => {
        ctx.strokeStyle = colors[k];
        ctx.lineWidth = 3;
        ctx.setLineDash(k ? [7, 4] : []);
        ctx.beginPath();
        st.hist.forEach((r, i) => (i ? ctx.lineTo(px(r[0]), py(r[1 + k])) : ctx.moveTo(px(r[0]), py(r[1 + k]))));
        ctx.stroke();
        ctx.setLineDash([]);
      });
      text(ctx, `── 左：${s.strains[st.a].name}`, gx + 10, gy + 14, { size: 12, color: COLORS.blue });
      text(ctx, `- - 右：${s.strains[st.b].name}`, gx + 200, gy + 14, { size: 12, color: COLORS.red });

      // 右：結果のまとめ
      const rx = 548;
      roundRect(ctx, rx, gy - 10, 198, gh + 30, 10);
      ctx.fillStyle = "#ffffff";
      ctx.fill();
      ctx.strokeStyle = COLORS.line;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      text(ctx, "つなぐ前 → いま", rx + 12, gy + 12, { size: 13, bold: true });
      const fmt = (v) => (st.set === "fat" ? v.toFixed(2) : String(Math.round(v)));
      ids.forEach((id, i) => {
        const before = s.alone[id];
        const d = st.x[i] - before;
        const tol = st.set === "fat" ? 0.05 : 2;
        const word = !joined
          ? ""
          : st.set === "fat"
            ? d < -tol
              ? "やせる"
              : d > tol
                ? "太る"
                : "変化しない"
            : d > tol
              ? "増える"
              : d < -tol
                ? "減る"
                : "変化しない";
        const y = gy + 40 + i * 44;
        text(ctx, `${i ? "右" : "左"}：${s.strains[id].name}`, rx + 12, y, { size: 12, color: colors[i], bold: true });
        text(ctx, `${fmt(before)} → ${fmt(st.x[i])}  ${word}`, rx + 12, y + 20, { size: 12 });
      });
      const key = `${st.a}|${st.b}`;
      const tab = s.table[key];
      if (tab) {
        text(ctx, "問題の表", rx + 12, gy + 140, { size: 12, bold: true, color: COLORS.purple });
        const f = (v, id) => (typeof v === "number" ? `${s.alone[id]} → ${v}` : v);
        text(ctx, `左：${f(tab[0], st.a)}`, rx + 12, gy + 160, { size: 12, color: COLORS.purple });
        text(ctx, `右：${f(tab[1], st.b)}`, rx + 12, gy + 180, { size: 12, color: COLORS.purple });
      } else if (st.a !== "normal" && st.b !== "normal" && st.a !== st.b) {
        text(ctx, "問題の表にない組合せ", rx + 12, gy + 150, { size: 12, color: COLORS.purple, bold: true });
        text(ctx, "（予想を確かめる）", rx + 12, gy + 170, { size: 12, color: COLORS.purple });
      }
    }

    return { destroy: () => anim.stop() };
  },
};
