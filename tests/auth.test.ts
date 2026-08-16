import path from "path";
import fs from "fs";
import request from "supertest";

const TEST_DB = path.join(__dirname, "test-auth.sqlite");
process.env.DB_PATH = TEST_DB;
process.env.JWT_SECRET = "test-secret";
process.env.ADMIN_USERNAME = "admin";
process.env.ADMIN_PASSWORD = "supersecret";

import { app } from "../src/app";
import { db } from "../src/db";

afterAll(() => {
  db.close();
  if (fs.existsSync(TEST_DB)) fs.unlinkSync(TEST_DB);
  for (const ext of ["-wal", "-shm"]) {
    if (fs.existsSync(TEST_DB + ext)) fs.unlinkSync(TEST_DB + ext);
  }
});

describe("admin auth", () => {
  it("rejects product creation with no token", async () => {
    const res = await request(app).post("/api/products").send({ name: "X", price_cents: 100 });
    expect(res.status).toBe(401);
  });

  it("rejects product creation with an invalid token", async () => {
    const res = await request(app)
      .post("/api/products")
      .set("Authorization", "Bearer not-a-real-token")
      .send({ name: "X", price_cents: 100 });
    expect(res.status).toBe(401);
  });

  it("rejects login with wrong credentials", async () => {
    const res = await request(app).post("/api/auth/login").send({ username: "admin", password: "wrong" });
    expect(res.status).toBe(401);
  });

  it("logs in and allows product creation with the returned token", async () => {
    const login = await request(app)
      .post("/api/auth/login")
      .send({ username: "admin", password: "supersecret" });
    expect(login.status).toBe(200);
    expect(login.body.token).toBeDefined();

    const created = await request(app)
      .post("/api/products")
      .set("Authorization", `Bearer ${login.body.token}`)
      .send({ name: "Admin Product", price_cents: 500 });
    expect(created.status).toBe(201);
    expect(created.body.name).toBe("Admin Product");
  });
});
