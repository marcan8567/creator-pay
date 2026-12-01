import type { Address, Hash } from "viem";
import type { Config } from "wagmi";
import type { TokenSymbol } from "@/config/tokens";

/** What the supporter wants to do: send `amount` of `token` to `to`. */
export type PaymentRequest = {
  to: Address;
  token: TokenSymbol;
  /** Human amount as typed, e.g. "5" or "0.01" */
  amount: string;
};

/**
 * A "route" is one way of getting money from the supporter to the creator.
 *
 * Today there is only `direct`: the supporter's wallet sends the token
 * straight to the creator's wallet on Base.
 *
 * "Pay with any token on any chain" lives in `./sodax/`. It needs more than this
 * interface offers (a quote to show before signing, an approval step, delivery
 * tracking), so it has its own small API and its own panel (SodaxPanel).
 * Every route must keep the golden rule: funds go supporter -> creator,
 * signed by the supporter. This app never holds funds or keys.
 */
export type PaymentRoute = {
  id: string;
  /** Can this route handle the request? */
  supports: (req: PaymentRequest) => boolean;
  /** Ask the supporter's wallet to sign and send. Resolves with the tx hash. */
  pay: (config: Config, req: PaymentRequest) => Promise<Hash>;
};
