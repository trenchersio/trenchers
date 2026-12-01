import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import type { IncomingMessage, ServerResponse } from "node:http";
import { formatEther, type Address, type PublicClient } from "viem";

/**
 * The $TRENCHERS mint rebate: Trenchers minted between REBATE_FROM and the mint close earn 10% back in ETH
 * (0.002 ETH each) when the minting wallet holds at least REBATE_MIN_TRENCHERS $TRENCHERS at the close. The team pays
 * the rebates by hand after the close; GET /rebates lists who qualifies and how much (the payout list).
 *
 * Mints come from the engine's own NFT log sync (no extra reads). Balances are read only for minters, at most every
 * 10 minutes while the mint runs, and once more right after the close, when the list is frozen and saved
 * (next to the chat, e.g. /data/rebates.json, or REBATE_FILE).
 */
const clean = (v: string | undefined) => (v ?? "").trim().replace(/^["']|["']$/g, "").trim();
const num = (v: string | undefined, d: number) => { const n = Number(clean(v)); return Number.isFinite(n) && n > 0 ? n : d; };
const FROM = num(process.env.REBATE_FROM, Date.UTC(2026, 11, 1, 15, 30, 0) / 1000);
const CLOSE = num(process.env.MINT_CLOSES_AT, Date.UTC(2026, 11, 8, 16, 0, 0) / 1000);
const MIN = num(process.env.REBATE_MIN_TRENCHERS, 10_000);
const PER = num(process.env.REBATE_ETH, 0.002);
const FILE = clean(process.env.REBATE_FILE) || `${dirname(clean(process.env.CHAT_FILE) || "./chat.json")}/rebates.json`;
const BAL = [{ type: "function", name: "balanceOf", stateMutability: "view", inputs: [{ name: "a", type: "address" }], outputs: [{ type: "uint256" }] }] as const;

type Mint = { tx: string; to: string; ids: number[]; time: number };
type Frozen = { at: number; balances: Record<string, number> };

export class Rebates {
  private mints = new Map<string, Mint>();
  private balances = new Map<string, number>();
  private readAt = 0;
  private frozen: Frozen | null = null;
  constructor(private pub: PublicClient, private token: Address, private log: (m: string) => void) {
    try { if (existsSync(FILE)) this.frozen = JSON.parse(readFileSync(FILE, "utf8")) as Frozen; } catch { /* not frozen yet */ }
  }
  /** Every mint the engine sees (history and live), with the minting wallet. */
  onMint(m: Mint) {
    if (m.time >= FROM && m.time < CLOSE) this.mints.set(m.tx, { ...m, to: m.to.toLowerCase() });
  }
  private async refresh() {
    const now = Date.now() / 1000;
    if (this.frozen) return;
    const closed = now >= CLOSE;
    if (!closed && now - this.readAt < 600) return;
    const wallets = [...new Set([...this.mints.values()].map((m) => m.to))];
    const vals = await Promise.all(wallets.map((w) => this.pub.readContract({ address: this.token, abi: BAL, functionName: "balanceOf", args: [w as Address] }).then((b) => Number(formatEther(b as bigint))).catch(() => null)));
    if (closed && vals.some((v) => v === null)) return; // freeze only on a complete read
    wallets.forEach((w, i) => { if (vals[i] !== null) this.balances.set(w, vals[i]!); });
    this.readAt = now;
    if (closed) {
      this.frozen = { at: Math.floor(now), balances: Object.fromEntries(this.balances) };
      try { mkdirSync(dirname(FILE), { recursive: true }); writeFileSync(`${FILE}.tmp`, JSON.stringify(this.frozen)); renameSync(`${FILE}.tmp`, FILE); } catch { /* kept in memory */ }
      this.log(`rebates: balances frozen at the mint close (${wallets.length} minters)`);
    }
  }
  view() {
    const bal = (w: string) => this.frozen ? this.frozen.balances[w] ?? null : this.balances.get(w) ?? null;
    const by = new Map<string, { wallet: string; minted: number; ids: number[]; txs: string[] }>();
    for (const m of this.mints.values()) {
      const x = by.get(m.to) ?? { wallet: m.to, minted: 0, ids: [], txs: [] };
      x.minted += m.ids.length; x.ids.push(...m.ids); x.txs.push(m.tx); by.set(m.to, x);
    }
    const rows = [...by.values()].map((x) => {
      const b = bal(x.wallet), ok = b !== null && b >= MIN;
      return { ...x, trenchers: b, qualifies: ok, rebateEth: ok ? +(x.minted * PER).toFixed(6) : 0 };
    }).sort((a, b) => b.minted - a.minted);
    return {
      from: FROM, closesAt: CLOSE, minTrenchers: MIN, perTrencherEth: PER, final: !!this.frozen, frozenAt: this.frozen?.at ?? null,
      minted: rows.reduce((s, r) => s + r.minted, 0), qualifying: rows.filter((r) => r.qualifies).reduce((s, r) => s + r.minted, 0),
      totalEth: +rows.reduce((s, r) => s + r.rebateEth, 0).toFixed(6), wallets: rows,
    };
  }
  async handle(_req: IncomingMessage, res: ServerResponse, path: string): Promise<boolean> {
    if (path !== "/rebates") return false;
    await this.refresh().catch((e) => this.log(`rebates: ${(e as Error).message.split("\n")[0]}`));
    res.setHeader("cache-control", "public, max-age=60");
    res.end(JSON.stringify(this.view()));
    return true;
  }
}
