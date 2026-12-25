import { blocks, inline, escapeHtml, circled, tableCells } from "./text.js";
import { SIMS, findSim, mountSim } from "./sims/registry.js";
import { SUBJECTS, findSubject, sectionOf } from "./subjects.js";
import * as record from "./record.js";
import { parseNumber, isClose } from "./answer.js";
import { mountGraphs, mountFigure, mountWalkthrough } from "./graph.js";
import { normalize, matches, termRow, glossaryQuestionHtml, glossaryResultHtml, glossarySummaryHtml, markOf } from "./glossary.js";
import { renderCalcList, renderCalcGen } from "./calc.js";

const app = document.getElementById("app");
const SUBJECT_KEY = "kyoutsu-kiso:subject";
const problemsCache = {};
let cleanups = [];
let subject = findSubject(loadSubjectKey());

function loadSubjectKey() {
  try {
    return localStorage.getItem(SUBJECT_KEY) || "bio";
  } catch {
    return "bio";
  }
}

function setSubject(s) {
  subject = s;
  try {
    localStorage.setItem(SUBJECT_KEY, s.key);
  } catch {
    // 保存できない環境では毎回生物基礎から始まる
  }
  document.body.dataset.subject = s.key;
  document.title = s.appName;
  document.querySelector(".brand-name").textContent = s.appName;
  document.querySelector(".brand").setAttribute("href", `#${s.prefix}home`);
  const tabs = { problems: "home", sims: "sims", calc: "calc", jk: "jk", je: "je", glossary: "yg", record: "record" };
  document.querySelectorAll(".tabs a").forEach((a) => {
    a.setAttribute("href", `#${s.prefix}${tabs[a.dataset.tab]}`);
    // ③実践解説・④実践演習は、その問題がある科目（生物基礎）だけに出す
    if (a.dataset.tab === "jk" || a.dataset.tab === "je") a.hidden = !s.jissen;
    // 用語集は、語のデータがある科目だけに出す
    if (a.dataset.tab === "glossary") a.hidden = !s.glossary;
    // 計算問題（自動でつくる計算練習）は、その設定がある科目（化学基礎）だけに出す
    if (a.dataset.tab === "calc") a.hidden = !s.calc;
  });
  document.querySelectorAll(".subject-switch a").forEach((a) => {
    const on = a.dataset.subject === s.key;
    a.classList.toggle("active", on);
    if (on) a.setAttribute("aria-current", "true");
    else a.removeAttribute("aria-current");
  });
}

// 画面のアドレス：科目の prefix ＋ 画面名（例：#c-p-mole-01）
const link = (rest) => `#${subject.prefix}${rest}`;

async function loadProblems(s = subject) {
  if (problemsCache[s.key]) return problemsCache[s.key];
  const index = await fetchJson(`${s.dir}/index.json`);
  const list = (await Promise.all(index.files.map((f) => fetchJson(`${s.dir}/${f}`)))).map(splitVersions);
  // 共通テストの大問の順 → 単元の順 → index.json の順に並べる
  const rank = (p) => {
    const sec = s.sections.indexOf(sectionOf(s, p));
    return (sec < 0 ? 99 : sec) * 100 + s.units.indexOf(p.unit);
  };
  // 類似問題（parent のある問題）は一覧に入れず、元の問題を解いたあとに重ねて出す
  const main = list.filter((p) => !p.parent);
  const fus = new Map();
  for (const p of list.filter((x) => x.parent)) {
    if (!fus.has(p.parent)) fus.set(p.parent, []);
    fus.get(p.parent).push(p);
  }
  followUpCache[s.key] = fus;
  allCache[s.key] = list;
  problemsCache[s.key] = main
    .map((p, i) => [p, i])
    .sort((x, y) => rank(x[0]) - rank(y[0]) || x[1] - y[1])
    .map((x) => x[0]);
  return problemsCache[s.key];
}

const followUpCache = {};
const allCache = {};
const jissenCache = {};

// ③実践解説・④実践演習の問題（index.json の順）。③はもとの問題、④は practice の版を出す（①②と同じ分け方）
async function loadJissen(s = subject) {
  if (!s.jissen) return [];
  if (jissenCache[s.key]) return jissenCache[s.key];
  const index = await fetchJson(`${s.jissen.dir}/index.json`);
  jissenCache[s.key] = (await Promise.all(index.files.map((f) => fetchJson(`${s.jissen.dir}/${f}`)))).map(splitVersions);
  return jissenCache[s.key];
}
// 型は作問・集計用の番号。番号は画面に出さない。型の名前は問題ページだけに出す（一覧には出さない）
const skillName = (n) => ((subject.jissen && subject.jissen.skills.find((x) => x.no === n)) || { name: "" }).name;
const skillBadges = (p) =>
  (p.skills || [])
    .map(skillName)
    .filter(Boolean)
    .map((name) => `<span class="badge skill">${escapeHtml(name)}</span>`)
    .join("");
// グラフの id → データ
const specsOf = (p) => Object.fromEntries((p.graphs || []).map((g) => [g.id, g]));
// 選択肢のグラフ（base に各選択肢の系列を足したもの）
const choiceGraph = (q, k) => ({
  ...q.choiceGraphs.base,
  series: [...(q.choiceGraphs.base.series || []), ...q.choiceGraphs.options[k].series],
});
// 問題演習は数値や題材を変えた版（データの practice）、授業用はもとの問題を出す。
// 読み込んだ p は問題演習の版で、p.lesson が授業用の版（practice のない問題は同じもの）。
function splitVersions(p) {
  if (!p.practice) return p;
  const lesson = { ...p };
  delete lesson.practice;
  return { ...lesson, ...p.practice, lesson };
}
const lessonOf = (p) => p.lesson || p;
// その版（授業用か問題演習）の数値でシミュレーションを開く（データの simPresets）
const presetOf = (p, simId) => ({ preset: (p.simPresets || {})[simId] });
// 学習記録は、問題演習を問題の id で、授業用を lesson:<id> で別々に残す
const lessonKey = (p) => `lesson:${p.id}`;
const recordOf = (p, kind) => record.get(kind === "lesson" ? lessonKey(p) : p.id);
// 問の中身が変わったら、前回の答えを開き直さないための目印
function sigOf(p) {
  const t = JSON.stringify(p.questions.map((q) => [q.id, q.prompt, q.choices || null]));
  let h = 0;
  for (let i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) | 0;
  return h.toString(36);
}
// 元の問題 p の類似問題（次のステップ）
const followUpsOf = (p) => (followUpCache[subject.key] && followUpCache[subject.key].get(p.id)) || [];
const findAny = (id) => (allCache[subject.key] || []).find((p) => p.id === id);
const solved = (p) => !!record.get(p.id);
// 授業用では、授業用か問題演習のどちらかで解いていれば「解いた」とする
const solvedIn = (p, kind) => (kind === "lesson" ? !!record.get(lessonKey(p)) || solved(p) : solved(p));

// 類似問題のカード。元の問題のカードの下から、少しずれて重なって見える
function nextCard(fp, kind = "p") {
  const r = recordOf(fp, kind);
  if (kind === "lesson") fp = lessonOf(fp);
  return `
    <a class="card next-card" href="${link(`${kind}-${fp.id}`)}">
      <span class="next-label">次のステップ</span>
      ${r ? `<span class="badge done">正答 ${r.lastCorrect}/${r.lastTotal}</span>` : ""}
      <h3>${inline(fp.title)}</h3>
    </a>`;
}

// 元の問題を解いていれば、類似問題のカードを重ねて1つの束にする
function stacked(p, cardHtml, kind = "p") {
  const fus = followUpsOf(p);
  if (!fus.length || !solvedIn(p, kind)) return cardHtml;
  return `<div class="stack">${cardHtml}${fus.map((fp) => nextCard(fp, kind)).join("")}</div>`;
}

async function fetchJson(url) {
  const res = await fetch(url, { cache: "no-cache" }); // 問題や用語を直したら、HTTPキャッシュの古いデータを使わずにすぐ反映する
  if (!res.ok) throw new Error(`${url} を読み込めませんでした（${res.status}）`);
  return res.json();
}

function setTab(name) {
  document.querySelectorAll(".tabs a").forEach((a) => {
    a.classList.toggle("active", a.dataset.tab === name);
  });
}

function clearView() {
  cleanups.forEach(safely);
  cleanups = [];
  app.innerHTML = "";
}

function stars(n) {
  return "★".repeat(n) + "☆".repeat(Math.max(0, 3 - n));
}

const hasNumber = (p) => p.questions.some((q) => q.type === "number");
// 前回、全問正解できなかった問題（その類似問題を間違えた場合も含む）
const needsReview = (p) => record.missedLast(record.get(p.id)) || followUpsOf(p).some((f) => record.missedLast(record.get(f.id)));

// ---------- 問題一覧（共通テストの大問ごと） ----------
async function renderList(params = {}) {
  setTab("problems");
  const problems = await loadProblems();
  const sections = subject.sections.map((sec) => ({ ...sec, list: problems.filter((p) => sectionOf(subject, p) === sec) }));
  const current = sections.find((sec) => sec.no === params.section);
  const review = !!params.review;
  const reviewCount = problems.filter(needsReview).length;
  const shown = review
    ? sections.map((sec) => ({ ...sec, list: sec.list.filter(needsReview) })).filter((sec) => sec.list.length)
    : current
      ? [current]
      : sections.filter((sec) => sec.list.length);

  app.innerHTML = `
    <h1>${escapeHtml(subject.name)}の問題</h1>
    <p class="lead-note">${
      review
        ? "前回、全問正解できなかった問題です。解き直して全問正解すると、ここから外れます。"
        : `${escapeHtml(subject.lead)}共通テストの大問ごとに並べています。`
    }</p>
    <div class="filters" role="group" aria-label="大問で絞り込む">
      <button class="chip" data-section="" aria-pressed="${!current && !review}">すべて（${problems.length}）</button>
      ${sections
        .filter((sec) => sec.list.length)
        .map(
          (sec) =>
            `<button class="chip" data-section="${sec.no}" aria-pressed="${current === sec}">第${sec.no}問（${sec.list.length}）</button>`,
        )
        .join("")}
      <button class="chip review-chip" data-review="1" aria-pressed="${review}">間違えた問題（${reviewCount}）</button>
    </div>
    ${review && !shown.length ? `<p class="panel">前回まちがえた問題はありません。</p>` : ""}
    ${shown
      .map(
        (sec) => `
      <section class="daimon">
        <h2 class="daimon-title"><span class="daimon-no">第${sec.no}問</span>${escapeHtml(sec.title)}<small>${sec.list.length}問</small></h2>
        <div class="card-grid">${sec.list.map((p) => stacked(p, problemCard(p))).join("")}</div>
      </section>`,
      )
      .join("")}`;

  app.querySelectorAll(".chip").forEach((b) =>
    b.addEventListener("click", () => {
      const n = b.dataset.section;
      location.hash = b.dataset.review ? link("review") : n ? link(`d-${n}`) : link("home");
    }),
  );
}

function problemCard(p) {
  const r = record.get(p.id);
  const sec = sectionOf(subject, p);
  const done = r
    ? `<span class="badge done${record.missedLast(r) ? " miss" : ""}">正答 ${r.lastCorrect}/${r.lastTotal}</span>${
        record.missedBefore(r) ? `<span class="badge miss-before">前に間違えた</span>` : ""
      }`
    : "";
  const calc = hasNumber(p) ? `<span class="badge calc">計算</span>` : "";
  return `
    <a class="card" href="${link(`p-${p.id}`)}">
      <div class="badges">
        ${sec ? `<span class="badge daimon-badge">第${sec.no}問</span>` : ""}
        <span class="badge">${escapeHtml(p.unit)}</span>
        ${calc}
        <span class="badge stars" title="難易度">${stars(p.difficulty)}</span>
        ${done}
      </div>
      <h3>${inline(p.title)}</h3>
      <p>${inline(p.experiment)}</p>
    </a>`;
}

// ---------- 問題ページ（問題用：問題を解く → 解説でシミュレーション） ----------
async function renderProblem(id) {
  setTab("problems");
  const problems = await loadProblems();
  const idx = problems.findIndex((p) => p.id === id);
  if (idx < 0 && findAny(id) && findAny(id).parent) return renderFollowUp(findAny(id), "p");
  if (idx < 0) {
    app.innerHTML = `<p class="error">問題「${escapeHtml(id)}」が見つかりません。</p><p><a href="${link("home")}">問題一覧へ</a></p>`;
    return;
  }
  const p = problems[idx];
  const prev = problems[idx - 1];
  const next = problems[idx + 1];
  const sec = sectionOf(subject, p);

  app.innerHTML = `
    <p><a href="${link(sec ? `d-${sec.no}` : "home")}">← 問題一覧</a></p>
    <div class="badges">
      ${sec ? `<span class="badge daimon-badge">第${sec.no}問 ${escapeHtml(sec.title)}</span>` : ""}
      <span class="badge">${escapeHtml(p.unit)}</span>
      <span class="badge stars" title="難易度">${stars(p.difficulty)}</span>
    </div>
    <h1 class="problem-top">${inline(p.title)}</h1>
    ${p.lesson ? practiceNote(p) : ""}
    <div class="problem-body"></div>
    <div class="next-area" hidden></div>
    <div class="nav-row">
      ${prev ? `<a href="${link(`p-${prev.id}`)}">← ${inline(prev.title)}</a>` : "<span></span>"}
      ${next ? `<a href="${link(`p-${next.id}`)}">${inline(next.title)} →</a>` : "<span></span>"}
    </div>`;

  const showNext = nextArea(p, "p");
  await problemBlock(app.querySelector(".problem-body"), p, { top: app.querySelector(".problem-top"), onDone: showNext });
  if (solved(p)) showNext(false);
}

// 問題演習の版であることの案内（授業用のもとの問題へのリンク）
const practiceNote = (p) =>
  `<p class="lead-note practice-note">授業用の問題「${inline(p.lesson.title)}」の数値や題材を変えた問題です。<a href="${link(`lesson-${p.id}`)}">授業用で見る</a></p>`;

// 問題ページの下に、類似問題のカードを問題に少し重ねて出す。解いたあと（または前に解いたことがあれば）現れる
function nextArea(p, kind) {
  return (animate = true) => {
    const area = app.querySelector(".next-area");
    const fus = followUpsOf(p);
    if (!area || !fus.length) return;
    area.innerHTML = `
      <p class="next-note">この問題の次のステップです。似た場面で、別の知識を使う問題に進めます。</p>
      ${fus.map((fp) => nextCard(fp, kind)).join("")}`;
    area.classList.toggle("appear", animate);
    area.hidden = false;
  };
}

// 類似問題のページ。元の問題へのリンクと、同じ元の問題の類似問題どうしの前後移動
async function renderFollowUp(p, kind) {
  const parent = findAny(p.parent);
  const sibs = followUpsOf(parent);
  const i = sibs.indexOf(p);
  const prev = sibs[i - 1];
  const next = sibs[i + 1];
  const sec = sectionOf(subject, p);
  const lesson = kind === "lesson";
  const view = (x) => (lesson ? lessonOf(x) : x);
  const sims = lesson ? simsOf(lessonOf(p)).filter(findSim) : [];
  app.innerHTML = `
    <p><a href="${link(`${kind}-${parent.id}`)}">← 元の問題：${inline(view(parent).title)}</a>${
      lesson ? `　<a href="${link(`p-${p.id}`)}">問題演習でこの問題を開く</a>` : ""
    }</p>
    <div class="badges">
      <span class="badge next-badge">次のステップ</span>
      ${sec ? `<span class="badge daimon-badge">第${sec.no}問 ${escapeHtml(sec.title)}</span>` : ""}
      <span class="badge">${escapeHtml(p.unit)}</span>
      <span class="badge stars" title="難易度">${stars(p.difficulty)}</span>
    </div>
    <h1 class="problem-top">${inline(view(p).title)}</h1>
    ${!lesson && p.lesson ? practiceNote(p) : ""}
    ${
      lesson
        ? sims.length
          ? `<p class="lead-note">条件を変えて結果を確かめたら、下の問題を1問ずつ「この問の解答を見る」で答え合わせしましょう。</p>
          <div class="sims-area lesson-sims"></div>`
          : `<p class="lead-note">この問題にはシミュレーションがありません。問題文の表やグラフを読み取って考えます。</p>`
        : ""
    }
    ${lesson ? "<h2>問題</h2>" : ""}
    <div class="problem-body"></div>
    <div class="nav-row">
      ${prev ? `<a href="${link(`${kind}-${prev.id}`)}">← ${inline(view(prev).title)}</a>` : `<a href="${link(`${kind}-${parent.id}`)}">← 元の問題にもどる</a>`}
      ${next ? `<a href="${link(`${kind}-${next.id}`)}">${inline(view(next).title)} →</a>` : "<span></span>"}
    </div>`;
  const area = app.querySelector(".lesson-sims");
  for (const simId of sims) {
    const holder = document.createElement("div");
    holder.className = "sim-holder";
    area.appendChild(holder);
    const handle = await mountSim(simId, holder, presetOf(lessonOf(p), simId));
    if (handle) cleanups.push(() => handle.destroy && handle.destroy());
  }
  await problemBlock(app.querySelector(".problem-body"), p, {
    top: app.querySelector(".problem-top"),
    perQuestion: lesson,
    withSims: !lesson,
  });
}

// 問題1題分（リード文・小問・採点・解説）を container に描く。
//   questionSimulations … 問題文とセットのシミュレーション。問題の中にすぐ出す
//   simulations         … 解説用。採点したあと、解説の中に出す（skipSim は出さない：授業用ページの上にあるもの）
//   top                 … 採点・やり直しのあとに画面を戻す位置
// perQuestion: true（授業用）なら、各問に「この問の解答を見る」ボタンを付け、1問ずつ答え合わせする。
// すべての問を答え合わせしたら、全体の解説と学習記録を出す。false（問題演習）は最後にまとめて解答する。
// withSims: false なら問題の中にシミュレーションを出さない（授業用ページはページの上にまとめて出す）。
function problemBlock(container, p, { skipSim = null, top = container, perQuestion = false, withSims = true, onDone = null } = {}) {
  let teardown = () => {};
  // 授業用（perQuestion）はもとの問題、問題演習は数値や題材を変えた版を出す
  if (perQuestion) p = lessonOf(p);
  // 問題演習では、前に解いた問題を開くと前回の答え・採点・解説をそのまま出す（「やり直す」で白紙に戻る）。
  // 問の中身が変わっていたら（sig が違えば）開き直さない
  const last = perQuestion ? null : record.get(p.id);
  let restoreFrom = last && last.answers && last.sig === sigOf(p) ? last : null;
  cleanups.push(() => teardown());
  const qSims = withSims ? p.questionSimulations || [] : [];
  const aSims = withSims ? (p.simulations || []).filter((s) => s !== skipSim && !qSims.includes(s)) : [];

  const build = async () => {
    teardown();
    const own = [];
    teardown = () => own.splice(0).forEach(safely);

    container.innerHTML = `
      <section class="panel lead">${blocks(p.lead)}${p.leadGraphs && p.leadGraphs.length ? `<div class="lead-graphs"></div>` : ""}</section>
      ${qSims.length ? `<section class="sims-area q-sims"></section>` : ""}
      ${mediaHtml(p.media)}
      <section class="panel questions">
        ${p.questions.map((q, i) => questionHtml(p, q, i)).join("")}
        <div class="nav-row">
          <button class="btn secondary" data-action="reset" hidden>やり直す</button>
          ${perQuestion ? "" : `<button class="btn grade-btn" data-action="grade">解答する</button>`}
        </div>
      </section>
      <section class="panel commentary" hidden>
        <h2>全体の解説</h2>
        ${blocks(p.commentary)}
        ${
          p.points && p.points.length
            ? `<h2>覚えておきたいポイント</h2><ul class="points">${p.points.map((t) => `<li>${inline(t)}</li>`).join("")}</ul>`
            : ""
        }
      </section>
      ${
        aSims.length
          ? `<section class="a-sims-wrap" hidden>
              <h2>実験シミュレーションで確かめる</h2>
              <p class="lead-note">条件を変えて、解説の内容を確かめてみましょう。</p>
              <div class="sims-area a-sims"></div>
            </section>`
          : ""
      }`;

    const mountAll = async (ids, area) => {
      for (const simId of ids) {
        const holder = document.createElement("div");
        area.appendChild(holder);
        const handle = await mountSim(simId, holder, presetOf(p, simId));
        if (handle) own.push(() => handle.destroy && handle.destroy());
      }
    };

    // ③④のグラフ：リード文の図、問の図、選択肢のグラフ
    const specs = specsOf(p);
    const lg = container.querySelector(".lead-graphs");
    if (lg) own.push(mountFigure(lg, specs, p.leadGraphs));
    p.questions.forEach((q) => {
      const box = container.querySelector(`.question[data-qid="${CSS.escape(q.id)}"]`);
      const qg = box.querySelector(".q-graphs");
      if (qg) own.push(mountFigure(qg, specs, q.graphs));
      box
        .querySelectorAll(".cg")
        .forEach((el) => own.push(mountGraphs(el, specs, [choiceGraph(q, Number(el.dataset.k))], [], { mini: true })));
    });
    // 解答したあと、問の解説の下に「グラフで確かめる」（段階的な解説）を出す
    const mountWalks = () =>
      container.querySelectorAll(".wt-holder:empty").forEach((el) => {
        const q = p.questions.find((x) => x.id === el.closest(".question").dataset.qid);
        if (q && q.walkthrough) own.push(mountWalkthrough(el, specs, q.walkthrough));
      });

    // 計算問題のヒント：押すたびに途中式を1行ずつ見せる
    container.querySelectorAll('[data-action="hint"]').forEach((btn) => {
      btn.addEventListener("click", () => {
        const box = btn.closest(".question");
        const hidden = box.querySelectorAll(".steps li[hidden]");
        if (hidden.length) hidden[0].hidden = false;
        box.querySelector(".steps").hidden = false;
        if (hidden.length <= 1) btn.disabled = true;
        btn.textContent = hidden.length <= 1 ? "途中式はここまで" : "次の行を見る";
      });
    });

    // 「やり直す」は、解答した（授業用では1問でも答え合わせした）あとに出す
    const showReset = () => {
      container.querySelector('[data-action="reset"]').hidden = false;
    };
    const showAfter = () => {
      const wrap = container.querySelector(".a-sims-wrap");
      if (wrap) {
        wrap.hidden = false;
        mountAll(aSims, wrap.querySelector(".a-sims"));
      }
    };
    if (perQuestion) {
      const results = {};
      p.questions.forEach((q) => {
        const box = container.querySelector(`.question[data-qid="${CSS.escape(q.id)}"]`);
        box
          .querySelector(".result")
          .insertAdjacentHTML(
            "beforebegin",
            `<div class="check-row"><button class="btn small" type="button" data-action="check">この問の解答を見る</button></div>`,
          );
        box.querySelector('[data-action="check"]').addEventListener("click", () => {
          if (!checkNumbers(container, [q])) return;
          results[q.id] = gradeQuestion(box, q);
          mountWalks();
          showReset();
          const done = Object.keys(results).length;
          if (done === p.questions.length) {
            container.querySelector(".commentary").hidden = false;
            record.save(lessonKey(p), Object.values(results).filter(Boolean).length, done, results, collectAnswers(container, p), sigOf(p));
            showAfter();
            if (onDone) onDone();
          }
        });
      });
    } else {
      container.querySelector('[data-action="grade"]').addEventListener("click", () => {
        if (!checkNumbers(container, p.questions)) return;
        grade(container, p);
        mountWalks();
        showReset();
        scrollToTop(top);
        showAfter();
        if (onDone) onDone();
      });
    }
    container.querySelector('[data-action="reset"]').addEventListener("click", () => {
      build();
      scrollToTop(top);
    });
    // 数値を入れ直したら、入力の注意を消す
    container.querySelectorAll(".num-input").forEach((x) =>
      x.addEventListener("input", () => {
        const w = x.closest(".question").querySelector(".input-warn");
        if (w) w.remove();
      }),
    );

    if (restoreFrom && !perQuestion) {
      const r = restoreFrom;
      restoreFrom = null;
      restoreAnswers(container, p, r.answers);
      grade(container, p, { save: false });
      mountWalks();
      showReset();
      const day = new Date(r.lastAt).toLocaleDateString("ja-JP", { month: "numeric", day: "numeric" });
      container
        .querySelector(".questions")
        .insertAdjacentHTML(
          "afterbegin",
          `<p class="restored-note">前回（${day}）の解答と解説を表示しています。正答 ${r.lastCorrect}/${r.lastTotal}。下の「やり直す」で解き直せます。</p>`,
        );
      showAfter();
    }

    if (qSims.length) await mountAll(qSims, container.querySelector(".q-sims"));
  };
  return build();
}

function safely(fn) {
  try {
    fn();
  } catch (e) {
    console.error(e);
  }
}

// 固定ヘッダーの下に el の頭が来るように画面を戻す
function scrollToTop(el) {
  const header = document.querySelector(".app-header");
  const offset = header ? header.getBoundingClientRect().height : 0;
  const y = el.getBoundingClientRect().top + window.scrollY - offset - 8;
  const reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  window.scrollTo({ top: Math.max(0, y), behavior: reduce ? "auto" : "smooth" });
}

function mediaHtml(media) {
  if (!media || !media.length) return "";
  const items = media
    .map((m) => {
      const cap = m.caption ? `<figcaption>${inline(m.caption)}</figcaption>` : "";
      if (m.type === "image") {
        return `<figure><img src="${escapeHtml(m.src)}" alt="${escapeHtml(m.alt || m.caption || "")}" loading="lazy">${cap}</figure>`;
      }
      if (m.type === "video") {
        return `<figure><video src="${escapeHtml(m.src)}" controls preload="metadata" playsinline></video>${cap}</figure>`;
      }
      return "";
    })
    .join("");
  return `<section class="panel media-list"><h2>画像・動画</h2>${items}</section>`;
}

function questionHtml(p, q, i) {
  const head = `<div><span class="q-label">問${i + 1}</span> ${blocks(q.prompt)}${q.graphs && q.graphs.length ? `<div class="q-graphs"></div>` : ""}`;
  if (q.type === "number") return numberQuestionHtml(q, head);
  if (q.choiceGraphs) return graphChoiceHtml(p, q, head);
  const type = q.type === "multi" ? "checkbox" : "radio";
  const hint = q.type === "multi" ? `（${q.answer.length}つ選べ）` : "";
  // columns があれば、組合せの選択肢を表の形（列ごとにそろえる）で出す
  const cols = Array.isArray(q.columns) && q.columns.length ? q.columns : null;
  const body = (c) =>
    cols
      ? tableCells(`|${c}|`)
          .map((x) => `<span class="cell">${inline(x)}</span>`)
          .join("")
      : `<span>${inline(c)}</span>`;
  const colHead = cols
    ? `<li class="choice-head" aria-hidden="true"><span class="pad"></span>${cols.map((c) => `<span class="cell">${inline(c)}</span>`).join("")}</li>`
    : "";
  return `
    <div class="question" data-qid="${escapeHtml(q.id)}">
      ${head}${hint ? `<p><small>${hint}</small></p>` : ""}</div>
      <ul class="choices${cols ? " cols" : ""}"${cols ? ` style="--cols:${cols.length}"` : ""}>
        ${colHead}${q.choices
          .map(
            (c, k) => `
          <li><label>
            <input type="${type}" name="q-${escapeHtml(p.id)}-${escapeHtml(q.id)}" value="${k + 1}">
            <span class="num">${circled(k + 1)}</span>
            ${body(c)}
          </label></li>`,
          )
          .join("")}
      </ul>
      <div class="result" hidden></div>
    </div>`;
}

// 選択肢がグラフの問題（③④）。グラフは置いたあとに幅に合わせて描く（.cg）
function graphChoiceHtml(p, q, head) {
  return `
    <div class="question" data-qid="${escapeHtml(q.id)}">
      ${head}</div>
      <ul class="choices graph-choices">
        ${q.choiceGraphs.options
          .map(
            (o, k) => `
          <li><label>
            <span class="gc-top"><input type="radio" name="q-${escapeHtml(p.id)}-${escapeHtml(q.id)}" value="${k + 1}"><span class="num">${circled(k + 1)}</span></span>
            <span class="cg" data-k="${k}"></span>
          </label></li>`,
          )
          .join("")}
      </ul>
      <div class="result" hidden></div>
    </div>`;
}

// 数値で答える問題。sci: true なら「□ × 10^□」の形で、仮数と指数を分けて入れる。
function numberQuestionHtml(q, head) {
  const unit = q.unit ? `<span class="num-unit">${inline(q.unit)}</span>` : "";
  const field = (cls, label, placeholder) =>
    `<input class="num-input ${cls}" type="text" inputmode="decimal" autocomplete="off" aria-label="${label}" placeholder="${placeholder}">`;
  const inputs = q.sci
    ? `${field("mant", "数値（仮数）", "例 5.0")}<span class="times">× 10</span><sup>${field("exp", "10の指数", "−2")}</sup>${unit}`
    : `${field("value", "答えの数値", "数値")}${unit}`;
  const note = q.format ? `<p><small>${inline(q.format)}</small></p>` : "";
  return `
    <div class="question number" data-qid="${escapeHtml(q.id)}">
      ${head}${note}</div>
      <div class="num-answer">${inputs}</div>
      <div class="hint-row"><button class="btn secondary small" data-action="hint" type="button">ヒント（途中式を1行ずつ見る）</button></div>
      <ol class="steps" hidden>${q.steps.map((s) => `<li hidden>${inline(s)}</li>`).join("")}</ol>
      <div class="result" hidden></div>
    </div>`;
}

// 入力を読む。state は empty（未入力）・bad（数値として読めない）・range（□.□ が 1 以上 10 未満でない）・ok
function readNumber(box, q) {
  if (q.sci) {
    const mt = box.querySelector(".mant").value.trim();
    const et = box.querySelector(".exp").value.trim();
    if (!mt && !et) return { v: NaN, state: "empty" };
    const mant = parseNumber(mt);
    const exp = et === "" ? 0 : parseNumber(et);
    if (!Number.isFinite(mant) || !Number.isInteger(exp)) return { v: NaN, state: "bad" };
    const v = mant * 10 ** exp;
    if (mant !== 0 && (Math.abs(mant) < 1 || Math.abs(mant) >= 10)) return { v, state: "range" };
    return { v, state: "ok" };
  }
  const t = box.querySelector(".value").value.trim();
  if (!t) return { v: NaN, state: "empty" };
  const v = parseNumber(t);
  return { v, state: Number.isFinite(v) ? "ok" : "bad" };
}

// 採点の前に、数値の入力が読めるかを調べる。読めない問があれば、その問に注意を出して採点しない
function checkNumbers(container, qs) {
  let first = null;
  for (const q of qs) {
    if (q.type !== "number") continue;
    const box = container.querySelector(`.question[data-qid="${CSS.escape(q.id)}"]`);
    const old = box.querySelector(".input-warn");
    if (old) old.remove();
    const { state } = readNumber(box, q);
    const msg =
      state === "bad"
        ? "数値として読めません。数字を入れてください（単位は書かなくてかまいません）。"
        : state === "range"
          ? "左の欄は 1 以上 10 未満の数にして、10 の何乗かを右の欄に入れてください（例：1.7 × 10<sup>4</sup>）。"
          : "";
    if (!msg) continue;
    box.querySelector(".num-answer").insertAdjacentHTML("afterend", `<p class="input-warn" role="alert">${msg}</p>`);
    first = first || box;
  }
  if (first) {
    scrollToTop(first);
    return false;
  }
  return true;
}

// 入力した答えを集める（学習記録に残して、次に開いたときに出す）
function collectAnswers(container, p) {
  const out = {};
  for (const q of p.questions) {
    const box = container.querySelector(`.question[data-qid="${CSS.escape(q.id)}"]`);
    if (!box) continue;
    if (q.type === "number")
      out[q.id] = q.sci
        ? { mant: box.querySelector(".mant").value, exp: box.querySelector(".exp").value }
        : { value: box.querySelector(".value").value };
    else out[q.id] = [...box.querySelectorAll("input")].filter((x) => x.checked).map((x) => Number(x.value));
  }
  return out;
}

function restoreAnswers(container, p, answers) {
  for (const q of p.questions) {
    const a = answers && answers[q.id];
    const box = container.querySelector(`.question[data-qid="${CSS.escape(q.id)}"]`);
    if (!a || !box) continue;
    if (q.type === "number") {
      if (q.sci) {
        box.querySelector(".mant").value = a.mant ?? "";
        box.querySelector(".exp").value = a.exp ?? "";
      } else box.querySelector(".value").value = a.value ?? "";
    } else box.querySelectorAll("input").forEach((x) => (x.checked = Array.isArray(a) && a.includes(Number(x.value))));
  }
}

function grade(container, p, { save = true } = {}) {
  const answers = collectAnswers(container, p);
  let correct = 0;
  const perQ = {};
  p.questions.forEach((q) => {
    const box = container.querySelector(`.question[data-qid="${CSS.escape(q.id)}"]`);
    const ok = gradeQuestion(box, q);
    if (ok) correct++;
    perQ[q.id] = ok;
  });

  container.querySelector('[data-action="grade"]').disabled = true;
  container.querySelector(".commentary").hidden = false;
  if (save) record.save(p.id, correct, p.questions.length, perQ, answers, sigOf(p));
}

// 1問を採点して、正誤・正答・解説を出す。正解なら true
function gradeQuestion(box, q) {
  const check = box.querySelector('[data-action="check"]');
  if (check) check.closest(".check-row").remove();
  const res = box.querySelector(".result");
  res.hidden = false;

  if (q.type === "number") {
    const { v, state } = readNumber(box, q);
    const ok = isClose(v, q.answer, q.tolerance);
    box.querySelectorAll(".num-input").forEach((x) => {
      x.disabled = true;
      x.classList.toggle("correct", ok);
      x.classList.toggle("wrong", !ok);
    });
    box.querySelectorAll(".steps li").forEach((li) => (li.hidden = false));
    box.querySelector(".steps").hidden = false;
    box.querySelector('[data-action="hint"]').hidden = true;
    const yours = state === "empty" ? "（未入力）" : "";
    res.innerHTML = `
      <div class="verdict ${ok ? "ok" : "ng"}">${ok ? "正解" : "不正解"}${yours}　答え：${inline(q.display || String(q.answer))}${q.unit ? ` ${inline(q.unit)}` : ""}</div>
      ${blocks(q.explanation)}${q.walkthrough ? `<div class="wt-holder"></div>` : ""}`;
    box.querySelector(".steps").insertAdjacentHTML("beforebegin", `<h3 class="steps-title">途中式</h3>`);
    return ok;
  }

  const inputs = [...box.querySelectorAll("input")];
  const chosen = inputs.filter((x) => x.checked).map((x) => Number(x.value));
  const ans = [...q.answer].sort((a, b) => a - b);
  const ok = chosen.length === ans.length && chosen.sort((a, b) => a - b).every((v, k) => v === ans[k]);

  inputs.forEach((x) => {
    const label = x.closest("label");
    const v = Number(x.value);
    label.classList.toggle("correct", ans.includes(v));
    label.classList.toggle("wrong", x.checked && !ans.includes(v));
    x.disabled = true;
  });

  res.innerHTML = `
    <div class="verdict ${ok ? "ok" : "ng"}">${ok ? "正解" : "不正解"}　正答：${ans.map(circled).join("・")}</div>
    ${blocks(q.explanation)}${q.walkthrough ? `<div class="wt-holder"></div>` : ""}`;
  return ok;
}

// ---------- 授業用：問題ごとのページ（シミュレーション → 問題）とシミュレーション単体 ----------
// 授業用の一覧は、問題演習と同じ問題を同じ順（共通テストの大問 → 単元 → index.json）に並べる。
// 1つの問題に1つの授業用ページ（#lesson-<問題id>）が対応し、そのページの上にシミュレーション、下に問題を出す。
const simsOf = (p) => [...new Set([...(p.questionSimulations || []), ...(p.simulations || [])])];

async function renderSims(params = {}) {
  setTab("sims");
  const problems = await loadProblems();
  const sections = subject.sections.map((sec) => ({ ...sec, list: problems.filter((p) => sectionOf(subject, p) === sec) }));
  const current = sections.find((sec) => sec.no === params.section);
  const shown = current ? [current] : sections.filter((sec) => sec.list.length);
  app.innerHTML = `
    <h1>${escapeHtml(subject.name)}の授業用</h1>
    <p class="lead-note">授業用です。問題演習と同じ問題が同じ順に並んでいます。各ページの上のシミュレーションで実験の結果を確かめ、その下の問題を1問ずつ答え合わせします。</p>
    <div class="filters" role="group" aria-label="大問で絞り込む">
      <button class="chip" data-section="" aria-pressed="${!current}">すべて（${problems.length}）</button>
      ${sections
        .filter((sec) => sec.list.length)
        .map(
          (sec) =>
            `<button class="chip" data-section="${sec.no}" aria-pressed="${current === sec}">第${sec.no}問（${sec.list.length}）</button>`,
        )
        .join("")}
    </div>
    ${shown
      .map(
        (sec) => `
      <section class="daimon">
        <h2 class="daimon-title"><span class="daimon-no">第${sec.no}問</span>${escapeHtml(sec.title)}<small>${sec.list.length}問</small></h2>
        <div class="card-grid">${sec.list.map((p) => stacked(p, lessonCard(p), "lesson")).join("")}</div>
      </section>`,
      )
      .join("")}`;
  app.querySelectorAll(".chip").forEach((b) =>
    b.addEventListener("click", () => {
      const n = b.dataset.section;
      location.hash = n ? link(`sims-d-${n}`) : link("sims");
    }),
  );
}

function lessonCard(p) {
  p = lessonOf(p);
  const sec = sectionOf(subject, p);
  const sims = simsOf(p).map(findSim).filter(Boolean);
  return `
    <a class="card" href="${link(`lesson-${p.id}`)}">
      <div class="badges">
        ${sec ? `<span class="badge daimon-badge">第${sec.no}問</span>` : ""}
        <span class="badge">${escapeHtml(p.unit)}</span>
      </div>
      <h3>${inline(p.title)}</h3>
      <p>${sims.length ? sims.map((x) => escapeHtml(x.title)).join("／") : inline(p.experiment)}</p>
    </a>`;
}

async function renderLesson(id) {
  setTab("sims");
  const problems = await loadProblems();
  const idx = problems.findIndex((p) => p.id === id);
  if (idx < 0 && findAny(id) && findAny(id).parent) return renderFollowUp(findAny(id), "lesson");
  if (idx < 0) {
    app.innerHTML = `<p class="error">問題「${escapeHtml(id)}」が見つかりません。</p><p><a href="${link("sims")}">授業用の一覧へ</a></p>`;
    return;
  }
  const p = problems[idx];
  const lp = lessonOf(p);
  const prev = problems[idx - 1];
  const next = problems[idx + 1];
  const sec = sectionOf(subject, p);
  const sims = simsOf(lp).filter(findSim);
  app.innerHTML = `
    <p><a href="${link(sec ? `sims-d-${sec.no}` : "sims")}">← 授業用の一覧</a>　<a href="${link(`p-${p.id}`)}">問題演習でこの問題を開く</a></p>
    <div class="badges">
      ${sec ? `<span class="badge daimon-badge">第${sec.no}問 ${escapeHtml(sec.title)}</span>` : ""}
      <span class="badge">${escapeHtml(p.unit)}</span>
      <span class="badge stars" title="難易度">${stars(p.difficulty)}</span>
    </div>
    <h1 class="problem-top">${inline(lp.title)}</h1>
    ${
      sims.length
        ? `<p class="lead-note">条件を変えて結果を確かめたら、下の問題を1問ずつ「この問の解答を見る」で答え合わせしましょう。</p>
          <div class="sims-area lesson-sims"></div>`
        : `<p class="lead-note">この問題にはシミュレーションがありません。問題文の表やグラフを読み取って考えます。</p>`
    }
    <h2>問題</h2>
    <div class="problem-body"></div>
    <div class="next-area" hidden></div>
    <div class="nav-row">
      ${prev ? `<a href="${link(`lesson-${prev.id}`)}">← ${inline(lessonOf(prev).title)}</a>` : "<span></span>"}
      ${next ? `<a href="${link(`lesson-${next.id}`)}">${inline(lessonOf(next).title)} →</a>` : "<span></span>"}
    </div>`;
  const area = app.querySelector(".lesson-sims");
  for (const simId of sims) {
    const holder = document.createElement("div");
    holder.className = "sim-holder";
    area.appendChild(holder);
    const handle = await mountSim(simId, holder, presetOf(lp, simId));
    if (handle) cleanups.push(() => handle.destroy && handle.destroy());
  }
  const showNext = nextArea(p, "lesson");
  await problemBlock(app.querySelector(".problem-body"), p, {
    top: app.querySelector(".problem-top"),
    perQuestion: true,
    withSims: false,
    onDone: showNext,
  });
  if (solvedIn(p, "lesson")) showNext(false);
}

async function renderSim(id) {
  setTab("sims");
  const meta = findSim(id);
  if (!meta) {
    app.innerHTML = `<p class="error">シミュレーション「${escapeHtml(id)}」が見つかりません。</p>`;
    return;
  }
  await loadProblems();
  const related = allCache[subject.key].filter((p) => simsOf(lessonOf(p)).includes(id));
  app.innerHTML = `
    <p><a href="${link("sims")}">← シミュレーション一覧</a></p>
    <h1>${escapeHtml(meta.title)}</h1>
    <p class="lead-note">条件を変えて結果を確かめたら、下の問題で確認しましょう。問題は1問ずつ「この問の解答を見る」で答え合わせできます。</p>
    <div class="sim-holder"></div>
    ${
      related.length
        ? `<h2>この実験の問題（${related.length}）</h2>
          ${related
            .map((p, i) => {
              const sec = sectionOf(subject, p);
              return `
            <details class="lesson-problem"${i === 0 ? " open" : ""}>
              <summary>
                <span class="badges">
                  ${sec ? `<span class="badge daimon-badge">第${sec.no}問</span>` : ""}
                  <span class="badge stars" title="難易度">${stars(p.difficulty)}</span>
                </span>
                <span class="lp-title">${inline(lessonOf(p).title)}</span>
              </summary>
              <div class="lp-body" data-pid="${escapeHtml(p.id)}"></div>
            </details>`;
            })
            .join("")}`
        : `<p class="lead-note">この実験の問題はまだありません。</p>`
    }`;
  const handle = await mountSim(id, app.querySelector(".sim-holder"));
  if (handle) cleanups.push(() => handle.destroy && handle.destroy());
  for (const p of related) {
    const body = app.querySelector(`.lp-body[data-pid="${CSS.escape(p.id)}"]`);
    await problemBlock(body, p, { skipSim: id, top: body.closest("details"), perQuestion: true });
  }
}

// ---------- ③実践解説・④実践演習（グラフ・図の読み取り） ----------
// ③（#jk-<id>）はもとの問題を「グラフの読み方」の段階的な解説つきで出し、1問ずつ答え合わせする（①授業用と同じ役割）。
// ④（#je-<id>）は practice の版（③の類題）を出し、まとめて解答してから解説で振り返る（②問題演習と同じ）。
// 記録は④が <id>、③が lesson:<id>（①②と同じ）。
const JISSEN = {
  lesson: {
    tab: "jk",
    name: "実践解説",
    lead: "共通テストでよく出るグラフ・図の読み取りを練習します。各ページの「グラフの読み方」で読み取りの手順を1段階ずつ確かめてから、問題を1問ずつ答え合わせします。授業でも使えます。",
  },
  p: {
    tab: "je",
    name: "実践演習",
    lead: "③実践解説と同じ型の類題です。先に全部解いてから、解答後の「グラフで確かめる」で読み取りを振り返ります。",
  },
};

async function renderJissenList(kind) {
  const J = JISSEN[kind];
  setTab(J.tab);
  const list = await loadJissen();
  app.innerHTML = `
    <h1>${escapeHtml(subject.name)}の${J.name}</h1>
    <p class="lead-note">${escapeHtml(J.lead)}</p>
    ${list.length ? `<div class="card-grid">${list.map((p) => jissenCard(p, kind)).join("")}</div>` : `<p class="panel">まだ問題がありません。</p>`}`;
}

function jissenCard(p, kind) {
  const v = kind === "lesson" ? lessonOf(p) : p;
  const r = recordOf(p, kind);
  const done = r ? `<span class="badge done${record.missedLast(r) ? " miss" : ""}">正答 ${r.lastCorrect}/${r.lastTotal}</span>` : "";
  return `
    <a class="card" href="${link(`${JISSEN[kind].tab}-${p.id}`)}">
      <div class="badges">
        <span class="badge">${escapeHtml(p.unit)}</span>
        ${done}
      </div>
      <h3>${inline(v.title)}</h3>
      <p>${inline(v.experiment)}</p>
    </a>`;
}

async function renderJissen(id, kind) {
  const J = JISSEN[kind];
  setTab(J.tab);
  const list = await loadJissen();
  const idx = list.findIndex((p) => p.id === id);
  if (idx < 0) {
    app.innerHTML = `<p class="error">問題「${escapeHtml(id)}」が見つかりません。</p><p><a href="${link(J.tab)}">${J.name}の一覧へ</a></p>`;
    return;
  }
  const p = list[idx];
  const lp = lessonOf(p);
  const v = kind === "lesson" ? lp : p;
  const prev = list[idx - 1];
  const next = list[idx + 1];
  const lesson = kind === "lesson";
  const title = (x) => inline((lesson ? lessonOf(x) : x).title);
  app.innerHTML = `
    <p><a href="${link(J.tab)}">← ${J.name}の一覧</a>　${
      lesson ? `<a href="${link(`je-${p.id}`)}">④実践演習でこの型の類題を解く</a>` : ""
    }</p>
    <div class="badges">
      <span class="badge">${escapeHtml(p.unit)}</span>
      ${skillBadges(p)}
      <span class="badge stars" title="難易度">${stars(p.difficulty)}</span>
    </div>
    <h1 class="problem-top">${inline(v.title)}</h1>
    ${
      lesson
        ? `<p class="lead-note">まず「グラフの読み方」を「次へ ▶」で1段階ずつ確かめてから、下の問題を1問ずつ「この問の解答を見る」で答え合わせしましょう。答え合わせのあとに、その問をグラフで1段階ずつ解説します。</p>
          <div class="guide-area"></div>
          <h2>問題</h2>`
        : `<p class="lead-note practice-note">③実践解説「${inline(lp.title)}」と同じ型の類題です。全部解いてから「解答する」を押すと、各問の解説と「グラフで確かめる」が出ます。<a href="${link(`jk-${p.id}`)}">③実践解説で見る</a></p>`
    }
    <div class="problem-body"></div>
    <div class="nav-row">
      ${prev ? `<a href="${link(`${J.tab}-${prev.id}`)}">← ${title(prev)}</a>` : "<span></span>"}
      ${next ? `<a href="${link(`${J.tab}-${next.id}`)}">${title(next)} →</a>` : "<span></span>"}
    </div>`;
  if (lesson && lp.guide)
    cleanups.push(mountWalkthrough(app.querySelector(".guide-area"), specsOf(lp), lp.guide, { title: "グラフの読み方" }));
  await problemBlock(app.querySelector(".problem-body"), p, {
    top: app.querySelector(".problem-top"),
    perQuestion: lesson,
    withSims: false,
  });
}

// ---------- 用語集（知識の確認：#yg 一覧、#yg-<語のid> 語のページ） ----------
const glossaryCache = {};

// 語の一覧（単元の順 → index.json の順 → ファイルの中の順）。各語に unit・topic を付ける
async function loadGlossary(s = subject) {
  if (!s.glossary) return [];
  if (glossaryCache[s.key]) return glossaryCache[s.key];
  const index = await fetchJson(`${s.glossary.dir}/index.json`);
  const topics = await Promise.all(index.files.map((f) => fetchJson(`${s.glossary.dir}/${f}`)));
  const order = topics.map((t, i) => [t, i]).sort((a, b) => s.units.indexOf(a[0].unit) - s.units.indexOf(b[0].unit) || a[1] - b[1]);
  // 語の table（id）は、同じファイルの tables の表そのものに置きかえる
  glossaryCache[s.key] = order.flatMap(([t]) =>
    t.terms.map((x) => ({
      ...x,
      unit: t.unit,
      topic: t.topic,
      table: x.table ? (t.tables || []).find((tb) => tb.id === x.table) : undefined,
    })),
  );
  return glossaryCache[s.key];
}

async function renderGlossaryList() {
  setTab("glossary");
  const terms = await loadGlossary();
  const units = subject.units.filter((u) => terms.some((t) => t.unit === u));
  const topicsOf = (u) => [...new Set(terms.filter((t) => t.unit === u).map((t) => t.topic))];
  app.innerHTML = `
    <h1>${escapeHtml(subject.name)}の用語集</h1>
    <p class="lead-note">共通テストのために知っておきたい語を、単元ごとに集めました。語を開くと、その語の説明として正しいものを選ぶ4択の問が並んでいます。選択肢を選ぶとその場で正誤と解説が出て、全問答えると、その語のまとめと、紛らわしい語のまとめが出ます。一度解いた問の解説は、いつでも見直せます。</p>
    <div class="gl-search">
      <input type="search" class="gl-input" placeholder="語を探す（ひらがな・カタカナどちらでも）" aria-label="語を探す" autocomplete="off" />
    </div>
    <div class="filters" role="group" aria-label="単元で絞り込む">
      <button class="chip" data-unit="" aria-pressed="true">すべて（${terms.length}）</button>
      ${units
        .map(
          (u) =>
            `<button class="chip" data-unit="${escapeHtml(u)}" aria-pressed="false">${escapeHtml(u)}（${terms.filter((t) => t.unit === u).length}）</button>`,
        )
        .join("")}
    </div>
    <p class="gl-empty panel" hidden>当てはまる語がありません。別の言い方でも探してみてください。</p>
    ${units
      .map(
        (u) => `
      <section class="gl-unit" data-unit="${escapeHtml(u)}">
        <h2 class="gl-unit-title">${escapeHtml(u)}</h2>
        ${topicsOf(u)
          .map(
            (tp) => `
          <div class="gl-topic">
            <h3 class="gl-topic-title">${escapeHtml(tp)}</h3>
            <ul class="gl-list">${terms
              .filter((t) => t.unit === u && t.topic === tp)
              .map((t) => termRow(t, link(`yg-${t.id}`)))
              .join("")}</ul>
          </div>`,
          )
          .join("")}
      </section>`,
      )
      .join("")}`;

  const input = app.querySelector(".gl-input");
  let unit = "";
  const apply = () => {
    const q = normalize(input.value);
    let shown = 0;
    app.querySelectorAll(".gl-unit").forEach((sec) => {
      let inUnit = 0;
      sec.querySelectorAll(".gl-topic").forEach((tp) => {
        let inTopic = 0;
        tp.querySelectorAll("li").forEach((li) => {
          const t = terms.find((x) => x.id === li.dataset.term);
          const ok = (!unit || t.unit === unit) && matches(t, q);
          li.hidden = !ok;
          if (ok) inTopic++;
        });
        tp.hidden = !inTopic;
        inUnit += inTopic;
      });
      sec.hidden = !inUnit;
      shown += inUnit;
    });
    app.querySelector(".gl-empty").hidden = shown > 0;
  };
  input.addEventListener("input", apply);
  app.querySelectorAll(".chip").forEach((b) =>
    b.addEventListener("click", () => {
      unit = b.dataset.unit;
      app.querySelectorAll(".chip").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
      apply();
    }),
  );
}

// 「アプリで確かめる」の1行
function glossaryLinkHtml(l, problems, jissen) {
  if (l.problem) {
    const p = problems.find((x) => x.id === l.problem);
    if (!p) return "";
    return `<li><span class="gl-kind">授業用・問題演習</span>
      <a href="${link(`lesson-${p.id}`)}">${inline(lessonOf(p).title)}</a>
      <a class="gl-sub" href="${link(`p-${p.id}`)}">問題演習で解く</a></li>`;
  }
  if (l.jissen) {
    const p = jissen.find((x) => x.id === l.jissen);
    if (!p) return "";
    return `<li><span class="gl-kind">実践解説・実践演習</span>
      <a href="${link(`jk-${p.id}`)}">${inline(lessonOf(p).title)}</a>
      <a class="gl-sub" href="${link(`je-${p.id}`)}">実践演習で解く</a></li>`;
  }
  if (l.sim) {
    const m = findSim(l.sim);
    if (!m) return "";
    return `<li><span class="gl-kind">シミュレーション</span><a href="${link(`sim-${m.id}`)}">${escapeHtml(m.title)}</a></li>`;
  }
  return "";
}

async function renderGlossaryTerm(id) {
  setTab("glossary");
  const terms = await loadGlossary();
  const idx = terms.findIndex((t) => t.id === id);
  if (idx < 0) {
    app.innerHTML = `<p class="error">語「${escapeHtml(id)}」が見つかりません。</p><p><a href="${link("yg")}">用語集の一覧へ</a></p>`;
    return;
  }
  const t = terms[idx];
  const [problems, jissen] = await Promise.all([loadProblems().then(() => allCache[subject.key]), loadJissen()]);
  const byId = new Map(terms.map((x) => [x.id, x]));
  const hrefOf = (x) => link(`yg-${x}`);
  const prev = terms[idx - 1];
  const next = terms[idx + 1];
  const links = (t.links || []).map((l) => glossaryLinkHtml(l, problems, jissen)).filter(Boolean);
  app.innerHTML = `
    <p><a href="${link("yg")}">← 用語集の一覧</a></p>
    <div class="badges">
      <span class="badge">${escapeHtml(t.unit)}</span>
      <span class="badge">${escapeHtml(t.topic)}</span>
    </div>
    <h1 class="gl-title">${inline(t.term)}<span class="gl-yomi">${escapeHtml(t.yomi)}</span></h1>
    ${t.aliases && t.aliases.length ? `<p class="gl-alias">別の呼び方：${t.aliases.map(inline).join("、")}</p>` : ""}
    <p class="lead-note">全${t.questions.length}問。選択肢を選ぶと、その場で正誤と解説が出ます。全問答えると、${inline(t.term)}のまとめと、紛らわしい語のまとめが出ます。</p>
    <div class="gl-quiz"></div>
    <h2>このアプリで確かめる</h2>
    ${links.length ? `<ul class="gl-links">${links.join("")}</ul>` : `<p class="lead-note">この語が出てくる問題は、まだありません。</p>`}
    <div class="nav-row">
      ${prev ? `<a href="${hrefOf(prev.id)}">← ${inline(prev.term)}</a>` : "<span></span>"}
      ${next ? `<a href="${hrefOf(next.id)}">${inline(next.term)} →</a>` : "<span></span>"}
    </div>`;

  const quiz = app.querySelector(".gl-quiz");
  // 一度解いた問は、答えを残して次に開いたときも解説を出す（2026-12-25 ゆうさん）
  const recKey = `${subject.key}:${t.id}`;
  const rec = record.getGlossary(recKey);
  const build = () => {
    quiz.innerHTML = `
      <section class="panel questions">
        ${t.questions.map((q, i) => glossaryQuestionHtml(t, q, i)).join("")}
        <div class="nav-row">
          <button class="btn secondary" data-action="reset" hidden>やり直す</button>
          <span></span>
        </div>
      </section>
      <details class="panel gl-past gl-past-summary" hidden><summary>まとめを見る</summary><div class="gl-summary"></div></details>
      <section class="panel gl-summary gl-summary-now" hidden></section>`;
    let done = 0;
    const answer = (box, q, picked) => {
      box.dataset.answered = "1";
      box.querySelectorAll("input").forEach((x, k) => {
        x.disabled = true;
        x.checked = k === picked;
      });
      box.querySelectorAll(".choices label").forEach((lb, k) => {
        if (q.choices[k].ok) lb.classList.add("correct");
        else if (k === picked) lb.classList.add("wrong");
      });
      box.querySelector(".gl-past").hidden = true;
      const res = box.querySelector(".result");
      res.innerHTML = glossaryResultHtml(q, picked, byId, hrefOf);
      res.hidden = false;
      quiz.querySelector('[data-action="reset"]').hidden = false;
      if (++done === t.questions.length) {
        const sum = quiz.querySelector(".gl-summary-now");
        sum.innerHTML = glossarySummaryHtml(t, byId, hrefOf);
        sum.hidden = false;
        quiz.querySelector(".gl-past-summary").hidden = true;
      }
    };
    quiz.querySelectorAll(".question").forEach((box) => {
      const q = t.questions[Number(box.dataset.qi)];
      // 選択肢を選んだ時点で答え合わせする（「解答する」は挟まない）
      box.querySelector(".choices").addEventListener("change", (e) => {
        if (!e.target.matches('input[type="radio"]') || box.dataset.answered) return;
        const picked = Number(e.target.value);
        answer(box, q, picked);
        rec.q[markOf(q.stem)] = { p: markOf(q.choices[picked].text), a: 1 };
        if (done === t.questions.length) rec.all = true;
        record.saveGlossary(recKey, rec);
      });
      // 前に解いた問：答えを表示中ならそのまま戻し、「やり直す」のあとなら解説を折りたたみで置く
      const old = rec.q[markOf(q.stem)];
      if (!old) return;
      const picked = q.choices.findIndex((c) => markOf(c.text) === old.p);
      if (old.a && picked >= 0) {
        answer(box, q, picked);
        return;
      }
      box.querySelector(".gl-past-body").innerHTML = glossaryResultHtml(q, picked, byId, hrefOf, true);
      box.querySelector(".gl-past").hidden = false;
    });
    if (done) {
      quiz
        .querySelector(".questions")
        .insertAdjacentHTML(
          "afterbegin",
          `<p class="restored-note">前に解いた答えと解説を表示しています。下の「やり直す」で解き直せます。</p>`,
        );
    }
    if (rec.all && done < t.questions.length) {
      const past = quiz.querySelector(".gl-past-summary");
      past.querySelector(".gl-summary").innerHTML = glossarySummaryHtml(t, byId, hrefOf);
      past.hidden = false;
    }
    quiz.querySelector('[data-action="reset"]').addEventListener("click", () => {
      Object.values(rec.q).forEach((x) => delete x.a);
      record.saveGlossary(recKey, rec);
      build();
      scrollToTop(quiz);
    });
  };
  build();
}

// ---------- 学習記録 ----------
// only: "" すべて / "p" 問題演習だけ / "j" 実践演習だけ（③④がある科目だけ絞り込みを出す）
async function renderRecord(only = "") {
  setTab("record");
  const problems = await loadProblems();
  const jissen = await loadJissen();
  const row = (p, href) => {
    const r = record.get(p.id);
    const h = record.historyOf(r);
    const trail = h.length
      ? `${h.length > 4 ? "… → " : ""}${h
          .slice(-4)
          .map((x) => `${x.c}/${x.t}`)
          .join(" → ")}`
      : "未解答";
    return `<tr${p.parent ? ' class="next-row"' : ""}${record.missedLast(r) ? ' data-miss="1"' : ""}>
        <td><a href="${href}">${p.parent ? '<span class="next-label">次のステップ</span>' : ""}${inline(p.title)}</a></td>
        <td>${trail}</td>
        <td>${r ? r.attempts : 0}</td>
        <td>${r ? new Date(r.lastAt).toLocaleDateString("ja-JP") : ""}</td>
      </tr>`;
  };
  const table = (rows) => `
    <table class="record">
      <thead><tr><th>問題</th><th>正答の記録</th><th>回数</th><th>最終日</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>`;
  const showP = only !== "j";
  const showJ = only !== "p" && jissen.length > 0;
  const pRows = problems
    .flatMap((p) => [p, ...followUpsOf(p).filter(solved)])
    .map((p) => row(p, link(`p-${p.id}`)))
    .join("");
  const jRows = jissen.map((p) => row(p, link(`je-${p.id}`))).join("");
  const pool = [...(showP ? problems.flatMap((p) => [p, ...followUpsOf(p)]) : []), ...(showJ ? jissen : [])];
  const recs = pool.map((p) => record.get(p.id)).filter(Boolean);
  const listed = [...(showP ? problems : []), ...(showJ ? jissen : [])];
  const solvedCount = listed.filter(solved).length;
  const sumC = recs.reduce((a, r) => a + r.lastCorrect, 0);
  const sumT = recs.reduce((a, r) => a + r.lastTotal, 0);
  const missCount = showP ? problems.filter(needsReview).length : 0;
  app.innerHTML = `
    <h1>${escapeHtml(subject.name)}の学習記録</h1>
    ${
      jissen.length
        ? `<div class="filters" role="group" aria-label="記録を絞り込む">
            <button class="chip" data-only="" aria-pressed="${!only}">すべて</button>
            <button class="chip" data-only="p" aria-pressed="${only === "p"}">②問題演習（${problems.length}）</button>
            <button class="chip" data-only="j" aria-pressed="${only === "j"}">④実践演習（${jissen.length}）</button>
          </div>`
        : ""
    }
    <p class="record-summary">解いた問題 <strong>${solvedCount}</strong> / ${listed.length}問${
      sumT ? `　前回の正答率 <strong>${Math.round((100 * sumC) / sumT)}%</strong>（${sumC}/${sumT}問）` : ""
    }${missCount ? `　<a href="${link("review")}">間違えた問題 ${missCount}問を解き直す</a>` : ""}</p>
    <p class="lead-note">記録はこの端末のブラウザにだけ保存されます。正答の記録は左が古く、右が前回です。「記録を消す」は生物基礎・化学基礎の両方の記録と、用語集で解いた記録を消します。</p>
    ${showP ? `${showJ ? "<h2>②問題演習</h2>" : ""}${table(pRows)}` : ""}
    ${showJ ? `${showP ? "<h2>④実践演習</h2>" : ""}${table(jRows)}` : ""}
    <div class="nav-row"><button class="btn secondary" data-action="clear">記録を消す</button></div>`;
  app.querySelectorAll(".chip").forEach((b) =>
    b.addEventListener("click", () => {
      location.hash = b.dataset.only ? link(`record-${b.dataset.only}`) : link("record");
    }),
  );
  const clearBtn = app.querySelector('[data-action="clear"]');
  clearBtn.addEventListener("click", () => {
    // 確認ダイアログが使えない環境もあるので、2回押すと消える方式にする
    if (clearBtn.dataset.armed) {
      record.clear();
      renderRecord(only);
    } else {
      clearBtn.dataset.armed = "1";
      clearBtn.textContent = "もう一度押すと消えます";
    }
  });
}

// ---------- ルーティング ----------
// URLの # 以降は英数字とハイフンだけにする（埋め込み表示でも壊れないように）。
// 科目の prefix（生物基礎は空、化学基礎は c-）のあとに：
// home 問題一覧 / d-<番号> 共通テストの大問で絞り込み / review 前回間違えた問題 / p-<問題id> / sims 授業用の一覧 / sims-d-<番号> / lesson-<問題id> 授業用ページ / sim-<id> シミュレーション単体 /
// jk ③実践解説の一覧 / jk-<問題id> / je ④実践演習の一覧 / je-<問題id>（以前の型別の一覧 jks-<型>・jes-<型> は一覧を出す） / yg 用語集 / yg-<語のid> / calc 計算問題の一覧（化学基礎）/ calc-<分野id> 計算問題をつくって解く / record 学習記録（record-p 問題演習だけ・record-j 実践演習だけ）
async function route() {
  clearView();
  let h = location.hash.replace(/^#/, "");
  if (!h) {
    // アドレスに画面名がないときは、前回使った科目の一覧を開く
    h = `${subject.prefix}home`;
    history.replaceState(null, "", `#${h}`);
  }
  const s = SUBJECTS.find((x) => x.prefix && h.startsWith(x.prefix)) || SUBJECTS.find((x) => !x.prefix);
  const rest = h.slice(s.prefix.length);
  setSubject(s);
  try {
    let m;
    if ((m = rest.match(/^p-([a-z0-9-]+)$/))) await renderProblem(m[1]);
    else if (rest === "sims") await renderSims();
    else if ((m = rest.match(/^sims-d-(\d+)$/))) await renderSims({ section: Number(m[1]) });
    else if ((m = rest.match(/^lesson-([a-z0-9-]+)$/))) await renderLesson(m[1]);
    else if ((m = rest.match(/^sim-([a-z0-9-]+)$/))) await renderSim(m[1]);
    else if (rest === "record") await renderRecord();
    else if ((m = rest.match(/^record-(p|j)$/))) await renderRecord(m[1]);
    else if (rest === "jk") await renderJissenList("lesson");
    else if (rest === "je") await renderJissenList("p");
    else if ((m = rest.match(/^jks-(\d+)$/))) await renderJissenList("lesson");
    else if ((m = rest.match(/^jes-(\d+)$/))) await renderJissenList("p");
    else if ((m = rest.match(/^jk-([a-z0-9-]+)$/))) await renderJissen(m[1], "lesson");
    else if ((m = rest.match(/^je-([a-z0-9-]+)$/))) await renderJissen(m[1], "p");
    else if (rest === "yg") await renderGlossaryList();
    else if ((m = rest.match(/^yg-([a-z0-9-]+)$/))) await renderGlossaryTerm(m[1]);
    else if (rest === "calc" && subject.calc) {
      setTab("calc");
      renderCalcList(app, { subject, link });
    } else if ((m = rest.match(/^calc-([a-z0-9-]+)$/)) && subject.calc) {
      setTab("calc");
      renderCalcGen(app, m[1], { subject, link, scrollToTop, addCleanup: (f) => cleanups.push(f) });
    } else if (rest === "review") await renderList({ review: true });
    else if ((m = rest.match(/^d-(\d+)$/))) await renderList({ section: Number(m[1]) });
    else await renderList();
  } catch (e) {
    console.error(e);
    app.innerHTML = `<p class="error">${escapeHtml(e.message)}</p>
      <p>このアプリはWebサーバー経由で開いてください（README の「起動方法」を参照）。</p>`;
  }
  window.scrollTo(0, 0);
}

window.addEventListener("hashchange", route);
route();

if ("serviceWorker" in navigator && location.protocol !== "file:") {
  navigator.serviceWorker.register("sw.js").catch(() => {});
}
