import axios from 'axios';

export const api = axios.create({
  baseURL: `${import.meta.env.VITE_API_URL}/api`,
  withCredentials: true
});

// Add token to all requests if it exists
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('authToken');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Handle token expiration
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response) {
      // Check for version mismatch (admin changed JWT secret)
      if (error.response.data?.code === 'VERSION_MISMATCH') {
        localStorage.removeItem('authToken');
        alert('Please reconnect your wallet to continue.');
        window.location.href = '/';
        return Promise.reject(error);
      }
      
      // Handle expired or invalid tokens
      if (error.response.status === 401 || error.response.status === 403) {
        // Token expired or invalid
        localStorage.removeItem('authToken');
        
        // Clear all user-related data from localStorage
        const keysToPreserve: string[] = []; // Add any keys you want to preserve here
        for (let i = 0; i < localStorage.length; i++) {
          const key = localStorage.key(i);
          if (key && !keysToPreserve.includes(key)) {
            localStorage.removeItem(key);
          }
        }
        
        // If not already on the login page, redirect to it
        if (window.location.pathname !== '/') {
          // Show a message to the user
          alert('Your session has expired. Please reconnect your wallet.');
          
          // Force a hard redirect to the login page
          window.location.replace('/');
          
          // Prevent further API calls
          return Promise.reject(new Error('Session expired, redirecting to login page'));
        }
      }
    }
    return Promise.reject(error);
  }
);

export interface User {
  id: string;
  walletAddress: string;
  username: string;
  email: string;
  xp: number;
  position: number;
  referralCode: string;
  suiBalance: string;
  suiJackBalance: string;
  Tasks: Task[];
  referrals: Referral[];
  lastDailyCheckin: string | null;
  isAdmin?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Task {
  id: string;
  userId: string;
  taskId: string;
  type: 'daily' | 'social' | 'action';
  platform: string;
  completed: boolean;
  xpReward: number;
  username?: string;
  nextClaimTime?: number;
  createdAt: string;
  updatedAt: string;
}

export interface Referral {
  id: string;
  referrerId: string;
  referredId: string;
  createdAt: string;
  updatedAt: string;
}

export interface LeaderboardEntry {
  id: number;
  username: string;
  xp: number;
  position: number;
}

export interface LeaderboardResponse {
  users: LeaderboardEntry[];
  total: number;
  pages: number;
}

// Auth API
export const verifyWallet = async (walletAddress: string, signature?: string) => {
  try {
  const { data } = await api.post('/auth/verify', { walletAddress, signature });
    return { success: true, data };
  } catch (error: any) {
    console.error('Error verifying wallet:', error);
    // Return error information to allow proper handling
    return { 
      success: false, 
      error: error.response?.data?.error || 'Failed to verify wallet',
      status: error.response?.status
    };
  }
};

export const checkUsername = async (username: string) => {
  const { data } = await api.get(`/auth/username/${username}`);
  return data;
};

// User API
export const registerUser = async (userData: {
  walletAddress: string;
  username: string;
  email: string;
  referralCode?: string;
}) => {
  console.log('Sending registration request with data:', JSON.stringify(userData, null, 2));
  try {
    const { data } = await api.post('/users', userData);
    console.log('Registration response:', data);
    return data;
  } catch (error: any) {
    console.error('Registration error details:', error.response?.data || error.message);
    throw error;
  }
};

export const getUser = async (walletAddress: string) => {
  const { data } = await api.get(`/users/wallet/${walletAddress}`);
  return data;
};

export const getUserFromToken = async () => {
  const { data } = await api.get('/users/me');
  return data;
};

export const updateBalances = async (walletAddress: string, data: {
  suiBalance: string;
  suiJackBalance: string;
}) => {
  const response = await api.put(`/users/${walletAddress}/balance`, data);
  return response.data;
};

// Task API
export const completeTask = async (userId: string, taskId: string) => {
  // Convert string userId to number for the API
  const numericUserId = parseInt(userId);
  if (isNaN(numericUserId)) {
    throw new Error('Invalid user ID');
  }

  const { data } = await api.post(
    `/users/${numericUserId}/tasks/${taskId}/complete`
  );
  return data;
};

export const completeDailyCheckinWithXP = async (userId: number): Promise<{ success: boolean, data?: any, error?: string, xpAmount?: number, spinnerSegmentIndex?: number }> => {
  try {
    const response = await api.post('/tasks/daily-checkin', { userId });
    return { 
      success: true, 
      data: response.data,
      xpAmount: response.data.xpAwarded,
      spinnerSegmentIndex: response.data.spinnerSegmentIndex
    };
  } catch (error: any) {
    console.error('Error completing daily check-in with XP:', error);
    return { success: false, error: error.message };
  }
};

export const prepareDailySpinner = async (userId: number): Promise<{ 
  success: boolean, 
  spinnerSegmentIndex?: number, 
  pendingXp?: number,
  error?: string,
  nextClaimTime?: number
}> => {
  try {
    const response = await api.post(`${import.meta.env.VITE_API_URL}/api/tasks/daily-checkin-spinner/prepare`, { userId });
    return { 
      success: true, 
      spinnerSegmentIndex: response.data?.spinnerSegmentIndex,
      pendingXp: response.data?.xpAmount
    };
  } catch (error: any) {
    console.error('Error preparing daily spinner:', error);
    return { 
      success: false, 
      error: error.response?.data?.error || error.message,
      nextClaimTime: error.response?.data?.nextClaimTime
    };
  }
};

export const confirmDailySpinner = async (userId: number): Promise<{ 
  success: boolean, 
  xpAwarded?: number,
  spinnerSegmentIndex?: number,
  data?: any,
  error?: string 
}> => {
  try {
    const response = await api.post(`${import.meta.env.VITE_API_URL}/api/tasks/daily-checkin-spinner/confirm`, { userId });
    return { 
      success: true, 
      xpAwarded: response.data?.xpAwarded,
      spinnerSegmentIndex: response.data?.spinnerSegmentIndex,
      data: response.data
    };
  } catch (error: any) {
    console.error('Error confirming daily spinner:', error);
    return { 
      success: false, 
      error: error.response?.data?.error || error.message 
    };
  }
};

export const resetDailyTask = async (userId: number): Promise<{ success: boolean, error?: string }> => {
  try {
    const response = await api.post(`${import.meta.env.VITE_API_URL}/api/tasks/reset-daily-task`, { userId });
    return { success: true };
  } catch (error: any) {
    console.error('Error resetting daily check-in task:', error);
    return { success: false, error: error.message };
  }
};

export const resetTask = async (userId: number, taskType: string): Promise<{ success: boolean; message?: string; error?: string }> => {
  try {
    let endpoint = '';
    
    switch (taskType) {
      case 'twitter_follow':
        endpoint = `/twitterfollow/reset-follow-task`;
        break;
      case 'twitter_connect':
        endpoint = `/twitter/reset`;
        break;
      case 'discord_join':
        endpoint = `/discord/reset-join-task`;
        break;
      case 'discord_connect':
        endpoint = `/discord/reset-connection`;
        break;
      case 'youtube_subscribe':
        endpoint = `/youtube/reset-task`;
        break;
      case 'telegram_subscribe':
        endpoint = `/telegram/reset-subscribe-task`;
        break;
      case 'telegram_connect':
        endpoint = `/telegram/reset-connection`;
        break;
      case 'telegram_join':
        endpoint = `/telegram/reset-join-task`;
        break;
      case 'twitter_likepost':
        endpoint = `/twitter/reset-likepost-task`;
        break;
      default:
        throw new Error(`Unsupported task type: ${taskType}`);
    }
    
    console.log(`Resetting task ${taskType} with endpoint ${endpoint}`);
    
    // Use the axios instance with the configured interceptors for authentication
    const response = await api.post(endpoint, { userId });
    
    return { 
      success: true, 
      message: response.data.message || `Task ${taskType} reset successfully` 
    };
  } catch (error: any) {
    console.error(`Error resetting ${taskType} task:`, error);
    return { 
      success: false, 
      error: error.response?.data?.error || 'Failed to reset task' 
    };
  }
};

// Social API
export const connectSocial = async (platform: string, data: {
  userId: number;
  username: string;
  code: string;
}) => {
  const response = await api.post(`/social/connect/${platform}`, data);
  return response.data;
};

export const verifySocialAction = async (platform: string, data: {
  userId: number;
  action: string;
}) => {
  const response = await api.post(`/social/verify/${platform}`, data);
  return response.data;
};

// Referral API
export const getBasicReferralStats = async (userId: number) => {
  const response = await api.get(`/referrals/${userId}`);
  return response.data;
};

export const verifyReferralCode = async (code: string) => {
  const response = await api.get(`/referrals/verify/${code}`);
  return response.data;
};

export const claimReferralReward = async (referralId: number) => {
  const response = await api.post(`/referrals/claim/${referralId}`);
  return response.data;
};

export const getReferralStats = async (): Promise<any> => {
  try {
    const userId = getUserIdFromToken();
    if (!userId) {
      return { success: false, error: 'User not authenticated' };
    }
    
    const response = await api.get(`/referrals/stats/${userId}`);
    return { success: true, data: response.data };
  } catch (error: unknown) {
    console.error('Error fetching referral stats:', error);
    return { 
      success: false, 
      error: (error as any).response?.data?.error || 'Failed to fetch referral stats'
    };
  }
};

const getUserIdFromToken = (): string | null => {
  const token = localStorage.getItem('authToken');
  if (!token) return null;
  
  try {
    // JWT tokens are in format: header.payload.signature
    const payload = token.split('.')[1];
    // Decode the base64 payload
    const decoded = JSON.parse(atob(payload));
    return decoded.id;
  } catch (error) {
    console.error('Error decoding token:', error);
    return null;
  }
};

// Leaderboard API
export const getLeaderboard = async (page = 1, limit = 10) => {
  const response = await api.get<LeaderboardResponse>(
    `/leaderboard?page=${page}&limit=${limit}`
  );
  return response.data;
};

export const getUserPosition = async (userId: number) => {
  const { data } = await api.get(`/users/${userId}/position`);
  return data;
};

// Twitter API
export const startTwitterAuth = async (userId: number) => {
  const response = await api.get(`/twitter/login?userId=${userId}`);
  return response.data;
};

export const startDiscordAuth = async (userId: number) => {
  const response = await api.get(`/discord/login?userId=${userId}`);
  return response.data;
};

export const connectTwitter = async (userId: number) => {
  const response = await fetch(`${import.meta.env.VITE_API_URL}/api/twitter/login?userId=${userId}`, {
    credentials: 'include',
  });
  return response.json();
};

export const connectDiscord = async (userId: number) => {
  const response = await fetch(`${import.meta.env.VITE_API_URL}/api/discord/login?userId=${userId}`, {
    credentials: 'include',
  });
  return response.json();
};

export const connectTelegram = async (userId: number) => {
  const response = await fetch(`${import.meta.env.VITE_API_URL}/api/telegram/login?userId=${userId}`, {
    credentials: 'include',
  });
  return response.json();
};

// Social Engagement API
export const verifyTwitterFollow = async (userId: number) => {
  const response = await api.post('/twitterfollow/verify-follow', { userId });
  return response.data;
};

export const verifyTelegramSubscribe = async (userId: number) => {
  const response = await api.post('/telegram/verify-subscribe', { userId });
  return response.data;
};

export const verifyYoutubeSubscribe = async (userId: number): Promise<{ success: boolean, message?: string, xpAwarded?: number, error?: string }> => {
  try {
    const response = await api.post('/youtube/verify-subscribe', { userId });
    return {
      success: true,
      message: response.data.message,
      xpAwarded: response.data.xpAwarded
    };
  } catch (error: any) {
    console.error('Error verifying YouTube subscription:', error);
    return {
      success: false,
      error: error.response?.data?.error || 'Failed to verify YouTube subscription'
    };
  }
};

export const verifyTask = async (taskId: string) => {
  const response = await api.post(`/tasks/verify/${taskId}`);
  return response.data;
};

// Twitter verification endpoints
export const getTwitterFollowStatus = async (userId: number) => {
  const response = await api.get(`/twitterfollow/verify-follow/status?userId=${userId}`);
  return response.data;
};

export const resetTwitterFollowTask = async (userId: number) => {
  const response = await api.post('/twitter/reset-follow-task', { userId });
  return response.data;
};

export const resetTwitterConnection = async (userId: number) => {
  const response = await api.post('/twitter/reset', { userId });
  return response.data;
};

// Discord verification endpoints
export const verifyDiscordJoin = async (userId: number) => {
  const response = await api.post('/discordjoin/verify-join', { userId });
  return response.data;
};

export const getDiscordJoinStatus = async (userId: number) => {
  const response = await api.get(`/discordjoin/verify-join/status?userId=${userId}`);
  return response.data;
};

export const resetDiscordJoinTask = async (userId: number) => {
  const response = await api.post('/discordjoin/reset-task', { userId });
  return response.data;
};

// Telegram verification endpoints
export const getTelegramSubscribeStatus = async (userId: number) => {
  const response = await api.get(`/telegram/verify-subscribe/status?userId=${userId}`);
  return response.data;
};

export const resetTelegramSubscribeTask = async (userId: number) => {
  const response = await api.post('/telegram/reset-subscribe-task', { userId });
  return response.data;
};

export const verifyTelegramJoin = async (userId: number) => {
  const response = await api.post('/telegramjoin/verify-join', { userId });
  return response.data;
};

export const getTelegramJoinStatus = async (userId: number) => {
  const response = await api.get(`/telegramjoin/verify-join/status?userId=${userId}`);
  return response.data;
};

export const resetTelegramJoinTask = async (userId: number) => {
  const response = await api.post('/telegramjoin/reset-task', { userId });
  return response.data;
};

// YouTube verification endpoints
export const getYoutubeSubscribeStatus = async (userId: number) => {
  const response = await fetch(`${import.meta.env.VITE_API_URL}/api/youtube/status/${userId}`, {
    method: 'GET',
    headers: {
      'Authorization': `Bearer ${localStorage.getItem('token')}`
    }
  });
  const data = await response.json();
  return { data };
};

export const resetYoutubeSubscribeTask = async (userId: number) => {
  const response = await api.post('/youtube/reset-subscribe-task', { userId });
  return response.data;
};

// Twitter Dynamic API
export const getTwitterDynamicTasks = async (userId: number) => {
  const response = await api.get(`/twitter-dynamic/tasks?userId=${userId}`);
  return response.data;
};

export const verifyTwitterDynamicFollow = async (userId: number, accountId: number) => {
  try {
    console.log(`Calling Twitter dynamic verify API with userId: ${userId}, accountId: ${accountId}`);
    const response = await api.post(`/twitter-dynamic/verify/${accountId}`, { userId });
    console.log('Twitter dynamic verify API response:', response.data);
    return response.data;
  } catch (error: unknown) {
    console.error('Error in verifyTwitterDynamicFollow:', error);
    return { success: false, error: (error as any).response?.data?.error || 'Failed to verify Twitter follow' };
  }
};

export const getTwitterDynamicFollowStatus = async (userId: number, accountId: number) => {
  const response = await api.get(`/twitter-dynamic/verify/${accountId}/status?userId=${userId}`);
  return response.data;
};

export const resetTwitterDynamicFollowTask = async (userId: number, accountId: number) => {
  const response = await api.post(`/twitter-dynamic/reset/${accountId}`, { userId });
  return response.data;
};

// Twitter Admin API
export const getTwitterAccounts = async () => {
  const response = await api.get('/twitter-admin/accounts');
  return response.data;
};

export const getTwitterAccount = async (id: number) => {
  const response = await api.get(`/twitter-admin/accounts/${id}`);
  return response.data;
};

export const createTwitterAccount = async (accountData: {
  username: string;
  displayName: string;
  description: string;
  xpReward: number;
  skipVerification?: boolean;
}) => {
  const response = await api.post('/twitter-admin/accounts', accountData);
  return response.data;
};

export const updateTwitterAccount = async (id: number, accountData: {
  displayName?: string;
  description?: string;
  xpReward?: number;
  active?: boolean;
}) => {
  const response = await api.put(`/twitter-admin/accounts/${id}`, accountData);
  return response.data;
};

export const deleteTwitterAccount = async (id: number) => {
  const response = await api.delete(`/twitter-admin/accounts/${id}`);
  return response.data;
};

export const getTwitterAccountStats = async (id: number) => {
  const response = await api.get(`/twitter-admin/accounts/${id}/stats`);
  return response.data;
};

// Admin API Functions
export const getUserDetails = async (userId: number): Promise<any> => {
  try {
    const response = await api.get(`${import.meta.env.VITE_API_URL}/api/users/admin/user/${userId}`, {
      withCredentials: true
    });
    return { success: true, data: response.data };
  } catch (error: unknown) {
    console.error('Error fetching user details:', error);
    return { 
      success: false, 
      error: (error as any).response?.data?.error || 'Failed to fetch user details'
    };
  }
};

export const updateUserXP = async (userId: number, xp: number): Promise<any> => {
  try {
    const response = await api.put(`${import.meta.env.VITE_API_URL}/api/users/admin/user/${userId}/xp`, {
      xp
    }, {
      withCredentials: true
    });
    return { success: true, data: response.data };
  } catch (error: unknown) {
    console.error('Error updating user XP:', error);
    return { 
      success: false, 
      error: (error as any).response?.data?.error || 'Failed to update user XP'
    };
  }
};

export const updateUserStatus = async (userId: number, disabled: boolean): Promise<any> => {
  try {
    const response = await api.put(`${import.meta.env.VITE_API_URL}/api/users/admin/user/${userId}/status`, {
      disabled
    }, {
      withCredentials: true
    });
    return { success: true, data: response.data };
  } catch (error: unknown) {
    console.error('Error updating user status:', error);
    return { 
      success: false, 
      error: (error as any).response?.data?.error || 'Failed to update user status'
    };
  }
};

// Twitter like/repost API
export const createTwitterLikePostTask = async (tweetUrl: string, displayName: string = 'Like and Repost Tweet', xpReward: number = 50): Promise<any> => {
  try {
    const response = await api.post(`${import.meta.env.VITE_API_URL}/api/twitterlikepost/create`, {
      tweetUrl,
      displayName,
      xpReward
    }, {
      withCredentials: true
    });
    
    return {
      success: true,
      data: response.data
    };
  } catch (error: any) {
    console.error('Error creating Twitter like/repost task:', error);
    return {
      success: false,
      error: error.response?.data?.error || 'Failed to create Twitter like/repost task'
    };
  }
};

export const getCurrentTwitterLikePostTask = async (): Promise<any> => {
  try {
    const response = await api.get(`${import.meta.env.VITE_API_URL}/api/twitterlikepost/current`);
    
    return {
      success: true,
      tasks: response.data.tasks || []
    };
  } catch (error: any) {
    console.error('Error getting current Twitter like/repost task:', error);
    return {
      success: false,
      error: error.response?.data?.error || 'Failed to get current Twitter like/repost task'
    };
  }
};

export const verifyTwitterLikePost = async (userId: number, tweetTaskId?: number): Promise<any> => {
  try {
    const response = await api.post(`${import.meta.env.VITE_API_URL}/api/twitterlikepost/verify`, {
      userId,
      tweetTaskId
    });
    
    return {
      success: true,
      message: response.data.message,
      xpAwarded: response.data.xpAwarded
    };
  } catch (error: any) {
    console.error('Error verifying Twitter like/repost:', error);
    return {
      success: false,
      error: error.response?.data?.error || 'Failed to verify Twitter like/repost'
    };
  }
};

export const deactivateTwitterLikePost = async (): Promise<any> => {
  try {
    const response = await api.post(`${import.meta.env.VITE_API_URL}/api/twitterlikepost/deactivate`, {}, {
      withCredentials: true
    });
    
    return {
      success: true,
      message: response.data.message
    };
  } catch (error: any) {
    console.error('Error deactivating Twitter like/repost task:', error);
    return {
      success: false,
      error: error.response?.data?.error || 'Failed to deactivate Twitter like/repost task'
    };
  }
};

export const deleteTwitterLikePost = async (id: number): Promise<any> => {
  try {
    const response = await api.post(`${import.meta.env.VITE_API_URL}/api/twitterlikepost/delete/${id}`, {}, {
      withCredentials: true
    });
    
    return {
      success: true,
      message: response.data.message
    };
  } catch (error: any) {
    console.error('Error deleting Twitter like/repost task:', error);
    return {
      success: false,
      error: error.response?.data?.error || 'Failed to delete Twitter like/repost task'
    };
  }
};

export const getAllTwitterLikePosts = async (): Promise<any> => {
  try {
    const response = await api.get(`${import.meta.env.VITE_API_URL}/api/twitterlikepost/all`, {
      withCredentials: true
    });
    
    return {
      success: true,
      data: response.data
    };
  } catch (error: any) {
    console.error('Error getting all Twitter like/repost tasks:', error);
    return {
      success: false,
      error: error.response?.data?.error || 'Failed to get all Twitter like/repost tasks'
    };
  }
};

export const verifyAdView = async (data: { adType: string, bonusXp?: number }): Promise<any> => {
  try {
    console.log('Verifying ad view with data:', data);
    console.log('API URL:', `${import.meta.env.VITE_API_URL}/api/ads/verify-view`);
    console.log('Auth token exists:', !!localStorage.getItem('authToken'));
    
    // Make a direct axios call to avoid any interceptor issues
    const token = localStorage.getItem('authToken');
    const response = await axios.post(
      `${import.meta.env.VITE_API_URL}/api/ads/verify-view`, 
      data,
      {
        headers: {
          Authorization: `Bearer ${token}`
        },
        withCredentials: true
      }
    );
    
    console.log('Ad verification response:', response.data);
    return response.data;
  } catch (error: any) {
    console.error('Error verifying ad view:', error);
    
    // Return a fallback success response to prevent blocking the user
    if (error.response && error.response.status === 404) {
      console.log('Returning fallback response due to 404 error');
      return {
        success: true,
        message: 'Ad view verified (fallback)',
        xpAwarded: 5
      };
    }
    
    throw error;
  }
};

export default api;
