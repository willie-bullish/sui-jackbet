// Adsterra Direct Link Service
// This service provides functions to show direct link ads and track ad views

// The direct Adsterra link URL provided
const ADSTERRA_DIRECT_LINK = 'https://bladderssewing.com/ms7wm2ken?key=88a5aa0e87a51539f2e649f8b4e3a55a';

// Interface for ad callbacks
interface AdCallbacks {
  onComplete?: () => void;
  onError?: (error: any) => void;
  onSkip?: () => void;
}

/**
 * Shows a direct link ad in a new window
 * @param callbacks Object containing callback functions for ad events
 */
export const showRewardedVideoAd = async (callbacks: AdCallbacks = {}): Promise<void> => {
  try {
    console.log('Opening direct link ad');
    
    // Create a container for the ad UI
    const adContainer = document.createElement('div');
    adContainer.id = 'ad-container';
    adContainer.style.position = 'fixed';
    adContainer.style.top = '0';
    adContainer.style.left = '0';
    adContainer.style.width = '100%';
    adContainer.style.height = '100%';
    adContainer.style.backgroundColor = 'rgba(0, 0, 0, 0.9)';
    adContainer.style.zIndex = '10000';
    adContainer.style.display = 'flex';
    adContainer.style.flexDirection = 'column';
    adContainer.style.alignItems = 'center';
    adContainer.style.justifyContent = 'center';
    
    // Create UI elements
    const contentDiv = document.createElement('div');
    contentDiv.style.textAlign = 'center';
    contentDiv.style.color = 'white';
    contentDiv.style.maxWidth = '500px';
    contentDiv.style.padding = '20px';
    
    // Create title
    const title = document.createElement('h2');
    title.textContent = 'Watch Ad for XP';
    title.style.marginBottom = '20px';
    title.style.color = 'white';
    
    // Create instructions
    const instructions = document.createElement('p');
    instructions.textContent = 'Click the button below to open the ad in a new tab. After viewing the ad, return to this page and click "Complete" to earn your XP.';
    instructions.style.marginBottom = '30px';
    
    // Create open ad button
    const openButton = document.createElement('button');
    openButton.textContent = 'Open Ad';
    openButton.style.padding = '12px 24px';
    openButton.style.backgroundColor = '#3B82F6';
    openButton.style.color = 'white';
    openButton.style.border = 'none';
    openButton.style.borderRadius = '4px';
    openButton.style.fontSize = '16px';
    openButton.style.cursor = 'pointer';
    openButton.style.marginBottom = '20px';
    openButton.style.fontWeight = 'bold';
    
    // Create timer display
    const timerDisplay = document.createElement('div');
    timerDisplay.style.marginTop = '20px';
    timerDisplay.style.fontSize = '18px';
    timerDisplay.textContent = 'Complete button will be available in: 15 seconds';
    
    // Create complete button (initially disabled)
    const completeButton = document.createElement('button');
    completeButton.textContent = 'Complete';
    completeButton.style.padding = '12px 24px';
    completeButton.style.backgroundColor = '#6B7280';
    completeButton.style.color = 'white';
    completeButton.style.border = 'none';
    completeButton.style.borderRadius = '4px';
    completeButton.style.fontSize = '16px';
    completeButton.style.marginTop = '20px';
    completeButton.style.cursor = 'not-allowed';
    completeButton.style.fontWeight = 'bold';
    completeButton.disabled = true;
    
    // Add elements to the container
    contentDiv.appendChild(title);
    contentDiv.appendChild(instructions);
    contentDiv.appendChild(openButton);
    contentDiv.appendChild(timerDisplay);
    contentDiv.appendChild(completeButton);
    adContainer.appendChild(contentDiv);
    
    // Add the container to the document
    document.body.appendChild(adContainer);
    
    // Flag to track if the ad has been opened
    let adOpened = false;
    
    // Timer for enabling the complete button
    let secondsLeft = 15;
    let timerId: number | null = null;
    
    // Function to update the timer
    const updateTimer = () => {
      secondsLeft--;
      timerDisplay.textContent = `Complete button will be available in: ${secondsLeft} seconds`;
      
      if (secondsLeft <= 0) {
        if (timerId) clearInterval(timerId);
        
        // Enable the complete button
        completeButton.style.backgroundColor = '#10B981';
        completeButton.style.cursor = 'pointer';
        completeButton.disabled = false;
        timerDisplay.textContent = 'You can now click Complete to earn your XP';
        
        // Auto-complete after 30 seconds if user hasn't clicked
        setTimeout(() => {
          if (document.body.contains(adContainer)) {
            completeButton.click();
          }
        }, 15000);
      }
    };
    
    // Open ad button click handler
    openButton.addEventListener('click', () => {
      // Open the ad in a new tab
      window.open(ADSTERRA_DIRECT_LINK, '_blank');
      adOpened = true;
      
      // Start the timer
      timerId = window.setInterval(updateTimer, 1000);
      
      // Update UI
      openButton.textContent = 'Ad Opened';
      openButton.style.backgroundColor = '#10B981';
    });
    
    // Complete button click handler
    completeButton.addEventListener('click', () => {
      // Remove the container
      if (document.body.contains(adContainer)) {
        document.body.removeChild(adContainer);
      }
      
      // Clear any timers
      if (timerId) clearInterval(timerId);
      
      // Call the completion callback
      if (callbacks.onComplete) callbacks.onComplete();
    });
    
    // Add a close button
    const closeButton = document.createElement('button');
    closeButton.textContent = '✕';
    closeButton.style.position = 'absolute';
    closeButton.style.top = '10px';
    closeButton.style.right = '10px';
    closeButton.style.backgroundColor = 'transparent';
    closeButton.style.border = 'none';
    closeButton.style.color = 'white';
    closeButton.style.fontSize = '24px';
    closeButton.style.cursor = 'pointer';
    
    closeButton.addEventListener('click', () => {
      // Remove the container
      if (document.body.contains(adContainer)) {
        document.body.removeChild(adContainer);
      }
      
      // Clear any timers
      if (timerId) clearInterval(timerId);
      
      // Call the skip callback
      if (callbacks.onSkip) callbacks.onSkip();
    });
    
    adContainer.appendChild(closeButton);
    
  } catch (error) {
    console.error('Error showing direct link ad:', error);
    if (callbacks.onError) callbacks.onError(error);
    
    // Fallback to simulated ad if there's an error
    showSimulatedVideoAd(
      callbacks.onComplete || (() => {}),
      callbacks.onError || (() => {})
    );
  }
};

/**
 * Shows a simulated video ad when Adsterra is not available
 * @param onComplete Callback for ad completion
 * @param onError Callback for ad error
 */
export const showSimulatedVideoAd = (
  onComplete: () => void,
  onError: (error: any) => void
): void => {
  try {
    console.log('Showing simulated video ad');
    
    // Create a container for the simulated ad
    const adContainer = document.createElement('div');
    adContainer.id = 'video-ad-container';
    adContainer.style.position = 'fixed';
    adContainer.style.top = '0';
    adContainer.style.left = '0';
    adContainer.style.width = '100%';
    adContainer.style.height = '100%';
    adContainer.style.backgroundColor = 'rgba(0, 0, 0, 0.9)';
    adContainer.style.zIndex = '10000';
    adContainer.style.display = 'flex';
    adContainer.style.flexDirection = 'column';
    adContainer.style.alignItems = 'center';
    adContainer.style.justifyContent = 'center';
    
    // Create a title for the simulated ad
    const adTitle = document.createElement('h2');
    adTitle.textContent = 'Sponsored Content';
    adTitle.style.color = 'white';
    adTitle.style.marginBottom = '20px';
    
    // Create a simulated video element
    const videoElement = document.createElement('div');
    videoElement.id = 'video-ad-element';
    videoElement.style.width = '640px';
    videoElement.style.maxWidth = '100%';
    videoElement.style.height = '360px';
    videoElement.style.backgroundColor = '#000';
    videoElement.style.position = 'relative';
    videoElement.style.zIndex = '10000';
    videoElement.style.display = 'flex';
    videoElement.style.alignItems = 'center';
    videoElement.style.justifyContent = 'center';
    videoElement.style.border = '1px solid #333';
    
    // Add a placeholder image or text
    const placeholderText = document.createElement('div');
    placeholderText.textContent = 'Simulated Ad Content';
    placeholderText.style.color = 'white';
    placeholderText.style.fontSize = '24px';
    
    // Add a timer display
    const timerDisplay = document.createElement('div');
    timerDisplay.style.position = 'absolute';
    timerDisplay.style.bottom = '10px';
    timerDisplay.style.right = '10px';
    timerDisplay.style.backgroundColor = 'rgba(0, 0, 0, 0.7)';
    timerDisplay.style.color = 'white';
    timerDisplay.style.padding = '5px 10px';
    timerDisplay.style.borderRadius = '4px';
    timerDisplay.textContent = '15s';
    
    // Add a close button that appears after 5 seconds
    const closeButton = document.createElement('button');
    closeButton.textContent = 'Complete';
    closeButton.style.marginTop = '20px';
    closeButton.style.padding = '10px 20px';
    closeButton.style.backgroundColor = '#6B7280';
    closeButton.style.color = 'white';
    closeButton.style.border = 'none';
    closeButton.style.borderRadius = '4px';
    closeButton.style.cursor = 'not-allowed';
    closeButton.disabled = true;
    
    // Add elements to the container
    videoElement.appendChild(placeholderText);
    videoElement.appendChild(timerDisplay);
    adContainer.appendChild(adTitle);
    adContainer.appendChild(videoElement);
    adContainer.appendChild(closeButton);
    document.body.appendChild(adContainer);
    
    // Simulate ad playback with a timer
    let secondsLeft = 15;
    const timer = setInterval(() => {
      secondsLeft--;
      timerDisplay.textContent = `${secondsLeft}s`;
      
      // Enable the close button after 15 seconds
      if (secondsLeft <= 0) {
        clearInterval(timer);
        closeButton.style.backgroundColor = '#10B981';
        closeButton.style.cursor = 'pointer';
        closeButton.disabled = false;
        
        // Auto-complete after 15 more seconds
        setTimeout(() => {
          if (document.body.contains(adContainer)) {
            closeButton.click();
          }
        }, 15000);
      }
    }, 1000);
    
    // Handle close button click
    closeButton.addEventListener('click', () => {
      clearInterval(timer);
      if (document.body.contains(adContainer)) {
        document.body.removeChild(adContainer);
      }
      onComplete();
    });
    
  } catch (error) {
    console.error('Error showing simulated video ad:', error);
    onError(error);
  }
};

/**
 * Checks if ads are ready to be shown
 * @returns boolean indicating if ads are ready
 */
export const areVideoAdsReady = (): boolean => {
  return true; // Direct link ads are always ready
};

/**
 * Initializes the ad service
 * This can be called early in the application lifecycle
 */
export const initVideoAdsService = (): void => {
  console.log('Initializing direct link ad service');
  // No initialization needed for direct links
};
