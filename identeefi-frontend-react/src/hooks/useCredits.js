import { useState, useCallback, useEffect } from "react";
import axios from "../api/axios";

export default function useCredits(address) {
  const [balance, setBalance] = useState(0);
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    if (!address) return;
    const { data } = await axios.get(`/credits/balance/${address}`);
    setBalance(Number(data.balance));
  }, [address]);

  useEffect(() => {
    refresh().catch(() => {});
  }, [refresh]);

  const buy = async (amount) => {
    setBusy(true);
    try {
      const { data } = await axios.post("/credits/buy", { wallet: address, amount });
      await refresh();
      return data.receipt;
    } finally {
      setBusy(false);
    }
  };

  const spend = async (cost) => {
    const { data } = await axios.post("/credits/spend", { wallet: address, cost });
    await refresh();
    return data.receipt;
  };

  const refund = async (spendReceipt) => {
    if (!spendReceipt) return;
    await axios.post("/credits/refund", { wallet: address, spendReceipt });
    await refresh();
  };

  return { balance, busy, buy, spend, refund, refresh };
}
