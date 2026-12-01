import { getAddress, isAddress, type Address } from "viem";

/** Build a shareable link that contains the creator's address directly. */
export function buildPayLink(origin: string, address: Address, name?: string, bio?: string, receive?: string) {
  const url = new URL(`/${getAddress(address)}`, origin);
  if (name?.trim()) url.searchParams.set("name", name.trim().slice(0, 60));
  if (bio?.trim()) url.searchParams.set("bio", bio.trim().slice(0, 200));
  // Token the creator wants to receive when supporters pay through SODAX (USDC is the default).
  if (receive && receive !== "USDC") url.searchParams.set("receive", receive);
  return url.toString();
}

export function toAddress(value: string): Address | null {
  return isAddress(value) ? getAddress(value) : null;
}

export const shortAddress = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`;
