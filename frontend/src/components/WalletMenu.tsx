import { useState, useRef, useEffect } from 'react';
import { useCurrentWallet, useDisconnectWallet } from '@mysten/dapp-kit';
import { useNavigate } from 'react-router-dom';
import { useUser } from '../hooks/useUser';

export default function WalletMenu() {
  const { currentWallet, isConnected } = useCurrentWallet();
  const { user } = useUser();
  const disconnectWallet = useDisconnectWallet();
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleCopyAddress = async () => {
    const address = currentWallet?.accounts?.[0]?.address || user?.walletAddress;
    if (address) {
      await navigator.clipboard.writeText(address);
      setIsOpen(false);
    }
  };

  const handleDisconnect = async () => {
    try {
      // Clear all localStorage data related to the user
      const keysToPreserve: string[] = []; // Add any keys you want to preserve here
      
      // Clear all localStorage items except those in keysToPreserve
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && !keysToPreserve.includes(key)) {
          localStorage.removeItem(key);
        }
      }
      
      console.log('All localStorage data cleared on wallet disconnect');
      
      // Then disconnect wallet if connected
      if (isConnected) {
        await disconnectWallet.mutateAsync();
      }
      
      // Close the menu first
      setIsOpen(false);
      
      // Force navigation to the landing page and prevent going back to Dashboard
      window.location.href = '/';
    } catch (error: unknown) {
      console.error('Error disconnecting wallet:', error);
    }
  };

  // Get the wallet address to display - either from connected wallet or user data
  const walletAddress = currentWallet?.accounts?.[0]?.address || user?.walletAddress;
  
  // If we have no wallet address at all, don't render anything
  if (!walletAddress) return null;

  return (
    <div className="relative" ref={menuRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="px-4 py-2 text-sm font-medium text-white bg-betting-dark rounded-lg hover:bg-betting-dark/80 focus:outline-none"
      >
        {walletAddress.slice(0, 6)}...{walletAddress.slice(-4)}
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-2 w-48 rounded-md shadow-lg bg-betting-dark ring-1 ring-black ring-opacity-5">
          <div className="py-1" role="menu" aria-orientation="vertical" aria-labelledby="options-menu">
            <button
              onClick={handleCopyAddress}
              className="block w-full px-4 py-2 text-sm text-white hover:bg-betting-dark/80 text-left"
              role="menuitem"
            >
              Copy Address
            </button>
            <button
              onClick={handleDisconnect}
              className="block w-full px-4 py-2 text-sm text-red-500 hover:bg-betting-dark/80 text-left"
              role="menuitem"
            >
              Disconnect Wallet
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
