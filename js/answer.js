// 数値で答える問題の答え合わせ（js/app.js と scripts/validate.mjs から使う）。

// 入力された文字を数値にする。全角数字、「5.0×10^-2」「5.0e-2」「1,350」なども受け付ける（カンマは桁区切りとして無視する）。
// 末尾の単位（「560mL」の mL など）は読み飛ばす。
export function parseNumber(s) {
  const t = String(s)
    .normalize("NFKC")
    .replace(/\s+/g, "")
    .replace(/[−ー–—]/g, "-")
    .replace(/,/g, "");
  if (!t) return NaN;
  const re = /^([+-]?(?:\d+\.?\d*|\.\d+))(?:[x×*]10\^?\(?([+-]?\d+)\)?|e([+-]?\d+))?$/i;
  // 「560mL」「0.10mol/L」のように単位まで書いた答えは、後ろの単位を読み飛ばす
  const m = t.match(re) || t.replace(/[^\d.)]+$/u, "").match(re);
  if (!m) return NaN;
  const exp = m[2] ?? m[3];
  return Number(m[1]) * (exp !== undefined ? 10 ** Number(exp) : 1);
}

// 正解とのずれが tolerance（割合、既定 2%）以内なら正解
export function isClose(v, ans, tolerance = 0.02) {
  if (!Number.isFinite(v)) return false;
  if (ans === 0) return Math.abs(v) < 1e-12;
  return Math.abs(v - ans) <= Math.abs(ans) * tolerance + 1e-15;
}
