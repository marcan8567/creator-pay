"use client";

import { useEffect, useState } from "react";
import { useAccount } from "wagmi";
import { RECEIVE_TOKENS, SODAX_ENABLED, type ReceiveToken } from "@/config/sodax";
import { buildPayLink } from "@/lib/links";
import { ConnectButton } from "./ConnectButton";

export function CreateLink() {
  const { address, isConnected } = useAccount();
  const [name, setName] = useState("");
  const [bio, setBio] = useState("");
  const [receive, setReceive] = useState<ReceiveToken>("USDC");
  const [origin, setOrigin] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => setOrigin(window.location.origin), []);

  const link = address && origin ? buildPayLink(origin, address, name, bio, SODAX_ENABLED ? receive : undefined) : "";

  async function copy() {
    await navigator.clipboard.writeText(link);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <section className="card stack">
      <h2>1. Create your payment link</h2>
      <p className="muted">
        Connect the wallet you want to be paid into. Supporters send money straight to it.
        We never touch your funds or keys.
      </p>
      <ConnectButton />

      {isConnected && address && (
        <>
          <label className="stack-sm">
            <span>Your name</span>
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Anna" maxLength={60} />
          </label>
          <label className="stack-sm">
            <span>Short description (optional)</span>
            <textarea
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="I build open-source tools for…"
              maxLength={200}
              rows={2}
            />
          </label>
          {SODAX_ENABLED && (
            <label className="stack-sm">
              <span>When supporters pay with another token or chain, you receive</span>
              <select value={receive} onChange={(e) => setReceive(e.target.value as ReceiveToken)}>
                {RECEIVE_TOKENS.map((t) => (
                  <option key={t} value={t}>{t} on Base</option>
                ))}
              </select>
              <span className="muted small">
                Converted by SODAX and sent to this same wallet address on Base mainnet. Use a normal wallet
                (like MetaMask), not a smart-contract wallet that only exists on one network.
              </span>
            </label>
          )}
          <div className="stack-sm">
            <span>Your link</span>
            <code className="link-box">{link}</code>
            <div className="row">
              <button className="btn" onClick={copy}>{copied ? "Copied!" : "Copy link"}</button>
              <a className="btn btn-ghost" href={link} target="_blank" rel="noreferrer">Open page</a>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
