import React, { useEffect, useRef } from 'react';
import { showRewardedVideoAd } from '../services/videoAdsService';

interface AdModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAdComplete: () => void;
}

const AdModal: React.FC<AdModalProps> = ({ isOpen, onClose, onAdComplete }) => {
  const adContainerRef = useRef<HTMLDivElement>(null);
  const hasShownAdRef = useRef<boolean>(false);

  useEffect(() => {
    // Reset the ref when modal is closed
    if (!isOpen) {
      hasShownAdRef.current = false;
      return;
    }

    // Only show the ad if it hasn't been shown yet for this modal session
    if (isOpen && !hasShownAdRef.current) {
      hasShownAdRef.current = true;
      
      // Show the video ad when the modal is opened
      showRewardedVideoAd({
        onComplete: () => {
          onAdComplete();
          onClose();
        },
        onError: (error) => {
          console.error('Error showing video ad:', error);
          onClose();
        },
        onSkip: () => {
          // If the user skips the ad, they don't get the reward
          console.log('User skipped the video ad');
          onClose();
        }
      });
    }
  }, [isOpen, onAdComplete, onClose]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-75">
      <div className="bg-gray-800 rounded-lg p-6 max-w-md w-full">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-xl font-bold text-white">Watching Video Ad</h2>
          <button 
            onClick={onClose}
            className="text-gray-400 hover:text-white"
          >
            ✕
          </button>
        </div>
        
        <div className="mb-4">
          <p className="text-gray-300 mb-2">Please watch the entire video ad to earn XP.</p>
          <p className="text-yellow-400 mb-2 font-semibold">You can only claim ad rewards up to 10 times per day.</p>
          <div className="w-full h-2 bg-gray-700 rounded-full">
            <div className="h-2 bg-blue-500 rounded-full animate-pulse" style={{ width: '100%' }}></div>
          </div>
        </div>
        
        {/* Ad container */}
        <div ref={adContainerRef} className="w-full min-h-[300px] flex items-center justify-center">
          {/* Video ad will be injected here by the service */}
        </div>
      </div>
    </div>
  );
};

export default AdModal;
