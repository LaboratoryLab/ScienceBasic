// 分子の電子式・形・極性、配位結合、水素化合物の沸点
import { createCanvas, controls, select, button, note, loop, text, arrow, axes, plotLine, COLORS } from "./lib.js";

// 電気陰性度（ポーリングの値の目安）
export const EN = { H: 2.2, C: 2.6, N: 3.0, O: 3.4, F: 4.0, Cl: 3.2 };

// 分子：atoms は {el, x, y, lp:[非共有電子対の向き（度、0 が右・90 が下）]}、bonds は [i, j, 結合の数]
// geo は立体の形の見取り図（tetra：4 方向に何があるか、linear、di：二原子）
const T = (el, x, y, lp = []) => ({ el, x, y, lp });
export const MOLS = {
  H2: { name: "H₂", atoms: [T("H", -0.5, 0), T("H", 0.5, 0)], bonds: [[0, 1, 1]], shape: "直線形", geo: "di" },
  Cl2: {
    name: "Cl₂",
    atoms: [T("Cl", -0.5, 0, [180, 90, 270]), T("Cl", 0.5, 0, [0, 90, 270])],
    bonds: [[0, 1, 1]],
    shape: "直線形",
    geo: "di",
  },
  N2: { name: "N₂", atoms: [T("N", -0.5, 0, [180]), T("N", 0.5, 0, [0])], bonds: [[0, 1, 3]], shape: "直線形", geo: "di" },
  O2: { name: "O₂", atoms: [T("O", -0.5, 0, [135, 225]), T("O", 0.5, 0, [45, 315])], bonds: [[0, 1, 2]], shape: "直線形", geo: "di" },
  HCl: { name: "HCl", atoms: [T("H", -0.5, 0), T("Cl", 0.5, 0, [0, 90, 270])], bonds: [[0, 1, 1]], shape: "直線形", geo: "di" },
  HF: { name: "HF", atoms: [T("H", -0.5, 0), T("F", 0.5, 0, [0, 90, 270])], bonds: [[0, 1, 1]], shape: "直線形", geo: "di" },
  H2O: {
    name: "H₂O",
    atoms: [T("O", 0, -0.2, [225, 315]), T("H", -0.79, 0.42), T("H", 0.79, 0.42)],
    bonds: [
      [0, 1, 1],
      [0, 2, 1],
    ],
    shape: "折れ線形",
    geo: ["lp", "H", "H", "lp"],
  },
  NH3: {
    name: "NH₃",
    atoms: [T("N", 0, -0.3, [270]), T("H", -0.87, 0.2), T("H", 0.87, 0.2), T("H", 0, 0.65)],
    bonds: [
      [0, 1, 1],
      [0, 2, 1],
      [0, 3, 1],
    ],
    shape: "三角錐形",
    geo: ["lp", "H", "H", "H"],
  },
  CH4: {
    name: "CH₄",
    atoms: [T("C", 0, 0), T("H", 0, -1), T("H", 1, 0), T("H", 0, 1), T("H", -1, 0)],
    bonds: [1, 2, 3, 4].map((j) => [0, j, 1]),
    shape: "正四面体形",
    geo: ["H", "H", "H", "H"],
  },
  CCl4: {
    name: "CCl₄",
    atoms: [
      T("C", 0, 0),
      T("Cl", 0, -1, [270, 180, 0]),
      T("Cl", 1, 0, [0, 270, 90]),
      T("Cl", 0, 1, [90, 0, 180]),
      T("Cl", -1, 0, [180, 90, 270]),
    ],
    bonds: [1, 2, 3, 4].map((j) => [0, j, 1]),
    shape: "正四面体形",
    geo: ["Cl", "Cl", "Cl", "Cl"],
  },
  CO2: {
    name: "CO₂",
    atoms: [T("O", -1, 0, [270, 90]), T("C", 0, 0), T("O", 1, 0, [270, 90])],
    bonds: [
      [1, 0, 2],
      [1, 2, 2],
    ],
    shape: "直線形",
    geo: "linear",
  },
};
const ORDER = ["H2", "Cl2", "N2", "O2", "HCl", "HF", "H2O", "NH3", "CH4", "CO2", "CCl4"];

// 共有電子対・非共有電子対の数、極性
export function count(key) {
  const m = MOLS[key];
  const shared = m.bonds.reduce((s, b) => s + b[2], 0);
  const lone = m.atoms.reduce((s, a) => s + a.lp.length, 0);
  return { shared, lone };
}
// 結合の極性（電子を引く向き）を足し合わせたもの（図の上でのベクトル）。立体の形で打ち消すかどうかは shape で判断
export function isPolar(key) {
  return !["直線形", "正四面体形"].includes(MOLS[key].shape) || key === "HCl" || key === "HF";
}

// 配位結合：base に H⁺ が結びつく
const COORD = {
  NH3: {
    before: "NH₃",
    after: "NH₄⁺",
    center: "N",
    atoms: [T("N", 0, 0, [270]), T("H", -1, 0), T("H", 1, 0), T("H", 0, 1)],
    shape: "正四面体形",
    geo: ["H", "H", "H", "H"],
    nBonds: 4,
  },
  H2O: {
    before: "H₂O",
    after: "H₃O⁺",
    center: "O",
    atoms: [T("O", 0, 0, [270, 90]), T("H", -1, 0), T("H", 1, 0)],
    shape: "三角錐形",
    geo: ["lp", "H", "H", "H"],
    nBonds: 3,
  },
};

// 水素化合物の沸点（℃）。周期 2〜5
export const BP = {
  14: { label: "14族", names: ["CH₄", "SiH₄", "GeH₄", "SnH₄"], v: [-161, -112, -88, -52], M: [16, 32, 77, 123], color: COLORS.muted },
  15: { label: "15族", names: ["NH₃", "PH₃", "AsH₃", "SbH₃"], v: [-33, -88, -62, -17], M: [17, 34, 78, 125], color: COLORS.blue },
  16: { label: "16族", names: ["H₂O", "H₂S", "H₂Se", "H₂Te"], v: [100, -60, -41, -2], M: [18, 34, 81, 130], color: COLORS.red },
  17: { label: "17族", names: ["HF", "HCl", "HBr", "HI"], v: [20, -85, -67, -35], M: [20, 36.5, 81, 128], color: COLORS.green },
};

const PRESET_DATA = {
  "bond-01": {
    scene: "lewis",
    mol: "H2O",
    list: ["H2O", "NH3", "CO2", "CH4", "Cl2"],
    focus: "14-16",
    base: "NH3",
    tag: "授業用の問題：問2・問3 の分子（H₂O, NH₃, CO₂, CH₄, Cl₂）",
  },
  "bond-01-p": {
    scene: "lewis",
    mol: "N2",
    list: ["N2", "CH4", "H2O", "HCl", "CO2", "NH3"],
    focus: "14-16",
    base: "H2O",
    tag: "問題演習：問2・問3 の分子、問4 は「配位結合」で H₂O → H₃O⁺",
  },
  "molecule-01": {
    scene: "lewis",
    mol: "N2",
    list: ["O2", "CO2", "N2", "H2O", "CH4", "Cl2"],
    focus: "14-16",
    base: "NH3",
    tag: "授業用の問題：問1・問3 の分子、問2 は配位結合（NH₄⁺）、問4 は沸点",
  },
  "molecule-01-p": {
    scene: "lewis",
    mol: "CO2",
    list: ["NH3", "H2O", "CH4", "CO2", "CCl4", "HCl"],
    focus: "17",
    base: "H2O",
    tag: "問題演習：問1・問3 の分子、問2 は配位結合（H₃O⁺）、問4 はハロゲン化水素の沸点",
  },
};
export const PRESETS = Object.keys(PRESET_DATA);

export default {
  mount(root, { preset } = {}) {
    const pd = PRESET_DATA[preset] || {};
    const { ctx, W, H } = createCanvas(root, 760, 500, "分子の電子式・形・極性、配位結合、沸点");
    const st = {
      scene: pd.scene || "lewis",
      mol: pd.mol || "H2O",
      view: "dot",
      list: pd.list || ["H2O", "NH3", "CH4", "CO2", "HCl", "N2"],
      base: pd.base || "NH3",
      step: 0,
      focus: pd.focus || "14-16",
    };
    const ui = controls(root);
    select(ui, {
      label: "場面",
      value: st.scene,
      options: [
        { value: "lewis", label: "電子式・分子の形・極性" },
        { value: "coord", label: "配位結合（H⁺ が結びつく）" },
        { value: "bp", label: "水素化合物の沸点" },
      ],
      onChange: (v) => ((st.scene = v), refresh()),
    });
    const parts = {};
    const box = (k) => ((parts[k] = controls(root)), parts[k]);
    const bl = box("lewis");
    select(bl, {
      label: "分子",
      value: st.mol,
      options: ORDER.map((k) => ({ value: k, label: MOLS[k].name })),
      onChange: (v) => (st.mol = v),
    });
    select(bl, {
      label: "表し方",
      value: st.view,
      options: [
        { value: "dot", label: "電子式（電子対を点で）" },
        { value: "pol", label: "構造式と結合の極性" },
      ],
      onChange: (v) => (st.view = v),
    });
    const bc = box("coord");
    select(bc, {
      label: "もとの分子",
      value: st.base,
      options: [
        { value: "NH3", label: "NH₃ → NH₄⁺" },
        { value: "H2O", label: "H₂O → H₃O⁺" },
      ],
      onChange: (v) => ((st.base = v), (st.step = 0)),
    });
    button(bc, "← 前へ", () => (st.step = Math.max(0, st.step - 1)));
    button(bc, "次へ →", () => (st.step = Math.min(2, st.step + 1)));
    select(box("bp"), {
      label: "注目する族",
      value: st.focus,
      options: [
        { value: "14-16", label: "14族と16族（CH₄ と H₂O）" },
        { value: "17", label: "17族（ハロゲン化水素）" },
        { value: "15", label: "15族（NH₃ など）" },
        { value: "all", label: "すべて" },
      ],
      onChange: (v) => (st.focus = v),
    });
    function refresh() {
      for (const [k, el] of Object.entries(parts)) el.style.display = k === st.scene ? "" : "none";
    }
    refresh();
    note(
      root,
      "電子式では、原子の間で共有している電子の対を<strong>共有電子対</strong>、結合に使われていない電子の対を<strong>非共有電子対</strong>という。共有電子対が 2 組なら二重結合、3 組なら三重結合。電気陰性度の差があると結合に極性ができるが、CO₂（直線形）や CH₄・CCl₄（正四面体形）のように形が対称だと極性が打ち消し合い、<strong>無極性分子</strong>になる。H₂O（折れ線形）・NH₃（三角錐形）は打ち消し合わず<strong>極性分子</strong>。NH₃ や H₂O の非共有電子対を、電子をもたない H⁺ と共有してできる結合が<strong>配位結合</strong>で、できたあとは他の結合と区別できない。HF・H₂O・NH₃ は分子間に<strong>水素結合</strong>がはたらき、分子量から予想されるより沸点が高い。電気陰性度はポーリングの値の目安（H 2.2、C 2.6、N 3.0、O 3.4、F 4.0、Cl 3.2）。沸点は 1 気圧での値の目安。図は平面に描いた模式図で、立体の形は右下の見取り図で示す。",
    );
    loop(root, () => draw());

    let SC = 80;
    const rad = (d) => (d * Math.PI) / 180;
    function dots(x, y, ang, gap = 7, color = COLORS.blue) {
      // ang の向きに直交して 2 個並べる
      const px = -Math.sin(ang),
        py = Math.cos(ang);
      ctx.fillStyle = color;
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.arc(x + (px * s * gap) / 2, y + (py * s * gap) / 2, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    function sym(el, x, y, color = COLORS.ink) {
      text(ctx, el, x, y, { size: 20, bold: true, align: "center", base: "middle", color });
    }
    const atomR = (el) => (el.length > 1 ? 17 : 13);

    // 分子の図（cx, cy を中心に）。mode：dot（電子式）／pol（構造式と極性）
    function drawMol(atoms, bonds, cx, cy, mode, opt = {}) {
      const P = atoms.map((a) => [cx + a.x * SC, cy + a.y * SC]);
      for (const [i, j, k] of bonds) {
        const [x1, y1] = P[i],
          [x2, y2] = P[j];
        const ang = Math.atan2(y2 - y1, x2 - x1);
        const ux = Math.cos(ang),
          uy = Math.sin(ang);
        const nx = -uy,
          ny = ux;
        const hl = opt.hl && opt.hl(i, j);
        if (mode === "dot") {
          const mx = (x1 + x2) / 2,
            my = (y1 + y2) / 2;
          for (let p = 0; p < k; p++) {
            const o = (p - (k - 1) / 2) * 10;
            ctx.fillStyle = hl ? COLORS.orange : COLORS.ink;
            for (const s of [-1, 1]) {
              ctx.beginPath();
              ctx.arc(mx + nx * o + ux * s * 4, my + ny * o + uy * s * 4, 3, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        } else {
          const r1 = atomR(atoms[i].el),
            r2 = atomR(atoms[j].el);
          ctx.strokeStyle = hl ? COLORS.orange : COLORS.ink;
          ctx.lineWidth = hl ? 3.5 : 2.5;
          for (let p = 0; p < k; p++) {
            const o = (p - (k - 1) / 2) * 7;
            ctx.beginPath();
            ctx.moveTo(x1 + ux * r1 + nx * o, y1 + uy * r1 + ny * o);
            ctx.lineTo(x2 - ux * r2 + nx * o, y2 - uy * r2 + ny * o);
            ctx.stroke();
          }
        }
      }
      atoms.forEach((a, i) => {
        const [x, y] = P[i];
        sym(a.el, x, y, opt.atomColor ? opt.atomColor(i) : COLORS.ink);
        for (const d of a.lp) {
          const r = atomR(a.el) + 7;
          dots(x + Math.cos(rad(d)) * r, y + Math.sin(rad(d)) * r, rad(d), 7, opt.lpColor ? opt.lpColor(i, d) : COLORS.blue);
        }
      });
      return P;
    }

    // 結合の極性（δ と矢印）と、図の上で足し合わせた向き
    function drawPolarity(key, cx, cy) {
      const m = MOLS[key];
      const P = m.atoms.map((a) => [cx + a.x * SC, cy + a.y * SC]);
      const gx = P.reduce((s, p) => s + p[0], 0) / P.length,
        gy = P.reduce((s, p) => s + p[1], 0) / P.length;
      const busy = []; // ラベルを置かない点
      P.forEach(([x, y], i) => {
        busy.push([x, y]);
        for (const d of m.atoms[i].lp) busy.push([x + Math.cos(rad(d)) * 20, y + Math.sin(rad(d)) * 20]);
      });
      for (const [i, j] of m.bonds)
        for (let t = 0; t <= 1; t += 0.1) busy.push([P[i][0] + (P[j][0] - P[i][0]) * t, P[i][1] + (P[j][1] - P[i][1]) * t]);
      let sx = 0,
        sy = 0;
      const sign = m.atoms.map(() => 0);
      for (const [i, j] of m.bonds) {
        const d = EN[m.atoms[j].el] - EN[m.atoms[i].el];
        if (Math.abs(d) < 0.3) continue;
        const [neg, pos] = d > 0 ? [j, i] : [i, j];
        sign[neg] -= 1;
        sign[pos] += 1;
        const [x1, y1] = P[pos],
          [x2, y2] = P[neg];
        const ang = Math.atan2(y2 - y1, x2 - x1);
        const ux = Math.cos(ang),
          uy = Math.sin(ang);
        // 分子の外側（重心から遠い側）にずらす。決まらないときは下側
        let nx = -uy,
          ny = ux;
        const mx = (x1 + x2) / 2,
          my = (y1 + y2) / 2;
        const out = (mx + nx - gx) ** 2 + (my + ny - gy) ** 2 - ((mx - nx - gx) ** 2 + (my - ny - gy) ** 2);
        if (out < -1e-6 || (Math.abs(out) < 1e-6 && ny < 0)) ((nx = -nx), (ny = -ny));
        const L = Math.hypot(x2 - x1, y2 - y1);
        const a1 = [x1 + ux * L * 0.3 + nx * 16, y1 + uy * L * 0.3 + ny * 16],
          a2 = [x1 + ux * L * 0.7 + nx * 16, y1 + uy * L * 0.7 + ny * 16];
        arrow(ctx, a1[0], a1[1], a2[0], a2[1], { color: COLORS.purple, width: 2, head: 7 });
        for (let t = 0; t <= 1; t += 0.1) busy.push([a1[0] + (a2[0] - a1[0]) * t, a1[1] + (a2[1] - a1[1]) * t]);
        sx += ux * Math.abs(d);
        sy += uy * Math.abs(d);
      }
      m.atoms.forEach((a, i) => {
        if (!sign[i]) return;
        const [x, y] = P[i];
        const lab = sign[i] < 0 ? "δ−" : "δ＋";
        // 空いている向きを探して書く
        let best = null;
        for (const r of [28, 36])
          for (const d of [315, 270, 90, 45, 225, 135, 0, 180]) {
            if (best) break;
            const lx = x + Math.cos(rad(d)) * r,
              ly = y + Math.sin(rad(d)) * r;
            if (!busy.some(([bx, by]) => Math.abs(bx - lx) < 15 && Math.abs(by - ly) < 11)) best = [lx, ly];
          }
        best = best || [x + 24, y - 24];
        busy.push(best);
        text(ctx, lab, best[0], best[1], {
          size: 13,
          bold: true,
          color: sign[i] < 0 ? COLORS.blue : COLORS.red,
          align: "center",
          base: "middle",
        });
      });
      return Math.hypot(sx, sy) < 0.05 ? null : [sx, sy];
    }

    // 立体の見取り図（中心原子と 4 方向／直線／二原子）
    function sketch(geo, center, cx, cy, els = []) {
      // 正四面体の 4 方向を見取り図にしたもの（z が負のものは奥）
      const V = [
        [0, -1, 0],
        [-0.85, 0.45, 1],
        [0.45, 0.7, 1],
        [0.8, -0.25, -1],
      ];
      const pr = ([x, y, z]) => [cx + x * 44, cy + y * 44, z];
      if (geo === "di" || geo === "linear") {
        const n = geo === "di" ? 2 : 3;
        for (let i = 0; i < n; i++) {
          const x = cx + (i - (n - 1) / 2) * 44;
          ctx.fillStyle = i === 1 && n === 3 ? "#9aa4ab" : "#c3b2dd";
          ctx.beginPath();
          ctx.arc(x, cy, 13, 0, Math.PI * 2);
          ctx.fill();
          if (els[i]) text(ctx, els[i], x, cy + 1, { size: 12, bold: true, align: "center", base: "middle" });
        }
        return;
      }
      const pts = V.map(pr);
      // 奥から描く
      const idx = [0, 1, 2, 3].sort((a, b) => V[a][2] - V[b][2]);
      for (const i of idx) {
        const [x, y, z] = pts[i];
        if (geo[i] === "lp") {
          ctx.fillStyle = "rgba(47,111,179,0.25)";
          ctx.beginPath();
          ctx.ellipse((cx + x) / 2, (cy + y) / 2, 16, 9, Math.atan2(y - cy, x - cx), 0, Math.PI * 2);
          ctx.fill();
          continue;
        }
        ctx.strokeStyle = COLORS.ink;
        ctx.lineWidth = 2;
        ctx.setLineDash(z < 0 ? [4, 3] : []);
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(x, y);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = geo[i] === "H" ? "#e6e6e6" : "#a8d5a0";
        ctx.beginPath();
        ctx.arc(x, y, geo[i] === "H" ? 9 : 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = COLORS.muted;
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      ctx.fillStyle = "#c3b2dd";
      ctx.beginPath();
      ctx.arc(cx, cy, 13, 0, Math.PI * 2);
      ctx.fill();
      text(ctx, center, cx, cy + 1, { size: 12, bold: true, align: "center", base: "middle" });
    }

    function drawLewis() {
      const m = MOLS[st.mol];
      const c = count(st.mol);
      const cx = 190,
        cy = 175;
      SC = m.atoms.some((a) => Math.abs(a.y) >= 1) ? 66 : 80;
      text(ctx, `${m.name} の${st.view === "dot" ? "電子式" : "構造式と結合の極性"}`, 20, 62, { size: 15, bold: true });
      if (st.view === "dot") drawMol(m.atoms, m.bonds, cx, cy, "dot");
      else {
        drawMol(m.atoms, m.bonds, cx, cy, "pol", { lpColor: () => "rgba(47,111,179,0.35)" });
        const net = drawPolarity(st.mol, cx, cy);
        const polar = isPolar(st.mol);
        const y = 294;
        if (polar && net) {
          const L = Math.hypot(...net);
          arrow(ctx, 330 - (net[0] / L) * 26, cy + 30 - (net[1] / L) * 26, 330 + (net[0] / L) * 26, cy + 30 + (net[1] / L) * 26, {
            color: COLORS.purple,
            width: 4,
            head: 10,
          });
          text(ctx, "全体", 330, cy + 82, { size: 12, color: COLORS.purple, align: "center", bold: true });
        }
        const msg = polar
          ? "結合の極性が打ち消し合わない → 極性分子"
          : c.shared && net === null && m.atoms.every((a) => a.el === m.atoms[0].el)
            ? "同じ原子どうしの結合で極性がない → 無極性分子"
            : "形が対称で結合の極性が打ち消し合う → 無極性分子";
        text(ctx, msg, 20, y, { size: 13, bold: true, color: polar ? COLORS.red : COLORS.green });
      }
      // 数
      const y0 = st.view === "dot" ? 300 : 322;
      const multi = m.bonds.filter((b) => b[2] > 1);
      text(ctx, `共有電子対　${c.shared} 組`, 20, y0, { size: 14, bold: true });
      text(ctx, `非共有電子対　${c.lone} 組`, 20, y0 + 24, { size: 14, bold: true, color: COLORS.blue });
      if (multi.length)
        text(
          ctx,
          [
            ...new Set(
              multi.map(
                (b) =>
                  `${m.atoms[b[0]].el}${b[2] === 2 ? "＝" : "≡"}${m.atoms[b[1]].el} は${b[2] === 2 ? "二重" : "三重"}結合（共有電子対 ${b[2]} 組）`,
              ),
            ),
          ].join("、"),
          20,
          y0 + 48,
          { size: 13, color: COLORS.ink },
        );
      // 立体
      text(ctx, `立体の形：${m.shape}`, 20, 420, { size: 14, bold: true, color: COLORS.purple });
      const center = m.geo === "di" || m.geo === "linear" ? "" : m.atoms[0].el;
      sketch(
        m.geo,
        center,
        250,
        430,
        m.atoms.map((a) => a.el),
      );
      if (Array.isArray(m.geo) && m.geo.includes("lp")) text(ctx, "青い影＝非共有電子対", 20, 444, { size: 12, color: COLORS.blue });
      // 比べる表
      const x0 = 410,
        ty = 62;
      text(ctx, "問題の分子を比べる", x0, ty - 2, { size: 13, bold: true, color: COLORS.purple });
      const cols = ["分子", "共有電子対", "非共有電子対", "形", "極性"];
      const cxs = [x0, x0 + 50, x0 + 128, x0 + 216, x0 + 296];
      cols.forEach((t, i) => text(ctx, t, cxs[i], ty + 24, { size: 12, bold: true, color: COLORS.muted }));
      st.list.forEach((k, r) => {
        const d = MOLS[k],
          n = count(k);
        const y = ty + 50 + r * 26;
        if (k === st.mol) {
          ctx.fillStyle = "#fff3d6";
          ctx.fillRect(x0 - 6, y - 17, 350, 24);
        }
        const pol = isPolar(k);
        [d.name, `${n.shared}`, `${n.lone}`, d.shape, pol ? "極性" : "無極性"].forEach((v, i) =>
          text(ctx, v, cxs[i] + (i === 1 || i === 2 ? 24 : 0), y, {
            size: 13,
            bold: i === 0,
            align: i === 1 || i === 2 ? "center" : "left",
            color: i === 4 ? (pol ? COLORS.red : COLORS.green) : COLORS.ink,
          }),
        );
      });
      const ly = ty + 50 + st.list.length * 26 + 8;
      text(ctx, "分子を選ぶと左に電子式が出る", x0, ly, { size: 12, color: COLORS.muted });
    }

    function drawCoord() {
      const d = COORD[st.base];
      const s = st.step;
      const titles = [`${d.before} と水素イオン H⁺`, `${d.center} の非共有電子対を H⁺ と共有する`, `${d.after} ができた`];
      text(ctx, `${s + 1}/3　${titles[s]}`, 20, 62, { size: 15, bold: true });
      SC = 80;
      const cx = 220,
        cy = 220;
      const lpTarget = d.atoms[0].lp[d.atoms[0].lp.length - 1]; // H⁺ が来る向き（最後の非共有電子対）
      if (s === 0) {
        drawMol(
          d.atoms,
          d.atoms.slice(1).map((_, i) => [0, i + 1, 1]),
          cx,
          cy,
          "dot",
          { lpColor: (i, ang) => (i === 0 && ang === lpTarget ? COLORS.orange : COLORS.blue) },
        );
        const hx = cx + Math.cos(rad(lpTarget)) * 160,
          hy = cy + Math.sin(rad(lpTarget)) * 130;
        sym("H⁺", hx, hy, COLORS.red);
        text(ctx, "電子をもたない", hx + 28, hy + 5, { size: 12, color: COLORS.red });
        text(ctx, `オレンジ：${d.center} の非共有電子対`, 20, 400, { size: 13, color: COLORS.orange, bold: true });
      } else {
        const atoms = d.atoms.map((a, i) => (i === 0 ? { ...a, lp: a.lp.filter((x) => x !== lpTarget) } : a));
        atoms.push(T("H", Math.cos(rad(lpTarget)), Math.sin(rad(lpTarget))));
        const bonds = atoms.slice(1).map((_, i) => [0, i + 1, 1]);
        const newH = atoms.length - 1;
        drawMol(atoms, bonds, cx, cy, "dot", {
          hl: s === 1 ? (i, j) => j === newH : null,
          atomColor: (i) => (s === 1 && i === newH ? COLORS.red : COLORS.ink),
        });
        // 括弧と電荷
        ctx.strokeStyle = COLORS.ink;
        ctx.lineWidth = 2;
        const bx = 125,
          by = 115;
        ctx.beginPath();
        ctx.moveTo(cx - bx + 10, cy - by);
        ctx.lineTo(cx - bx, cy - by);
        ctx.lineTo(cx - bx, cy + by);
        ctx.lineTo(cx - bx + 10, cy + by);
        ctx.moveTo(cx + bx - 10, cy - by);
        ctx.lineTo(cx + bx, cy - by);
        ctx.lineTo(cx + bx, cy + by);
        ctx.lineTo(cx + bx - 10, cy + by);
        ctx.stroke();
        text(ctx, "＋", cx + bx + 6, cy - by + 6, { size: 18, bold: true });
        if (s === 1)
          text(ctx, "オレンジ：配位結合（電子対は 2 個とも N 由来）".replace("N", d.center), 20, 400, {
            size: 13,
            color: COLORS.orange,
            bold: true,
          });
        else
          text(ctx, `${d.nBonds} 本の ${d.center}−H 結合はどれも同じで、区別できない`, 20, 400, {
            size: 13,
            bold: true,
            color: COLORS.green,
          });
      }
      // 右側のまとめ
      const x0 = 440;
      const left = COORD[st.base].atoms[0].lp.length - (s === 0 ? 0 : 1);
      text(ctx, s === 0 ? d.before : d.after, x0, 110, { size: 18, bold: true });
      text(ctx, `${d.center}−H 結合：${s === 0 ? d.atoms.length - 1 : d.nBonds} 本`, x0, 145, { size: 14 });
      text(ctx, `${d.center} の非共有電子対：${left} 組`, x0, 172, { size: 14, color: COLORS.blue, bold: true });
      if (s === 2) {
        text(ctx, `形：${d.shape}`, x0, 199, { size: 14, color: COLORS.purple, bold: true });
        sketch(d.geo, d.center, x0 + 120, 300);
        if (d.geo.includes("lp")) text(ctx, "青い影＝非共有電子対（平面にはならない）", x0, 400, { size: 12, color: COLORS.blue });
      }
    }

    function drawBp() {
      text(ctx, "水素化合物の沸点（周期による変化）", 20, 46, { size: 15, bold: true });
      const box = { x: 80, y: 80, w: 330, h: 330 };
      const { px, py } = axes(ctx, box, {
        xMin: 1.6,
        xMax: 5.4,
        yMin: -200,
        yMax: 120,
        xLabel: "周期",
        yLabel: "沸点（℃）",
        yTicks: [-200, -150, -100, -50, 0, 50, 100],
        xTicks: [2, 3, 4, 5],
      });
      const groups = st.focus === "all" ? ["14", "15", "16", "17"] : st.focus === "14-16" ? ["14", "16"] : [st.focus];
      for (const g of ["14", "15", "16", "17"]) {
        const b = BP[g];
        const on = groups.includes(g);
        plotLine(
          ctx,
          b.v.map((v, i) => [i + 2, v]),
          px,
          py,
          { color: on ? b.color : "#d5dcd8", width: on ? 2.5 : 1.5 },
        );
        b.v.forEach((v, i) => {
          ctx.fillStyle = on ? b.color : "#d5dcd8";
          ctx.beginPath();
          ctx.arc(px(i + 2), py(v), 4, 0, Math.PI * 2);
          ctx.fill();
        });
        text(ctx, b.label, px(5) + 10, py(b.v[3]) + 4, { size: 12, color: on ? b.color : "#b3bcb7", bold: on });
      }
      // 注目する族の値
      if (groups.length < 4)
        for (const g of groups) {
          const b = BP[g];
          b.v.forEach((v, i) => {
            const up = g !== "14";
            text(ctx, `${b.names[i]} ${v}`, px(i + 2) + (i === 0 ? 8 : i === 3 ? -8 : 0), py(v) + (up ? -10 : 18), {
              size: 12,
              color: b.color,
              align: i === 0 ? "left" : i === 3 ? "right" : "center",
              bold: true,
            });
          });
        }
      // 右の説明
      const x0 = 470;
      let y = 90;
      const line = (s, o = {}) => (text(ctx, s, x0, y, { size: 13, ...o }), (y += 24));
      if (st.focus === "14-16") {
        line("分子量がほぼ同じ 2 つを比べる", { bold: true, color: COLORS.purple });
        line(`CH₄（分子量 ${BP[14].M[0]}）　沸点 ${BP[14].v[0]} ℃`);
        line(`H₂O（分子量 ${BP[16].M[0]}）　沸点 ${BP[16].v[0]} ℃`, { color: COLORS.red, bold: true });
        y += 8;
        line("H₂O だけ飛び抜けて高い", { bold: true });
        line("→ 分子どうしに水素結合がはたらく");
        line("（O−H の極性が大きく、O の非共有");
        line("　電子対に別の分子の H が引きつけられる）");
        y += 8;
        line("CH₄ → SnH₄ は分子量が大きいほど高い", { color: COLORS.muted });
      } else if (st.focus === "17" || st.focus === "15") {
        const b = BP[st.focus];
        line(`${b.label}を沸点の高い順に並べる`, { bold: true, color: COLORS.purple });
        const ord = b.v.map((v, i) => [v, b.names[i]]).sort((p, q) => q[0] - p[0]);
        line(ord.map((p) => p[1]).join(" ＞ "), { bold: true, size: 15, color: b.color });
        ord.forEach(([v, n]) => line(`${n}　${v} ℃`));
        y += 8;
        line(`${b.names[0]} は水素結合で飛び抜けて高い`, { bold: true });
        line(`${b.names.slice(1).join("・")} は分子量が大きいほど高い`);
        line("（分子間力が強くなるため）", { color: COLORS.muted });
      } else {
        line("第 2 周期の NH₃・H₂O・HF だけが", { bold: true });
        line("それぞれの族の流れから外れて高い");
        line("→ 水素結合がはたらく");
        y += 8;
        line("CH₄ は極性がなく水素結合をつくらない", { color: COLORS.muted });
      }
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      if (pd.tag) text(ctx, pd.tag, 14, 22, { size: 13, bold: true, color: COLORS.purple });
      if (st.scene === "lewis") drawLewis();
      else if (st.scene === "coord") drawCoord();
      else drawBp();
    }
  },
};
