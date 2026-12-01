import type { Address } from "viem";

export type Creator = {
  /** Shown in the URL: yoursite.com/<slug> */
  slug: string;
  name: string;
  /** The wallet that receives payments. Payments go straight here. */
  address: Address;
  bio?: string;
  /** Token to receive on Base when supporters pay with SODAX ("USDC" if not set). */
  receive?: string;
};

/**
 * "Pretty" links like /anna.
 *
 * In this prototype there is no database: to give someone a short link,
 * add them here. Anyone can also use a link that contains their wallet
 * address directly (made on the home page), which needs no setup at all.
 *
 * Later: replace this list with a database where creators sign a message
 * with their wallet to prove they own the address before claiming a name.
 */
export const CREATORS: Creator[] = [
  {
    slug: "anna",
    name: "Anna (demo)",
    // Demo address only. Replace with your own testnet wallet to try payments.
    address: "0x000000000000000000000000000000000000dEaD",
    bio: "Open-source builder. This is a demo page; change it in src/config/creators.ts.",
  },
];

export const findCreator = (slug: string) =>
  CREATORS.find((c) => c.slug.toLowerCase() === slug.toLowerCase());
