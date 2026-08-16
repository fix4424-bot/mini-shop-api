import Database from "better-sqlite3";
import path from "path";

const DB_PATH = process.env.DB_PATH || path.join(__dirname, "..", "shop.sqlite");

export const db = new Database(DB_PATH);
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

export function initSchema(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      price_cents INTEGER NOT NULL CHECK (price_cents >= 0),
      stock INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
      image_url TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      customer_name TEXT NOT NULL,
      customer_email TEXT NOT NULL,
      total_cents INTEGER NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS order_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      product_id INTEGER NOT NULL REFERENCES products(id),
      quantity INTEGER NOT NULL CHECK (quantity > 0),
      unit_price_cents INTEGER NOT NULL
    );
  `);
}

export function seedIfEmpty(): void {
  const { count } = db.prepare("SELECT COUNT(*) AS count FROM products").get() as { count: number };
  if (count > 0) return;

  const insert = db.prepare(
    `INSERT INTO products (name, description, price_cents, stock, image_url) VALUES (?, ?, ?, ?, ?)`
  );
  const demoProducts: [string, string, number, number, string][] = [
    ["Механічна клавіатура", "Клавіатура з гарячою заміною свічів, RGB-підсвітка", 249900, 15, "https://picsum.photos/seed/keyboard/400/300"],
    ["Бездротова миша", "Ергономічна миша, до 4000 DPI, безшумні кліки", 89900, 30, "https://picsum.photos/seed/mouse/400/300"],
    ["Монітор 27\" 144Hz", "IPS-панель, 1ms, підтримка G-Sync/FreeSync", 899900, 8, "https://picsum.photos/seed/monitor/400/300"],
    ["USB-C хаб", "7-в-1: HDMI, USB 3.0, картрідер, PD зарядка", 129900, 25, "https://picsum.photos/seed/hub/400/300"],
    ["Навушники з шумозаглушенням", "Bluetooth 5.3, 30 год автономності", 349900, 12, "https://picsum.photos/seed/headphones/400/300"],
    ["Веб-камера 1080p", "Автофокус, вбудований мікрофон, кріплення на монітор", 79900, 20, "https://picsum.photos/seed/webcam/400/300"],
  ];
  const insertMany = db.transaction((rows: typeof demoProducts) => {
    for (const row of rows) insert.run(...row);
  });
  insertMany(demoProducts);
}
