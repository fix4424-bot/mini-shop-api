import path from "path";
import fs from "fs";

const TEST_DB = path.join(__dirname, "test-orders.sqlite");
process.env.DB_PATH = TEST_DB;
process.env.JWT_SECRET = "test-secret";

import { db, initSchema } from "../src/db";
import { createOrder, OrderError } from "../src/routes/orders";

beforeEach(() => {
  initSchema();
  db.exec("DELETE FROM order_items; DELETE FROM orders; DELETE FROM products;");
  db.prepare(
    "INSERT INTO products (id, name, description, price_cents, stock, image_url) VALUES (1, 'Widget', '', 1000, 5, '')"
  ).run();
});

afterAll(() => {
  db.close();
  if (fs.existsSync(TEST_DB)) fs.unlinkSync(TEST_DB);
  for (const ext of ["-wal", "-shm"]) {
    if (fs.existsSync(TEST_DB + ext)) fs.unlinkSync(TEST_DB + ext);
  }
});

describe("createOrder", () => {
  it("creates an order and decrements stock", () => {
    const { orderId, totalCents } = createOrder("Alice", "alice@example.com", [
      { product_id: 1, quantity: 2 },
    ]);
    expect(orderId).toBeDefined();
    expect(totalCents).toBe(2000);

    const product = db.prepare("SELECT stock FROM products WHERE id = 1").get() as { stock: number };
    expect(product.stock).toBe(3);
  });

  it("rejects an order that exceeds available stock", () => {
    expect(() => createOrder("Bob", "bob@example.com", [{ product_id: 1, quantity: 999 }])).toThrow(
      OrderError
    );

    const product = db.prepare("SELECT stock FROM products WHERE id = 1").get() as { stock: number };
    expect(product.stock).toBe(5);
  });

  it("rejects an order referencing a non-existent product", () => {
    expect(() => createOrder("Carol", "carol@example.com", [{ product_id: 999, quantity: 1 }])).toThrow(
      OrderError
    );
  });

  it("rejects an order with missing customer info", () => {
    expect(() => createOrder("", "carol@example.com", [{ product_id: 1, quantity: 1 }])).toThrow(
      OrderError
    );
  });

  it("rejects an order with an empty items array", () => {
    expect(() => createOrder("Dave", "dave@example.com", [])).toThrow(OrderError);
  });

  it("does not partially apply stock changes when one item in a multi-item order fails", () => {
    db.prepare(
      "INSERT INTO products (id, name, description, price_cents, stock, image_url) VALUES (2, 'Gadget', '', 500, 1, '')"
    ).run();

    expect(() =>
      createOrder("Eve", "eve@example.com", [
        { product_id: 1, quantity: 1 },
        { product_id: 2, quantity: 999 },
      ])
    ).toThrow(OrderError);

    const widget = db.prepare("SELECT stock FROM products WHERE id = 1").get() as { stock: number };
    expect(widget.stock).toBe(5);
  });
});
