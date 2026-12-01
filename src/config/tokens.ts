import type { Address } from "viem";

export type TokenSymbol = "ETH" | "USDC";

export type Token = {
  symbol: TokenSymbol;
  name: string;
  decimals: number;
  /** undefined = the chain's native coin (ETH) */
  address?: Address;
  /** Amounts offered as one-click buttons on the pay page */
  presets: string[];
};

/** Tokens accepted on Base Sepolia. */
export const TOKENS: Record<TokenSymbol, Token> = {
  USDC: {
    symbol: "USDC",
    name: "USD Coin (testnet)",
    decimals: 6,
    // Circle's official USDC on Base Sepolia. Free test USDC: https://faucet.circle.com
    address: "0x036CbD53842c5426634e7929541eC2318f3dCF7e",
    presets: ["3", "5", "10", "25"],
  },
  ETH: {
    symbol: "ETH",
    name: "Ether (testnet)",
    decimals: 18,
    presets: ["0.001", "0.005", "0.01"],
  },
};
