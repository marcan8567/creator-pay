"use client";

import { useEffect, useState } from "react";
import { useAccount, useConnect, useDisconnect, useSwitchChain } from "wagmi";
import { CHAIN } from "@/config/chain";
import { shortAddress } from "@/lib/links";

export function ConnectButton() {
  const { address, isConnected, chainId } = useAccount();
  const { connect, connectors, isPending, error } = useConnect();
  const { disconnect } = useDisconnect();
  const { switchChain, isPending: switching } = useSwitchChain();

  // Avoid a server/client mismatch: wallet state only exists in the browser.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!mounted) return <button className="btn" disabled>Connect wallet</button>;

  if (!isConnected) {
    const connector = connectors[0];
    return (
      <div className="stack-sm">
        <button
          className="btn"
          disabled={isPending || !connector}
          onClick={() => connector && connect({ connector, chainId: CHAIN.id })}
        >
          {isPending ? "Check your wallet…" : "Connect wallet"}
        </button>
        {error && (
          <p className="error">
            {error.message.includes("Provider not found")
              ? "No browser wallet found. Install MetaMask or Coinbase Wallet extension."
              : error.message.split("\n")[0]}
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="row">
      <span className="pill" title={address}>{shortAddress(address!)}</span>
      {chainId !== CHAIN.id && (
        <button className="btn btn-warn" disabled={switching} onClick={() => switchChain({ chainId: CHAIN.id })}>
          Switch to {CHAIN.name}
        </button>
      )}
      <button className="btn btn-ghost" onClick={() => disconnect()}>Disconnect</button>
    </div>
  );
}
