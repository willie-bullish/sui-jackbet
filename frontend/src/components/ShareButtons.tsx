import React, { useEffect, useState } from 'react';
import { FaWhatsapp, FaTelegram, FaTwitter, FaFacebook, FaLink } from 'react-icons/fa';

interface ShareButtonsProps {
  url?: string;
  title?: string;
  description?: string;
}

const ShareButtons: React.FC<ShareButtonsProps> = ({
  url,
  title = "Sui JackBet - The Premier Betting Platform on Sui Blockchain",
  description = "Join the Sui JackBet preseason phase and earn rewards by completing tasks!"
}) => {
  const [currentUrl, setCurrentUrl] = useState(url || '');
  
  useEffect(() => {
    // Set the URL only on the client side to avoid SSR issues
    if (!url && typeof window !== 'undefined') {
      setCurrentUrl(window.location.href);
    }
  }, [url]);
  
  const encodedUrl = encodeURIComponent(currentUrl);
  const encodedTitle = encodeURIComponent(title);
  const encodedDescription = encodeURIComponent(description);
  
  const shareLinks = {
    whatsapp: `https://wa.me/?text=${encodedTitle}%20${encodedUrl}`,
    telegram: `https://t.me/share/url?url=${encodedUrl}&text=${encodedTitle}`,
    twitter: `https://twitter.com/intent/tweet?url=${encodedUrl}&text=${encodedTitle}`,
    facebook: `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`,
  };
  
  const copyToClipboard = () => {
    if (typeof navigator !== 'undefined') {
      navigator.clipboard.writeText(currentUrl);
      alert('Link copied to clipboard!');
    }
  };
  
  // Don't render share buttons if we don't have a URL yet (SSR)
  if (!currentUrl && typeof window === 'undefined') {
    return null;
  }
  
  return (
    <div className="flex flex-col space-y-4">
      <h3 className="text-lg font-medium text-white">Share Sui JackBet</h3>
      <div className="flex space-x-4">
        <a 
          href={shareLinks.whatsapp} 
          target="_blank" 
          rel="noopener noreferrer"
          className="bg-green-500 text-white p-2 rounded-full hover:bg-green-600 transition-colors"
          aria-label="Share on WhatsApp"
        >
          <FaWhatsapp size={24} />
        </a>
        <a 
          href={shareLinks.telegram} 
          target="_blank" 
          rel="noopener noreferrer"
          className="bg-blue-500 text-white p-2 rounded-full hover:bg-blue-600 transition-colors"
          aria-label="Share on Telegram"
        >
          <FaTelegram size={24} />
        </a>
        <a 
          href={shareLinks.twitter} 
          target="_blank" 
          rel="noopener noreferrer"
          className="bg-blue-400 text-white p-2 rounded-full hover:bg-blue-500 transition-colors"
          aria-label="Share on Twitter"
        >
          <FaTwitter size={24} />
        </a>
        <a 
          href={shareLinks.facebook} 
          target="_blank" 
          rel="noopener noreferrer"
          className="bg-blue-600 text-white p-2 rounded-full hover:bg-blue-700 transition-colors"
          aria-label="Share on Facebook"
        >
          <FaFacebook size={24} />
        </a>
        <button 
          onClick={copyToClipboard}
          className="bg-gray-700 text-white p-2 rounded-full hover:bg-gray-800 transition-colors"
          aria-label="Copy link"
        >
          <FaLink size={24} />
        </button>
      </div>
    </div>
  );
};

export default ShareButtons;
