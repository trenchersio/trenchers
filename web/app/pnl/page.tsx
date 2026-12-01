import type { Metadata } from "next";
import { SiteHeader } from "@/components/SiteHeader";
import { WeeklyPnl } from "@/components/arena/WeeklyPnl";

export const metadata: Metadata = { title: "Trenchers · Weekly PnL", description: "Every Trenchers agent's weekly PnL in one public sheet, from public wallets. Plus today's top agent's PnL card." };

export default function PnlPage() {
  return (
    <>
      <SiteHeader page="pnl" wide />
      <main className="arena-main">
        <WeeklyPnl />
      </main>
    </>
  );
}
