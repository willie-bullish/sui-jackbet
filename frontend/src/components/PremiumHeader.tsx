import { ReactNode } from 'react';
import WalletMenu from './WalletMenu';

interface PremiumHeaderProps {
  title: string;
  subtitle?: string;
  stats?: {
    label: string;
    value: string | number;
    icon?: ReactNode;
  }[];
  actions?: ReactNode;
  className?: string;
}

export default function PremiumHeader({
  title,
  subtitle,
  stats,
  actions,
  className = ''
}: PremiumHeaderProps) {
  return (
    <nav className={`fixed top-0 left-0 right-0 z-50 bg-gradient-to-r from-betting-dark/95 via-betting-card/95 to-betting-dark/95 backdrop-blur-xl border-b border-betting-border/50 shadow-2xl ${className}`}>
      {/* Background glow */}
      <div className="absolute inset-0 bg-gradient-to-r from-white/5 via-transparent to-white/5 opacity-0 hover:opacity-100 transition-opacity duration-500" />
      
      {/* Shimmer effect */}
      <div className="absolute inset-0 overflow-hidden">
        <div className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/10 to-transparent hover:animate-shimmer" />
      </div>

      <div className="relative z-10 container mx-auto px-3 sm:px-4 py-2 sm:py-4">
        {/* Header content */}
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3 sm:space-x-6">
            <div>
              <h1 className="text-lg sm:text-2xl font-bold">
                <span className="bg-gradient-to-r from-neon-blue via-neon-purple to-neon-pink bg-clip-text text-transparent">
                  {title}
                </span>
              </h1>
              {subtitle && (
                <p className="text-gray-400 text-xs sm:text-sm">
                  {subtitle}
                </p>
              )}
            </div>
            
            {/* Stats in navbar */}
            {stats && stats.length > 0 && (
              <div className="hidden lg:flex items-center space-x-6">
                {stats.map((stat, index) => (
                  <div 
                    key={index}
                    className="flex items-center space-x-2 px-3 py-2 rounded-lg bg-white/5 backdrop-blur-sm border border-white/10"
                  >
                    {stat.icon && (
                      <div className="text-lg">
                        {stat.icon}
                      </div>
                    )}
                    <div>
                      <div className="text-sm font-bold text-white">
                        {stat.value}
                      </div>
                      <div className="text-xs text-gray-400">
                        {stat.label}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
          
          <div className="flex items-center space-x-2 sm:space-x-4">
            {actions}
            <WalletMenu />
          </div>
        </div>
      </div>

      {/* Corner accents */}
      <div className="absolute top-0 left-0 w-4 h-4 border-l-2 border-t-2 border-neon-blue/50" />
      <div className="absolute top-0 right-0 w-4 h-4 border-r-2 border-t-2 border-neon-purple/50" />
    </nav>
  );
} 