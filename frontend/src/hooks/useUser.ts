import { useState, useEffect } from 'react';
import { useCurrentWallet } from '@mysten/dapp-kit';
import * as api from '../services/api';

export interface User {
  id: string;
  username: string;
  email: string;
  walletAddress: string;
  xp: number;
  referralCode: string;
  lastDailyCheckin: string | null;
  createdAt: string;
  updatedAt: string;
  Tasks?: api.Task[];
  referrals?: api.Referral[];
  twitterUsername?: string;
  discordUsername?: string;
  telegramUsername?: string;
  gmailConnected: boolean;
  suiBalance: string;
  suijackBalance: string;
  position?: number;
  isAdmin?: boolean;
}

interface RegisterParams {
  username: string;
  email: string;
  walletAddress: string;
  referralCode?: string;
}

export function useUser() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const { currentWallet, isConnected } = useCurrentWallet();

  useEffect(() => {
    const fetchUser = async () => {
      // Check if we have an auth token first
      const authToken = localStorage.getItem('authToken');
      const walletAddress = currentWallet?.accounts?.[0]?.address;
      
      if (authToken) {
        try {
          setLoading(true);
          // If we have a token, try to get user data directly
          // This will work even if wallet is not connected in current session
          let userData;
          
          if (walletAddress) {
            // If wallet is connected, use the wallet address
            userData = await api.getUser(walletAddress);
          } else {
            // If wallet is not connected but we have a token, try to get user from token
            userData = await api.getUserFromToken();
          }
          
          if (userData) {
            setUser({
              ...userData,
              createdAt: userData.createdAt || new Date().toISOString(),
              updatedAt: userData.updatedAt || new Date().toISOString()
            });
            localStorage.setItem('isRegistered', 'true');
            setLoading(false);
            return; // Exit early since we successfully got the user
          }
        } catch (error) {
          console.error('Error fetching user with token:', error);
          // Don't clear the token here, just continue to wallet verification as fallback
        }
      }
      
      // If no token or token failed, try wallet verification
      if (walletAddress) {
        try {
          // First verify the wallet and get a token
          const authResponse = await api.verifyWallet(walletAddress);
          if (authResponse.success && authResponse.data?.token) {
            // Store the token
            localStorage.setItem('authToken', authResponse.data.token);
            
            // Now fetch user data with the token
            const userData = await api.getUser(walletAddress);
            if (userData) {
              setUser({
                ...userData,
                createdAt: userData.createdAt || new Date().toISOString(),
                updatedAt: userData.updatedAt || new Date().toISOString()
              });
              localStorage.setItem('isRegistered', 'true');
            } else {
              setUser(null);
              localStorage.removeItem('isRegistered');
              // Don't remove the token here as it might be valid for other operations
            }
          } else if (authResponse.success && authResponse.data?.isRegistered === false) {
            // User exists but no token (shouldn't happen)
            setUser(null);
            localStorage.removeItem('isRegistered');
            // Don't remove the token here as it might be valid for other operations
          }
        } catch (error) {
          console.error('Error fetching user:', error);
          setUser(null);
          localStorage.removeItem('isRegistered');
          // Don't remove the token here as it might be valid for other operations
        } finally {
          setLoading(false);
        }
      } else {
        // No wallet connected and no token or token failed
        setLoading(false);
        
        // Only clear user state if we don't have a token
        // This prevents the user from being logged out when the wallet is disconnected
        if (!authToken) {
          setUser(null);
          localStorage.removeItem('isRegistered');
        }
      }
    };

    // Always try to fetch user data on component mount, but only once
    fetchUser();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // Empty dependency array to run only once on mount

  const register = async (params: RegisterParams) => {
    try {
      console.log('Registering user with params:', params);
      
      // Make sure referralCode is properly passed if it exists
      const registrationData = {
        ...params,
        referralCode: params.referralCode ? params.referralCode.trim() : undefined
      };
      
      console.log('Sending registration data to API:', registrationData);
      const userData = await api.registerUser(registrationData);
      console.log('Registration successful, received user data:', userData);
      
      setUser({
        ...userData,
        createdAt: userData.createdAt || new Date().toISOString(),
        updatedAt: userData.updatedAt || new Date().toISOString()
      });
      
      // Get a new token after registration
      const authResponse = await api.verifyWallet(params.walletAddress);
      if (authResponse.success && authResponse.data?.token) {
        localStorage.setItem('authToken', authResponse.data.token);
        localStorage.setItem('isRegistered', 'true');
      }
      
      return userData;
    } catch (error) {
      console.error('Registration failed:', error);
      localStorage.removeItem('isRegistered');
      localStorage.removeItem('authToken');
      throw error;
    } finally {
      setLoading(false);
    }
  };

  const completeTask = async (taskId: string) => {
    if (!user) {
      throw new Error('User not found');
    }

    try {
      console.log('Completing task with ID:', taskId, 'for user:', user.id);
      const updatedUser = await api.completeTask(user.id, taskId);
      console.log('Task completed, received updated user:', updatedUser);
      
      setUser({
        ...updatedUser,
        createdAt: updatedUser.createdAt || user.createdAt,
        updatedAt: updatedUser.updatedAt || new Date().toISOString()
      });
      return updatedUser;
    } catch (error) {
      console.error('Error completing task:', error);
      throw error;
    }
  };

  const refreshUser = async () => {
    if (!user) {
      throw new Error('User not found');
    }

    try {
      const walletAddress = currentWallet?.accounts?.[0]?.address;
      if (!walletAddress) {
        throw new Error('Wallet not connected');
      }

      const userData = await api.getUser(walletAddress);
      if (userData) {
        setUser({
          ...userData,
          createdAt: userData.createdAt || user.createdAt,
          updatedAt: userData.updatedAt || new Date().toISOString()
        });
      }
      return userData;
    } catch (error) {
      console.error('Error refreshing user:', error);
      throw error;
    }
  };

  return { user, loading, register, completeTask, refreshUser, setUser };
}
