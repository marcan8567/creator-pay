import { getAddress, isAddress, type Address } from "viem";
import { arbitrum, avalanche, base, bsc, optimism, polygon, sonic, type Chain } from "wagmi/chains";

/**
 * SODAX: "pay with any token on any chain".
 *
 * IMPORTANT: SODAX only runs on MAINNET (real money). There is no testnet.
 * So this whole option is OFF unless you set NEXT_PUBLIC_SODAX_ENABLED=true.
 * The normal "pay on Base Sepolia" option keeps working on testnet either way.
 */
export const SODAX_ENABLED = process.env.NEXT_PUBLIC_SODAX_ENABLED === "true";

/** SODAX chain keys (the strings the SDK uses), kept here so this file needs no SDK import. */
export type SodaxChainKey =
  | "0x2105.base"
  | "0xa4b1.arbitrum"
  | "0xa.optimism"
  | "0x89.polygon"
  | "0x38.bsc"
  | "0xa86a.avax"
  | "sonic";

export type SourceChain = { key: SodaxChainKey; name: string; chain: Chain };

/**
 * Chains a supporter can pay FROM. All EVM, so any browser wallet (MetaMask etc.) works.
 * SODAX supports more (Solana, Sui, Stellar, Bitcoin, ...) but those need other wallets.
 */
export const SOURCE_CHAINS: SourceChain[] = [
  { key: "0x2105.base", name: "Base", chain: base },
  { key: "0xa4b1.arbitrum", name: "Arbitrum", chain: arbitrum },
  { key: "0xa.optimism", name: "Optimism", chain: optimism },
  { key: "0x89.polygon", name: "Polygon", chain: polygon },
  { key: "0x38.bsc", name: "BNB Chain", chain: bsc },
  { key: "0xa86a.avax", name: "Avalanche", chain: avalanche },
  { key: "sonic", name: "Sonic", chain: sonic },
];

export const sourceChain = (key: SodaxChainKey) => SOURCE_CHAINS.find((c) => c.key === key)!;

/** The creator always receives on Base mainnet, in the token they picked. */
export const DEST_CHAIN: SourceChain = SOURCE_CHAINS[0];

/** Tokens a creator can choose to receive (looked up by symbol in SODAX's Base token list). */
export const RECEIVE_TOKENS = ["USDC", "EURC", "ETH", "cbBTC"] as const;
export type ReceiveToken = (typeof RECEIVE_TOKENS)[number];
export const DEFAULT_RECEIVE: ReceiveToken = "USDC";

export const parseReceiveToken = (value?: string): ReceiveToken =>
  (RECEIVE_TOKENS as readonly string[]).includes(value ?? "") ? (value as ReceiveToken) : DEFAULT_RECEIVE;

/**
 * Max price movement we accept between the quote and the swap, in basis points (100 = 1%).
 * If the price moves more than this, the swap is not filled and nothing is lost but gas.
 */
export const SLIPPAGE_BPS = clampInt(process.env.NEXT_PUBLIC_SODAX_SLIPPAGE_BPS, 100, 10, 500);

/**
 * Optional integrator ("partner") fee: your revenue model.
 * OFF unless BOTH variables are set. Units are basis points: 50 = 0.5%, 100 = 1%. Capped at 1%.
 * The fee is taken by the SODAX protocol from the supporter's payment and credited to this address
 * on SODAX's hub chain (Sonic). This app never receives or holds it.
 * Check the legal side (see README) before switching this on.
 */
export const PARTNER_FEE: { address: Address; bps: number } | undefined = (() => {
  const address = process.env.NEXT_PUBLIC_SODAX_PARTNER_FEE_ADDRESS ?? "";
  const bps = clampInt(process.env.NEXT_PUBLIC_SODAX_PARTNER_FEE_BPS, 0, 0, 100);
  return isAddress(address) && bps > 0 ? { address: getAddress(address), bps } : undefined;
})();

function clampInt(raw: string | undefined, fallback: number, min: number, max: number) {
  const n = Number.parseInt(raw ?? "", 10);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
}

export const explorerTx = (c: SourceChain, hash: string) => `${c.chain.blockExplorers?.default.url}/tx/${hash}`;
export const explorerAddress = (c: SourceChain, a: string) => `${c.chain.blockExplorers?.default.url}/address/${a}`;
