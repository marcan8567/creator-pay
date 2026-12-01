"use client";

import { useEffect, useState } from "react";
import { formatUnits, type Address, type Hash } from "viem";
import { useAccount, useBalance, useConfig, useReadContract, useSwitchChain } from "wagmi";
import { waitForTransactionReceipt } from "wagmi/actions";
import { erc20Abi } from "viem";
import { CHAIN, txUrl } from "@/config/chain";
import { TOKENS, type TokenSymbol } from "@/config/tokens";
import { pickRoute } from "@/lib/payments";
import { SODAX_ENABLED, type ReceiveToken } from "@/config/sodax";
import { ConnectButton } from "./ConnectButton";
import { SodaxPanel } from "./SodaxPanel";

type Status =
  | { kind: "idle" }
  | { kind: "signing" }
  | { kind: "pending"; hash: Hash }
  | { kind: "done"; hash: Hash }
  | { kind: "error"; message: string };

function DirectPanel({ to, name }: { to: Address; name: string }) {
  const config = useConfig();
  const { address, isConnected, chainId } = useAccount();
  const { switchChainAsync } = useSwitchChain();

  const [token, setToken] = useState<TokenSymbol>("USDC");
  const [amount, setAmount] = useState(TOKENS.USDC.presets[1]);
  const [status, setStatus] = useState<Status>({ kind: "idle" });

  const t = TOKENS[token];
  useEffect(() => setAmount(t.presets[1] ?? t.presets[0]), [t]);

  // Supporter's balance, so we can warn before they try to send.
  const eth = useBalance({ address, chainId: CHAIN.id, query: { enabled: !!address } });
  const usdc = useReadContract({
    address: TOKENS.USDC.address,
    abi: erc20Abi,
    functionName: "balanceOf",
    args: address ? [address] : undefined,
    chainId: CHAIN.id,
    query: { enabled: !!address },
  });
  const balance =
    token === "ETH"
      ? eth.data && formatUnits(eth.data.value, 18)
      : usdc.data !== undefined && formatUnits(usdc.data, 6);

  const isSelf = address?.toLowerCase() === to.toLowerCase();
  const amountOk = /^\d*\.?\d+$/.test(amount) && Number(amount) > 0;
  const busy = status.kind === "signing" || status.kind === "pending";

  async function pay() {
    try {
      setStatus({ kind: "signing" });
      if (chainId !== CHAIN.id) await switchChainAsync({ chainId: CHAIN.id });
      const req = { to, token, amount };
      const hash = await pickRoute(req).pay(config, req);
      setStatus({ kind: "pending", hash });
      const receipt = await waitForTransactionReceipt(config, { hash, chainId: CHAIN.id });
      if (receipt.status !== "success") throw new Error("Transaction failed on-chain");
      setStatus({ kind: "done", hash });
      eth.refetch();
      usdc.refetch();
    } catch (e) {
      const msg = (e as { shortMessage?: string; message?: string }).shortMessage ?? (e as Error).message;
      setStatus({
        kind: "error",
        message: /reject|denied/i.test(msg) ? "You cancelled the transaction in your wallet." : msg,
      });
    }
  }

  if (status.kind === "done") {
    return (
      <div className="stack center">
        <div className="big">🎉</div>
        <h2>Thank you!</h2>
        <p>
          You sent {amount} {token} to {name}. It went straight to their wallet.
        </p>
        <a href={txUrl(status.hash)} target="_blank" rel="noreferrer">View transaction on BaseScan ↗</a>
        <button className="btn btn-ghost" onClick={() => setStatus({ kind: "idle" })}>Send another</button>
      </div>
    );
  }

  return (
    <div className="stack">
      <div className="tabs">
        {(Object.keys(TOKENS) as TokenSymbol[]).map((s) => (
          <button key={s} className={s === token ? "tab active" : "tab"} onClick={() => setToken(s)} disabled={busy}>
            {s}
          </button>
        ))}
      </div>

      <div className="row wrap">
        {t.presets.map((p) => (
          <button key={p} className={p === amount ? "chip active" : "chip"} onClick={() => setAmount(p)} disabled={busy}>
            {p} {token}
          </button>
        ))}
      </div>

      <label className="stack-sm">
        <span>Amount ({token})</span>
        <input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(",", "."))} disabled={busy} />
      </label>

      <ConnectButton />

      {isConnected && (
        <>
          {(token === "ETH" ? eth.error : usdc.error) && (
            <p className="muted small">Couldn&apos;t load your balance: {(token === "ETH" ? eth.error : usdc.error)?.message.split("\n")[0]}</p>
          )}
          {balance !== undefined && balance !== false && (
            <p className="muted small">
              Your balance: {Number(balance).toLocaleString(undefined, { maximumFractionDigits: 6 })} {token}
            </p>
          )}
          {isSelf && <p className="warn">This is your own page. Use another wallet to test a payment.</p>}
          <button className="btn btn-primary" disabled={!amountOk || busy} onClick={pay}>
            {status.kind === "signing"
              ? "Confirm in your wallet…"
              : status.kind === "pending"
                ? "Sending…"
                : `Send ${amountOk ? amount : ""} ${token}`}
          </button>
        </>
      )}

      {status.kind === "pending" && (
        <p className="muted small">
          Waiting for confirmation. <a href={txUrl(status.hash)} target="_blank" rel="noreferrer">Track it ↗</a>
        </p>
      )}
      {status.kind === "error" && <p className="error">{status.message}</p>}
    </div>
  );
}

/**
 * Two ways to pay:
 *  - "On Base": direct transfer of USDC/ETH on Base Sepolia (testnet).
 *  - "Any token": via SODAX, any supported token on any supported chain (mainnet, real money).
 *    Only shown when NEXT_PUBLIC_SODAX_ENABLED=true.
 */
export function PayPanel({ to, name, receive }: { to: Address; name: string; receive: ReceiveToken }) {
  const [mode, setMode] = useState<"base" | "any">("base");
  return (
    <section className="card stack">
      <h2>Support {name}</h2>
      {SODAX_ENABLED && (
        <div className="tabs">
          <button className={mode === "base" ? "tab active" : "tab"} onClick={() => setMode("base")}>
            USDC / ETH on Base (testnet)
          </button>
          <button className={mode === "any" ? "tab active" : "tab"} onClick={() => setMode("any")}>
            Any token, any chain
          </button>
        </div>
      )}
      {SODAX_ENABLED && mode === "any" ? (
        <SodaxPanel to={to} name={name} receive={receive} />
      ) : (
        <DirectPanel to={to} name={name} />
      )}
    </section>
  );
}
