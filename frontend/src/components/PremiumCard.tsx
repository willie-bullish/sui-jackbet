import { ReactNode, useState, useRef, useEffect, CSSProperties } from 'react';

interface PremiumCardProps {
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
  glowColor?: 'blue' | 'purple' | 'pink' | 'green' | 'orange';
  variant?: 'default' | 'premium' | 'glass';
  onClick?: () => void;
  disabled?: boolean;
}

export default function PremiumCard({ 
  children, 
  className = '', 
  style,
  glowColor = 'blue',
  variant = 'default',
  onClick,
  disabled = false
}: PremiumCardProps) {
  const [isHovered, setIsHovered] = useState(false);
  const [mousePosition, setMousePosition] = useState({ x: 0, y: 0 });
  const cardRef = useRef<HTMLDivElement>(null);

  const glowColors = {
    blue: 'shadow-neon-blue',
    purple: 'shadow-neon-purple',
    pink: 'shadow-neon-pink',
    green: 'shadow-neon-green',
    orange: 'shadow-neon-orange'
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!cardRef.current) return;
    
    const rect = cardRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    
    setMousePosition({ x, y });
  };

  const handleMouseLeave = () => {
    setIsHovered(false);
    setMousePosition({ x: 0, y: 0 });
  };

  const baseClasses = `
    relative overflow-hidden rounded-2xl transition-all duration-300 ease-out
    ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}
  `;

  const variantClasses = {
    default: `
      bg-gradient-to-br from-betting-card to-betting-cardHover
      border border-betting-border/50 backdrop-blur-sm
      shadow-3d-card hover:shadow-3d-card-hover
    `,
    premium: `
      bg-gradient-to-br from-betting-card via-betting-cardHover to-betting-card
      border border-betting-highlight/30 backdrop-blur-md
      shadow-3d-card hover:shadow-3d-card-hover
    `,
    glass: `
      bg-gradient-glass border border-white/10 backdrop-blur-xl
      shadow-3d-card hover:shadow-3d-card-hover
    `
  };

  const glowClass = isHovered ? glowColors[glowColor] : '';

  return (
    <div
      ref={cardRef}
      className={`
        ${baseClasses}
        ${variantClasses[variant]}
        ${glowClass}
        ${className}
        ${isHovered ? 'scale-[1.02]' : 'scale-100'}
      `}
      style={{
        ...style,
        transition: 'all 0.3s ease-out'
      }}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={handleMouseLeave}
      onClick={onClick}
    >
      {/* Animated border gradient */}
      <div className="absolute inset-0 rounded-2xl bg-gradient-to-r from-neon-blue via-neon-purple to-neon-pink opacity-0 group-hover:opacity-20 transition-opacity duration-500" />
      
      {/* Inner glow effect */}
      <div className="absolute inset-0 rounded-2xl bg-gradient-to-br from-white/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
      
      {/* Shimmer effect */}
      <div className="absolute inset-0 overflow-hidden rounded-2xl">
        <div className={`
          absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/10 to-transparent
          ${isHovered ? 'animate-shimmer' : ''}
        `} />
      </div>

      {/* Content */}
      <div className="relative z-10 p-6">
        {children}
      </div>

      {/* Corner accents */}
      <div className="absolute top-0 left-0 w-8 h-8 border-l-2 border-t-2 border-neon-blue/50 rounded-tl-2xl" />
      <div className="absolute top-0 right-0 w-8 h-8 border-r-2 border-t-2 border-neon-purple/50 rounded-tr-2xl" />
      <div className="absolute bottom-0 left-0 w-8 h-8 border-l-2 border-b-2 border-neon-pink/50 rounded-bl-2xl" />
      <div className="absolute bottom-0 right-0 w-8 h-8 border-r-2 border-b-2 border-neon-blue/50 rounded-br-2xl" />
    </div>
  );
} 