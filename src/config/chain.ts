import { baseSepolia } from "wagmi/chains";

/**
 * The one chain this prototype runs on. Switching to Base mainnet later
 * means changing this import (and the token addresses in tokens.ts).
 */
export const CHAIN = baseSepolia;

export const EXPLORER_URL = "https://sepolia.basescan.org";

export const txUrl = (hash: string) => `${EXPLORER_URL}/tx/${hash}`;
export const addressUrl = (address: string) => `${EXPLORER_URL}/address/${address}`;
