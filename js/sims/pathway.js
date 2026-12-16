// 酵素がつくる代謝の経路：どの酵素がはたらかないと、何がたまり、何を加えると育つか。
// 変異株に物質を加えた結果の表を埋め、経路から予想される表と突き合わせて、はたらかない酵素（や経路の順序）を決める。
import { createCanvas, controls, select, button, note, loop, text, arrow, roundRect, COLORS } from "./lib.js";

// order：経路の順（最初の物質は最少培地にある）。strains：はたらかない酵素の番号（1〜3、0は野生株）。adds：表の列（加える物質の名前）
const CONFIGS = {
  "pathway-01": {
    head: "授業用の条件：物質A →（酵素1）→ B →（酵素2）→ C →（酵素3）→ D",
    order: ["物質A", "物質B", "物質C", "物質D"],
    strains: [
      ["変異株X", 2],
      ["変異株Y", 1],
      ["変異株Z", 3],
    ],
    adds: ["物質B", "物質C", "物質D"],
  },
  "pathway-01-p": {
    head: "問題演習の条件：アカパンカビ（もとの物質 → オルニチン・シトルリン → アルギニン）",
    order: ["もとの物質", "オルニチン", "シトルリン", "アルギニン"],
    alt: ["もとの物質", "シトルリン", "オルニチン", "アルギニン"],
    strains: [
      ["変異株Ⅰ", 1],
      ["変異株Ⅱ", 2],
      ["変異株Ⅲ", 3],
    ],
    adds: ["アルギニン", "オルニチン", "シトルリン"],
  },
};
// 問題データの simPresets で選べる名前
export const PRESETS = Object.keys(CONFIGS);

// order の経路で、酵素 broken（0：なし）がはたらかない株に物質 add（null：何も加えない）を加えたとき
export function result(order, broken, add) {
  const start = add ? order.indexOf(add) : 0;
  const grows = broken === 0 || start >= broken;
  // 最少培地にはもとの物質があるので、変異株ではこわれた酵素の手前の物質がいつもたまる
  const piles = broken ? order[broken - 1] : null;
  return { grows, piles, start };
}

export default {
  mount(root, { preset } = {}) {
    const C = CONFIGS[preset] || CONFIGS["pathway-01"];
    const { ctx, W, H } = createCanvas(root, 760, 470, "代謝の経路と、変異株に物質を加えたときの生育、結果の表と経路から予想される表");
    const ui = controls(root);
    const strains = [["野生株", 0], ...C.strains];
    const st = { strain: 1, add: null, t: 0, reveal: false, hyp: "true", seen: {} };
    const order = () => (st.hyp === "alt" ? C.alt : C.order);
    const key = (si, a) => `${si}:${a || "-"}`;
    select(ui, {
      label: "菌株",
      value: "1",
      options: strains.map(([n], i) => ({ value: String(i), label: n })),
      onChange: (v) => ((st.strain = Number(v)), (st.t = 0)),
    });
    select(ui, {
      label: "最少培地に",
      value: "",
      options: [{ value: "", label: "何も加えない" }, ...C.adds.map((a) => ({ value: a, label: `${a}を加える` }))],
      onChange: (v) => ((st.add = v || null), (st.t = 0)),
    });
    select(ui, {
      label: "はたらかない酵素",
      value: "hide",
      options: [
        { value: "hide", label: "かくす（表から推理する）" },
        { value: "show", label: "表示する（答え合わせ）" },
      ],
      onChange: (v) => (st.reveal = v === "show"),
    });
    if (C.alt)
      select(ui, {
        label: "経路の順序（仮説）",
        value: "true",
        options: [
          { value: "true", label: `${C.order[1]} → ${C.order[2]}` },
          { value: "alt", label: `${C.alt[1]} → ${C.alt[2]}` },
        ],
        onChange: (v) => (st.hyp = v),
      });
    const ops = controls(root);
    button(ops, "はじめから", () => (st.t = 0), false);
    button(ops, "結果の表をすべてうめる", () => {
      strains.forEach((_, si) => si && [null, ...C.adds].forEach((a) => (st.seen[key(si, a)] = true)));
    });
    note(
      root,
      "細胞内の化学反応（<strong>代謝</strong>）は、それぞれ別の酵素が順に進める。ある酵素がはたらかないと、その酵素の反応の手前の物質がたまり、先の物質がつくれなくなる（最少培地にはもとの物質があるので、育つときも手前の物質はたまる）。途中の物質を外から加えると、こわれた酵素より<strong>後ろ</strong>の物質であれば、そこから先は進むので生育できる。右の表は、経路の順序から「酵素1・2・3のどれかがはたらかない株」の結果を予想したもの。左の実験の結果と同じ行を探すと、その株のはたらかない酵素がわかる。どの行とも合わなければ、経路の順序（仮説）がまちがっている。",
    );
    const anim = loop(root, (dt) => {
      st.t = Math.min(6, st.t + dt * 1.5);
      if (st.t > 4 && st.strain) st.seen[key(st.strain, st.add)] = true;
      draw();
    });

    const xs = [20, 205, 390, 575];
    const BW = 160;

    function drawPath() {
      const o = order();
      const isTrue = st.hyp === "true";
      const broken = strains[st.strain][1];
      const r = result(C.order, broken, st.add);
      const reach = Math.floor(st.t); // 時間とともに1段ずつ進む
      const y = 66;
      // 細胞がつくる物質（もとの物質から）と、加えた物質から先
      const madeOwn = (i) => (broken === 0 ? i : Math.min(i, broken - 1)) === i && i <= reach;
      const madeAdd = (i) => r.start > 0 && r.grows && i >= r.start && i - r.start <= reach;
      o.forEach((s, i) => {
        const made = isTrue && (madeOwn(i) || madeAdd(i) || (r.start > 0 && i === r.start));
        const piles = isTrue && broken && i === broken - 1 && reach >= i + 1;
        ctx.fillStyle = piles ? "#fde2c4" : made ? (i === 3 ? "#cdeccf" : "#fff4d6") : "#eef1ef";
        roundRect(ctx, xs[i], y, BW, 46, 8);
        ctx.fill();
        ctx.strokeStyle = made ? COLORS.ink : COLORS.line;
        ctx.lineWidth = 1.5;
        ctx.stroke();
        text(ctx, s, xs[i] + BW / 2, y + 28, {
          size: 14,
          align: "center",
          color: made || !isTrue ? COLORS.ink : COLORS.muted,
          bold: isTrue && i === r.start && r.start > 0,
        });
        if (piles) text(ctx, "たまる", xs[i] + BW / 2, y + 66, { size: 13, align: "center", bold: true, color: COLORS.orange });
        if (i < 3) {
          const bad = isTrue && st.reveal && broken === i + 1;
          arrow(ctx, xs[i] + BW, y + 23, xs[i + 1], y + 23, { color: bad ? COLORS.red : COLORS.green });
          text(ctx, `酵素${i + 1}`, xs[i] + BW + 12, y - 6, { size: 12, color: bad ? COLORS.red : COLORS.green, align: "center" });
          if (bad) text(ctx, "×", xs[i] + BW + 12, y + 34, { size: 20, color: COLORS.red, bold: true, align: "center" });
        }
      });
      if (isTrue && r.start > 0)
        text(ctx, `↑ 加えた${o[r.start]}`, xs[r.start] + BW / 2, y + 84, { size: 12, color: COLORS.purple, align: "center" });
      if (!isTrue)
        text(ctx, "仮説の順序：右の予想の表が、左の実験の結果と合うかを確かめる", 20, y + 84, {
          size: 13,
          color: COLORS.orange,
          bold: true,
        });

      if (st.t > 4 && isTrue) {
        const name = strains[st.strain][0];
        const last = C.order[3];
        const msg = r.grows ? `${name}：${last}ができるので生育できる（＋）` : `${name}：${last}ができないので生育できない（−）`;
        text(ctx, msg, 20, 184, { size: 15, bold: true, color: r.grows ? COLORS.green : COLORS.red });
        const sub = [];
        if (broken && st.reveal) {
          sub.push(`酵素${broken}がはたらかないので、手前の${r.piles}が先へ進めずにたまる。`);
          if (r.grows) sub.push(`加えた${C.order[r.start]}は酵素${broken}より後ろなので、そこから先へ進める。`);
        } else if (broken) sub.push("どの酵素がはたらかないかは、下の表を比べて決める（「表示する」で答え合わせ）。");
        sub.forEach((l, i) => text(ctx, l, 20, 208 + i * 18, { size: 13 }));
      }
    }

    function cell(x, y, w, h, s, { fill = null, color = COLORS.ink, bold = false, size = 13 } = {}) {
      if (fill) {
        ctx.fillStyle = fill;
        ctx.fillRect(x, y, w, h);
      }
      ctx.strokeStyle = COLORS.line;
      ctx.lineWidth = 1;
      ctx.strokeRect(x, y, w, h);
      text(ctx, s, x + w / 2, y + h / 2 + 5, { size, align: "center", color, bold });
    }

    function drawTables() {
      const cols = [null, ...C.adds];
      const head = (a) => (a ? a.replace("物質", "") : "なし");
      const rowOf = (ord, b) => cols.map((a) => result(ord, b, a).grows);
      const y0 = 260,
        rh = 26,
        cw = 70,
        cw2 = 66;
      // 実験の結果（本当の経路で決まる）
      let x0 = 20;
      text(ctx, "実験の結果（＋：生育した −：しなかった）", x0, y0 - 10, { size: 13, bold: true });
      cell(x0, y0, 84, rh, "加えた物質");
      cols.forEach((a, j) => cell(x0 + 84 + j * cw, y0, cw, rh, head(a), { bold: true, size: 12 }));
      const obs = [];
      C.strains.forEach(([name, b], i) => {
        const y = y0 + (i + 1) * rh;
        const si = i + 1;
        cell(x0, y, 84, rh, name, { fill: st.strain === si ? "#eef4fb" : null });
        const row = rowOf(C.order, b);
        obs.push(cols.every((a) => st.seen[key(si, a)]) ? row : null);
        cols.forEach((a, j) => {
          const seen = st.seen[key(si, a)];
          cell(x0 + 84 + j * cw, y, cw, rh, seen ? (row[j] ? "＋" : "−") : "", {
            color: row[j] ? COLORS.green : COLORS.red,
            bold: true,
            fill: st.strain === si && (st.add || null) === a ? "#fff4d6" : null,
          });
        });
      });
      // 経路から予想される表
      x0 = 396;
      const o = order();
      text(ctx, `予想：${st.hyp === "alt" ? "仮説の順序" : "この経路"}で、酵素がはたらかない株`, x0, y0 - 10, {
        size: 13,
        bold: true,
        color: COLORS.purple,
      });
      cell(x0, y0, 84, rh, "加えた物質");
      cols.forEach((a, j) => cell(x0 + 84 + j * cw2, y0, cw2, rh, head(a), { bold: true, size: 12 }));
      const preds = [1, 2, 3].map((k) => rowOf(o, k));
      preds.forEach((row, k) => {
        const y = y0 + (k + 1) * rh;
        cell(x0, y, 84, rh, `酵素${k + 1}が×`);
        row.forEach((g, j) => cell(x0 + 84 + j * cw2, y, cw2, rh, g ? "＋" : "−", { color: g ? COLORS.green : COLORS.red }));
      });
      // 突き合わせ
      let y = y0 + 4 * rh + 26;
      const lines = [];
      C.strains.forEach(([name], i) => {
        if (!obs[i]) return lines.push([`${name}：結果の行がまだうまっていない`, COLORS.muted]);
        const k = preds.findIndex((p) => p.every((g, j) => g === obs[i][j]));
        if (k < 0) lines.push([`${name}：予想のどの行とも合わない → この順序では説明できない`, COLORS.red]);
        else lines.push([`${name}：予想の「酵素${k + 1}が×」の行と同じ → 酵素${k + 1}がはたらかない`, COLORS.green]);
      });
      lines.forEach(([s, c]) => {
        text(ctx, s, 20, y, { size: 13, bold: c !== COLORS.muted, color: c });
        y += 20;
      });
      if (obs.every(Boolean) && st.hyp === "true")
        text(
          ctx,
          `加えて育つ株が多い物質ほど経路の後ろ：${[...C.adds].sort((a, b) => C.order.indexOf(a) - C.order.indexOf(b)).join(" → ")} の順`,
          20,
          y + 4,
          {
            size: 13,
            color: COLORS.purple,
          },
        );
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      text(ctx, C.head, 20, 22, { size: 13, bold: true, color: preset in CONFIGS ? COLORS.purple : COLORS.muted });
      drawPath();
      drawTables();
    }
    return { destroy: () => anim.stop() };
  },
};
