import { Router } from "express";
import { db } from "../db";
import { requireAdmin } from "../auth";

export const ordersRouter = Router();

interface Product {
  id: number;
  name: string;
  price_cents: number;
  stock: number;
}

interface CartItemInput {
  product_id: number;
  quantity: number;
}

export class OrderError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "OrderError";
  }
}

/** Validates stock, creates the order + order_items atomically, decrements stock. Throws OrderError on bad input. */
export function createOrder(customerName: string, customerEmail: string, items: CartItemInput[]) {
  if (!customerName?.trim() || !customerEmail?.trim()) {
    throw new OrderError("customer_name and customer_email are required");
  }
  if (!Array.isArray(items) || items.length === 0) {
    throw new OrderError("items must be a non-empty array");
  }

  const getProduct = db.prepare("SELECT * FROM products WHERE id = ?");
  const decrementStock = db.prepare("UPDATE products SET stock = stock - ? WHERE id = ?");
  const insertOrder = db.prepare(
    "INSERT INTO orders (customer_name, customer_email, total_cents) VALUES (?, ?, ?)"
  );
  const insertItem = db.prepare(
    "INSERT INTO order_items (order_id, product_id, quantity, unit_price_cents) VALUES (?, ?, ?, ?)"
  );

  const run = db.transaction(() => {
    let totalCents = 0;
    const resolvedItems: { product: Product; quantity: number }[] = [];

    for (const item of items) {
      if (!item || typeof item.product_id !== "number" || typeof item.quantity !== "number" || item.quantity <= 0) {
        throw new OrderError("each item needs a valid product_id and a positive quantity");
      }
      const product = getProduct.get(item.product_id) as Product | undefined;
      if (!product) {
        throw new OrderError(`product ${item.product_id} not found`);
      }
      if (product.stock < item.quantity) {
        throw new OrderError(`insufficient stock for product ${product.id} (${product.name})`);
      }
      totalCents += product.price_cents * item.quantity;
      resolvedItems.push({ product, quantity: item.quantity });
    }

    const orderResult = insertOrder.run(customerName.trim(), customerEmail.trim(), totalCents);
    const orderId = orderResult.lastInsertRowid;

    for (const { product, quantity } of resolvedItems) {
      insertItem.run(orderId, product.id, quantity, product.price_cents);
      decrementStock.run(quantity, product.id);
    }

    return { orderId, totalCents };
  });

  return run();
}

/**
 * @openapi
 * /api/orders:
 *   post:
 *     summary: Place an order
 *     tags: [Orders]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [customer_name, customer_email, items]
 *             properties:
 *               customer_name: { type: string }
 *               customer_email: { type: string }
 *               items:
 *                 type: array
 *                 items:
 *                   type: object
 *                   properties:
 *                     product_id: { type: integer }
 *                     quantity: { type: integer }
 *     responses:
 *       201: { description: Order created }
 *       400: { description: Validation error (bad input or insufficient stock) }
 */
ordersRouter.post("/", (req, res) => {
  const { customer_name, customer_email, items } = req.body ?? {};
  try {
    const { orderId, totalCents } = createOrder(customer_name, customer_email, items);
    res.status(201).json({ order_id: orderId, total_cents: totalCents });
  } catch (err) {
    if (err instanceof OrderError) {
      res.status(400).json({ error: err.message });
      return;
    }
    throw err;
  }
});

/**
 * @openapi
 * /api/orders:
 *   get:
 *     summary: List all orders (admin only)
 *     tags: [Orders]
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200: { description: List of orders }
 */
ordersRouter.get("/", requireAdmin, (_req, res) => {
  const orders = db.prepare("SELECT * FROM orders ORDER BY id DESC").all();
  res.json(orders);
});
