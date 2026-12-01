import { createConfig, http, injected } from "wagmi";
import { arbitrum, avalanche, base, bsc, optimism, polygon, sonic } from "wagmi/chains";
import { CHAIN } from "@/config/chain";

export const wagmiConfig = createConfig({
  // CHAIN (Base Sepolia) is for direct test payments.
  // The mainnet chains are only used by the optional SODAX option (see src/config/sodax.ts).
  chains: [CHAIN, base, arbitrum, optimism, polygon, bsc, avalanche, sonic],
  // Browser wallets (MetaMask, Rabby, Coinbase Wallet extension, ...).
  // Imported from "wagmi" (not "wagmi/connectors") so we don't bundle every wallet SDK.
  connectors: [injected()],
  transports: {
    [CHAIN.id]: http(process.env.NEXT_PUBLIC_BASE_SEPOLIA_RPC_URL || undefined),
    [base.id]: http(process.env.NEXT_PUBLIC_BASE_RPC_URL || undefined),
    [arbitrum.id]: http(),
    [optimism.id]: http(),
    [polygon.id]: http(),
    [bsc.id]: http(),
    [avalanche.id]: http(),
    [sonic.id]: http(),
  },
  ssr: true,
});

/** Any chain id this app's wallet setup knows about. */
export type ChainId = (typeof wagmiConfig)["chains"][number]["id"];

declare module "wagmi" {
  interface Register {
    config: typeof wagmiConfig;
  }
}
