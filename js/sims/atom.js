// 原子の構造と電子配置：原子番号1〜20の電子殻と価電子、イオンになったときの電子配置
import { createCanvas, controls, slider, select, note, loop, text, roundRect, COLORS } from "./lib.js";

export const ELEMENTS = [
  null,
  ["H", "水素"], ["He", "ヘリウム"], ["Li", "リチウム"], ["Be", "ベリリウム"], ["B", "ホウ素"],
  ["C", "炭素"], ["N", "窒素"], ["O", "酸素"], ["F", "フッ素"], ["Ne", "ネオン"],
  ["Na", "ナトリウム"], ["Mg", "マグネシウム"], ["Al", "アルミニウム"], ["Si", "ケイ素"], ["P", "リン"],
  ["S", "硫黄"], ["Cl", "塩素"], ["Ar", "アルゴン"], ["K", "カリウム"], ["Ca", "カルシウム"],
];
const NOBLE = [2, 10, 18];
const SHELLS = ["K", "L", "M", "N"];

// 電子の数 n を K・L・M・N 殻に入れる（原子番号20までの順）
export function config(n) {
  const out = [];
  const cap = [2, 8, 8, 2];
  let rest = n;
  for (const c of cap) {
    if (rest <= 0) break;
    out.push(Math.min(c, rest));
    rest -= c;
  }
  return out;
}

export function valence(z) {
  if (NOBLE.includes(z)) return 0;
  const c = config(z);
  return c[c.length - 1];
}

// 典型的なイオンの電荷（なりにくいものは 0）
export function ionCharge(z) {
  const v = valence(z);
  if (!v || z === 1 || [4, 5, 6, 14].includes(z)) return z === 1 ? 1 : 0;
  if (v <= 3) return v;
  if (v >= 5) return -(8 - v);
  return 0;
}

export function period(z) {
  return config(z).length;
}

export default {
  mount(root) {
    const { ctx, W, H } = createCanvas(root, 720, 380, "原子の電子殻と電子配置");
    const ui = controls(root);
    const st = { z: 11, mode: "atom", t: 0 };
    slider(ui, { label: "原子番号", min: 1, max: 20, value: st.z, format: (v) => `${Math.round(v)}（${ELEMENTS[Math.round(v)][0]}）`, onInput: (v) => (st.z = Math.round(v)) });
    select(ui, {
      label: "表示",
      value: st.mode,
      options: [
        { value: "atom", label: "原子" },
        { value: "ion", label: "イオンにする" },
      ],
      onChange: (v) => (st.mode = v),
    });
    note(
      root,
      "原子は、中心の原子核（陽子と中性子）と、そのまわりの電子殻にある電子からなる。電子は内側の K 殻（最大2個）から順に入る。最も外側の殻の電子（価電子）の数が同じ元素は性質が似る。イオンになるときは、電子を失ったり受け取ったりして、近い貴ガス（He・Ne・Ar）と同じ電子配置になる。",
    );
    const anim = loop(root, () => draw());

    function draw() {
      ctx.clearRect(0, 0, W, H);
      const z = st.z;
      const [sym, name] = ELEMENTS[z];
      const q = st.mode === "ion" ? ionCharge(z) : 0;
      const ne = z - q;
      const c = config(ne);
      const cx = 200,
        cy = 190;
      // 原子核
      ctx.fillStyle = COLORS.red;
      ctx.beginPath();
      ctx.arc(cx, cy, 18, 0, Math.PI * 2);
      ctx.fill();
      text(ctx, `+${z}`, cx, cy, { size: 13, color: "#fff", align: "center", base: "middle", bold: true });
      // 電子殻
      const radii = [44, 76, 108, 140];
      for (let i = 0; i < 4; i++) {
        ctx.strokeStyle = i < c.length ? COLORS.line : COLORS.grid;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(cx, cy, radii[i], 0, Math.PI * 2);
        ctx.stroke();
        text(ctx, SHELLS[i], cx + radii[i] + 4, cy - 6, { size: 12, color: COLORS.muted });
      }
      c.forEach((n, i) => {
        const outer = i === c.length - 1 && !NOBLE.includes(ne) && q === 0;
        for (let k = 0; k < n; k++) {
          const a = (k / n) * Math.PI * 2 - Math.PI / 2;
          ctx.fillStyle = outer ? COLORS.orange : COLORS.blue;
          ctx.beginPath();
          ctx.arc(cx + radii[i] * Math.cos(a), cy + radii[i] * Math.sin(a), 6, 0, Math.PI * 2);
          ctx.fill();
        }
      });
      // 情報パネル
      const x0 = 400;
      roundRect(ctx, x0, 30, 300, 320, 10);
      ctx.fillStyle = "#f6faf8";
      ctx.fill();
      const qs = q === 0 ? "" : `${Math.abs(q) === 1 ? "" : Math.abs(q)}${q > 0 ? "+" : "−"}`;
      text(ctx, `${sym}${qs}`, x0 + 20, 74, { size: 30, bold: true });
      text(ctx, name + (q ? "のイオン" : "原子"), x0 + 20 + (sym.length + qs.length) * 20 + 12, 72, { size: 14, color: COLORS.muted });
      const rows = [
        ["陽子の数", `${z}`],
        ["電子の数", `${ne}`],
        ["電子配置", c.map((n, i) => `${SHELLS[i]}${n}`).join(" ")],
        ["周期", `第${period(z)}周期`],
        ["価電子の数", q ? "—" : `${valence(z)}`],
      ];
      rows.forEach(([k, v], i) => {
        text(ctx, k, x0 + 20, 120 + i * 30, { size: 13, color: COLORS.muted });
        text(ctx, v, x0 + 120, 120 + i * 30, { size: 14, bold: true });
      });
      let msg;
      if (st.mode === "atom") {
        msg = NOBLE.includes(z) ? "貴ガス：電子配置が安定で、ほかの原子と結びつきにくい" : z === 1 ? "価電子1個。電子を1個失うと H⁺ になる" : `価電子 ${valence(z)} 個（橙色）`;
      } else if (q === 0) {
        msg = NOBLE.includes(z) ? "貴ガスはイオンになりにくい" : "この原子は単原子イオンになりにくい";
      } else {
        const ref = { 2: "He", 10: "Ne", 18: "Ar", 0: "（電子なし）" }[ne] || "";
        msg = q > 0 ? `電子を ${q} 個失って陽イオンに。${ref} と同じ配置` : `電子を ${-q} 個受け取って陰イオンに。${ref} と同じ配置`;
      }
      const lines = msg.match(/.{1,19}/g);
      lines.forEach((l, i) => text(ctx, l, x0 + 20, 290 + i * 20, { size: 13, color: q > 0 ? COLORS.red : q < 0 ? COLORS.blue : COLORS.green, bold: true }));
    }
    return { destroy: () => anim.stop() };
  },
};
