import { createConfig, http, injected } from "wagmi";
import { CHAIN } from "@/config/chain";

export const wagmiConfig = createConfig({
  chains: [CHAIN],
  // Browser wallets (MetaMask, Rabby, Coinbase Wallet extension, ...).
  // Imported from "wagmi" (not "wagmi/connectors") so we don't bundle every wallet SDK.
  connectors: [injected()],
  transports: {
    [CHAIN.id]: http(process.env.NEXT_PUBLIC_BASE_SEPOLIA_RPC_URL || undefined),
  },
  ssr: true,
});

declare module "wagmi" {
  interface Register {
    config: typeof wagmiConfig;
  }
}
