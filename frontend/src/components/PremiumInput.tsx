import { InputHTMLAttributes, forwardRef, useState } from 'react';

interface PremiumInputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  success?: boolean;
  icon?: React.ReactNode;
  variant?: 'default' | 'premium' | 'glass';
}

const PremiumInput = forwardRef<HTMLInputElement, PremiumInputProps>(({
  label,
  error,
  success,
  icon,
  variant = 'default',
  className = '',
  ...props
}, ref) => {
  const [isFocused, setIsFocused] = useState(false);

  const baseClasses = `
    relative w-full transition-all duration-300 ease-out
  `;

  const inputClasses = `
    w-full px-4 py-3 rounded-xl text-white placeholder-gray-500 
    focus:outline-none focus:ring-2 transition-all duration-300 backdrop-blur-sm
    ${variant === 'default' ? 'bg-betting-dark/50 border border-betting-border/50 focus:ring-neon-blue focus:border-transparent' : ''}
    ${variant === 'premium' ? 'bg-gradient-to-r from-betting-dark/50 to-betting-cardHover/50 border border-betting-highlight/30 focus:ring-neon-purple focus:border-transparent' : ''}
    ${variant === 'glass' ? 'bg-gradient-glass border border-white/10 focus:ring-neon-pink focus:border-transparent' : ''}
    ${error ? 'border-neon-red focus:ring-neon-red' : ''}
    ${success ? 'border-neon-green focus:ring-neon-green' : ''}
    ${isFocused ? 'scale-[1.02]' : ''}
    ${className}
  `;

  return (
    <div className={baseClasses}>
      {label && (
        <label className="block text-sm font-semibold text-gray-300 mb-2">
          {label}
        </label>
      )}
      
      <div className="relative">
        {icon && (
          <div className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400">
            {icon}
          </div>
        )}
        
        <input
          ref={ref}
          className={inputClasses}
          style={{ paddingLeft: icon ? '3rem' : '1rem' }}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
          {...props}
        />
        
        {/* Success/Error indicators */}
        {success && (
          <div className="absolute right-3 top-1/2 transform -translate-y-1/2">
            <svg className="w-5 h-5 text-neon-green" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
          </div>
        )}
        
        {error && (
          <div className="absolute right-3 top-1/2 transform -translate-y-1/2">
            <svg className="w-5 h-5 text-neon-red" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </div>
        )}
        
        {/* Focus indicator */}
        {isFocused && (
          <div className="absolute inset-0 rounded-xl bg-gradient-to-r from-neon-blue/10 via-neon-purple/10 to-neon-pink/10 opacity-0 animate-pulse" />
        )}
      </div>
      
      {error && (
        <p className="text-xs text-neon-red flex items-center space-x-1 mt-1">
          <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <span>{error}</span>
        </p>
      )}
    </div>
  );
});

PremiumInput.displayName = 'PremiumInput';

export default PremiumInput; 