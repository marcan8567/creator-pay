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
  components/          ConnectButton, CreateLink, PayPanel, SodaxPanel
  config/
    chain.ts           which network (Base Sepolia) + explorer links
    tokens.ts          accepted tokens (USDC, ETH) and preset amounts
    creators.ts        list of /slug creators
    sodax.ts           SODAX on/off switch, chains, receive tokens, fee settings
  lib/
    payments/
      types.ts         the "PaymentRoute" interface
      direct.ts        direct transfer on Base (testnet)
      index.ts         picks a route for each payment
      sodax/           "any token, any chain" via SODAX (mainnet, optional)
    wagmi.ts           wallet connection setup
```

**SODAX** ("pay with any token on any chain") lives in `src/lib/payments/sodax/` and
`src/components/SodaxPanel.tsx`. See the next section.

## Pay with any token on any chain (SODAX, optional)

With this switched on, the payment page gets a second tab, **"Any token, any chain"**.
A supporter can pay with e.g. USDT on Arbitrum or ETH on Optimism, and the creator receives
**USDC on Base** (or EURC, ETH or cbBTC, which the creator picks when making the link).

How a payment works:

1. The supporter picks a network, a token and an amount.
2. The page asks SODAX for a price and shows, **before anything is signed**: what the creator
   receives, the guaranteed minimum (1% price buffer), the SODAX protocol fee (0.01 to 0.1%),
   the integrator fee if you turned it on, and the route (e.g. `USDT on Arbitrum → SODAX swap → USDC on Base → creator`).
3. The supporter's wallet signs up to two transactions: a one-time token approval and the payment.
4. SODAX swaps and delivers straight to the creator's wallet. The page tracks this and shows "Thank you" when delivered.

Still non-custodial: the supporter signs, SODAX's contracts and solvers move the funds, and the
creator's address is written into the signed payment as the recipient. CreatorPay never holds funds or keys.
If a swap can't be filled (e.g. the price moved too much), the funds stay in SODAX's contract under the
supporter's control (they can cancel the payment to get them back), never with us.

### Important: SODAX is mainnet only

SODAX has **no testnet**. This option moves **real money**, so it is **off by default**.
The direct "USDC / ETH on Base" tab keeps working on Base Sepolia testnet as before.

Safest way to test:

1. Run it **on your own computer** first (not on the public Vercel site): in `.env.local` set
   `NEXT_PUBLIC_SODAX_ENABLED=true`, then `npm run dev`.
2. You can look at prices without spending anything: quotes are free and nothing is signed until you press Pay.
3. For a real test, use a **fresh wallet with only a few euros** in it (e.g. 2–3 USDC on Arbitrum plus a
   little ETH for gas), and make the creator link point to **another wallet of your own**.
4. Pay, check the "Thank you" screen, and confirm on BaseScan that the creator wallet received the token.
5. Only after that, consider setting the same variable on Vercel.

The creator receives on **Base mainnet at the same address**. That's fine for normal wallets
(MetaMask, Rabby, Coinbase Wallet). Don't use a smart-contract wallet (like a Safe) that only exists on another network.

### Integrator fee (off by default)

SODAX lets an app add a small fee to each swap. This could become CreatorPay's revenue.
It's **off** unless you set both `NEXT_PUBLIC_SODAX_PARTNER_FEE_ADDRESS` and
`NEXT_PUBLIC_SODAX_PARTNER_FEE_BPS` (50 = 0.5%, capped at 1%). When on, the fee is shown to the supporter
before they sign. SODAX credits it to that address on Sonic (its hub chain); you claim it there later.
The app never touches it.

**Before turning it on:** charging a fee on crypto swaps can change your legal situation in the EU (MiCA).
Get a short opinion from a lawyer or your local regulator (BaFin in Germany) first.

## Optional: your own RPC

The app uses Base Sepolia's free public connection. If it's slow or rate-limited, copy
`.env.example` to `.env.local` and paste an RPC URL from a provider such as Alchemy.

## Going to mainnet (later, not now)

Change `baseSepolia` to `base` in `src/config/chain.ts`, update the USDC address in
`src/config/tokens.ts` to Base mainnet USDC, and the explorer URL. Do this only after more testing.
