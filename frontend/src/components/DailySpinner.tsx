import React, { useState, useRef } from 'react';
import { motion } from 'framer-motion';

interface SpinnerProps {
  onSpinComplete: (xp: number) => void;
  onClose: () => void;
  segmentIndex?: number | null;
}

interface SpinnerItem {
  value: number;
  probability: number;
  color: string;
  lightColor: string; // For 3D effect
}

const DailySpinner: React.FC<SpinnerProps> = ({ onSpinComplete, onClose, segmentIndex }) => {
  const [spinning, setSpinning] = useState(false);
  const [result, setResult] = useState<number | null>(null);
  const [rotation, setRotation] = useState(0);
  const spinnerRef = useRef<HTMLDivElement>(null);

  const spinnerItems: SpinnerItem[] = [
    { value: 2, probability: 54.9, color: '#2980b9', lightColor: '#3498db' },
    { value: 5, probability: 29, color: '#27ae60', lightColor: '#2ecc71' },
    { value: 10, probability: 10, color: '#f39c12', lightColor: '#f1c40f' },
    { value: 20, probability: 5, color: '#d35400', lightColor: '#e67e22' },
    { value: 50, probability: 1, color: '#8e44ad', lightColor: '#9b59b6' },
    { value: 100, probability: 0.1, color: '#c0392b', lightColor: '#e74c3c' },
  ];

  // Each segment gets an equal portion of the wheel (60 degrees)
  const segmentAngle = 360 / spinnerItems.length;

  // This function is no longer used for determining the actual XP reward
  // It's only used for visual animation purposes
  const getRandomSegmentIndex = (): number => {
    // Just pick a random segment for visual purposes
    return Math.floor(Math.random() * spinnerItems.length);
  };

  const handleSpin = () => {
    if (spinning) return;
    
    setSpinning(true);
    setResult(null);
    
    // We'll get the actual XP result from the server after spinning
    // For now, just pick a random segment for the visual animation
    const randomSegmentIndex = segmentIndex !== null && segmentIndex !== undefined ? segmentIndex : getRandomSegmentIndex();
    
    // Calculate the angle to rotate to (center of the segment)
    const segmentCenter = randomSegmentIndex * segmentAngle + segmentAngle / 2;
    
    // Calculate the final rotation (multiple full rotations + the result position)
    const finalRotation = 1080 + (360 - segmentCenter);
    
    setRotation(finalRotation);
    
    // Trigger the onSpinComplete callback after the animation
    // The actual XP amount will be determined by the server
    setTimeout(() => {
      // We don't set a result here anymore since it will come from the server
      onSpinComplete(0); // The actual XP value will be returned from the API
    }, 4000);
  };

  return (
    <div className="fixed inset-0 flex items-center justify-center z-50 bg-black/80">
      <div className="bg-gradient-to-b from-betting-dark to-black p-8 rounded-xl shadow-2xl max-w-md w-full relative border-2 border-betting-highlight">
        <button 
          onClick={onClose}
          className="absolute top-3 right-3 text-gray-400 hover:text-white text-xl"
        >
          ✕
        </button>
        
        <h2 className="text-3xl font-bold text-center text-white mb-6 text-shadow-lg">Spin To Claim Daily XP</h2>
        
        <div className="flex flex-col items-center">
          {/* Spinner Wheel Container */}
          <div className="relative w-72 h-72 mb-8">
            {/* Outer ring with 3D effect */}
            <div className="absolute inset-0 rounded-full bg-gradient-to-br from-gray-600 to-gray-900 shadow-[0_0_15px_rgba(0,0,0,0.5)]"></div>
            
            {/* Pointer */}
            <div className="absolute -top-2 left-1/2 transform -translate-x-1/2 z-20 w-12 h-14 filter drop-shadow-lg">
              <svg width="48" height="60" viewBox="0 0 48 60" fill="none" xmlns="http://www.w3.org/2000/svg">
                <filter id="shadow" x="-20%" y="-20%" width="140%" height="140%">
                  <feDropShadow dx="0" dy="1" stdDeviation="2" floodColor="#000" floodOpacity="0.5" />
                </filter>
                <path d="M24 60L47 30H1L24 60Z" fill="#ffcc00" stroke="#000000" strokeWidth="1.5" filter="url(#shadow)"/>
                <path d="M24 52L40 30H8L24 52Z" fill="#ffffff" stroke="#000000" strokeWidth="0.5"/>
                <circle cx="24" cy="36" r="4" fill="#ff4d4d" stroke="#000000" strokeWidth="0.5" />
              </svg>
            </div>
            
            {/* Wheel */}
            <motion.div 
              ref={spinnerRef}
              className="absolute inset-2 rounded-full overflow-hidden shadow-[inset_0_0_10px_rgba(0,0,0,0.6)]"
              animate={{ rotate: rotation }}
              transition={{ 
                duration: 4,
                ease: [0.2, 0.8, 0.2, 1],
                type: "tween"
              }}
            >
              <svg width="100%" height="100%" viewBox="0 0 100 100">
                {/* Add radial gradient for 3D effect */}
                <defs>
                  {spinnerItems.map((item, index) => (
                    <radialGradient
                      key={`gradient-${item.value}`}
                      id={`gradient-${item.value}`}
                      cx="50%"
                      cy="50%"
                      r="50%"
                      fx="50%"
                      fy="50%"
                    >
                      <stop offset="0%" stopColor={item.lightColor} />
                      <stop offset="100%" stopColor={item.color} />
                    </radialGradient>
                  ))}
                  
                  {/* Add filter for inner shadow */}
                  <filter id="innerShadow" x="-50%" y="-50%" width="200%" height="200%">
                    <feGaussianBlur in="SourceAlpha" stdDeviation="3" result="blur" />
                    <feOffset in="blur" dx="0" dy="0" result="offsetBlur" />
                    <feComposite in="SourceAlpha" in2="offsetBlur" operator="out" result="innerShadow" />
                    <feFlood floodColor="black" floodOpacity="0.3" result="color" />
                    <feComposite in="color" in2="innerShadow" operator="in" result="shadow" />
                    <feComposite in="shadow" in2="SourceGraphic" operator="over" />
                  </filter>
                </defs>
                
                {spinnerItems.map((item, index) => {
                  const startAngle = index * segmentAngle;
                  const endAngle = (index + 1) * segmentAngle;
                  
                  // Calculate the SVG arc path
                  const startRad = (startAngle - 90) * Math.PI / 180;
                  const endRad = (endAngle - 90) * Math.PI / 180;
                  
                  const x1 = 50 + 50 * Math.cos(startRad);
                  const y1 = 50 + 50 * Math.sin(startRad);
                  const x2 = 50 + 50 * Math.cos(endRad);
                  const y2 = 50 + 50 * Math.sin(endRad);
                  
                  // Flag for large arc (0 for < 180 degrees, 1 for > 180 degrees)
                  const largeArcFlag = endAngle - startAngle <= 180 ? 0 : 1;
                  
                  // SVG path for the segment
                  const path = `M 50 50 L ${x1} ${y1} A 50 50 0 ${largeArcFlag} 1 ${x2} ${y2} Z`;
                  
                  // Calculate text position
                  const midAngle = (startAngle + endAngle) / 2;
                  const midRad = (midAngle - 90) * Math.PI / 180;
                  const textX = 50 + 30 * Math.cos(midRad);
                  const textY = 50 + 30 * Math.sin(midRad);
                  
                  return (
                    <g key={item.value}>
                      <path 
                        d={path} 
                        fill={`url(#gradient-${item.value})`} 
                        stroke="white" 
                        strokeWidth="0.5"
                        filter="url(#innerShadow)"
                      />
                      <text
                        x={textX}
                        y={textY}
                        textAnchor="middle"
                        dominantBaseline="middle"
                        fill="white"
                        fontWeight="bold"
                        fontSize="7"
                        transform={`rotate(${midAngle}, ${textX}, ${textY})`}
                        style={{ 
                          textShadow: '0px 0px 3px rgba(0,0,0,0.8)',
                          filter: 'drop-shadow(0px 1px 1px rgba(0,0,0,0.7))'
                        }}
                      >
                        {item.value} XP
                      </text>
                    </g>
                  );
                })}
                
                {/* Center hub with 3D effect */}
                <circle cx="50" cy="50" r="8" fill="url(#centerGradient)" stroke="#333" strokeWidth="0.5">
                  <defs>
                    <radialGradient id="centerGradient" cx="40%" cy="40%" r="60%" fx="40%" fy="40%">
                      <stop offset="0%" stopColor="#ffffff" />
                      <stop offset="100%" stopColor="#cccccc" />
                    </radialGradient>
                  </defs>
                </circle>
                
                {/* Center dot shadow */}
                <circle cx="50" cy="50" r="8" fill="none" stroke="#000" strokeWidth="0.5" opacity="0.3" />
              </svg>
            </motion.div>
            
            {/* Outer ring highlight */}
            <div className="absolute inset-0 rounded-full bg-transparent border-4 border-betting-highlight opacity-70 shadow-[0_0_10px_rgba(255,255,255,0.2)]"></div>
          </div>
          
          {/* Result Display */}
          {result !== null && (
            <div className="text-center mb-6">
              <div className="text-3xl font-bold text-betting-highlight animate-bounce" style={{ textShadow: '0 0 10px rgba(255,255,255,0.5)' }}>
                You won {result} XP!
              </div>
            </div>
          )}
          
          {/* Spin Button */}
          <button
            onClick={handleSpin}
            disabled={spinning}
            className={`px-8 py-4 rounded-full font-bold text-xl text-white shadow-lg ${
              spinning 
                ? 'bg-gray-600 cursor-not-allowed' 
                : 'bg-gradient-to-r from-betting-highlight to-red-600 hover:from-red-600 hover:to-betting-highlight transform hover:scale-105 transition-all'
            }`}
            style={{ boxShadow: '0 4px 10px rgba(0,0,0,0.3), inset 0 2px 4px rgba(255,255,255,0.3)' }}
          >
            {spinning ? 'Spinning...' : 'SPIN'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default DailySpinner;
