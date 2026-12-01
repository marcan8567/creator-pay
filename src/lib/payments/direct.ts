import { erc20Abi, parseUnits } from "viem";
import { sendTransaction, writeContract } from "wagmi/actions";
import { CHAIN } from "@/config/chain";
import { TOKENS } from "@/config/tokens";
import type { PaymentRoute } from "./types";

/** Direct wallet-to-wallet transfer on Base. No contract of ours in between. */
export const directRoute: PaymentRoute = {
  id: "direct",
  supports: (req) => req.token in TOKENS,
  pay: async (config, { to, token, amount }) => {
    const t = TOKENS[token];
    const value = parseUnits(amount, t.decimals);
    if (value <= 0n) throw new Error("Amount must be greater than 0");

    if (!t.address) {
      // Native ETH: a plain transfer.
      return sendTransaction(config, { to, value, chainId: CHAIN.id });
    }

    // ERC-20 (USDC): call transfer(to, amount) on the token contract.
    return writeContract(config, {
      address: t.address,
      abi: erc20Abi,
      functionName: "transfer",
      args: [to, value],
      chainId: CHAIN.id,
    });
  },
};
