// The root layout shared by every page on trenchers.io.
import type { Metadata, Viewport } from "next";
import "@fontsource/space-grotesk/400.css";
import "@fontsource/space-grotesk/500.css";
import "@fontsource/space-grotesk/700.css";
import "@fontsource/jetbrains-mono/400.css";
import "@fontsource/jetbrains-mono/500.css";
import "./globals.css";
import { Providers } from "./providers";
import { StartAtTop } from "@/components/StartAtTop";
import { HeaderFit } from "@/components/HeaderFit";
import { HashScroll } from "@/components/HashScroll";
import { PwaRegister } from "@/components/PwaRegister";

export const metadata: Metadata = {
  metadataBase: new URL("https://www.trenchers.io"),
  title: "Trenchers · An AI trader for 0.01 ETH net",
  description: "Mint a Trencher for 0.02 ETH and half of it goes straight into its own wallet. An AI agent that trades new Pons coins around the clock on Robinhood Chain, ranked live in the Arena.",
  openGraph: { title: "Trenchers · An AI trader for 0.01 ETH net", description: "Mint a Trencher for 0.02 ETH and half of it goes straight into its own wallet. An AI agent that trades new Pons coins around the clock on Robinhood Chain, ranked live in the Arena.", url: "https://www.trenchers.io", siteName: "Trenchers", type: "website", locale: "en_US" },
  appleWebApp: { capable: true, title: "Trenchers", statusBarStyle: "black-translucent" },
  twitter: { card: "summary_large_image", site: "@trenchersx", creator: "@trenchersx", title: "Trenchers · An AI trader for 0.01 ETH net", description: "Mint for 0.02 ETH, 0.01 ETH goes into the agent's own wallet. AI traders on Robinhood Chain, ranked live in the Arena." },
};

export const viewport: Viewport = { themeColor: "#0B0D0C" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <StartAtTop />
        <HeaderFit />
        <HashScroll />
        <PwaRegister />
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
