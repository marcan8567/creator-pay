# CreatorPay (prototype)

A tip jar / payment link for creators and open-source builders.
A creator connects their wallet and gets a link. A supporter opens the link,
connects their own wallet and pays in **USDC or ETH on Base**. The money goes
**straight from the supporter's wallet to the creator's wallet**.

> **Non-custodial by design.** This app never holds anyone's funds or keys.
> It only asks the supporter's wallet to send a normal transfer, which the supporter signs.
> This prototype runs on **Base Sepolia testnet**: test tokens have no real value.

## What's in it

| Page | What it does |
| --- | --- |
| `/` | Creator connects a wallet, types a name, copies their payment link |
| `/0x1234…?name=Anna` | Payment page for any wallet address (no signup needed) |
| `/anna` | "Pretty" payment page for creators listed in `src/config/creators.ts` |

## Run it on your computer (step by step)

You need two things installed once:

1. **Node.js** (version 20 or newer): download the "LTS" version from <https://nodejs.org> and install it.
2. **A browser wallet**: [MetaMask](https://metamask.io) or the Coinbase Wallet browser extension.
   Make a **separate test wallet** for this. Never use a wallet that holds real money for testing.

Then open a terminal (Mac: the "Terminal" app; Windows: "PowerShell") and run:

```bash
# 1. Go into the project folder (adjust the path to where you put it)
cd creator-pay

# 2. Download the libraries the app uses (only needed the first time, takes a minute)
npm install

# 3. Start the app
npm run dev
```

Now open <http://localhost:3000> in the browser where your wallet is installed.
To stop the app, go back to the terminal and press `Ctrl + C`.

## Get free test money

To try a payment you need test tokens on **Base Sepolia**:

- **Test ETH** (also needed to pay the tiny network fee): use a Base Sepolia faucet. The Base docs
  (<https://docs.base.org>, search "faucet") list several free ones, e.g. the Coinbase Developer Platform faucet.
- **Test USDC**: <https://faucet.circle.com> (choose "Base Sepolia").

The app asks your wallet to switch to Base Sepolia automatically. If your wallet doesn't
know that network yet, it will offer to add it.

## Try a full payment

1. In your wallet, create **two accounts**: one "creator", one "supporter".
2. With the **creator** account selected, open <http://localhost:3000>, connect, type a name and copy the link.
3. Switch your wallet to the **supporter** account (it needs some test ETH, and test USDC if you pay in USDC).
4. Open the link, pick an amount, press **Send** and confirm in your wallet.
5. You get a "Thank you" screen and a link to the transaction on BaseScan. Check the creator account: the money is there.

## Make a pretty link like `/anna`

Open `src/config/creators.ts` and add an entry with a `slug`, a `name` and the wallet `address`.
Save, and `http://localhost:3000/<slug>` works. (Later this list becomes a database where
creators prove they own the wallet by signing a message.)

## How the code is organised

```
src/
  app/                 pages (home page, [slug] payment page)
  components/          ConnectButton, CreateLink, PayPanel
  config/
    chain.ts           which network (Base Sepolia) + explorer links
    tokens.ts          accepted tokens (USDC, ETH) and preset amounts
    creators.ts        list of /slug creators
  lib/
    payments/
      types.ts         the "PaymentRoute" interface
      direct.ts        today's route: direct transfer on Base
      index.ts         picks a route for each payment
    wagmi.ts           wallet connection setup
```

**Adding SODAX later:** "pay with any token on any chain" becomes a new file
`src/lib/payments/sodax.ts` that implements the same `PaymentRoute` interface and is
added to the list in `src/lib/payments/index.ts`. The pay page stays the same.
The rule stays the same too: the supporter signs, and funds end up in the creator's wallet.

## Optional: your own RPC

The app uses Base Sepolia's free public connection. If it's slow or rate-limited, copy
`.env.example` to `.env.local` and paste an RPC URL from a provider such as Alchemy.

## Going to mainnet (later, not now)

Change `baseSepolia` to `base` in `src/config/chain.ts`, update the USDC address in
`src/config/tokens.ts` to Base mainnet USDC, and the explorer URL. Do this only after more testing.
