// 用語集（data/<科目>-glossary/）の図。図はすべてコードで描くオリジナル（画像ファイルは使わない）。
// 語のデータの figure に、ここの id を書く。
//   title  図の下に出す説明（1文）
//   svg()  SVG の文字列を返す。viewBox の幅は 360（スマホでほぼ等倍）、文字は 13 以上にする
const FONT = `font-family="inherit" font-size="13"`;

const box = (x, y, w, h, fill, letter, color = "#1f2a24") =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="4" fill="${fill}" stroke="#5d6b63" stroke-width="1"/>` +
  `<text x="${x + w / 2}" y="${y + h / 2 + 5}" text-anchor="middle" ${FONT} font-weight="700" fill="${color}">${letter}</text>`;

function codonAnticodon() {
  const x0 = 24;
  const w = 34;
  const bases = ["A", "U", "G", "G", "C", "A", "U", "U", "C"];
  const codonFill = ["#e6f4ec", "#fdf1dc", "#e4eef9"];
  const mrna = bases.map((b, i) => box(x0 + i * w, 150, w, 26, codonFill[Math.floor(i / 3)], b)).join("");
  const anti = ["U", "A", "C"].map((b, i) => box(x0 + i * w, 110, w, 26, "#fde4df", b)).join("");
  const pairs = [0, 1, 2]
    .map(
      (i) =>
        `<line x1="${x0 + i * w + w / 2}" y1="137" x2="${x0 + i * w + w / 2}" y2="149" stroke="#5d6b63" stroke-width="2" stroke-dasharray="2 2"/>`,
    )
    .join("");
  const brackets = [0, 1, 2]
    .map((k) => {
      const a = x0 + k * 3 * w + 3;
      const b = x0 + (k + 1) * 3 * w - 3;
      return (
        `<path d="M${a} 181 v5 H${b} v-5" fill="none" stroke="#5d6b63" stroke-width="1.5"/>` +
        `<text x="${(a + b) / 2}" y="203" text-anchor="middle" ${FONT} fill="#1f2a24">コドン${k + 1}</text>`
      );
    })
    .join("");
  return `<svg viewBox="0 0 360 212" role="img" aria-label="mRNAのコドンとtRNAのアンチコドンが結合するようすの図">
    <rect x="${x0 + 14}" y="56" width="74" height="54" rx="10" fill="#fde4df" stroke="#5d6b63" stroke-width="1"/>
    <text x="${x0 + 51}" y="88" text-anchor="middle" ${FONT} font-weight="700" fill="#1f2a24">tRNA</text>
    <line x1="${x0 + 51}" y1="56" x2="${x0 + 51}" y2="44" stroke="#5d6b63" stroke-width="2"/>
    <circle cx="${x0 + 51}" cy="30" r="14" fill="#ffffff" stroke="#c2412d" stroke-width="2"/>
    <text x="${x0 + 74}" y="35" ${FONT} fill="#1f2a24">アミノ酸（メチオニン）を運ぶ</text>
    ${anti}
    <text x="${x0 + 3 * w + 8}" y="128" ${FONT} fill="#c2412d" font-weight="700">← アンチコドン（tRNA）</text>
    ${pairs}
    ${mrna}
    <text x="336" y="145" text-anchor="end" ${FONT} fill="#1f2a24" font-weight="700">mRNA</text>
    ${brackets}
  </svg>`;
}

function successionSeries() {
  const stages = [
    { name: "裸地・荒原", note: "先駆種" },
    { name: "草原", note: "" },
    { name: "低木林", note: "" },
    { name: "陽樹林", note: "陽樹が中心" },
    { name: "混交林", note: "" },
    { name: "陰樹林", note: "極相" },
  ];
  const cw = 56;
  const x0 = 12;
  const ground = 112;
  const SUN = "#9ccf7a";
  const SHADE = "#2f7d5b";
  const tree = (cx, h, r, fill) =>
    `<line x1="${cx}" y1="${ground}" x2="${cx}" y2="${ground - h}" stroke="#7a5c3e" stroke-width="3"/>` +
    `<circle cx="${cx}" cy="${ground - h}" r="${r}" fill="${fill}" stroke="#1f2a24" stroke-width="0.6"/>`;
  const grass = (cx) =>
    [-12, -6, 0, 6, 12]
      .map((d) => `<path d="M${cx + d} ${ground} q2 -10 ${d >= 0 ? 4 : -4} -16" fill="none" stroke="#5f9a46" stroke-width="2"/>`)
      .join("");
  const draw = [
    (cx) =>
      `<ellipse cx="${cx - 10}" cy="${ground - 4}" rx="10" ry="6" fill="#b9b2a8"/><ellipse cx="${cx + 10}" cy="${ground - 3}" rx="8" ry="5" fill="#b9b2a8"/>` +
      `<circle cx="${cx - 2}" cy="${ground - 8}" r="2.5" fill="#5f9a46"/><circle cx="${cx + 14}" cy="${ground - 7}" r="2" fill="#5f9a46"/>`,
    (cx) => grass(cx),
    (cx) => grass(cx) + tree(cx - 10, 18, 9, SUN) + tree(cx + 12, 14, 8, SUN),
    (cx) => tree(cx - 12, 52, 13, SUN) + tree(cx + 12, 46, 12, SUN) + tree(cx, 14, 6, SHADE),
    (cx) => tree(cx - 12, 54, 13, SUN) + tree(cx + 12, 50, 13, SHADE) + tree(cx, 16, 6, SHADE),
    (cx) => tree(cx - 12, 56, 14, SHADE) + tree(cx + 12, 52, 13, SHADE) + tree(cx, 18, 6, SHADE),
  ];
  const cols = stages
    .map((s, i) => {
      const cx = x0 + i * cw + cw / 2;
      return (
        draw[i](cx) +
        `<text x="${cx}" y="${ground + 22}" text-anchor="middle" ${FONT} fill="#1f2a24" font-weight="700">${s.name.length > 4 ? "裸地" : s.name}</text>` +
        (s.name.length > 4
          ? `<text x="${cx}" y="${ground + 38}" text-anchor="middle" ${FONT} fill="#1f2a24" font-weight="700">荒原</text>`
          : "") +
        (s.note ? `<text x="${cx}" y="${ground + 58}" text-anchor="middle" ${FONT} fill="#c2412d">${s.note}</text>` : "") +
        (i < stages.length - 1
          ? `<text x="${cx + cw / 2}" y="${ground + 22}" text-anchor="middle" font-size="13" fill="#5d6b63">→</text>`
          : "")
      );
    })
    .join("");
  return `<svg viewBox="0 0 360 214" role="img" aria-label="裸地から草原・低木林・陽樹林・混交林を経て陰樹林（極相）に移る遷移の図">
    <rect x="200" y="8" width="12" height="12" rx="6" fill="${SUN}" stroke="#1f2a24" stroke-width="0.6"/>
    <text x="216" y="19" ${FONT} fill="#1f2a24">陽樹</text>
    <rect x="262" y="8" width="12" height="12" rx="6" fill="${SHADE}" stroke="#1f2a24" stroke-width="0.6"/>
    <text x="278" y="19" ${FONT} fill="#1f2a24">陰樹</text>
    <line x1="${x0}" y1="${ground}" x2="${x0 + 6 * cw}" y2="${ground}" stroke="#a68a64" stroke-width="3"/>
    ${cols}
    <line x1="${x0 + 8}" y1="196" x2="${x0 + 6 * cw - 8}" y2="196" stroke="#5d6b63" stroke-width="1.5"/>
    <path d="M${x0 + 6 * cw - 14} 191 l6 5 l-6 5" fill="none" stroke="#5d6b63" stroke-width="1.5"/>
    <text x="${x0 + 8}" y="190" ${FONT} fill="#5d6b63">地表の光：明るい</text>
    <text x="${x0 + 6 * cw - 8}" y="190" text-anchor="end" ${FONT} fill="#5d6b63">暗い</text>
    <text x="${x0 + 3 * cw}" y="212" text-anchor="middle" ${FONT} fill="#5d6b63">土壌：ほとんどない → 厚くなる</text>
  </svg>`;
}

export const GLOSSARY_FIGS = {
  "codon-anticodon": {
    title: "mRNAのコドンに、tRNAのアンチコドンが相補的に結合し、アミノ酸が運ばれてくる（塩基の組はA–U、G–C）。",
    svg: codonAnticodon,
  },
  "succession-series": {
    title: "遷移の進み方の例。陽樹林の林床は暗くなり、陰樹の幼木だけが育つので、陰樹林（極相）へ移っていく。",
    svg: successionSeries,
  },
};
