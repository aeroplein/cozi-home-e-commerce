import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { database, renameColumn } from "./database.mjs";
import { ApiError } from "./validation.mjs";

const day = 86_400_000;
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const scenarios = ["routine", "unusual", "compare"];
const comparisonKeys = ["routine", "local", "unusual", "frictionless", "longGap", "oneRecent"];
const isScore = (value) => Number.isFinite(value) && value >= 0 && value <= 1;

function validComparison(comparison, score) {
  return comparison !== null && typeof comparison === "object" &&
    Object.keys(comparison).length === comparisonKeys.length &&
    comparisonKeys.every((k) => Object.hasOwn(comparison, k) && isScore(comparison[k])) &&
    comparison.unusual === score;
}

export async function openDemoPayments(backend, key) {
  if (!/^[A-Za-z0-9_-]{43,128}$/.test(key ?? ""))
    throw Error("Demo payments require a dedicated server key.");
  const db = database(backend);
  await db.run(`CREATE TABLE IF NOT EXISTS demo_payments (
    id TEXT PRIMARY KEY, owner TEXT NOT NULL, attempt TEXT NOT NULL,
    cart_version INTEGER NOT NULL, amount_kurus INTEGER NOT NULL, scenario TEXT NOT NULL,
    created_at INTEGER NOT NULL, state TEXT NOT NULL DEFAULT 'pending',
    lease TEXT, lease_until INTEGER, tries INTEGER NOT NULL DEFAULT 0,
    score REAL, model_version TEXT, UNIQUE(owner, attempt)
  )`);
  // Keep existing payment queues compatible. The unusual score lives on the payment.
  await db.run(`CREATE TABLE IF NOT EXISTS demo_comparisons (
    payment_id TEXT PRIMARY KEY REFERENCES demo_payments(id) ON DELETE CASCADE,
    routine_score REAL NOT NULL, local_score REAL NOT NULL
  )`);
  // Older comparisons have no matched controls. Never fill unmeasured scores with zero.
  await db.run(`CREATE TABLE IF NOT EXISTS demo_controls (
    payment_id TEXT PRIMARY KEY REFERENCES demo_comparisons(payment_id) ON DELETE CASCADE,
    frictionless_score REAL NOT NULL, long_gap_score REAL NOT NULL,
    one_recent_score REAL NOT NULL
  )`);
  // Rename columns of queues created before these names.
  await db.transaction(async () => {
    for (const [table, from, to] of [
      ["demo_payments", "amount", "amount_kurus"],
      ["demo_payments", "created", "created_at"],
      ["demo_comparisons", "routine", "routine_score"],
      ["demo_controls", "frictionless", "frictionless_score"],
      ["demo_controls", "long_gap", "long_gap_score"],
      ["demo_controls", "one_recent", "one_recent_score"],
    ]) await renameColumn(db, table, from, to);
  });
  const withScores = `SELECT p.*, c.routine_score, c.local_score,
    x.frictionless_score, x.long_gap_score, x.one_recent_score
    FROM demo_payments p LEFT JOIN demo_comparisons c ON c.payment_id=p.id
    LEFT JOIN demo_controls x ON x.payment_id=p.id`;
  const prune = async () => {
    const cutoff = Date.now() - day;
    await db.run(`DELETE FROM demo_controls WHERE payment_id IN
      (SELECT id FROM demo_payments WHERE created_at <= ?)`, cutoff);
    await db.run(`DELETE FROM demo_comparisons WHERE payment_id IN
      (SELECT id FROM demo_payments WHERE created_at <= ?)`, cutoff);
    await db.run("DELETE FROM demo_payments WHERE created_at <= ?", cutoff);
  };
  const ownerKey = (owner) => createHmac("sha256", key).update(owner).digest("hex");
  const publicResult = (row) => ({
    id: row.id, amountInKurus: row.amount_kurus, state: row.state === "running" ? "pending" : row.state,
    score: row.score, modelVersion: row.model_version,
    ...(row.routine_score != null && {
      comparison: {
        routine: row.routine_score, local: row.local_score, unusual: row.score,
        ...(row.frictionless_score != null && {
          frictionless: row.frictionless_score, longGap: row.long_gap_score,
          oneRecent: row.one_recent_score,
        }),
      },
    }),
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
          const existing = await db.get(`${withScores} WHERE owner=? AND attempt=?`, owner, attempt);
          if (existing) {
            if (existing.cart_version !== cartVersion || existing.scenario !== scenario || existing.amount_kurus !== expectedAmount)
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
          await db.run(`INSERT INTO demo_payments (id,owner,attempt,cart_version,amount_kurus,scenario,created_at)
            VALUES (?,?,?,?,?,?,?)`, id, owner, attempt, cartVersion, cart.totalInKurus, scenario, Date.now());
          return db.get("SELECT * FROM demo_payments WHERE id=?", id);
        });
        res.status(202).json(publicResult(row));
      }));
      app.get("/api/demo-payments/:id", rateLimit(30, 60_000), asyncRoute(async (req, res) => {
        const guest = await guestHash(req);
        const row = guest && uuid.test(req.params.id) && await db.get(
          `${withScores} WHERE id=? AND owner=? AND created_at>?`,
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
          const rows = await db.all(`SELECT id, amount_kurus AS amount, scenario, created_at AS created
            FROM demo_payments WHERE state='pending' ORDER BY created_at,id LIMIT 20`);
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
        const { lease, score, modelVersion, comparison } = req.body;
        if (typeof lease !== "string" || !uuid.test(lease) ||
            (comparison !== undefined && !validComparison(comparison, score)) ||
            !(score === null || (isScore(score) &&
              typeof modelVersion === "string" && /^[a-zA-Z0-9.-]{1,80}$/.test(modelVersion))))
          throw new ApiError(400, "INVALID_DEMO_RESULT", "Geçersiz demo sonucu.");
        await db.transaction(async () => {
          const now = Date.now();
          const row = await db.get(
            `UPDATE demo_payments SET score=?, model_version=?, lease=NULL, lease_until=NULL,
              state=CASE WHEN ? IS NOT NULL THEN 'scored' WHEN tries>=2 THEN 'failed' ELSE 'pending' END
              WHERE id=? AND lease=? AND state='running' AND lease_until>? AND created_at>?
              RETURNING scenario`,
            score, score === null ? null : modelVersion, score, req.params.id, lease, now, now - day,
          );
          if (!row) throw new ApiError(409, "DEMO_LEASE_EXPIRED", "Demo iş süresi doldu.");
          if (score !== null && (row.scenario === "compare") !== (comparison !== undefined))
            throw new ApiError(400, "INVALID_DEMO_RESULT", "Geçersiz demo sonucu.");
          if (comparison) {
            await db.run(
              "INSERT INTO demo_comparisons (payment_id,routine_score,local_score) VALUES (?,?,?)",
              req.params.id, comparison.routine, comparison.local,
            );
            await db.run(
              "INSERT INTO demo_controls (payment_id,frictionless_score,long_gap_score,one_recent_score) VALUES (?,?,?,?)",
              req.params.id, comparison.frictionless, comparison.longGap, comparison.oneRecent,
            );
          }
        });
        res.json({ ok: true });
      }));
    },
  };
}
