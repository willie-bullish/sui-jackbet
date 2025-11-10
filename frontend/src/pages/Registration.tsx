import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import WalletButton from '../components/WalletButton';
import { useCurrentWallet } from '@mysten/dapp-kit';
import { useUser } from '../hooks/useUser';
import * as api from '../services/api';
import { toast } from 'react-hot-toast';
import AnimatedBackground from '../components/AnimatedBackground';
import PremiumCard from '../components/PremiumCard';
import PremiumButton from '../components/PremiumButton';
import PremiumInput from '../components/PremiumInput';
import PremiumLoader from '../components/PremiumLoader';
import TopBannerAd from '../components/TopBannerAd';
import BottomBannerAd from '../components/BannerAd';

export default function Registration() {
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const { isConnected, currentWallet } = useCurrentWallet();
  const { register, user, loading } = useUser();
  const navigate = useNavigate();
  const [isUsernameAvailable, setIsUsernameAvailable] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [checkingUser, setCheckingUser] = useState(true);
  const [connectingWallet, setConnectingWallet] = useState(false);
  const [totalVerifiedUsers, setTotalVerifiedUsers] = useState(0);
  const [loadingStats, setLoadingStats] = useState(true);

  // Redirect to dashboard if user is already logged in
  useEffect(() => {
    // If we have a user and we're not loading, redirect to dashboard
    if (user && !loading) {
      navigate('/dashboard');
    }
  }, [user, loading, navigate]);

  // Check if user exists when wallet is connected
  useEffect(() => {
    const checkUser = async () => {
      // Don't check if we're already loading or if we already have a user
      if (loading || user) {
        return;
      }
      
      // Check if we have an auth token, if so, we can skip this check
      // and redirect to dashboard directly
      if (localStorage.getItem('authToken')) {
        setCheckingUser(false);
        navigate('/dashboard');
        return;
      }
      
      if (!isConnected || !currentWallet?.accounts?.[0]?.address) {
        setCheckingUser(false);
        return;
      }

      try {
        setCheckingUser(true);
        // First check if user exists through auth endpoint
        const response = await api.verifyWallet(currentWallet.accounts[0].address);
        
        if (!response.success) {
          // Handle disabled account or other errors
          if (response.status === 403) {
            toast.error(response.error || 'Account has been disabled');
            setConnectingWallet(false);
            setCheckingUser(false);
            return;
          } else {
            // Handle other errors
            toast.error(response.error || 'Failed to verify wallet');
          }
        } else if (response.data.isRegistered) {
          // User exists, store token and redirect to dashboard
          if (response.data.token) {
            localStorage.setItem('authToken', response.data.token);
          }
          navigate('/dashboard');
          return;
        } else {
          // User needs to complete registration
          setCheckingUser(false);
          return;
        }
      } catch (error) {
        console.error('Error checking user:', error);
      } finally {
        setCheckingUser(false);
      }
    };

    checkUser();
  }, [isConnected, currentWallet, navigate, loading, user]);

  useEffect(() => {
    if (isConnected) {
      console.log('Wallet connected:', {
        isConnected,
        currentWallet
      });
    }
  }, [isConnected, currentWallet]);

  // Check username availability
  useEffect(() => {
    const checkUsername = async () => {
      if (username.length >= 3) {
        try {
          const available = await api.checkUsername(username);
          setIsUsernameAvailable(available);
        } catch (error) {
          console.error('Error checking username:', error);
        }
      }
    };

    const timeoutId = setTimeout(checkUsername, 500);
    return () => clearTimeout(timeoutId);
  }, [username]);

  // Fetch total verified users count
  useEffect(() => {
    const fetchTotalVerifiedUsers = async () => {
      try {
        setLoadingStats(true);
        const response = await api.getLeaderboard(1, 1); // Get first page with 1 item to get total count
        setTotalVerifiedUsers(response.total || 0);
      } catch (error) {
        console.error('Error fetching total verified users:', error);
        setTotalVerifiedUsers(0);
      } finally {
        setLoadingStats(false);
      }
    };

    fetchTotalVerifiedUsers();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!username || !email) {
      console.log('Missing form fields');
      return;
    }

    if (!isConnected || !currentWallet?.accounts?.[0]) {
      console.log('Wallet not connected');
      return;
    }

    if (!isUsernameAvailable) {
      console.log('Username not available');
      return;
    }

    try {
      setIsSubmitting(true);
      console.log('Registering user...');
      
      // Get referral code from URL if any
      const urlParams = new URLSearchParams(window.location.search);
      const referralCode = urlParams.get('ref');
      
      console.log('Registration data:', {
        username,
        email,
        walletAddress: currentWallet.accounts[0].address,
        referralCode: referralCode || undefined
      });

      // Register user with wallet address
      await register({
        username,
        email,
        walletAddress: currentWallet.accounts[0].address,
        referralCode: referralCode || undefined
      });
      
      // Redirect to dashboard
      navigate('/dashboard');
    } catch (error) {
      console.error('Registration failed:', error);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Don't render anything while checking user status
  if (checkingUser) {
    return (
      <div className="min-h-screen bg-betting-darker flex items-center justify-center">
        <PremiumLoader 
          size="xl" 
          variant="spinner" 
          text="Checking wallet status..." 
        />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-betting-darker relative overflow-hidden">
      {/* Animated Background */}
      <AnimatedBackground />
            {/* Top Banner Ad */}
            <div className="relative">
        <TopBannerAd />
      </div>
      {/* Floating geometric elements */}
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute top-20 left-20 w-32 h-32 border border-neon-blue/20 rounded-full animate-float" />
        <div className="absolute top-40 right-32 w-24 h-24 border border-neon-purple/20 rotate-45 animate-float-fast" />
        <div className="absolute bottom-32 left-32 w-20 h-20 border border-neon-pink/20 rounded-full animate-float" />
        <div className="absolute bottom-20 right-20 w-28 h-28 border border-neon-green/20 rotate-12 animate-float-fast" />
      </div>

      {/* Content */}
      <div className="relative min-h-screen flex items-center justify-center p-4 z-10">
        <div className="w-full max-w-2xl">
          {/* Hero Section */}
          <div className="text-center mb-12 animate-fade-in">
            <h1 className="text-5xl md:text-6xl font-bold mb-4 animate-slide-down">
              <span className="bg-gradient-to-r from-neon-blue via-neon-purple to-neon-pink bg-clip-text text-transparent">
                SUI JackBet Pre-Season
              </span>
            </h1>
            
            {/* Stats */}
            <div className="flex justify-center space-x-8 mt-8 animate-slide-up" style={{ animationDelay: '0.6s' }}>
              <div className="text-center">
                <div className="text-2xl font-bold text-neon-blue">
                  {loadingStats || totalVerifiedUsers === 0 ? '...' : `${totalVerifiedUsers.toLocaleString()}`}
                </div>
                <div className="text-sm text-gray-400">Verified Participants</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-neon-pink">10M $SJB</div>
                <div className="text-sm text-gray-400">Prize Pool</div>
              </div>
            </div>
          </div>

          {/* Registration Card */}
          <PremiumCard 
            variant="premium" 
            glowColor="blue"
            className="animate-scale-in"
            style={{ animationDelay: '0.8s' }}
          >
            <div className="text-center mb-8">
              <h3 className="text-2xl font-bold text-white mb-2">
                Join the Revolution
              </h3>
            </div>
            
            <div className="flex flex-col items-center justify-center mb-8">
              <WalletButton />
              {isConnected && (
                <div className="flex items-center space-x-2 mt-4 p-3 bg-neon-green/10 border border-neon-green/30 rounded-xl">
                  <div className="w-2 h-2 rounded-full bg-neon-green animate-pulse" />
                  <p className="text-sm text-neon-green font-mono">
                    Wallet connected: {currentWallet?.accounts?.[0]?.address?.slice(0, 6)}...{currentWallet?.accounts?.[0]?.address?.slice(-4)}
                  </p>
                </div>
              )}
            </div>

            {isConnected && (
              <form onSubmit={handleSubmit} className="space-y-6">
                <PremiumInput
                  label="Username"
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Choose your username"
                  required
                  pattern="^[a-zA-Z0-9_]{3,16}$"
                  title="Username must be 3-16 characters long and can only contain letters, numbers, and underscores"
                  variant="premium"
                  success={username.length >= 3 && isUsernameAvailable}
                  error={!isUsernameAvailable && username.length >= 3 ? 'Username is not available' : undefined}
                  icon={
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                    </svg>
                  }
                />
                <p className="text-xs text-gray-500 -mt-4">
                  3-16 characters, letters, numbers, and underscores only
                </p>

                <PremiumInput
                  label="Email Address"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Enter your email address"
                  required
                  variant="premium"
                  icon={
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 4.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                    </svg>
                  }
                />

                <PremiumButton
                  type="submit"
                  variant="premium"
                  disabled={isSubmitting || !isUsernameAvailable}
                  loading={isSubmitting}
                  fullWidth
                  className="mt-8"
                >
                  {isSubmitting ? 'Creating Account...' : 'Join Waitlist'}
                </PremiumButton>

                <div className="text-center">
                  <p className="text-sm text-gray-400 mb-4">
                    Connect your social accounts after registration to earn XP and improve your position!
                  </p>
                  <div className="flex items-center justify-center space-x-4 text-xs text-gray-500">
                    <div className="flex items-center space-x-1">
                      <div className="w-2 h-2 rounded-full bg-neon-blue animate-pulse" />
                      <span>Secure</span>
                    </div>
                    <div className="flex items-center space-x-1">
                      <div className="w-2 h-2 rounded-full bg-neon-purple animate-pulse" />
                      <span>Fast</span>
                    </div>
                    <div className="flex items-center space-x-1">
                      <div className="w-2 h-2 rounded-full bg-neon-pink animate-pulse" />
                      <span>Decentralized</span>
                    </div>
                  </div>
                </div>
              </form>
            )}

            {!isConnected && (
              <div className="text-center">
                <p className="text-gray-400 mb-6">
                  Connect your wallet to login or register and join the pre-season phase!
                </p>
                <div className="flex items-center justify-center space-x-2 text-xs text-gray-500">
                  <div className="w-2 h-2 rounded-full bg-neon-blue animate-pulse" />
                  <span>Powered by Sui Blockchain</span>
                </div>
              </div>
            )}
          </PremiumCard>
        </div>
      </div>

      {/* Bottom Banner Ad */}
      <div className="relative z-20 mt-4">
        <BottomBannerAd />
      </div>
    </div>
  );
}