import { ReactNode, useState, ButtonHTMLAttributes } from 'react';

interface PremiumButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  children: ReactNode;
  onClick?: () => void;
  variant?: 'primary' | 'secondary' | 'success' | 'danger' | 'premium';
  size?: 'sm' | 'md' | 'lg';
  disabled?: boolean;
  loading?: boolean;
  className?: string;
  fullWidth?: boolean;
}

export default function PremiumButton({
  children,
  onClick,
  variant = 'primary',
  size = 'md',
  disabled = false,
  loading = false,
  className = '',
  fullWidth = false
}: PremiumButtonProps) {
  const [isPressed, setIsPressed] = useState(false);

  const baseClasses = `
    relative overflow-hidden rounded-xl font-semibold transition-all duration-300 ease-out
    transform-gpu active:scale-95 focus:outline-none focus:ring-2 focus:ring-offset-2
    ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}
    ${fullWidth ? 'w-full' : ''}
  `;

  const sizeClasses = {
    sm: 'px-4 py-2 text-sm',
    md: 'px-6 py-3 text-base',
    lg: 'px-8 py-4 text-lg'
  };

  const variantClasses = {
    primary: `
      bg-gradient-to-r from-neon-blue to-neon-purple hover:from-neon-purple hover:to-neon-pink
      text-white shadow-neon-blue hover:shadow-neon-purple
      focus:ring-neon-blue
    `,
    secondary: `
      bg-gradient-to-r from-betting-card to-betting-cardHover
      border border-betting-border text-white hover:border-neon-blue
      shadow-3d-card hover:shadow-neon-blue
      focus:ring-neon-blue
    `,
    success: `
      bg-gradient-to-r from-neon-green to-green-500
      text-white shadow-neon-green
      focus:ring-neon-green
    `,
    danger: `
      bg-gradient-to-r from-neon-red to-red-500
      text-white shadow-neon-red
      focus:ring-neon-red
    `,
    premium: `
      bg-gradient-to-r from-neon-blue via-neon-purple to-neon-pink
      text-white shadow-neon-blue animate-pulse-neon
      focus:ring-neon-purple
      hover:animate-none
    `
  };

  const handleMouseDown = () => setIsPressed(true);
  const handleMouseUp = () => setIsPressed(false);
  const handleMouseLeave = () => setIsPressed(false);

  return (
    <button
      className={`
        ${baseClasses}
        ${sizeClasses[size]}
        ${variantClasses[variant]}
        ${className}
        ${isPressed ? 'scale-95' : ''}
      `}
      onClick={onClick}
      disabled={disabled || loading}
      onMouseDown={handleMouseDown}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseLeave}
    >
      {/* Background gradient animation */}
      <div className="absolute inset-0 bg-gradient-to-r from-white/20 via-transparent to-white/20 -translate-x-full group-hover:translate-x-full transition-transform duration-1000" />
      
      {/* Shimmer effect */}
      <div className="absolute inset-0 overflow-hidden rounded-xl">
        <div className={`
          absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/20 to-transparent
          ${loading ? 'animate-shimmer' : ''}
        `} />
      </div>

      {/* Content */}
      <div className="relative z-10 flex items-center justify-center">
        {loading ? (
          <div className="flex items-center space-x-2">
            <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            <span>Loading...</span>
          </div>
        ) : (
          children
        )}
      </div>

      {/* Ripple effect */}
      <div className="absolute inset-0 rounded-xl bg-white/10 opacity-0 hover:opacity-100 transition-opacity duration-300" />
    </button>
  );
} 