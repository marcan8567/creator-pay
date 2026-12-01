import type { EvmRawTransaction, EvmRawTransactionReceipt, EvmSendTransactionOptions, IEvmWalletProvider } from "@sodax/sdk";
import type { Address, Hash } from "viem";
import type { Config } from "wagmi";
import { getAccount, sendTransaction, switchChain, waitForTransactionReceipt } from "wagmi/actions";

import type { ChainId } from "@/lib/wagmi";

/**
 * Lets the SODAX SDK use the supporter's already-connected browser wallet (through wagmi).
 *
 * This is NOT a wallet of ours: it only forwards each transaction to the supporter's wallet,
 * which shows it and asks them to sign. We never see or store a key.
 *
 * `onSent` lets the UI show a "track it" link as soon as a transaction is broadcast.
 */
export function wagmiWalletProvider(
  config: Config,
  chainId: ChainId,
  onSent?: (tx: { hash: Hash; to: Address }) => void,
): IEvmWalletProvider {
  return {
    chainType: "EVM",

    async getWalletAddress() {
      const { address } = getAccount(config);
      if (!address) throw new Error("Wallet not connected");
      return address;
    },

    async sendTransaction(tx: EvmRawTransaction, options?: EvmSendTransactionOptions) {
      const target = (options?.expectedChainId ?? chainId) as ChainId;
      if (getAccount(config).chainId !== target) await switchChain(config, { chainId: target });
      const hash = await sendTransaction(config, {
        account: tx.from,
        to: tx.to,
        data: tx.data,
        value: tx.value,
        chainId: target,
      });
      onSent?.({ hash, to: tx.to });
      return hash;
    },

    async waitForTransactionReceipt(hash: Hash): Promise<EvmRawTransactionReceipt> {
      const r = await waitForTransactionReceipt(config, { hash, chainId });
      return {
        transactionHash: r.transactionHash,
        transactionIndex: r.transactionIndex.toString(),
        blockHash: r.blockHash,
        blockNumber: r.blockNumber.toString(),
        from: r.from,
        to: r.to,
        cumulativeGasUsed: r.cumulativeGasUsed.toString(),
        gasUsed: r.gasUsed.toString(),
        contractAddress: r.contractAddress ?? null,
        // Same shape as SODAX's own EvmWalletProvider: numbers as decimal strings.
        logs: r.logs.map((l) => ({
          ...l,
          blockNumber: l.blockNumber?.toString() ?? null,
          logIndex: l.logIndex?.toString() ?? null,
          transactionIndex: l.transactionIndex?.toString() ?? null,
        })) as unknown as EvmRawTransactionReceipt["logs"],
        logsBloom: r.logsBloom,
        status: r.status,
        type: r.type,
        effectiveGasPrice: r.effectiveGasPrice.toString(),
      };
    },
  };
}
