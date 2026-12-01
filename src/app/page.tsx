import { CreateLink } from "@/components/CreateLink";

export default function Home() {
  return (
    <div className="stack-lg">
      <section className="hero">
        <h1>Get paid in crypto, straight to your own wallet.</h1>
        <p className="muted">
          A tip jar for creators and open-source builders. Share one link, supporters pay in USDC or ETH on Base,
          and the money lands directly in your wallet.
        </p>
      </section>
      <CreateLink />
      <section className="card stack">
        <h2>2. Share it</h2>
        <p className="muted">
          Put the link in your GitHub README, your bio, or your newsletter. Supporters open it, connect their
          wallet and send. You can see every payment in your wallet or on BaseScan.
        </p>
      </section>
    </div>
  );
}
