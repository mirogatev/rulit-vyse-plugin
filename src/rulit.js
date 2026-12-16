import * as cheerio from "cheerio";

const BASE = "https://www.rulit.me";
const USER_AGENT =
  process.env.USER_AGENT ||
  "RuLitVyseNovels/1.0 (personal reader integration)";

const cache = new Map();
const inFlight = new Map();

function clean(value) {
  return String(value ?? "").replace(/\s+/g, " ").trim();
}

function safeRuLitUrl(input) {
  try {
    const u = new URL(input, BASE);
    if (u.protocol !== "https:" || !["www.rulit.me", "rulit.me"].includes(u.hostname)) {
      return null;
    }
    u.hostname = "www.rulit.me";
    return u.href;
  } catch {
    return null;
  }
}

async function getHtml(input) {
  const url = safeRuLitUrl(input);
  if (!url) throw new Error("Невалиден адрес към RuLit.");

  const ttl = Number(process.env.CACHE_TTL || 300000);
  const old = cache.get(url);
  if (old && Date.now() - old.time < ttl) return old.html;
  if (inFlight.has(url)) return inFlight.get(url);

  const task = (async () => {
    const response = await fetch(url, {
      headers: {
        "User-Agent": USER_AGENT,
        "Accept": "text/html,application/xhtml+xml"
      },
      signal: AbortSignal.timeout(20000)
    });
    if (!response.ok) throw new Error(`RuLit върна HTTP ${response.status}.`);
    const html = await response.text();
    if (html.length > 12_000_000) throw new Error("Страницата е прекалено голяма.");
    cache.set(url, { html, time: Date.now() });
    return html;
  })();

  inFlight.set(url, task);
  try {
    return await task;
  } finally {
    inFlight.delete(url);
  }
}

function extractBookLinks($, htmlUrl) {
  const results = [];
  const seen = new Set();

  $("a[href]").each((_, el) => {
    const title = clean($(el).text());
    const href = safeRuLitUrl(new URL($(el).attr("href"), htmlUrl).href);
    if (!title || !href || seen.has(href)) return;

    const path = new URL(href).pathname;
    if (!/\/books\/.+-download-\d+\.html$/i.test(path)) return;

    seen.add(href);
    const card = $(el).closest("article, .book, .item, li, .row").first();
    const context = clean(card.length ? card.text() : $(el).parent().parent().text());
    const imageRaw = card.find("img").first().attr("src");
    const image = imageRaw ? safeRuLitUrl(new URL(imageRaw, htmlUrl).href) : null;
    const author = context.match(/Автор:\s*(.+?)(?=Серия:|Язык:|Год:|$)/i)?.[1];

    results.push({
      id: href,
      title,
      author: clean(author || ""),
      description: context.slice(0, 900),
      cover: image,
      url: href
    });
  });

  return results;
}

export async function searchBooks({ query = "", page = 1 } = {}) {
  const safePage = Math.max(1, Math.min(20, Number(page) || 1));
  const url = new URL(`/books/all/${safePage}/date`, BASE);
  const html = await getHtml(url.href);
  let books = extractBookLinks(cheerio.load(html), url.href);

  const q = clean(query).toLocaleLowerCase();
  if (q) {
    books = books.filter(b =>
      `${b.title} ${b.author} ${b.description}`.toLocaleLowerCase().includes(q)
    );
  }
  return { page: safePage, query: clean(query), books };
}

export async function getBook(input) {
  const url = safeRuLitUrl(input);
  if (!url || !/-download-\d+\.html$/i.test(new URL(url).pathname)) {
    throw new Error("Невалиден адрес на книга.");
  }

  const html = await getHtml(url);
  const $ = cheerio.load(html);
  const title = clean($("h1").first().text() || $("title").first().text()) || "Книга от RuLit";
  const description = clean(
    $('meta[name="description"]').attr("content") ||
    $('meta[property="og:description"]').attr("content") ||
    $(".description, .book-description").first().text()
  );
  const imageRaw =
    $('meta[property="og:image"]').attr("content") ||
    $("img").first().attr("src");
  const cover = imageRaw ? safeRuLitUrl(new URL(imageRaw, url).href) : null;

  const chapters = [];
  const seen = new Set();
  $("a[href]").each((_, el) => {
    const chapterTitle = clean($(el).text());
    const href = safeRuLitUrl(new URL($(el).attr("href"), url).href);
    if (!chapterTitle || !href || seen.has(href)) return;
    if (!/-read-\d+-\d+\.html$/i.test(new URL(href).pathname)) return;
    seen.add(href);
    chapters.push({ id: href, title: chapterTitle, url: href });
  });

  return {
    id: url,
    title,
    description,
    cover,
    url,
    chapters
  };
}

export async function getChapter(input) {
  const url = safeRuLitUrl(input);
  if (!url || !/-read-\d+-\d+\.html$/i.test(new URL(url).pathname)) {
    throw new Error("Невалиден адрес на глава.");
  }

  const html = await getHtml(url);
  const $ = cheerio.load(html);
  const title = clean(
    $("h1").first().text() ||
    $(".book-title, .chapter-title").first().text() ||
    $("title").first().text()
  ) || "Глава";

  const candidates = [
    "#content",
    ".content",
    ".book-content",
    ".chapter-content",
    ".text",
    "#book_text",
    ".book"
  ];

  let node = null;
  for (const selector of candidates) {
    const found = $(selector).filter((_, el) => clean($(el).text()).length > 250).first();
    if (found.length) { node = found; break; }
  }

  if (!node) {
    let best = null;
    $("article, main, div").each((_, el) => {
      const text = clean($(el).text());
      if (text.length > (best?.length || 250)) best = { el, length: text.length };
    });
    if (best) node = $(best.el);
  }

  if (!node || !clean(node.text())) {
    throw new Error("Не открих текста на главата. Възможно е RuLit да е променил страницата.");
  }

  node.find("script, style, nav, header, footer, form, button, .ads, .advert").remove();
  const paragraphs = node.find("p").map((_, p) => clean($(p).text())).get().filter(Boolean);
  const text = paragraphs.length > 0
    ? paragraphs.join("\n\n")
    : node.text().replace(/\r/g, "").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();

  return { id: url, title, text, url };
}

export function normalizeRuLitUrl(input) {
  return safeRuLitUrl(input);
}
