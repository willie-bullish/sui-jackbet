export interface User {
  id: number;
  walletAddress: string;
  username: string;
  email?: string;
  xp: number;
  position?: number;
  referralCode?: string;
  suiBalance: string;
  suijackBalance: string;
  createdAt: string;
  lastDailyCheckin?: string;
  twitterUsername?: string;
  discordUsername?: string;
  telegramUsername?: string;
  gmailConnected: boolean;
} 