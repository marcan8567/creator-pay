/**
 * "Pay with any token on any chain" through SODAX (https://docs.sodax.com).
 *
 * How it works, in plain words:
 *  1. The supporter picks a token on some chain (e.g. USDT on Arbitrum).
 *  2. We ask SODAX for a quote: how much the creator will get in their token on Base.
 *  3. The supporter's wallet signs a "swap intent": it deposits the supporter's tokens into the
 *     SODAX protocol contract with the instruction "deliver at least X USDC on Base to <creator>".
 *  4. A SODAX solver fills it and sends the tokens straight to the creator's wallet.
 *
 * This app never holds funds or keys: the supporter signs, SODAX's contracts and solvers move the
 * money, and the creator's address is written into the signed intent as the recipient.
 *
 * The SDK is large, so it is only downloaded when someone opens the SODAX option.
 */
import type { Sodax, XToken } from "@sodax/sdk";
import { parseUnits, type Address, type Hash } from "viem";
import type { Config } from "wagmi";
import {
  DEST_CHAIN,
  PARTNER_FEE,
  SLIPPAGE_BPS,
  sourceChain,
  type ReceiveToken,
  type SodaxChainKey,
} from "@/config/sodax";
import type { ChainId } from "@/lib/wagmi";
import { wagmiWalletProvider } from "./wallet";

export type { XToken };

let sodaxPromise: Promise<{ sodax: Sodax; sdk: typeof import("@sodax/sdk") }> | undefined;

/** One shared SODAX client, created on first use. */
export function loadSodax() {
  sodaxPromise ??= (async () => {
    const sdk = await import("@sodax/sdk");
    const sodax = new sdk.Sodax(
      PARTNER_FEE
        ? { swaps: { partnerFee: { address: PARTNER_FEE.address, percentage: PARTNER_FEE.bps } } }
        : undefined,
    );
    const init = await sodax.initialize();
    if (!init.ok) throw new Error("Could not start SODAX. Please reload the page.");
    return { sodax, sdk };
  })();
  sodaxPromise.catch(() => (sodaxPromise = undefined));
  return sodaxPromise;
}

/** Tokens SODAX can swap on a chain. */
export async function tokensOn(chain: SodaxChainKey): Promise<readonly XToken[]> {
  const { sodax } = await loadSodax();
  return sodax.swaps.getSupportedSwapTokensByChainId(chain);
}

export async function receiveTokenInfo(symbol: ReceiveToken): Promise<XToken> {
  const t = (await tokensOn(DEST_CHAIN.key)).find((x) => x.symbol === symbol);
  if (!t) throw new Error(`SODAX doesn't support ${symbol} on Base right now`);
  return t;
}

export type SodaxQuote = {
  from: XToken;
  to: XToken;
  inputAmount: bigint;
  /** What the creator should receive (after all fees), in `to` units. */
  expectedOut: bigint;
  /** The least the creator will receive; below this the swap is not filled. */
  minOut: bigint;
  /** Integrator fee taken from the input (0 when switched off). In `from` units. */
  partnerFee: bigint;
  /** SODAX protocol fee upper bound (0.1%); already included in `expectedOut`. In `from` units. */
  protocolFeeMax: bigint;
  quotedAt: number;
};

export async function getQuote(from: XToken, to: XToken, amount: string): Promise<SodaxQuote> {
  const { sodax } = await loadSodax();
  const inputAmount = parseUnits(amount, from.decimals);
  if (inputAmount <= 0n) throw new Error("Amount must be greater than 0");

  const res = await sodax.swaps.getQuote({
    token_src: from.address,
    token_src_blockchain_id: from.chainKey,
    token_dst: to.address,
    token_dst_blockchain_id: to.chainKey,
    amount: inputAmount,
    quote_type: "exact_input",
  });
  if (!res.ok) throw new Error(quoteErrorText(res.error.detail.code, res.error.detail.message));

  const expectedOut = res.value.quoted_amount;
  return {
    from,
    to,
    inputAmount,
    expectedOut,
    minOut: (expectedOut * BigInt(10_000 - SLIPPAGE_BPS)) / 10_000n,
    partnerFee: sodax.swaps.getPartnerFee(inputAmount),
    protocolFeeMax: sodax.swaps.getSolverFee(inputAmount),
    quotedAt: Date.now(),
  };
}

function quoteErrorText(code: number, message: string) {
  switch (code) {
    case -4:
      return "There is no route between these two tokens right now. Try another token.";
    case -5:
    case -8:
      return "Not enough liquidity for this amount right now. Try a smaller amount or another token.";
    case -999:
      return "Couldn't reach SODAX to get a price. Check your connection and try again.";
    default:
      return `SODAX couldn't quote this payment (${message || code}).`;
  }
}

export type PayEvent =
  | { kind: "tx-sent"; hash: Hash; isApproval: boolean }
  | { kind: "submitted"; srcTxHash: string }
  | { kind: "status"; state: "pending" | "solved" | "failed" };

/**
 * Ask the supporter's wallet to approve (if needed) and sign the swap, then wait for SODAX to deliver.
 * Resolves when the creator has been paid. Throws a readable error otherwise.
 */
export async function paySodax(
  config: Config,
  { quote, from, to }: { quote: SodaxQuote; from: Address; to: Address },
  onEvent: (e: PayEvent) => void,
): Promise<{ srcTxHash: string }> {
  const { sodax, sdk } = await loadSodax();
  const chain = sourceChain(quote.from.chainKey as SodaxChainKey);

  let swapTxHash: Hash | undefined;
  const walletProvider = wagmiWalletProvider(config, chain.chain.id as ChainId, (tx) => {
    // The first transaction to the token contract is the approval; anything else is the payment.
    const isApproval = tx.to.toLowerCase() === quote.from.address.toLowerCase();
    if (!isApproval) swapTxHash = tx.hash;
    onEvent({ kind: "tx-sent", hash: tx.hash, isApproval });
  });

  const deadline = await sodax.swaps.getSwapDeadline();
  const params = {
    inputToken: quote.from.address,
    outputToken: quote.to.address,
    inputAmount: quote.inputAmount,
    minOutputAmount: quote.minOut,
    deadline: deadline.ok ? deadline.value : BigInt(Math.floor(Date.now() / 1000) + 600),
    allowPartialFill: false,
    srcChainKey: quote.from.chainKey,
    dstChainKey: quote.to.chainKey,
    srcAddress: from,
    dstAddress: to, // the creator: SODAX delivers here, never to us
    data: "0x" as const,
  };

  let res;
  try {
    res = await sodax.swaps.swapWithApproval({ params, walletProvider, allowAccountUpgrade: false });
  } catch (e) {
    throw new Error(readable(e, swapTxHash));
  }
  if (!res.ok) throw new Error(readable(res.error, swapTxHash));

  const srcTxHash = res.value.intentDeliveryInfo.srcTxHash;
  onEvent({ kind: "submitted", srcTxHash });

  // Track until the solver has delivered to the creator (usually well under a minute).
  const started = Date.now();
  while (Date.now() - started < 10 * 60_000) {
    const st = await sodax.swaps.getDetailedStatus({ srcChainKey: quote.from.chainKey, srcTxHash });
    if (st.ok) {
      const { state } = sdk.summarizeSwapStatus(st.value);
      onEvent({ kind: "status", state });
      if (state === "solved") return { srcTxHash };
      if (state === "failed")
        throw new Error(
          "SODAX couldn't complete this swap (often the price moved more than allowed). " +
            "Your tokens are not lost: unfilled payments can be refunded through SODAX. Don't pay again yet.",
        );
    }
    await new Promise((r) => setTimeout(r, 5_000));
  }
  throw new Error("This is taking longer than usual. Your payment was sent; check the link below before paying again.");
}

function readable(err: unknown, swapTxHash?: Hash): string {
  const text = String(
    (err as { cause?: { shortMessage?: string; message?: string } })?.cause?.shortMessage ??
      (err as { cause?: { message?: string } })?.cause?.message ??
      (err as { message?: string })?.message ??
      err,
  );
  if (/reject|denied|cancel/i.test(text)) return "You cancelled the transaction in your wallet.";
  if (/insufficient funds|exceeds balance|insufficient balance/i.test(text))
    return "Not enough balance for this payment plus the network fee.";
  if (swapTxHash)
    return "Your payment was sent but SODAX hasn't confirmed it yet. Don't pay again: check the transaction link below.";
  return text.split("\n")[0];
}
