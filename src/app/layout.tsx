import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Providers } from "@/components/Providers";
import { SODAX_ENABLED } from "@/config/sodax";
import "./globals.css";

export const metadata: Metadata = {
  title: "CreatorPay (testnet prototype)",
  description: "Get paid in crypto, straight to your own wallet.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Providers>
          <header className="topbar">
            <a href="/" className="logo">CreatorPay</a>
            <span className="pill pill-test">{SODAX_ENABLED ? "Testnet + SODAX mainnet beta" : "Base Sepolia testnet"}</span>
          </header>
          <main className="container">{children}</main>
          <footer className="footer">
            Non-custodial: payments go directly from the supporter&apos;s wallet to the creator&apos;s wallet.
            CreatorPay never holds funds or keys.{" "}
            {SODAX_ENABLED
              ? "Direct Base payments use testnet tokens with no value. \"Any token\" payments use real money on mainnet, swapped by SODAX."
              : "Testnet only, test tokens have no value."}
            Nothing here is financial advice.
          </footer>
        </Providers>
      </body>
    </html>
  );
}
