"use client";
// The homepage's first screen: the pitch. Behind everything: the whole collection, all 2,000 Trenchers, as one dark
// wall that drifts slowly; a torch follows the pointer and lights up the agents under it. In front: "An AI trader for
// 0.01 ETH net", the mint countdown, one large Trencher that changes pixel by pixel, and along the bottom the proof:
// real Arena trades and the agent on top right now, read live from the trading engine.
import { useEffect, useRef, useState } from "react";
import { ROUTES, LIST_PRICE_ETH, STARTER_ETH, ENGINE_URL, MINT_REBATE } from "@/lib/constants";
import { MintCountdown } from "@/components/MintCountdown";

const CYCLE = 5200; // ms each part stays on show
const TILE = 46, GAP = 6, COLS = 50, ROWS = 40; // the wall: 50 x 40 = 2,000
/** The Trenchers shown large, in turn. */
const HEROES = [1153, 862, 107, 599, 1314, 1869, 217, 278, 1339, 1464, 247, 1045, 768, 198, 1597];

/** The wall of all 2,000: one pre-rendered, dimmed image (public/home/wall-dim.webp) that drifts slowly. A torch
 *  follows the pointer (or wanders on its own) and brightens the agents under it, and single agents across the wall
 *  wake up for a moment in the colour of the part on show (the section's --tone). Everything moves on the GPU:
 *  transforms and a backdrop brightness, so nothing is redrawn frame by frame. */
function Wall() {
  const host = useRef<HTMLDivElement>(null);
  const layer = useRef<HTMLDivElement>(null);
  const torch = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const el = host.current, lt = torch.current, wl = layer.current; if (!el || !lt || !wl) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0, alive = true, visible = true, pointer = false, x = -1, y = -1, tx = 0, ty = 0, last = 0;
    const R = () => lt.offsetWidth / 2;
    const place = () => { lt.style.transform = `translate3d(${x - R()}px, ${y - R()}px, 0)`; };
    const tick = (t: number) => {
      if (!alive) return;
      raf = requestAnimationFrame(tick);
      if (!visible || t - last < 30) return; // ~30 fps is plenty for a soft light
      last = t;
      const w = el.clientWidth, h = el.clientHeight;
      if (x < 0) { x = w * 0.72; y = h * 0.42; }
      if (!pointer) { tx = w * (0.70 + Math.sin(t / 3700) * 0.12); ty = h * (0.45 + Math.cos(t / 4300) * 0.2); }
      x += (tx - x) * 0.12; y += (ty - y) * 0.12; place();
    };
    const move = (e: PointerEvent) => { if (e.pointerType === "touch") return; const b = el.getBoundingClientRect(); pointer = true; tx = e.clientX - b.left; ty = e.clientY - b.top; };
    const leave = () => { pointer = false; };
    const section = el.parentElement!;
    section.addEventListener("pointermove", move); section.addEventListener("pointerleave", leave);
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; }); io.observe(el);
    // wake-ups: a few agents at a time, placed in wall coordinates near the middle of the view
    const wake = still ? 0 : window.setInterval(() => {
      if (!visible || document.hidden) return;
      const w = el.clientWidth, h = el.clientHeight;
      const c = Math.floor((COLS * TILE - w) / 2 / TILE + Math.random() * (w / TILE));
      const r = Math.floor((ROWS * TILE - h) / 2 / TILE + Math.random() * (h / TILE));
      const d = document.createElement("i");
      d.className = "hh-wake";
      d.style.transform = `translate3d(${c * TILE + GAP / 2}px, ${r * TILE + GAP / 2}px, 0)`;
      d.addEventListener("animationend", () => d.remove());
      wl.appendChild(d);
    }, 450);
    if (still) { x = el.clientWidth * 0.72; y = el.clientHeight * 0.42; place(); } else raf = requestAnimationFrame(tick);
    return () => { alive = false; cancelAnimationFrame(raf); clearInterval(wake); io.disconnect(); section.removeEventListener("pointermove", move); section.removeEventListener("pointerleave", leave); };
  }, []);
  return (
    <div className="hh-wall" ref={host} aria-hidden="true">
      <div className={`hh-drift${ready ? " in" : ""}`}>
        <div className="hh-drift-y" ref={layer}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="home/wall-dim.webp" alt="" width={COLS * TILE} height={ROWS * TILE} decoding="async" fetchPriority="low" onLoad={() => setReady(true)} ref={(im) => { if (im?.complete && im.naturalWidth) setReady(true); }} />
        </div>
      </div>
      <div className="hh-torch" ref={torch} />
    </div>
  );
}

/** One large Trencher (pre-rendered at 840px in public/home/p). A new one arrives pixel by pixel. */
const portraitCache = new Map<number, Promise<HTMLImageElement>>();
function portrait(id: number) {
  let p = portraitCache.get(id);
  if (!p) { p = new Promise((ok, no) => { const im = new Image(); im.decoding = "async"; im.onload = () => ok(im); im.onerror = no; im.src = `home/p/${id}.webp`; }); portraitCache.set(id, p); }
  return p;
}
function Portrait({ id, next }: { id: number; next?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const shown = useRef<HTMLImageElement | null>(null);
  useEffect(() => {
    const cv = ref.current; if (!cv) return;
    const g = cv.getContext("2d"); if (!g) return;
    let raf = 0, alive = true;
    portrait(id).then((im) => {
      if (!alive) return;
      const S = cv.width, old = shown.current; shown.current = im;
      if (next) portrait(next).catch(() => {}); // warm the next one
      if (!old || window.matchMedia("(prefers-reduced-motion: reduce)").matches) { g.drawImage(im, 0, 0, S, S); return; }
      const N = 28, cell = S / N, k = im.naturalWidth / S, order = Array.from({ length: N * N }, (_, i) => i).sort(() => Math.random() - 0.5);
      const t0 = performance.now(), D = 650; let done = 0;
      g.drawImage(old, 0, 0, S, S);
      const step = (now: number) => {
        if (!alive) return;
        const p = Math.min(1, (now - t0) / D), upto = Math.floor(order.length * p * p);
        for (; done < upto; done++) { const i = order[done], x = (i % N) * cell, y = Math.floor(i / N) * cell; g.drawImage(im, x * k, y * k, cell * k, cell * k, x, y, cell, cell); }
        if (p < 1) raf = requestAnimationFrame(step); else g.drawImage(im, 0, 0, S, S);
      };
      raf = requestAnimationFrame(step);
    }).catch(() => {});
    return () => { alive = false; cancelAnimationFrame(raf); };
  }, [id, next]);
  return <canvas ref={ref} width={840} height={840} className="hh-art" aria-hidden="true" />;
}

type Proof = { label: string; value: string; who: string };
const pct = (v: number) => `${v >= 0 ? "+" : ""}${v.toFixed(1)}%`;

/** Real results from the trading engine: the agent on top right now, and the best single trade of each finished week. */
function useProof() {
  const [items, setItems] = useState<Proof[]>([]);
  useEffect(() => {
    let alive = true;
    (async () => {
      const out: Proof[] = [];
      try {
        const a = await fetch(`${ENGINE_URL}/arena`, { signal: AbortSignal.timeout(15_000) }).then((r) => r.json()) as { agents?: { id: number; pnlPct: number }[] };
        const top = a.agents?.[0];
        if (top && top.pnlPct > 0) out.push({ label: "On top of the Arena now", value: pct(top.pnlPct), who: `Trencher #${top.id}` });
      } catch { /* engine away: show the trades only */ }
      try {
        const r = await fetch(`${ENGINE_URL}/recaps`, { signal: AbortSignal.timeout(15_000) }).then((x) => x.json()) as { weeks?: { bestTrade: { id: number; symbol: string; pct: number } | null }[] };
        const best = (r.weeks ?? []).map((w) => w.bestTrade).filter((b): b is { id: number; symbol: string; pct: number } => !!b && b.pct > 0).sort((x, y) => y.pct - x.pct).slice(0, 4 - out.length);
        for (const b of best) out.push({ label: `$${b.symbol}, one trade`, value: pct(b.pct), who: `Trencher #${b.id}` });
      } catch { /* none */ }
      if (alive) setItems(out);
    })();
    return () => { alive = false; };
  }, []);
  return items;
}

export function HomeHero() {
  const [turn, setTurn] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setTurn((n) => n + 1), CYCLE);
    return () => clearInterval(t);
  }, []);
  const id = HEROES[turn % HEROES.length], nextId = HEROES[(turn + 1) % HEROES.length];
  const proof = useProof();

  return (
    <section id="path" className="hh tone-green" aria-label="Trenchers">
      <Wall />
      <div className="hh-shade" aria-hidden="true" />
      <div className="hh-in">
        <div className="hh-copy">
          <p className="hh-k mono"><span className="live-dot" /><MintCountdown /></p>
          <h1 className="hh-title">
            <span className="hh-l1 hh-l1b">An AI trader for</span>
            <span className="hh-l2 hh-l2s"><span className="hh-verb">{STARTER_ETH} ETH</span> net<span className="hh-dot">.</span></span>
          </h1>
          <p className="hh-what"><b>Mint a Trencher for {LIST_PRICE_ETH} ETH. Half of it goes straight into its own wallet.</b> Tell it how to trade in plain English, and it trades new Pons coins around the clock, ranked live in the Arena. Hold {MINT_REBATE.minTrenchers.toLocaleString("en-US")} $TRENCHERS when the mint closes and get {MINT_REBATE.pct}% back.</p>
          <div className="hh-cta">
            <a href={ROUTES.mint} className="hh-mint mono" aria-label={`Mint a Trencher for ${LIST_PRICE_ETH} ETH`}>Mint · {LIST_PRICE_ETH} ETH</a>
            <a href={ROUTES.arena} className="hh-go">See the Arena</a>
            <a href={ROUTES.pnl} className="hh-go">Weekly PnL, every agent</a>
          </div>
        </div>
        <figure className="hh-fig">
          <span className="hh-halo" aria-hidden="true" />
          <Portrait id={id} next={nextId} />
          <figcaption className="mono"><span>Trencher #{id}</span><span>an AI trader</span></figcaption>
        </figure>
        <nav className="hh-proof" aria-label="Real Arena results">
          {proof.length === 0 ? <span className="hh-proof-k mono">Real trades, public wallets. Loading the Arena…</span> : proof.map((p) => (
            <a key={p.label + p.who} href={ROUTES.arena} className="hh-pf">
              <span className="hh-pf-l mono">{p.label}</span>
              <b>{p.value}</b>
              <span className="hh-pf-w">{p.who}</span>
            </a>
          ))}
        </nav>
      </div>
    </section>
  );
}
