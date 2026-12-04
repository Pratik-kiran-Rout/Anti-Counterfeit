import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate, Link } from "react-router-dom";
import { Box, Paper, Typography, Button } from "@mui/material";
import heroBg from "../../img/herobg.png";
import axios, { API_BASE_URL } from "../../api/axios";
import useAuth from "../../hooks/useAuth";

const fmt = (t) => (t ? new Date(Number(t) * 1000).toLocaleString() : "-");
const EXPLORER = (process.env.REACT_APP_EXPLORER_TX_URL || "").trim();

export default function ProductPassport() {
  const { state } = useLocation();
  const nav = useNavigate();
  const { auth } = useAuth();
  const [d, setD] = useState(null);
  const [err, setErr] = useState("");
  const verifiedKeyRef = useRef("");

  useEffect(() => {
    if (!state?.qrData) {
      nav("/scanner");
      return;
    }
    const [, serial, token] = state.qrData.split(",");
    const key = `${serial}:${token}`;
    if (verifiedKeyRef.current === key) return;
    verifiedKeyRef.current = key;

    axios
      .get("/qr/verify", { params: { serial, token } })
      .then((r) => (r.data.valid ? setD(r.data) : nav("/fake-product")))
      .catch(() => setErr("Server error verifying product"));
  }, [state, nav]);

  if (err) {
    return (
      <Box sx={{ p: 4, textAlign: "center" }}>
        <Typography color="error">{err}</Typography>
        <Button onClick={() => nav("/scanner")} sx={{ mt: 2 }}>
          Back to Scanner
        </Button>
      </Box>
    );
  }

  if (!d) {
    return (
      <Box sx={{ p: 4, textAlign: "center" }}>
        <Typography>Verifying...</Typography>
      </Box>
    );
  }

  const { product: p, condition: c, custody, purchase, scans, chain } = d;

  return (
    <Box
      sx={{
        backgroundImage: `url(${heroBg})`,
        minHeight: "100vh",
        backgroundSize: "cover",
        backgroundRepeat: "no-repeat",
        py: 4,
        px: 2,
      }}
    >
      <Paper
        elevation={3}
        sx={{
          maxWidth: 760,
          margin: "0 auto",
          padding: 3,
          backgroundColor: "#e3eefc",
          borderRadius: 2,
        }}
      >
        <h2 style={{ color: "green", marginTop: 0 }}>✔ Authentic Product</h2>
        {scans.cloneWarning && (
          <p style={{ color: "#b00", fontWeight: "bold" }}>
            Warning: scanned {scans.count} times. Possible cloned QR.
          </p>
        )}

        <section style={{ marginBottom: 20 }}>
          <h3>
            {p.name} <small>({p.brand})</small>
          </h3>
          {p.image && (
            <img
              alt={p.name}
              height={140}
              style={{ borderRadius: 8, marginBottom: 8, objectFit: "cover" }}
              src={`${API_BASE_URL}/file/product/${p.image}`}
            />
          )}
          <p>{p.description}</p>
          <p>
            Serial: <b>{p.serial}</b>
          </p>
          <p>
            Manufacturer: {p.manufacturer} | Origin: {p.origin}
          </p>
          <p>
            Manufactured: {fmt(p.manufacturedAt)} | Expiry: {fmt(p.expiryAt)}
          </p>
        </section>

        <section style={{ marginBottom: 20 }}>
          <h3>Status and Condition</h3>
          <p>
            Status: <b>{d.status}</b>
          </p>
          <p>
            Condition:{" "}
            <b style={{ color: c.expired ? "#b00" : "green" }}>{c.label}</b>
            {c.daysToExpiry !== null && ` (${c.daysToExpiry} days to expiry)`}
          </p>
          {c.lastNote && <p>Last note: {c.lastNote}</p>}
        </section>

        <section style={{ marginBottom: 20 }}>
          <h3>Supply Chain</h3>
          {custody.map((e) => (
            <div
              key={e.step}
              style={{ borderLeft: "3px solid #888", paddingLeft: 10, marginBottom: 10 }}
            >
              <b>
                Step {e.step}: {e.actor}
              </b>{" "}
              ({e.role})
              <br />
              {e.location}
              <br />
              {fmt(e.timestamp)}
              <br />
              Condition: {e.condition}
              {e.note && ` - ${e.note}`}
              <br />
              {e.txHash && (
                EXPLORER ? (
                  <a href={EXPLORER + e.txHash} target="_blank" rel="noreferrer">
                    tx {e.txHash.slice(0, 10)}...
                  </a>
                ) : (
                  <span>tx {e.txHash.slice(0, 10)}... (local chain)</span>
                )
              )}
            </div>
          ))}
        </section>

        <section style={{ marginBottom: 20 }}>
          <h3>Purchase</h3>
          {purchase.sold ? (
            <p>
              Sold by {purchase.retailer} on {fmt(purchase.soldAt)}
              <br />
              Buyer: {purchase.buyer || "n/a"} | Price: {purchase.price ?? "n/a"}
              <br />
              Receipt: {purchase.receiptHash.slice(0, 20)}...
            </p>
          ) : (
            <p>Not sold yet.</p>
          )}
        </section>

        <section style={{ marginBottom: 20 }}>
          <h3>Blockchain</h3>
          <p>Contract: {chain.contract}</p>
          {chain.registerTx ? (
            EXPLORER ? (
              <a href={EXPLORER + chain.registerTx} target="_blank" rel="noreferrer">
                Registration tx ({chain.registerTx.slice(0, 10)}...)
              </a>
            ) : (
              <p>Registration tx: {chain.registerTx.slice(0, 14)}... (local chain)</p>
            )
          ) : (
            <p>Registered off-chain (local ledger)</p>
          )}
          <p>Scans: {scans.count}</p>
        </section>

        <Box sx={{ display: "flex", gap: 2, mt: 2 }}>
          {["supplier", "retailer"].includes(auth?.role) && (
            <Link
              to="/update-product-details"
              state={{ qrData: state.qrData }}
              style={{ textDecoration: "none" }}
            >
              <Button variant="contained">Add my custody update</Button>
            </Link>
          )}
          <Button variant="outlined" onClick={() => nav("/scanner")}>
            Scan Another
          </Button>
        </Box>
      </Paper>
    </Box>
  );
}
