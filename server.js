const express = require("express");
const Database = require("better-sqlite3");
const path = require("path");

// ── Database ──────────────────────────────────────────────────────────────────
const db = new Database(path.join(__dirname, "biblioteca.db"));
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

// ── Tables ────────────────────────────────────────────────────────────────────
db.exec(`
  CREATE TABLE IF NOT EXISTS authors (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    name        TEXT    NOT NULL,
    nationality TEXT,
    birth_year  INTEGER,
    bio         TEXT
  );

  CREATE TABLE IF NOT EXISTS books (
    id        INTEGER PRIMARY KEY AUTOINCREMENT,
    title     TEXT    NOT NULL,
    author_id INTEGER NOT NULL REFERENCES authors(id),
    genre     TEXT,
    year      INTEGER,
    available INTEGER NOT NULL DEFAULT 1
  );

  CREATE TABLE IF NOT EXISTS users (
    id    INTEGER PRIMARY KEY AUTOINCREMENT,
    name  TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    role  TEXT NOT NULL DEFAULT 'member'
  );

  CREATE TABLE IF NOT EXISTS quotes (
    id        INTEGER PRIMARY KEY AUTOINCREMENT,
    text      TEXT    NOT NULL,
    author_id INTEGER NOT NULL REFERENCES authors(id),
    book_id   INTEGER REFERENCES books(id),
    likes     INTEGER NOT NULL DEFAULT 0
  );
`);

// ── Seed ──────────────────────────────────────────────────────────────────────
const alreadySeeded = db.prepare("SELECT COUNT(*) as c FROM authors").get().c > 0;

if (!alreadySeeded) {
  const seedAll = db.transaction(() => {
    const addAuthor = db.prepare("INSERT INTO authors (name, nationality, birth_year, bio) VALUES (?, ?, ?, ?)");
    const addBook   = db.prepare("INSERT INTO books (title, author_id, genre, year, available) VALUES (?, ?, ?, ?, ?)");
    const addUser   = db.prepare("INSERT INTO users (name, email, role) VALUES (?, ?, ?)");
    const addQuote  = db.prepare("INSERT INTO quotes (text, author_id, book_id, likes) VALUES (?, ?, ?, ?)");

    const borges   = addAuthor.run("Jorge Luis Borges",  "Argentine", 1899, "Poet, essayist and short-story writer.");
    const woolf    = addAuthor.run("Virginia Woolf",     "British",   1882, "Modernist author. Pioneer of stream-of-consciousness.");
    const kafka    = addAuthor.run("Franz Kafka",        "Czech",     1883, "Known for surrealist and existential themes.");
    const cortazar = addAuthor.run("Julio Cortázar",     "Argentine", 1914, "Blurred the boundary between reality and fantasy.");

    const ficciones = addBook.run("Ficciones",  borges.lastInsertRowid,   "Fiction",              1944, 1);
    const waves     = addBook.run("The Waves",  woolf.lastInsertRowid,    "Modernist",            1931, 1);
    const trial     = addBook.run("The Trial",  kafka.lastInsertRowid,    "Existential fiction",  1925, 0);
    const rayuela   = addBook.run("Rayuela",    cortazar.lastInsertRowid, "Experimental fiction", 1963, 1);

    addUser.run("Ana Martínez",  "ana@biblioteca.com",    "librarian");
    addUser.run("Carlos López",  "carlos@biblioteca.com", "member");
    addUser.run("Sofía Ruiz",    "sofia@biblioteca.com",  "member");
    addUser.run("Admin Root",    "admin@biblioteca.com",  "admin");

    addQuote.run("El tiempo que nos queda es siempre menos del que creemos.",                             borges.lastInsertRowid,   ficciones.lastInsertRowid, 42);
    addQuote.run("You cannot find peace by avoiding life.",                                               woolf.lastInsertRowid,    waves.lastInsertRowid,     58);
    addQuote.run("Someone must have slandered Josef K., for one morning, without having done anything wrong, he was arrested.", kafka.lastInsertRowid, trial.lastInsertRowid, 74);
    addQuote.run("Andábamos sin buscarnos pero sabiendo que andábamos para encontrarnos.",                cortazar.lastInsertRowid, rayuela.lastInsertRowid,   99);
  });

  seedAll();
  console.log("[db] Seed complete.");
}

// ── Express ───────────────────────────────────────────────────────────────────
const app = express();
app.use(express.json());

app.get("/api/authors", (req, res) => {
  const data = db.prepare("SELECT id, name FROM authors ORDER BY name").all();
  res.json({ data });
});

app.get("/api/books", (req, res) => {
  const data = db.prepare("SELECT id, title AS name FROM books ORDER BY title").all();
  res.json({ data });
});

app.get("/api/users/:id", (req, res) => {
  const user = db.prepare("SELECT id, name FROM users WHERE id = ?").get(req.params.id);
  if (!user) return res.status(404).json({ error: "User not found" });
  res.json({ data: user });
});

app.get("/api/quotes", (req, res) => {
  const data = db.prepare("SELECT id, text AS name FROM quotes ORDER BY likes DESC").all();
  res.json({ data });
});

// ── Start ─────────────────────────────────────────────────────────────────────
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`  http://localhost:${PORT}/api/authors`);
  console.log(`  http://localhost:${PORT}/api/books`);
  console.log(`  http://localhost:${PORT}/api/users`);
  console.log(`  http://localhost:${PORT}/api/quotes`);
});
