// 外来の捕食者と隠れ場所：水草のある水槽・ない水槽で、在来の小さな動物が生き残る数と、いる場所を比べる
import { createCanvas, controls, select, slider, button, note, loop, text, rng, clamp, COLORS } from "./lib.js";

export const PREDATORS = {
  fishP: { label: "魚P", kind: "fish", habit: "泳いで追うが、水草に入りにくい" },
  crayQ: { label: "ザリガニQ", kind: "cray", habit: "水草の中も底を歩きまわる" },
  fishR: { label: "魚R", kind: "fish", habit: "肉食性の外来魚" },
};

// alive：期間の終わりに生き残った数（表の値）、inWeed：昼間に水草の中にいた割合（％、表の値）
export const SETS = {
  "alien-01": {
    label: "授業用の問題",
    prey: "幼生",
    days: 3,
    tanks: [
      { name: "幼生だけ", weed: true, pred: null, alive: 20, inWeed: 30 },
      { name: "幼生＋魚P", weed: true, pred: "fishP", alive: 17, inWeed: 85 },
      { name: "幼生＋ザリガニQ", weed: true, pred: "crayQ", alive: 6, inWeed: 80 },
    ],
    compare: [
      {
        a: 0,
        b: 1,
        title: "魚Pの影響",
        text: [
          "魚Pを入れると、生き残り 20→17匹、水草の中にいた割合 30→85％。",
          "幼生は水草の中に隠れるようになり、食べられたのは少なかった。",
        ],
      },
      {
        a: 0,
        b: 2,
        title: "ザリガニQの影響",
        text: ["ザリガニQを入れると、生き残り 20→6匹、水草の中にいた割合 30→80％。", "水草の中に隠れても、多くの幼生が食べられた。"],
      },
      {
        a: 1,
        b: 2,
        title: "水草はどちらに役立つか",
        text: [
          "どちらも水草の中に隠れている（85％・80％）が、生き残りは 17匹と 6匹。",
          "水草の中に隠れることは魚Pには役立つが、水草に入るザリガニQにはあまり役立たない。",
        ],
      },
    ],
  },
  "alien-01-p": {
    label: "問題演習",
    prey: "メダカ",
    days: 5,
    tanks: [
      { name: "水草あり・魚Rなし", weed: true, pred: null, alive: 20, inWeed: 25 },
      { name: "水草なし・魚Rなし", weed: false, pred: null, alive: 20, inWeed: null },
      { name: "水草あり・魚Rあり", weed: true, pred: "fishR", alive: 15, inWeed: 90 },
      { name: "水草なし・魚Rあり", weed: false, pred: "fishR", alive: 4, inWeed: null },
    ],
    compare: [
      {
        a: 0,
        b: 1,
        title: "魚Rがいないときの水草の影響",
        text: [
          "魚Rがいないとき、水草あり 20匹・水草なし 20匹。",
          "→ 魚Rがいなければ、水草の有無は生き残りに影響しない。ちがう条件は水草だけ。",
        ],
      },
      {
        a: 2,
        b: 3,
        title: "魚Rがいるときの水草の影響",
        text: ["魚Rがいるとき、水草あり 15匹・水草なし 4匹。", "→ 魚Rがいるとき、水草は隠れ場所になり、生き残る数を増やす。"],
      },
      {
        a: 0,
        b: 2,
        title: "魚Rがいると、いる場所は変わるか",
        text: [
          "水草ありの水槽で、魚Rなし 20匹（水草の中 25％）、魚Rあり 15匹（水草の中 90％）。",
          "→ 魚Rがいると、メダカは水草の中に隠れるようになる。",
        ],
      },
      { a: 1, b: 3, title: "魚Rはメダカを食べるか", text: ["水草なしの水槽で、魚Rなし 20匹、魚Rあり 4匹。", "→ 魚Rはメダカを捕食する。"] },
    ],
  },
};
export const PRESETS = Object.keys(SETS);

// t 日目の生き残りの数（期間の終わりに表の数になるよう、日数に比例して減るとした）
export const aliveAt = (tank, t, days) => 20 - Math.round(((20 - tank.alive) * clamp(t, 0, days)) / days);

export default {
  mount(root, { preset } = {}) {
    const { ctx, W, H } = createCanvas(root, 760, 440, "水槽の中の在来の動物と外来の捕食者、生き残った数と水草の中にいた割合");
    const ui = controls(root);
    const first = SETS[preset] ? preset : null;
    const st = { set: first || "alien-01", cmp: 0, t: 0 };
    select(ui, {
      label: "データ",
      value: st.set,
      options: Object.entries(SETS).map(([value, s]) => ({ value, label: `${s.label}の表（${s.tanks.length}つの水槽）` })),
      onChange: (v) => {
        st.set = v;
        st.cmp = 0;
        fillCompare();
        reset();
      },
    });
    const cmpSel = select(ui, { label: "比べる水槽", options: [], onChange: (v) => (st.cmp = Number(v)) });
    function fillCompare() {
      cmpSel.innerHTML = "";
      SETS[st.set].compare.forEach((c, i) => {
        const o = document.createElement("option");
        o.value = String(i);
        o.textContent = `水槽${c.a + 1}と水槽${c.b + 1}（${c.title}）`;
        cmpSel.appendChild(o);
      });
      cmpSel.value = String(st.cmp);
    }
    fillCompare();
    const day = slider(ui, {
      label: "経過日数",
      min: 0,
      max: SETS[st.set].days,
      step: 1,
      value: 0,
      format: (v) => `${v} 日`,
      onInput: (v) => (st.t = v),
    });
    button(ui, "はじめから", () => reset(), false);
    function reset() {
      st.t = 0;
      day.input.max = SETS[st.set].days;
      day.value = 0;
    }
    note(
      root,
      "どの水槽も、はじめに20匹ずつ入れた。魚は泳いで追うが、水草の茂みには入りにくい。ザリガニは水草の中でも底を歩きまわる。<strong>ちがう条件が1つだけ</strong>の水槽どうしを比べると、その条件の影響がわかる。人間の活動によって本来の生息地以外に持ちこまれてすみついた生物を<strong>外来生物</strong>といい、在来の生物を捕食したり、すみかや食物を奪ったりして、生物多様性を減らすことがある。生き残りの数と水草の中にいた割合は問題の表の値で、途中の日の数は日数に比例して減るとした。動きは様子を示す図。",
    );

    const anim = loop(root, (dt, el) => {
      const d = SETS[st.set].days;
      if (st.t < d) {
        st.t = Math.min(d, st.t + dt * 0.6);
        if (Math.floor(st.t) !== day.value) day.value = Math.floor(st.t);
      }
      draw(el);
    });

    const R = rng(8);
    const ind = Array.from({ length: 20 }, () => ({ u: R(), v: R(), p: R() * 6.28, s: 0.6 + R() * 0.8 }));
    const weedPos = Array.from({ length: 9 }, () => ({ u: R(), h: 0.55 + R() * 0.4 }));

    function prey(kind, x, y, dir) {
      if (kind === "幼生") {
        ctx.fillStyle = "#2f2a25";
        ctx.beginPath();
        ctx.ellipse(x, y, 5, 4, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#2f2a25";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(x - 4 * dir, y);
        ctx.lineTo(x - 11 * dir, y + 2);
        ctx.stroke();
      } else {
        ctx.fillStyle = "#c79a4b";
        ctx.beginPath();
        ctx.ellipse(x, y, 6, 2.6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(x - 5 * dir, y);
        ctx.lineTo(x - 9 * dir, y - 3);
        ctx.lineTo(x - 9 * dir, y + 3);
        ctx.closePath();
        ctx.fill();
      }
    }
    function fish(x, y, dir) {
      ctx.fillStyle = "#5a6f86";
      ctx.beginPath();
      ctx.ellipse(x, y, 18, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(x - 15 * dir, y);
      ctx.lineTo(x - 26 * dir, y - 8);
      ctx.lineTo(x - 26 * dir, y + 8);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.beginPath();
      ctx.arc(x + 11 * dir, y - 2, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
    function cray(x, y) {
      ctx.fillStyle = "#b8452f";
      ctx.beginPath();
      ctx.ellipse(x, y, 13, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(x + 15, y - 4, 5, 3, -0.4, 0, Math.PI * 2);
      ctx.ellipse(x + 15, y + 3, 5, 3, 0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#b8452f";
      ctx.lineWidth = 1;
      for (let k = -1; k <= 1; k++) {
        ctx.beginPath();
        ctx.moveTo(x + k * 5, y + 4);
        ctx.lineTo(x + k * 5 - 2, y + 9);
        ctx.stroke();
      }
    }

    function tank(s, tk, i, x, y, w, h, el, hl) {
      const alive = aliveAt(tk, st.t, s.days);
      ctx.fillStyle = COLORS.water;
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = "#c8b99a";
      ctx.fillRect(x, y + h - 10, w, 10);
      const wx = x + 4;
      const ww = w * 0.42;
      if (tk.weed) {
        ctx.strokeStyle = "#5d8a3a";
        ctx.lineWidth = 3;
        weedPos.forEach((p) => {
          const bx = wx + 6 + p.u * (ww - 12);
          const top = y + h - 10 - p.h * (h - 20);
          ctx.beginPath();
          ctx.moveTo(bx, y + h - 10);
          ctx.quadraticCurveTo(bx + 8, (top + y + h) / 2, bx - 2, top);
          ctx.stroke();
        });
      }
      const nIn = tk.weed ? Math.round(((tk.inWeed || 0) / 100) * alive) : 0;
      for (let k = 0; k < alive; k++) {
        const a = ind[k];
        const inW = k < nIn;
        const x0 = inW ? wx + 8 : x + (tk.weed ? ww + 14 : 14);
        const x1 = inW ? wx + ww - 8 : x + w - 14;
        const px = x0 + a.u * (x1 - x0) + Math.sin(el * a.s + a.p) * 5;
        const py = y + 16 + a.v * (h - 40) + Math.cos(el * a.s * 1.3 + a.p) * 3;
        prey(s.prey, clamp(px, x0, x1), py, Math.cos(el * a.s + a.p) > 0 ? 1 : -1);
      }
      if (tk.pred) {
        const P = PREDATORS[tk.pred];
        if (P.kind === "fish") {
          // 開けた水の中を行き来する
          const x0 = x + (tk.weed ? ww + 34 : 34);
          const x1 = x + w - 30;
          const ph = (el * 0.25 + i * 0.3) % 2;
          const f = ph < 1 ? ph : 2 - ph;
          fish(x0 + f * (x1 - x0), y + h * 0.42, ph < 1 ? 1 : -1);
        } else {
          // 底を、水草の中も歩く
          const ph = (el * 0.12 + 0.2) % 1;
          cray(x + 20 + ph * (w - 50), y + h - 16);
        }
      }
      ctx.strokeStyle = hl ? COLORS.red : COLORS.ink;
      ctx.lineWidth = hl ? 3 : 1.5;
      ctx.strokeRect(x, y, w, h);
      return alive;
    }

    function draw(el) {
      ctx.clearRect(0, 0, W, H);
      const s = SETS[st.set];
      const c = s.compare[st.cmp];
      const end = st.t >= s.days;
      if (first && st.set === first)
        text(ctx, `${first.endsWith("-p") ? "問題演習" : "授業用の問題"}の条件`, 16, 20, { size: 12, color: COLORS.blue, bold: true });
      text(ctx, `${s.prey}を20匹ずつ入れてから ${Math.floor(st.t)} 日${end ? "（調べた日・表の値）" : ""}`, 16, 44, {
        size: 16,
        bold: true,
      });
      const n = s.tanks.length;
      const gap = n === 3 ? 22 : 14;
      const w = (720 - gap * (n - 1)) / n;
      s.tanks.forEach((tk, i) => {
        const x = 20 + i * (w + gap);
        const hl = i === c.a || i === c.b;
        text(ctx, `水槽${i + 1}`, x, 70, { size: 13, bold: true, color: hl ? COLORS.red : COLORS.ink });
        text(ctx, tk.name, x + 46, 70, { size: 12 });
        const alive = tank(s, tk, i, x, 80, w, 150, el, hl);
        text(ctx, `生き残り ${alive}匹`, x, 252, { size: 14, bold: true });
        ctx.fillStyle = COLORS.grid;
        ctx.fillRect(x, 260, w, 10);
        ctx.fillStyle = COLORS.green;
        ctx.fillRect(x, 260, (w * alive) / 20, 10);
        text(ctx, `水草の中にいた割合 ${tk.inWeed === null ? "―" : `${tk.inWeed}％`}`, x, 288, { size: 12 });
        if (tk.pred) text(ctx, `${PREDATORS[tk.pred].label}：${PREDATORS[tk.pred].habit}`, x, 308, { size: 12, color: COLORS.muted });
      });
      // 比べた結果
      const y = 340;
      text(ctx, `水槽${c.a + 1}と水槽${c.b + 1}を比べる（${c.title}）`, 16, y, { size: 14, bold: true, color: COLORS.red });
      if (end) {
        c.text.forEach((line, k) => text(ctx, line, 16, y + 24 + k * 20, { size: 13 }));
      } else {
        text(ctx, `${s.days}日目まで進めると、表の結果を比べられる`, 16, y + 24, { size: 13, color: COLORS.muted });
      }
      text(ctx, "生き残りの棒：20匹を全体とした長さ", 744, 428, { size: 12, color: COLORS.muted, align: "right" });
    }

    return { destroy: () => anim.stop() };
  },
};
