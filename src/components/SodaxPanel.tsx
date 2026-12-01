"use client";

import { useEffect, useMemo, useState } from "react";
import { erc20Abi, formatUnits, zeroAddress, type Address, type Hash } from "viem";
import { useAccount, useBalance, useConfig, useReadContract } from "wagmi";
import {
  DEST_CHAIN,
  PARTNER_FEE,
  SLIPPAGE_BPS,
  SOURCE_CHAINS,
  explorerAddress,
  explorerTx,
  sourceChain,
  type ReceiveToken,
  type SodaxChainKey,
} from "@/config/sodax";
import { getQuote, paySodax, receiveTokenInfo, tokensOn, type SodaxQuote, type XToken } from "@/lib/payments/sodax";
import type { ChainId } from "@/lib/wagmi";
import { ConnectButton } from "./ConnectButton";

type Status =
  | { kind: "idle" }
  | { kind: "signing"; step: "approve" | "pay" }
  | { kind: "approving"; hash: Hash }
  | { kind: "sending"; hash: Hash }
  | { kind: "delivering"; hash: string }
  | { kind: "done"; hash: string }
  | { kind: "error"; message: string; hash?: string };

const fmt = (v: bigint, decimals: number, max = 6) =>
  Number(formatUnits(v, decimals)).toLocaleString(undefined, { maximumFractionDigits: max });

export function SodaxPanel({ to, name, receive }: { to: Address; name: string; receive: ReceiveToken }) {
  const config = useConfig();
  const { address, isConnected } = useAccount();

  const [chainKey, setChainKey] = useState<SodaxChainKey>("0xa4b1.arbitrum");
  const [tokens, setTokens] = useState<readonly XToken[]>([]);
  const [fromSymbol, setFromSymbol] = useState("USDC");
  const [destToken, setDestToken] = useState<XToken>();
  const [amount, setAmount] = useState("5");
  const [quote, setQuote] = useState<SodaxQuote>();
  const [quoteError, setQuoteError] = useState<string>();
  const [quoting, setQuoting] = useState(false);
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const [loadError, setLoadError] = useState<string>();

  const chain = sourceChain(chainKey);
  const from = tokens.find((t) => t.symbol === fromSymbol);
  const sameAsDest = !!from && !!destToken && from.chainKey === destToken.chainKey && from.address.toLowerCase() === destToken.address.toLowerCase();
  const amountOk = /^\d*\.?\d+$/.test(amount) && Number(amount) > 0;
  const busy = !["idle", "error"].includes(status.kind);

  // Load the token lists (this also downloads the SODAX SDK the first time).
  useEffect(() => {
    receiveTokenInfo(receive).then(setDestToken, (e) => setLoadError((e as Error).message));
  }, [receive]);
  useEffect(() => {
    let alive = true;
    tokensOn(chainKey).then(
      (list) => {
        if (!alive) return;
        const usable = list.filter((t) => t.access !== "withdrawOnly");
        setTokens(usable);
        setFromSymbol((s) => (usable.some((t) => t.symbol === s) ? s : (usable.find((t) => t.symbol === "USDC") ?? usable[0])?.symbol ?? ""));
      },
      (e) => setLoadError((e as Error).message),
    );
    return () => {
      alive = false;
    };
  }, [chainKey]);

  // Get a fresh quote when the inputs change (short pause while typing), and every 30 seconds.
  useEffect(() => {
    if (busy) return; // keep the quote on screen while paying
    setQuote(undefined);
    setQuoteError(undefined);
    if (!from || !destToken || !amountOk || sameAsDest) return;
    let alive = true;
    const run = () => {
      setQuoting(true);
      getQuote(from, destToken, amount)
        .then((q) => alive && (setQuote(q), setQuoteError(undefined)))
        .catch((e) => alive && (setQuote(undefined), setQuoteError((e as Error).message)))
        .finally(() => alive && setQuoting(false));
    };
    const first = setTimeout(run, 500);
    const every = setInterval(run, 30_000);
    return () => {
      alive = false;
      clearTimeout(first);
      clearInterval(every);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [from?.address, from?.chainKey, destToken?.address, amount, amountOk, sameAsDest, busy]);

  // Supporter's balance of the chosen token on the chosen chain.
  const isNative = from?.address === zeroAddress;
  const nativeBal = useBalance({ address, chainId: chain.chain.id as ChainId, query: { enabled: !!address && isNative } });
  const tokenBal = useReadContract({
    address: from?.address as Address | undefined,
    abi: erc20Abi,
    functionName: "balanceOf",
    args: address ? [address] : undefined,
    chainId: chain.chain.id as ChainId,
    query: { enabled: !!address && !!from && !isNative },
  });
  const balance = isNative ? nativeBal.data?.value : tokenBal.data;
  const tooLittle = quote && balance !== undefined && balance < quote.inputAmount;

  const route = useMemo(
    () =>
      from && destToken
        ? [`${from.symbol} on ${chain.name}`, "SODAX swap", `${destToken.symbol} on ${DEST_CHAIN.name}`, `${name}'s wallet`]
        : [],
    [from, destToken, chain.name, name],
  );

  async function pay() {
    if (!address || !from || !destToken) return;
    try {
      setStatus({ kind: "signing", step: "pay" });
      // Always pay against a fresh price.
      const q = await getQuote(from, destToken, amount);
      setQuote(q);
      const { srcTxHash } = await paySodax(config, { quote: q, from: address, to }, (e) => {
        if (e.kind === "tx-sent") setStatus(e.isApproval ? { kind: "approving", hash: e.hash } : { kind: "sending", hash: e.hash });
        if (e.kind === "submitted") setStatus({ kind: "delivering", hash: e.srcTxHash });
      });
      setStatus({ kind: "done", hash: srcTxHash });
      nativeBal.refetch();
      tokenBal.refetch();
    } catch (e) {
      setStatus((s) => ({
        kind: "error",
        message: (e as Error).message,
        hash: "hash" in s && s.kind !== "approving" ? s.hash : undefined,
      }));
    }
  }

  if (status.kind === "done" && quote && destToken) {
    return (
      <div className="stack center">
        <div className="big">🎉</div>
        <h2>Thank you!</h2>
        <p>
          You paid {fmt(quote.inputAmount, quote.from.decimals)} {quote.from.symbol} on {chain.name}. SODAX delivered{" "}
          about {fmt(quote.expectedOut, destToken.decimals)} {destToken.symbol} straight to {name}&apos;s wallet on Base.
        </p>
        <a href={explorerTx(chain, status.hash)} target="_blank" rel="noreferrer">Your transaction on {chain.name} ↗</a>
        <a href={explorerAddress(DEST_CHAIN, to)} target="_blank" rel="noreferrer">{name}&apos;s wallet on BaseScan ↗</a>
        <button className="btn btn-ghost" onClick={() => setStatus({ kind: "idle" })}>Send another</button>
      </div>
    );
  }

  return (
    <div className="stack">
      <p className="warn small">
        Real money: this option runs on mainnet (SODAX has no testnet). {name} receives{" "}
        <strong>{receive} on Base</strong>.
      </p>

      {loadError && <p className="error">{loadError}</p>}

      <label className="stack-sm">
        <span>Pay from network</span>
        <select value={chainKey} onChange={(e) => setChainKey(e.target.value as SodaxChainKey)} disabled={busy}>
          {SOURCE_CHAINS.map((c) => (
            <option key={c.key} value={c.key}>{c.name}</option>
          ))}
        </select>
      </label>

      <div className="row wrap">
        <label className="stack-sm grow">
          <span>Token</span>
          <select value={fromSymbol} onChange={(e) => setFromSymbol(e.target.value)} disabled={busy || !tokens.length}>
            {!tokens.length && <option>Loading…</option>}
            {tokens.map((t) => (
              <option key={t.address + t.symbol} value={t.symbol}>{t.symbol} · {t.name}</option>
            ))}
          </select>
        </label>
        <label className="stack-sm grow">
          <span>Amount</span>
          <input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(",", "."))} disabled={busy} />
        </label>
      </div>

      {sameAsDest && (
        <p className="muted small">That&apos;s already {receive} on Base, so no swap is needed. Pick another token or network.</p>
      )}

      {/* Quote, fees and route, shown before anything is signed. */}
      {(quote || quoting || quoteError) && !sameAsDest && (
        <div className="quote stack-sm">
          {quoteError && <p className="error small">{quoteError}</p>}
          {quoting && !quote && <p className="muted small">Getting a price…</p>}
          {quote && destToken && (
            <>
              <div className="quote-row">
                <span>{name} receives about</span>
                <strong>{fmt(quote.expectedOut, destToken.decimals)} {destToken.symbol}</strong>
              </div>
              <div className="quote-row muted small">
                <span>Guaranteed at least</span>
                <span>{fmt(quote.minOut, destToken.decimals)} {destToken.symbol} ({SLIPPAGE_BPS / 100}% price buffer)</span>
              </div>
              <div className="quote-row muted small">
                <span>SODAX protocol fee</span>
                <span>up to {fmt(quote.protocolFeeMax, quote.from.decimals)} {quote.from.symbol} (0.01–0.1%, included)</span>
              </div>
              {PARTNER_FEE && (
                <div className="quote-row muted small">
                  <span>CreatorPay fee ({PARTNER_FEE.bps / 100}%)</span>
                  <span>{fmt(quote.partnerFee, quote.from.decimals)} {quote.from.symbol} (included)</span>
                </div>
              )}
              <div className="quote-row muted small">
                <span>Network fee</span>
                <span>paid in {chain.chain.nativeCurrency.symbol} on {chain.name}, shown by your wallet</span>
              </div>
              <div className="route small">{route.join("  →  ")}</div>
            </>
          )}
        </div>
      )}

      <ConnectButton chain={{ id: chain.chain.id, name: chain.name }} />

      {isConnected && (
        <>
          {balance !== undefined && from && (
            <p className="muted small">
              Your balance on {chain.name}: {fmt(balance, from.decimals)} {from.symbol}
            </p>
          )}
          {tooLittle && <p className="warn small">You don&apos;t have enough {from?.symbol} on {chain.name} for this amount.</p>}
          <button className="btn btn-primary" disabled={!quote || busy || sameAsDest || !!tooLittle} onClick={pay}>
            {status.kind === "signing"
              ? "Confirm in your wallet…"
              : status.kind === "approving"
                ? "Step 1 of 2: allowing SODAX to use your token…"
                : status.kind === "sending"
                  ? "Sending your payment…"
                  : status.kind === "delivering"
                    ? "SODAX is delivering to the creator…"
                    : quote
                      ? `Pay ${amount} ${quote.from.symbol} on ${chain.name}`
                      : "Pay"}
          </button>
          <p className="muted small">
            Your wallet may ask you to switch network, then to sign up to two transactions: a one-time approval
            for the token (not needed for {chain.chain.nativeCurrency.symbol}) and the payment itself.
          </p>
        </>
      )}

      {(status.kind === "approving" || status.kind === "sending" || status.kind === "delivering") && (
        <p className="muted small">
          {status.kind === "approving" ? "Approval sent." : status.kind === "sending" ? "Payment sent." : "Payment received by SODAX, swapping and delivering."}{" "}
          <a href={explorerTx(chain, status.hash)} target="_blank" rel="noreferrer">Track it ↗</a>
        </p>
      )}
      {status.kind === "error" && (
        <p className="error">
          {status.message}{" "}
          {status.hash && (
            <a href={explorerTx(chain, status.hash)} target="_blank" rel="noreferrer">Transaction ↗</a>
          )}
        </p>
      )}
    </div>
  );
}
