// 実践解説・実践演習（③④）のグラフを SVG で描く。
// グラフはデータ（問題の JSON の graphs）から、置き場所の実際の幅に合わせて描き直す（文字を12px以上に保つため）。
//   kind   "line"（折れ線）・"scatter"（散布図）・"bar"（棒グラフ）・"hist"（度数分布・ヒストグラム）
//   x, y   { label, min, max, step, minor }。bar の x は { label, categories: [...] }
//   series [{ name, points: [[x, y], ...] }]（bar・hist は values: [...]）。style（solid / dashed / dotted）、marker（circle / square / triangle / none）、ref: true（灰色の参考線）、legend: false（凡例に出さない。系列が1つで縦軸の名前と同じときなど）
// 段階的な解説（walkthrough）の各段階は、marks で強調するところを指定する（drawMarks を参照）。
// split: true の図は、比べる系列ごとのパネルに分けて横に並べる（panelsOf を参照）。
import { escapeHtml, inline } from "./text.js";

const INK = "#1f2a24";
const MUTED = "#5d6b63";
const GRID = "#d9e3dd";
const GRID_MINOR = "#ecf1ee";
const AXIS = "#7d8a83";
const HL = "#d0473a";
const BAND = "rgba(224, 138, 30, 0.16)";
const REF = "#9aa59f";
const PALETTE = ["#2f6fb3", "#e08a1e", "#2f7d5b", "#7b4bb3"];
const MARKERS = ["circle", "square", "triangle", "diamond"];
const DASHES = { solid: "", dashed: "7 5", dotted: "2 4" };
const FS = 13; // 目盛り・ラベルの文字の大きさ（px）
const FS_SMALL = 12;

// 文字の幅の見積もり（全角は1文字ぶん、半角は0.6文字ぶん）
export function textWidth(s, fs = FS) {
  let w = 0;
  for (const ch of String(s)) w += /[\x20-\x7e]/.test(ch) ? 0.6 : 1;
  return w * fs;
}

const fmt = (v) => {
  const r = Math.round(v * 1000) / 1000;
  return String(r);
};

function ticks(ax) {
  if (ax.categories) return [];
  const out = [];
  const n = Math.round((ax.max - ax.min) / ax.step);
  for (let i = 0; i <= n; i++) out.push(ax.min + i * ax.step);
  return out;
}

function minorTicks(ax) {
  if (!ax.minor || ax.categories) return [];
  const out = [];
  const n = Math.round((ax.max - ax.min) / ax.minor);
  for (let i = 0; i <= n; i++) out.push(ax.min + i * ax.minor);
  return out;
}

// 縦軸の目盛りの文字に要る幅（複数のグラフを縦に並べるとき、左の余白をそろえるのに使う）
export function leftNeed(g, mini = false) {
  if (mini) return 14;
  const w = Math.max(...ticks(g.y).map((t) => textWidth(fmt(t), FS)), 0);
  return Math.ceil(w) + 12;
}

// 系列の見た目（色・線・印）。参考線（ref）は灰色の破線
function seriesStyle(g, s, i) {
  const k = g.series.filter((x) => !x.ref).indexOf(s);
  return {
    color: s.ref ? REF : s.color || PALETTE[k % PALETTE.length],
    dash: DASHES[s.style || (s.ref ? "dashed" : k % 2 ? "dashed" : "solid")] ?? "",
    marker: s.marker || (s.ref ? "none" : MARKERS[k % MARKERS.length]),
    i,
  };
}

function markerSvg(type, x, y, color, r = 4.2) {
  if (type === "none") return "";
  if (type === "square")
    return `<rect x="${x - r}" y="${y - r}" width="${2 * r}" height="${2 * r}" fill="#fff" stroke="${color}" stroke-width="2"/>`;
  if (type === "triangle")
    return `<path d="M${x} ${y - r * 1.15}L${x + r * 1.1} ${y + r * 0.8}L${x - r * 1.1} ${y + r * 0.8}Z" fill="${color}"/>`;
  if (type === "diamond")
    return `<path d="M${x} ${y - r * 1.2}L${x + r} ${y}L${x} ${y + r * 1.2}L${x - r} ${y}Z" fill="#fff" stroke="${color}" stroke-width="2"/>`;
  return `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}"/>`;
}

const txt = (x, y, s, { fs = FS, anchor = "start", color = INK, weight = 400, halo = false } = {}) =>
  `<text x="${x}" y="${y}" font-size="${fs}" text-anchor="${anchor}" fill="${color}" font-weight="${weight}"${
    halo ? ` stroke="#fff" stroke-width="4" stroke-linejoin="round" paint-order="stroke"` : ""
  }>${escapeHtml(s)}</text>`;

// 系列 s の、横軸 x での値（折れ線の点のあいだは直線で結ぶ）
export function valueAt(s, x) {
  const pts = s.points || [];
  for (let i = 0; i < pts.length; i++) {
    if (pts[i][0] === x) return pts[i][1];
    if (i > 0 && pts[i - 1][0] < x && x < pts[i][0]) {
      const [x0, y0] = pts[i - 1];
      const [x1, y1] = pts[i];
      return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
    }
  }
  return undefined;
}

// グラフ g を幅 width（px）の SVG 文字列にする。
//   marks …… 強調する印（段階的な解説）
//   left  …… 左の余白（縦に並べたグラフの軸をそろえるとき）
//   mini  …… 選択肢の小さなグラフ（目盛りの数字を省き、軸の名前だけ出す）
export function graphSvg(g, width, { marks = [], left = null, mini = false, maxPlot = 260, plot = null } = {}) {
  width = Math.max(150, Math.round(width));
  const W = width;
  const L = left ?? leftNeed(g, mini);
  const R = mini ? 10 : 16;
  const kind = g.kind || "line";
  const visible = g.series;
  // 上の部分：題名 → 縦軸の名前 → 凡例
  let top = 6;
  const head = [];
  const headBoxes = []; // 題名・縦軸の名前・凡例の場所（印の文字はこれをよける）
  if (g.title && !mini) {
    head.push(txt(4, top + FS + 1, g.title, { weight: 700 }));
    headBoxes.push({ x0: 4, x1: 4 + textWidth(g.title, FS), y0: top + 1, y1: top + FS + 4 });
    top += FS + 10;
  }
  const yLabel = mini ? g.y.short || g.y.label : g.y.label;
  if (yLabel) {
    head.push(txt(Math.max(2, L - 8), top + FS_SMALL, yLabel, { fs: FS_SMALL, color: MUTED }));
    const x0 = Math.max(2, L - 8);
    headBoxes.push({ x0, x1: x0 + textWidth(yLabel, FS_SMALL), y0: top, y1: top + FS_SMALL + 2 });
    top += FS_SMALL + 6;
  }
  // 凡例（名前のある系列だけ）。横に並べ、入りきらなければ折り返す
  const legend = visible.filter((s) => s.name && s.legend !== false && !(mini && s.ref && !s.legend));
  if (legend.length && !(mini && g.noLegend)) {
    let x = L;
    let rowY = top + 10;
    const items = [];
    legend.forEach((s) => {
      const st = seriesStyle(g, s, g.series.indexOf(s));
      const label = s.name;
      const w = 30 + textWidth(label, FS_SMALL) + 14;
      if (x + w > W - R && x > L) {
        x = L;
        rowY += FS_SMALL + 8;
      }
      const sample =
        kind === "bar" || kind === "hist"
          ? `<rect x="${x}" y="${rowY - 6}" width="22" height="11" fill="${st.color}" ${s.ref ? 'fill-opacity="0.35"' : ""}/>`
          : `<line x1="${x}" y1="${rowY}" x2="${x + 24}" y2="${rowY}" stroke="${st.color}" stroke-width="2.2" stroke-dasharray="${st.dash}"/>${
              kind === "scatter" || st.marker !== "none" ? markerSvg(st.marker, x + 12, rowY, st.color, 3.6) : ""
            }`;
      headBoxes.push({ x0: x, x1: x + w - 14, y0: rowY - 7, y1: rowY + 6 });
      items.push(`<g data-series="${escapeHtml(s.name)}">${sample}${txt(x + 30, rowY + 4.5, label, { fs: FS_SMALL })}</g>`);
      x += w;
    });
    head.push(...items);
    top = rowY + 12;
  }
  const T = top + 6;
  const xLabelH = g.x.label ? FS_SMALL + 6 : 0;
  const tickH = mini ? 4 : FS + 8;
  // PCの広い画面でも縦に伸びすぎないよう、描画域の高さに上限をつける（「大きく表示」では上限を広げる）
  //   plot …… 描画域の高さを直接決める（配置案A・Bで画面の高さに収めるとき）
  const plotH = mini ? Math.max(70, Math.round(width * 0.42)) : (plot ?? Math.min(maxPlot, Math.max(120, Math.round((W - L - R) * 0.5))));
  const B = T + plotH;
  const H = B + tickH + xLabelH + 8;
  const PW = W - L - R;
  const cats = g.x.categories;
  const xs = (v) => L + ((v - g.x.min) / (g.x.max - g.x.min)) * PW;
  const ys = (v) => B - ((v - g.y.min) / (g.y.max - g.y.min)) * plotH;
  const catX = (i) => L + ((i + 0.5) / cats.length) * PW;

  const body = [];
  // 目盛りの線（細かい線 → 主な線）
  if (!mini) {
    for (const t of minorTicks(g.y)) body.push(`<line x1="${L}" y1="${ys(t)}" x2="${W - R}" y2="${ys(t)}" stroke="${GRID_MINOR}"/>`);
    for (const t of minorTicks(g.x)) body.push(`<line x1="${xs(t)}" y1="${T}" x2="${xs(t)}" y2="${B}" stroke="${GRID_MINOR}"/>`);
  }
  for (const t of ticks(g.y)) {
    body.push(`<line x1="${L}" y1="${ys(t)}" x2="${W - R}" y2="${ys(t)}" stroke="${GRID}"/>`);
    if (!mini) body.push(txt(L - 6, ys(t) + 4.5, fmt(t), { anchor: "end", color: MUTED }));
  }
  if (!cats)
    for (const t of ticks(g.x)) {
      body.push(`<line x1="${xs(t)}" y1="${T}" x2="${xs(t)}" y2="${B}" stroke="${GRID}"/>`);
      if (!mini) body.push(txt(xs(t), B + FS + 4, fmt(t), { anchor: "middle", color: MUTED }));
    }
  else if (!mini) cats.forEach((c, i) => body.push(txt(catX(i), B + FS + 4, c, { anchor: "middle", color: MUTED })));
  // 軸
  body.push(`<line x1="${L}" y1="${T}" x2="${L}" y2="${B}" stroke="${AXIS}" stroke-width="1.4"/>`);
  body.push(`<line x1="${L}" y1="${B}" x2="${W - R}" y2="${B}" stroke="${AXIS}" stroke-width="1.4"/>`);
  if (g.x.label) {
    const xl = mini ? g.x.short || g.x.label : g.x.label;
    body.push(txt(L + PW / 2, B + tickH + FS_SMALL + 2, xl, { fs: FS_SMALL, anchor: "middle", color: MUTED }));
  }

  // 強調する系列（marks の series）。指定があれば、ほかの系列を薄くする
  const focus = marks.filter((m) => m.type === "series").map((m) => m.name);
  const dim = (s) => focus.length && !focus.includes(s.name);

  const bands = [];
  const fore = [];
  // 棒の位置（印の文字が棒に重ならないように、先に求めておく）
  const barRects = [];
  if (kind === "bar" || kind === "hist") {
    const n = g.series.length;
    g.series.forEach((s, si) => {
      (s.values || []).forEach((v, i) => {
        let x0;
        let bw;
        if (kind === "hist") {
          const bwv = g.x.bin || g.x.step;
          x0 = xs(g.x.min + i * bwv);
          bw = xs(g.x.min + (i + 1) * bwv) - x0;
          if (n > 1) {
            bw /= n;
            x0 += si * bw;
          }
        } else {
          const slot = PW / cats.length;
          const gw = slot * 0.7;
          bw = gw / n;
          x0 = L + i * slot + (slot - gw) / 2 + si * bw;
        }
        const y0 = ys(Math.max(g.y.min, Math.min(g.y.max, v)));
        barRects.push({ s, si, i, x0, bw, y0 });
      });
    });
  }
  const nameAt = new Map(); // 系列の名前（label: true）を置く位置
  drawMarks(marks, { g, xs, ys, catX, L, R, T, B, W, bands, fore, barRects, headBoxes, nameAt });

  // 系列
  const seriesSvg = [];
  if (kind === "bar" || kind === "hist") {
    const bars = g.series;
    const n = bars.length;
    bars.forEach((s, si) => {
      const st = seriesStyle(g, s, si);
      const op = dim(s) ? 0.25 : s.ref ? 0.35 : 1;
      (s.values || []).forEach((v, i) => {
        let x0;
        let bw;
        if (kind === "hist") {
          const bwv = g.x.bin || g.x.step;
          x0 = xs(g.x.min + i * bwv);
          bw = xs(g.x.min + (i + 1) * bwv) - x0;
          if (n > 1) {
            bw /= n;
            x0 += si * bw;
          }
        } else {
          const slot = PW / cats.length;
          const gw = slot * 0.7;
          bw = gw / n;
          x0 = L + i * slot + (slot - gw) / 2 + si * bw;
        }
        const y0 = ys(Math.max(g.y.min, Math.min(g.y.max, v)));
        seriesSvg.push(
          `<rect x="${x0 + 0.5}" y="${y0}" width="${Math.max(1, bw - 1)}" height="${B - y0}" fill="${st.color}" fill-opacity="${op}" stroke="${kind === "hist" ? "#fff" : "none"}"/>`,
        );
      });
    });
  } else {
    g.series.forEach((s, si) => {
      const st = seriesStyle(g, s, si);
      const op = dim(s) ? 0.22 : 1;
      const pts = s.points || [];
      let part = "";
      if (kind === "line" && pts.length > 1) {
        const d = pts.map((p, k) => `${k ? "L" : "M"}${xs(p[0]).toFixed(1)} ${ys(p[1]).toFixed(1)}`).join("");
        part += `<path d="${d}" fill="none" stroke="${st.color}" stroke-width="${s.ref ? 2 : 2.4}" stroke-dasharray="${st.dash}" stroke-linejoin="round"/>`;
      }
      const mk = kind === "scatter" && st.marker === "none" ? "circle" : st.marker;
      if (mk !== "none") part += pts.map((p) => markerSvg(mk, xs(p[0]), ys(p[1]), st.color, mini ? 3.2 : 4.2)).join("");
      seriesSvg.push(`<g opacity="${op}">${part}</g>`);
    });
  }
  // 系列の名前を線の右端のそばに出す（label: true の系列だけ）
  for (const s of g.series.filter((x) => x.label && x.points && x.points.length)) {
    const p = s.points[s.points.length - 1];
    const st = seriesStyle(g, s, g.series.indexOf(s));
    if (nameAt.get(s) === null) continue; // 点の文字に名前が入っている
    const cd = nameAt.get(s) || { x: xs(p[0]) - 4, y: ys(p[1]) - 8, anchor: "end" };
    fore.push(txt(cd.x, cd.y, s.name, { fs: FS_SMALL, anchor: cd.anchor, color: st.color, halo: true, weight: 700 }));
  }

  const alt = g.alt || [g.title, g.y.label, g.x.label].filter(Boolean).join("、");
  return `<svg class="graph-svg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${escapeHtml(alt)}" font-family='"Hiragino Sans","Noto Sans JP","Yu Gothic UI",system-ui,sans-serif'>
    <rect x="0" y="0" width="${W}" height="${H}" fill="#fff"/>
    ${head.join("")}${bands.join("")}${body.join("")}${seriesSvg.join("")}${fore.join("")}
  </svg>`;
}

// 段階的な解説で強調する印。
//   { type: "series", name }                  その系列を強調し、ほかを薄くする
//   { type: "vline", x, label } / { type: "hline", y, label }   縦・横の補助線
//   { type: "point", series, x, y, label }      点を丸で囲み、両方の軸へ点線を引く（y を省くと系列の値）
//   { type: "xband", from, to, label } / { type: "yband", from, to, label }   範囲をぬる
//   { type: "line", from: [x, y], to: [x, y], label }   2点を結ぶ線（傾きなど）
//   { type: "text", x, y, text }                文字
//   { type: "bar", index, label }               棒グラフ・ヒストグラムの index 番目の棒を囲む
//   { type: "focus", panel }                    何も描かない。split の図を横にめくる形（スマホ幅）で、文が話しているパネルを見せる
function drawMarks(marks, c) {
  const { g, xs, ys, catX, L, R, T, B, W, bands, fore, barRects = [], headBoxes = [], nameAt = new Map() } = c;
  // 文字は印を描き終えてから置く。点の文字を先に置き、補助線・範囲の文字はそれと重ならない側へ回す。
  const wanted = [];
  //   rank …… 置く順（0：点、1：横の補助線・範囲、2：そのほか）。先に置いた文字を、あとの文字がよける。
  const dots = []; // 丸で囲んだ点。ほかの点の文字は、その点のすぐ横に置かない（どちらの点の値か分からなくなる）
  const guides = []; // 縦・横の補助線（文字はこれも横切らない）
  const hideName = new Set(); // 点の文字に名前が入っているので、名前を別に出さない系列
  const lab = (x, y, s, anchor = "start", alts = [], rank = 2, dot = null) =>
    wanted.push({ cands: [{ x, y, anchor }, ...alts], s, rank, dot });
  // 棒を囲む印の左右の端（hist は階級の幅、bar は棒の区画）と、その文字の左右の端
  const barSpan = (m) => {
    if (g.kind === "hist") {
      const bw = g.x.bin || g.x.step;
      return [xs(g.x.min + m.index * bw), xs(g.x.min + (m.index + 1) * bw)];
    }
    const slot = (W - R - L) / g.x.categories.length;
    const x0 = L + m.index * slot + 2;
    return [x0, x0 + slot - 4];
  };
  const barLabels = marks
    .filter((m) => m.type === "bar" && m.label)
    .map((m) => {
      const [x0, x1] = barSpan(m);
      const w = textWidth(m.label, FS_SMALL);
      return { m, lx0: (x0 + x1) / 2 - w / 2, lx1: (x0 + x1) / 2 + w / 2 };
    })
    // 範囲（xband）の文字も範囲の上の真ん中に置くので、範囲の中の囲みはそろって上の辺を下げる
    // （狭い画面で棒が細いと、文字が囲みの縦の辺にかかるため）
    .concat(marks.filter((m) => m.type === "xband" && m.label).map((m) => ({ m, lx0: xs(m.from) + 3, lx1: xs(m.to) - 3 })));
  for (const m of marks) {
    if (m.type === "vline") {
      const x = g.x.categories ? catX(m.x) : xs(m.x);
      guides.push([x, T, x, B]);
      fore.push(`<line x1="${x}" y1="${T}" x2="${x}" y2="${B}" stroke="${HL}" stroke-width="1.8" stroke-dasharray="5 4"/>`);
      if (m.label) {
        const right = x <= W - 80;
        lab(x + (right ? 4 : -4), T + 12, m.label, right ? "start" : "end", [
          { x: x + (right ? -4 : 4), y: T + 12, anchor: right ? "end" : "start" },
        ]);
      }
    } else if (m.type === "hline") {
      const y = ys(m.y);
      guides.push([L, y, W - R, y]);
      fore.push(`<line x1="${L}" y1="${y}" x2="${W - R}" y2="${y}" stroke="${HL}" stroke-width="1.8" stroke-dasharray="5 4"/>`);
      if (m.label)
        // 右端は少しあける（右端の点から下ろした点線に文字が触れないように）
        lab(
          W - R - 6,
          y - 5,
          m.label,
          "end",
          [
            { x: L + 6, y: y - 5, anchor: "start" },
            { x: W - R - 6, y: y + 15, anchor: "end" },
          ],
          1,
        );
    } else if (m.type === "xband") {
      const x0 = xs(m.from);
      const x1 = xs(m.to);
      bands.push(`<rect x="${x0}" y="${T}" width="${x1 - x0}" height="${B - T}" fill="${BAND}"/>`);
      if (m.label)
        lab((x0 + x1) / 2, T + 13, m.label, "middle", [
          // 真ん中の上に置けないとき（点の文字や線があるなど）：範囲の上の右端・左端、下の真ん中、まん中
          { x: x1 - 4, y: T + 13, anchor: "end" },
          { x: x0 + 4, y: T + 13, anchor: "start" },
          { x: (x0 + x1) / 2, y: B - 6, anchor: "middle" },
          { x: (x0 + x1) / 2, y: (T + B) / 2 + 5, anchor: "middle" },
          // 狭い画面で範囲がせまく、点の文字とぶつかるとき：範囲の中の高さを変えて置く
          ...[0.25, 0.75, 0.38, 0.62].map((f) => ({ x: (x0 + x1) / 2, y: T + (B - T) * f + 5, anchor: "middle" })),
        ]);
    } else if (m.type === "yband") {
      const y0 = ys(m.to);
      const y1 = ys(m.from);
      bands.push(`<rect x="${L}" y="${y0}" width="${W - R - L}" height="${y1 - y0}" fill="${BAND}"/>`);
      if (m.label)
        lab(
          L + 6,
          y0 + 14,
          m.label,
          "start",
          [
            { x: W - R - 6, y: y0 + 14, anchor: "end" },
            // 左右の端に点や文字があるとき：範囲の中の横の位置を変えて置く
            ...[0.5, 0.3, 0.7].map((f) => ({ x: L + (W - R - L) * f, y: y0 + 14, anchor: "middle" })),
          ],
          1,
        );
    } else if (m.type === "point") {
      const s = g.series.find((x) => x.name === m.series);
      const yv = m.y ?? (s ? valueAt(s, m.x) : undefined);
      if (yv === undefined) continue;
      const x = xs(m.x);
      const y = ys(yv);
      fore.push(`<line x1="${L}" y1="${y}" x2="${x}" y2="${y}" stroke="${HL}" stroke-width="1.4" stroke-dasharray="2 3"/>`);
      fore.push(`<line x1="${x}" y1="${y}" x2="${x}" y2="${B}" stroke="${HL}" stroke-width="1.4" stroke-dasharray="2 3"/>`);
      fore.push(`<circle cx="${x}" cy="${y}" r="8" fill="none" stroke="${HL}" stroke-width="2.2"/>`);
      // 点から軸へ引く点線も、ほかの文字がよける（この点の文字は、自分の点線はよけなくてよい）
      guides.push([L, y, x, y], [x, y, x, B]);
      const dot = { x0: x - 40, x1: x + 40, y0: y - 9, y1: y + 9, cx: x, cy: y };
      dots.push(dot);
      const text = m.label ?? fmt(yv);
      // 点の文字が系列の名前で始まる（「C：…」）なら、点のそばの系列の名前は出さない（同じ名前を2つ書かない）
      if (s && s.label && text.startsWith(`${s.name}：`)) hideName.add(s);
      // 点のそばに系列の名前がもう出ている（label: true）なら、同じ名前は重ねて書かない
      if (!(s && s.label && text === s.name)) {
        // 右に置くと枠からはみ出す（枠の内側へ寄せると自分の点線にかかる）ときは左を先にする
        const right = x < W - 70 && x + 11 + textWidth(text, FS_SMALL) <= W - R - 2;
        const r = { x: x + 11, anchor: "start" };
        const l = { x: x - 11, anchor: "end" };
        const [a, b] = right ? [r, l] : [l, r];
        lab(
          a.x,
          y - 9,
          text,
          a.anchor,
          [
            { ...a, y: y + 20 },
            { ...b, y: y - 9 },
            { ...b, y: y + 20 },
            // 上の4つが置けないとき（同じ横軸の値に点が2つ並ぶなど）：点の真上、点の真横。
            // near …… ほかの点の近くでも、その点の丸にかからず、自分の点のほうが近ければ置いてよい
            { x, y: y - 16, anchor: "middle", near: true },
            { ...a, y: y + 4, near: true },
            { ...b, y: y + 4, near: true },
            // 狭い画面で点のまわりに線が集まるとき：点から少し下に離して置く
            { ...b, y: y + 36 },
            { ...a, y: y + 36 },
          ],
          0,
          dot,
        );
      }
    } else if (m.type === "line") {
      const [x0, y0] = m.from;
      const [x1, y1] = m.to;
      fore.push(`<line x1="${xs(x0)}" y1="${ys(y0)}" x2="${xs(x1)}" y2="${ys(y1)}" stroke="${HL}" stroke-width="2.2"/>`);
      // 文字は終わりの点の右上に置く。その先へ続く線などが文字を横切るときは、右下・左上・左下へ移す
      if (m.label) {
        const ex = xs(x1);
        const ey = ys(y1);
        const side = ex > W - 80 ? "end" : "start";
        const sx = side === "end" ? -6 : 6;
        lab(ex + sx, ey - 6, m.label, side, [
          { x: ex + sx, y: ey + 16, anchor: side },
          { x: ex - sx, y: ey - 6, anchor: side === "end" ? "start" : "end" },
          { x: ex - sx, y: ey + 16, anchor: side === "end" ? "start" : "end" },
        ]);
      }
    } else if (m.type === "text") {
      lab(xs(m.x), ys(m.y), m.text, m.anchor || "start");
    } else if (m.type === "bar") {
      const [x0, x1] = barSpan(m);
      // 文字（この囲みの文字、またはとなりの囲みからはみ出した文字）が囲みの上の辺にかかるときは、
      // 囲みの上の辺を文字の下へ下げる（辺が文字を横切らないように）
      const tallest = Math.min(B, ...barRects.filter((r) => r.i === m.index).map((r) => r.y0));
      const wideOwn = m.label && textWidth(m.label, FS_SMALL) > x1 - x0 - 6;
      const fromNext = barLabels.some((o) => o.m !== m && o.lx0 < x1 + 2 && o.lx1 > x0 - 2);
      const top = wideOwn || fromNext ? Math.max(T, Math.min(T + 17, tallest - 4)) : T;
      fore.push(`<rect x="${x0}" y="${top}" width="${x1 - x0}" height="${B - top}" fill="none" stroke="${HL}" stroke-width="2.2" rx="3"/>`);
      if (m.label) lab((x0 + x1) / 2, T + 13, m.label, "middle");
    }
  }
  // 線の右端に出す系列の名前（label: true）も、印の文字がよける
  // 散布図の点の名前は、ほかの点から引いた点線や補助線が横切るなら、点の左下・右上・右下へ移す
  for (const s of g.series.filter((x) => x.label && x.points && x.points.length)) {
    if (hideName.has(s)) {
      nameAt.set(s, null);
      continue;
    }
    const p = s.points[s.points.length - 1];
    const px = xs(p[0]);
    const py = ys(p[1]);
    const w = textWidth(s.name, FS_SMALL);
    const cands = [
      { x: px - 4, y: py - 8, anchor: "end" },
      ...(g.kind === "scatter"
        ? [
            { x: px - 4, y: py + 16, anchor: "end" },
            { x: px + 4, y: py - 8, anchor: "start" },
            { x: px + 4, y: py + 16, anchor: "start" },
          ]
        : []),
    ];
    const boxOf = (cd) => {
      const x0 = cd.anchor === "end" ? cd.x - w : cd.x;
      return { x0, x1: x0 + w, y0: cd.y - FS_SMALL, y1: cd.y + 3 };
    };
    const lines = guides.filter((sg) => segDist(px, py, sg) > 4);
    const cd = cands.find((c) => !lines.some((sg) => segCrosses(boxOf(c), sg))) || cands[0];
    nameAt.set(s, cd);
    dots.push(boxOf(cd));
  }
  // 棒も、補助線・範囲の文字がよける（棒を囲む印の文字は棒の上に置くので、よけない）
  const barBoxes = barRects.map((r) => ({ x0: r.x0, x1: r.x0 + r.bw, y0: r.y0, y1: B, bar: true }));
  // 折れ線も、文字がよける（点の文字は、その点を通る線はよけなくてよい）
  // 系列の点の印（○□△）も、文字で隠さない
  const segs = [...guides];
  const pins = [];
  // 薄くした系列（ほかの系列を強調しているとき）の線と点の印は、文字がよけなくてよい（文字の白いふちで十分読める）
  const focusNames = marks.filter((m) => m.type === "series").map((m) => m.name);
  if (g.kind === "line" || g.kind === "scatter")
    for (const s of g.series) {
      if (focusNames.length && !focusNames.includes(s.name)) continue;
      const pts = (s.points || []).map((p) => [xs(p[0]), ys(p[1])]);
      if (g.kind === "line") for (let k = 1; k < pts.length; k++) segs.push([...pts[k - 1], ...pts[k]]);
      if (s.marker !== "none" && !(s.ref && !s.marker)) pins.push(...pts);
    }
  placeLabels(wanted, dots, { L, R, T, B, W, fore, barBoxes, segs, pins, headBoxes });
}

// 線分が文字の箱を横切るか（箱の縁を少し内側にして、かすめる程度は数えない）
function segCrosses(b, [ax, ay, bx, by]) {
  const r = { x0: b.x0 + 1, x1: b.x1 - 1, y0: b.y0 + 2, y1: b.y1 - 1 };
  const inR = (x, y) => x > r.x0 && x < r.x1 && y > r.y0 && y < r.y1;
  if (inR(ax, ay) || inR(bx, by)) return true;
  const ccw = (px, py, qx, qy, sx, sy) => (sy - py) * (qx - px) > (qy - py) * (sx - px);
  const cross = (cx, cy, dx, dy) =>
    ccw(ax, ay, cx, cy, dx, dy) !== ccw(bx, by, cx, cy, dx, dy) && ccw(ax, ay, bx, by, cx, cy) !== ccw(ax, ay, bx, by, dx, dy);
  return cross(r.x0, r.y0, r.x1, r.y0) || cross(r.x1, r.y0, r.x1, r.y1) || cross(r.x1, r.y1, r.x0, r.y1) || cross(r.x0, r.y1, r.x0, r.y0);
}

// 点と線分の距離
function segDist(px, py, [ax, ay, bx, by]) {
  const dx = bx - ax;
  const dy = by - ay;
  const t = dx || dy ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy))) : 0;
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

// 印の文字を置く。はみ出す文字は枠の内側へ寄せ、候補のうち先に置いた文字と重ならないもの（なければ重なりの最も小さいもの）を選ぶ。
function placeLabels(wanted, dots, { L, R, T, B, W, fore, barBoxes = [], segs = [], pins = [], headBoxes = [] }) {
  const placed = [];
  const boxOf = (cd, s) => {
    const w = textWidth(s, FS_SMALL);
    const raw = cd.anchor === "end" ? cd.x - w : cd.anchor === "middle" ? cd.x - w / 2 : cd.x;
    const x0 = Math.max(L + 2, Math.min(raw, W - R - 2 - w)); // 枠の内側へ寄せる
    return { x0, x1: x0 + w, y0: cd.y - FS_SMALL, y1: cd.y + 3, dx: x0 - raw };
  };
  const hit = (a, b) => a.x0 < b.x1 + 2 && b.x0 < a.x1 + 2 && a.y0 < b.y1 + 1 && b.y0 < a.y1 + 1;
  // 上は描画域の上の余白まで使ってよい（凡例・縦軸の名前と横にずれていれば、そのすき間まで）
  const inside = (b) => b.y0 >= T - 18 && b.y1 <= B + 2;
  const area = (a, b) =>
    Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)) * Math.max(0, Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0));
  const order = [0, 1, 2].flatMap((r) => wanted.filter((w) => w.rank === r));
  for (const w of order) {
    const boxes = w.cands.map((cd) => boxOf(cd, w.s));
    const others = [...placed, ...headBoxes, ...dots.filter((d) => d !== w.dot), ...(w.rank === 1 ? barBoxes : [])];
    // よける線：点の文字なら、その点を通る線は除く
    const cx = w.dot ? (w.dot.x0 + w.dot.x1) / 2 : 0;
    const cy = w.dot ? (w.dot.y0 + w.dot.y1) / 2 : 0;
    // 点の文字の最初の候補（点の右上）は、その点を通る線はよけなくてよい。ほかの候補では、その線も横切らない
    const own = w.dot ? segs.filter((sg) => segDist(cx, cy, sg) > 4) : segs;
    const marks = w.dot ? pins.filter(([px, py]) => Math.hypot(px - cx, py - cy) > 4) : pins;
    // 太字の数字・記号は見積もりより少し広いので、線や点の印との重なりは広めの箱で調べる
    const wide = (b, cd) => {
      const e = 0.15 * (b.x1 - b.x0);
      const [l, r] = cd.anchor === "end" ? [e, 0] : cd.anchor === "middle" ? [e / 2, e / 2] : [0, e];
      return { ...b, x0: b.x0 - l, x1: b.x1 + r };
    };
    // 自分の点を通る線：最初の候補でも、文字そのもの（広げない箱）を横切るならよける
    const through = w.dot ? segs.filter((sg) => segDist(cx, cy, sg) <= 4) : [];
    const clear = (b, cd, j) => {
      const wb = wide(b, cd);
      // 枠の内側へ寄せた文字は、自分の点を通る線もよける
      const lines = j === 0 && !b.dx ? own : segs;
      return (
        !lines.some((sg) => segCrosses(wb, sg)) &&
        !(j === 0 && !b.dx && through.some((sg) => segCrosses(b, sg))) &&
        !marks.some(([px, py]) => px > wb.x0 - 4 && px < wb.x1 + 4 && py > wb.y0 - 4 && py < wb.y1 + 4)
      );
    };
    // near の候補：ほかの点は、丸（半径8）にかからず、文字の中心が自分の点のほうに近ければよい
    const ring = (d) => ({ x0: d.cx - 10, x1: d.cx + 10, y0: d.cy - 10, y1: d.cy + 10 });
    const nearOk = (b) => {
      const mx = (b.x0 + b.x1) / 2;
      const my = (b.y0 + b.y1) / 2;
      const dOwn = Math.hypot(mx - cx, my - cy);
      return dots
        .filter((d) => d !== w.dot)
        .every((d) => (d.cx === undefined ? !hit(d, b) : !hit(ring(d), b) && dOwn + 6 < Math.hypot(mx - d.cx, my - d.cy)));
    };
    const free = (b, j) => {
      if (!inside(b)) return false;
      if (!w.cands[j].near) return !others.some((p) => hit(p, b));
      return ![...placed, ...headBoxes].some((p) => hit(p, b)) && nearOk(b);
    };
    let k = boxes.findIndex((b, j) => free(b, j) && clear(b, w.cands[j], j));
    if (k < 0) {
      // どの候補も線や点の印にかかるときは、かかる数のいちばん少ない候補（文字そのものにかかる線を重く数える）
      const score = (b, j) => {
        const lines = j === 0 && !b.dx ? own : segs;
        const wb = wide(b, w.cands[j]);
        const pinHit = marks.filter(([px, py]) => px > wb.x0 - 4 && px < wb.x1 + 4 && py > wb.y0 - 4 && py < wb.y1 + 4);
        const own0 = j === 0 && !b.dx ? through.filter((sg) => segCrosses(b, sg)).length : 0;
        return (
          10 * (lines.filter((sg) => segCrosses(b, sg)).length + own0) +
          lines.filter((sg) => segCrosses(wb, sg)).length +
          10 * pinHit.length
        );
      };
      const sc = boxes.map((b, j) => (free(b, j) ? score(b, j) : Infinity));
      const best = Math.min(...sc);
      if (best < Infinity) k = sc.indexOf(best);
    }
    if (k < 0) {
      const cost = boxes.map((b) => others.reduce((t, p) => t + area(p, b), 0) + (inside(b) ? 0 : 1000));
      k = cost.indexOf(Math.min(...cost));
    }
    const b = boxes[k];
    placed.push(b);
    const cd = w.cands[k];
    fore.push(txt(cd.x + b.dx, cd.y, w.s, { fs: FS_SMALL, color: HL, weight: 700, anchor: cd.anchor, halo: true }));
  }
}

// ---------- 画面に置く ----------

// 配置（2026-12-17 ゆうさんが選んだ案A）：グラフは横に並べ、説明と「前へ・次へ」はその下。
//   広い画面では 2〜3枚を1行に（4枚以上は2列）、高さは箱が画面（大きく表示では枠）に収まるように決める。
//   狭い画面（スマホ）では1枚ずつ横にめくる形にし、強調のあるグラフまで自動でめくる。
const WIDE = 560; // 箱の本体（.gb-body）がこれより広いときに横に並べる
const GAP = 8;

// グラフの上下の余白（題名・凡例・目盛り）の高さ
function overheadOf(g, cw, left) {
  const m = /height="(\d+(?:\.\d+)?)"/.exec(graphSvg(g, cw, { left, plot: 100 }));
  return m ? Number(m[1]) - 100 : 130;
}

// 比べる図（split: true）を、比べる系列ごとのパネルに分ける。軸（目盛り）はそろえ、色・線・印はもとの図のまま。
//   参考線（ref）はすべてのパネルに入れる。パネルの題名は系列の名前、もとの題名は caption としてパネルの上に出す。
function panelsOf(g) {
  if (!g.split) return [{ g }];
  const refs = g.series.filter((s) => s.ref);
  return g.series
    .filter((s) => !s.ref)
    .map((s, k) => ({
      name: s.name,
      caption: g.title,
      g: {
        ...g,
        split: false,
        title: s.name,
        alt: [g.title, s.name, g.y.label, g.x.label].filter(Boolean).join("、"),
        series: [
          ...refs,
          {
            ...s,
            color: s.color || PALETTE[k % PALETTE.length],
            style: s.style || (k % 2 ? "dashed" : "solid"),
            marker: s.marker || MARKERS[k % MARKERS.length],
            legend: false,
          },
        ],
      },
    }));
}

// パネル name に出す印：panel を書いた印はそのパネルだけ、系列の点（point の series）はその系列のパネルだけ、
// ほかの印（補助線・範囲・棒）はすべてのパネル。series の強調は、ほかのパネルの系列を薄くする。
function panelMarks(marks, name) {
  return marks.filter((m) => (m.panel ? m.panel === name : m.type === "point" && m.series ? m.series === name : true));
}

// 置き場所 el に、グラフ（1枚以上）を幅に合わせて描く。幅が変わったら描き直す。
//   specs …… id → グラフのデータ
//   ids   …… 並べるグラフの id（並べ方は上の説明のとおり。選択肢の小さなグラフ mini は1枚ずつ）
//   marks …… 強調する印（{ graph: id, ... }。graph を省くと最初のグラフ）
// 戻り値は止めるための関数
export function mountGraphs(el, specs, ids, marks = [], { mini = false } = {}) {
  // 比べる図（split: true）は、比べる系列ごとの1枚（パネル）に分ける
  const panels = ids.flatMap((id) => {
    const g = typeof id === "string" ? specs[id] : id;
    if (!g) return [];
    const ms = typeof id === "string" ? marks.filter((m) => (m.graph ?? ids[0]) === id) : [];
    return mini ? [{ g, marks: ms }] : panelsOf(g).map((p) => ({ ...p, marks: p.name ? panelMarks(ms, p.name) : ms }));
  });
  const list = panels.map((p) => p.g);
  const marksOf = (i) => panels[i].marks;
  el.classList.add("graph-set");
  const draw = () => {
    const w = el.clientWidth;
    if (!w) return;
    const box = mini ? null : el.closest(".graph-box");
    const full = !!box && box.classList.contains("full");
    const n = list.length;
    const body = box && box.querySelector(".gb-body");
    const wide = !!body && body.clientWidth >= WIDE;

    // 並べ方：cols 列。swipe は横にめくる1行
    let cols = 1;
    let swipe = false;
    if (box && n >= 2) {
      if (wide) cols = n >= 4 ? 2 : Math.min(n, 3);
      else swipe = true;
    }
    const cw = swipe ? Math.round(w * 0.9) : cols > 1 ? (w - GAP * (cols - 1)) / cols : w;
    const rows = swipe ? 1 : Math.ceil(n / cols);
    el.classList.toggle("grid2", !swipe && cols === 2);
    el.classList.toggle("grid3", !swipe && cols === 3);
    el.classList.toggle("swipe", swipe);
    // 縦に並ぶグラフ（2列の上下）は左の余白（＝縦軸の位置）をそろえる
    const left = !swipe && cols === 2 && n > 2 ? Math.max(...list.map((g) => leftNeed(g, mini))) : null;

    let opts = {};
    if (box && (full || wide)) {
      // 箱が画面（大きく表示では画面いっぱいの枠）の高さに収まるよう、描画域の高さを決める
      const header = document.querySelector(".app-header");
      const viewH = full ? box.clientHeight : window.innerHeight - (header ? header.offsetHeight : 0) - 16;
      const head = box.querySelector(".graph-head");
      const panel = box.querySelector(".gb-side");
      const other = (head ? head.offsetHeight + 4 : 0) + 30 + (panel ? panel.offsetHeight + 8 : 0);
      const per = (viewH - other - GAP * (rows - 1)) / rows;
      const over = Math.max(...list.map((g) => overheadOf(g, cw, left)));
      const pw = cw - (left ?? 40) - 16;
      // 1枚だけのグラフは横いっぱいに広がるので、低めにして説明と「前へ・次へ」まで見えるようにする
      const cap = Math.round(pw * (full ? 0.7 : n === 1 ? 0.42 : 0.6));
      opts.plot = Math.max(80, Math.min(cap, Math.round(per - over)));
    }
    el.innerHTML = list
      .map((g, i) => `<div class="graph-cell">${graphSvg(g, cw, { marks: marksOf(i), left, mini, ...opts })}</div>`)
      .join("");
    // 分けた図は、もとの図の題名（「図1 …」）をパネルの上に1つ出す
    const caption = (panels.find((p) => p.caption) || {}).caption;
    let cap = el.previousElementSibling && el.previousElementSibling.classList.contains("graph-caption") ? el.previousElementSibling : null;
    if (caption && !cap) {
      cap = document.createElement("p");
      cap.className = "graph-caption";
      el.before(cap);
    }
    if (cap) {
      cap.hidden = !caption;
      cap.textContent = caption || "";
    }
    // 横にめくる形では、枚数の案内を添え、強調のあるグラフが見えるところまでめくる
    let hint = el.nextElementSibling && el.nextElementSibling.classList.contains("swipe-hint") ? el.nextElementSibling : null;
    if (swipe && !hint) {
      hint = document.createElement("p");
      hint.className = "swipe-hint";
      el.after(hint);
    }
    if (hint) {
      hint.hidden = !swipe;
      hint.textContent = `グラフは${n}枚。横にめくると次のグラフが見られます`;
    }
    if (swipe) {
      // 分けた図では、文が話しているパネル（focus）、そのパネルだけの印（棒・点など）があるパネル、
      // なければ強調している系列のパネル、それもなければ印のあるパネルまでめくる
      const told = (i) => panels[i].name && marksOf(i).some((m) => m.type === "focus");
      const pinned = (i) => panels[i].name && marksOf(i).some((m) => m.panel || m.type === "point");
      const own = (i) => panels[i].name && marksOf(i).some((m) => m.type === "series" && m.name === panels[i].name);
      let k = list.findIndex((g, i) => told(i));
      if (k < 0) k = list.findIndex((g, i) => pinned(i));
      if (k < 0) k = list.findIndex((g, i) => own(i));
      if (k < 0) k = list.findIndex((g, i) => marksOf(i).length);
      if (k > 0) el.scrollLeft = el.children[k].offsetLeft - el.offsetLeft;
      else el.scrollLeft = 0;
    }
  };
  draw();
  el.redraw = draw;
  let last = el.clientWidth;
  const ro =
    typeof ResizeObserver !== "undefined"
      ? new ResizeObserver(() => {
          if (el.clientWidth !== last) {
            last = el.clientWidth;
            draw();
          }
        })
      : null;
  if (ro) ro.observe(el);
  // 画面の高さが変わったとき（向きを変えたときなど）も描き直す
  const onResize = () => draw();
  if (!mini && typeof window !== "undefined") window.addEventListener("resize", onResize);
  return () => {
    if (ro) ro.disconnect();
    if (!mini && typeof window !== "undefined") window.removeEventListener("resize", onResize);
  };
}

// 「⤢ 大きく表示」：箱 box を画面いっぱいに出す（グラフは幅に合わせて描き直される）
export function zoomButton(box) {
  const zoom = document.createElement("button");
  zoom.type = "button";
  zoom.className = "btn secondary small graph-zoom";
  zoom.textContent = "⤢ 大きく表示";
  const setFull = (on) => {
    box.classList.toggle("full", on);
    document.body.classList.toggle("sim-open", on);
    zoom.textContent = on ? "✕ 閉じる" : "⤢ 大きく表示";
    zoom.setAttribute("aria-pressed", String(on));
    // 幅が変わらなくても高さの上限が変わるので描き直す
    box.querySelectorAll(".graph-set").forEach((s) => s.redraw && s.redraw());
    if (!on) box.scrollIntoView({ block: "nearest" });
  };
  zoom.addEventListener("click", () => setFull(!box.classList.contains("full")));
  box.addEventListener("keydown", (e) => e.key === "Escape" && box.classList.contains("full") && setFull(false));
  return zoom;
}

// 箱の形：見出し → 本体（グラフ .gb-main、その下に説明と操作 .gb-side）
function makeBox(cls, title) {
  const box = document.createElement("div");
  box.className = `graph-box ${cls}`;
  box.innerHTML = `
    <div class="graph-head">${title ? `<span class="graph-title">${escapeHtml(title)}</span>` : "<span></span>"}</div>
    <div class="gb-body"><div class="gb-main"></div><div class="gb-side"></div></div>`;
  box.querySelector(".graph-head").appendChild(zoomButton(box));
  return box;
}

// 段階的な解説：グラフと説明文を1段階ずつ見せる（「◀ 前へ」「次へ ▶」）。
//   steps …… [{ text, graphs: [id...], marks: [...] }]。graphs を省くと前の段階と同じグラフ
// 戻り値は止めるための関数
export function mountWalkthrough(el, specs, steps, { title = "グラフで確かめる" } = {}) {
  let i = 0;
  let stop = () => {};
  const box = makeBox("walkthrough", title);
  box.querySelector(".gb-side").innerHTML = `
    <div class="wt-text" aria-live="polite"></div>
    <div class="wt-nav">
      <button class="btn secondary small" type="button" data-wt="prev">◀ 前へ</button>
      <span class="wt-count"></span>
      <button class="btn small" type="button" data-wt="next">次へ ▶</button>
    </div>`;
  box.querySelector(".gb-main").innerHTML = `<div class="wt-graphs"></div>`;
  el.appendChild(box);
  const graphsOf = (k) => {
    for (let j = k; j >= 0; j--) if (steps[j].graphs && steps[j].graphs.length) return steps[j].graphs;
    return Object.keys(specs).slice(0, 1);
  };
  const show = () => {
    stop();
    const st = steps[i];
    // 説明文を先に入れてから描く（操作パネルの高さに合わせてグラフの大きさを決めるため）
    box.querySelector(".wt-text").innerHTML = inline(st.text);
    box.querySelector(".wt-count").textContent = `${i + 1} / ${steps.length}`;
    box.querySelector('[data-wt="prev"]').disabled = i === 0;
    box.querySelector('[data-wt="next"]').disabled = i === steps.length - 1;
    stop = mountGraphs(box.querySelector(".wt-graphs"), specs, graphsOf(i), st.marks || []);
  };
  // ボタンを押したら、箱全体（グラフと説明）が画面に入るように少しだけ動かす
  const reveal = () => {
    if (box.classList.contains("full")) return;
    const header = document.querySelector(".app-header");
    box.style.scrollMarginTop = `${(header ? header.offsetHeight : 0) + 8}px`;
    box.scrollIntoView({ block: "nearest" });
  };
  box.querySelector('[data-wt="prev"]').addEventListener("click", () => {
    if (i > 0) i--;
    show();
    reveal();
  });
  box.querySelector('[data-wt="next"]').addEventListener("click", () => {
    if (i < steps.length - 1) i++;
    show();
    reveal();
  });
  show();
  return () => stop();
}

// 図（グラフ1枚以上）を「⤢ 大きく表示」つきの箱に入れて置く。
export function mountFigure(el, specs, ids, { caption = "" } = {}) {
  const box = makeBox("figure", caption);
  box.querySelector(".gb-main").innerHTML = `<div class="fig-graphs"></div>`;
  el.appendChild(box);
  return mountGraphs(box.querySelector(".fig-graphs"), specs, ids);
}
