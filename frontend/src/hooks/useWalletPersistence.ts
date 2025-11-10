import { useEffect, useRef } from 'react';
import { useCurrentWallet, useConnectWallet, useWallets } from '@mysten/dapp-kit';

export function useWalletPersistence() {
  const { currentWallet, isConnected } = useCurrentWallet();
  const { mutate: connect } = useConnectWallet();
  const wallets = useWallets();
  const hasAttemptedReconnect = useRef(false);

  useEffect(() => {
    // Store wallet connection state
    if (isConnected && currentWallet) {
      localStorage.setItem('walletConnected', 'true');
      localStorage.setItem('walletName', currentWallet.name);
    } else {
      // Only remove these items if we're explicitly disconnected
      // Don't remove on initial load or when wallet is temporarily unavailable
      if (!isConnected && hasAttemptedReconnect.current) {
        localStorage.removeItem('walletConnected');
        localStorage.removeItem('walletName');
      }
    }
  }, [isConnected, currentWallet]);

  useEffect(() => {
    // Restore wallet connection on page load - but only once
    if (!hasAttemptedReconnect.current) {
      const wasConnected = localStorage.getItem('walletConnected') === 'true';
      const walletName = localStorage.getItem('walletName');

      if (wasConnected && walletName && !isConnected) {
        const wallet = wallets.find(w => w.name === walletName);
        if (wallet) {
          connect({ wallet });
        }
      }
      
      // Mark that we've attempted reconnection to prevent future attempts
      hasAttemptedReconnect.current = true;
    }
  }, [connect, isConnected, wallets]);
}