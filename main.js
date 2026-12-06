const LOGIN = "iamlucki";

// ---- the stack: pull one layer out, show its notes -------------------------
const plates = [...document.querySelectorAll(".plate")];
const details = [...document.querySelectorAll(".details article")];
const platesBox = document.querySelector(".plates");

function select(index) {
  plates.forEach((p, i) => p.setAttribute("aria-pressed", String(i === index)));
  details.forEach((d, i) => d.classList.toggle("is-active", i === index));
  platesBox.style.setProperty("--active", index);
}
plates.forEach((plate, i) => {
  plate.addEventListener("click", () => select(i));
  plate.addEventListener("keydown", (e) => {
    const next = e.key === "ArrowDown" ? i + 1 : e.key === "ArrowUp" ? i - 1 : -1;
    if (next < 0 || next >= plates.length) return;
    e.preventDefault();
    plates[next].focus();
    select(next);
  });
});

// ---- power: 30 minutes of warm-up, at one second per minute ----------------
const warm = document.getElementById("warm");
const started = Date.now();
const timer = setInterval(() => {
  const pct = Math.min(100, Math.round((Date.now() - started) / 300));
  warm.textContent = pct < 100 ? `warming up ${pct}%` : "running";
  if (pct >= 100) { warm.classList.add("on"); clearInterval(timer); }
}, 500);

// ---- parts list: public repos, live ----------------------------------------
function ago(iso) {
  const days = Math.floor((Date.now() - new Date(iso)) / 864e5);
  if (days <= 0) return "today";
  if (days < 14) return `${days}d ago`;
  if (days < 70) return `${Math.floor(days / 7)}w ago`;
  if (days < 730) return `${Math.floor(days / 30)}mo ago`;
  return `${Math.floor(days / 365)}y ago`;
}

function cell(content) {
  const td = document.createElement("td");
  td.append(content);
  return td;
}

function message(...content) {
  const td = cell("");
  td.colSpan = 5;
  td.append(...content);
  const tr = document.createElement("tr");
  tr.append(td);
  return tr;
}

function profileLink(label) {
  const a = document.createElement("a");
  a.href = `https://github.com/${LOGIN}?tab=repositories`;
  a.textContent = label;
  return a;
}

async function loadParts() {
  const body = document.getElementById("parts");
  let repos;
  try {
    repos = JSON.parse(sessionStorage.getItem("repos"));
  } catch {}
  if (!repos) {
    try {
      const res = await fetch(`https://api.github.com/users/${LOGIN}/repos?per_page=100&sort=pushed`,
                              { headers: { Accept: "application/vnd.github+json" } });
      if (!res.ok) throw new Error(String(res.status));
      repos = (await res.json())
        .filter((r) => !r.fork && r.name.toLowerCase() !== LOGIN)
        .map((r) => ({ name: r.name, url: r.html_url, desc: r.description, lang: r.language, pushed: r.pushed_at }));
      try { sessionStorage.setItem("repos", JSON.stringify(repos)); } catch {}
    } catch {
      body.replaceChildren(message("GitHub didn't answer (it limits anonymous requests). See the list at ", profileLink("github.com/" + LOGIN), "."));
      return;
    }
  }
  if (!repos.length) {
    body.replaceChildren(message("Nothing public yet. ", profileLink("github.com/" + LOGIN)));
    return;
  }
  body.replaceChildren(...repos.map((r, i) => {
    const a = document.createElement("a");
    a.href = r.url;
    a.textContent = r.name;
    const tr = document.createElement("tr");
    tr.append(cell(String(i + 1)), cell(a), cell(r.lang || "mixed"), cell(ago(r.pushed)), cell(r.desc || ""));
    return tr;
  }));
}
loadParts();
