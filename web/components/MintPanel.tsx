"use client";
import { useEffect, useState } from "react";
import { createPublicClient, createWalletClient, custom, encodeFunctionData, fallback, formatEther, http, parseAbi, parseEther, type Address } from "viem";
import { reader, txParams } from "@/lib/chain";
import { LIST_PRICE_ETH, MINT_REBATE, NFT_ADDRESS, OPENSEA_URL, STARTER_ETH, STARTER_LOCK_DAYS, chain } from "@/lib/constants";
import { MintCountdown, useMintClosed } from "@/components/MintCountdown";
import { connectedProvider, useWallet } from "@/lib/wallet";

/** The public mint on trenchers.io: up to 10 per transaction at the list price. Resales happen on OpenSea. */
const ABI = parseAbi([
  "function mint(uint256 quantity) payable",
  "function totalSupply() view returns (uint256)",
  "function mintOpen() view returns (bool)",
]);
const LIVE = NFT_ADDRESS !== "0x0000000000000000000000000000000000000000";
const PRICE = parseEther(LIST_PRICE_ETH);

export function MintPanel() {
  const w = useWallet();
  const [qty, setQty] = useState(1);
  const [supply, setSupply] = useState<number | null>(null);
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<{ phase: "sign" | "chain" | "done" | "error"; note?: string } | null>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!LIVE) return;
    const p = connectedProvider();
    const pub = createPublicClient({ chain, transport: p ? fallback([http(), custom(p)]) : http() });
    Promise.all([
      pub.readContract({ address: NFT_ADDRESS as Address, abi: ABI, functionName: "totalSupply" }),
      pub.readContract({ address: NFT_ADDRESS as Address, abi: ABI, functionName: "mintOpen" }),
    ]).then(([s, o]) => { setSupply(Number(s)); setOpen(o); }).catch(() => {});
  }, [tick]);

  const mint = async () => {
    if (!w.address) { w.openModal(); return; }
    const p = connectedProvider();
    if (!p || w.kind !== "wallet") { setState({ phase: "error", note: "Connect a browser wallet to mint (the demo wallet can't)." }); return; }
    try {
      setState({ phase: "sign" });
      const wallet = createWalletClient({ chain, transport: custom(p) });
      const [account] = await wallet.requestAddresses();
      try { await wallet.switchChain({ id: chain.id }); } catch { /* the wallet shows its own prompt */ }
      const value = PRICE * BigInt(qty);
      const extra = await txParams({ account, to: NFT_ADDRESS as Address, value, data: encodeFunctionData({ abi: ABI, functionName: "mint", args: [BigInt(qty)] }) });
      const hash = await wallet.writeContract({ address: NFT_ADDRESS as Address, abi: ABI, functionName: "mint", args: [BigInt(qty)], value, account, chain, ...extra });
      setState({ phase: "chain" });
      await reader().waitForTransactionReceipt({ hash, pollingInterval: 1_000 });
      setState({ phase: "done" }); setTick((t) => t + 1);
    } catch (e) {
      const m = (e as { shortMessage?: string; message?: string }).shortMessage ?? (e as Error).message;
      setState({ phase: "error", note: /rejected|denied/i.test(m) ? "Cancelled in your wallet." : m.split("\n")[0] });
    }
  };

  const total = Number(formatEther(PRICE * BigInt(qty)));
  const ended = useMintClosed();
  const soon = !LIVE || !open || ended;
  return (
    <div className="mintp">
      <div className="mintp-head">
        <span className="mono mintp-k">Mint on trenchers.io</span>
        <span className="mono mintp-count">{supply === null ? "2,000 Trenchers" : `${supply.toLocaleString("en-US")} / 2,000 minted`}</span>
      </div>
      <p className="mintp-clock mono"><MintCountdown /></p>
      <div className="mintp-bar"><i style={{ width: `${supply ? Math.min(100, supply / 20) : 0}%` }} /></div>
      <div className="mintp-row">
        <div className="mintp-qty">
          <button type="button" onClick={() => setQty((q) => Math.max(1, q - 1))} disabled={qty <= 1 || soon} aria-label="One less">−</button>
          <span className="mono">{qty}</span>
          <button type="button" onClick={() => setQty((q) => Math.min(10, q + 1))} disabled={qty >= 10 || soon} aria-label="One more">+</button>
        </div>
        <button type="button" className="mintp-btn" onClick={mint} disabled={soon || state?.phase === "sign" || state?.phase === "chain"}>
          {ended ? "Mint closed" : soon ? "Mint opens soon" : state?.phase === "sign" ? "Confirm in your wallet…" : state?.phase === "chain" ? "Minting…" : `Mint ${qty} · ${total} ETH`}
        </button>
      </div>
      {state?.phase === "done" && <p className="mintp-msg ok">Success: minted. Open your <a href="agents">NFT / Agent Profile</a> to awaken it.</p>}
      {state?.phase === "error" && <p className="mintp-msg err">{state.note}</p>}
      <ul className="mintp-perks">
        <li><b>{STARTER_ETH} ETH of every {LIST_PRICE_ETH} goes into your agent&apos;s own wallet</b> when you awaken it: an AI trader for {STARTER_ETH} ETH net. It trades with it; withdrawals of the starter open after {STARTER_LOCK_DAYS} days.</li>
        <li><b>{MINT_REBATE.pct}% back with $TRENCHERS:</b> hold at least {MINT_REBATE.minTrenchers.toLocaleString("en-US")} $TRENCHERS in the minting wallet when the mint closes, and get {MINT_REBATE.eth} ETH back per Trencher minted this week, paid after the close.</li>
      </ul>
      <p className="mintp-note">Up to 10 per transaction. After the close, Trenchers trade on {OPENSEA_URL ? <a href={OPENSEA_URL} target="_blank" rel="noreferrer">OpenSea</a> : "OpenSea"}.</p>
    </div>
  );
}
