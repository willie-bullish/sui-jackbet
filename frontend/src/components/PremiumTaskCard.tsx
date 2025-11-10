import { ReactNode, useState } from 'react';

interface PremiumTaskCardProps {
  title: string;
  description?: string;
  xpReward: number;
  completed: boolean;
  onClick?: () => void;
  icon?: ReactNode;
  variant?: 'default' | 'social' | 'daily' | 'premium';
  loading?: boolean;
  disabled?: boolean;
  className?: string;
}

export default function PremiumTaskCard({
  title,
  description,
  xpReward,
  completed,
  onClick,
  icon,
  variant = 'default',
  loading = false,
  disabled = false,
  className = ''
}: PremiumTaskCardProps) {
  const [isHovered, setIsHovered] = useState(false);

  const variantClasses = {
    default: 'from-betting-card to-betting-cardHover border-betting-border',
    social: 'from-neon-blue/20 to-neon-purple/20 border-neon-blue/30',
    daily: 'from-neon-green/20 to-green-500/20 border-neon-green/30',
    premium: 'from-neon-blue/20 via-neon-purple/20 to-neon-pink/20 border-neon-blue/30'
  };

  const statusColors = {
    default: 'text-gray-400',
    completed: 'text-neon-green',
    loading: 'text-neon-blue'
  };

  const getStatusColor = () => {
    if (loading) return statusColors.loading;
    if (completed) return statusColors.completed;
    return statusColors.default;
  };

  return (
    <div
      className={`
        relative overflow-hidden rounded-2xl p-6 border backdrop-blur-sm
        bg-gradient-to-br ${variantClasses[variant]}
        shadow-3d-card hover:shadow-3d-card-hover transition-all duration-300
        transform-gpu hover:scale-105 group cursor-pointer
        ${disabled ? 'opacity-50 cursor-not-allowed' : ''}
        ${completed ? 'ring-2 ring-neon-green/30' : ''}
        ${className}
      `}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onClick={onClick}
    >
      {/* Background glow */}
      <div className="absolute inset-0 bg-gradient-to-r from-white/5 via-transparent to-white/5 opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
      
      {/* Shimmer effect */}
      <div className="absolute inset-0 overflow-hidden rounded-2xl">
        <div className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/10 to-transparent group-hover:animate-shimmer" />
      </div>

      {/* Completion overlay */}
      {completed && (
        <div className="absolute inset-0 bg-neon-green/10 rounded-2xl" />
      )}

      <div className="relative z-10">
        {/* Header */}
        <div className="flex items-start justify-between mb-4">
          <div className="flex items-center space-x-3 flex-1">
            {icon && (
              <div className="p-2 rounded-lg bg-white/10 backdrop-blur-sm">
                {icon}
              </div>
            )}
            <div className="flex-1">
              <h3 className="text-lg font-semibold text-white mb-1">
                {title}
              </h3>
              {description && (
                <p className="text-sm text-gray-400">
                  {description}
                </p>
              )}
            </div>
          </div>
          
          {/* XP Reward */}
          <div className="flex items-center space-x-2">
            <div className="text-right">
              <div className="text-2xl font-bold text-neon-blue">
                +{xpReward}
              </div>
              <div className="text-xs text-gray-400 uppercase tracking-wider">
                XP
              </div>
            </div>
          </div>
        </div>

        {/* Status */}
        <div className="flex items-center justify-between">
          <div className={`flex items-center space-x-2 text-sm font-medium ${getStatusColor()}`}>
            {loading ? (
              <>
                <div className="w-3 h-3 border border-current border-t-transparent rounded-full animate-spin" />
                <span>Verifying...</span>
              </>
            ) : completed ? (
              <>
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
                <span>Completed</span>
              </>
            ) : (
              <>
                <div className="w-2 h-2 rounded-full bg-current animate-pulse" />
                <span>Available</span>
              </>
            )}
          </div>

          {/* Action indicator */}
          {!completed && !loading && !disabled && (
            <div className="flex items-center space-x-1 text-xs text-gray-400">
              <span>Click to complete</span>
              <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </div>
          )}
        </div>
      </div>

      {/* Corner accents */}
      <div className="absolute top-0 left-0 w-6 h-6 border-l-2 border-t-2 border-white/20 rounded-tl-2xl" />
      <div className="absolute bottom-0 right-0 w-6 h-6 border-r-2 border-b-2 border-white/20 rounded-br-2xl" />
    </div>
  );
} 