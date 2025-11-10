import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { toast } from 'react-hot-toast';

declare global {
  interface Window {
    onTelegramAuth?: (user: any) => void;
  }
}

export default function TelegramLogin() {
  const [searchParams] = useSearchParams();
  const userId = searchParams.get('userId');
  const [authUrl, setAuthUrl] = useState('');
  const [verificationCode, setVerificationCode] = useState('');
  const [showVerificationForm, setShowVerificationForm] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);

  useEffect(() => {
    const initTelegramLogin = async () => {
      try {
        const response = await fetch(`${import.meta.env.VITE_API_URL}/api/telegram/login?userId=${userId}`);
        const data = await response.json();
        
        if (data.url) {
          setAuthUrl(data.url);
        } else {
          toast.error('Failed to initialize Telegram login');
        }
      } catch (error) {
        console.error('Error initializing Telegram login:', error);
        toast.error('Failed to initialize Telegram login');
      }
    };

    if (userId) {
      initTelegramLogin();
    }
  }, [userId]);

  const handleConnect = () => {
    if (authUrl) {
      window.open(authUrl, '_blank');
      setShowVerificationForm(true);
    }
  };

  const handleVerify = async () => {
    try {
      setIsVerifying(true);
      const response = await fetch(`${import.meta.env.VITE_API_URL}/api/telegram/verify`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          userId,
          code: verificationCode
        })
      });

      const data = await response.json();

      if (data.success) {
        toast.success('Telegram connected successfully!');
        if (window.opener) {
          window.opener.postMessage({ type: 'TELEGRAM_AUTH_SUCCESS', success: true }, '*');
        }
        window.close();
      } else {
        toast.error(data.error || 'Verification failed');
        setIsVerifying(false);
      }
    } catch (error) {
      console.error('Error verifying code:', error);
      toast.error('Failed to verify code');
      setIsVerifying(false);
    }
  };

  return (
    <div className="min-h-screen bg-betting-dark flex items-center justify-center">
      <div className="text-center p-8 bg-betting-card rounded-xl border border-betting-border">
        <h1 className="text-2xl font-bold text-white mb-8">Connect Telegram</h1>
        
        {!showVerificationForm ? (
          <>
            <p className="text-white mb-4">Click the button below to connect your Telegram account</p>
            {authUrl ? (
              <button
                onClick={handleConnect}
                className="bg-blue-500 hover:bg-blue-600 text-white font-bold py-2 px-4 rounded"
              >
                Connect Telegram
              </button>
            ) : (
              <p className="text-white">Loading...</p>
            )}
          </>
        ) : (
          <div className="space-y-4">
            <p className="text-white">Please enter the verification code sent by the bot</p>
            <input
              type="text"
              value={verificationCode}
              onChange={(e) => setVerificationCode(e.target.value.toUpperCase())}
              className="w-full px-4 py-2 rounded bg-betting-dark border border-betting-border text-white"
              placeholder="Enter verification code"
              maxLength={6}
              disabled={isVerifying}
            />
            <button
              onClick={handleVerify}
              disabled={isVerifying || !verificationCode}
              className={`bg-green-500 hover:bg-green-600 text-white font-bold py-2 px-4 rounded ${
                isVerifying || !verificationCode ? 'opacity-50 cursor-not-allowed' : ''
              }`}
            >
              {isVerifying ? 'Verifying...' : 'Verify Code'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
} 