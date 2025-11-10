import React, { useEffect, useRef } from 'react';

/**
 * BottomBannerAd component that displays an Adsterra banner ad
 * This will be placed at the bottom of all pages
 */
const BottomBannerAd: React.FC = () => {
  const adContainerRef = useRef<HTMLDivElement>(null);
  
  useEffect(() => {
    // Create the script elements for the Adsterra banner ad
    const createAdScripts = () => {
      // First script with options
      const optionsScript = document.createElement('script');
      optionsScript.type = 'text/javascript';
      optionsScript.text = `
        atOptions = {
		'key' : '89e0823d0814cdfaf68f75cc272a35cb',
		'format' : 'iframe',
		'height' : 60,
		'width' : 468,
		'params' : {}
        };
      `;
      
      // Second script that loads the ad
      const adScript = document.createElement('script');
      adScript.type = 'text/javascript';
      adScript.src = 'https://bladderssewing.com/89e0823d0814cdfaf68f75cc272a35cb/invoke.js';
      adScript.async = true;
      adScript.referrerPolicy = 'no-referrer-when-downgrade';
      
      // Append scripts to the container
      if (adContainerRef.current) {
        adContainerRef.current.appendChild(optionsScript);
        adContainerRef.current.appendChild(adScript);
      }
    };
    
    // Create the ad scripts when the component mounts
    createAdScripts();
    
    // Cleanup function to remove scripts when component unmounts
    return () => {
      if (adContainerRef.current) {
        while (adContainerRef.current.firstChild) {
          adContainerRef.current.removeChild(adContainerRef.current.firstChild);
        }
      }
    };
  }, []);
  
  return (
   <div className="bottom-banner-ad-container w-full flex justify-center py-1 sm:py-2 bg-gray-900 relative z-50">
      <div ref={adContainerRef} className="ad-container" style={{ maxWidth: '100%', height: 'auto', minHeight: '40px', maxHeight: '60px' }}></div>
    </div>
  );
};

export default BottomBannerAd;
