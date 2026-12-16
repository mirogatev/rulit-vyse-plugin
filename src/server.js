import express from "express";
import cors from "cors";
import helmet from "helmet";
import {
  searchBooks,
  getBook,
  getChapter,
  normalizeRuLitUrl
} from "./rulit.js";

const app = express();
const PORT = Number(process.env.PORT || 7000);

app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
app.use(cors());
app.use(express.json({ limit: "64kb" }));

app.get("/", (_req, res) => {
  res.json({
    name: "RuLit Vyse Novels API",
    version: "1.0.0",
    status: "ok",
    endpoints: [
      "GET /api/catalog?search=име&page=1",
      "GET /api/book?url=https://www.rulit.me/books/...-download-ID.html",
      "GET /api/chapter?url=https://www.rulit.me/books/...-read-ID-N.html"
    ]
  });
});

app.get("/health", (_req, res) => res.json({ ok: true }));

app.get("/api/catalog", async (req, res) => {
  try {
    const result = await searchBooks({
      query: String(req.query.search || ""),
      page: req.query.page
    });
    res.json(result);
  } catch (error) {
    res.status(502).json({ error: error.message || "Грешка при зареждане на каталога." });
  }
});

app.get("/api/book", async (req, res) => {
  try {
    const url = normalizeRuLitUrl(String(req.query.url || ""));
    if (!url) return res.status(400).json({ error: "Подай валиден RuLit URL." });
    res.json(await getBook(url));
  } catch (error) {
    res.status(502).json({ error: error.message || "Грешка при зареждане на книгата." });
  }
});

app.get("/api/chapter", async (req, res) => {
  try {
    const url = normalizeRuLitUrl(String(req.query.url || ""));
    if (!url) return res.status(400).json({ error: "Подай валиден RuLit URL." });
    res.json(await getChapter(url));
  } catch (error) {
    res.status(502).json({ error: error.message || "Грешка при зареждане на главата." });
  }
});

app.use((_req, res) => res.status(404).json({ error: "Няма такъв API адрес." }));

app.listen(PORT, "0.0.0.0", () => {
  console.log(`RuLit Vyse Novels API слуша на порт ${PORT}`);
});
