const express = require("express");
const crypto = require("crypto");
const QRCode = require("qrcode");

const sha256 = (s) => crypto.createHash("sha256").update(s).digest("hex");
const ADDR = /^0x[a-fA-F0-9]{40}$/;
const PEPPER = process.env.QR_PEPPER || "dev-pepper";
const CONTRACT = process.env.CONTRACT_ADDRESS || "0x5FbDB2315678afecb367f032d93F642f64180aa3";
const ADMIN_KEY = process.env.ADMIN_KEY || "demo-admin-key";
const ZERO = "0".repeat(64);
const fmt = (n) => Number(n).toFixed(6);

module.exports = function (pool) {
  const r = express.Router();

  const adminOnly = (req, res, next) =>
    req.headers["x-admin-key"] === ADMIN_KEY
      ? next()
      : res.status(403).json({ error: "forbidden" });

  async function withTx(fn) {
    const c = await pool.connect();
    try {
      await c.query("BEGIN");
      const out = await fn(c);
      await c.query("COMMIT");
      return out;
    } catch (e) {
      await c.query("ROLLBACK");
      throw e;
    } finally {
      c.release();
    }
  }

  async function addEntry(c, wallet, type, amount, note = null) {
    await c.query("SELECT pg_advisory_xact_lock(7001)");
    const last = await c.query(
      "SELECT entry_hash FROM credit_ledger ORDER BY id DESC LIMIT 1"
    );
    const prev = last.rows[0]?.entry_hash ?? ZERO;
    const nonce = crypto.randomBytes(16).toString("hex");
    const ts = new Date().toISOString();
    const hash = sha256([prev, wallet, type, fmt(amount), nonce, ts].join("|"));
    await c.query(
      `INSERT INTO credit_ledger(wallet,type,amount,note,nonce,prev_hash,entry_hash,ts)
       VALUES($1,$2,$3,$4,$5,$6,$7,$8)`,
      [wallet, type, amount, note, nonce, prev, hash, ts]
    );
    return hash;
  }

  async function balanceOf(c, wallet) {
    const q = await c.query(
      `SELECT COALESCE(SUM(CASE WHEN type='SPEND' THEN -amount ELSE amount END),0) AS bal
       FROM credit_ledger WHERE wallet=$1`,
      [wallet]
    );
    return Number(q.rows[0].bal);
  }

  // ---------- CREDITS ----------
  r.post("/credits/buy", async (req, res) => {
    try {
      const wallet = String(req.body.wallet || "").toLowerCase();
      const amount = Number(req.body.amount);
      if (!ADDR.test(wallet) || !(amount > 0 && amount <= 100)) {
        return res.status(400).json({ error: "bad input" });
      }
      const receipt = await withTx((c) => addEntry(c, wallet, "BUY", amount, "demo purchase"));
      res.json({ ok: true, receipt, label: "Demo Credits (simulated)" });
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });

  r.get("/credits/balance/:wallet", async (req, res) => {
    const w = String(req.params.wallet || "").toLowerCase();
    if (!ADDR.test(w)) return res.status(400).json({ error: "bad wallet" });
    const c = await pool.connect();
    try {
      res.json({ balance: await balanceOf(c, w) });
    } catch (e) {
      res.status(500).json({ error: e.message });
    } finally {
      c.release();
    }
  });

  r.post("/credits/spend", async (req, res) => {
    try {
      const wallet = String(req.body.wallet || "").toLowerCase();
      const cost = Number(req.body.cost);
      if (!ADDR.test(wallet) || !(cost > 0)) {
        return res.status(400).json({ error: "bad input" });
      }
      const out = await withTx(async (c) => {
        await c.query("SELECT pg_advisory_xact_lock(7002)");
        if ((await balanceOf(c, wallet)) < cost) return null;
        return addEntry(c, wallet, "SPEND", cost, "QR generation");
      });
      if (!out) return res.status(402).json({ error: "insufficient credits" });
      res.json({ ok: true, receipt: out });
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });

  r.post("/credits/refund", async (req, res) => {
    try {
      const wallet = String(req.body.wallet || "").toLowerCase();
      const spendReceipt = String(req.body.spendReceipt || "");
      if (!ADDR.test(wallet) || !/^[a-f0-9]{64}$/i.test(spendReceipt)) {
        return res.status(400).json({ error: "bad input" });
      }
      const h = await withTx(async (c) => {
        await c.query("SELECT pg_advisory_xact_lock(7002)");
        const used = await c.query(
          "SELECT 1 FROM receipt_use WHERE receipt=$1",
          [spendReceipt]
        );
        if (used.rowCount) return null;
        const s = await c.query(
          "SELECT amount FROM credit_ledger WHERE entry_hash=$1 AND wallet=$2 AND type='SPEND'",
          [spendReceipt, wallet]
        );
        const done = await c.query(
          "SELECT 1 FROM credit_ledger WHERE type='REFUND' AND note=$1",
          ["refund:" + spendReceipt]
        );
        if (!s.rowCount || done.rowCount) return null;
        return addEntry(c, wallet, "REFUND", s.rows[0].amount, "refund:" + spendReceipt);
      });
      if (!h) return res.status(400).json({ error: "invalid or already refunded" });
      res.json({ ok: true, receipt: h });
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });

  r.get("/credits/ledger", adminOnly, async (_q, res) => {
    try {
      const q = await pool.query("SELECT * FROM credit_ledger ORDER BY id DESC LIMIT 200");
      const t = await pool.query(
        `SELECT COALESCE(SUM(CASE WHEN type='BUY' THEN amount END),0) AS bought,
                COALESCE(SUM(CASE WHEN type='SPEND' THEN amount END),0) AS spent
         FROM credit_ledger`
      );
      res.json({ rows: q.rows, totals: t.rows[0] });
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });

  r.get("/credits/verify-chain", adminOnly, async (_q, res) => {
    try {
      const q = await pool.query("SELECT * FROM credit_ledger ORDER BY id ASC");
      let prev = ZERO;
      for (const row of q.rows) {
        const h = sha256([prev, row.wallet, row.type, fmt(row.amount), row.nonce, row.ts].join("|"));
        if (row.prev_hash !== prev || row.entry_hash !== h) {
          return res.json({ valid: false, brokenAtId: row.id });
        }
        prev = row.entry_hash;
      }
      res.json({ valid: true, rows: q.rows.length });
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });

  // ---------- QR GENERATE ----------
  r.post("/qr/generate", async (req, res) => {
    try {
      const b = req.body || {};
      if (!b.serial || !b.name) {
        return res.status(400).json({ error: "serial,name required" });
      }
      const wallet = String(b.wallet || "").trim().toLowerCase();
      const manufacturedAt = b.manufacturedAt ? Number(b.manufacturedAt) : Math.floor(Date.now() / 1000);
      const expiryAt = b.expiryAt ? Number(b.expiryAt) : null;
      const manufacturer = b.manufacturer || "Manufacturer";
      const location = b.location || "";
      const token = crypto.randomBytes(9).toString("base64url");
      const tokenHash = sha256(token + PEPPER);

      await withTx(async (c) => {
        await c.query("SELECT pg_advisory_xact_lock(7002)");
        const rc = String(b.spendReceipt || "");
        const w = String(b.wallet || "").toLowerCase();
        if (!/^[a-f0-9]{64}$/i.test(rc) || !ADDR.test(w)) {
          throw Object.assign(new Error("payment required"), { status: 402 });
        }
        const paid = await c.query(
          `SELECT 1 FROM credit_ledger s
           WHERE s.entry_hash=$1 AND s.wallet=$2 AND s.type='SPEND' AND s.amount>=$3
             AND NOT EXISTS (SELECT 1 FROM credit_ledger r
                             WHERE r.type='REFUND' AND r.note=$4)
             AND NOT EXISTS (SELECT 1 FROM receipt_use u
                             WHERE u.receipt=$1)`,
          [rc, w, Number(process.env.QR_COST || 5), "refund:" + rc]
        );
        if (!paid.rowCount) {
          throw Object.assign(new Error("payment required"), { status: 402 });
        }

        const exists = await c.query("SELECT created_by FROM product WHERE serialnumber=$1", [b.serial]);
        const hasQr = await c.query("SELECT 1 FROM product_qr WHERE serialnumber=$1", [b.serial]);
        if (hasQr.rowCount && (exists.rows[0]?.created_by || "") !== w) {
          const err = new Error("serial already registered by another wallet");
          err.status = 403;
          throw err;
        }

        await c.query("INSERT INTO receipt_use(receipt,serialnumber) VALUES($1,$2)", [rc, b.serial]);

        const u = await c.query(
          `UPDATE product SET name=$2, brand=$3, description=$4, image=$5, manufacturer=$6,
             location=$7, manufactured_at=$8, expiry_at=$9, reg_tx_hash=$10, created_by=$11
           WHERE serialnumber=$1`,
          [
            b.serial, b.name, b.brand || null, b.description || null, b.image || null,
            manufacturer, location, manufacturedAt, expiryAt, b.txHash || null, w,
          ]
        );
        if (u.rowCount === 0) {
          await c.query(
            `INSERT INTO product(serialnumber,name,brand,description,image,manufacturer,
               location,manufactured_at,expiry_at,reg_tx_hash,created_by)
             VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
            [
              b.serial, b.name, b.brand || null, b.description || null, b.image || null,
              manufacturer, location, manufacturedAt, expiryAt, b.txHash || null, w,
            ]
          );
        }

        await c.query(
          `INSERT INTO product_qr(serialnumber,token_hash,spend_receipt)
           VALUES($1,$2,$3)
           ON CONFLICT (serialnumber) DO UPDATE
             SET token_hash=$2, spend_receipt=$3, scan_count=0, first_scan_at=NULL, last_scan_at=NULL`,
          [b.serial, tokenHash, rc]
        );

        await c.query(
          `INSERT INTO custody_events(serialnumber,step,actor,role,location,event_ts,condition_text,note,tx_hash)
           VALUES($1,1,$2,'manufacturer',$3,$4,'Good','Manufactured and registered',$5)
           ON CONFLICT (serialnumber,step) DO NOTHING`,
          [b.serial, manufacturer, location, manufacturedAt, b.txHash || null]
        );
      });

      const qrData = `${CONTRACT},${b.serial},${token}`;
      const png = await QRCode.toDataURL(qrData, { errorCorrectionLevel: "H", width: 320 });
      res.json({ ok: true, qrData, png, note: "token shown once, store QR safely" });
    } catch (e) {
      res.status(e.status || 500).json({ error: e.message });
    }
  });

  // ---------- QR VERIFY (scan) ----------
  async function checkToken(serial, token) {
    if (!serial || !token) return false;
    const q = await pool.query("SELECT token_hash FROM product_qr WHERE serialnumber=$1", [serial]);
    if (!q.rows.length) return false;
    const a = Buffer.from(q.rows[0].token_hash, "hex");
    const bb = Buffer.from(sha256(token + PEPPER), "hex");
    return a.length === bb.length && crypto.timingSafeEqual(a, bb);
  }

  r.get("/qr/verify", async (req, res) => {
    try {
      const { serial, token } = req.query;
      if (!(await checkToken(serial, token))) return res.json({ valid: false });

      const pRes = await pool.query("SELECT * FROM product WHERE serialnumber=$1", [serial]);
      if (!pRes.rows.length) return res.json({ valid: false });

      await pool.query(
        `UPDATE product_qr SET scan_count=scan_count+1,
           first_scan_at=COALESCE(first_scan_at,now()), last_scan_at=now()
         WHERE serialnumber=$1`,
        [serial]
      );

      const p = pRes.rows[0];
      const qr = (await pool.query("SELECT scan_count,first_scan_at,last_scan_at FROM product_qr WHERE serialnumber=$1", [serial])).rows[0];
      const ev = (await pool.query("SELECT * FROM custody_events WHERE serialnumber=$1 ORDER BY step", [serial])).rows;
      const ord = (await pool.query("SELECT * FROM orders WHERE serialnumber=$1", [serial])).rows[0];

      const last = ev[ev.length - 1];
      const now = Math.floor(Date.now() / 1000);
      const expired = p.expiry_at ? Number(p.expiry_at) < now : false;
      let status = "MANUFACTURED";
      if (ord) status = "SOLD";
      else if (last?.role === "retailer") status = "AT_RETAILER";
      else if (last?.role === "supplier") status = "IN_TRANSIT";

      const mask = (w) => (w ? w.slice(0, 6) + "..." + w.slice(-4) : null);

      res.json({
        valid: true,
        product: {
          serial: p.serialnumber,
          name: p.name,
          brand: p.brand,
          description: p.description,
          image: p.image,
          manufacturer: p.manufacturer,
          origin: p.location,
          manufacturedAt: p.manufactured_at,
          expiryAt: p.expiry_at,
        },
        status,
        condition: {
          label: expired ? "Expired" : last?.condition_text || "Good",
          expired,
          daysToExpiry: p.expiry_at ? Math.floor((Number(p.expiry_at) - now) / 86400) : null,
          lastNote: last?.note || null,
        },
        custody: ev.map((e) => ({
          step: e.step,
          actor: e.actor,
          role: e.role,
          location: e.location,
          timestamp: Number(e.event_ts),
          condition: e.condition_text,
          note: e.note,
          txHash: e.tx_hash,
        })),
        purchase: ord
          ? {
              sold: true,
              retailer: ord.retailer,
              buyer: mask(ord.buyer_wallet),
              price: ord.price,
              soldAt: Number(ord.sold_at),
              receiptHash: ord.receipt_hash,
            }
          : { sold: false },
        chain: { contract: CONTRACT, registerTx: p.reg_tx_hash },
        scans: {
          count: qr.scan_count,
          first: qr.first_scan_at,
          last: qr.last_scan_at,
          cloneWarning: qr.scan_count > 10,
        },
      });
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });

  // ---------- CUSTODY UPDATE (supplier / retailer) ----------
  r.post("/custody", async (req, res) => {
    try {
      const b = req.body || {};
      if (!(await checkToken(b.serial, b.token))) {
        return res.status(403).json({ error: "bad token" });
      }
      if (!["supplier", "retailer"].includes(b.role)) {
        return res.status(400).json({ error: "bad role" });
      }

      await withTx(async (c) => {
        const sold = await c.query("SELECT 1 FROM orders WHERE serialnumber=$1", [b.serial]);
        if (sold.rowCount) {
          throw Object.assign(new Error("already sold"), { status: 409 });
        }

        const s = await c.query(
          "SELECT COALESCE(MAX(step),0)+1 AS n FROM custody_events WHERE serialnumber=$1",
          [b.serial]
        );
        const ts = b.timestamp ? Number(b.timestamp) : Math.floor(Date.now() / 1000);
        await c.query(
          `INSERT INTO custody_events(serialnumber,step,actor,role,location,event_ts,condition_text,note,tx_hash)
           VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
          [
            b.serial,
            s.rows[0].n,
            b.actor || b.role,
            b.role,
            b.location || "",
            ts,
            b.condition || "Good",
            b.note || null,
            b.txHash || null,
          ]
        );

        if (b.role === "retailer" && b.isSold) {
          const soldAt = ts;
          const buyerWallet = String(b.buyerWallet || "").trim().toLowerCase() || null;
          const price = b.price !== undefined && b.price !== null && b.price !== "" ? Number(b.price) : null;
          const rec = sha256([b.serial, b.actor || b.role, buyerWallet || "", price || 0, soldAt].join("|"));
          await c.query(
            `INSERT INTO orders(serialnumber,retailer,buyer_wallet,price,sold_at,receipt_hash)
             VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT (serialnumber) DO NOTHING`,
            [b.serial, b.actor || b.role, buyerWallet, price, soldAt, rec]
          );
        }
      });
      res.json({ ok: true });
    } catch (e) {
      res.status(e.status || 500).json({ error: e.message });
    }
  });

  return r;
};
