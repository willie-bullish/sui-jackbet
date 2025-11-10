import { useCurrentWallet, useDisconnectWallet } from '@mysten/dapp-kit';
import { useNavigate } from 'react-router-dom';
import { useEffect, useState, useCallback, useMemo } from 'react';
import WalletMenu from '../components/WalletMenu';
import { useUser } from '../hooks/useUser';
import * as api from '../services/api';
import { Task } from '../services/api';
import { toast } from 'react-hot-toast';
import { User } from '../types/User';
import { verifyTask } from '../services/api';
import { formatTime } from '../utils/timeUtils';
import { getTwitterFollowStatus, verifyTwitterFollow, getDiscordJoinStatus, verifyDiscordJoin, getTelegramSubscribeStatus, verifyTelegramSubscribe, getYoutubeSubscribeStatus, verifyYoutubeSubscribe, verifyTelegramJoin, getTelegramJoinStatus } from '../services/api';
import DailySpinner from '../components/DailySpinner';
import AdModal from '../components/AdModal';
import { showInterstitialAd } from '../services/adsService';
import DashboardBannerAd from '../components/DashboardBannerAd';
import BottomBannerAd from '../components/BannerAd';
import debounce from 'lodash/debounce';
import AnimatedBackground from '../components/AnimatedBackground';
import PremiumCard from '../components/PremiumCard';
import PremiumButton from '../components/PremiumButton';
import PremiumStats from '../components/PremiumStats';
import PremiumTaskCard from '../components/PremiumTaskCard';
import PremiumHeader from '../components/PremiumHeader';
import PremiumLoader from '../components/PremiumLoader';

declare global {
  interface Window {
    onTelegramAuth?: (user: any) => void;
  }
}

interface TaskWithTitle extends Task {
  title: string;
  showVerify?: boolean;
  isVerifying?: boolean;
  dynamicTaskId?: number;
  description?: string;
  username?: string; // Add username property
  tweetUrl?: string;
  tweetTaskId?: number;
}

// Interface for dynamic Twitter tasks
interface DynamicTwitterTask {
  accountId: number;
  username: string;
  displayName: string;
  description: string;
  xpReward: number;
  taskId: string | null;
  completed: boolean;
  verificationStartedAt: string | null;
  isVerifying?: boolean;
}

// Add this after the existing imports
interface LeaderboardUser {
  id: number;
  username: string;
  xp: number;
  position: number;
}

export default function Dashboard() {
  const { isConnected, currentWallet } = useCurrentWallet();
  const { user, loading: userLoading, completeTask, refreshUser, setUser } = useUser();
  const navigate = useNavigate();
  const [timeUntilReset, setTimeUntilReset] = useState<string>('');
  const [showCopySuccess, setShowCopySuccess] = useState(false);
  const [position, setPosition] = useState<number | null>(null);
  const [loadingPosition, setLoadingPosition] = useState(true);
  const [isInitialLoad, setIsInitialLoad] = useState(true);
  const [tasks, setTasks] = useState<TaskWithTitle[]>([]);
  const [referralStats, setReferralStats] = useState<any>(null);
  const [loadingReferralStats, setLoadingReferralStats] = useState(true);
  const [showReferralInfo, setShowReferralInfo] = useState(false);
  const [showSjbValueInfo, setShowSjbValueInfo] = useState(false);
  const [twitterFollowStatus, setTwitterFollowStatus] = useState<{ status: string; timeRemaining?: number; remainingTime?: number }>({ status: 'pending' });
  const [discordJoinStatus, setDiscordJoinStatus] = useState<any>({});
  const [showDiscordVerify, setShowDiscordVerify] = useState(false);
  const [telegramJoinStatus, setTelegramJoinStatus] = useState<any>({});
  const [showTelegramJoinVerify, setShowTelegramJoinVerify] = useState(false);
  const [youtubeSubscribeStatus, setYoutubeSubscribeStatus] = useState<any>({});
  const [showTwitterVerify, setShowTwitterVerify] = useState(false);
  const [showTelegramVerify, setShowTelegramVerify] = useState(false);
  const [showYoutubeVerify, setShowYoutubeVerify] = useState(false);
  const [verifyingYoutube, setVerifyingYoutube] = useState(false);
  const [showDailySpinner, setShowDailySpinner] = useState(false);
  const [spinnerSegmentIndex, setSpinnerSegmentIndex] = useState<number | null>(null);
  const [isAdModalOpen, setIsAdModalOpen] = useState(false);
  
  // State for dynamic Twitter tasks
  const [dynamicTwitterTasks, setDynamicTwitterTasks] = useState<DynamicTwitterTask[]>([]);
  const [loadingDynamicTasks, setLoadingDynamicTasks] = useState(true);

  // Add state for dynamic Twitter verification
  const [dynamicTwitterVerifyStates, setDynamicTwitterVerifyStates] = useState<{[key: string]: {
    showVerify: boolean;
    status: 'idle' | 'verifying';
    startTime?: number;
    remainingTime?: number;
  }}>({});

  // Define spinner items with the same values as in the DailySpinner component
  const spinnerItems = [
    { value: 2, probability: 54.9, color: '#2980b9', lightColor: '#3498db' },
    { value: 5, probability: 29, color: '#27ae60', lightColor: '#2ecc71' },
    { value: 10, probability: 10, color: '#f39c12', lightColor: '#f1c40f' },
    { value: 20, probability: 5, color: '#d35400', lightColor: '#e67e22' },
    { value: 50, probability: 1, color: '#8e44ad', lightColor: '#9b59b6' },
    { value: 100, probability: 0.1, color: '#c0392b', lightColor: '#e74c3c' },
  ];

  // Add this after other useEffect hooks
  const [leaderboardUsers, setLeaderboardUsers] = useState<LeaderboardUser[]>([]);
  const [loadingLeaderboard, setLoadingLeaderboard] = useState(true);

  const disconnectWallet = useDisconnectWallet();

  // Add wallet connection loading state
  const [walletChecked, setWalletChecked] = useState(false);
  const [checkingUser, setCheckingUser] = useState(true);

  // Check if user exists when wallet is connected - same logic as Registration page
  useEffect(() => {
    const checkUser = async () => {
      // Don't check if we're already loading or if we already have a user
      if (userLoading || user) {
        setCheckingUser(false);
        setWalletChecked(true);
        return;
      }
      
      // Check if we have an auth token first - this is the primary authentication method
      const authToken = localStorage.getItem('authToken');
      if (authToken) {
        // User has a valid session, continue with dashboard
        setCheckingUser(false);
        setWalletChecked(true);
        return;
      }
      
      // If no auth token, then check wallet connection and verify user
      if (!isConnected || !currentWallet?.accounts?.[0]?.address) {
        setCheckingUser(false);
        setWalletChecked(true);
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
            setCheckingUser(false);
            setWalletChecked(true);
            return;
          } else {
            // Handle other errors
            toast.error(response.error || 'Failed to verify wallet');
          }
        } else if (response.data.isRegistered) {
          // User exists, store token and continue
          if (response.data.token) {
            localStorage.setItem('authToken', response.data.token);
          }
          setCheckingUser(false);
          setWalletChecked(true);
          return;
        } else {
          // User needs to complete registration, redirect to registration
          setCheckingUser(false);
          setWalletChecked(true);
          navigate('/');
          return;
        }
      } catch (error) {
        console.error('Error checking user:', error);
      } finally {
        setCheckingUser(false);
        setWalletChecked(true);
      }
    };

    checkUser();
  }, [isConnected, currentWallet, navigate, userLoading, user]);

  // Log wallet connection status
  useEffect(() => {
    if (isConnected) {
      console.log('Wallet connected:', {
        isConnected,
        currentWallet
      });
    }
  }, [isConnected, currentWallet]);

  // Update tasks state when user tasks change
  useEffect(() => {
    // First, ensure all tasks exist in the desired order
    if (user?.Tasks) {
      // First, ensure all tasks exist in the desired order
      const taskOrder = [
        { taskId: 'daily_checkin', title: 'Daily Check-in' },
        { taskId: 'twitter_connect', title: 'Connect Twitter' },
        { taskId: 'discord_connect', title: 'Connect Discord' },
        { taskId: 'twitter_follow', title: 'Follow Twitter' },
        { taskId: 'discord_join', title: 'Join Discord' },
        { taskId: 'telegram_join', title: 'Subscribe to Telegram Channel' },
        { taskId: 'youtube_subscribe', title: 'Subscribe to YouTube Channel' },
        // Twitter like/repost tasks will be inserted dynamically
        { taskId: 'refer_users', title: 'Refer Friends' },
        { taskId: 'watch_ad', title: 'Watch Ad' }
      ];

      // Check if there are active Twitter like/repost tasks
      const checkTwitterLikePostTasks = async () => {
        try {
          const response = await api.getCurrentTwitterLikePostTask();
          
          if (response.success && response.tasks && response.tasks.length > 0) {
            // Create a task for each active Twitter like/repost task
            const twitterLikePostTasks = response.tasks.map((task: any) => ({
              taskId: `twitter_likepost_${task.id}`,
              title: task.displayName || 'Like and Repost Tweet',
              tweetUrl: task.tweetUrl,
              xpReward: task.xpReward,
              tweetTaskId: task.id
            }));
            
            // Insert the Twitter like/repost tasks before the refer_users task
            const referTaskIndex = taskOrder.findIndex(task => task.taskId === 'refer_users');
            if (referTaskIndex !== -1) {
              taskOrder.splice(referTaskIndex, 0, ...twitterLikePostTasks);
            }
          }
          
          // Continue with task processing
          processTaskOrder(taskOrder);
        } catch (error) {
          console.error('Error checking Twitter like/repost tasks:', error);
          // Continue with task processing without the Twitter like/repost task
          processTaskOrder(taskOrder);
        }
      };

      // Process the task order after checking for Twitter like/repost tasks
      const processTaskOrder = (finalTaskOrder: Array<{ taskId: string, title: string, tweetUrl?: string, xpReward?: number, tweetTaskId?: number }>) => {
        // Create a map of existing tasks
        const taskMap = new Map(user?.Tasks?.map(task => [task.taskId, task]) || []);

        // Create the final tasks array in the desired order
        let transformedTasks: TaskWithTitle[] = finalTaskOrder.map(({ taskId, title, tweetUrl, xpReward, tweetTaskId }: { taskId: string, title: string, tweetUrl?: string, xpReward?: number, tweetTaskId?: number }) => {
          // For Twitter like/repost tasks, check if there's a matching task in the user's tasks
          // The taskId in the database will be 'twitter_likepost_X', not 'twitter_likepost'
          const isTwitterLikePost = taskId.startsWith('twitter_likepost_');
          
          if (isTwitterLikePost) {
            // For Twitter like/repost tasks, we need to check if this specific task is completed
            // Extract the tweet task ID from the taskId (format: twitter_likepost_X)
            const tweetIdPart = taskId.split('_')[2];
            const specificTaskId = `twitter_likepost_${tweetIdPart}`;
            
            // Look for a task with this specific ID
            const existingTask = user?.Tasks?.find(t => t.taskId === specificTaskId && t.completed);
            
            if (existingTask) {
              // This specific task is completed
        return {
                ...existingTask,
                title,
                tweetUrl,
                xpReward: xpReward || existingTask.xpReward,
                tweetTaskId: tweetIdPart ? parseInt(tweetIdPart, 10) : undefined,
                taskId: taskId // Keep the display taskId
              };
            } else {
              // This specific task is not completed
              return {
                id: '',
                userId: user.id,
                taskId,
                type: 'social',
                platform: 'twitter',
                completed: false,
                xpReward: xpReward || 100,
                title,
                tweetUrl,
                tweetTaskId: tweetIdPart ? parseInt(tweetIdPart, 10) : undefined,
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString()
              };
            }
          } else {
            // For non-Twitter like/repost tasks, use the original logic
            const existingTask = taskMap.get(taskId);
            return existingTask ? {
              ...existingTask,
              title
            } : {
              id: '',
              userId: user.id,
              taskId,
              type: taskId === 'daily_checkin' ? 'daily' : 
                    taskId === 'refer_users' ? 'social' : 
                    'social',
              platform: taskId === 'refer_users' ? 'referral' : taskId.split('_')[0],
              completed: false,
              xpReward: taskId === 'daily_checkin' ? 100 : // Changed from 10 to 100
                        taskId.includes('connect') ? 250 : 
                        taskId === 'refer_users' ? 500 : 
                        xpReward || 100,
              title,
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString()
            };
          }
        });
        
      console.log('Updating tasks state:', transformedTasks);
        console.log('User XP:', user.xp);
        const totalXP = transformedTasks.reduce((sum, task) => task.completed ? sum + task.xpReward : sum, 0);
        console.log('Calculated total XP:', totalXP);
        
        // Insert dynamic Twitter tasks above the refer_users task
        if (dynamicTwitterTasks.length > 0 && !loadingDynamicTasks) {
          const referTaskIndex = transformedTasks.findIndex(task => task.taskId === 'refer_users');
          if (referTaskIndex !== -1) {
            // Convert dynamic tasks to the TaskWithTitle format
            const dynamicTasksFormatted: TaskWithTitle[] = dynamicTwitterTasks.map(dynamicTask => ({
              id: dynamicTask.taskId || '',
              userId: user.id,
              taskId: `twitter_dynamic_${dynamicTask.accountId}`,
              type: 'social',
              platform: 'twitter',
              completed: dynamicTask.completed,
              xpReward: dynamicTask.xpReward,
              title: `Follow ${dynamicTask.displayName}`,
              dynamicTaskId: dynamicTask.accountId,
              description: dynamicTask.description,
              username: dynamicTask.username, // Store the username for URL construction
              isVerifying: dynamicTask.isVerifying,
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString()
            }));

            // Insert dynamic tasks before the refer_users task
            transformedTasks = [
              ...transformedTasks.slice(0, referTaskIndex),
              ...dynamicTasksFormatted,
              ...transformedTasks.slice(referTaskIndex)
            ];
          }
        }
        
      setTasks(transformedTasks);
      };

      // Start the process by checking for Twitter like/repost tasks
      checkTwitterLikePostTasks();
    } else {
      setTasks([]);
    }
  }, [user?.Tasks, dynamicTwitterTasks, loadingDynamicTasks]);

  useEffect(() => {
    // Only redirect if we're not loading and either:
    // 1. User is not connected to wallet, or
    // 2. User is not registered (no user data found)
    // And we're not in the initial load state
    if (!userLoading && !isInitialLoad) {
      // Only redirect if:
      // 1. No auth token exists AND
      // 2. Either wallet is not connected OR no user data is found
      const authToken = localStorage.getItem('authToken');
      if (!authToken && (!isConnected || !user)) {
      navigate('/');
      }
    }
  }, [isConnected, navigate, user, userLoading, isInitialLoad]);

  // Set initial load to false after first render, but give enough time for auth to complete
  useEffect(() => {
    const timer = setTimeout(() => {
      setIsInitialLoad(false);
    }, 3000); // Increased timeout to ensure auth completes
    return () => clearTimeout(timer);
  }, []);

  // Update countdown timer
  useEffect(() => {
    const updateCountdown = () => {
      const now = new Date();
      const tomorrow = new Date();
      tomorrow.setUTCHours(24, 0, 0, 0);
      
      const diff = tomorrow.getTime() - now.getTime();
      
      const hours = Math.floor(diff / (1000 * 60 * 60));
      const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((diff % (1000 * 60)) / 1000);
      
      setTimeUntilReset(
        `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`
      );
    };

    const timer = setInterval(updateCountdown, 1000);
    updateCountdown();

    return () => clearInterval(timer);
  }, []);

  // Get user's position
  useEffect(() => {
    const fetchPosition = async () => {
      if (!user || !user.id) return;
      
      try {
        setLoadingPosition(true);
        const data = await api.getUserPosition(parseInt(user.id));
        setPosition(data.currentPosition);
      } catch (error) {
        console.error('Error fetching position:', error);
      } finally {
        setLoadingPosition(false);
      }
    };

    // Only fetch position if we have a user and we're not in the initial loading state
    // and only fetch once when the user data is loaded
    if (user && !userLoading && !isInitialLoad) {
      fetchPosition();
      
      // Only set up the interval if we need periodic updates
      // For now, let's disable this to prevent excessive API calls
      // const interval = setInterval(fetchPosition, 60000);
      // return () => clearInterval(interval);
    }
  }, [user, userLoading, isInitialLoad]);

  const handleTaskClick = async (task: TaskWithTitle) => {
    if (!user) return;
    
    // Check if this is a Twitter like/repost task with the new ID format
    if (task.taskId.startsWith('twitter_likepost_')) {
      handleTwitterLikePostTask(task);
      return;
    }
    
    // Handle dynamic Twitter follow tasks
    if (task.taskId.startsWith('twitter_dynamic_')) {
      handleDynamicTwitterTask(task);
      return;
    }
    
    switch (task.taskId) {
      case 'twitter_follow':
      case 'discord_join':
      case 'telegram_join':
      case 'youtube_subscribe':
      case 'twitter_likepost':
        handleSocialEngagement(task);
        break;
      case 'twitter_connect':
        handleSocialConnect('twitter');
        break;
      case 'discord_connect':
        handleSocialConnect('discord');
        break;
      case 'refer_users':
        setShowReferralInfo(true);
        break;
      case 'watch_ad':
        handleWatchAd();
        break;
      default:
        console.log('Task not implemented:', task.taskId);
    }
  };

  const handleDynamicTwitterTask = async (task: TaskWithTitle) => {
    if (!user || !task.dynamicTaskId) return;
    
    try {
      if (!task.completed && !task.showVerify) {
        // First click - open Twitter profile and show Verify button
        if (task.username) {
          window.open(`https://x.com/intent/follow?screen_name=${task.username}`, '_blank');
          toast(`Please follow @${task.username} on Twitter and then click Verify`);
          
          // Update task to show verify button
      setTasks(prevTasks =>
            prevTasks.map(t => 
              t.taskId === task.taskId 
                ? { ...t, showVerify: true } 
                : t
            )
          );
          return;
        } else {
          toast.error('Twitter username not found for this task');
        }
      } else if (task.showVerify) {
        // Second click - verify the follow
        const accountId = task.dynamicTaskId;
        const response = await api.verifyTwitterDynamicFollow(parseInt(user.id), accountId);
        
        if (response?.success) {
          toast.success(`Task completed! You earned ${response.xpAwarded || 0} $SJB`);
          
          // Store task info in localStorage for toast after refresh
          localStorage.setItem('lastCompletedTask', task.title);
          localStorage.setItem('showTaskCompletedToast', 'true');
          
          // Wait a short moment to allow the toast to be visible
          setTimeout(() => {
            // Refresh the entire page to get the latest state from the server
            window.location.reload();
          }, 1500); // 1.5 seconds delay to show the toast
        } else {
          toast.error(response?.error || 'Failed to verify Twitter follow');
        }
      }
    } catch (error) {
      console.error('Error handling dynamic Twitter task:', error);
      toast.error('Failed to verify Twitter follow');
    }
  };

  const handleTwitterLikePostTask = async (task: TaskWithTitle) => {
    if (!user) return;
    
    try {
      if (!task.completed && !task.showVerify) {
        // First click - open Twitter and show Verify button
        if (task.tweetUrl) {
          console.log('Opening tweet URL from task:', task.tweetUrl);
          window.open(task.tweetUrl, '_blank');
          toast(`Please like and repost the tweet, then click Verify`);
          
          // Update task to show verify button
          setTasks(prevTasks => 
            prevTasks.map(t => 
              t.taskId === task.taskId 
                ? { ...t, showVerify: true } 
                : t
            )
          );
          return;
        } else {
          // Fallback to the old behavior if tweetUrl is not available
          console.log('Getting current Twitter like/repost tasks');
          const tweetInfo = await api.getCurrentTwitterLikePostTask();
          console.log('Tweet info received:', tweetInfo);
          
          if (tweetInfo.success && tweetInfo.tasks && tweetInfo.tasks.length > 0) {
            // For now, just use the first task
            const firstTask = tweetInfo.tasks[0];
            console.log('Opening tweet URL:', firstTask.tweetUrl);
            
            // Store the task ID for verification
            localStorage.setItem('currentTwitterLikePostTaskId', firstTask.id.toString());
            
            window.open(firstTask.tweetUrl, '_blank');
            toast('Please like and repost the tweet, then click Verify');
            setTasks(prevTasks => 
              prevTasks.map(t => 
                t.taskId === task.taskId 
                  ? { ...t, showVerify: true } 
                  : t
              )
            );
          } else {
            console.error('Failed to get tweet URLs or no active tasks found:', tweetInfo);
            toast.error('No active Twitter tasks found. Please try again later.');
          }
          return;
        }
      } else if (task.showVerify) {
        // Second click - verify the like and repost (trust verification)
        console.log('Verifying Twitter like/repost for user:', user.id);
        
        // Extract the tweet task ID from the task ID (format: twitter_likepost_X)
        let tweetTaskId: number | undefined;
        if (task.taskId.startsWith('twitter_likepost_')) {
          const idPart = task.taskId.split('_')[2];
          tweetTaskId = idPart ? parseInt(idPart, 10) : undefined;
        } else if (task.tweetTaskId) {
          tweetTaskId = task.tweetTaskId;
        } else {
          // Try to get from localStorage as fallback
          const storedTaskId = localStorage.getItem('currentTwitterLikePostTaskId');
          tweetTaskId = storedTaskId ? parseInt(storedTaskId, 10) : undefined;
        }
        
        console.log('Using tweet task ID for verification:', tweetTaskId);
        const response = await api.verifyTwitterLikePost(parseInt(user.id), tweetTaskId);
        console.log('Verification response:', response);
        
        if (response?.success) {
          toast.success(`Task completed! You earned ${response.xpAwarded || 50} $SJB`);
          
          // Store task info in localStorage for toast after refresh
          localStorage.setItem('lastCompletedTask', task.title);
          localStorage.setItem('showTaskCompletedToast', 'true');
          
          // Wait a short moment to allow the toast to be visible
          setTimeout(() => {
            // Refresh the entire page to get the latest state from the server
            window.location.reload();
          }, 1500); // 1.5 seconds delay to show the toast
        } else {
          toast.error(response?.error || 'Failed to verify Twitter like/repost');
        }
      }
    } catch (error) {
      console.error('Error handling Twitter like/repost task:', error);
      toast.error('Failed to verify Twitter like/repost');
    }
  };

  const handleSocialEngagement = async (task: TaskWithTitle) => {
    if (!user) return;
    try {
      let response;
      
      // Check if this is a Twitter like/repost task
      const isTwitterLikePost = task.taskId.startsWith('twitter_likepost_');
      
      switch (isTwitterLikePost ? 'twitter_likepost' : task.taskId) {
        case 'twitter_follow':
          if (!task.completed && !task.showVerify) {
            // First click - open Twitter and show Verify button
            window.open('https://x.com/intent/follow?screen_name=SuiJackBet', '_blank');
            toast('Please follow our Twitter account and then click Verify');
            setTasks(prevTasks => 
              prevTasks.map(t => 
                t.taskId === task.taskId 
                  ? { ...t, showVerify: true } 
                  : t
              )
            );
            setShowTwitterVerify(true);
            return;
          } else if (task.showVerify) {
            // Second click - verify the follow
            response = await api.verifyTwitterFollow(parseInt(user.id));
          }
          break;
        case 'twitter_likepost':
          if (!task.completed && !task.showVerify) {
            // For Twitter like/repost tasks, use the specific tweet URL from the task
            if (isTwitterLikePost && task.tweetUrl) {
              console.log('Opening tweet URL from task:', task.tweetUrl);
              
              // Store the task ID for verification
              localStorage.setItem('currentTwitterLikePostTaskId', task.tweetTaskId?.toString() || '0');
              
              window.open(task.tweetUrl, '_blank');
              toast(`Please like and repost the tweet, then click Verify`);
              setTasks(prevTasks => 
                prevTasks.map(t => 
                  t.taskId === task.taskId 
                    ? { ...t, showVerify: true } 
                    : t
                )
              );
              return;
            } else {
              // Fallback to the old behavior if tweetUrl is not available
              console.log('Getting current Twitter like/repost tasks');
              const tweetInfo = await api.getCurrentTwitterLikePostTask();
              console.log('Tweet info received:', tweetInfo);
              
              if (tweetInfo.success && tweetInfo.tasks && tweetInfo.tasks.length > 0) {
                // For now, just use the first task
                const firstTask = tweetInfo.tasks[0];
                console.log('Opening tweet URL:', firstTask.tweetUrl);
                
                // Store the task ID for verification
                localStorage.setItem('currentTwitterLikePostTaskId', firstTask.id.toString());
                
                window.open(firstTask.tweetUrl, '_blank');
                toast('Please like and repost the tweet, then click Verify');
                setTasks(prevTasks => 
                  prevTasks.map(t => 
                    t.taskId === task.taskId 
                      ? { ...t, showVerify: true } 
                      : t
                  )
                );
              } else {
                console.error('Failed to get tweet URLs or no active tasks found:', tweetInfo);
                toast.error('No active Twitter tasks found. Please try again later.');
              }
              return;
            }
          } else if (task.showVerify) {
            // Second click - verify the like and repost (trust verification)
            console.log('Verifying Twitter like/repost for user:', user.id);
            
            // Extract the tweet task ID from the task ID (format: twitter_likepost_X)
            let tweetTaskId: number | undefined;
            if (isTwitterLikePost && task.taskId.startsWith('twitter_likepost_')) {
              const idPart = task.taskId.split('_')[2];
              tweetTaskId = idPart ? parseInt(idPart, 10) : undefined;
            } else if (task.tweetTaskId) {
              tweetTaskId = task.tweetTaskId;
            } else {
              // Try to get from localStorage as fallback
              const storedTaskId = localStorage.getItem('currentTwitterLikePostTaskId');
              tweetTaskId = storedTaskId ? parseInt(storedTaskId, 10) : undefined;
            }
            
            console.log('Using tweet task ID for verification:', tweetTaskId);
            response = await api.verifyTwitterLikePost(parseInt(user.id), tweetTaskId);
            console.log('Verification response:', response);
          }
          break;
        case 'discord_join':
          if (!task.completed && !task.showVerify) {
            // First click - open Discord and show Verify button
            window.open('https://discord.gg/EQnzSZMx6F', '_blank');
            toast('Please join our Discord server and then click Verify');
            setTasks(prevTasks => 
              prevTasks.map(t => 
                t.taskId === task.taskId 
                  ? { ...t, showVerify: true } 
                  : t
              )
            );
            setShowDiscordVerify(true);
            return;
          } else if (task.showVerify) {
            // Second click - verify the join
            response = await api.verifyDiscordJoin(parseInt(user.id));
          }
          break;
        case 'telegram_join':
          if (!task.completed && !task.showVerify) {
            // First click - open Telegram and show Verify button
            window.open('https://t.me/suijackbet', '_blank');
            toast('Please subscribe to our Telegram channel and then click Verify');
            setTasks(prevTasks => 
              prevTasks.map(t => 
                t.taskId === task.taskId 
                  ? { ...t, showVerify: true } 
                  : t
              )
            );
            setShowTelegramJoinVerify(true);
            return;
          } else if (task.showVerify) {
            // Second click - verify the join
            response = await verifyTelegramJoin(parseInt(user.id));
          }
          break;
        case 'youtube_subscribe':
          if (!task.completed && !task.showVerify) {
            // First click - open YouTube and show Verify button
            window.open('https://www.youtube.com/channel/UCW-o0a71SptCX9mObM15AAA', '_blank');
            toast('Please subscribe to our YouTube channel and then click Verify');
            setTasks(prevTasks => 
              prevTasks.map(t => 
                t.taskId === task.taskId 
                  ? { ...t, showVerify: true } 
                  : t
              )
            );
            setShowYoutubeVerify(true);
            return;
          } else if (task.showVerify) {
            // Second click - verify the subscription
            response = await api.verifyYoutubeSubscribe(parseInt(user.id));
          }
          break;
        default:
          throw new Error('Unsupported task');
      }

      if (response?.success) {
        toast.success(`Task completed!`);
        
        // Store task info in localStorage for toast after refresh
        localStorage.setItem('lastCompletedTask', task.title);
        localStorage.setItem('showTaskCompletedToast', 'true');
        
        // Wait a short moment to allow the toast to be visible
        setTimeout(() => {
          // Refresh the entire page to get the latest state from the server
          window.location.reload();
        }, 1500); // 1.5 seconds delay to show the toast
      } else {
        toast.error(response?.error || 'Failed to verify task');
      }
    } catch (error) {
      console.error('Error handling social engagement:', error);
      toast.error('Failed to verify task');
    }
  };

  const handleDailyCheckin = async () => {
    try {
      if (!user) {
        toast.error("User not found");
        return;
      }
      const response = await api.completeDailyCheckinWithXP(Number(user.id));
      if (response.success) {
        setUser(prev => prev ? {
          ...prev,
          lastDailyCheckin: response.data?.lastDailyCheckin || null
        } : prev);
        toast.success("Daily check-in successful!");
      } else {
        toast.error(response.error || "Failed to claim");
      }
    } catch (error) {
      toast.error("Failed to claim");
    }
  };

  // Open spinner: prepare backend, get segment
  const handleOpenDailySpinner = async () => {
    if (!user) return;
    try {
      const prepareResponse = await api.prepareDailySpinner(parseInt(user.id));
      if (!prepareResponse.success) {
        toast.error(prepareResponse.error || 'Failed to prepare daily check-in');
        return;
      }
      // Set the segment index for the spinner
      setSpinnerSegmentIndex(prepareResponse.spinnerSegmentIndex ?? null);
      setShowDailySpinner(true);
    } catch (error) {
      toast.error('Failed to prepare daily check-in');
    }
  };

  // When the spinner animation completes, confirm with backend
  const handleSpinComplete = async () => {
    if (!user) return;
    try {
      const response = await api.confirmDailySpinner(parseInt(user.id));
      if (!response.success) {
        toast.error(response.error || 'Failed to complete daily check-in');
        setShowDailySpinner(false);
        return;
      }
      // Get the XP amount and segment index from the API response
      const serverXpAmount = response.xpAwarded || 0;
      const serverSegmentIndex = response.spinnerSegmentIndex;
      // Optionally, update the spinner segment if backend changed it (shouldn't happen, but for safety)
      setSpinnerSegmentIndex(serverSegmentIndex ?? null);
      toast.success(`You won ${serverXpAmount} $SJB!`);
      setShowDailySpinner(false);
      localStorage.setItem('lastXpWon', serverXpAmount.toString());
      localStorage.setItem('showXpWonToast', 'true');
      setTimeout(() => {
        window.location.reload();
      }, 1500);
    } catch (error) {
      toast.error('Failed to update your $SJB. Please try again.');
      setShowDailySpinner(false);
    }
  };

  const handleCloseSpinner = () => {
    setShowDailySpinner(false);
  };

  const handleSocialConnect = async (platform: string) => {
    if (!user?.id) {
      toast.error('Please log in first');
      return;
    }

    try {
      let response;
      switch (platform) {
        case 'twitter':
          response = await api.connectTwitter(parseInt(user.id));
          break;
        case 'discord':
          response = await api.connectDiscord(parseInt(user.id));
          break;
        case 'telegram':
          window.open(`/telegram-login?userId=${user.id}`, '_blank', 'width=600,height=600');
          return;
        default:
          throw new Error('Unsupported platform');
      }

      if (response.url) {
        window.open(response.url, '_blank', 'width=600,height=600');
      }
    } catch (error) {
      console.error('Error connecting social account:', error);
      toast.error('Failed to connect social account');
    }
  };

  const handleCopyReferral = async () => {
    if (!user?.referralCode) return;
    
    try {
      const referralLink = `${window.location.origin}/?ref=${user.referralCode}`;
      await navigator.clipboard.writeText(referralLink);
      setShowCopySuccess(true);
      setTimeout(() => setShowCopySuccess(false), 2000);
    } catch (error) {
      console.error('Error copying referral link:', error);
    }
  };

  // Update tasks when user data changes
  useEffect(() => {
    if (user) {
      console.log('Updating tasks from user data:', {
        lastDailyCheckin: user.lastDailyCheckin,
        now: new Date().toISOString()
      });

      // Check if we have a saved lastDailyCheckin time in localStorage
      const savedLastDailyCheckin = localStorage.getItem('lastDailyCheckin');
      
      // Use the most recent lastDailyCheckin time (either from user data or localStorage)
      let lastCheckinToUse = user.lastDailyCheckin;
      if (savedLastDailyCheckin) {
        const savedDate = new Date(savedLastDailyCheckin);
        const userDate = user.lastDailyCheckin ? new Date(user.lastDailyCheckin) : new Date(0);
        
        // Use the more recent date
        if (savedDate > userDate) {
          lastCheckinToUse = savedLastDailyCheckin;
          
          // Also update the user object with this more recent date
          setUser(prevUser => {
            if (!prevUser) return prevUser;
            return {
              ...prevUser,
              lastDailyCheckin: savedLastDailyCheckin
            };
          });
        }
      }

      setTasks(prevTasks => 
        prevTasks.map(task => {
          if (task.taskId === 'daily_checkin') {
            const lastCheckin = lastCheckinToUse ? new Date(lastCheckinToUse) : null;
            const now = new Date();
            
            // Get today's UTC midnight
            const todayMidnight = new Date();
            todayMidnight.setUTCHours(0, 0, 0, 0);
            
            // Check if the task's nextClaimTime has passed
            const nextClaimTime = task.nextClaimTime ? new Date(task.nextClaimTime) : null;
            const hasNextClaimTimePassed = nextClaimTime ? nextClaimTime <= now : true;
            
            // Check if last check-in is after today's midnight (already claimed today)
            const hasClaimedToday = lastCheckin ? lastCheckin >= todayMidnight : false;
            
            // Can claim if they haven't claimed today AND nextClaimTime has passed
            const canClaim = !hasClaimedToday && hasNextClaimTimePassed;
            
            console.log('Updating daily check-in task:', {
              lastCheckin: lastCheckin?.toISOString(),
              now: now.toISOString(),
              todayMidnight: todayMidnight.toISOString(),
              nextClaimTime: nextClaimTime?.toISOString(),
              hasClaimedToday,
              canClaim,
              hasNextClaimTimePassed,
              taskCompleted: task.completed
            });

            // If task is completed, update the time until reset
            if (task.completed && nextClaimTime) {
              setTimeUntilReset(formatTime(nextClaimTime.getTime() - now.getTime()));
            }

            // Calculate the next claim time as a timestamp
            const nextClaimTimestamp = nextClaimTime ? nextClaimTime.getTime() : undefined;

            // Reset task if nextClaimTime has passed or if lastDailyCheckin is null
            if (hasNextClaimTimePassed || !lastCheckin) {
              console.log('Resetting daily check-in task:', {
                hasNextClaimTimePassed,
                lastCheckin: lastCheckin?.toISOString(),
                taskCompleted: task.completed
              });
              return {
                ...task,
                completed: false, // Force reset if nextClaimTime passed or no lastCheckin
                nextClaimTime: undefined
              };
            }

            return {
              ...task,
              completed: hasClaimedToday, // Only mark as completed if claimed today
              nextClaimTime: nextClaimTimestamp
            };
          }
          return task;
        })
      );
    }
  }, [user]);

  // Save tasks to localStorage whenever they change
  useEffect(() => {
    localStorage.setItem('userTasks', JSON.stringify(tasks));
  }, [tasks]);

  // Initialize tasks from localStorage or default values
  useEffect(() => {
    // Try to load tasks from localStorage first
    const savedTasks = localStorage.getItem('userTasks');
    if (savedTasks) {
      try {
        const parsedTasks = JSON.parse(savedTasks);
        setTasks(parsedTasks);
        
        // Check if daily check-in task is completed and update timeUntilReset
        const dailyTask = parsedTasks.find((task: any) => task.taskId === 'daily_checkin');
        if (dailyTask && dailyTask.completed && dailyTask.nextClaimTime) {
          const now = new Date();
          const nextClaimTime = new Date(dailyTask.nextClaimTime);
          if (nextClaimTime > now) {
            setTimeUntilReset(formatTime(nextClaimTime.getTime() - now.getTime()));
          }
        }
      } catch (error) {
        console.error('Error parsing saved tasks:', error);
        // Don't set default tasks here, they'll be set from user data
      }
    }
    // Note: We don't set default tasks here because they'll be set from user data in the other useEffect
  }, []);

  // Function to handle OAuth callback
  const handleOAuthCallback = (event: MessageEvent) => {
    if (event.data && typeof event.data === 'object' && event.data.type === 'oauth-callback') {
      if (event.data.success) {
        // Store connection info in localStorage for toast after refresh
        localStorage.setItem('lastConnectedPlatform', event.data.platform || 'social account');
        localStorage.setItem('showConnectionSuccessToast', 'true');
        
        // Refresh the page to update the UI
        window.location.reload();
      } else {
        toast.error(`Failed to connect: ${event.data.error || 'Unknown error'}`);
      }
    }
  };

  // Add event listener for OAuth callback
  useEffect(() => {
    window.addEventListener('message', handleOAuthCallback);
    return () => {
      window.removeEventListener('message', handleOAuthCallback);
    };
  }, []);

  // Handle Twitter auth callback
  useEffect(() => {
    const handleTwitterCallback = async () => {
      const params = new URLSearchParams(window.location.search);
      const twitterStatus = params.get('twitter');
      
      if (twitterStatus === 'success') {
        console.log('Twitter auth successful, refreshing user data...');
        try {
          // Store connection info in localStorage for toast after refresh
          localStorage.setItem('lastConnectedPlatform', 'Twitter');
          localStorage.setItem('showConnectionSuccessToast', 'true');
          
          // Clean up URL
          window.history.replaceState({}, '', '/dashboard');
          
          // Notify opener window
          if (window.opener) {
            window.opener.postMessage({ type: 'TWITTER_AUTH_SUCCESS', success: true }, '*');
          }
          
          // Close this window if it's a popup
          if (window.opener) {
            window.close();
          } else {
            // If this is not a popup, refresh the page
            window.location.reload();
          }
        } catch (error) {
          console.error('Error handling Twitter auth:', error);
        }
      } else if (twitterStatus === 'error') {
        console.error('Twitter auth failed');
        // Clean up URL
        window.history.replaceState({}, '', '/dashboard');
      }
    };

    handleTwitterCallback();
  }, [refreshUser]);

  // Add message listener for social auth success
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.data.type === 'TELEGRAM_AUTH_SUCCESS') {
        if (event.data.success) {
          toast.success('Telegram connected successfully!');
          // Store connection info in localStorage for toast after refresh
          localStorage.setItem('lastConnectedPlatform', 'Telegram');
          localStorage.setItem('showConnectionSuccessToast', 'true');
          
          // Wait a short moment to allow the toast to be visible
          setTimeout(() => {
            // Refresh the entire page to get the latest state from the server
            window.location.reload();
          }, 1500); // 1.5 seconds delay to show the toast
        } else {
          toast.error('Failed to connect Telegram account');
        }
      }
      // Add handlers for other social platforms
      if (event.data.type === 'TWITTER_AUTH_SUCCESS') {
        if (event.data.success) {
          toast.success('Twitter connected successfully!');
          // Store connection info in localStorage for toast after refresh
          localStorage.setItem('lastConnectedPlatform', 'Twitter');
          localStorage.setItem('showConnectionSuccessToast', 'true');
          
          // Wait a short moment to allow the toast to be visible
          setTimeout(() => {
            // Refresh the entire page to get the latest state from the server
            window.location.reload();
          }, 1500); // 1.5 seconds delay to show the toast
        } else {
          toast.error(event.data.error || 'Failed to connect Twitter account');
        }
      }
      if (event.data.type === 'DISCORD_AUTH_SUCCESS') {
        if (event.data.success) {
          toast.success('Discord connected successfully!');
          // Store connection info in localStorage for toast after refresh
          localStorage.setItem('lastConnectedPlatform', 'Discord');
          localStorage.setItem('showConnectionSuccessToast', 'true');
          
          // Wait a short moment to allow the toast to be visible
          setTimeout(() => {
            // Refresh the entire page to get the latest state from the server
            window.location.reload();
          }, 1500); // 1.5 seconds delay to show the toast
        } else {
          toast.error(event.data.error || 'Failed to connect Discord account');
        }
      }
      if (event.data.type === 'GMAIL_AUTH_SUCCESS') {
        if (event.data.success) {
          toast.success('Gmail connected successfully!');
          // Store connection info in localStorage for toast after refresh
          localStorage.setItem('lastConnectedPlatform', 'Gmail');
          localStorage.setItem('showConnectionSuccessToast', 'true');
          
          // Wait a short moment to allow the toast to be visible
          setTimeout(() => {
            // Refresh the entire page to get the latest state from the server
            window.location.reload();
          }, 1500); // 1.5 seconds delay to show the toast
        } else {
          toast.error(event.data.error || 'Failed to connect Gmail account');
        }
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [refreshUser, tasks, setTasks]);

  // Calculate total XP
  const totalXP = tasks.reduce((sum: number, task: TaskWithTitle) => 
    task.completed ? sum + task.xpReward : sum, 0);

  // Update tasks
  const updateTasks = (taskId: string, updates: Partial<TaskWithTitle>) => {
    setTasks(prevTasks => 
      prevTasks.map((task: TaskWithTitle) => 
        task.taskId === taskId 
          ? { ...task, ...updates } 
          : task
      )
    );
  };

  // Set up interval to check status
  useEffect(() => {
    let interval: NodeJS.Timeout;
    
    if (twitterFollowStatus.status === 'verifying') {
      // Check status every 5 seconds
      interval = setInterval(() => {
        checkTwitterFollowStatus();
      }, 5000);
    }
    
    return () => {
      if (interval) {
        clearInterval(interval);
      }
    };
  }, [twitterFollowStatus.status, user?.id]);

  const checkTwitterFollowStatus = async () => {
    if (!user?.id) return;
    try {
      const response = await getTwitterFollowStatus(parseInt(user.id));
      console.log('Twitter follow status response:', response);
      
      // Update the status
      if (response?.data) {
        setTwitterFollowStatus({ 
          status: response.data.status || 'verifying'
        });
      }
      
      // If verification is completed, update the task state and stop checking
      if (response?.data?.status === 'completed') {
        updateTasks('twitter_follow', { completed: true, showVerify: false, isVerifying: false });
        toast.success('Twitter follow verified successfully!');
        refreshUser();
        // Stop checking status by setting status to completed
        setTwitterFollowStatus({ status: 'completed' });
      }
    } catch (error) {
      console.error('Error checking Twitter follow status:', error);
    }
  };

  const renderTask = (task: TaskWithTitle) => {
    // Handle dynamic Twitter tasks
    if (task.taskId.startsWith('twitter_dynamic_') && task.dynamicTaskId) {
      if (task.completed) {
        return (
          <PremiumButton
            variant="secondary"
            disabled
            className="opacity-50"
          >
            ✓ Verified
          </PremiumButton>
        );
      }
      
      const verifyState = dynamicTwitterVerifyStates[task.taskId];
      
      if (task.showVerify) {
        return (
          <div className="flex items-center gap-2">
            <PremiumButton            
              onClick={() => {
                console.log('Verify button clicked for task:', task);
                handleDynamicTwitterVerify(task);
              }}
              variant="success"
              disabled={verifyState?.status === 'verifying'}
            >
              {verifyState?.status === 'verifying' 
                ? `Verifying... ${Math.floor((verifyState?.remainingTime || 0) / 60000)}:${String(Math.floor(((verifyState?.remainingTime || 0) % 60000) / 1000)).padStart(2, '0')}`
                : 'Verify'}
            </PremiumButton>
          </div>
        );
      }
      
      return (
        <PremiumButton
          onClick={() => {
            if (task.username) {
              window.open(`https://x.com/intent/follow?screen_name=${task.username}`, '_blank');
              toast(`Please follow @${task.username} on Twitter and then click Verify`);
              
              // Update task to show verify button
              updateTasks(task.taskId, { showVerify: true });
              
              // Also update the dynamic Twitter verify state
              setDynamicTwitterVerifyStates(prev => ({
                ...prev,
                [task.taskId]: {
                  showVerify: true,
                  status: 'idle'
                }
              }));
            } else {
              toast.error('Twitter username not found for this task');
            }
          }}
          variant="premium"
        >
          Complete
        </PremiumButton>
      );
    }
    
    switch (task.taskId) {
      case 'discord_join':
        if (task.completed) {
          return (
            <PremiumButton
              variant="secondary"
              disabled
              className="opacity-50"
            >
              ✓ Verified
            </PremiumButton>
          );
        }

        if (task.showVerify) {
          return (
            <div className="flex items-center gap-2">
            {!showDiscordVerify ? (
              <PremiumButton
                onClick={handleDiscordJoinComplete}
                variant="primary"
              >
                Complete
              </PremiumButton>
            ) : (
              <PremiumButton
                onClick={handleDiscordJoinVerify}
                variant="success"
              >
                {discordJoinStatus.status === 'verifying' 
                  ? `Verifying... ${Math.floor((discordJoinStatus.remainingTime || 0) / 60000)}:${String(Math.floor(((discordJoinStatus.remainingTime || 0) % 60000) / 1000)).padStart(2, '0')}`
                  : 'Verify'}
              </PremiumButton>
            )}
          </div>
          );
        }

        return (
          <PremiumButton
            variant="premium"
            onClick={() => {
              window.open('https://discord.gg/EQnzSZMx6F', '_blank');
              updateTasks(task.taskId, { showVerify: true });
              setShowDiscordVerify(true);
              toast('Please join our Discord server and then click Verify');
            }}
          >
            Complete
          </PremiumButton>
        );
      case 'twitter_follow':
        if (task.completed) {
          return (
            <PremiumButton
              variant="secondary"
              disabled
              className="opacity-50"
            >
              ✓ Verified
            </PremiumButton>
          );
        }

        if (task.showVerify) {
          return (
            <div className="flex items-center gap-2">
            {!showTwitterVerify ? (
              <PremiumButton
                onClick={handleTwitterFollowVerify}
                variant="success"
              >
                {twitterFollowStatus.status === 'verifying' 
                  ? 'Verifying...'
                  : 'Verify'}
              </PremiumButton>
            ) : (
              <PremiumButton
                onClick={handleTwitterFollowComplete}
                variant="primary"
              >
                Complete
              </PremiumButton>
            )}
          </div>
          );
        }

        return (
          <PremiumButton
            variant="premium"
            onClick={handleTwitterFollowComplete}
          >
            Complete
          </PremiumButton>
        );
      case 'twitter_likepost':
        if (task.completed) {
          return (
            <PremiumButton
              variant="secondary"
              disabled
              className="opacity-50"
            >
              ✓ Verified
            </PremiumButton>
          );
        }

        if (task.showVerify) {
          return (
            <div className="flex items-center gap-2">
              <PremiumButton
                onClick={() => {
                  if (task.tweetUrl) {
                    window.open(task.tweetUrl, '_blank');
                  }
                  handleTwitterLikePostTask(task);
                }}
                variant="success"
              >
                Verify
              </PremiumButton>
            </div>
          );
        }

        return (
          <PremiumButton
            variant="primary"
            onClick={() => handleTwitterLikePostTask(task)}
          >
            Complete
          </PremiumButton>
        );
      case 'telegram_join':
        if (task.completed) {
          return (
            <PremiumButton
              variant="secondary"
              disabled
              className="opacity-50"
            >
              ✓ Verified
            </PremiumButton>
          );
        }

        if (task.showVerify) {
          return (
            <div className="flex items-center gap-2">
              <PremiumButton
                onClick={() => {
                  window.open('https://t.me/suijackbet', '_blank');
                  handleTelegramJoinComplete();
                }}
                variant="success"
              >
                Verify
              </PremiumButton>
            </div>
          );
        }

        return (
          <PremiumButton
            variant="premium"
            onClick={() => {
              window.open('https://t.me/suijackbet', '_blank');
              updateTasks(task.taskId, { showVerify: true });
              toast('Please join our Telegram channel and then click Verify');
            }}
          >
            Complete
          </PremiumButton>
        );
      case 'youtube_subscribe':
        // If the task is completed, show "Verified"
        if (task.completed) {
          return (
            <PremiumButton
              variant="secondary"
              disabled
              className="opacity-50"
            >
              ✓ Verified
            </PremiumButton>
          );
        }

        if (task.showVerify) {
          return (
            <div className="flex items-center gap-2">
            {!showYoutubeVerify ? (
              <PremiumButton
                onClick={handleYoutubeSubscribeVerify}
                variant="primary"
              >
                Complete
              </PremiumButton>
            ) : (
              <PremiumButton
                onClick={handleYoutubeSubscribeVerify}
                variant="success"
              >
                {youtubeSubscribeStatus.status === 'verifying' 
                  ? `Verifying... ${Math.floor((youtubeSubscribeStatus.remainingTime || 0) / 60000)}:${String(Math.floor(((youtubeSubscribeStatus.remainingTime || 0) % 60000) / 1000)).padStart(2, '0')}`
                  : 'Verify'}
              </PremiumButton>
            )}
          </div>
          );
        }
        
        return (
          <PremiumButton
            variant="premium"
            onClick={() => {
              window.open('https://www.youtube.com/channel/UCW-o0a71SptCX9mObM15AAA', '_blank');
              updateTasks(task.taskId, { showVerify: true });
              setShowYoutubeVerify(true);
              toast('Please subscribe to our YouTube channel and then click Verify');
            }}
          >
            Complete
          </PremiumButton>
        );
      case 'daily_checkin':
        if (task.completed) {
          return (
            <PremiumButton
              variant="secondary"
              disabled
              className="opacity-50"
            >
              ✓ Claimed
            </PremiumButton>
          );
        }
        return (
          <PremiumButton
            onClick={handleOpenDailySpinner}
            variant="premium"
            disabled={user?.lastDailyCheckin ? new Date(user.lastDailyCheckin) >= new Date() : false}
          >
            {user?.lastDailyCheckin && new Date(user.lastDailyCheckin) >= new Date() ? "Claimed" : "Claim"}
          </PremiumButton>
        );
      case 'refer_users':
        return (
          <PremiumButton
            onClick={handleCopyReferral}
            variant="premium"
          >
            Copy
          </PremiumButton>
        );
      case 'watch_ad':
        return (
          <PremiumButton
            onClick={handleWatchAd}
            variant="premium"
          >
            Watch Ad
          </PremiumButton>
        );
      case 'twitter_connect':
        if (user?.twitterUsername) {
          return (
            <PremiumButton
              variant="secondary"
              disabled
              className="opacity-50"
            >
              @{user.twitterUsername}
            </PremiumButton>
          );
        }
        return (
          <PremiumButton
            variant="premium"
            onClick={() => handleTaskClick(task)}
          >
            Connect
          </PremiumButton>
        );
      case 'discord_connect':
        if (user?.discordUsername) {
          return (
            <PremiumButton
              variant="secondary"
              disabled
              className="opacity-50"
            >
              {user.discordUsername}
            </PremiumButton>
          );
        }
        return (
          <PremiumButton
            variant="premium"
            onClick={() => handleTaskClick(task)}
          >
            Connect
          </PremiumButton>
        );
      default:
        return (
          <>
            {task.completed ? (
              <PremiumButton
                variant="secondary"
                disabled
                className="opacity-50"
              >
                ✓ Verified
              </PremiumButton>
            ) : (
              <PremiumButton
                variant="premium"
                onClick={() => handleTaskClick(task)}
              >
                Complete
              </PremiumButton>
            )}
          </>
        );
    }
  };

  const handleDynamicTwitterVerify = useCallback(async (task: TaskWithTitle) => {
    if (!user?.id) return;
    
    try {
      window.open(`https://x.com/intent/follow?screen_name=${task.username}`, '_blank');
      const response = await api.verifyTwitterDynamicFollow(parseInt(user.id), task.dynamicTaskId!);
      
      if (response.success) {
        toast.success(`Twitter follow verified! You earned ${response.xpAwarded || 0} $SJB`);
        
        // Update the task as completed
        updateTasks(task.taskId, { completed: true, showVerify: false, isVerifying: false });
        
        // Reset verification state by removing it completely
        setDynamicTwitterVerifyStates(prev => {
          const newState = { ...prev };
          delete newState[task.taskId];
          return newState;
        });
        
        // Store task info in localStorage for toast after refresh
        localStorage.setItem('lastCompletedTask', task.title);
        localStorage.setItem('showTaskCompletedToast', 'true');
        
        // Refresh user data to update XP
        refreshUser();
        
        // Wait a short moment to allow the toast to be visible
        setTimeout(() => {
          // Refresh the entire page to get the latest state from the server
          window.location.reload();
        }, 1500); // 1.5 seconds delay to show the toast
      } else {
        toast.error(response.error || 'Failed to verify follow. Please try again.');
        
        // Reset verification UI
        updateTasks(task.taskId, { showVerify: false, isVerifying: false });
        
        // Reset verification state by removing it completely
        setDynamicTwitterVerifyStates(prev => {
          const newState = { ...prev };
          delete newState[task.taskId];
          return newState;
        });
      }
    } catch (error: any) {
      console.error('Error verifying dynamic task:', error);
      toast.error('Verification failed. Please try again.');
      
      // Reset verification UI
      updateTasks(task.taskId, { showVerify: false, isVerifying: false });
      
      // Reset verification state by removing it completely
      setDynamicTwitterVerifyStates(prev => {
        const newState = { ...prev };
        delete newState[task.taskId];
        return newState;
      });
    }
  }, [user?.id, refreshUser]);

  // Telegram Join handlers
  const handleTelegramJoinComplete = async () => {
    if (!user?.id) return;
    try {
      const response = await verifyTelegramJoin(parseInt(user.id));
      console.log('Telegram join verification response:', response);
      
      // Update task state
      updateTasks('telegram_join', { completed: true, showVerify: false });
      toast.success('Telegram join verified successfully!');
      
      // Refresh user data to update XP
      const userResponse = await api.getUser(user.walletAddress);
      if (userResponse.success) {
        setTasks(userResponse.user.Tasks);
      }
    } catch (error) {
      console.error('Error verifying Telegram join:', error);
      toast.error('Failed to verify Telegram join');
    }
  };

  const handleTelegramJoinVerify = useCallback(async () => {
    if (!user?.id) return;
    
    try {
      window.open('https://t.me/suijackbet', '_blank');
      const response = await verifyTelegramJoin(parseInt(user.id));
      
      if (response?.success) {
        toast.success(`Telegram join verified! You earned ${response.xpAwarded || 125} $SJB`);
        
        // Update the local task state to show as completed immediately
        setTasks(prevTasks => {
          return prevTasks.map(t => {
            if (t.taskId === 'telegram_join') {
              return { ...t, completed: true };
            }
            return t;
          });
        });
        
        // Close the verification modal
        setShowTelegramJoinVerify(false);
        
        // Store task info in localStorage for toast after refresh
        localStorage.setItem('lastCompletedTask', 'Join Telegram');
        localStorage.setItem('showTaskCompletedToast', 'true');
        
        // Wait a short moment to allow the toast to be visible
        setTimeout(() => {
          // Refresh the entire page to get the latest state from the server
          window.location.reload();
        }, 1500); // 1.5 seconds delay to show the toast
      } else {
        toast.error(response.error || 'Failed to verify Telegram join');
        setShowTelegramJoinVerify(false);
      }
    } catch (error: any) {
      console.error('Error starting Telegram join verification:', error);
      if (error.response?.data?.error === 'Please reconnect your Telegram account') {
        toast.error('Please connect your Telegram account first');
      } else {
        toast.error('Failed to start Telegram join verification');
      }
      setShowTelegramJoinVerify(false);
    }
  }, [user?.id]);

  const handleDiscordJoinComplete = () => {
    window.open('https://discord.gg/EQnzSZMx6F', '_blank');
    setShowDiscordVerify(true);
  };

  const handleDiscordJoinVerify = useCallback(async () => {
    if (!user?.id) return;
    
    try {
      window.open('https://discord.gg/EQnzSZMx6F', '_blank');
      const response = await verifyDiscordJoin(parseInt(user.id));
      
      if (response?.success) {
        toast.success(`Discord join verified! You earned ${response.xpAwarded || 125} $SJB`);
        
        // Update the local task state to show as completed immediately
        setTasks(prevTasks => {
          return prevTasks.map(t => {
            if (t.taskId === 'discord_join') {
              return { ...t, completed: true };
            }
            return t;
          });
        });
        
        // Close the verification modal
        setShowDiscordVerify(false);
        
        // Store task info in localStorage for toast after refresh
        localStorage.setItem('lastCompletedTask', 'Join Discord');
        localStorage.setItem('showTaskCompletedToast', 'true');
        
        // Wait a short moment to allow the toast to be visible
        setTimeout(() => {
          // Refresh the entire page to get the latest state from the server
          window.location.reload();
        }, 1500); // 1.5 seconds delay to show the toast
      } else {
        toast.error(response.error || 'Failed to verify Discord join');
        setShowDiscordVerify(false);
      }
    } catch (error: any) {
      console.error('Error starting Discord join verification:', error);
      if (error.response?.data?.error === 'User has not connected Discord account') {
        toast.error('Please connect your Discord account first');
      } else {
        toast.error('Join the discord server first');
      }
      setShowDiscordVerify(false);
    }
  }, [user?.id]);

  const handleTwitterFollowComplete = useCallback(() => {
    window.open('https://x.com/intent/follow?screen_name=SuiJackBet', '_blank');
    updateTasks('twitter_follow', { showVerify: true });
    toast('Please follow our Twitter account and then click Verify');
  }, []);

  const handleTwitterFollowVerify = useCallback(async () => {
    if (!user?.id) return;
    
    try {
      window.open('https://x.com/intent/follow?screen_name=SuiJackBet', '_blank');
      const response = await verifyTwitterFollow(parseInt(user.id));
      
      if (response?.success) {
        toast.success(`Twitter follow verified! You earned ${response.xpAwarded || 125} $SJB`);
        
        // Update the local task state to show as completed immediately
        setTasks(prevTasks => {
          return prevTasks.map(t => {
            if (t.taskId === 'twitter_follow') {
              return { ...t, completed: true };
            }
            return t;
          });
        });
        
        // Close the verification modal
        setShowTwitterVerify(false);
        
        // Store task info in localStorage for toast after refresh
        localStorage.setItem('lastCompletedTask', 'Follow on Twitter');
        localStorage.setItem('showTaskCompletedToast', 'true');
        
        // Wait a short moment to allow the toast to be visible
        setTimeout(() => {
          // Refresh the entire page to get the latest state from the server
          window.location.reload();
        }, 1500); // 1.5 seconds delay to show the toast
      } else {
        toast.error(response.error || 'Failed to verify Twitter follow');
        setShowTwitterVerify(false);
        // Reset the task state to show Complete button
        setTasks(prevTasks => {
          return prevTasks.map(t => {
            if (t.taskId === 'twitter_follow') {
              return { ...t, showVerify: false };
            }
            return t;
          });
        });
      }
    } catch (error: any) {
      console.error('Error starting Twitter follow verification:', error);
      if (error.response?.data?.error === 'Please connect your Twitter account first' || 
          error.response?.data?.error === 'You must connect your Twitter account first') {
        toast.error('Please connect your Twitter account first');
      } else {
        toast.error('Failed to start Twitter follow verification');
      }
      setShowTwitterVerify(false);
      // Reset the task state to show Complete button
      setTasks(prevTasks => {
        return prevTasks.map(t => {
          if (t.taskId === 'twitter_follow') {
            return { ...t, showVerify: false };
          }
          return t;
        });
      });
    }
  }, [user?.id]);

  const checkDiscordJoinStatus = async () => {
    if (!user?.id) return;
    try {
      const response = await getDiscordJoinStatus(parseInt(user.id));
      if (!response?.data) {
        throw new Error('Invalid response from server');
      }
      setDiscordJoinStatus(response.data);
      
      if (response.data.status === 'completed') {
        setShowDiscordVerify(false);
        // Refresh tasks to update XP
        const userResponse = await api.getUser(user.walletAddress);
        if (userResponse.success) {
          setTasks(userResponse.user.Tasks);
        }
      } else if (response.data.status === 'pending') {
        setShowDiscordVerify(false);
      }
    } catch (error) {
      console.error('Error checking Discord join status:', error);
    }
  };

  // YouTube Subscribe handlers
  const handleYoutubeSubscribeComplete = () => {
    window.open('https://www.youtube.com/channel/UCW-o0a71SptCX9mObM15AAA', '_blank');
    toast('Please subscribe to our YouTube channel and then click Verify');
    setShowYoutubeVerify(true);
  };

  const handleYoutubeSubscribeVerify = useCallback(async () => {
    if (!user?.id) return;
    
    try {
      window.open('https://www.youtube.com/channel/UCW-o0a71SptCX9mObM15AAA', '_blank');
      const response = await verifyYoutubeSubscribe(parseInt(user.id));
      setVerifyingYoutube(false);
      
      if (response.success) {
        toast.success(`YouTube subscription verified! You earned ${response.xpAwarded || 50} $SJB`);
        
        // Update the local task state to show as completed immediately
        setTasks(prevTasks => {
          return prevTasks.map(t => {
            if (t.taskId === 'youtube_subscribe') {
              return { ...t, completed: true };
            }
            return t;
          });
        });
        
        // Close the verification modal
        setShowYoutubeVerify(false);
        
        // Store task info in localStorage for toast after refresh
        localStorage.setItem('lastCompletedTask', 'Subscribe to YouTube');
        localStorage.setItem('showTaskCompletedToast', 'true');
        
        // Wait a short moment to allow the toast to be visible
        setTimeout(() => {
          // Refresh the entire page to get the latest state from the server
          window.location.reload();
        }, 1500); // 1.5 seconds delay to show the toast
      } else {
        toast.error(response.error || 'Failed to verify YouTube subscription');
        setShowYoutubeVerify(false);
      }
    } catch (error: any) {
      console.error('Error verifying YouTube subscription:', error);
      setVerifyingYoutube(false);
      toast.error('Failed to verify YouTube subscription');
      setShowYoutubeVerify(false);
    }
  }, [user?.id, refreshUser]);

  const checkYoutubeSubscribeStatus = async () => {
    if (!user?.id) return;
    try {
      const response = await getYoutubeSubscribeStatus(parseInt(user.id));
      setYoutubeSubscribeStatus({ ...response.data, timeRemaining: response.data.remainingTime });
      
      if (response.data.status === 'completed') {
        setShowYoutubeVerify(false);
        const userResponse = await api.getUser(user.walletAddress);
        if (userResponse.success) {
          setTasks(userResponse.user.Tasks);
        }
      } else if (response.data.status === 'pending') {
        setShowYoutubeVerify(false);
      }
    } catch (error) {
      console.error('Error checking YouTube subscribe status:', error);
    }
  };

  // Fetch dynamic Twitter tasks
  useEffect(() => {
    const fetchDynamicTasks = async () => {
      if (!user?.id) return;
      
      try {
        setLoadingDynamicTasks(true);
        const response = await api.getTwitterDynamicTasks(parseInt(user.id));
        setDynamicTwitterTasks(response);
      } catch (error) {
        console.error('Error fetching dynamic Twitter tasks:', error);
      } finally {
        setLoadingDynamicTasks(false);
      }
    };

    if (user) {
      fetchDynamicTasks();
    }
  }, [user]);

  // Handle dynamic Twitter task completion
  const handleDynamicTaskComplete = async (task: DynamicTwitterTask) => {
    if (!user?.id) return;
    
    try {
      // First, open Twitter to follow the account
      window.open(`https://x.com/intent/follow?screen_name=${task.username}`, '_blank');
      
      // Mark task as verifying
      setDynamicTwitterTasks(prevTasks => 
        prevTasks.map(t => 
          t.accountId === task.accountId 
            ? { ...t, isVerifying: true } 
            : t
        )
      );
      
      // Verify the follow
      const result = await api.verifyTwitterDynamicFollow(parseInt(user.id), task.accountId);
      
      if (result.success) {
        toast.success(`Twitter follow verified!`);
        
        // Update the task as completed
        setDynamicTwitterTasks(prevTasks => 
          prevTasks.map(t => 
            t.accountId === task.accountId 
              ? { ...t, completed: true, isVerifying: false } 
              : t
          )
        );
        
        // Refresh user data to update XP
        refreshUser();
      } else {
        toast.error(result.error || 'Failed to verify follow. Please try again.');
        
        // Reset verifying state
        setDynamicTwitterTasks(prevTasks => 
          prevTasks.map(t => 
            t.accountId === task.accountId 
              ? { ...t, isVerifying: false } 
              : t
          )
        );
      }
    } catch (error: any) {
      console.error('Error completing dynamic task:', error);
      if (error.response?.data?.error === 'Please connect your Twitter account first' || 
          error.response?.data?.error === 'You must connect your Twitter account first') {
        toast.error('Please connect your Twitter account first');
      } else {
        toast.error('Failed to complete task. Please try again.');
      }
      
      // Reset verifying state
      setDynamicTwitterTasks(prevTasks => 
        prevTasks.map(t => 
          t.accountId === task.accountId 
            ? { ...t, isVerifying: false } 
            : t
        )
      );
    }
  };

  const renderDynamicTask = (task: DynamicTwitterTask) => {
    return (
      <div key={task.accountId} className="flex items-center justify-between p-4 bg-betting-dark/50 border border-betting-border rounded-lg">
        <div>
          <h3 className="font-medium text-white">{task.displayName}</h3>
          <p className="text-sm text-gray-400">
            {task.description}
          </p>
        </div>
        <div className="flex items-center space-x-4">
          <span className="text-betting-highlight font-medium">
            {task.xpReward} $SJB
          </span>
          {task.completed ? (
            <span className="px-4 py-2 rounded-lg font-medium bg-green-600 text-white">
              Completed
            </span>
          ) : task.isVerifying ? (
            <span className="px-4 py-2 rounded-lg font-medium bg-gray-600 text-white flex items-center">
              <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
              </svg>
              Verifying
            </span>
          ) : (
            <button
              onClick={() => handleDynamicTaskComplete(task)}
              className="px-4 py-2 rounded-lg font-medium bg-betting-highlight text-white hover:bg-betting-highlight/80 transition-colors"
            >
              Follow
            </button>
          )}
        </div>
      </div>
    );
  };

  // Fetch referral statistics
  const fetchReferralStats = async () => {
    try {
      setLoadingReferralStats(true);
      const response = await api.getReferralStats();
      if (response.success) {
        console.log('Referral stats:', response.data);
        setReferralStats(response.data);
      } else {
        console.error('Error fetching referral stats:', response.error);
      }
    } catch (error) {
      console.error('Error fetching referral stats:', error);
    } finally {
      setLoadingReferralStats(false);
    }
  };

  // Fetch referral stats when user data is loaded
  useEffect(() => {
    if (user?.id) {
      fetchReferralStats();
    }
  }, [user?.id]);

  // Show toasts after page reload
  useEffect(() => {
    // Check for XP won toast
    const showXpWonToast = localStorage.getItem('showXpWonToast');
    const lastXpWon = localStorage.getItem('lastXpWon');
    
    if (showXpWonToast === 'true' && lastXpWon) {
      toast.success(`You won ${lastXpWon} $SJB!`, {
        duration: 5000 // Show for 5 seconds
      });
      
      // Clear the toast flags
      localStorage.removeItem('showXpWonToast');
      localStorage.removeItem('lastXpWon');
    }
    
    // Check for task completed toast
    const showTaskCompletedToast = localStorage.getItem('showTaskCompletedToast');
    const lastCompletedTask = localStorage.getItem('lastCompletedTask');
    
    if (showTaskCompletedToast === 'true' && lastCompletedTask) {
      toast.success(`${lastCompletedTask} completed successfully!`, {
        duration: 5000 // Show for 5 seconds
      });
      
      // Clear the toast flags
      localStorage.removeItem('showTaskCompletedToast');
      localStorage.removeItem('lastCompletedTask');
    }
    
    // Check for social connection success toast
    const showConnectionSuccessToast = localStorage.getItem('showConnectionSuccessToast');
    const lastConnectedPlatform = localStorage.getItem('lastConnectedPlatform');
    
    if (showConnectionSuccessToast === 'true' && lastConnectedPlatform) {
      toast.success(`${lastConnectedPlatform} connected successfully!`, {
        duration: 5000 // Show for 5 seconds
      });
      
      // Clear the toast flags
      localStorage.removeItem('showConnectionSuccessToast');
      localStorage.removeItem('lastConnectedPlatform');
    }
  }, []);

  const forceRefresh = async () => {
    try {
      // Clear any localStorage data related to daily check-in
      localStorage.removeItem('lastDailyCheckin');
      localStorage.removeItem('userTasks');
      
      // Refresh user data from server
      await refreshUser();
      
      // Force page reload to ensure all state is fresh
      window.location.reload();
    } catch (error) {
      console.error('Error refreshing data:', error);
    }
  };

  const renderDebugSection = () => {
    if (process.env.NODE_ENV !== 'development' || !user) return null;
    
    return (
      <div className="fixed bottom-2 right-2 sm:bottom-4 sm:right-4 bg-betting-dark/80 p-3 sm:p-4 rounded-lg border border-betting-border text-xs sm:text-sm max-w-[200px] sm:max-w-none">
        <p className="text-gray-400">Debug Info:</p>
        <p className="text-white">User ID: {user?.id}</p>
        <div className="mt-2 flex flex-col space-y-1 sm:space-y-2">
          <button 
            onClick={async () => {
              if (user?.id) {
                try {
                  const result = await api.resetDailyTask(parseInt(user.id));
                  if (result.success) {
                    toast.success('Daily check-in reset requested');
                    
                    // Force update the user's lastDailyCheckin time in memory
                    setUser(prevUser => {
                      if (!prevUser) return prevUser;
                      return {
                        ...prevUser,
                        lastDailyCheckin: null
                      };
                    });
                    
                    // Update tasks
                    setTasks(prevTasks => 
                      prevTasks.map(task => {
                        if (task.taskId === 'daily_checkin') {
                          return {
                            ...task,
                            completed: false,
                            nextClaimTime: undefined
                          };
                        }
                        return task;
                      })
                    );
                    
                    // Clear localStorage
                    localStorage.removeItem('lastDailyCheckin');
                    localStorage.removeItem('userTasks');
                    
                    // Refresh user data
                    await forceRefresh();
                  } else {
                    toast.error('Failed to reset daily check-in');
                  }
                } catch (error) {
                  console.error('Error resetting daily check-in:', error);
                  toast.error('Error resetting daily check-in');
                }
              }
            }}
            className="px-2 py-1 sm:px-3 sm:py-1 bg-red-500 text-white text-xs rounded hover:bg-red-600"
          >
            Reset Daily Check-in
          </button>
        </div>
      </div>
    );
  };

  const handleTwitterLikePostComplete = () => {
    window.open('https://twitter.com/SuiJackBet', '_blank');
    setShowTwitterVerify(true);
  };

  const handleTwitterLikePostVerify = async () => {
    if (!user) return;
    
    try {
      const response = await api.verifyTwitterLikePost(parseInt(user.id));
      
      if (response.success) {
        toast.success(`Twitter like and repost verified! You earned ${response.xpAwarded || 50} $SJB`);
        
        // Update task status
        updateTasks('twitter_likepost', { completed: true, showVerify: false });
        
        // Update localStorage
        try {
          const updatedTasks = tasks.map(task => 
            task.taskId === 'twitter_likepost' 
              ? { ...task, completed: true, showVerify: false } 
              : task
          );
          localStorage.setItem('userTasks', JSON.stringify(updatedTasks));
        } catch (storageError) {
          console.error('Error saving to localStorage:', storageError);
        }
        
        // Refresh user data to get updated XP
        refreshUser();
      } else {
        toast.error(response.error || 'Failed to verify Twitter like and repost');
      }
    } catch (error: any) {
      console.error('Error verifying Twitter like and repost:', error);
      toast.error('Failed to verify Twitter like and repost');
    }
  };

  const handleWatchAd = async () => {
    // Check if the user has watched an ad in the last 1 minute
    const lastAdWatch = localStorage.getItem('lastAdWatch');
    if (lastAdWatch) {
      const lastWatchTime = new Date(lastAdWatch).getTime();
      const currentTime = new Date().getTime();
      const timeDiff = currentTime - lastWatchTime;
      const cooldownTime = 1 * 60 * 1000; // 1 minute in milliseconds
      
      if (timeDiff < cooldownTime) {
        const remainingSeconds = Math.ceil((cooldownTime - timeDiff) / 1000);
        toast.error(`Please wait ${remainingSeconds} seconds before watching another ad`);
        return;
      }
    }
    
    // Open the ad modal
    setIsAdModalOpen(true);
  };

  const handleAdComplete = async () => {
    // Set the last ad watch time
    localStorage.setItem('lastAdWatch', new Date().toISOString());
    
    try {
      // Verify ad view with backend
      const response = await api.verifyAdView({ adType: 'task' });
      
      if (response.success) {
        toast.success(`You earned ${response.xpAwarded} $SJB!`);
        
        // Update the task as completed
        const updatedTasks = tasks.map(task => {
          if (task.taskId === 'watch_ad') {
            return { ...task, completed: true };
          }
          return task;
        });
        
        setTasks(updatedTasks);
        
        // Update user XP
        if (user) {
          setUser({
            ...user,
            xp: (user.xp || 0) + response.xpAwarded
          });
        }
      } else {
        toast.error(response.error || 'Failed to verify ad view');
      }
    } catch (error: any) {
      console.error('Error verifying ad view:', error);
      
      // Handle daily limit error
      if (error.response?.status === 429) {
        const errorData = error.response?.data;
        toast.error(errorData?.error || 'Daily ad view limit reached. You can only claim ad rewards up to 10 times per day.');
      } else {
        toast.error('Failed to verify ad view');
      }
    }
  };

  // Memoize task rendering
  const renderTwitterFollowTask = useCallback((task: TaskWithTitle) => {
    if (task.completed) {
      return (
        <button
          className="px-4 py-2 rounded-lg font-medium bg-betting-dark/50 text-gray-500 cursor-not-allowed"
          disabled
        >
          Verified
        </button>
      );
    }

    if (task.showVerify) {
      return (
        <div className="flex items-center gap-2">
          <button
            onClick={handleTwitterFollowVerify}
            className="px-4 py-2 bg-green-600 text-white rounded hover:bg-green-700 transition-colors"
          >
            {twitterFollowStatus.status === 'verifying' 
              ? 'Verifying...'
              : 'Verify'}
          </button>
        </div>
      );
    }

    return (
      <button
        className="bg-blue-500 text-white px-4 py-2 rounded"
        onClick={handleTwitterFollowComplete}
      >
        Complete
      </button>
    );
  }, [twitterFollowStatus.status, handleTwitterFollowVerify, handleTwitterFollowComplete]);

  // Memoize task list
  const taskList = useMemo(() => {
    return tasks.map((task: TaskWithTitle) => {
      switch (task.taskId) {
        case 'twitter_follow':
          return renderTwitterFollowTask(task);
        // ... other cases ...
        default:
          return null;
      }
    });
  }, [tasks, renderTwitterFollowTask]);

  // Optimize useEffect for status checking
  useEffect(() => {
    let interval: NodeJS.Timeout;
    
    if (twitterFollowStatus.status === 'verifying') {
      interval = setInterval(checkTwitterFollowStatus, 5000);
    }
    
    return () => {
      if (interval) {
        clearInterval(interval);
      }
    };
  }, [twitterFollowStatus.status, checkTwitterFollowStatus]);

  // Optimize API calls with debouncing
  const debouncedRefreshUser = useCallback(
    debounce(() => {
      refreshUser();
    }, 1000),
    [refreshUser]
  );

  // Optimize task updates with batching
  const updateTask = useCallback((taskId: string, updates: Partial<TaskWithTitle>) => {
    setTasks(prevTasks => 
      prevTasks.map(task => 
        task.taskId === taskId 
          ? { ...task, ...updates } 
          : task
      )
    );
  }, []);

  // Optimize error handling
  const handleError = useCallback((error: Error, message: string) => {
    console.error(message, error);
    toast.error(message);
  }, []);

  // Optimize status updates
  const updateTwitterFollowStatus = useCallback((status: string) => {
    setTwitterFollowStatus({ status });
    if (status === 'completed') {
      updateTask('twitter_follow', { completed: true, showVerify: false });
      debouncedRefreshUser();
    }
  }, [updateTask, debouncedRefreshUser]);

  // In the useEffect where tasks are fetched or processed
  useEffect(() => {
    const fetchTasks = async () => {
      if (!user?.walletAddress) return;
      
      try {
        const response = await api.getUser(user.walletAddress);
        if (response.success) {
          // Filter out the Telegram connect task
          const filteredTasks = response.user.Tasks.filter((task: TaskWithTitle) => 
            task.taskId !== 'telegram_connect'
          );
          setTasks(filteredTasks);
        }
      } catch (error) {
        console.error('Error fetching tasks:', error);
      }
    };

    fetchTasks();
  }, [user?.walletAddress]);

  // Add this after other useEffect hooks
  useEffect(() => {
    const fetchLeaderboard = async () => {
      try {
        setLoadingLeaderboard(true);
        const response = await api.getLeaderboard(1, 50);
        setLeaderboardUsers(response.users);
      } catch (error) {
        console.error('Error fetching leaderboard:', error);
        toast.error('Failed to load leaderboard');
      } finally {
        setLoadingLeaderboard(false);
      }
    };

    fetchLeaderboard();
  }, []);

  // Helper: Build stats for PremiumHeader
  const headerStats = [
    {
      label: 'Your Position',
      value: position !== null ? `#${position}` : 'Not ranked yet',
      icon: '🏆',
    },
    {
      label: 'Total $SJB Balance',
      value: `${user?.xp || 0} $SJB`,
      subtitle: user?.xp ? `(~$${(user.xp / 10).toLocaleString()})` : '',
      icon: '💰',
      variant: 'success',
      action: (
        <span
          onClick={() => setShowSjbValueInfo(true)}
          className="ml-2 cursor-pointer inline-flex items-center justify-center rounded-full border border-betting-highlight text-betting-highlight font-bold"
          style={{ width: 22, height: 22, fontSize: '1em', background: 'rgba(255,255,255,0.05)' }}
          title="More info about $SJB value"
        >
          !
        </span>
      ),
    },
    {
      label: 'Total Referrals',
      value: `${referralStats?.verifiedReferrals || 0} verified`,
      subtitle: `${referralStats?.unverifiedReferrals || 0} pending`,
      icon: '👥',
      variant: 'premium',
      action: (
        <PremiumButton
          onClick={handleCopyReferral}
          variant="premium"
          size="sm"
          className="w-full"
        >
          Copy Referral Link
        </PremiumButton>
      ),
    },
  ];

  if (checkingUser) {
    // Show a loading spinner while checking user status
    return (
      <div className="min-h-screen bg-gradient-to-br from-betting-dark via-black to-betting-dark">
        <AnimatedBackground />
        <div className="relative z-10 flex items-center justify-center min-h-screen">
          <PremiumLoader 
            variant="spinner" 
            size="lg" 
            text="Checking wallet status..." 
          />
        </div>
      </div>
    );
  }

  // Only show wallet connection prompt if no auth token exists
  const authToken = localStorage.getItem('authToken');
  if (!authToken) {
    // No auth token, redirect to registration page
    navigate('/');
    return null;
  }

  if (userLoading || isInitialLoad) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-betting-dark via-black to-betting-dark">
        <AnimatedBackground />
        <div className="relative z-10 flex items-center justify-center min-h-screen">
          <PremiumLoader variant="spinner" size="lg" />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-betting-dark via-black to-betting-dark relative overflow-hidden">
      <AnimatedBackground />
      {/* Premium Header */}
      <PremiumHeader
        title="SUI JACKBET"
        actions={
          user?.isAdmin && (
            <PremiumButton
              onClick={() => navigate('/admin')}
              variant="premium"
              className="ml-4"
            >
              🛠️ Admin Panel
            </PremiumButton>
          )
        }
      />
      {/* Dashboard Banner Ad */}
      <div className="relative mt-20">
        <DashboardBannerAd />
      </div>
      {/* Main Content */}
      <main className="relative z-10 container mx-auto px-4 py-8 pt-1">
        <div className="max-w-6xl mx-auto space-y-4 sm:space-y-6">
          {/* Welcome Section with Premium Stats */}
          <PremiumCard className="p-4 sm:p-8">
            <div className="text-center mb-6 sm:mb-8">
              <h1 className="text-2xl sm:text-4xl font-bold mb-4 bg-gradient-to-r from-betting-highlight via-purple-500 to-cyan-400 bg-clip-text text-transparent">
                PRE-SEASON PHASE!
              </h1>
              <p className="text-gray-300 text-base sm:text-lg">
                Complete tasks, earn $SJB, and climb the leaderboard!
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
              <PremiumStats
                title="Your Position"
                value={position !== null ? `#${position}` : 'Not ranked yet'}
                icon="🏆"
                variant="warning"
              />
              <PremiumStats
                title="Total $SJB Balance"
                value={`${user?.xp || 0} $SJB`}
                subtitle={user?.xp ? `(~$${(user.xp / 10).toLocaleString()})` : ''}
                icon="💰"
                variant="success"
                action={
                  <span
                    onClick={() => setShowSjbValueInfo(true)}
                    className="ml-2 cursor-pointer inline-flex items-center justify-center rounded-full border border-betting-highlight text-betting-highlight font-bold"
                    style={{ width: 22, height: 22, fontSize: '1em', background: 'rgba(255,255,255,0.05)' }}
                    title="More info about $SJB value"
                  >
                    !
                  </span>
                }
              />
              <PremiumStats
                title="Total Referrals"
                value={`${referralStats?.verifiedReferrals || 0} verified`}
                subtitle={`${referralStats?.unverifiedReferrals || 0} pending`}
                icon="👥"
                variant="premium"
                action={
                  <PremiumButton
                    onClick={handleCopyReferral}
                    variant="premium"
                    size="sm"
                    className="w-full"
                  >
                    Copy Referral Link
                  </PremiumButton>
                }
              />
            </div>
            {showCopySuccess && (
              <div className="mt-3 p-3 bg-green-500/20 border border-green-500/30 rounded-lg text-center text-green-400">
                Referral link copied to clipboard!
              </div>
            )}
          </PremiumCard>
          
          {/* Dashboard Banner Ad */}
          <div className="relative">
            <DashboardBannerAd />
          </div>
          
          {/* Tasks Section */}
          <PremiumCard className="p-4 sm:p-8">
            <div className="text-center mb-6 sm:mb-8">
              <h2 className="text-2xl sm:text-3xl font-bold mb-4 bg-gradient-to-r from-betting-highlight to-purple-500 bg-clip-text text-transparent">
                Earn More $SJB
              </h2>
              <p className="text-gray-300 text-base sm:text-lg">
              Complete tasks to earn $SJB and improve your position in the waitlist!
            </p>
            </div>
            <div className="space-y-4 sm:space-y-6">
              {tasks.map((task) => (
                <PremiumCard key={task.taskId} className="p-4 sm:p-6">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-3 mb-2">
                        {task.platform === 'twitter' && (
                          <svg className="w-5 h-5 sm:w-6 sm:h-6 flex-shrink-0" viewBox="0 0 24 24" fill="currentColor">
                            <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
                          </svg>
                        )}
                        {task.platform === 'discord' && (
                          <svg className="w-5 h-5 sm:w-6 sm:h-6 flex-shrink-0" viewBox="0 0 24 24" fill="currentColor">
                            <path d="M20.317 4.3698a19.7913 19.7913 0 00-4.8851-1.5152.0741.0741 0 00-.0785.0371c-.211.3753-.4447.8648-.6083 1.2495-1.8447-.2762-3.68-.2762-5.4868 0-.1636-.3933-.4058-.8742-.6177-1.2495a.077.077 0 00-.0785-.037 19.7363 19.7363 0 00-4.8852 1.515.0699.0699 0 00-.0321.0277C.5334 9.0458-.319 13.5799.0992 18.0578a.0824.0824 0 00.0312.0561c2.0528 1.5076 4.0413 2.4228 5.9929 3.0294a.0777.0777 0 00.0842-.0276c.4616-.6304.8731-1.2952 1.226-1.9942a.076.076 0 00-.0416-.1057c-.6528-.2476-1.2743-.5495-1.8722-.8923a.077.077 0 01-.0076-.1277c.1258-.0943.2517-.1923.3718-.2914a.0743.0743 0 01.0776-.0105c3.9278 1.7933 8.18 1.7933 12.0614 0a.0739.0739 0 01.0785.0095c.1202.099.246.1981.3728.2924a.077.077 0 01-.0066.1276 12.2986 12.2986 0 01-1.873.8914.0766.0766 0 00-.0407.1067c.3604.698.7719 1.3628 1.225 1.9932a.076.076 0 00.0842.0286c1.961-.6067 3.9495-1.5219 6.0023-3.0294a.077.077 0 00.0313-.0552c.5004-5.177-.8382-9.6739-3.5485-13.6604a.061.061 0 00-.0312-.0286zM8.02 15.3312c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9555-2.4189 2.157-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419-.019 1.3332-.9555 2.4189-2.1569 2.4189zm7.9748 0c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9554-2.4189 2.1569-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.9555 2.4189-2.1568 2.4189Z"/>
                            <path d="M20 8c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm0 6c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z"/>
                            <path d="M4 8c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm0 6c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z"/>
                          </svg>
                        )}
                        {task.platform === 'telegram' && (
                          <svg className="w-5 h-5 sm:w-6 sm:h-6 flex-shrink-0" viewBox="0 0 24 24" fill="currentColor">
                            <path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z"/>
                          </svg>
                        )}
                        {task.platform === 'youtube' && (
                          <svg className="w-5 h-5 sm:w-6 sm:h-6 flex-shrink-0" viewBox="0 0 24 24" fill="currentColor">
                            <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/>
                          </svg>
                        )}
                        {task.taskId === 'refer_users' && (
                          <svg className="w-5 h-5 sm:w-6 sm:h-6 flex-shrink-0" viewBox="0 0 24 24" fill="currentColor">
                            {/* Back left person */}
                            <circle cx="7" cy="9" r="2"/>
                            <path d="M7 12c-1.1 0-3 0.6-3 2v1h6v-1c0-1.4-1.9-2-3-2z"/>
                            {/* Back right person */}
                            <circle cx="17" cy="9" r="2"/>
                            <path d="M17 12c-1.1 0-3 0.6-3 2v1h6v-1c0-1.4-1.9-2-3-2z"/>
                            {/* Front center person */}
                            <circle cx="12" cy="7" r="2.5"/>
                            <path d="M12 10.5c-1.5 0-4 0.8-4 2.5v1.5h8v-1.5c0-1.7-2.5-2.5-4-2.5z"/>
                          </svg>
                        )}
                        {task.taskId === 'watch_ad' && (
                          <svg className="w-5 h-5 sm:w-6 sm:h-6 flex-shrink-0" viewBox="0 0 24 24" fill="currentColor">
                            <path d="M21 3H3c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h5v2h8v-2h5c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm0 14H3V5h18v12z"/>
                            <path d="M8 13h2v2H8zm4 0h2v2h-2zm4 0h2v2h-2z"/>
                          </svg>
                        )}
                        <h3 className="text-lg sm:text-xl font-bold text-white truncate">{task.title}</h3>
                      </div>
                      <p className="text-gray-300 mb-3 text-sm sm:text-base">{task.description}</p>
                      <div className="flex flex-wrap items-center gap-2 sm:gap-4">
                        <span className="text-betting-highlight font-bold text-sm sm:text-base">
                          +{task.xpReward || 0} $SJB
                        </span>
                        {task.type === 'daily' && (
                          <span className="text-orange-400 text-xs sm:text-sm bg-orange-400/10 px-2 py-1 rounded-full">
                            Daily
                          </span>
                        )}
                        {task.type === 'social' && (
                          <span className="text-blue-400 text-xs sm:text-sm bg-blue-400/10 px-2 py-1 rounded-full">
                            Social
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex-shrink-0">
                      {renderTask(task)}
                    </div>
                  </div>
                </PremiumCard>
              ))}
            </div>
          </PremiumCard>
      {/* Dashboard Banner Ad */}
      <div className="relative">
        <DashboardBannerAd />
      </div>

        {/* Leaderboard Section */}
          <PremiumCard className="p-4 sm:p-8">
            <div className="text-center mb-6 sm:mb-8">
              <h2 className="text-2xl sm:text-3xl font-bold mb-4 bg-gradient-to-r from-yellow-400 to-orange-500 bg-clip-text text-transparent">
                Top 50 Leaderboard
              </h2>
            </div>
            {loadingLeaderboard ? (
              <div className="flex justify-center items-center py-12">
                <PremiumLoader variant="spinner" size="lg" />
              </div>
            ) : (
              <div className="overflow-x-auto">
                {/* Mobile Leaderboard */}
                <div className="block sm:hidden space-y-3">
                  {leaderboardUsers.map((user, index) => (
                    <div
                      key={user.id}
                      className={`p-4 rounded-lg border border-betting-highlight/10 hover:bg-betting-highlight/5 transition-all duration-300 ${
                        user.id === user?.id ? 'bg-betting-highlight/10 shadow-lg' : 'bg-betting-dark/30'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-3">
                          {index < 3 ? (
                            <span className="text-xl animate-pulse">
                              {index === 0 ? '🥇' : index === 1 ? '🥈' : '🥉'}
                            </span>
                          ) : (
                            <span className="text-gray-400 font-medium text-sm">#{index + 1}</span>
                          )}
                          <span className="font-bold text-white text-sm">{user.username}</span>
                        </div>
                        <span className="font-bold text-betting-highlight text-sm">
                          {user.xp.toLocaleString()}
                        </span>
                      </div>
                      <div className="text-gray-400 text-xs">
                        UID: {user.id}
                      </div>
                    </div>
                  ))}
                </div>
                
                {/* Desktop Leaderboard */}
                <table className="w-full hidden sm:table">
                  <thead>
                    <tr className="text-left border-b border-betting-highlight/30">
                      <th className="pb-4 px-4 text-betting-highlight font-bold">Rank</th>
                      <th className="pb-4 px-4 text-betting-highlight font-bold">Username</th>
                      <th className="pb-4 px-4 text-betting-highlight font-bold">UID</th>
                      <th className="pb-4 px-4 text-right text-betting-highlight font-bold">$SJB Balance</th>
                    </tr>
                  </thead>
                  <tbody>
                    {leaderboardUsers.map((user, index) => (
                      <tr
                        key={user.id}
                        className={`border-b border-betting-highlight/10 hover:bg-betting-highlight/5 transition-all duration-300 ${
                          user.id === user?.id ? 'bg-betting-highlight/10 shadow-lg' : ''
                        }`}
                      >
                        <td className="py-4 px-4">
                          <div className="flex items-center">
                            {index < 3 ? (
                              <span className="text-2xl mr-3 animate-pulse">
                                {index === 0 ? '🥇' : index === 1 ? '🥈' : '🥉'}
                              </span>
                            ) : (
                              <span className="text-gray-400 font-medium">#{index + 1}</span>
                            )}
                          </div>
                        </td>
                        <td className="py-4 px-4">
                          <div className="flex items-center">
                            <span className="font-bold text-white">{user.username}</span>
                          </div>
                        </td>
                        <td className="py-4 px-4">
                          <span className="text-gray-400">{user.id}</span>
                        </td>
                        <td className="py-4 px-4 text-right">
                          <span className="font-bold text-betting-highlight text-lg">
                            {user.xp.toLocaleString()}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </PremiumCard>
      {/* Hidden container for Telegram widget */}
      <div id="telegram-login-container" className="hidden"></div>
          {/* Modals */}
          {showDailySpinner && (
            <DailySpinner
              onSpinComplete={handleSpinComplete}
              onClose={handleCloseSpinner}
              segmentIndex={spinnerSegmentIndex}
            />
          )}
          {showReferralInfo && (
            <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50 p-4">
              <PremiumCard className="max-w-md w-full mx-4 p-4 sm:p-8">
                <div className="flex justify-between items-center mb-4 sm:mb-6">
                  <h3 className="text-xl sm:text-2xl font-bold bg-gradient-to-r from-betting-highlight to-purple-500 bg-clip-text text-transparent">
                    Referral Information
                  </h3>
                  <button 
                    onClick={() => setShowReferralInfo(false)}
                    className="text-gray-400 hover:text-white transition-colors p-2 hover:bg-betting-dark/50 rounded-lg"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>
                <div className="space-y-4 sm:space-y-6">
                  <p className="text-gray-300 text-base sm:text-lg">
                    Share your referral link with friends to earn $SJB when they join the platform.
                  </p>
                  <div className="bg-gradient-to-r from-betting-dark/50 to-black/50 border border-betting-border/50 rounded-xl p-4 sm:p-6">
                    <h4 className="font-bold mb-3 sm:mb-4 text-betting-highlight">How it works:</h4>
                    <ul className="space-y-2 sm:space-y-3 text-gray-300 text-sm sm:text-base">
                      <li className="flex items-start">
                        <span className="text-betting-highlight mr-2">•</span>
                        You'll earn <span className="text-betting-highlight font-bold">50 $SJB</span> for each verified referral
                      </li>
                      <li className="flex items-start">
                        <span className="text-betting-highlight mr-2">•</span>
                        For a referral to be verified, your friend must connect their Twitter account
                      </li>
                      <li className="flex items-start">
                        <span className="text-betting-highlight mr-2">•</span>
                        Unverified referrals are friends who signed up but haven't connected Twitter yet
                      </li>
                      <li className="flex items-start">
                        <span className="text-betting-highlight mr-2">•</span>
                        You'll automatically receive $SJB when your referral connects their Twitter account
                      </li>
                    </ul>
                  </div>
                  <PremiumButton
                    onClick={() => {
                      handleCopyReferral();
                      setShowReferralInfo(false);
                    }}
                    className="w-full"
                    variant="premium"
                  >
                    Copy Referral Link
                  </PremiumButton>
                </div>
              </PremiumCard>
            </div>
          )}
      {showSjbValueInfo && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          onClick={() => setShowSjbValueInfo(false)}
        >
          <div
            className="relative bg-betting-dark p-4 sm:p-6 rounded-xl shadow-xl border border-betting-highlight w-full max-w-sm"
            style={{ maxHeight: '80vh', minWidth: 300, boxSizing: 'border-box', overflowY: 'auto' }}
            onClick={e => e.stopPropagation()}
          >
            <button
              onClick={() => setShowSjbValueInfo(false)}
              className="absolute top-2 right-2 sm:top-3 sm:right-3 text-gray-400 hover:text-white text-xl"
              title="Close"
              style={{ background: 'none', border: 'none', cursor: 'pointer' }}
            >
              ✕
            </button>
            <div className="space-y-4 sm:space-y-6">
              <div className="bg-gradient-to-r from-betting-dark/50 to-black/50 border border-betting-border/50 rounded-xl p-4 sm:p-6">
                <h4 className="font-bold mb-3 sm:mb-4 text-betting-highlight text-sm sm:text-base">Current Value at $100 million FDV:</h4>
                <p className="text-betting-highlight text-xl sm:text-2xl font-bold mb-3 sm:mb-4">
                  ${(user?.xp ? user.xp / 10 : 0).toLocaleString()}
                </p>
                <h4 className="font-bold mt-4 sm:mt-6 mb-3 sm:mb-4 text-betting-highlight text-sm sm:text-base">What this means:</h4>
                <ul className="space-y-2 sm:space-y-3 text-gray-300 text-sm sm:text-base">
                <li className="flex items-start">
                    <span className="text-betting-highlight mr-2">•</span>
                    Tokens are currently valued at $100 million Fully Dilluted Valuation.
                  </li>
                  <li className="flex items-start">
                    <span className="text-betting-highlight mr-2">•</span>
                    Early supporters like you and testnet participants get airdrop rewards at TGE
                  </li>
                  <li className="flex items-start">
                    <span className="text-betting-highlight mr-2">•</span>
                    Note: This might not be the actual FDV at TGE.
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      )}
          {renderDebugSection()}
            </div>
      </main>
      <AdModal
        isOpen={isAdModalOpen}
        onClose={() => setIsAdModalOpen(false)}
        onAdComplete={handleAdComplete}
      />
            {/* Bottom Banner Ad */}
            <BottomBannerAd />
    </div>
  );
}
