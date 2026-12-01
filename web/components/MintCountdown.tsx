"use client";
import { useEffect, useState } from "react";
import { MINT_CLOSES_AT } from "@/lib/constants";

const two = (n: number) => String(n).padStart(2, "0");
/** "Mint closes in 6d 23h 12m" until Tue 8 Dec 17:00 CET, then "Mint closed". */
export function MintCountdown({ closed = "Mint closed · Trenchers trade on OpenSea" }: { closed?: string }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => { setNow(Date.now()); const t = setInterval(() => setNow(Date.now()), 30_000); return () => clearInterval(t); }, []);
  if (now === null) return <>Mint closes Tue 8 Dec, 17:00 CET</>;
  const left = MINT_CLOSES_AT - now;
  if (left <= 0) return <>{closed}</>;
  const m = Math.floor(left / 60_000), d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60);
  return <>Mint closes in {d}d {two(h)}h {two(m % 60)}m · Tue 8 Dec, 17:00 CET</>;
}

/** True once the mint deadline has passed (client-side). */
export function useMintClosed() {
  const [closed, setClosed] = useState(false);
  useEffect(() => { const f = () => setClosed(Date.now() >= MINT_CLOSES_AT); f(); const t = setInterval(f, 30_000); return () => clearInterval(t); }, []);
  return closed;
}
