import { Router } from "express";
import { db } from "../db";
import { requireAdmin } from "../auth";

export const productsRouter = Router();

interface Product {
  id: number;
  name: string;
  description: string;
  price_cents: number;
  stock: number;
  image_url: string;
}

/**
 * @openapi
 * /api/products:
 *   get:
 *     summary: List all products
 *     tags: [Products]
 *     responses:
 *       200:
 *         description: List of products
 */
productsRouter.get("/", (_req, res) => {
  const products = db.prepare("SELECT * FROM products ORDER BY id").all() as Product[];
  res.json(products);
});

/**
 * @openapi
 * /api/products/{id}:
 *   get:
 *     summary: Get a single product
 *     tags: [Products]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: integer }
 *     responses:
 *       200: { description: Product found }
 *       404: { description: Product not found }
 */
productsRouter.get("/:id", (req, res) => {
  const product = db.prepare("SELECT * FROM products WHERE id = ?").get(req.params.id) as Product | undefined;
  if (!product) {
    res.status(404).json({ error: "Product not found" });
    return;
  }
  res.json(product);
});

/**
 * @openapi
 * /api/products:
 *   post:
 *     summary: Create a product (admin only)
 *     tags: [Products]
 *     security: [{ bearerAuth: [] }]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [name, price_cents]
 *             properties:
 *               name: { type: string }
 *               description: { type: string }
 *               price_cents: { type: integer }
 *               stock: { type: integer }
 *               image_url: { type: string }
 *     responses:
 *       201: { description: Product created }
 *       401: { description: Unauthorized }
 */
productsRouter.post("/", requireAdmin, (req, res) => {
  const { name, description = "", price_cents, stock = 0, image_url = "" } = req.body ?? {};
  if (typeof name !== "string" || !name.trim() || typeof price_cents !== "number" || price_cents < 0) {
    res.status(400).json({ error: "name (string) and price_cents (non-negative number) are required" });
    return;
  }
  const result = db
    .prepare("INSERT INTO products (name, description, price_cents, stock, image_url) VALUES (?, ?, ?, ?, ?)")
    .run(name.trim(), description, price_cents, stock, image_url);
  const product = db.prepare("SELECT * FROM products WHERE id = ?").get(result.lastInsertRowid);
  res.status(201).json(product);
});

/**
 * @openapi
 * /api/products/{id}:
 *   put:
 *     summary: Update a product (admin only)
 *     tags: [Products]
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: integer }
 *     responses:
 *       200: { description: Product updated }
 *       404: { description: Product not found }
 */
productsRouter.put("/:id", requireAdmin, (req, res) => {
  const existing = db.prepare("SELECT * FROM products WHERE id = ?").get(req.params.id) as Product | undefined;
  if (!existing) {
    res.status(404).json({ error: "Product not found" });
    return;
  }
  const { name, description, price_cents, stock, image_url } = req.body ?? {};
  const updated: Product = {
    id: existing.id,
    name: typeof name === "string" && name.trim() ? name.trim() : existing.name,
    description: typeof description === "string" ? description : existing.description,
    price_cents: typeof price_cents === "number" && price_cents >= 0 ? price_cents : existing.price_cents,
    stock: typeof stock === "number" && stock >= 0 ? stock : existing.stock,
    image_url: typeof image_url === "string" ? image_url : existing.image_url,
  };
  db.prepare(
    "UPDATE products SET name = ?, description = ?, price_cents = ?, stock = ?, image_url = ? WHERE id = ?"
  ).run(updated.name, updated.description, updated.price_cents, updated.stock, updated.image_url, updated.id);
  res.json(updated);
});
