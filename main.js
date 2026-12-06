// A small working shell. Everything it knows about lucki is in PROFILE.
const PROFILE = {
  login: "iamlucki",
  github: "https://github.com/iamlucki",
  stackoverflow: "https://stackoverflow.com/users/12389999",
  about: [
    "I'm lucki, a full-stack developer. I build mobile apps in Flutter, backends in .NET and web frontends in React and Next.js.",
    "The caffeine takes about 30 minutes to kick in, just give me a moment please...",
  ],
  focus: [
    ["mobile", "Flutter, Dart"],
    ["backend", ".NET, C#, Laravel, PostgreSQL"],
    ["web", "React, Next.js, TypeScript, Tailwind"],
  ],
  stack: [
    ["languages", "C#, Dart, TypeScript, JavaScript, PHP"],
    ["mobile", "Flutter"],
    ["backend", ".NET, Laravel"],
    ["web", "React, Next.js, Tailwind, Sass"],
    ["data", "PostgreSQL, MySQL, MongoDB"],
    ["ops", "Docker, AWS, DigitalOcean, Linux"],
  ],
  statsImage: "https://raw.githubusercontent.com/iamlucki/iamlucki/main/assets/stats.svg",
};

const out = document.getElementById("out");
const form = document.getElementById("line");
const input = document.getElementById("cmd");
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
const history = [];
let historyAt = 0;

// ---- tiny DOM helpers ------------------------------------------------------
function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (k === "class") el.className = v; else el.setAttribute(k, v);
  }
  for (const kid of kids.flat(Infinity)) el.append(kid);
  return el;
}
const p = (...kids) => h("p", null, ...kids);
const dim = (s) => h("span", { class: "dim" }, s);
const link = (href, label) => h("a", { href, rel: "noopener" }, label);
const runnable = (cmd) => {
  const b = h("button", { type: "button", class: "run" }, cmd);
  b.addEventListener("click", () => run(cmd));
  return b;
};
const rows = (pairs) => h("dl", { class: "rows" }, pairs.map(([k, v]) => [h("dt", null, k), h("dd", null, v)]));

function ago(iso) {
  const days = Math.floor((Date.now() - new Date(iso)) / 864e5);
  if (days <= 0) return "today";
  if (days < 14) return `${days}d ago`;
  if (days < 70) return `${Math.floor(days / 7)}w ago`;
  if (days < 730) return `${Math.floor(days / 30)}mo ago`;
  return `${Math.floor(days / 365)}y ago`;
}

// ---- virtual files ---------------------------------------------------------
const FILES = {
  "about.txt": () => PROFILE.about.map((t) => p(t)),
  "focus.txt": () => rows(PROFILE.focus),
  "contact.txt": () => COMMANDS.contact.fn(),
};

// ---- commands --------------------------------------------------------------
const COMMANDS = {
  help: {
    about: "list what you can run",
    fn: () => [
      rows(Object.entries(COMMANDS).filter(([, c]) => c.about).map(([name, c]) => [runnable(name), c.about])),
      p(dim("Tab completes, the up arrow recalls. The buttons at the bottom run the same commands.")),
    ],
  },
  about: {
    about: "who I am",
    fn: () => [...PROFILE.about.map((t) => p(t)), rows(PROFILE.focus)],
  },
  projects: {
    about: "my public repos, live from GitHub",
    fn: projects,
  },
  stack: {
    about: "the tools I reach for",
    fn: () => rows(PROFILE.stack),
  },
  stats: {
    about: "a year of GitHub activity",
    fn: () => h("figure", { class: "figure" },
      h("img", { src: PROFILE.statsImage, width: "840", height: "633", loading: "lazy",
                 alt: "GitHub stats for iamlucki: repos, stars, followers, a contribution heatmap, top languages and recent repos." }),
      h("figcaption", null, "Redrawn every day by a workflow in ", link(PROFILE.github + "/iamlucki", "my profile repo"), ".")),
  },
  contact: {
    about: "where to find me",
    fn: () => rows([
      ["github", link(PROFILE.github, "github.com/iamlucki")],
      ["stack overflow", link(PROFILE.stackoverflow, "stackoverflow.com/users/12389999")],
    ]),
  },
  coffee: {
    about: "skip the wait",
    fn: () => {
      brew.finish();
      return [h("pre", { class: "art", "aria-hidden": "true" }, "   ( (\n    ) )\n  ........\n  |      |]\n  \\      /\n   `----'"),
              p(h("span", { class: "ok" }, "caffeine.service: active (running)"), dim("  ok, ready now"))];
    },
  },
  theme: {
    about: "amber or green phosphor",
    fn: (args) => {
      const current = document.documentElement.dataset.theme || "amber";
      const next = args[0] || (current === "amber" ? "green" : "amber");
      if (!["amber", "green"].includes(next)) return p(h("span", { class: "err" }, `theme: no phosphor called "${next}".`), " Use amber or green.");
      if (next === "amber") delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = next;
      try { localStorage.setItem("theme", next); } catch {}
      return p(`Phosphor set to ${next}.`);
    },
  },
  clear: {
    about: "wipe the screen",
    fn: () => { out.replaceChildren(); return null; },
  },

  // unlisted
  whoami: { fn: () => p(h("span", { class: "ok" }, "lucki"), dim("  full-stack developer")) },
  ls: { fn: () => p(Object.keys(FILES).join("   ")) },
  pwd: { fn: () => p("/home/lucki") },
  date: { fn: () => p(new Date().toString()) },
  echo: { fn: (args) => p(args.join(" ")) },
  history: { fn: () => history.map((c, i) => p(dim(String(i + 1).padStart(3) + "  "), c)) },
  cat: {
    fn: (args) => {
      if (!args[0]) return p(h("span", { class: "err" }, "cat: which file?"), " Try ", runnable("ls"), ".");
      const file = FILES[args[0].replace(/^(\.\/|~\/)/, "")];
      return file ? file() : p(h("span", { class: "err" }, `cat: ${args[0]}: No such file or directory.`), " Try ", runnable("ls"), ".");
    },
  },
  sudo: { fn: () => p(h("span", { class: "err" }, "lucki is not in the sudoers file. This incident will be reported.")) },
  exit: { fn: () => p("There is nowhere to exit to. ", runnable("contact"), " is the way out.") },
};

async function projects() {
  const url = `https://api.github.com/users/${PROFILE.login}/repos?per_page=100&sort=pushed`;
  let repos;
  try {
    const cached = sessionStorage.getItem("repos");
    if (cached) repos = JSON.parse(cached);
  } catch {}
  if (!repos) {
    try {
      const res = await fetch(url, { headers: { Accept: "application/vnd.github+json" } });
      if (!res.ok) throw new Error(String(res.status));
      repos = (await res.json())
        .filter((r) => !r.fork && r.name.toLowerCase() !== PROFILE.login)
        .map((r) => ({ name: r.name, url: r.html_url, desc: r.description, lang: r.language, pushed: r.pushed_at }));
      try { sessionStorage.setItem("repos", JSON.stringify(repos)); } catch {}
    } catch {
      return p(h("span", { class: "err" }, "projects: GitHub didn't answer (it limits anonymous requests)."),
               " See them at ", link(PROFILE.github + "?tab=repositories", "github.com/iamlucki"), " instead.");
    }
  }
  const note = p(dim("Most of what I build lives in private repos. These are the public ones."));
  if (!repos.length) return [note, p("Nothing public yet. ", link(PROFILE.github, "github.com/iamlucki"))];
  return [note, h("ul", { class: "repos" }, repos.map((r) => h("li", null,
    link(r.url, r.name), h("span", { class: "meta" }, `  ${r.lang || "misc"}, pushed ${ago(r.pushed)}`),
    r.desc ? h("span", { class: "desc" }, r.desc) : "")))];
}

// ---- running things --------------------------------------------------------
async function run(raw) {
  const text = raw.trim();
  const entry = h("div", { class: "entry" },
    h("div", { class: "echo" },
      h("span", { class: "p" }, h("span", { class: "who" }, "lucki@web"), ":~$ "), text));
  out.append(entry);
  if (!text) return;
  if (history[history.length - 1] !== text) history.push(text);
  historyAt = history.length;

  const [name, ...args] = text.split(/\s+/);
  const cmd = COMMANDS[name.toLowerCase()];
  let result;
  if (!cmd) {
    result = p(h("span", { class: "err" }, `${name}: command not found.`), " Try ", runnable("help"), ".");
  } else {
    result = await cmd.fn(args);
  }
  if (name.toLowerCase() === "clear") return;
  if (result) entry.append(h("div", { class: "block" }, result));
  form.scrollIntoView({ block: "end", behavior: reduceMotion ? "auto" : "smooth" });
  // keep the prompt clear of the fixed status bar
  requestAnimationFrame(() => {
    const gap = innerHeight - 52 - 24 - form.getBoundingClientRect().bottom;
    if (gap < 0) scrollBy(0, -gap);
  });
}

async function typeAndRun(cmd) {
  if (!reduceMotion) {
    for (const ch of cmd) {
      input.value += ch;
      await new Promise((r) => setTimeout(r, 55));
    }
    await new Promise((r) => setTimeout(r, 260));
  }
  input.value = "";
  await run(cmd);
}

form.addEventListener("submit", (e) => {
  e.preventDefault();
  const value = input.value;
  input.value = "";
  run(value);
});

input.addEventListener("keydown", (e) => {
  if (e.key === "ArrowUp" && history.length) {
    e.preventDefault();
    historyAt = Math.max(0, historyAt - 1);
    input.value = history[historyAt];
  } else if (e.key === "ArrowDown") {
    e.preventDefault();
    historyAt = Math.min(history.length, historyAt + 1);
    input.value = history[historyAt] || "";
  } else if (e.key === "Tab" && input.value.trim()) {
    const parts = input.value.split(/\s+/);
    const pool = parts.length > 1 && parts[0] === "cat" ? Object.keys(FILES)
      : parts.length > 1 && parts[0] === "theme" ? ["amber", "green"] : Object.keys(COMMANDS);
    const hits = pool.filter((c) => c.startsWith(parts[parts.length - 1]));
    if (hits.length === 1) {
      e.preventDefault();
      parts[parts.length - 1] = hits[0];
      input.value = parts.join(" ");
    }
  } else if (e.key === "l" && e.ctrlKey) {
    e.preventDefault();
    out.replaceChildren();
  }
});

document.querySelectorAll("[data-run]").forEach((b) => b.addEventListener("click", () => run(b.dataset.run)));

// Clicking empty space focuses the prompt, like a real terminal (but don't break text selection or links).
document.getElementById("term").addEventListener("click", (e) => {
  if (e.target.closest("a, button, input") || String(getSelection())) return;
  input.focus({ preventScroll: true });
});

// ---- caffeine: 30 minutes, at one second per minute ------------------------
const brew = (() => {
  const fill = document.getElementById("brew-fill");
  const label = document.getElementById("brew-text");
  const box = label.parentElement;
  const started = Date.now();
  let done = false;
  function tick() {
    if (done) return;
    const pct = Math.min(100, Math.round((Date.now() - started) / 300));
    fill.style.width = pct + "%";
    label.textContent = pct < 100 ? `caffeine ${pct}%, brewing` : "caffeine 100%, awake";
    if (pct >= 100) { done = true; box.classList.add("awake"); clearInterval(timer); }
  }
  const timer = setInterval(tick, 500);
  tick();
  return {
    finish() {
      done = true; clearInterval(timer);
      fill.style.width = "100%"; label.textContent = "caffeine 100%, awake"; box.classList.add("awake");
    },
  };
})();

// ---- boot ------------------------------------------------------------------
try {
  if (localStorage.getItem("theme") === "green") document.documentElement.dataset.theme = "green";
} catch {}

(async () => {
  await typeAndRun("about");
  out.append(h("div", { class: "entry" }, h("div", { class: "block" },
    p(dim("This is a working terminal. Type "), runnable("help"), dim(" or use the buttons below.")))));
  if (matchMedia("(pointer: fine)").matches) input.focus({ preventScroll: true });
})();
