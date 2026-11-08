import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SiteHeader } from "@/components/SiteHeader";
import { Protect } from "@/components/protect/Protect";
import "./protect.css";

export const metadata: Metadata = {
  title: "Trenchers Guard (Beta) · Trenchers Cybersecurity",
  description: "Know what you're signing before you sign it, and have an agent watch your wallets around the clock.",
  alternates: { canonical: "https://www.trenchers.io/protect" },
  openGraph: { title: "Trenchers Guard · Know what you're signing", description: "Every approval, permit and signature in plain English before you sign, and an agent watching your wallets around the clock.", url: "https://www.trenchers.io/protect", siteName: "Trenchers", type: "website" },
  twitter: { card: "summary_large_image", site: "@trenchersx", title: "Trenchers Guard · Know what you're signing" },
};

/** Live. NEXT_PUBLIC_GUARD_OPEN=0 on the site hides it again (and GUARD_OPEN=0 on the engine). */
export default function ProtectPage() {
  if (process.env.NEXT_PUBLIC_GUARD_OPEN === "0") notFound();
  return (
    <>
      <SiteHeader page="protect" wide />
      <main className="pg-main">
        <Protect />
      </main>
    </>
  );
}
