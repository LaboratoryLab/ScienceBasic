// 学習記録（この端末の localStorage にだけ保存）
// 問題ごとに、回数・前回の正答・これまでの正答の移り変わり（history）・前回の答え（answers）を持つ。
const KEY = "seibutsu-kiso-jikken:record:v1";
const HISTORY_MAX = 30;

function load() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || {};
  } catch {
    return {};
  }
}

export function get(problemId) {
  return load()[problemId] || null;
}

// answers: { 問のid: [選んだ番号…] | { value } | { mant, exp } }（前回の答えを開き直したときに出すため）
// sig: 問の中身の目印（問題を改めたあとに、古い答えを開き直さないため）
export function save(problemId, correct, total, perQ, answers = null, sig = null) {
  const all = load();
  const prev = all[problemId];
  const at = new Date().toISOString();
  const history = historyOf(prev)
    .concat([{ c: correct, t: total, at }])
    .slice(-HISTORY_MAX);
  all[problemId] = {
    attempts: (prev ? prev.attempts : 0) + 1,
    lastCorrect: correct,
    lastTotal: total,
    lastAt: at,
    perQ,
    answers,
    sig,
    history,
  };
  try {
    localStorage.setItem(KEY, JSON.stringify(all));
  } catch {
    // 保存できない環境（プライベートモードなど）では記録しない
  }
}

// これまでの正答の移り変わり。古い形式の記録（history なし）は前回の分だけにする
export function historyOf(r) {
  if (!r) return [];
  if (Array.isArray(r.history)) return r.history;
  return [{ c: r.lastCorrect, t: r.lastTotal, at: r.lastAt }];
}

// 前回、全問正解でなかった（復習が要る）
export const missedLast = (r) => !!r && r.lastCorrect < r.lastTotal;
// 前回は全問正解だが、それより前に間違えたことがある
export const missedBefore = (r) =>
  !!r &&
  !missedLast(r) &&
  historyOf(r)
    .slice(0, -1)
    .some((h) => h.c < h.t);

// 用語集の記録。語ごとに { q: { 問の目印: { p: 前に選んだ選択肢の目印, a: 1（答えを表示中）} }, all: 1（全問解いたことがある）}。
// 一度解いた問は、「やり直す」のあとも残す（a だけ消える）ので、解説はいつでも開ける。
const GL_KEY = "seibutsu-kiso-jikken:glossary:v1";
// 保存できない環境でも、ページを閉じるまでは残す
let glMemory = {};

function loadGlossaryAll() {
  try {
    return JSON.parse(localStorage.getItem(GL_KEY)) || glMemory;
  } catch {
    return glMemory;
  }
}

export function getGlossary(termId) {
  const r = loadGlossaryAll()[termId];
  return { q: (r && r.q) || {}, all: !!(r && r.all) };
}

export function saveGlossary(termId, r) {
  glMemory = { ...loadGlossaryAll(), [termId]: r.all ? { q: r.q, all: 1 } : { q: r.q } };
  try {
    localStorage.setItem(GL_KEY, JSON.stringify(glMemory));
  } catch {
    // 保存できない環境では glMemory だけに残す
  }
}

export function clear() {
  glMemory = {};
  try {
    localStorage.removeItem(KEY);
    localStorage.removeItem(GL_KEY);
  } catch {
    // 保存できない環境では何もしない
  }
}
