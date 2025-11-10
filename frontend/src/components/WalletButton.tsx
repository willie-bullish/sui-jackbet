import { 
  useConnectWallet,
  useDisconnectWallet,
  useWallets,
  useCurrentWallet
} from '@mysten/dapp-kit';
import { useState } from 'react';
import { Dialog } from '@headlessui/react';
import PremiumButton from './PremiumButton';

export default function WalletButton() {
  const { mutate: connect } = useConnectWallet();
  const { mutate: disconnect } = useDisconnectWallet();
  const { currentWallet, isConnected } = useCurrentWallet();
  const wallets = useWallets();
  const [isOpen, setIsOpen] = useState(false);

  const supportedWallets = wallets.filter(wallet => {
    const walletName = wallet.name.toLowerCase();
    return ['slush', 'ethos', 'suiet'].some(name => walletName.includes(name));
  });

  return (
    <div className="relative">
      {isConnected ? (
        <PremiumButton
          variant="secondary"
          onClick={() => disconnect()}
          className="min-w-[200px]"
        >
          <div className="flex items-center justify-center space-x-2">
            <div className="w-2 h-2 rounded-full bg-neon-green animate-pulse" />
            <span className="font-mono text-sm">
              {`${currentWallet?.accounts[0]?.address.slice(0, 6)}...${currentWallet?.accounts[0]?.address.slice(-4)}`}
            </span>
          </div>
        </PremiumButton>
      ) : (
        <PremiumButton
          variant="premium"
          onClick={() => setIsOpen(true)}
          className="min-w-[200px]"
        >
          <div className="flex items-center justify-center space-x-2">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
            </svg>
            <span>Connect Wallet</span>
          </div>
        </PremiumButton>
      )}

      <Dialog
        open={isOpen}
        onClose={() => setIsOpen(false)}
        className="fixed inset-0 z-50 overflow-y-auto"
      >
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm" aria-hidden="true" />
        <div className="flex min-h-screen items-center justify-center p-4">
          <Dialog.Panel className="relative bg-gradient-to-br from-betting-card via-betting-cardHover to-betting-card rounded-2xl p-8 max-w-md mx-auto w-full border border-betting-border/50 shadow-3d-card backdrop-blur-xl animate-scale-in">
            <div className="flex justify-between items-center mb-8">
              <Dialog.Title className="text-2xl font-bold bg-gradient-to-r from-neon-blue to-neon-purple bg-clip-text text-transparent">
                Connect Wallet
              </Dialog.Title>
              <button
                onClick={() => setIsOpen(false)}
                className="text-gray-400 hover:text-white transition-colors duration-200 p-2 rounded-lg hover:bg-white/10"
              >
                <span className="sr-only">Close</span>
                <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
                </svg>
              </button>
            </div>
            
            <div className="space-y-4">
              {supportedWallets.map((wallet, index) => (
                <button
                  key={wallet.name}
                  onClick={() => {
                    connect({ wallet });
                    setIsOpen(false);
                  }}
                  className="w-full flex items-center p-4 rounded-xl hover:bg-betting-border/50 border border-betting-border/50 transition-all duration-300 text-white group hover:border-neon-blue hover:shadow-neon-blue/20 animate-fade-in"
                  style={{ animationDelay: `${index * 100}ms` }}
                >
                  <div className="relative">
                    <img 
                      src={wallet.icon}
                      alt={wallet.name}
                      className="w-10 h-10 mr-4 rounded-lg group-hover:scale-110 transition-transform duration-300"
                    />
                    <div className="absolute inset-0 rounded-lg bg-neon-blue/20 opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                  </div>
                  <span className="font-semibold text-lg">{wallet.name}</span>
                  <div className="ml-auto">
                    <svg className="w-5 h-5 text-gray-400 group-hover:text-neon-blue transition-colors duration-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                    </svg>
                  </div>
                </button>
              ))}
            </div>
            
            <div className="mt-8 pt-6 border-t border-betting-border/50 text-center">
              <p className="text-gray-400 text-sm mb-4">
                New to Sui? Visit{' '}
                <a 
                  href="https://sui.io/downloads" 
                  target="_blank" 
                  rel="noopener noreferrer" 
                  className="text-neon-blue hover:text-neon-purple transition-colors duration-200 font-semibold"
                >
                  sui.io
                </a>{' '}
                to learn more
              </p>
              <div className="flex items-center justify-center space-x-2 text-xs text-gray-500">
                <div className="w-2 h-2 rounded-full bg-neon-blue animate-pulse" />
                <span>Secure • Fast • Decentralized</span>
              </div>
            </div>
          </Dialog.Panel>
        </div>
      </Dialog>
    </div>
  );
}