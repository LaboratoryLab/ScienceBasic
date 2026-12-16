// ハロゲンの酸化力：ハロゲンの単体（水溶液）をハロゲン化カリウム水溶液に加え、反応するかどうかと色の変化を見る
import { createCanvas, controls, select, slider, button, note, loop, text, arrow, roundRect, COLORS } from "./lib.js";

// 酸化力の強い順に並べたときの順位（小さいほど強い）
export const HAL = {
  Cl: { x2: "Cl₂", ion: "Cl⁻", water: "塩素水", rank: 0, color: "#eef3c4", colorName: "淡い黄緑色" },
  Br: { x2: "Br₂", ion: "Br⁻", water: "臭素水", rank: 1, color: "#e9a15a", colorName: "黄色〜赤褐色" },
  I: { x2: "I₂", ion: "I⁻", water: "ヨウ素液", rank: 2, color: "#9a5a2a", colorName: "褐色" },
};
const SALT = { Cl: "KCl", Br: "KBr", I: "KI" };

// 加えたハロゲン add を、陰イオン ion を含む水溶液に入れたときの結果
export function react(add, ion) {
  if (add === ion) return { same: true, ok: false };
  const ok = HAL[add].rank < HAL[ion].rank;
  return { ok, made: ok ? ion : add };
}

const PRESET_DATA = {
  "halogen-redox-01": { add: "Cl", sol: "Br", basis: "ion", amt: 1, tag: "授業用の問題の条件：塩素水を KBr 水溶液に加える（Br⁻ 1 mol）" },
  "halogen-redox-01-p": {
    add: "Cl",
    sol: "C",
    hidden: { A: "Cl", B: "Br", C: "I" },
    adds: ["Cl", "Br"],
    basis: "x2",
    amt: 0.05,
    tag: "問題演習の条件：試験管 A〜C に塩素水・臭素水を加える（Cl₂ 0.050 mol）",
  },
};
export const PRESETS = Object.keys(PRESET_DATA);

export default {
  mount(root, { preset } = {}) {
    const pd = PRESET_DATA[preset] || {};
    const { ctx, W, H } = createCanvas(root, 760, 500, "ハロゲンの単体をハロゲン化物イオンの水溶液に加える");
    const hidden = pd.hidden || null;
    const tubes = hidden ? Object.keys(hidden) : ["Cl", "Br", "I"];
    const st = { add: pd.add || "Cl", sol: pd.sol || "Br", starch: false, reveal: false, basis: pd.basis || "x2", amt: pd.amt || 0.1 };
    const rec = {}; // 試した組合せ  rec[add][tube] = 結果
    const ionOf = (t) => (hidden ? hidden[t] : t);
    const record = () => ((rec[st.add] ||= {})[st.sol] = react(st.add, ionOf(st.sol)));
    record();
    const tubeName = (t) => (hidden ? (st.reveal ? `${t}（${SALT[hidden[t]]}）` : `試験管 ${t}`) : `${SALT[t]} 水溶液`);

    const ui = controls(root);
    select(ui, {
      label: "加えるもの",
      value: st.add,
      options: (pd.adds || ["Cl", "Br", "I"]).map((k) => ({ value: k, label: `${HAL[k].water}（${HAL[k].x2}）` })),
      onChange: (v) => ((st.add = v), record()),
    });
    select(ui, {
      label: "加える先",
      value: st.sol,
      options: tubes.map((t) => ({ value: t, label: hidden ? `試験管 ${t}` : `${SALT[t]} 水溶液` })),
      onChange: (v) => ((st.sol = v), record()),
    });
    select(ui, {
      label: "デンプン水溶液",
      value: "no",
      options: [
        { value: "no", label: "加えない" },
        { value: "yes", label: "加える" },
      ],
      onChange: (v) => (st.starch = v === "yes"),
    });
    if (hidden) {
      const b = button(ui, "中身を見る", () => {
        st.reveal = !st.reveal;
        b.textContent = st.reveal ? "中身を隠す" : "中身を見る";
      });
    }
    const u2 = controls(root);
    select(u2, {
      label: "量の基準",
      value: st.basis,
      options: [
        { value: "x2", label: "加えたハロゲン単体の物質量" },
        { value: "ion", label: "反応した陰イオンの物質量" },
      ],
      onChange: (v) => (st.basis = v),
    });
    slider(u2, {
      label: "物質量",
      min: 0.01,
      max: 1,
      step: 0.01,
      value: st.amt,
      format: (v) => `${v.toFixed(2)} mol`,
      onInput: (v) => (st.amt = v),
    });
    note(
      root,
      "ハロゲンの単体は相手から電子を奪う<strong>酸化剤</strong>で、酸化力は <strong>F₂ ＞ Cl₂ ＞ Br₂ ＞ I₂</strong>。酸化力の強い単体は、弱いハロゲンの陰イオンから電子を奪う（例：Cl₂ ＋ 2Br⁻ → 2Cl⁻ ＋ Br₂）。逆の組合せでは反応しない。単体 X₂ 1 mol は電子 2 mol を受け取り、陰イオン X⁻ 1 mol は電子 1 mol を失う。K⁺ は反応に関わらない。I₂ ができるとデンプンで青紫色になる（ヨウ素デンプン反応）。色は見た目の目安。ここでは F₂ は扱わない。",
    );
    loop(root, () => draw());

    // 有効数字 2 けた
    const fmt = (v) => v.toPrecision(2);

    function tube(x, y, color, label) {
      const w = 56,
        h = 210;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(x, y + 60);
      ctx.lineTo(x, y + h - w / 2);
      ctx.arc(x + w / 2, y + h - w / 2, w / 2, Math.PI, 0, true);
      ctx.lineTo(x + w, y + 60);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + h - w / 2);
      ctx.arc(x + w / 2, y + h - w / 2, w / 2, Math.PI, 0, true);
      ctx.lineTo(x + w, y);
      ctx.stroke();
      text(ctx, label, x + w / 2, y + h + 22, { size: 13, bold: true, align: "center" });
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      if (pd.tag) text(ctx, pd.tag, 14, 22, { size: 13, bold: true, color: COLORS.purple });
      const ion = ionOf(st.sol);
      const r = react(st.add, ion);
      const A = HAL[st.add],
        B = HAL[ion];
      // 試験管
      let color = A.color,
        cname = `${A.water}の色のまま`;
      if (r.ok) {
        color = HAL[r.made].color;
        cname = `${HAL[r.made].colorName}になった（${HAL[r.made].x2} ができた）`;
      } else if (st.add === "Cl") cname = "色は変わらなかった";
      const iod = (r.ok && r.made === "I") || st.add === "I";
      if (st.starch && iod) {
        color = "#3b2f8f";
        cname = "青紫色になった（I₂ がある）";
      }
      tube(60, 60, color, tubeName(st.sol));
      text(ctx, `＋ ${A.water}${st.starch ? "、デンプン" : ""}`, 88, 52, { size: 12, align: "center", color: COLORS.muted });
      // 結果と式
      const x0 = 190;
      text(ctx, cname, x0, 72, { size: 15, bold: true, color: r.ok ? COLORS.orange : COLORS.ink });
      const masked = hidden && !st.reveal;
      if (masked) {
        text(ctx, r.ok ? "反応が起こった" : "反応は起こらなかった", x0, 104, { size: 15, bold: true });
        text(ctx, "色の変化から中身を考える（「中身を見る」で反応式と物質量の計算が出る）", x0, 130, { size: 13, color: COLORS.muted });
      } else if (r.same) text(ctx, "同じハロゲンどうしなので変化なし（表の －）", x0, 104, { size: 14, color: COLORS.muted });
      else if (!r.ok) {
        text(ctx, `反応しない：${A.x2} は ${B.ion} から電子を奪えない`, x0, 104, { size: 15, bold: true });
        text(ctx, `→ ${A.x2} の酸化力は ${B.x2} より弱い`, x0, 130, { size: 14, color: COLORS.blue });
      } else {
        const ln = `${A.x2} ＋ 2${B.ion} → 2${A.ion} ＋ ${B.x2}`;
        text(ctx, ln, x0, 106, { size: 19, bold: true });
        // 電子の移動（陰イオン 2 個から X₂ 1 個へ）
        for (let i = 0; i < 2; i++) {
          const iy = 146 + i * 46;
          ctx.fillStyle = "#e6dcf3";
          roundRect(ctx, x0 + 10, iy - 18, 60, 30, 14);
          ctx.fill();
          text(ctx, B.ion, x0 + 40, iy + 3, { size: 14, bold: true, align: "center" });
          arrow(ctx, x0 + 76, iy - 3, 452, 166 + (i ? 6 : -6), { color: COLORS.orange, width: 2, head: 7 });
          text(ctx, "e⁻", x0 + 150, iy + (i ? 12 : -10), { size: 13, bold: true, color: COLORS.orange });
        }
        ctx.fillStyle = "#dff0d8";
        roundRect(ctx, 458, 151, 64, 30, 14);
        ctx.fill();
        text(ctx, A.x2, 490, 172, { size: 14, bold: true, align: "center" });
        text(ctx, `${B.ion} は電子を失う（酸化される）→ ${B.x2}`, x0, 236, { size: 13, color: COLORS.ink });
        text(ctx, `${A.x2} は電子を受け取る（還元される）→ 酸化剤`, x0, 258, { size: 13, color: COLORS.green, bold: true });
        text(ctx, `→ ${A.x2} の酸化力は ${B.x2} より強い`, 540, 172, { size: 14, color: COLORS.blue, bold: true });
      }
      // 量の計算
      let y = 296;
      if (!masked && r.ok) {
        const nx2 = st.basis === "x2" ? st.amt : st.amt / 2;
        const nion = nx2 * 2;
        text(ctx, "物質量と電子", x0, y, { size: 13, bold: true, color: COLORS.purple });
        y += 24;
        text(ctx, `${A.x2} ${fmt(nx2)} mol ＋ ${B.ion} ${fmt(nion)} mol（係数 1 : 2）`, x0, y, { size: 14 });
        y += 24;
        text(ctx, `${A.x2} 1 個は電子 2 個を受け取る → ${A.x2} が受け取る電子：${fmt(nx2)} × 2 ＝ ${fmt(nion)} mol`, x0, y, {
          size: 13,
          bold: st.basis === "x2",
          color: st.basis === "x2" ? COLORS.orange : COLORS.ink,
        });
        y += 22;
        text(ctx, `${B.ion} 1 個は電子 1 個を失う → ${B.ion} が失う電子：${fmt(nion)} × 1 ＝ ${fmt(nion)} mol`, x0, y, {
          size: 13,
          bold: st.basis === "ion",
          color: st.basis === "ion" ? COLORS.orange : COLORS.ink,
        });
      } else if (!masked) text(ctx, "反応しないので電子は移動しない", x0, y, { size: 13, color: COLORS.muted });
      // 記録
      const ty = 410;
      text(ctx, "試した結果", 20, ty - 26, { size: 13, bold: true, color: COLORS.purple });
      const adds = pd.adds || ["Cl", "Br", "I"];
      const cw = 96;
      tubes.forEach((t, j) =>
        text(ctx, hidden ? (st.reveal ? `${t}(${SALT[hidden[t]]})` : t) : SALT[t], 120 + j * cw, ty, {
          size: 12,
          bold: true,
          color: COLORS.muted,
          align: "center",
        }),
      );
      adds.forEach((a, i) => {
        const yy = ty + 22 + i * 22;
        text(ctx, HAL[a].x2, 20, yy, { size: 13, bold: true });
        tubes.forEach((t, j) => {
          const rr = rec[a] && rec[a][t];
          const s = !rr ? "・" : rr.same && !hidden ? "－" : rr.ok ? "反応" : "なし";
          text(ctx, s, 120 + j * cw, yy, {
            size: 13,
            align: "center",
            color: rr && rr.ok ? COLORS.orange : COLORS.ink,
            bold: a === st.add && t === st.sol,
          });
        });
      });
      // わかったこと
      const kx = 430;
      let ky = ty - 26;
      text(ctx, "わかったこと", kx, ky, { size: 13, bold: true, color: COLORS.purple });
      ky += 24;
      if (hidden) {
        for (const t of tubes) {
          const c = rec.Cl && rec.Cl[t],
            b = rec.Br && rec.Br[t];
          let s = "まだ決まらない";
          if (b && b.ok) s = "臭素水でも変化 → I⁻（KI）";
          else if (c && c.ok && b) s = "塩素水だけで変化 → Br⁻（KBr）";
          else if (c && b && !c.ok) s = "どちらでも変化なし → Cl⁻（KCl）";
          text(ctx, `${t}：${s}`, kx, ky, { size: 13 });
          ky += 22;
        }
      } else {
        const strong = (a, b) => {
          const rr = rec[a] && rec[a][b];
          const rv = rec[b] && rec[b][a];
          return (rr && rr.ok) || (rv && !rv.ok && !rv.same);
        };
        const pairs = [
          ["Cl", "Br"],
          ["Cl", "I"],
          ["Br", "I"],
        ];
        let known = 0;
        for (const [a, b] of pairs)
          if (strong(a, b)) {
            text(ctx, `${HAL[a].x2} ＞ ${HAL[b].x2}`, kx, ky, { size: 13 });
            ky += 22;
            known++;
          }
        if (!known) text(ctx, "組合せを変えて試す", kx, ky, { size: 13, color: COLORS.muted });
        else if (strong("Cl", "Br") && strong("Br", "I"))
          text(ctx, "酸化力：Cl₂ ＞ Br₂ ＞ I₂", kx + 110, ty + 22, { size: 14, bold: true, color: COLORS.green });
      }
    }
  },
};
