import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useUser } from '../hooks/useUser';
import * as api from '../services/api';
import { toast } from 'react-hot-toast';

interface TwitterAccount {
  id: number;
  username: string;
  twitterId: string;
  displayName: string;
  description: string;
  xpReward: number;
  active: boolean;
}

interface TwitterAccountStats {
  totalTasks: number;
  completedTasks: number;
  completionRate: string;
}

export default function Admin() {
  const navigate = useNavigate();
  const { user, loading: userLoading } = useUser();
  const [accounts, setAccounts] = useState<TwitterAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [accountStats, setAccountStats] = useState<Record<number, TwitterAccountStats>>({});
  const [activeSection, setActiveSection] = useState('twitter');
  
  // Task reset form state
  const [taskResetForm, setTaskResetForm] = useState({
    userId: '',
    taskId: 'daily_checkin'
  });
  const [taskResetLoading, setTaskResetLoading] = useState(false);
  
  // User management state
  const [userSearchId, setUserSearchId] = useState('');
  const [userDetails, setUserDetails] = useState<any>(null);
  const [userDetailsLoading, setUserDetailsLoading] = useState(false);
  const [userError, setUserError] = useState<string | null>(null);
  const [xpUpdateForm, setXpUpdateForm] = useState({ xp: 0 });
  const [selectedUserTask, setSelectedUserTask] = useState('daily_checkin');
  
  // Form state for adding/editing accounts
  const [isEditing, setIsEditing] = useState(false);
  const [currentAccount, setCurrentAccount] = useState<TwitterAccount | null>(null);
  const [formData, setFormData] = useState<{
    username: string;
    displayName: string;
    description: string;
    xpReward: number;
    active: boolean;
    skipVerification: boolean;
  }>({
    username: '',
    displayName: '',
    description: '',
    xpReward: 50,
    active: true,
    skipVerification: false
  });

  // Twitter like/repost task state
  const [twitterLikePostForm, setTwitterLikePostForm] = useState({
    tweetUrl: '',
    displayName: 'Like and Repost Tweet',
    xpReward: 50
  });
  const [twitterLikePostLoading, setTwitterLikePostLoading] = useState(false);
  const [currentTwitterLikePost, setCurrentTwitterLikePost] = useState<{
    id: number;
    tweetUrl: string;
    displayName: string;
    xpReward: number;
  } | null>(null);
  const [allTwitterLikePosts, setAllTwitterLikePosts] = useState<Array<{
    id: number;
    tweetUrl: string;
    displayName: string;
    xpReward: number;
    active: boolean;
  }>>([]);

  // Check if user is admin and redirect if not
  useEffect(() => {
    if (!userLoading) {
      if (user) {
        if (user.isAdmin === undefined || !user.isAdmin) {
          toast.error('You do not have permission to access this page');
          navigate('/dashboard');
        } else {
          fetchAccounts();
          fetchCurrentTwitterLikePost();
          fetchAllTwitterLikePosts();
        }
      } else {
        // Don't redirect if still loading or if token is being verified
        if (!localStorage.getItem('authToken')) {
          navigate('/');
        }
      }
    }
  }, [user, userLoading, navigate]);

  const fetchAccounts = async () => {
    try {
      setLoading(true);
      const response = await api.getTwitterAccounts();
      setAccounts(response);
      
      // Fetch stats for each account
      const statsPromises = response.map((account: TwitterAccount) => 
        api.getTwitterAccountStats(account.id)
          .then(stats => ({ accountId: account.id, stats }))
      );
      
      const statsResults = await Promise.all(statsPromises);
      const statsMap: Record<number, TwitterAccountStats> = {};
      
      statsResults.forEach((result: { accountId: number, stats: TwitterAccountStats }) => {
        statsMap[result.accountId] = result.stats;
      });
      
      setAccountStats(statsMap);
      setError(null);
    } catch (err) {
      console.error('Error fetching Twitter accounts:', err);
      setError('Failed to load Twitter accounts');
      toast.error('Failed to load Twitter accounts');
    } finally {
      setLoading(false);
    }
  };

  const fetchCurrentTwitterLikePost = async () => {
    try {
      const response = await api.getCurrentTwitterLikePostTask();
      if (response.success && response.tweetUrl) {
        setCurrentTwitterLikePost({
          id: response.id || 1, // Default to 1 if ID is not provided
          tweetUrl: response.tweetUrl,
          displayName: response.displayName,
          xpReward: response.xpReward
        });
      } else {
        setCurrentTwitterLikePost(null);
      }
    } catch (err) {
      console.error('Error fetching current Twitter like/repost task:', err);
      setCurrentTwitterLikePost(null);
    }
  };

  const fetchAllTwitterLikePosts = async () => {
    try {
      const response = await api.getAllTwitterLikePosts();
      if (response.success && response.data) {
        console.log('All Twitter like/repost tasks:', response.data);
        setAllTwitterLikePosts(response.data);
      }
    } catch (err) {
      console.error('Error fetching all Twitter like/repost tasks:', err);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value, type } = e.target as HTMLInputElement;
    
    setFormData({
      ...formData,
      [name]: type === 'checkbox' 
        ? (e.target as HTMLInputElement).checked 
        : name === 'xpReward' 
          ? parseInt(value, 10) 
          : value
    });
  };

  const resetForm = () => {
    setFormData({
      username: '',
      displayName: '',
      description: '',
      xpReward: 50,
      active: true,
      skipVerification: false
    });
    setCurrentAccount(null);
    setIsEditing(false);
  };

  const handleEditAccount = (account: TwitterAccount) => {
    setCurrentAccount(account);
    setFormData({
      username: account.username,
      displayName: account.displayName,
      description: account.description || '',
      xpReward: account.xpReward,
      active: account.active,
      skipVerification: false
    });
    setIsEditing(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!formData.username || !formData.displayName) {
      toast.error('Username and display name are required');
      return;
    }
    
    try {
      if (isEditing && currentAccount) {
        // Update existing account
        await api.updateTwitterAccount(currentAccount.id, {
          displayName: formData.displayName,
          description: formData.description,
          xpReward: formData.xpReward,
          active: formData.active
        });
        toast.success('Twitter account updated successfully');
      } else {
        // Create new account
        await api.createTwitterAccount({
          username: formData.username,
          displayName: formData.displayName,
          description: formData.description,
          xpReward: formData.xpReward,
          skipVerification: formData.skipVerification
        });
        toast.success('Twitter account created successfully');
      }
      
      resetForm();
      fetchAccounts();
    } catch (err: any) {
      console.error('Error saving Twitter account:', err);
      
      // Check if it's a rate limit error (429)
      if (err.response && err.response.status === 429) {
        const resetTime = err.response.data.resetTime 
          ? new Date(err.response.data.resetTime).toLocaleTimeString() 
          : 'unknown time';
          
        toast.error(
          <div>
            <p>Twitter API rate limit exceeded. Try again after {resetTime} or use "Skip Verification" option.</p>
            <p className="text-xs mt-1">The "Skip Verification" option will create the account without verifying the Twitter username.</p>
          </div>,
          { duration: 8000 }
        );
      } else {
        toast.error('Failed to save Twitter account');
      }
    }
  };

  const handleDeleteAccount = async (id: number) => {
    if (window.confirm('Are you sure you want to delete this account? This action cannot be undone.')) {
      try {
        await api.deleteTwitterAccount(id);
        toast.success('Account deleted successfully');
        fetchAccounts();
      } catch (err) {
        console.error('Error deleting account:', err);
        toast.error('Failed to delete account');
      }
    }
  };

  const handleTaskResetChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setTaskResetForm({
      ...taskResetForm,
      [name]: value
    });
  };

  const handleTaskReset = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!taskResetForm.userId || !taskResetForm.taskId) {
      toast.error('Please fill in all fields');
      return;
    }

    try {
      setTaskResetLoading(true);
      
      if (taskResetForm.taskId === 'daily_checkin') {
        const result = await api.resetDailyTask(parseInt(taskResetForm.userId));
        
        if (result.success) {
          toast.success('Daily check-in reset requested');
          
          // Clear localStorage
          localStorage.removeItem('lastDailyCheckin');
          localStorage.removeItem('userTasks');
          
          setTaskResetForm({
            userId: '',
            taskId: 'daily_checkin'
          });
        } else {
          toast.error('Failed to reset daily check-in');
        }
      } else {
        const result = await api.resetTask(parseInt(taskResetForm.userId), taskResetForm.taskId);
        
        if (result.success) {
          toast.success(result.message || 'Task reset successfully');
          setTaskResetForm({
            userId: '',
            taskId: 'daily_checkin'
          });
        } else {
          toast.error(result.error || 'Failed to reset task');
        }
      }
    } catch (err) {
      console.error('Error resetting task:', err);
      toast.error('Failed to reset task');
    } finally {
      setTaskResetLoading(false);
    }
  };

  const handleUserSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!userSearchId) {
      toast.error('Please enter a user ID');
      return;
    }

    try {
      setUserDetailsLoading(true);
      setUserError(null);
      setUserDetails(null);
      
      const result = await api.getUserDetails(parseInt(userSearchId));
      
      if (result.success) {
        setUserDetails(result.data);
        if (result.data.user) {
          setXpUpdateForm({ xp: result.data.user.xp });
        }
      } else {
        setUserError(result.error || 'Failed to fetch user details');
        toast.error(result.error || 'Failed to fetch user details');
      }
    } catch (err) {
      console.error('Error fetching user details:', err);
      setUserError('Failed to fetch user details');
      toast.error('Failed to fetch user details');
    } finally {
      setUserDetailsLoading(false);
    }
  };

  const handleXpUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!userDetails?.user?.id) {
      toast.error('No user selected');
      return;
    }

    try {
      const result = await api.updateUserXP(userDetails.user.id, xpUpdateForm.xp);
      
      if (result.success) {
        toast.success(result.data.message || 'User XP updated successfully');
        // Refresh user details
        handleUserSearch(e);
      } else {
        toast.error(result.error || 'Failed to update user XP');
      }
    } catch (err) {
      console.error('Error updating user XP:', err);
      toast.error('Failed to update user XP');
    }
  };

  const handleUserStatusToggle = async (disabled: boolean) => {
    if (!userDetails?.user?.id) {
      toast.error('No user selected');
      return;
    }

    try {
      const result = await api.updateUserStatus(userDetails.user.id, disabled);
      
      if (result.success) {
        toast.success(result.data.message || `User account ${disabled ? 'disabled' : 'enabled'} successfully`);
        // Refresh user details
        const refreshResult = await api.getUserDetails(userDetails.user.id);
        if (refreshResult.success) {
          setUserDetails(refreshResult.data);
        }
      } else {
        toast.error(result.error || 'Failed to update user status');
      }
    } catch (err) {
      console.error('Error updating user status:', err);
      toast.error('Failed to update user status');
    }
  };

  const handleResetUserTask = async (taskId: string) => {
    if (!userDetails?.user?.id) {
      toast.error('No user selected');
      return;
    }

    try {
      if (taskId === 'daily_checkin') {
        const result = await api.resetDailyTask(userDetails.user.id);
        if (result.success) {
          toast.success('Daily check-in reset requested');
          
          // Force update the user details
          const refreshResult = await api.getUserDetails(userDetails.user.id);
          if (refreshResult.success) {
            setUserDetails(refreshResult.data);
          }
          
          // Clear localStorage
          localStorage.removeItem('lastDailyCheckin');
          localStorage.removeItem('userTasks');
        } else {
          toast.error('Failed to reset daily check-in');
        }
      } else {
        // For other tasks, use the general reset function
        const result = await api.resetTask(userDetails.user.id, taskId);
        
        if (result.success) {
          toast.success(result.message || 'Task reset successfully');
          // Refresh user details
          const refreshResult = await api.getUserDetails(userDetails.user.id);
          if (refreshResult.success) {
            setUserDetails(refreshResult.data);
          }
        } else {
          toast.error(result.error || 'Failed to reset task');
        }
      }
    } catch (err) {
      console.error('Error resetting task:', err);
      toast.error('Failed to reset task');
    }
  };

  const handleTwitterLikePostChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value, type } = e.target;
    
    setTwitterLikePostForm({
      ...twitterLikePostForm,
      [name]: type === 'number' ? parseInt(value, 10) : value
    });
  };

  const handleTwitterLikePostSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!twitterLikePostForm.tweetUrl) {
      toast.error('Tweet URL is required');
      return;
    }

    try {
      setTwitterLikePostLoading(true);
      
      const response = await api.createTwitterLikePostTask(
        twitterLikePostForm.tweetUrl,
        twitterLikePostForm.displayName,
        twitterLikePostForm.xpReward
      );
      
      if (response.success) {
        toast.success('Twitter like/repost task created successfully');
        
        // Reset form
        setTwitterLikePostForm({
          tweetUrl: '',
          displayName: 'Like and Repost Tweet',
          xpReward: 50
        });
        
        // Fetch the updated task
        fetchCurrentTwitterLikePost();
        fetchAllTwitterLikePosts();
      } else {
        toast.error(response.error || 'Failed to create Twitter like/repost task');
      }
    } catch (err) {
      console.error('Error creating Twitter like/repost task:', err);
      toast.error('Failed to create Twitter like/repost task');
    } finally {
      setTwitterLikePostLoading(false);
    }
  };

  const handleDeactivateTwitterLikePost = async () => {
    if (window.confirm('Are you sure you want to deactivate this Twitter like/repost task? Users will no longer see it.')) {
      try {
        const response = await api.deactivateTwitterLikePost();
        
        if (response.success) {
          toast.success('Twitter like/repost task deactivated successfully');
          fetchCurrentTwitterLikePost();
          fetchAllTwitterLikePosts();
        } else {
          console.error('Error from API:', response.error);
          toast.error(response.error || 'Failed to deactivate Twitter like/repost task');
        }
      } catch (err) {
        console.error('Error deactivating Twitter like/repost task:', err);
        toast.error('Failed to deactivate Twitter like/repost task');
      }
    }
  };

  const handleDeleteTwitterLikePost = async (id: number) => {
    console.log(`Attempting to delete Twitter like/repost task with ID: ${id}`);
    
    if (window.confirm('Are you sure you want to delete this Twitter like/repost task? This action cannot be undone.')) {
      try {
        console.log(`Sending delete request for task ID: ${id}`);
        const response = await api.deleteTwitterLikePost(id);
        console.log('Delete response:', response);
        
        if (response.success) {
          toast.success('Twitter like/repost task deleted successfully');
          fetchCurrentTwitterLikePost();
          fetchAllTwitterLikePosts();
        } else {
          console.error('Error from API:', response.error);
          toast.error(response.error || 'Failed to delete Twitter like/repost task');
        }
      } catch (err) {
        console.error('Error in handleDeleteTwitterLikePost:', err);
        toast.error('Failed to delete Twitter like/repost task');
      }
    } else {
      console.log('Delete operation cancelled by user');
    }
  };

  if (userLoading) {
    return (
      <div className="min-h-screen bg-betting-dark text-white flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-betting-highlight"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-betting-dark text-white">
      <div className="container mx-auto px-4 py-8">
        <div className="flex justify-between items-center mb-8">
          <h1 className="text-2xl font-bold">Admin Dashboard</h1>
          <a 
            href="/dashboard" 
            className="px-4 py-2 bg-gray-700 text-white rounded-lg hover:bg-gray-600 transition-colors"
          >
            Back to Dashboard
          </a>
        </div>
        
        {!userLoading && user?.isAdmin && (
          <div className="flex space-x-4 mb-6 border-b border-betting-border">
            <button
              onClick={() => setActiveSection('twitter')}
              className={`px-4 py-2 ${activeSection === 'twitter' ? 'border-b-2 border-betting-highlight text-betting-highlight' : 'text-gray-400'}`}
            >
              Twitter Accounts
            </button>
            <button
              onClick={() => setActiveSection('tasks')}
              className={`px-4 py-2 ${activeSection === 'tasks' ? 'border-b-2 border-betting-highlight text-betting-highlight' : 'text-gray-400'}`}
            >
              Reset Tasks
            </button>
            <button
              onClick={() => setActiveSection('users')}
              className={`px-4 py-2 ${activeSection === 'users' ? 'border-b-2 border-betting-highlight text-betting-highlight' : 'text-gray-400'}`}
            >
              User Management
            </button>
          </div>
        )}
        
        {loading ? (
          <div className="flex justify-center py-8">
            <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-betting-highlight"></div>
          </div>
        ) : error ? (
          <div className="text-red-500 text-center py-4">{error}</div>
        ) : (
          <>
            {activeSection === 'twitter' && (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                <div className="lg:col-span-2">
                  <div className="bg-betting-darker rounded-lg p-6">
                    <div className="flex justify-between items-center mb-6">
                      <h2 className="text-xl font-bold">Twitter Accounts</h2>
                      <button 
                        onClick={() => {
                          resetForm();
                          setIsEditing(false);
                        }}
                        className="px-4 py-2 bg-betting-highlight text-white rounded-lg hover:bg-betting-highlight/80 transition-colors"
                      >
                        Add New Account
                      </button>
                    </div>

                    {accounts.length === 0 ? (
                      <div className="text-gray-400 text-center py-8">No Twitter accounts found. Add your first account using the form.</div>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                          <thead>
                            <tr className="text-left border-b border-gray-700">
                              <th className="pb-2">Username</th>
                              <th className="pb-2">Display Name</th>
                              <th className="pb-2">XP</th>
                              <th className="pb-2">Status</th>
                              <th className="pb-2">Completion</th>
                              <th className="pb-2">Actions</th>
                            </tr>
                          </thead>
                          <tbody>
                            {accounts.map(account => (
                              <tr key={account.id} className="border-b border-gray-800 hover:bg-betting-dark/30">
                                <td className="py-3">@{account.username}</td>
                                <td className="py-3">{account.displayName}</td>
                                <td className="py-3">{account.xpReward}</td>
                                <td className="py-3">
                                  <span className={`px-2 py-1 rounded-full text-xs ${account.active ? 'bg-green-900 text-green-300' : 'bg-red-900 text-red-300'}`}>
                                    {account.active ? 'Active' : 'Inactive'}
                                  </span>
                                </td>
                                <td className="py-3">
                                  {accountStats[account.id] ? (
                                    <div className="text-xs">
                                      <div className="mb-1">{accountStats[account.id].completedTasks} / {accountStats[account.id].totalTasks} users</div>
                                      <div className="w-full bg-gray-700 rounded-full h-2">
                                        <div 
                                          className="bg-betting-highlight h-2 rounded-full" 
                                          style={{ width: accountStats[account.id].completionRate }}
                                        ></div>
                                      </div>
                                    </div>
                                  ) : (
                                    <span className="text-gray-500">Loading...</span>
                                  )}
                                </td>
                                <td className="py-3">
                                  <div className="flex space-x-2">
                                    <button 
                                      onClick={() => handleEditAccount(account)}
                                      className="p-1 text-blue-400 hover:text-blue-300"
                                    >
                                      Edit
                                    </button>
                                    <button 
                                      onClick={() => handleDeleteAccount(account.id)}
                                      className="p-1 text-red-400 hover:text-red-300"
                                    >
                                      Delete
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </div>

                <div className="lg:col-span-1">
                  <div className="bg-betting-darker rounded-lg p-6">
                    <h2 className="text-xl font-bold mb-6">
                      {isEditing ? 'Edit Twitter Account' : 'Add Twitter Account'}
                    </h2>
                    
                    <form onSubmit={handleSubmit}>
                      <div className="mb-4">
                        <label className="block text-sm font-medium mb-1">Twitter Username</label>
                        <input
                          type="text"
                          name="username"
                          value={formData.username}
                          onChange={handleInputChange}
                          disabled={isEditing}
                          placeholder="e.g. TwitterOfficial"
                          className="w-full px-3 py-2 bg-betting-dark border border-gray-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-betting-highlight disabled:opacity-50"
                          required={!isEditing}
                        />
                        {isEditing && (
                          <p className="text-xs text-gray-400 mt-1">Username cannot be changed after creation</p>
                        )}
                      </div>
                      
                      <div className="mb-4">
                        <label className="block text-sm font-medium mb-1">Display Name</label>
                        <input
                          type="text"
                          name="displayName"
                          value={formData.displayName}
                          onChange={handleInputChange}
                          placeholder="e.g. Follow Twitter Official"
                          className="w-full px-3 py-2 bg-betting-dark border border-gray-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-betting-highlight"
                          required
                        />
                      </div>
                      
                      <div className="mb-4">
                        <label className="block text-sm font-medium mb-1">Description</label>
                        <textarea
                          name="description"
                          value={formData.description}
                          onChange={handleInputChange}
                          placeholder="Brief description of why users should follow this account"
                          className="w-full px-3 py-2 bg-betting-dark border border-gray-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-betting-highlight"
                          rows={3}
                        />
                      </div>
                      
                      <div className="mb-4">
                        <label className="block text-sm font-medium mb-1">XP Reward</label>
                        <input
                          type="number"
                          name="xpReward"
                          value={formData.xpReward}
                          onChange={handleInputChange}
                          min={1}
                          max={1000}
                          className="w-full px-3 py-2 bg-betting-dark border border-gray-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-betting-highlight"
                          required
                        />
                      </div>
                      
                      {isEditing && (
                        <div className="mb-6">
                          <label className="flex items-center">
                            <input
                              type="checkbox"
                              name="active"
                              checked={formData.active}
                              onChange={handleInputChange}
                              className="mr-2 h-4 w-4"
                            />
                            <span className="text-sm">Active (visible to users)</span>
                          </label>
                        </div>
                      )}
                      
                      {!isEditing && (
                        <div className="mb-4">
                          <label className="flex items-center">
                            <input
                              type="checkbox"
                              name="skipVerification"
                              checked={formData.skipVerification}
                              onChange={(e) => setFormData({...formData, skipVerification: e.target.checked})}
                              className="mr-2"
                            />
                            <span className="text-sm">Skip Twitter Verification</span>
                          </label>
                          <p className="text-xs text-gray-500 mt-1">
                            Use this option if you're getting rate limit errors. This will create the account without verifying the Twitter username.
                          </p>
                        </div>
                      )}
                      
                      <div className="flex space-x-3">
                        <button
                          type="submit"
                          className="px-4 py-2 bg-betting-highlight text-white rounded-lg hover:bg-betting-highlight/80 transition-colors"
                        >
                          {isEditing ? 'Update Account' : 'Create Account'}
                        </button>
                        
                        {isEditing && (
                          <button
                            type="button"
                            onClick={resetForm}
                            className="px-4 py-2 bg-gray-700 text-white rounded-lg hover:bg-gray-600 transition-colors"
                          >
                            Cancel
                          </button>
                        )}
                      </div>
                    </form>
                  </div>
                </div>

                <div className="lg:col-span-1">
                  <div className="bg-betting-darker rounded-lg p-6">
                    <h2 className="text-xl font-bold mb-6">Create Twitter Like/Repost Task</h2>
                    
                    <form onSubmit={handleTwitterLikePostSubmit}>
                      <div className="mb-4">
                        <label className="block text-sm font-medium mb-1">Tweet URL</label>
                        <input
                          type="text"
                          name="tweetUrl"
                          value={twitterLikePostForm.tweetUrl}
                          onChange={handleTwitterLikePostChange}
                          placeholder="e.g. https://twitter.com/Twitter/status/1234567890"
                          className="w-full px-3 py-2 bg-betting-dark border border-gray-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-betting-highlight"
                          required
                        />
                      </div>
                      
                      <div className="mb-4">
                        <label className="block text-sm font-medium mb-1">Display Name</label>
                        <input
                          type="text"
                          name="displayName"
                          value={twitterLikePostForm.displayName}
                          onChange={handleTwitterLikePostChange}
                          placeholder="e.g. Like and Repost Tweet"
                          className="w-full px-3 py-2 bg-betting-dark border border-gray-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-betting-highlight"
                          required
                        />
                      </div>
                      
                      <div className="mb-4">
                        <label className="block text-sm font-medium mb-1">XP Reward</label>
                        <input
                          type="number"
                          name="xpReward"
                          value={twitterLikePostForm.xpReward}
                          onChange={handleTwitterLikePostChange}
                          min={1}
                          max={1000}
                          className="w-full px-3 py-2 bg-betting-dark border border-gray-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-betting-highlight"
                          required
                        />
                      </div>
                      
                      <div className="flex space-x-3">
                        <button
                          type="submit"
                          className="px-4 py-2 bg-betting-highlight text-white rounded-lg hover:bg-betting-highlight/80 transition-colors"
                          disabled={twitterLikePostLoading}
                        >
                          {twitterLikePostLoading ? 'Creating...' : 'Create Task'}
                        </button>
                      </div>
                    </form>
                    
                    {currentTwitterLikePost && (
                      <div className="mt-8 p-4 bg-betting-dark rounded-lg">
                        <h3 className="text-lg font-semibold mb-2">Current Active Task</h3>
                        <div className="mb-2">
                          <span className="font-medium">Tweet URL:</span> 
                          <a 
                            href={currentTwitterLikePost.tweetUrl} 
                            target="_blank" 
                            rel="noopener noreferrer"
                            className="text-blue-400 hover:underline ml-2 break-all"
                          >
                            {currentTwitterLikePost.tweetUrl}
                          </a>
                        </div>
                        <div className="mb-2">
                          <span className="font-medium">Display Name:</span> 
                          <span className="ml-2">{currentTwitterLikePost.displayName}</span>
                        </div>
                        <div className="mb-4">
                          <span className="font-medium">XP Reward:</span> 
                          <span className="ml-2">{currentTwitterLikePost.xpReward}</span>
                        </div>
                        
                        <div className="flex space-x-3">
                          <button
                            onClick={handleDeactivateTwitterLikePost}
                            className="px-4 py-2 bg-yellow-600 text-white rounded-lg hover:bg-yellow-700 transition-colors"
                          >
                            Deactivate
                          </button>
                          <button
                            onClick={() => handleDeleteTwitterLikePost(currentTwitterLikePost?.id || 1)}
                            className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    )}
                    
                    {allTwitterLikePosts.length > 0 && (
                      <div className="mt-8 p-4 bg-betting-dark rounded-lg">
                        <h3 className="text-lg font-semibold mb-4">All Twitter Like/Repost Tasks</h3>
                        <div className="overflow-x-auto">
                          <table className="min-w-full divide-y divide-gray-700">
                            <thead>
                              <tr>
                                <th className="px-4 py-2 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">ID</th>
                                <th className="px-4 py-2 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">Tweet URL</th>
                                <th className="px-4 py-2 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">Display Name</th>
                                <th className="px-4 py-2 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">XP Reward</th>
                                <th className="px-4 py-2 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">Status</th>
                                <th className="px-4 py-2 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">Actions</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-700">
                              {allTwitterLikePosts.map(task => (
                                <tr key={task.id}>
                                  <td className="px-4 py-2 whitespace-nowrap">{task.id}</td>
                                  <td className="px-4 py-2">
                                    <a 
                                      href={task.tweetUrl} 
                                      target="_blank" 
                                      rel="noopener noreferrer"
                                      className="text-blue-400 hover:underline"
                                    >
                                      {task.tweetUrl.length > 30 ? `${task.tweetUrl.substring(0, 30)}...` : task.tweetUrl}
                                    </a>
                                  </td>
                                  <td className="px-4 py-2">{task.displayName}</td>
                                  <td className="px-4 py-2">{task.xpReward}</td>
                                  <td className="px-4 py-2">
                                    <span className={`px-2 py-1 rounded text-xs ${task.active ? 'bg-green-900 text-green-200' : 'bg-gray-700 text-gray-300'}`}>
                                      {task.active ? 'Active' : 'Inactive'}
                                    </span>
                                  </td>
                                  <td className="px-4 py-2">
                                    <button
                                      onClick={() => handleDeleteTwitterLikePost(task.id)}
                                      className="px-3 py-1 bg-red-600 text-white text-xs rounded hover:bg-red-700 transition-colors"
                                    >
                                      Delete
                                    </button>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
            
            {activeSection === 'tasks' && (
              <div className="lg:col-span-2">
                <div className="bg-betting-darker rounded-lg p-6">
                  <h2 className="text-xl font-bold mb-6">Reset Tasks</h2>
                  
                  <form onSubmit={handleTaskReset}>
                    <div className="mb-4">
                      <label className="block text-sm font-medium mb-1">User ID</label>
                      <input
                        type="text"
                        name="userId"
                        value={taskResetForm.userId}
                        onChange={handleTaskResetChange}
                        placeholder="Enter user ID"
                        className="w-full px-3 py-2 bg-betting-dark border border-gray-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-betting-highlight"
                        required
                      />
                    </div>
                    
                    <div className="mb-4">
                      <label className="block text-sm font-medium mb-1">Task ID</label>
                      <select
                        name="taskId"
                        value={taskResetForm.taskId}
                        onChange={handleTaskResetChange}
                        className="w-full px-3 py-2 bg-betting-dark border border-gray-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-betting-highlight"
                        required
                      >
                        <option value="daily_checkin">Daily Check-in</option>
                        <option value="twitter_connect">Twitter Connect</option>
                        <option value="twitter_follow">Twitter Follow</option>
                        <option value="discord_connect">Discord Connect</option>
                        <option value="discord_join">Discord Join</option>
                        <option value="telegram_connect">Telegram Connect</option>
                        <option value="telegram_join">Telegram Join</option>
                        <option value="gmail_connect">Gmail Connect</option>
                        <option value="youtube_subscribe">YouTube Subscribe</option>
                      </select>
                    </div>
                    
                    <div className="flex space-x-3">
                      <button
                        type="submit"
                        className="px-4 py-2 bg-betting-highlight text-white rounded-lg hover:bg-betting-highlight/80 transition-colors"
                      >
                        Reset Task
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            )}
            
            {activeSection === 'users' && (
              <div className="lg:col-span-2">
                <div className="bg-betting-darker rounded-lg p-6">
                  <h2 className="text-xl font-bold mb-6">User Management</h2>
                  <form onSubmit={handleUserSearch}>
                    <div className="mb-4">
                      <label className="block text-sm font-medium mb-1">User ID</label>
                      <input
                        type="text"
                        name="userId"
                        value={userSearchId}
                        onChange={(e) => setUserSearchId(e.target.value)}
                        placeholder="Enter user ID"
                        className="w-full px-3 py-2 bg-betting-dark border border-gray-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-betting-highlight"
                        required
                      />
                    </div>
                    
                    <div className="flex space-x-3">
                      <button
                        type="submit"
                        className="px-4 py-2 bg-betting-highlight text-white rounded-lg hover:bg-betting-highlight/80 transition-colors"
                      >
                        Search User
                      </button>
                    </div>
                  </form>
                  {userDetailsLoading ? (
                    <div className="text-gray-500 text-center py-8">Loading...</div>
                  ) : userError ? (
                    <div className="text-red-500 text-center py-8">{userError}</div>
                  ) : userDetails ? (
                    <div className="mt-8">
                      <h3 className="text-lg font-bold mb-2">User Details</h3>
                      <div className="flex flex-wrap mb-4">
                        <div className="w-full lg:w-1/2 xl:w-1/3 mb-4 lg:mb-0">
                          <label className="block text-sm font-medium mb-1">User ID</label>
                          <input
                            type="text"
                            value={userDetails.user.id}
                            readOnly
                            className="w-full px-3 py-2 bg-betting-dark border border-gray-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-betting-highlight"
                          />
                        </div>
                        <div className="w-full lg:w-1/2 xl:w-1/3 mb-4 lg:mb-0">
                          <label className="block text-sm font-medium mb-1">Username</label>
                          <input
                            type="text"
                            value={userDetails.user.username}
                            readOnly
                            className="w-full px-3 py-2 bg-betting-dark border border-gray-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-betting-highlight"
                          />
                        </div>
                        <div className="w-full lg:w-1/2 xl:w-1/3 mb-4 lg:mb-0">
                          <label className="block text-sm font-medium mb-1">XP</label>
                          <input
                            type="number"
                            value={userDetails.user.xp}
                            readOnly
                            className="w-full px-3 py-2 bg-betting-dark border border-gray-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-betting-highlight"
                          />
                        </div>
                      </div>
                      <form onSubmit={handleXpUpdate}>
                        <div className="mb-4">
                          <label className="block text-sm font-medium mb-1">Update XP</label>
                          <input
                            type="number"
                            name="xp"
                            value={xpUpdateForm.xp}
                            onChange={(e) => setXpUpdateForm({ xp: parseInt(e.target.value, 10) })}
                            className="w-full px-3 py-2 bg-betting-dark border border-gray-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-betting-highlight"
                            required
                          />
                        </div>
                        <div className="flex space-x-3">
                          <button
                            type="submit"
                            className="px-4 py-2 bg-betting-highlight text-white rounded-lg hover:bg-betting-highlight/80 transition-colors"
                          >
                            Update XP
                          </button>
                        </div>
                      </form>
                      <div className="mt-8">
                        <h3 className="text-lg font-bold mb-2">User Status</h3>
                        <div className="flex flex-wrap mb-4">
                          <div className="w-full lg:w-1/2 xl:w-1/3 mb-4 lg:mb-0">
                            <label className="block text-sm font-medium mb-1">Account Status</label>
                            <div className="flex items-center">
                              <input
                                type="checkbox"
                                checked={userDetails.user.disabled}
                                readOnly
                                className="mr-2 h-4 w-4"
                              />
                              <span className="text-sm">{userDetails.user.disabled ? 'Disabled' : 'Enabled'}</span>
                            </div>
                          </div>
                        </div>
                        <div className="flex space-x-3">
                          <button
                            type="button"
                            onClick={() => handleUserStatusToggle(!userDetails.user.disabled)}
                            className="px-4 py-2 bg-betting-highlight text-white rounded-lg hover:bg-betting-highlight/80 transition-colors"
                          >
                            {userDetails.user.disabled ? 'Enable Account' : 'Disable Account'}
                          </button>
                        </div>
                      </div>
                      <div className="mt-8">
                        <h3 className="text-lg font-bold mb-2">Reset User Tasks</h3>
                        <div className="flex flex-wrap mb-4">
                          <div className="w-full lg:w-1/2 xl:w-1/3 mb-4 lg:mb-0">
                            <label className="block text-sm font-medium mb-1">Task ID</label>
                            <select
                              value={selectedUserTask}
                              onChange={(e) => setSelectedUserTask(e.target.value)}
                              className="w-full px-3 py-2 bg-betting-dark border border-gray-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-betting-highlight"
                              required
                            >
                              <option value="daily_checkin">Daily Check-in</option>
                              <option value="twitter_connect">Twitter Connect</option>
                              <option value="twitter_follow">Twitter Follow</option>
                              <option value="discord_connect">Discord Connect</option>
                              <option value="discord_join">Discord Join</option>
                              <option value="telegram_connect">Telegram Connect</option>
                              <option value="telegram_join">Telegram Join</option>
                              <option value="gmail_connect">Gmail Connect</option>
                              <option value="youtube_subscribe">YouTube Subscribe</option>
                            </select>
                          </div>
                        </div>
                        <div className="flex space-x-3">
                          <button
                            type="button"
                            onClick={() => handleResetUserTask(selectedUserTask)}
                            className="px-4 py-2 bg-betting-highlight text-white rounded-lg hover:bg-betting-highlight/80 transition-colors"
                          >
                            Reset Task
                          </button>
                        </div>
                      </div>

                      {/* User Referral Statistics */}
                      <div className="mt-8">
                        <h3 className="text-lg font-bold mb-2">Referral Statistics</h3>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                          <div className="bg-betting-dark p-4 rounded-lg">
                            <div className="text-sm text-gray-400">Total Referrals</div>
                            <div className="text-xl font-bold">{userDetails.stats.totalReferrals || 0}</div>
                          </div>
                          <div className="bg-betting-dark p-4 rounded-lg">
                            <div className="text-sm text-gray-400">Verified Referrals</div>
                            <div className="text-xl font-bold">{userDetails.stats.verifiedReferrals || 0}</div>
                          </div>
                          <div className="bg-betting-dark p-4 rounded-lg">
                            <div className="text-sm text-gray-400">Unverified Referrals</div>
                            <div className="text-xl font-bold">{userDetails.stats.unverifiedReferrals || 0}</div>
                          </div>
                        </div>
                        <div className="mt-4 bg-betting-dark p-4 rounded-lg">
                          <div className="text-sm text-gray-400">Referral XP Earned</div>
                          <div className="text-xl font-bold">{userDetails.stats.referralXP || 0} XP</div>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="text-gray-500 text-center py-8">No user found.</div>
                  )}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
