import React from 'react';

/**
 * TopBannerAd component that displays an Adsterra banner ad
 * This will be placed at the top of all pages
 */
const TopBannerAd: React.FC = () => {
  // Create a unique ID for this banner instance
  const bannerId = `top-banner-${Math.random().toString(36).substring(2, 9)}`;
  
  return (
    <div className="top-banner-ad-container w-full flex justify-center py-1 bg-gray-900">
      <iframe 
        id={bannerId}
        title="Adsterra Top Banner"
        width="728" 
        height="90" 
        style={{ 
          border: 'none', 
          overflow: 'hidden', 
          maxWidth: '100%', 
          height: 'auto', 
          minHeight: '60px',
          maxHeight: '90px'
        }}
        srcDoc={`
          <!DOCTYPE html>
          <html>
            <head>
              <meta charset="utf-8">
              <meta name="viewport" content="width=device-width, initial-scale=1">
              <meta name="referrer" content="no-referrer-when-downgrade">
              <style>
                body { margin: 0; padding: 0; overflow: hidden; }
                iframe { max-width: 100%; height: auto; min-height: 60px; max-height: 90px; }
              </style>
            </head>
            <body>
              <script type="text/javascript">
                atOptions = {
                  'key' : '18e180ff92af6ae016e4746734197b2c',
                  'format' : 'iframe',
                  'height' : 90,
                  'width' : 728,
                  'params' : {}
                };
              </script>
              <script type="text/javascript" src="https://bladderssewing.com/18e180ff92af6ae016e4746734197b2c/invoke.js"></script>
            </body>
          </html>
        `}
      />
    </div>
  );
};

export default TopBannerAd;
