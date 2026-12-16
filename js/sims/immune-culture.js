// 免疫細胞の培養実験：取り出した細胞の組合せとタンパク質（抗原）の有無を変えて、
// ヘルパーT細胞の増殖や抗体の産生が起こるかを見る。1つの条件だけがちがう実験どうしを比べる。
import { createCanvas, controls, select, note, text, arrow, rng, COLORS, FONT } from "./lib.js";

const SETS = {
  "antigen-presentation-01": {
    title: "授業用の問題：ヘルパーT細胞の増殖（3日後）",
    protein: "V",
    after: "3日後",
    resultName: "ヘルパーT細胞の増殖",
    cells: [
      { key: "all", label: "ひ臓の細胞すべて", has: { T: 1, DC: 1, other: 1 } },
      { key: "T", label: "ヘルパーT細胞だけ", has: { T: 1 } },
      { key: "TD", label: "ヘルパーT細胞＋樹状細胞", has: { T: 1, DC: 1 } },
      { key: "TDt", label: "ヘルパーT細胞＋処理した樹状細胞", has: { T: 1, DCt: 1 } },
      { key: "D", label: "樹状細胞だけ", has: { DC: 1 } },
    ],
    table: [
      { n: 1, cells: "all", p: 1, res: "増えた" },
      { n: 2, cells: "T", p: 1, res: "増えなかった" },
      { n: 3, cells: "TD", p: 1, res: "増えた" },
      { n: 4, cells: "TD", p: 0, res: "増えなかった" },
      { n: 5, cells: "TDt", p: 0, res: "増えた" },
    ],
    // 1つの条件だけがちがう組
    checks: [
      { a: 2, b: 3, diff: "樹状細胞の有無", say: "樹状細胞があるときだけ増えた → ヘルパーT細胞がVに反応するには樹状細胞が必要" },
      { a: 3, b: 4, diff: "タンパク質Vの有無", say: "Vがないと増えない → 樹状細胞があるだけでは増えず、Vによって増える" },
      { a: 4, b: 5, diff: "樹状細胞を処理したか", say: "液にVがなくても、Vを取りこんだ樹状細胞があれば増える → 樹状細胞が示すVを認識する" },
    ],
  },
  "antigen-presentation-01-p": {
    title: "問題演習：抗体Wができるか（7日後）",
    protein: "W",
    after: "7日後",
    resultName: "抗体W",
    cells: null, // B・T・樹状細胞をそれぞれ選ぶ
    table: [
      { n: 1, has: { B: 1 }, p: 1, res: "検出されない" },
      { n: 2, has: { B: 1, T: 1, DC: 1 }, p: 1, res: "多く検出された" },
      { n: 3, has: { T: 1, DC: 1 }, p: 1, res: "検出されない" },
      { n: 4, has: { B: 1, T: 1, DC: 1 }, p: 0, res: "検出されない" },
      { n: 5, has: { B: 1, DC: 1 }, p: 1, res: "検出されない" },
    ],
    checks: [
      { a: 2, b: 3, diff: "B細胞の有無", say: "B細胞がないと検出されない → B細胞が必要" },
      { a: 2, b: 5, diff: "ヘルパーT細胞の有無", say: "ヘルパーT細胞がないと検出されない → ヘルパーT細胞が必要" },
      { a: 2, b: 4, diff: "タンパク質Wの有無", say: "Wがないと検出されない → Wが必要" },
      {
        a: 2,
        b: null,
        diff: "樹状細胞の有無",
        say: "実験2と樹状細胞だけがちがう実験がない → 判断できない。「B細胞＋ヘルパーT細胞」にWを加える実験を追加すればわかる",
      },
    ],
  },
};
export const PRESETS = Object.keys(SETS);

const key = (h) => ["B", "T", "DC"].map((k) => (h[k] ? 1 : 0)).join("");

// 文字幅の見積もり（全角は文字の大きさ、半角はその0.6倍）。環境によらず同じ位置で折り返す
const est = (s, size) => [...s].reduce((w, c) => w + (c.charCodeAt(0) > 255 ? size : size * 0.6), 0);

export default {
  mount(root, { preset } = {}) {
    const { ctx, W, H } = createCanvas(
      root,
      760,
      500,
      "取り出した免疫細胞を組み合わせて培養し、増殖や抗体の産生が起こるかを示す図と実験の表",
    );
    const st = { set: SETS[preset] ? preset : "antigen-presentation-01", exp: "1", cells: "all", B: 1, T: 1, DC: 1, p: 1 };
    const ui = controls(root);
    select(ui, {
      label: "場面",
      value: st.set,
      options: Object.entries(SETS).map(([value, s]) => ({ value, label: s.title })),
      onChange: (v) => {
        st.set = v;
        build();
        pickExp("1");
      },
    });
    const ui2 = controls(root);
    let expSel, cellSel, pSel;
    const cellSels = {};

    function build() {
      ui2.innerHTML = "";
      const s = SETS[st.set];
      expSel = select(ui2, {
        label: "実験",
        value: st.exp,
        options: [...s.table.map((r) => ({ value: String(r.n), label: `実験${r.n}` })), { value: "free", label: "表にない組合せ" }],
        onChange: (v) => (v === "free" ? draw() : pickExp(v)),
      });
      if (s.cells) {
        cellSel = select(ui2, {
          label: "培養する細胞",
          value: st.cells,
          options: s.cells.map((c) => ({ value: c.key, label: c.label })),
          onChange: (v) => ((st.cells = v), sync()),
        });
      } else {
        for (const [k, lab] of [
          ["B", "B細胞"],
          ["T", "ヘルパーT細胞"],
          ["DC", "樹状細胞"],
        ]) {
          cellSels[k] = select(ui2, {
            label: lab,
            value: String(st[k]),
            options: [
              { value: "1", label: "入れる" },
              { value: "0", label: "入れない" },
            ],
            onChange: (v) => ((st[k] = +v), sync()),
          });
        }
      }
      pSel = select(ui2, {
        label: `タンパク質${s.protein}`,
        value: String(st.p),
        options: [
          { value: "1", label: "加える" },
          { value: "0", label: "加えない" },
        ],
        onChange: (v) => ((st.p = +v), sync()),
      });
    }
    function pickExp(n) {
      const s = SETS[st.set];
      const r = s.table.find((t) => String(t.n) === n);
      st.exp = n;
      if (s.cells) st.cells = r.cells;
      else for (const k of ["B", "T", "DC"]) st[k] = r.has[k] ? 1 : 0;
      st.p = r.p;
      expSel.value = n;
      if (s.cells) cellSel.value = st.cells;
      else for (const k of ["B", "T", "DC"]) cellSels[k].value = String(st[k]);
      pSel.value = String(st.p);
      draw();
    }
    // 選んだ条件が表のどの実験か
    function current() {
      const s = SETS[st.set];
      if (s.cells) return s.table.find((r) => r.cells === st.cells && r.p === st.p) || null;
      return s.table.find((r) => key(r.has) === key(st) && r.p === st.p) || null;
    }
    function sync() {
      const r = current();
      st.exp = r ? String(r.n) : "free";
      expSel.value = st.exp;
      draw();
    }
    note(
      root,
      "細胞の絵は模式図。表の実験は問題の結果、表にない組合せは「抗原提示を受けたヘルパーT細胞が増え、同じ抗原を認識したB細胞を活性化して抗体ができる」というしくみからの予想（予想と書いて示す）。ある条件が必要かどうかは、<strong>その条件だけがちがう2つの実験</strong>を比べて判断する。",
    );

    // 今の条件での結果
    function outcome() {
      const s = SETS[st.set];
      const r = current();
      if (st.set === "antigen-presentation-01") {
        const has = s.cells.find((c) => c.key === st.cells).has;
        const ok = has.T && ((has.DC && st.p) || has.DCt);
        const why = !has.T
          ? "ヘルパーT細胞を入れていない"
          : ok
            ? "樹状細胞がVの断片を示し、ヘルパーT細胞が認識"
            : has.DC
              ? "Vがないので、樹状細胞が示すものがない"
              : "Vを示す樹状細胞がいない";
        return { has, ok: !!ok, table: r, text: r ? r.res : ok ? "増える（予想）" : "増えない（予想）", why };
      }
      const has = { B: st.B, T: st.T, DC: st.DC };
      if (!r && has.B && has.T && !has.DC && st.p)
        return {
          has,
          ok: null,
          table: null,
          text: "？（資料からはわからない）",
          why: "これが、樹状細胞が必要かを確かめるのに足りない実験",
        };
      const ok = has.B && has.T && has.DC && st.p;
      const why = ok
        ? "樹状細胞→ヘルパーT細胞→B細胞→形質細胞→抗体"
        : !st.p
          ? "Wがないので抗原提示が起こらない"
          : !has.B
            ? "抗体をつくるB細胞がいない"
            : !has.T
              ? "B細胞を活性化するヘルパーT細胞がいない"
              : "Wを抗原提示する樹状細胞がいない";
      return { has, ok: !!ok, table: r, text: r ? r.res : ok ? "検出される（予想）" : "検出されない（予想）", why };
    }

    // ---- 細胞の絵 ----
    function tcell(x, y, active) {
      ctx.fillStyle = active ? "#cfe0f5" : "#e5eef8";
      ctx.strokeStyle = COLORS.blue;
      ctx.lineWidth = active ? 2 : 1.3;
      ctx.beginPath();
      ctx.arc(x, y, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      text(ctx, "T", x, y + 1, { size: 12, align: "center", base: "middle", color: COLORS.blue, bold: true });
    }
    function bcell(x, y, plasma) {
      ctx.fillStyle = plasma ? "#cfe8db" : "#e6f2ec";
      ctx.strokeStyle = COLORS.green;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      if (plasma) ctx.ellipse(x, y, 13, 10, 0, 0, Math.PI * 2);
      else ctx.arc(x, y, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      text(ctx, "B", x, y + 1, { size: 12, align: "center", base: "middle", color: COLORS.green, bold: true });
    }
    function dc(x, y, frags) {
      ctx.strokeStyle = COLORS.orange;
      ctx.lineWidth = 2;
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + 0.3;
        ctx.beginPath();
        ctx.moveTo(x + Math.cos(a) * 9, y + Math.sin(a) * 9);
        ctx.lineTo(x + Math.cos(a) * 17, y + Math.sin(a) * 17);
        ctx.stroke();
      }
      ctx.fillStyle = "#fbe6c8";
      ctx.beginPath();
      ctx.arc(x, y, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      if (frags) {
        ctx.fillStyle = COLORS.red;
        for (let i = 0; i < 3; i++) {
          const a = (i / 3) * Math.PI * 2 + 1;
          ctx.fillRect(x + Math.cos(a) * 10 - 2.5, y + Math.sin(a) * 10 - 2.5, 5, 5);
        }
      }
    }
    function antibody(x, y) {
      ctx.strokeStyle = COLORS.purple;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(x, y + 5);
      ctx.lineTo(x, y);
      ctx.lineTo(x - 4, y - 5);
      ctx.moveTo(x, y);
      ctx.lineTo(x + 4, y - 5);
      ctx.stroke();
    }

    function dish(cx, cy, r, label, o, after) {
      ctx.fillStyle = "#f3f9fc";
      ctx.strokeStyle = COLORS.muted;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      text(ctx, label, cx, cy - r - 8, { size: 13, align: "center", bold: true });
      const R = rng(7);
      const spot = (i, n, ring) => {
        const a = (i / n) * Math.PI * 2 + ring * 0.6;
        const rr = r * (0.28 + ring * 0.24);
        return [cx + Math.cos(a) * rr, cy + Math.sin(a) * rr];
      };
      const { has, ok } = o;
      const practice = st.set !== "antigen-presentation-01";
      const presented = after && (practice ? ok : ok || has.DCt);
      // タンパク質（はじめだけ液に散らばる。処理した樹状細胞の場合は液に無い）
      if (st.p && !after) {
        ctx.fillStyle = COLORS.red;
        for (let i = 0; i < 14; i++) {
          const a = R() * Math.PI * 2,
            rr = R() * r * 0.85;
          ctx.beginPath();
          ctx.arc(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      if (has.other) {
        ctx.fillStyle = "#dde3e0";
        for (let i = 0; i < 6; i++) {
          const [x, y] = spot(i, 6, 2.2);
          ctx.beginPath();
          ctx.arc(x, y, 6, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      if (has.DC || has.DCt) {
        const frag = has.DCt || (after && st.p);
        dc(cx - r * 0.42, cy - r * 0.3, frag);
        dc(cx + r * 0.1, cy + r * 0.5, frag);
      }
      if (has.T) {
        const n = after && ok && !practice ? 10 : after && ok ? 6 : 3;
        for (let i = 0; i < n; i++) {
          const [x, y] = n > 3 ? spot(i, n, i % 2 ? 1.3 : 0.6) : spot(i, 3, 1);
          tcell(x + (n > 3 ? 0 : 6), y, after && ok);
        }
      }
      if (has.B) {
        const plasma = after && ok;
        for (let i = 0; i < 3; i++) {
          const [x, y] = spot(i + 0.5, 3, 2.1);
          bcell(x, y, plasma);
        }
        if (plasma) {
          const R2 = rng(3);
          for (let i = 0; i < 14; i++) {
            const a = R2() * Math.PI * 2,
              rr = r * (0.3 + R2() * 0.6);
            antibody(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
          }
        }
      }
      if (after && o.ok === null) text(ctx, "？", cx, cy + 12, { size: 40, align: "center", bold: true, color: COLORS.muted });
      return presented;
    }

    // 折り返して書き、最後の行の y を返す
    function wrap(str, x, y, width, lh, o) {
      ctx.font = `${o.size}px ${FONT}`;
      let line = "";
      for (const ch of str) {
        if (est(line + ch, o.size) > width && !"。、）→".includes(ch)) {
          text(ctx, line, x, y, o);
          line = ch;
          y += lh;
        } else line += ch;
      }
      text(ctx, line, x, y, o);
      return y;
    }

    function draw() {
      const s = SETS[st.set];
      ctx.clearRect(0, 0, W, H);
      const o = outcome();
      text(ctx, s.title, 14, 20, { size: 13, color: COLORS.muted });
      dish(110, 140, 82, "培養はじめ", o, false);
      arrow(ctx, 202, 140, 238, 140, { color: COLORS.muted });
      text(ctx, s.after, 220, 128, { size: 12, align: "center", color: COLORS.muted });
      dish(330, 140, 82, s.after, o, true);
      // 凡例
      const ly = 254;
      tcell(30, ly, false);
      text(ctx, "ヘルパーT細胞", 44, ly + 4, { size: 12 });
      dc(150, ly, false);
      text(ctx, "樹状細胞", 172, ly + 4, { size: 12 });
      ctx.fillStyle = COLORS.red;
      ctx.fillRect(240, ly - 3, 6, 6);
      text(ctx, `${s.protein}（とその断片）`, 252, ly + 4, { size: 12 });
      if (st.set !== "antigen-presentation-01") {
        bcell(30, ly + 26, false);
        text(ctx, "B細胞", 44, ly + 30, { size: 12 });
        bcell(110, ly + 26, true);
        text(ctx, "形質細胞", 128, ly + 30, { size: 12 });
        antibody(200, ly + 28);
        text(ctx, "抗体W", 210, ly + 30, { size: 12 });
      } else {
        ctx.fillStyle = "#dde3e0";
        ctx.beginPath();
        ctx.arc(30, ly + 26, 6, 0, Math.PI * 2);
        ctx.fill();
        text(ctx, "ほかのひ臓の細胞（B細胞など）", 44, ly + 30, { size: 12 });
      }
      // 結果
      const label = o.table ? `実験${o.table.n}` : "表にない組合せ";
      text(ctx, `${label}：${s.resultName} → ${o.text}`, 14, 318, {
        size: 14,
        bold: true,
        color: o.ok ? COLORS.red : o.ok === null ? COLORS.purple : COLORS.ink,
      });
      text(ctx, o.why, 14, 340, { size: 13, color: COLORS.muted });

      // ---- 表 ----
      const tx = 446,
        ty = 40;
      text(ctx, "実験の結果（表）", tx, ty, { size: 13, bold: true });
      const rows = s.table.map((r) => {
        const cellsLabel = s.cells
          ? s.cells
              .find((c) => c.key === r.cells)
              .label.replace("ヘルパーT細胞", "T")
              .replace("処理した樹状細胞", "処理した樹状")
              .replace("樹状細胞", "樹状")
          : ["B", "T", "DC"]
              .filter((k) => r.has[k])
              .map((k) => ({ B: "B", T: "T", DC: "樹状" })[k])
              .join("＋");
        return { n: r.n, cells: cellsLabel, p: r.p ? "加えた" : "加えない", res: r.res };
      });
      const col = [tx, tx + 36, tx + 160, tx + 214];
      text(ctx, "実験", col[0], ty + 22, { size: 12, color: COLORS.muted });
      text(ctx, "細胞（T＝ヘルパーT）", col[1], ty + 22, { size: 12, color: COLORS.muted });
      text(ctx, s.protein, col[2], ty + 22, { size: 12, color: COLORS.muted });
      text(ctx, "結果", col[3], ty + 22, { size: 12, color: COLORS.muted });
      rows.forEach((r, i) => {
        const y = ty + 46 + i * 24;
        const on = o.table && o.table.n === r.n;
        if (on) {
          ctx.fillStyle = "#fff4e2";
          ctx.fillRect(tx - 4, y - 16, 306, 22);
        }
        text(ctx, String(r.n), col[0] + 8, y, { size: 13, bold: on });
        text(ctx, r.cells, col[1], y, { size: 12 });
        text(ctx, r.p, col[2], y, { size: 12 });
        text(ctx, r.res, col[3], y, { size: 12, color: /増えた|多く/.test(r.res) ? COLORS.red : COLORS.ink });
      });

      // ---- 1つの条件だけがちがう組 ----
      const cy0 = 380;
      ctx.strokeStyle = COLORS.grid;
      ctx.beginPath();
      ctx.moveTo(14, cy0 - 18);
      ctx.lineTo(W - 14, cy0 - 18);
      ctx.stroke();
      text(ctx, "1つの条件だけがちがう実験どうしを比べる", 14, cy0, { size: 13, bold: true });
      let y = cy0 + 2;
      s.checks.forEach((c) => {
        y += 22;
        const on = o.table && (o.table.n === c.a || o.table.n === c.b);
        const pair = c.b ? `実験${c.a}と実験${c.b}` : `実験${c.a}と ？`;
        text(ctx, `${c.diff}：${pair}`, 14, y, { size: 12, bold: true, color: on ? COLORS.orange : c.b ? COLORS.ink : COLORS.purple });
        y = wrap(c.say, 224, y, W - 238, 17, { size: 12, color: c.b ? COLORS.ink : COLORS.purple });
      });
    }
    build();
    pickExp("1");
    return { destroy() {} };
  },
};
