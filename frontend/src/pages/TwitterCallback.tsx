import { useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';

export default function TwitterCallback() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  useEffect(() => {
    const status = searchParams.get('twitter');
    
    // Send message to parent window
    if (window.opener) {
      window.opener.postMessage({
        type: 'TWITTER_AUTH_SUCCESS',
        success: status === 'success'
      }, '*');
      window.close();
    } else {
      // If opened directly, redirect to dashboard
      navigate('/dashboard');
    }
  }, [searchParams, navigate]);

  return (
    <div className="min-h-screen bg-betting-dark flex items-center justify-center">
      <div className="text-center">
        <div className="w-8 h-8 border-2 border-betting-highlight border-t-transparent rounded-full animate-spin mx-auto"></div>
        <p className="mt-4 text-betting-highlight">Connecting Twitter account...</p>
      </div>
    </div>
  );
}
