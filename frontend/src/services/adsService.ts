// PropellerAds Service for handling ad interactions
// This service provides functions to show ads and track ad views

// Get the Zone ID from environment variables
const ZONE_ID = import.meta.env.VITE_PROPELLER_ZONE_ID;

// Interface for ad callbacks
interface AdCallbacks {
  onComplete?: () => void;
  onError?: (error: any) => void;
}

// Declare the PropellerAds global variable
declare global {
  interface Window {
    propellerads?: any;
    atOptions?: any;
    __propellerLoaded?: boolean;
  }
}

/**
 * Shows a simulated ad experience
 * @param callbacks Object containing callback functions for ad events
 */
export const showInterstitialAd = (callbacks: AdCallbacks = {}): void => {
  try {
    // Flag to ensure callback is only called once
    let callbackCalled = false;
    
    // Create a function to handle ad completion
    const handleAdComplete = () => {
      if (callbackCalled) return;
      callbackCalled = true;
      
      console.log('Ad view completed');
      if (callbacks.onComplete) callbacks.onComplete();
    };

    console.log(`Showing ad with Zone ID: ${ZONE_ID}`);
    
    // Create a div to hold the simulated ad
    const adContainer = document.createElement('div');
    adContainer.id = 'simulated-ad-container';
    adContainer.style.position = 'fixed';
    adContainer.style.top = '0';
    adContainer.style.left = '0';
    adContainer.style.width = '100%';
    adContainer.style.height = '100%';
    adContainer.style.backgroundColor = 'rgba(0, 0, 0, 0.9)';
    adContainer.style.zIndex = '9999';
    adContainer.style.display = 'flex';
    adContainer.style.flexDirection = 'column';
    adContainer.style.justifyContent = 'center';
    adContainer.style.alignItems = 'center';
    
    // Create the ad content
    const adContent = document.createElement('div');
    adContent.style.width = '320px';
    adContent.style.height = '480px';
    adContent.style.backgroundColor = '#1a1a1a';
    adContent.style.borderRadius = '8px';
    adContent.style.boxShadow = '0 4px 8px rgba(0, 0, 0, 0.5)';
    adContent.style.display = 'flex';
    adContent.style.flexDirection = 'column';
    adContent.style.overflow = 'hidden';
    
    // Ad header
    const adHeader = document.createElement('div');
    adHeader.style.backgroundColor = '#2c2c2c';
    adHeader.style.padding = '12px';
    adHeader.style.display = 'flex';
    adHeader.style.justifyContent = 'space-between';
    adHeader.style.alignItems = 'center';
    
    const adTitle = document.createElement('div');
    adTitle.textContent = 'Advertisement';
    adTitle.style.color = '#ffffff';
    adTitle.style.fontWeight = 'bold';
    
    const adCloseButton = document.createElement('button');
    adCloseButton.textContent = '✕';
    adCloseButton.style.backgroundColor = 'transparent';
    adCloseButton.style.border = 'none';
    adCloseButton.style.color = '#ffffff';
    adCloseButton.style.fontSize = '16px';
    adCloseButton.style.cursor = 'pointer';
    adCloseButton.onclick = () => {
      if (document.body.contains(adContainer)) {
        document.body.removeChild(adContainer);
      }
      handleAdComplete();
    };
    
    adHeader.appendChild(adTitle);
    adHeader.appendChild(adCloseButton);
    adContent.appendChild(adHeader);
    
    // Ad image
    const adImage = document.createElement('div');
    adImage.style.height = '200px';
    adImage.style.backgroundColor = '#3498db';
    adImage.style.display = 'flex';
    adImage.style.justifyContent = 'center';
    adImage.style.alignItems = 'center';
    adImage.style.color = '#ffffff';
    adImage.style.fontWeight = 'bold';
    adImage.style.fontSize = '24px';
    adImage.textContent = 'Ad Image';
    adContent.appendChild(adImage);
    
    // Ad description
    const adDescription = document.createElement('div');
    adDescription.style.padding = '16px';
    adDescription.style.flex = '1';
    
    const adHeadline = document.createElement('h3');
    adHeadline.textContent = 'Sui Betting Platform';
    adHeadline.style.color = '#ffffff';
    adHeadline.style.margin = '0 0 8px 0';
    
    const adText = document.createElement('p');
    adText.textContent = 'Join the most exciting betting platform on Sui Network. Earn rewards, compete with friends, and win big!';
    adText.style.color = '#cccccc';
    adText.style.margin = '0 0 16px 0';
    adText.style.fontSize = '14px';
    adText.style.lineHeight = '1.4';
    
    const adButton = document.createElement('button');
    adButton.textContent = 'Learn More';
    adButton.style.backgroundColor = '#4CAF50';
    adButton.style.color = 'white';
    adButton.style.border = 'none';
    adButton.style.borderRadius = '4px';
    adButton.style.padding = '8px 16px';
    adButton.style.cursor = 'pointer';
    adButton.style.width = '100%';
    adButton.style.fontWeight = 'bold';
    adButton.onclick = () => {
      if (document.body.contains(adContainer)) {
        document.body.removeChild(adContainer);
      }
      handleAdComplete();
    };
    
    adDescription.appendChild(adHeadline);
    adDescription.appendChild(adText);
    adDescription.appendChild(adButton);
    adContent.appendChild(adDescription);
    
    // Add the ad content to the container
    adContainer.appendChild(adContent);
    
    // Add a message below the ad
    const message = document.createElement('div');
    message.textContent = 'Watch this ad to earn XP';
    message.style.color = 'white';
    message.style.marginTop = '20px';
    message.style.fontSize = '16px';
    adContainer.appendChild(message);
    
    // Add a progress bar
    const progressContainer = document.createElement('div');
    progressContainer.style.width = '320px';
    progressContainer.style.height = '4px';
    progressContainer.style.backgroundColor = '#333';
    progressContainer.style.marginTop = '10px';
    progressContainer.style.borderRadius = '2px';
    progressContainer.style.overflow = 'hidden';
    
    const progressBar = document.createElement('div');
    progressBar.style.width = '0%';
    progressBar.style.height = '100%';
    progressBar.style.backgroundColor = '#4CAF50';
    progressBar.style.transition = 'width 5s linear';
    progressContainer.appendChild(progressBar);
    adContainer.appendChild(progressContainer);
    
    // Add the container to the body
    document.body.appendChild(adContainer);
    
    // Start the progress bar
    setTimeout(() => {
      progressBar.style.width = '100%';
    }, 100);
    
    // Auto-close after 5 seconds
    const autoCloseTimeout = setTimeout(() => {
      if (document.body.contains(adContainer)) {
        document.body.removeChild(adContainer);
      }
      handleAdComplete();
    }, 5000);
    
    // Clean up function to prevent memory leaks
    const cleanup = () => {
      if (document.body.contains(adContainer)) {
        document.body.removeChild(adContainer);
      }
      clearTimeout(autoCloseTimeout);
    };
    
    // Handle page navigation or component unmounting
    window.addEventListener('beforeunload', cleanup);
    
  } catch (error) {
    console.error('Error showing ad:', error);
    if (callbacks.onError) callbacks.onError(error);
  }
};

/**
 * Checks if ads are ready to be shown
 * @returns boolean indicating if ads are ready
 */
export const areAdsReady = (): boolean => {
  return true; // Always return true for simulated ads
};

/**
 * Initializes the ad service
 * This can be called early in the application lifecycle
 */
export const initAdsService = (): void => {
  console.log('Ad service initialized with simulated ads');
};

// Initialize the ads service when this module is imported
initAdsService();
