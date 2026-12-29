(() => {
  const C = window.CONTENT, P = window.Planner, KEY = "sportsci-study-v1";
  const $ = s => document.querySelector(s), main = $("#main");
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const EXAM_SECS = 165 * 60; // same time as the real exam
  const LEVELS = { R: "Recall", A: "Application", N: "Analysis" };
  const GAPS = [1, 3, 7, 14, 30]; // days until a correct answer comes back
  const SPEEDS = [[100, "Slow", "I reread and take notes"], [150, "Steady", "I read every line carefully"], [200, "Average", "I read at a normal pace"], [250, "Fast", "Dense text is easy for me"]];
  const blank = () => ({ setup: null, plan: [], left: [], finalStart: null, done: {}, cards: {}, hist: [], checks: {}, notes: {}, exams: {} });
  const firstSetup = () => ({ exam: "", mins: [0, 75, 75, 75, 75, 75, 75], wpm: 150, read: [] });

  let S = load(), draft = null, quiz = null, deck = null, view = { name: "today" }, month = null, picked = null;

  function load() {
    try { return { ...blank(), ...JSON.parse(localStorage.getItem(KEY) || "{}") }; } catch { return blank(); }
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { toast("Your phone would not save this. Free up storage and try again."); }
  }
  function toast(m) { const t = $("#toast"); t.textContent = m; t.classList.add("on"); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove("on"), 3500); }
  const nice = (d, o = { weekday: "short", month: "short", day: "numeric" }) => P.parse(d).toLocaleDateString(undefined, o);
  const hm = m => m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ""}`;
  const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;

  /* ---------- questions ---------- */
  const bank = {};
  for (const n in C.chapters) C.chapters[n].quiz.forEach(q => bank[q.id] = { ...q, ch: +n });
  for (const n in C.tests) C.tests[n].quiz.forEach(q => bank[q.id] = { ...q, sec: +n });
  C.cases.forEach(c => c.qs.forEach(q => bank[q.id] = { ...q, cs: c }));
  for (const n in C.exams) {
    C.exams[n].quiz.forEach(q => bank[q.id] = { ...q, exam: +n });
    C.exams[n].cases.forEach(c => c.qs.forEach(q => bank[q.id] = { ...q, exam: +n, cs: c }));
  }
  const termKey = (n, t) => `t:${n}:${t}`;
  const dueQs = () => Object.keys(S.cards).filter(k => bank[k] && !bank[k].cs && S.cards[k].due <= P.today());
  const dueTerms = () => Object.keys(S.cards).filter(k => { const [t, n, w] = k.split(":"); return t === "t" && C.chapters[n]?.terms[w] && S.cards[k].due <= P.today(); });
  function grade(key, ok) {
    const c = S.cards[key] || { box: 0 };
    const box = ok ? Math.min(c.box + 1, GAPS.length) : 0;
    S.cards[key] = { box, due: P.add(P.today(), ok ? GAPS[box - 1] : 1) };
  }
  const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  /* ---------- plan ---------- */
  function rebuild() {
    const map = P.byId(S.setup), kept = {};
    for (const id in S.done) if (map[id]) (kept[S.done[id]] ||= []).push(id);
    const r = P.build(S.setup, S.done);
    for (const p of r.plan) (kept[p.d] ||= []).push(...p.ids);
    S.plan = Object.keys(kept).sort().map(d => ({ d, ids: kept[d] }));
    S.left = r.left; S.finalStart = r.finalStart; S.planV = 2; save();
  }
  const onDay = d => (S.plan.find(p => p.d === d) || { ids: [] }).ids;
  const missed = () => S.plan.filter(p => p.d < P.today()).flatMap(p => p.ids).filter(id => !S.done[id]);
  /* A new speed can change how many parts a chapter has. Chapters already read in full stay read. */
  function keepRead(was, now) {
    for (const n in C.titles) {
      const ids = P.readParts(n, was.wpm).map((_, i) => `c${n}-read-${i + 1}`);
      if (ids.every(i => S.done[i])) P.readParts(n, now.wpm).forEach((_, i) => { S.done[`c${n}-read-${i + 1}`] ||= S.done[ids[0]]; });
    }
  }
  function finish(id) { if (id && !S.done[id]) { S.done[id] = P.today(); save(); } }

  function taskRow(id, map) {
    const t = map[id]; if (!t) return "";
    const on = !!S.done[id], ex = id.match(/^f-exam(\d)(-review)?$/);
    const go = t.kind === "guide" ? `data-act="chapter" data-n="${t.ch}"` : t.kind === "quiz" ? `data-act="chapterQuiz" data-n="${t.ch}"`
      : t.kind === "test" ? `data-act="sectionTest" data-n="${t.sec}"` : ex ? (ex[2] ? (S.exams[ex[1]] ? `data-act="examReview" data-n="${ex[1]}"` : "") : `data-act="exam" data-n="${ex[1]}"`) : id.startsWith("f-cases") ? `data-act="tab" data-v="practice"` : "";
    const long = t.min > Math.max(...S.setup.mins);
    const ready = t.kind === "quiz" || t.kind === "guide" ? !!C.chapters[t.ch] : t.kind === "test" ? !!C.tests[t.sec] : true;
    return `<li class="task ${on ? "is-done" : ""}">
      <button class="tick" role="checkbox" aria-checked="${on}" aria-label="Mark done: ${esc(t.label)}" data-act="tick" data-id="${id}"></button>
      <div class="task-b"><span class="task-l">${esc(t.label)}</span>
      <span class="meta">${hm(t.min)}${long ? ". Longer than your usual session, so set time aside" : ""}${ready ? "" : ". Not written yet"}</span></div>
      ${go && !on && ready ? `<button class="btn sm" ${go}>Open</button>` : ""}</li>`;
  }

  /* ---------- views ---------- */
  const V = {};

  V.setup = () => {
    const d = draft, active = d.mins.some(Boolean), okDate = d.exam > P.today(), r = okDate && active ? P.build(d, S.done) : null;
    let msg, cls = "ok";
    if (!okDate) { msg = d.exam ? "Choose an exam date in the future." : "Choose your exam date to see if this plan fits."; cls = "warn"; }
    else if (!active) { msg = "Choose at least one study day."; cls = "warn"; }
    else if (r.left.length) {
      const x = P.extraNeeded(d, S.done); cls = "warn";
      msg = `This is too tight: ${plural(r.left.length, "task")} will not fit before your exam. ` + (x ? `Adding ${x} minutes to each study day would fix it.` : "Add more study days.");
    } else msg = `This fits. New chapters finish by ${nice(P.add(r.finalStart, -1))}, leaving ${plural(P.diff(r.finalStart, d.exam), "day")} for review and practice exams.`;
    return `<h1 tabindex="-1">${S.setup ? "Change your plan" : "Set up your study plan"}</h1>
      ${S.setup ? "" : `<p class="meta">Your plan and progress are saved only on this device. Nobody else can see or change them.</p>`}
      <label class="field">Exam date<input type="date" data-in="exam" value="${esc(d.exam)}" min="${P.add(P.today(), 1)}"></label>
      <fieldset><legend>Study days and minutes</legend>
      ${[1, 2, 3, 4, 5, 6, 0].map(i => `<div class="dayrow">
        <button class="daybtn" aria-pressed="${!!d.mins[i]}" data-act="day" data-i="${i}">${DAYS[i]}</button>
        ${d.mins[i] ? `<div class="step"><button aria-label="Less time on ${DAYS[i]}" data-act="mins" data-i="${i}" data-x="-15">&minus;</button><output>${hm(d.mins[i])}</output><button aria-label="More time on ${DAYS[i]}" data-act="mins" data-i="${i}" data-x="15">+</button></div>` : `<span class="meta">Day off</span>`}
      </div>`).join("")}</fieldset>
      <fieldset class="speed"><legend>How fast do you read?</legend>
        <p class="meta">Think of dense material like this textbook, not a novel.</p>
        <div class="opts">${SPEEDS.map(([w, name, tip]) => `<button class="opt" aria-pressed="${d.wpm === w}" data-act="speed" data-w="${w}"><span><strong>${name}</strong><small>${tip}, about ${w} words a minute</small></span></button>`).join("")}
        ${SPEEDS.some(s => s[0] === d.wpm) ? "" : `<button class="opt" aria-pressed="true"><span><strong>Your timed speed</strong><small>${d.wpm} words a minute</small></span></button>`}</div>
        <button class="btn" data-act="speedTest">Not sure? Time yourself</button>
        <details data-keep="times"><summary>Estimated reading time per chapter</summary>
          <p class="meta">Based on the number of words in each chapter. Your plan uses these times.</p>
          <table><tbody>${Object.keys(C.titles).map(n => `<tr><td>${n}. ${esc(C.titles[n])}</td><td class="num-r">${hm(P.readTime(n, d.wpm))}</td></tr>`).join("")}</tbody></table></details>
      </fieldset>

      <details data-keep="read"><summary>Chapters you have already read (${d.read.length})</summary>
        <p class="meta">Your plan starts at the next chapter you have not read. Quizzes for these chapters are optional.</p>
        ${Object.keys(C.titles).map(n => `<label class="check"><input type="checkbox" data-read="${n}" ${d.read.includes(+n) ? "checked" : ""}> ${n}. ${esc(C.titles[n])}</label>`).join("")}</details>
      <p class="note ${cls}" role="status">${msg}</p>
      <div class="row"><button class="btn main" data-act="savePlan" ${okDate && active ? "" : "disabled"}>${S.setup ? "Update plan" : "Build my plan"}</button>
      ${S.setup ? `<button class="btn" data-act="tab" data-v="more">Cancel</button>` : ""}</div>`;
  };

  V.speed = () => {
    const t = view.t, words = C.speedText.join(" ").split(/\s+/).length;
    if (view.wpm) {
      const odd = view.wpm < 60 || view.wpm > 400;
      return `<h1 tabindex="-1">${odd ? "That does not look right" : `${view.wpm} words a minute`}</h1>
        <p>${odd ? "The time was too short or too long to give a useful estimate. Try again, reading as you would when studying." : "Your plan will use this speed to estimate each chapter. If you usually stop to take notes, choose a slower option."}</p>
        <div class="row">${odd ? "" : `<button class="btn main" data-act="useSpeed">Use this speed</button>`}<button class="btn" data-act="speedTest">Try again</button><button class="btn" data-act="speedBack">Go back</button></div>`;
    }
    return `<h1 tabindex="-1">Time your reading</h1>${t ? `${C.speedText.map(p => `<p>${esc(p)}</p>`).join("")}<button class="btn main" data-act="speedDone" data-words="${words}">I finished reading</button>`
      : `<p>You will see a short passage. Read it the way you would study the book, so that you could explain it afterward. Then tap the button at the end.</p><div class="row"><button class="btn main" data-act="speedStart">Show the passage</button><button class="btn" data-act="speedBack">Go back</button></div>`}`;
  };

  V.today = () => {
    const t = P.today(), map = P.byId(S.setup), ids = onDay(t), left = P.diff(t, S.setup.exam), miss = missed().length;
    const q = dueQs().length, f = dueTerms().length;
    const all = Object.keys(map), dn = all.filter(i => S.done[i]).length;
    const opt = P.tasks(S.setup).optional, omap = Object.fromEntries(opt.map(x => [x.id, x]));
    const next = S.plan.find(p => p.d > t && p.ids.some(i => !S.done[i]));
    return `<p class="count"><strong>${left > 0 ? left : 0}</strong> ${left === 1 ? "day" : "days"} until your exam</p>
      <h1 tabindex="-1">${nice(t, { weekday: "long", month: "long", day: "numeric" })}</h1>
      <div class="bar" role="progressbar" aria-label="Plan completed" aria-valuemin="0" aria-valuemax="${all.length}" aria-valuenow="${dn}"><i style="width:${100 * dn / all.length}%"></i></div>
      <p class="meta">${dn} of ${all.length} tasks done</p>
      ${miss ? `<div class="note warn"><p>${plural(miss, "task")} from earlier ${miss === 1 ? "is" : "are"} not done. Do you want to spread ${miss === 1 ? "it" : "them"} over your remaining days?</p><button class="btn" data-act="replan">Reschedule</button></div>` : ""}
      ${S.left.length ? `<div class="note warn"><p>${plural(S.left.length, "task")} did not fit before your exam.</p><button class="btn" data-act="editPlan">Change plan</button></div>` : ""}
      ${S.live ? `<div class="note"><p>You have an unfinished quiz: ${esc(S.live.title)}, ${S.live.items.filter(x => x.pick != null).length} of ${S.live.items.length} answered.</p><div class="row"><button class="btn main" data-act="resume">Continue</button><button class="btn" data-act="dropLive">Discard</button></div></div>` : ""}
      <h2>Today's plan</h2>
      ${ids.length ? `<ul class="tasks">${ids.map(i => taskRow(i, map)).join("")}</ul>` : `<p>Nothing new is planned today.${next ? ` Next session: ${nice(next.d)}.` : ""}</p>`}
      <h2>Spaced review</h2>
      ${q + f ? `<div class="row">${q ? `<button class="btn" data-act="reviewQs">${plural(q, "question")} due</button>` : ""}${f ? `<button class="btn" data-act="reviewTerms">${plural(f, "term")} due</button>` : ""}</div>`
        : `<p class="meta">Nothing is due. Questions and terms come back here after each chapter quiz, sooner if you missed them.</p>`}
      ${opt.length ? `<h2>Optional</h2><p class="meta">Tests for chapters you have already read. They do not count toward your plan.</p><ul class="tasks">${opt.map(x => taskRow(x.id, omap)).join("")}</ul>` : ""}`;
  };

  V.plan = () => {
    const map = P.byId(S.setup), t = P.today();
    month ||= t.slice(0, 7); picked ||= t;
    const [y, m] = month.split("-").map(Number), first = new Date(y, m - 1, 1), n = new Date(y, m, 0).getDate();
    let cells = "<span></span>".repeat(first.getDay());
    for (let i = 1; i <= n; i++) {
      const d = P.str(new Date(y, m - 1, i)), ids = onDay(d), dn = ids.length && ids.every(x => S.done[x]);
      const cls = [d === t && "is-today", d === picked && "is-on", d === S.setup.exam && "is-exam", dn ? "is-done" : ids.length && "has"].filter(Boolean).join(" ");
      cells += `<button class="${cls}" data-act="pick" data-d="${d}" aria-pressed="${d === picked}" aria-label="${nice(d)}, ${d === S.setup.exam ? "exam day" : plural(ids.length, "task")}">${i}<i></i></button>`;
    }
    const ids = onDay(picked);
    return `<h1 tabindex="-1">Study calendar</h1>
      <div class="monthbar"><button class="btn sm" data-act="month" data-x="-1" aria-label="Previous month">&lsaquo;</button><strong>${first.toLocaleDateString(undefined, { month: "long", year: "numeric" })}</strong><button class="btn sm" data-act="month" data-x="1" aria-label="Next month">&rsaquo;</button></div>
      <div class="cal">${DAYS.map(d => `<b>${d[0]}</b>`).join("")}${cells}</div>
      <h2>${nice(picked)}</h2>
      ${picked === S.setup.exam ? "<p><strong>Exam day.</strong> Good luck!</p>" : ids.length ? `<ul class="tasks">${ids.map(i => taskRow(i, map)).join("")}</ul>` : "<p>Nothing planned.</p>"}
      <div class="row"><button class="btn" data-act="editPlan">Change plan</button><button class="btn" data-act="ics">Add to phone calendar</button></div>`;
  };

  V.learn = () => `<h1 tabindex="-1">Chapters</h1>${C.sections.map(s => `<h2>Section ${s.n}: ${esc(s.name)}</h2><ul class="list">${s.ch.map(n => {
    const h = S.hist.filter(x => x.id === "c" + n).pop();
    return `<li><button data-act="chapter" data-n="${n}"><span class="num">${n}</span><span>${esc(C.titles[n])}<small>${hm(P.readTime(n, S.setup.wpm))} to read. ${C.chapters[n] ? (h ? `Last quiz: ${h.right} of ${h.total}` : "Ready to study") : "Lesson not written yet"}</small></span></button></li>`;
  }).join("")}</ul>`).join("")}`;

  const inline = (s, n) => esc(s).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>").replace(/\[\[(.+?)\]\]/g, (_, x) => {
    const [text, key] = x.split("|"); return `<button class="term" data-act="term" data-n="${n}" data-t="${key || text.toLowerCase()}">${text}</button>`;
  });

  V.chapter = () => {
    const n = view.n, c = C.chapters[n], head = `<button class="back" data-act="tab" data-v="learn">Chapters</button><h1 tabindex="-1">${n}. ${esc(C.titles[n])}</h1>`;
    if (!c) return `${head}<p>This lesson has not been written yet. The chapter should take you about ${hm(P.readTime(n, S.setup.wpm))} to read. You can still read the chapter and check off your reading in the plan.</p>`;
    return `${head}<p class="lead">${esc(c.idea)}</p>
      <h2>1. Try before you read</h2><p class="meta">Guessing first helps you notice the answers later. These are not scored.</p>
      ${c.pre.map((q, i) => `<div class="pre"><p>${esc(q.q)}</p><div class="opts">${q.order.map(k => `<button class="opt" data-act="pre" data-i="${i}" data-k="${k}">${esc(q.o[k])}</button>`).join("")}</div><p class="why" hidden></p></div>`).join("")}
      <h2>2. Plain-English guide</h2><p class="meta">Tap an underlined word for its meaning.</p>
      ${c.guide.map(g => `<section><h3>${esc(g.h)}</h3>${g.p.map(p => `<p>${inline(p, n)}</p>`).join("")}${g.t ? `<div class="scroll"><table class="guide-t"><thead><tr>${g.t.head.map(h => `<th>${esc(h)}</th>`).join("")}</tr></thead><tbody>${g.t.rows.map(r => `<tr>${r.map(x => `<td>${inline(x, n)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>` : ""}${g.ex ? `<p class="ex"><b>${g.ex.startsWith("Memory aid: ") ? "Memory aid" : "Example"}</b>${inline(g.ex.replace("Memory aid: ", ""), n)}</p>` : ""}</section>`).join("")}
      <h2>3. Read the chapter</h2><p>Read Chapter ${n} in your book. At your speed it should take about ${hm(P.readTime(n, S.setup.wpm))}. Look for these ideas, and for anything the guide leaves out.</p>
      <h2>4. Explain it yourself</h2>
      ${c.explain.map((e, i) => `<div class="exp"><label for="e${i}">${esc(e.p)}</label><textarea id="e${i}" rows="3" data-note="${n}-${i}">${esc(S.notes[`${n}-${i}`])}</textarea><details><summary>Compare with a sample answer</summary><p>${esc(e.m)}</p></details></div>`).join("")}
      <h2>5. Test yourself</h2>
      <div class="row"><button class="btn main" data-act="chapterQuiz" data-n="${n}">Take the quiz</button><button class="btn" data-act="cards" data-n="${n}">Study ${Object.keys(c.terms).length} terms</button></div>
      <details><summary>Sources</summary><ul class="refs">${c.refs.map(r => `<li>${esc(r)}</li>`).join("")}</ul></details>`;
  };

  V.practice = () => `<h1 tabindex="-1">Practice</h1><h2>Case studies</h2><ul class="list">${C.cases.filter(c => !c.sec).map(c => {
      const h = S.hist.filter(x => x.id === c.id).pop();
      return `<li><button data-act="case" data-id="${c.id}"><span>${esc(c.title)}<small>${c.kind}, ${c.qs.length} questions${h ? `. Last score: ${h.right} of ${h.total}` : ""}</small></span></button></li>`;
    }).join("")}</ul>
    <h2>Section tests</h2><ul class="list">${C.sections.map(s => {
      const ready = !!C.tests[s.n], h = S.hist.filter(x => x.id === "s" + s.n).pop();
      return `<li><button data-act="sectionTest" data-n="${s.n}" ${ready ? "" : "disabled"}><span>Section ${s.n}: ${esc(s.name)}<small>${ready ? (h ? `Last score: ${h.right} of ${h.total}` : "Ready") : "Opens when its chapters are written"}</small></span></button></li>`;
    }).join("")}</ul>
    <h2>Full practice exams</h2><p>Each has 115 questions and a time limit of 2 hours 45 minutes, like the real exam. They are harder than the chapter quizzes, so save them for the last weeks before your exam.</p>
    <ul class="list">${Object.keys(C.exams).map(n => { const h = S.hist.filter(x => x.id === "x" + n).pop();
      return `<li><button data-act="exam" data-n="${n}"><span>Practice exam ${n}<small>${h ? `Last score: ${h.right} of ${h.total}` : "115 questions, 2 h 45 min"}</small></span></button></li>${S.exams[n] ? `<li><button data-act="examReview" data-n="${n}"><span>Go over practice exam ${n}<small>Your last answers, with explanations</small></span></button></li>` : ""}`; }).join("")}</ul>
    ${domainTable()}`;

  function domainTable() {
    const tot = {};
    S.hist.forEach(h => { for (const d in h.dom || {}) { tot[d] ||= [0, 0]; tot[d][0] += h.dom[d][0]; tot[d][1] += h.dom[d][1]; } });
    return `<h2>Your results by exam domain</h2><table><thead><tr><th>Domain</th><th>On exam</th><th>Correct</th></tr></thead><tbody>${[1, 2, 3, 4].map(d =>
      `<tr><td>${C.domains[d].name}</td><td>${C.domains[d].n}</td><td>${tot[d] ? `${tot[d][0]} of ${tot[d][1]}` : "None yet"}</td></tr>`).join("")}</tbody></table>`;
  }

  V.more = () => {
    const ids = Object.keys(bank), ok = ids.filter(i => S.checks[i]?.s === "ok").length;
    return `<h1 tabindex="-1">More</h1><ul class="list">
      <li><button data-act="editPlan"><span>Change study plan<small>Exam date, days, minutes and chapters read</small></span></button></li>
      <li><button data-act="tab" data-v="check"><span>Check questions<small>${ok} of ${ids.length} approved</small></span></button></li>
      <li><button data-act="ics"><span>Add plan to phone calendar<small>Adds each day's tasks as an all-day event</small></span></button></li>
      <li><button data-act="backup"><span>Save a backup<small>Your progress is stored only on this phone</small></span></button></li>
      <li><button data-act="restore"><span>Restore a backup<small>Replaces what is on this phone</small></span></button></li></ul>
      <p class="meta">SportSci Study is an independent study aid. It is not affiliated with or endorsed by the NSCA or Human Kinetics. CPSS is a certification of the NSCA. Lessons and questions are original.</p>`;
  };

  V.check = () => `<button class="back" data-act="tab" data-v="more">More</button><h1 tabindex="-1">Check questions</h1>
    <p>Approve each question, or mark what needs fixing. Then send your notes so the questions can be corrected.</p>
    <button class="btn" data-act="sendNotes">Send my notes</button>
    ${Object.values(bank).map(q => { const k = S.checks[q.id] || {}; return `<article class="chk"><p class="meta">${q.exam ? `Practice exam ${q.exam}, ${LEVELS[q.l].toLowerCase()}, ` : ""}${q.cs ? "Case: " + esc(q.cs.title) : (q.sec ? `Section ${q.sec} test, chapter ${q.ch}` : "Chapter " + q.ch)}, outline ${q.d}</p><p><strong>${esc(q.q)}</strong></p>${qTable(q)}
      <ol type="A">${q.o.map((o, i) => `<li class="${i === q.a ? "right" : ""}">${esc(o)}${i === q.a ? " (correct)" : ""}</li>`).join("")}</ol><p>${esc(q.why)}</p>
      <div class="row"><button class="btn sm" aria-pressed="${k.s === "ok"}" data-act="chk" data-id="${q.id}" data-s="ok">Approve</button><button class="btn sm" aria-pressed="${k.s === "fix"}" data-act="chk" data-id="${q.id}" data-s="fix">Needs a fix</button></div>
      <label class="field">Note<textarea rows="2" data-chk="${q.id}">${esc(k.note)}</textarea></label></article>`; }).join("")}`;

  const qTable = q => q.t ? `<div class="scroll"><table class="guide-t"><thead><tr>${q.t.head.map(h => `<th>${esc(h)}</th>`).join("")}</tr></thead><tbody>${q.t.rows.map(r => `<tr>${r.map(x => `<td>${esc(x)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>` : "";
  const clock = s => { s = Math.max(0, Math.ceil(s)); return `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`; };
  const secsLeft = () => (quiz.end - Date.now()) / 1000;

  function caseHtml(c) {
    return `<dl>${c.info.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join("")}</dl>
      <div class="scroll"><table class="data"><caption>${esc(c.table.cap)}</caption><thead><tr>${c.table.head.map(h => `<th>${esc(h)}</th>`).join("")}</tr></thead><tbody>${c.table.rows.map(r => `<tr>${r.map((x, i) => i ? `<td>${esc(x)}</td>` : `<th>${esc(x)}</th>`).join("")}</tr>`).join("")}</tbody></table></div><p class="meta">${esc(c.table.note)}</p>`;
  }

  V.quiz = () => {
    const z = quiz, it = z.items[z.i], q = it.q, seen = it.pick != null, show = z.now && seen, cs = q.cs, first = cs && z.items.findIndex(x => x.q.cs === cs) === z.i;
    return `<div class="qtop"><button class="back" data-act="quit">Save and exit</button><span>${z.exam ? `<span id="clock" aria-label="Time left">${clock(secsLeft())}</span> left, ` : ""}${z.i + 1} of ${z.items.length}</span></div>
      <div class="bar"><i style="width:${100 * (z.i + 1) / z.items.length}%"></i></div>
      ${cs ? `<details class="case" data-keep="case" ${first && !seen ? "open" : ""}><summary>Case: ${esc(cs.title)}</summary>${caseHtml(cs)}</details>` : ""}
      <h1 class="stem" tabindex="-1">${esc(q.q)}</h1>${qTable(q)}
      <div class="opts">${it.order.map((k, j) => `<button class="opt ${show && k === q.a ? "right" : ""} ${show && k === it.pick && k !== q.a ? "wrong" : ""}" aria-pressed="${k === it.pick}" data-act="answer" data-k="${k}" ${show ? "disabled" : ""}><b>${"ABC"[j]}</b><span>${esc(q.o[k])}</span></button>`).join("")}</div>
      ${show ? `<div class="why" role="status"><strong>${it.pick === q.a ? "Correct." : "Not quite."}</strong> ${esc(q.why)}</div>` : ""}
      ${S.checks[q.id]?.s === "ok" ? "" : `<p class="meta">Draft question, not yet approved</p>`}
      <div class="row">${!z.now && z.i ? `<button class="btn" data-act="prev">Previous</button>` : ""}<button class="btn main" data-act="next" ${seen || z.exam ? "" : "disabled"}>${z.i + 1 < z.items.length ? "Next" : z.exam ? "Finish exam" : "See results"}</button>${z.exam ? `<button class="btn" aria-pressed="${!!it.mark}" data-act="mark">${it.mark ? "Marked" : "Mark for later"}</button>` : ""}</div>
      ${z.exam ? `<details data-keep="nav"><summary>All questions: ${z.items.filter(x => x.pick != null).length} answered, ${z.items.filter(x => x.mark).length} marked</summary><div class="qnav">${z.items.map((x, i) => `<button class="${x.pick != null ? "has" : ""} ${x.mark ? "mk" : ""}" ${i === z.i ? `aria-current="true"` : ""} data-act="jump" data-i="${i}" aria-label="Question ${i + 1}, ${x.pick != null ? "answered" : "not answered"}${x.mark ? ", marked" : ""}">${i + 1}${x.mark ? "*" : ""}</button>`).join("")}</div><p class="meta">Filled means answered. A star means marked.</p><button class="btn" data-act="finishExam">Finish exam</button></details>` : ""}`;
  };

  V.result = () => {
    const z = quiz, right = z.items.filter(x => x.pick === x.q.a).length, pct = Math.round(100 * right / z.items.length), chs = [...new Set(z.items.map(x => x.q.ch))].filter(Boolean).sort((a, b) => a - b);
    return `<h1 tabindex="-1">${esc(z.title)}</h1><p class="score"><strong>${right} of ${z.items.length}</strong> correct (${pct}%)</p>
      ${z.exam ? examSummary(z) : ""}
      <p>${z.exam ? "Questions you missed come back in spaced review, starting tomorrow. Case questions do not. This is a percentage, not the scaled score that the NSCA reports, so it cannot tell you whether you would pass." : pct >= 80 ? "Good work. These will come back at longer intervals so they stick." : "Look over the ones you missed, then reread those parts of the guide. They will come back tomorrow."}${!z.exam && z.items.some(x => x.q.cs) ? " Case questions are not part of spaced review." : ""}</p>
      ${chs.length > 1 ? `<h2>By chapter</h2>${z.exam ? `<p class="meta">Most chapters have only a few questions here, so treat these as hints.</p>` : ""}<table><tbody>${chs.map(n => { const a = z.items.filter(x => x.q.ch === n), r = a.filter(x => x.pick === x.q.a).length; return `<tr><td>${n}. ${esc(C.titles[n])}</td><td class="num-r">${r} of ${a.length}</td><td class="num-r">${r / a.length < 0.7 ? `<button class="btn sm" data-act="chapter" data-n="${n}">Review</button>` : ""}</td></tr>`; }).join("")}</tbody></table>` : ""}
      <h2>Answers</h2>${z.items.map(x => `<details class="ans" ${x.pick === x.q.a ? "" : "open"}><summary>${x.pick === x.q.a ? "Correct" : "Missed"}: ${esc(x.q.q)}</summary>${qTable(x.q)}${z.exam && x.q.cs ? `<details><summary>Show the case</summary>${caseHtml(x.q.cs)}</details>` : ""}${x.pick === x.q.a ? "" : `<p>${x.pick == null ? "You did not answer." : `You chose: ${esc(x.q.o[x.pick])}`}</p>`}<p><strong>Answer: ${esc(x.q.o[x.q.a])}</strong></p><p>${esc(x.q.why)}</p></details>`).join("")}
      <button class="btn main" data-act="tab" data-v="today">Done</button>`;
  };

  function examSummary(z) {
    const rows = (keys, name, of) => keys.map(k => { const a = z.items.filter(x => of(x.q) === k), r = a.filter(x => x.pick === x.q.a).length; return `<tr><td>${name(k)}</td><td class="num-r">${r} of ${a.length}</td><td class="num-r">${Math.round(100 * r / a.length)}%</td></tr>`; }).join("");
    return `<h2>By exam domain</h2><table><tbody>${rows(["1", "2", "3", "4"], k => C.domains[k].name, q => q.d[0])}</tbody></table>
      <h2>By type of thinking</h2><table><tbody>${rows(["R", "A", "N"], k => ({ R: "Recall: know a fact", A: "Application: use it in a situation", N: "Analysis: weigh several facts" })[k], q => q.l)}</tbody></table>`;
  }

  V.cards = () => {
    const d = deck; if (!d.keys.length) return `<h1 tabindex="-1">Terms finished</h1><button class="btn main" data-act="tab" data-v="today">Done</button>`;
    const [, n, t] = d.keys[0].split(":");
    return `<button class="back" data-act="tab" data-v="${d.from}">Stop</button><p class="meta">${plural(d.keys.length, "term")} left</p>
      <div class="card"><h1 tabindex="-1">${esc(t)}</h1>${d.open ? `<p>${esc(C.chapters[n].terms[t])}</p>` : `<p class="meta">Say the meaning out loud, then check.</p>`}</div>
      <div class="row">${d.open ? `<button class="btn" data-act="card" data-ok="0">Missed it</button><button class="btn main" data-act="card" data-ok="1">Knew it</button>` : `<button class="btn main" data-act="flip">Show meaning</button>`}</div>`;
  };

  /* ---------- actions ---------- */
  function render(keep) {
    if (!S.setup && !["setup", "speed"].includes(view.name)) { draft = firstSetup(); view = { name: "setup" }; }
    if (view.name === "chapter" && C.chapters[view.n]) C.chapters[view.n].pre.forEach(q => { q.order = shuffle([0, 1, 2]); });
    const open = keep ? [...main.querySelectorAll("details[data-keep][open]")].map(x => x.dataset.keep) : [];
    main.innerHTML = V[view.name]();
    open.forEach(k => { const x = main.querySelector(`details[data-keep="${k}"]`); if (x) x.open = true; });
    const busy = ["quiz", "setup", "speed"].includes(view.name);
    $("#tabs").hidden = busy;
    const top = { chapter: "learn", check: "more", result: "practice", cards: "learn" }[view.name] || view.name;
    document.querySelectorAll("#tabs button").forEach(b => b.dataset.v === top ? b.setAttribute("aria-current", "page") : b.removeAttribute("aria-current"));
    if (!keep) { scrollTo(0, 0); main.querySelector("h1")?.focus({ preventScroll: true }); }
  }
  const go = (name, x = {}) => { view = { name, ...x }; render(); };
  function start(title, id, qs, opt = {}) {
    if (S.live?.items.some(x => x.pick != null) && !confirm(`Starting this will discard your unfinished quiz: ${S.live.title}. Continue?`)) return;
    quiz = { title, id, now: true, i: 0, ...opt, items: qs.map(q => ({ q: bank[q.id], pick: null, order: shuffle([0, 1, 2]) })) };
    if (quiz.exam) quiz.end = Date.now() + EXAM_SECS * 1000;
    keepLive(); go("quiz");
  }
  /* The quiz in progress is saved after every answer, so closing the app loses nothing. */
  function keepLive() { S.live = { ...quiz, ...(quiz.exam ? { left: secsLeft() } : {}), items: quiz.items.map(x => ({ id: x.q.id, pick: x.pick, order: x.order, mark: x.mark })) }; save(); }
  /* The exam clock runs while the exam is open and stops after Save and exit. */
  setInterval(() => {
    if (view.name !== "quiz" || !quiz?.exam) return;
    const s = secsLeft(); if (s <= 0) { endQuiz(); return toast("Time is up. Your exam was scored."); }
    const c = $("#clock"); if (c) c.textContent = clock(s);
  }, 1000);
  async function share(name, type, text) {
    const file = new File([text], name, { type });
    if (/iPhone|iPad|Android/i.test(navigator.userAgent) && navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file] }); return; } catch (e) { if (e.name === "AbortError") return; }
    }
    const a = document.createElement("a"); a.href = URL.createObjectURL(file); a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000); toast(`Saved ${name}`);
  }
  function endQuiz() {
    const z = quiz, dom = {};
    z.items.forEach(x => {
      const ok = x.pick === x.q.a, d = x.q.d[0];
      dom[d] ||= [0, 0]; dom[d][1]++; if (ok) dom[d][0]++;
      if (!x.q.cs && !(z.exam && ok)) grade(x.q.id, ok); // correct exam answers would flood the review
    });
    S.hist.push({ id: z.id, d: P.today(), right: z.items.filter(x => x.pick === x.q.a).length, total: z.items.length, dom });
    if (z.ch) Object.keys(C.chapters[z.ch].terms).forEach(t => { S.cards[termKey(z.ch, t)] ||= { box: 0, due: P.add(P.today(), 1) }; });
    if (z.exam) S.exams[z.exam] = z.items.map(x => [x.q.id, x.pick]);
    if (z.task) finish(z.task);
    S.live = null;
    save(); go("result");
  }

  const A = {
    tab: d => go(d.v),
    day: d => { draft.mins[d.i] = draft.mins[d.i] ? 0 : 60; render(true); },
    mins: d => { draft.mins[d.i] = Math.min(240, Math.max(15, draft.mins[d.i] + +d.x)); render(true); },
    editPlan: () => { draft = structuredClone(S.setup); go("setup"); },
    speed: d => { draft.wpm = +d.w; render(true); },
    speedTest: () => go("speed"),
    speedStart: () => go("speed", { t: Date.now() }),
    speedDone: d => go("speed", { wpm: Math.max(5, Math.round(+d.words / ((Date.now() - view.t) / 6e4) / 5) * 5) }),
    useSpeed: () => { draft.wpm = view.wpm; go("setup"); },
    speedBack: () => go("setup"),
    savePlan: () => { if (S.setup) keepRead(S.setup, draft); S.setup = draft; month = picked = null; rebuild(); go("today"); },
    replan: () => { rebuild(); render(); toast("Your remaining tasks are rescheduled"); },
    tick: d => { S.done[d.id] ? delete S.done[d.id] : S.done[d.id] = P.today(); save(); render(true); },
    month: d => { const [y, m] = month.split("-").map(Number); month = P.str(new Date(y, m - 1 + +d.x, 1)).slice(0, 7); render(true); },
    pick: d => { picked = d.d; render(true); },
    chapter: d => { const n = +d.n; go("chapter", { n }); },
    chapterQuiz: d => { const n = +d.n; if (!C.chapters[n]) return go("chapter", { n }); start(`Chapter ${n} quiz`, "c" + n, shuffle(C.chapters[n].quiz), { ch: n, task: `c${n}-quiz` }); },
    sectionTest: d => {
      const s = C.sections.find(x => x.n === +d.n);
      const t = C.tests[s.n];
      if (!t) return toast("This test opens when all of its chapters are written");
      const piles = s.ch.map(n => shuffle(C.chapters[n].quiz)), old = [];
      for (let i = 0; old.length < t.fromQuizzes; i++) old.push(piles[i % piles.length].pop());
      const cases = C.cases.filter(c => c.sec === s.n).flatMap(c => c.qs);
      start(`Section ${s.n} test`, "s" + s.n, [...shuffle([...t.quiz, ...old]), ...cases], { now: false, task: `s${s.n}-test` });
    },
    exam: d => {
      const n = +d.n, e = C.exams[n];
      if (S.live?.exam === n) return A.resume();
      if (!confirm(`Practice exam ${n}: 115 questions in 2 hours 45 minutes. The clock starts now and stops only if you save and exit. Start?`)) return;
      const qs = shuffle(e.quiz), cs = shuffle(e.cases), gap = Math.ceil(qs.length / (cs.length + 1)), out = [];
      for (let i = 0; i <= cs.length; i++) out.push(...qs.slice(i * gap, (i + 1) * gap), ...(cs[i]?.qs || []));
      start(`Practice exam ${n}`, "x" + n, out, { now: false, exam: n, task: `f-exam${n}` });
    },
    examReview: d => {
      const items = (S.exams[d.n] || []).filter(([id]) => bank[id]).map(([id, pick]) => ({ q: bank[id], pick }));
      if (!items.length) return toast("Take the exam first");
      quiz = { title: `Practice exam ${d.n}`, exam: +d.n, items }; go("result");
    },
    mark: () => { const x = quiz.items[quiz.i]; x.mark = !x.mark; keepLive(); render(true); },
    jump: d => { quiz.i = +d.i; keepLive(); render(); },
    finishExam: () => {
      const n = quiz.items.filter(x => x.pick == null).length;
      if (confirm(n ? `${plural(n, "question")} not answered. Unanswered questions count as wrong. Finish anyway?` : "Finish the exam and see your score?")) endQuiz();
    },
    case: d => { const c = C.cases.find(x => x.id === d.id); start(c.title, c.id, c.qs, { now: false }); },
    reviewQs: () => start("Spaced review", "review", shuffle(dueQs()).slice(0, 10).map(k => bank[k])),
    reviewTerms: () => { deck = { keys: shuffle(dueTerms()).slice(0, 15), from: "today" }; go("cards"); },
    cards: d => { deck = { keys: shuffle(Object.keys(C.chapters[d.n].terms).map(t => termKey(d.n, t))), from: "learn" }; go("cards"); },
    flip: () => { deck.open = true; render(true); },
    card: d => { const k = deck.keys.shift(), ok = d.ok === "1"; grade(k, ok); save(); if (!ok) deck.keys.push(k); deck.open = false; render(); },
    pre: (d, el) => {
      const q = C.chapters[view.n].pre[d.i], box = el.closest(".pre");
      box.querySelectorAll(".opt").forEach(b => { b.disabled = true; if (+b.dataset.k === q.a) b.classList.add("right"); });
      if (+d.k !== q.a) el.classList.add("wrong");
      const w = box.querySelector(".why"); w.hidden = false; w.textContent = q.why;
    },
    term: d => { const g = $("#gloss"); g.querySelector("h2").textContent = d.t; g.querySelector("p").textContent = C.chapters[d.n].terms[d.t]; g.showModal(); },
    answer: d => { quiz.items[quiz.i].pick = +d.k; keepLive(); render(true); },
    resume: () => {
      const items = S.live.items.map(x => ({ ...x, q: bank[x.id] }));
      if (items.some(x => !x.q)) { S.live = null; save(); render(); return toast("That quiz was updated, so please start it again"); }
      quiz = { ...S.live, items }; if (quiz.exam) quiz.end = Date.now() + S.live.left * 1000; go("quiz");
    },
    dropLive: () => { if (confirm("Discard this unfinished quiz?")) { S.live = null; save(); render(); } },
    prev: () => { quiz.i--; keepLive(); render(); },
    next: () => { if (quiz.i + 1 < quiz.items.length) { quiz.i++; keepLive(); render(); } else quiz.exam ? A.finishExam() : endQuiz(); },
    quit: () => { if (!quiz.items.some(x => x.pick != null)) { S.live = null; save(); } else { keepLive(); toast(quiz.exam ? "Saved, and the clock has stopped. Continue from the Today tab." : "Saved. You can continue from the Today tab."); } go("today"); },
    chk: d => { const k = S.checks[d.id] ||= {}; k.s = k.s === d.s ? null : d.s; save(); render(true); },
    sendNotes: () => {
      const rows = Object.entries(S.checks).filter(([id, k]) => bank[id] && (k.s === "fix" || k.note)).map(([id, k]) => `${id} [${k.s === "fix" ? "needs a fix" : k.s === "ok" ? "approved" : "note"}]: ${k.note || "no note"}`);
      rows.length ? share("question-notes.txt", "text/plain", rows.join("\n")) : toast("No notes yet");
    },
    ics: () => share("study-plan.ics", "text/calendar", P.ics(S.plan.map(p => ({ d: p.d, ids: p.ids.filter(i => !S.done[i]) })), S.setup)),
    backup: () => share(`study-backup-${P.today()}.json`, "application/json", JSON.stringify(S)),
    restore: () => $("#file").click()
  };

  document.addEventListener("click", e => { const b = e.target.closest("[data-act]"); if (b && !b.disabled) A[b.dataset.act](b.dataset, b); });
  document.addEventListener("input", e => {
    const d = e.target.dataset;
    if (d.note) { S.notes[d.note] = e.target.value; save(); }
    if (d.chk) { (S.checks[d.chk] ||= {}).note = e.target.value; save(); }
  });
  document.addEventListener("change", e => {
    const d = e.target.dataset;
    if (d.in && e.target.value) { draft[d.in] = e.target.value; render(true); }
    if (d.read) {
      const n = +d.read; draft.read = e.target.checked ? [...draft.read, n].sort((a, b) => a - b) : draft.read.filter(x => x !== n);
      render(true);
    }
  });
  $("#file").addEventListener("change", async e => {
    const f = e.target.files[0]; e.target.value = ""; if (!f) return;
    try {
      const x = JSON.parse(await f.text());
      if (!x || !x.setup || !Array.isArray(x.plan) || !Array.isArray(x.setup.mins)) throw 0;
      if (!confirm("Replace the progress on this phone with this backup?")) return;
      S = { ...blank(), ...x }; upgrade(); save(); go("today"); toast("Backup restored");
    } catch { toast("That file is not a study backup"); }
  });
  document.addEventListener("visibilitychange", () => { if (document.hidden && view.name === "quiz" && quiz?.exam) keepLive(); if (!document.hidden && view.name === "today") render(true); });
  if ("serviceWorker" in navigator && location.protocol.startsWith("http")) navigator.serviceWorker.register("sw.js");
  navigator.storage?.persist?.();
  /* Rebuilds plans saved by earlier versions of the app. */
  function upgrade() {
    if (!S.setup || S.planV === 2) return;
    S.setup.wpm ||= 150; delete S.setup.readMin; delete S.setup.time; rebuild();
  }
  upgrade();
  render();
})();
