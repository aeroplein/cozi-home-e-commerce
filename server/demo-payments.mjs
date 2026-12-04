import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { database } from "./database.mjs";
import { ApiError } from "./validation.mjs";

const day = 86_400_000;
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const scenarios = ["routine", "unusual"];

export async function openDemoPayments(backend, key) {
  if (!/^[A-Za-z0-9_-]{43,128}$/.test(key ?? ""))
    throw Error("Demo payments require a dedicated server key.");
  const db = database(backend);
  await db.run(`CREATE TABLE IF NOT EXISTS demo_payments (
    id TEXT PRIMARY KEY, owner TEXT NOT NULL, attempt TEXT NOT NULL,
    cart_version INTEGER NOT NULL, amount INTEGER NOT NULL, scenario TEXT NOT NULL,
    created INTEGER NOT NULL, state TEXT NOT NULL DEFAULT 'pending',
    lease TEXT, lease_until INTEGER, tries INTEGER NOT NULL DEFAULT 0,
    score REAL, model_version TEXT, UNIQUE(owner, attempt)
  )`);
  const prune = () => db.run("DELETE FROM demo_payments WHERE created <= ?", Date.now() - day);
  const ownerKey = (owner) => createHmac("sha256", key).update(owner).digest("hex");
  const publicResult = (row) => ({
    id: row.id, amountInKurus: row.amount, state: row.state === "running" ? "pending" : row.state,
    score: row.score, modelVersion: row.model_version,
  });
  function requireWorker(req) {
    const actual = Buffer.from(req.get("authorization") || "");
    const expected = Buffer.from(`Bearer ${key}`);
    if (actual.length !== expected.length || !timingSafeEqual(actual, expected))
      throw new ApiError(401, "UNAUTHORIZED", "Yetki gerekli.");
  }
  return {
    close: () => db.close(),
    install(app, { store, guestHash, rateLimit, asyncRoute }) {
      app.post("/api/demo-payments", rateLimit(10, 60_000), asyncRoute(async (req, res) => {
        const guest = await guestHash(req);
        if (!guest) throw new ApiError(401, "GUEST_REQUIRED", "Misafir oturumu gerekli.");
        const { attempt, cartVersion, scenario, expectedAmount } = req.body;
        if (Object.keys(req.body).length !== 4 || typeof attempt !== "string" ||
            !uuid.test(attempt) || !Number.isSafeInteger(cartVersion) ||
            cartVersion < 1 || !scenarios.includes(scenario) ||
            !Number.isSafeInteger(expectedAmount) || expectedAmount < 1)
          throw new ApiError(400, "INVALID_DEMO", "Geçersiz demo isteği.");
        const owner = ownerKey(guest);
        const row = await db.transaction(async () => {
          await prune();
          const existing = await db.get("SELECT * FROM demo_payments WHERE owner=? AND attempt=?", owner, attempt);
          if (existing) {
            if (existing.cart_version !== cartVersion || existing.scenario !== scenario || existing.amount !== expectedAmount)
              throw new ApiError(409, "DEMO_CONFLICT", "Demo girişimi değişti.");
            return existing;
          }
          const cart = await store.cart(guest);
          if (cart.version !== cartVersion || cart.totalInKurus !== expectedAmount || !cart.items.length ||
              cart.items.some((item) => item.availability !== "available"))
            throw new ApiError(409, "DEMO_CART_CHANGED", "Sepet değişti. Sepete dönüp tekrar deneyin.");
          const counts = await db.get(`SELECT COUNT(*) AS total,
            SUM(CASE WHEN owner=? THEN 1 ELSE 0 END) AS own FROM demo_payments`, owner);
          if (counts.total >= 500 || counts.own >= 10)
            throw new ApiError(429, "DEMO_LIMIT", "Demo işlem sınırına ulaşıldı.");
          const id = randomUUID();
          await db.run(`INSERT INTO demo_payments (id,owner,attempt,cart_version,amount,scenario,created)
            VALUES (?,?,?,?,?,?,?)`, id, owner, attempt, cartVersion, cart.totalInKurus, scenario, Date.now());
          return db.get("SELECT * FROM demo_payments WHERE id=?", id);
        });
        res.status(202).json(publicResult(row));
      }));
      app.get("/api/demo-payments/:id", rateLimit(30, 60_000), asyncRoute(async (req, res) => {
        const guest = await guestHash(req);
        const row = guest && uuid.test(req.params.id) && await db.get(
          "SELECT * FROM demo_payments WHERE id=? AND owner=? AND created>?",
          req.params.id, ownerKey(guest), Date.now() - day,
        );
        if (!row) throw new ApiError(404, "NOT_FOUND", "Demo işlemi bulunamadı.");
        res.json(publicResult(row));
      }));
      app.post("/api/internal/demo-payments/claim", rateLimit(30, 60_000), asyncRoute(async (req, res) => {
        requireWorker(req);
        const jobs = await db.transaction(async () => {
          await prune();
          const now = Date.now();
          await db.run(`UPDATE demo_payments SET state=CASE WHEN tries>=2 THEN 'failed' ELSE 'pending' END,
            lease=NULL, lease_until=NULL WHERE state='running' AND lease_until<=?`, now);
          const rows = await db.all("SELECT id,amount,scenario,created FROM demo_payments WHERE state='pending' ORDER BY created,id LIMIT 20");
          const lease = randomUUID();
          for (const row of rows) await db.run(
            "UPDATE demo_payments SET state='running', lease=?, lease_until=?, tries=tries+1 WHERE id=?",
            lease, now + 10 * 60_000, row.id,
          );
          return rows.map((row) => ({ ...row, lease }));
        });
        res.json({ jobs });
      }));
      app.post("/api/internal/demo-payments/:id/result", rateLimit(60, 60_000), asyncRoute(async (req, res) => {
        requireWorker(req);
        const { lease, score, modelVersion } = req.body;
        if (typeof lease !== "string" || !uuid.test(lease) ||
            !(score === null || (Number.isFinite(score) && score >= 0 && score <= 1 &&
              typeof modelVersion === "string" && /^[a-zA-Z0-9.-]{1,80}$/.test(modelVersion))))
          throw new ApiError(400, "INVALID_DEMO_RESULT", "Geçersiz demo sonucu.");
        const result = await db.run(
          `UPDATE demo_payments SET score=?, model_version=?, lease=NULL, lease_until=NULL,
            state=CASE WHEN ? IS NOT NULL THEN 'scored' WHEN tries>=2 THEN 'failed' ELSE 'pending' END
            WHERE id=? AND lease=? AND state='running' AND lease_until>? AND created>?`,
          score, score === null ? null : modelVersion, score, req.params.id, lease, Date.now(), Date.now() - day,
        );
        if (!result.changes) throw new ApiError(409, "DEMO_LEASE_EXPIRED", "Demo iş süresi doldu.");
        res.json({ ok: true });
      }));
    },
  };
}
