import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Box, Paper, Typography, Button } from "@mui/material";
import heroBg from "../../img/herobg.png";
import axios from "../../api/axios";

const ADMIN_HEADERS = {
  "x-admin-key": process.env.REACT_APP_ADMIN_KEY || "demo-admin-key",
};

export default function AdminLedger() {
  const navigate = useNavigate();
  const [rows, setRows] = useState([]);
  const [tot, setTot] = useState({});
  const [chain, setChain] = useState(null);
  const [err, setErr] = useState("");

  const load = async () => {
    try {
      const { data } = await axios.get("/credits/ledger", { headers: ADMIN_HEADERS });
      setRows(data.rows || []);
      setTot(data.totals || {});
      setErr("");
    } catch (e) {
      setErr(e.response?.data?.error || e.message);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const verify = async () => {
    try {
      const { data } = await axios.get("/credits/verify-chain", { headers: ADMIN_HEADERS });
      setChain(data);
    } catch (e) {
      setErr(e.response?.data?.error || e.message);
    }
  };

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
          maxWidth: 960,
          margin: "0 auto",
          padding: 3,
          backgroundColor: "#e3eefc",
          borderRadius: 2,
          overflowX: "auto",
        }}
      >
        <Typography variant="h4" sx={{ fontFamily: "Gambetta", fontWeight: "bold", mb: 2 }}>
          AuthCoin (ATC) Ledger
        </Typography>
        <p>
          Bought: <b>{tot.bought || 0} ATC</b> | Spent: <b>{tot.spent || 0} ATC</b>
        </p>
        <Box sx={{ display: "flex", alignItems: "center", gap: 2, mb: 2 }}>
          <Button variant="contained" onClick={verify}>
            Verify Hash Chain
          </Button>
          <Button variant="outlined" onClick={load}>
            Refresh
          </Button>
          <Button variant="text" onClick={() => navigate("/admin")}>
            Back
          </Button>
          {chain && (
            <b style={{ color: chain.valid ? "green" : "#b00" }}>
              {chain.valid ? `Valid (${chain.rows} rows)` : `BROKEN at id ${chain.brokenAtId}`}
            </b>
          )}
        </Box>
        {err && <Typography color="error">{err}</Typography>}
        <table border="1" cellPadding="6" style={{ width: "100%", borderCollapse: "collapse", backgroundColor: "#fff" }}>
          <thead>
            <tr>
              <th>ID</th>
              <th>Wallet</th>
              <th>Type</th>
              <th>Amount (ATC)</th>
              <th>Note</th>
              <th>Hash</th>
              <th>Time</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td>{r.id}</td>
                <td>{r.wallet.slice(0, 8)}...</td>
                <td>{r.type}</td>
                <td>{r.amount}</td>
                <td>{r.note || "-"}</td>
                <td>{r.entry_hash.slice(0, 12)}...</td>
                <td>{r.ts}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Paper>
    </Box>
  );
}
