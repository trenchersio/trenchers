"use client";
import { useEffect, useState } from "react";
import { ENGINE_URL, ROUTES } from "@/lib/constants";
import { ArtCanvas } from "@/components/collection/ArtCanvas";

type Row = { rank: number; id: number; pnlPct: number; nav: number; trades: number; target: { symbol: string | null } | null; rule: string | null };
const pct = (v: number) => `${v >= 0 ? "+" : ""}${v.toFixed(1)}%`;

/** The homepage's Arena teaser: the real top 5 right now, read from the trading engine. */
export function ArenaTop({ n = 5 }: { n?: number }) {
  const [rows, setRows] = useState<Row[] | null>(null);
  useEffect(() => {
    let alive = true;
    const load = () => fetch(`${ENGINE_URL}/arena`, { signal: AbortSignal.timeout(15_000) }).then((r) => r.json()).then((j: { agents?: Row[] }) => { if (alive) setRows((j.agents ?? []).slice(0, n)); }).catch(() => {});
    load(); const t = setInterval(load, 30_000);
    return () => { alive = false; clearInterval(t); };
  }, [n]);
  if (!rows) return <p className="note mono">Loading the live leaderboard…</p>;
  return (
    <div className="teaser-rows">
      {rows.map((a) => (
        <a key={a.id} className="teaser-row" href={ROUTES.arena}>
          <span className="mono">{a.rank}</span>
          <ArtCanvas id={a.id} size={36} />
          <span>Trencher #{a.id}{a.target?.symbol ? <em className="mono teaser-sub"> · holds ${a.target.symbol}</em> : a.trades ? <em className="mono teaser-sub"> · {a.trades} trades</em> : null}</span>
          <span className={`mono ${a.pnlPct >= 0 ? "up" : "down"}`}>{pct(a.pnlPct)}</span>
        </a>
      ))}
    </div>
  );
}
