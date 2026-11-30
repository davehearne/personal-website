/* =====================================================================
   Home page script
   1. Light/dark switch (remembered in this browser)
   2. Updates & news: reads news.md and shows it on the page
   ===================================================================== */

/* ---------- 1. light / dark ---------- */
const root = document.documentElement;
const themeBtn = document.getElementById("themeBtn");
const currentTheme = () =>
  root.dataset.theme === "dark" || root.dataset.theme === "light"
    ? root.dataset.theme
    : (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
const applyTheme = (t) => {
  root.dataset.theme = t;
  themeBtn.setAttribute("aria-label", t === "dark" ? "Switch to light mode" : "Switch to dark mode");
};
applyTheme(currentTheme());
themeBtn.addEventListener("click", () => {
  const t = currentTheme() === "dark" ? "light" : "dark";
  applyTheme(t);
  try { localStorage.setItem("theme", t); } catch (e) { /* storage blocked: still switches */ }
  themeBtn.classList.remove("spin"); void themeBtn.offsetWidth; themeBtn.classList.add("spin");
});

document.getElementById("yr").textContent = new Date().getFullYear();

/* ---------- 2. news from news.md ---------- */
const SHOW_FIRST = 4; // how many updates show before "Show older updates"

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// **bold**, *italic*, `code`, [text](link)
const inline = (s) => esc(s)
  .replace(/`([^`]+)`/g, "<code>$1</code>")
  .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
  .replace(/\*([^*]+)\*/g, "<em>$1</em>")
  .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (m, text, url) =>
    /^(https?:|mailto:|#|[\w./-]+$)/.test(url) ? `<a href="${url}">${text}</a>` : text);

// Turn the lines under one "## " heading into paragraphs and bullet lists
function body(lines) {
  let html = "", para = [], list = [];
  const flushPara = () => { if (para.length) html += `<p>${inline(para.join(" "))}</p>`; para = []; };
  const flushList = () => { if (list.length) html += `<ul>${list.map((li) => `<li>${inline(li)}</li>`).join("")}</ul>`; list = []; };
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) { flushPara(); flushList(); continue; }
    const bullet = line.match(/^[-*]\s+(.*)/);
    if (bullet) { flushPara(); list.push(bullet[1]); } else { flushList(); para.push(line); }
  }
  flushPara(); flushList();
  return html;
}

function parseNews(md) {
  md = md.replace(/<!--[\s\S]*?-->/g, "");          // ignore comments
  const posts = [];
  let cur = null;
  for (const line of md.split(/\r?\n/)) {
    const h = line.match(/^##\s+(.*)/);
    if (h) {
      const [date, ...rest] = h[1].split("|");
      cur = rest.length ? { date: date.trim(), title: rest.join("|").trim(), lines: [] }
                        : { date: "", title: h[1].trim(), lines: [] };
      posts.push(cur);
    } else if (cur) {
      cur.lines.push(line);
    }
  }
  return posts;
}

const postHTML = (p) => `<article class="post">
  ${p.date ? `<time>${esc(p.date)}</time>` : ""}
  <h3>${inline(p.title)}</h3>
  ${body(p.lines)}
</article>`;

(async function loadNews() {
  const box = document.getElementById("newsList");
  try {
    const res = await fetch("news.md", { cache: "no-cache" });
    if (!res.ok) throw new Error(res.status);
    const posts = parseNews(await res.text());
    if (!posts.length) { box.innerHTML = `<p class="muted">No updates yet.</p>`; return; }
    box.innerHTML = posts.slice(0, SHOW_FIRST).map(postHTML).join("");
    if (posts.length > SHOW_FIRST) {
      const more = document.createElement("button");
      more.type = "button";
      more.className = "btn more";
      more.textContent = `Show older updates (${posts.length - SHOW_FIRST})`;
      more.onclick = () => { more.insertAdjacentHTML("beforebegin", posts.slice(SHOW_FIRST).map(postHTML).join("")); more.remove(); };
      box.after(more);
    }
  } catch (e) {
    box.innerHTML = `<p class="muted">Updates couldn't be loaded right now. Please try again later.</p>`;
  }
})();
