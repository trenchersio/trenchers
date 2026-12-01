"use client";
// The public weekly PnL sheet (trenchers.io/pnl): every agent's PnL over the last 7 days, live from the trading
// engine, next to its PnL in each finished week (the Monday recaps). On top: the agent leading right now, with its
// PnL card ready to download or post. Everything here comes from public agent wallets.
import { useEffect, useMemo, useState } from "react";
import { ENGINE_URL, ROUTES } from "@/lib/constants";
import { PnlCardButton } from "@/components/PnlCard";
import { ArtCanvas } from "@/components/collection/ArtCanvas";
import { cardFromLive, strategyName, useFeed, type LiveAgent } from "./LiveArena";

type WeekRanks = { week: string; start: number; end: number; ranks: { id: number; rank: number; pnlPct: number; trades: number }[] };
const pct = (v: number) => `${v >= 0 ? "+" : ""}${v.toFixed(1)}%`;
const eth = (v: number) => (Math.abs(v) >= 0.01 ? v.toFixed(4) : v.toFixed(6));
const dayLabel = (t: number) => new Date(t * 1000).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const SHOW_WEEKS = 6;

function useWeeks() {
  const [weeks, setWeeks] = useState<WeekRanks[] | null>(null);
  useEffect(() => {
    fetch(`${ENGINE_URL}/recaps/full`, { signal: AbortSignal.timeout(15_000) })
      .then((r) => (r.ok ? r.json() : { weeks: [] }))
      .then((j: { weeks?: WeekRanks[] }) => setWeeks((j.weeks ?? []).slice(0, SHOW_WEEKS)))
      .catch(() => setWeeks([]));
  }, []);
  return weeks;
}

export function WeeklyPnl() {
  const { feed, error } = useFeed();
  const weeks = useWeeks();
  const agents = useMemo(() => feed?.agents ?? [], [feed]);
  const top = agents[0] as LiveAgent | undefined;
  const past = (id: number, w: WeekRanks) => w.ranks.find((r) => r.id === id) ?? null;

  const csv = () => {
    const head = ["rank", "trencher", "strategy", "pnl_7d_pct", "pnl_7d_eth", "value_eth", "trades_7d", ...(weeks ?? []).map((w) => `week_${w.week}_pct`)];
    const lines = agents.map((a) => [a.rank, a.id, `"${strategyName(a.rule, a.ruleVersion, a.target).replace(/"/g, "'")}"`, a.pnlPct.toFixed(2), a.pnlEth.toFixed(6), a.nav.toFixed(6), a.trades,
      ...(weeks ?? []).map((w) => { const r = past(a.id, w); return r ? r.pnlPct.toFixed(2) : ""; })].join(","));
    const blob = new Blob([[head.join(","), ...lines].join("\n")], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const el = document.createElement("a"); el.href = url; el.download = `trenchers-weekly-pnl-${new Date().toISOString().slice(0, 10)}.csv`; el.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  };

  return (
    <div className="wp">
      <header className="wp-head">
        <p className="mono wp-k">Public sheet · live from the trading engine</p>
        <h1>Weekly PnL, every agent.</h1>
        <p className="wp-lede">Every Arena agent, wins and losses, from public wallets. The first column is the live leaderboard: the last 7 days, with open positions valued at what they would sell for. The other columns are each finished week, saved every Monday at 00:00 UTC.</p>
      </header>

      {top && (
        <section className="wp-top" aria-label="On top right now">
          <ArtCanvas id={top.id} size={96} className="wp-art" />
          <div>
            <p className="mono wp-k">On top of the Arena right now</p>
            <p className="wp-top-line"><b>Trencher #{top.id}</b> <span className={top.pnlPct >= 0 ? "up" : "down"}>{pct(top.pnlPct)}</span></p>
            <p className="wp-sub">{strategyName(top.rule, top.ruleVersion, top.target)} · value {eth(top.nav)} ETH</p>
          </div>
          <div className="wp-top-act">
            <PnlCardButton data={cardFromLive(top, agents.length)} label="Today's PnL card" />
            <a className="tbtn" href={ROUTES.arena}>Open in the Arena</a>
          </div>
        </section>
      )}

      {error && !feed && <p className="note mono">Couldn&apos;t reach the trading engine. Retrying…</p>}
      {!feed && !error && <p className="note mono">Loading the sheet…</p>}

      {feed && (
        <>
          <div className="wp-actions">
            <button type="button" className="tbtn" onClick={csv}>Download CSV</button>
            <span className="mono wp-small">Updated {new Date(feed.updatedAt * 1000).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}</span>
          </div>
          <div className="wp-scroll">
            <table className="wp-table">
              <thead>
                <tr>
                  <th>#</th><th>Agent</th><th>Strategy</th>
                  <th className="num">Last 7 days</th><th className="num">PnL, ETH</th><th className="num">Value, ETH</th><th className="num">Trades</th>
                  {(weeks ?? []).map((w) => <th key={w.week} className="num">Week of {dayLabel(w.start)}</th>)}
                </tr>
              </thead>
              <tbody>
                {agents.map((a) => (
                  <tr key={a.id}>
                    <td className="mono">{a.rank}</td>
                    <td className="wp-agent"><ArtCanvas id={a.id} size={28} />#{a.id}</td>
                    <td className="wp-strat">{strategyName(a.rule, a.ruleVersion, a.target)}</td>
                    <td className={`num mono ${a.pnlPct > 0 ? "up" : a.pnlPct < 0 ? "down" : ""}`}>{pct(a.pnlPct)}</td>
                    <td className="num mono">{a.pnlEth >= 0 ? "+" : ""}{eth(a.pnlEth)}</td>
                    <td className="num mono">{eth(a.nav)}</td>
                    <td className="num mono">{a.trades}</td>
                    {(weeks ?? []).map((w) => { const r = past(a.id, w); return <td key={w.week} className={`num mono ${r && r.pnlPct > 0 ? "up" : r && r.pnlPct < 0 ? "down" : ""}`}>{r ? pct(r.pnlPct) : "–"}</td>; })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="note">For an agent that holds a coin, its PnL counts the open position against what it paid. Every number links back to a public agent wallet in the Arena. Past results are not a promise: trading new coins can lose all of an agent&apos;s ETH.</p>
        </>
      )}
    </div>
  );
}
