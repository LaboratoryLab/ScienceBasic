// 問題データの本文を安全にHTMLへ変換する小さな記法。
// 使える記法: 空行で段落 / 改行で改行 / **太字** / 下付き _{2} / 上付き ^{2+}
// 表: 「| 見出し | 見出し |」の行を続けて書く（1行目が見出し、各行の1列目は行の見出し）
// HTMLタグはすべて文字として表示される（エスケープされる）。

export function escapeHtml(s) {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

export function inline(s) {
  return escapeHtml(s)
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/_\{([^}]*)\}/g, "<sub>$1</sub>")
    .replace(/\^\{([^}]*)\}/g, "<sup>$1</sup>");
}

export function blocks(s) {
  if (!s) return "";
  return String(s)
    .trim()
    .split(/\n\s*\n/)
    .map(block)
    .join("");
}

const TABLE_ROW = /^\s*\|.*\|\s*$/;

export function tableCells(line) {
  return line.trim().slice(1, -1).split("|").map((c) => c.trim());
}

// 段落の中で、表の行（| で始まり | で終わる行）が続くところを表にし、ほかは文章にする
function block(p) {
  let out = "";
  let text = [];
  let rows = [];
  const flushText = () => {
    if (text.length) out += `<p>${text.map(inline).join("<br>")}</p>`;
    text = [];
  };
  const flushTable = () => {
    if (rows.length) out += table(rows);
    rows = [];
  };
  for (const line of p.split("\n")) {
    if (TABLE_ROW.test(line)) {
      flushText();
      rows.push(tableCells(line));
    } else {
      flushTable();
      text.push(line);
    }
  }
  flushText();
  flushTable();
  return out;
}

function table(rows) {
  const [head, ...body] = rows;
  const th = head.map((c) => `<th scope="col">${inline(c)}</th>`).join("");
  const tr = body
    .map((r) => `<tr>${r.map((c, i) => (i === 0 ? `<th scope="row">${inline(c)}</th>` : `<td>${inline(c)}</td>`)).join("")}</tr>`)
    .join("");
  return `<div class="table-wrap"><table class="data"><thead><tr>${th}</tr></thead><tbody>${tr}</tbody></table></div>`;
}

// 丸数字（①〜⑳）
export function circled(n) {
  return n >= 1 && n <= 20 ? String.fromCharCode(0x245f + n) : `(${n})`;
}
