// ミクロメーターによる細胞の大きさの測定
import { createCanvas, controls, slider, select, button, note, loop, text, COLORS } from "./lib.js";

// 接眼ミクロメーターの1目盛は、画面上では倍率によらず同じ長さ（DIV px）に見える。
// 対物ミクロメーターは1目盛 10 μm。
export const OBJ_DIV_UM = 10;
const DIV = 6; // 接眼ミクロメーター1目盛の画面上の長さ（px）
const N_DIV = 50;
// 対物レンズの倍率ごとの「接眼1目盛が何 μm か」
export const UM_PER_DIV = { 10: 4, 40: 1 };
export const SPECIMENS = {
  onion: { label: "タマネギの表皮細胞", length: 160, width: 56 },
  rbc: { label: "ヒトの赤血球", length: 7.5, width: 7.5 },
};
// 倍率 mag のとき、対物 obj 目盛と接眼 oc 目盛が一致する組（0 を除く）
export function coincidences(mag, max = N_DIV) {
  const list = [];
  const per = UM_PER_DIV[mag];
  for (let oc = 1; oc <= max; oc++) {
    const um = oc * per;
    if (Math.abs(um / OBJ_DIV_UM - Math.round(um / OBJ_DIV_UM)) < 1e-9) list.push({ oc, obj: Math.round(um / OBJ_DIV_UM) });
  }
  return list;
}

export default {
  mount(root) {
    const { ctx, W, H } = createCanvas(root, 720, 380, "顕微鏡の視野に見える接眼ミクロメーターと対物ミクロメーター、または細胞");
    const ui = controls(root);
    const st = { mode: "calib", mag: 10, offset: 4, specimen: "onion", show: false };
    select(ui, {
      label: "操作",
      options: [
        { value: "calib", label: "① 目盛りを合わせる（対物ミクロメーター）" },
        { value: "measure", label: "② 細胞の大きさを測る" },
      ],
      onChange: (v) => {
        st.mode = v;
        st.show = false;
      },
    });
    select(ui, {
      label: "対物レンズ",
      options: [
        { value: "10", label: "10倍" },
        { value: "40", label: "40倍" },
      ],
      onChange: (v) => {
        st.mag = Number(v);
        st.show = false;
      },
    });
    select(ui, {
      label: "試料（②のとき）",
      options: Object.entries(SPECIMENS).map(([value, s]) => ({ value, label: s.label })),
      onChange: (v) => {
        st.specimen = v;
        st.show = false;
      },
    });
    slider(ui, {
      label: "ステージを左右に動かす",
      min: -20,
      max: 20,
      step: 1,
      value: 4,
      format: (v) => (v === 0 ? "目盛りの0にそろった" : `${v > 0 ? "右" : "左"}へ ${Math.abs(v)}`),
      onInput: (v) => (st.offset = v),
    });
    button(ui, "目盛りを読む", () => (st.show = !st.show), false);
    note(
      root,
      "接眼ミクロメーターは接眼レンズの中にあるので、対物レンズを替えても視野の中での見かけの長さは変わらない。一方、ステージにのせる対物ミクロメーター（1目盛10 μm）や細胞は、倍率を上げると大きく見える。そこで、倍率ごとに<strong>両方の目盛りが重なる2か所</strong>を探して「接眼1目盛＝対物の目盛り数×10 μm÷接眼の目盛り数」を求め、その値で細胞の長さを測る。",
    );

    const CX = 200,
      CY = 190,
      R = 165,
      X0 = CX - (DIV * N_DIV) / 2;
    const anim = loop(root, () => draw());

    function clipField(fn) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(CX, CY, R, 0, Math.PI * 2);
      ctx.clip();
      fn();
      ctx.restore();
    }

    function ocularScale() {
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(X0, CY);
      ctx.lineTo(X0 + DIV * N_DIV, CY);
      for (let i = 0; i <= N_DIV; i++) {
        const x = X0 + i * DIV;
        const h = i % 10 === 0 ? 14 : i % 5 === 0 ? 10 : 6;
        ctx.moveTo(x, CY);
        ctx.lineTo(x, CY - h);
      }
      ctx.stroke();
      for (let i = 0; i <= N_DIV; i += 10) text(ctx, String(i), X0 + i * DIV, CY - 18, { size: 12, align: "center" });
    }

    function drawCalib(ppu) {
      const objPx = OBJ_DIV_UM * ppu;
      const ox = X0 + st.offset;
      const y = CY + 8;
      ctx.fillStyle = "rgba(47,111,179,0.06)";
      ctx.fillRect(CX - R, y, R * 2, 40);
      ctx.strokeStyle = COLORS.blue;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(ox, y);
      ctx.lineTo(CX + R, y);
      for (let j = 0; ox + j * objPx <= CX + R; j++) {
        const x = ox + j * objPx;
        const h = j % 10 === 0 ? 26 : j % 5 === 0 ? 20 : 14;
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + h);
      }
      ctx.stroke();
      // 重なっている目盛り
      const hits = [];
      for (let i = 0; i <= N_DIV; i++) {
        const xo = X0 + i * DIV;
        const j = (xo - ox) / objPx;
        if (j >= -1e-6 && Math.abs(j - Math.round(j)) * objPx < 0.6) hits.push({ i, j: Math.round(j), x: xo });
      }
      ctx.fillStyle = COLORS.orange;
      for (const h of hits) {
        ctx.beginPath();
        ctx.moveTo(h.x, CY + 3);
        ctx.lineTo(h.x - 5, CY + 12 + 40);
        ctx.lineTo(h.x + 5, CY + 12 + 40);
        ctx.globalAlpha = 0.35;
        ctx.fill();
        ctx.globalAlpha = 1;
      }
      return hits;
    }

    function drawSpecimen(ppu) {
      const sp = SPECIMENS[st.specimen];
      const sx = X0 + st.offset * 2; // 狙う細胞の左端（画面上の位置）
      if (st.specimen === "onion") {
        ctx.fillStyle = "#f7efd9";
        ctx.fillRect(CX - R, CY - R, R * 2, R * 2);
        ctx.strokeStyle = "#8a6d3b";
        ctx.lineWidth = 2;
        for (let row = -6; row <= 6; row++) {
          const yTop = CY - (sp.width / 2) * ppu + row * sp.width * ppu;
          const shift = (((row % 2) + 2) % 2) * (sp.length / 2) * ppu;
          ctx.beginPath();
          ctx.moveTo(CX - R, yTop);
          ctx.lineTo(CX + R, yTop);
          ctx.stroke();
          for (let col = -6; col <= 6; col++) {
            const x = sx + shift + col * sp.length * ppu;
            if (x < CX - R - 10 || x > CX + R + 10) continue;
            ctx.beginPath();
            ctx.moveTo(x, yTop);
            ctx.lineTo(x, yTop + sp.width * ppu);
            ctx.stroke();
            // 核
            ctx.fillStyle = "rgba(150,90,60,0.55)";
            ctx.beginPath();
            ctx.ellipse(x + sp.length * 0.5 * ppu, yTop + sp.width * 0.5 * ppu, 7 * ppu, 5 * ppu, 0, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        // 狙う細胞を強調
        ctx.strokeStyle = COLORS.orange;
        ctx.lineWidth = 3;
        ctx.strokeRect(sx, CY - (sp.width / 2) * ppu, sp.length * ppu, sp.width * ppu);
      } else {
        ctx.fillStyle = "#fbf3f2";
        ctx.fillRect(CX - R, CY - R, R * 2, R * 2);
        const gap = 11;
        for (let row = -20; row <= 20; row++) {
          for (let col = -20; col <= 20; col++) {
            const cx = sx + (sp.length / 2 + col * gap + (row % 2 ? gap / 2 : 0)) * ppu;
            const cy = CY + row * gap * 0.87 * ppu;
            if (Math.abs(cx - CX) > R + 20 || Math.abs(cy - CY) > R + 20) continue;
            const r = (sp.length / 2) * ppu;
            ctx.fillStyle = "#d9675b";
            ctx.beginPath();
            ctx.arc(cx, cy, r, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = "#eba79f";
            ctx.beginPath();
            ctx.arc(cx, cy, r * 0.45, 0, Math.PI * 2);
            ctx.fill();
            if (row === 0 && col === 0) {
              ctx.strokeStyle = COLORS.orange;
              ctx.lineWidth = 2.5;
              ctx.beginPath();
              ctx.arc(cx, cy, r + 2, 0, Math.PI * 2);
              ctx.stroke();
            }
          }
        }
      }
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      const per = UM_PER_DIV[st.mag];
      const ppu = DIV / per; // 1 μm が何 px に見えるか
      ctx.fillStyle = "#222";
      ctx.beginPath();
      ctx.arc(CX, CY, R + 8, 0, Math.PI * 2);
      ctx.fill();
      let hits = [];
      clipField(() => {
        ctx.fillStyle = "#fdfdf8";
        ctx.fillRect(CX - R, CY - R, R * 2, R * 2);
        if (st.mode === "calib") hits = drawCalib(ppu);
        else drawSpecimen(ppu);
        ocularScale();
      });
      text(ctx, `視野（対物${st.mag}倍）`, CX, 372, { size: 12, align: "center", color: COLORS.muted });

      // 右側の説明
      const x = 410;
      if (st.mode === "calib") {
        text(ctx, "接眼ミクロメーター（黒）", x, 50, { size: 13, bold: true });
        text(ctx, "対物ミクロメーター（青）1目盛＝10 μm", x, 72, { size: 13, bold: true, color: COLORS.blue });
        text(ctx, "重なっている目盛り（オレンジ）", x, 100, { size: 13, color: COLORS.orange, bold: true });
        const list = hits.slice(0, 5).map((h) => `接眼 ${h.i} ↔ 対物 ${h.j}`);
        list.forEach((s, k) => text(ctx, s, x + 10, 124 + k * 20, { size: 13 }));
        if (!hits.length) text(ctx, "ステージを動かして、目盛りの0どうしを合わせよう", x + 10, 124, { size: 12, color: COLORS.muted });
        if (st.show) {
          const c = coincidences(st.mag).filter((q) => q.oc <= N_DIV);
          const last = c[c.length - 1];
          text(ctx, "求め方", x, 248, { size: 13, bold: true });
          text(ctx, `接眼 ${last.oc} 目盛 ＝ 対物 ${last.obj} 目盛 ＝ ${last.obj * OBJ_DIV_UM} μm`, x, 272, { size: 13 });
          text(ctx, `接眼1目盛 ＝ ${last.obj * OBJ_DIV_UM} ÷ ${last.oc} ＝ ${per} μm`, x, 296, {
            size: 15,
            bold: true,
            color: COLORS.green,
          });
          text(ctx, "倍率を4倍にすると、1目盛の長さは1/4になる", x, 322, { size: 12, color: COLORS.muted });
        } else {
          text(ctx, "「目盛りを読む」で計算を表示", x, 272, { size: 12, color: COLORS.muted });
        }
      } else {
        const sp = SPECIMENS[st.specimen];
        text(ctx, sp.label, x, 50, { size: 14, bold: true });
        text(ctx, `この倍率では 接眼1目盛 ＝ ${per} μm`, x, 76, { size: 13 });
        text(ctx, "オレンジの細胞の左端を目盛りの0に合わせ、", x, 104, { size: 12, color: COLORS.muted });
        text(ctx, "右端までの目盛り数を読む", x, 122, { size: 12, color: COLORS.muted });
        if (st.show) {
          const n = sp.length / per;
          if (n > N_DIV) {
            text(ctx, `約 ${n} 目盛 → 目盛りからはみ出す`, x, 160, { size: 14, bold: true, color: COLORS.red });
            text(ctx, "倍率を下げて測る", x, 184, { size: 13 });
          } else {
            const nStr = Number.isInteger(n) ? String(n) : n.toFixed(1);
            text(ctx, `約 ${nStr} 目盛`, x, 160, { size: 14, bold: true });
            text(ctx, `${nStr} × ${per} μm ＝ ${sp.length} μm`, x, 186, { size: 16, bold: true, color: COLORS.green });
            if (n < 4) text(ctx, "目盛り数が少なく読み取りにくい → 倍率を上げる", x, 212, { size: 12, color: COLORS.red });
          }
          if (st.offset !== 0) text(ctx, "（ステージを0に合わせると読みやすい）", x, 240, { size: 12, color: COLORS.muted });
        } else {
          text(ctx, "「目盛りを読む」で答えを表示", x, 160, { size: 12, color: COLORS.muted });
        }
      }
    }

    return { destroy: () => anim.stop() };
  },
};
