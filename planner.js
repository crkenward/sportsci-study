/* Dates and study-plan building. No page code in here. */
window.Planner = (() => {
  const C = window.CONTENT;
  const pad = n => String(n).padStart(2, "0");
  const str = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parse = s => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
  const add = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return str(d); };
  const today = () => str(new Date());
  const diff = (a, b) => Math.round((parse(b) - parse(a)) / 864e5);
  const REVIEW = 10; // minutes held back each day for spaced review
  const CHUNK = 25;  // reading is split into blocks of about this many minutes

  /* Estimated minutes to read a chapter: its word count over reading speed, rounded up to 5. */
  const readTime = (n, wpm) => Math.ceil(C.words[n] / wpm / 5) * 5;
  function readParts(n, wpm) {
    const total = readTime(n, wpm), parts = Math.max(1, Math.round(total / CHUNK)), base = Math.floor(total / parts);
    return Array.from({ length: parts }, (_, k) => base + (k < total % parts ? 1 : 0));
  }

  /* Every task, in study order. Chapters already read are left out of the schedule:
     their quizzes, and tests for sections made up only of those chapters, are optional. */
  function tasks(setup) {
    const main = [], optional = [];
    for (const s of C.sections) {
      for (const n of s.ch) {
        const read = setup.read.includes(n);
        if (!read) {
          main.push({ id: `c${n}-guide`, kind: "guide", ch: n, min: 15, label: `Chapter ${n}: preview and guide` });
          const parts = readParts(n, setup.wpm);
          parts.forEach((min, i) => main.push({ id: `c${n}-read-${i + 1}`, kind: "read", ch: n, min, label: `Chapter ${n}: read${parts.length > 1 ? `, part ${i + 1} of ${parts.length}` : ""}` }));
        }
        (read ? optional : main).push({ id: `c${n}-quiz`, kind: "quiz", ch: n, min: 15, label: `Chapter ${n}: quiz` });
      }
      (s.ch.every(n => setup.read.includes(n)) ? optional : main).push({ id: `s${s.n}-test`, kind: "test", sec: s.n, min: 50, label: `Section ${s.n} test` });
    }
    const f = (id, min, label) => ({ id: "f-" + id, kind: "final", min, label });
    const final = [
      f("exam1", 165, "Practice exam 1 (timed)"), f("exam1-review", 45, "Go over practice exam 1"),
      f("d1", 30, "Mixed review: theory and process"), f("d2", 30, "Mixed review: needs analysis"),
      f("d3", 30, "Mixed review: assessment and monitoring"), f("d4", 30, "Mixed review: data management"),
      f("cases1", 30, "Case studies: athlete scenarios"), f("cases2", 30, "Case studies: research reviews"),
      f("exam2", 165, "Practice exam 2 (timed)"), f("exam2-review", 45, "Go over practice exam 2"),
      f("weak", 45, "Work on your weakest areas"), f("light", 20, "Light review and exam-day prep")
    ];
    return { main, final, optional };
  }

  function byId(setup) {
    const t = tasks(setup), m = {};
    [...t.main, ...t.final].forEach(x => m[x.id] = x);
    return m;
  }

  /* Spread tasks evenly over the days. Tries an even pace first, then works ahead if things don't fit. */
  function place(list, days) {
    const total = list.reduce((a, t) => a + t.min, 0);
    const capTotal = days.reduce((a, d) => a + d.cap, 0);
    let best = null;
    for (const pace of [1, 1.15, 1.35, Infinity]) {
      let i = 0, placed = 0, cum = 0; const out = [];
      for (const d of days) {
        if (d.cap <= 0) continue;
        cum += d.cap;
        const target = total * (cum / capTotal) * pace;
        let used = 0; const ids = [];
        while (i < list.length && placed < target - 1 && (used === 0 || used + list[i].min <= d.cap)) {
          used += list[i].min; placed += list[i].min; ids.push(list[i++].id);
        }
        if (ids.length) out.push({ d: d.d, ids });
      }
      const res = { out, left: list.slice(i).map(t => t.id) };
      if (!best || res.left.length < best.left.length) best = res;
      if (!res.left.length) return res;
    }
    return best || { out: [], left: list.map(t => t.id) };
  }

  function build(setup, done = {}, from = today()) {
    const span = Math.max(0, diff(from, setup.exam));
    const finalLen = Math.min(26, Math.round(span * 0.3));
    const finalStart = add(setup.exam, -finalLen);
    const all = byId(setup);
    const days = [];
    for (let i = 0; i < span; i++) {
      const d = add(from, i), m = setup.mins[parse(d).getDay()];
      if (!m) continue;
      let cap = m - Math.min(REVIEW, Math.round(m * 0.2));
      for (const id in done) if (done[id] === d && all[id]) cap -= all[id].min;
      if (cap > 0) days.push({ d, cap });
    }
    const t = tasks(setup), open = x => !done[x.id];
    const A = place(t.main.filter(open), days.filter(x => x.d < finalStart));
    const B = place(t.final.filter(open), days.filter(x => x.d >= finalStart));
    return { plan: [...A.out, ...B.out], left: [...A.left, ...B.left], finalStart };
  }

  /* Smallest extra minutes per study day that makes everything fit, or null. */
  function extraNeeded(setup, done) {
    if (!setup.mins.some(Boolean)) return null;
    for (let x = 5; x <= 240; x += 5) {
      const s = { ...setup, mins: setup.mins.map(m => m ? m + x : 0) };
      if (!build(s, done).left.length) return x;
    }
    return null;
  }

  function ics(plan, setup) {
    const map = byId(setup), esc = s => s.replace(/[\\;,]/g, "\\$&").replace(/\n/g, "\\n");
    const fold = l => l.replace(/(.{70})(?=.)/g, "$1\r\n ");
    const stamp = new Date().toISOString().replace(/[-:]|\.\d+/g, "");
    const L = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//SportSci Study//EN", "CALSCALE:GREGORIAN"];
    for (const p of plan) {
      const ts = p.ids.map(i => map[i]).filter(Boolean);
      if (!ts.length || p.d < today()) continue;
      const work = ts.reduce((a, t) => a + t.min, 0) + REVIEW;
      L.push("BEGIN:VEVENT", `UID:sss-${p.d}@sportsci-study`, `DTSTAMP:${stamp}`,
        `DTSTART;VALUE=DATE:${p.d.replace(/-/g, "")}`, `DTEND;VALUE=DATE:${add(p.d, 1).replace(/-/g, "")}`, "TRANSP:TRANSPARENT",
        fold("SUMMARY:" + esc("Study: " + ts[0].label + (ts.length > 1 ? ` + ${ts.length - 1} more` : ""))),
        fold("DESCRIPTION:" + esc(ts.map(t => `${t.label} (${t.min} min)`).join("\n") + `\nSpaced review\nAbout ${work} minutes in total`)),
        "END:VEVENT");
    }
    L.push("END:VCALENDAR");
    return L.join("\r\n") + "\r\n";
  }

  return { str, parse, add, today, diff, tasks, byId, build, extraNeeded, ics, readTime, readParts, REVIEW };
})();
