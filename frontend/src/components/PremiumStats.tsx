import { ReactNode } from 'react';

interface PremiumStatsProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon?: ReactNode;
  variant?: 'default' | 'success' | 'warning' | 'danger' | 'premium';
  trend?: {
    value: number;
    isPositive: boolean;
  };
  action?: ReactNode;
  className?: string;
}

export default function PremiumStats({
  title,
  value,
  subtitle,
  icon,
  variant = 'default',
  trend,
  action,
  className = ''
}: PremiumStatsProps) {
  const variantClasses = {
    default: 'from-betting-card to-betting-cardHover border-betting-border',
    success: 'from-neon-green/20 to-green-500/20 border-neon-green/30',
    warning: 'from-neon-orange/20 to-orange-500/20 border-neon-orange/30',
    danger: 'from-neon-red/20 to-red-500/20 border-neon-red/30',
    premium: 'from-neon-blue/20 via-neon-purple/20 to-neon-pink/20 border-neon-blue/30'
  };

  const valueColors = {
    default: 'text-white',
    success: 'text-neon-green',
    warning: 'text-neon-orange',
    danger: 'text-neon-red',
    premium: 'bg-gradient-to-r from-neon-blue to-neon-purple bg-clip-text text-transparent'
  };

  return (
    <div className={`
      relative overflow-hidden rounded-2xl p-6 border backdrop-blur-sm
      bg-gradient-to-br ${variantClasses[variant]}
      shadow-3d-card hover:shadow-3d-card-hover transition-all duration-300
      transform-gpu hover:scale-105 group
      ${className}
    `}>
      {/* Background glow */}
      <div className="absolute inset-0 bg-gradient-to-r from-white/5 via-transparent to-white/5 opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
      
      {/* Shimmer effect */}
      <div className="absolute inset-0 overflow-hidden rounded-2xl">
        <div className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/10 to-transparent group-hover:animate-shimmer" />
      </div>

      <div className="relative z-10">
        {/* Header */}
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wider">
            {title}
          </h3>
          {icon && (
            <div className="p-2 rounded-lg bg-white/10 backdrop-blur-sm">
              {icon}
            </div>
          )}
        </div>

        {/* Value */}
        <div className="mb-2">
          <div className={`text-3xl font-bold ${valueColors[variant]}`}>
            {value}
          </div>
        </div>

        {/* Subtitle and Trend */}
        <div className="space-y-2">
          {subtitle && (
            <p className="text-sm text-gray-400">
              {subtitle}
            </p>
          )}
          
          {trend && (
            <div className={`flex items-center space-x-1 text-sm font-medium ${
              trend.isPositive ? 'text-neon-green' : 'text-neon-red'
            }`}>
              <svg 
                className={`w-4 h-4 ${trend.isPositive ? 'rotate-0' : 'rotate-180'}`} 
                fill="none" 
                stroke="currentColor" 
                viewBox="0 0 24 24"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 10l7-7m0 0l7 7m-7-7v18" />
              </svg>
              <span>{Math.abs(trend.value)}%</span>
            </div>
          )}
        </div>

        {/* Action Button */}
        {action && (
          <div className="mt-4">
            {action}
          </div>
        )}
      </div>

      {/* Corner accents */}
      <div className="absolute top-0 left-0 w-6 h-6 border-l-2 border-t-2 border-white/20 rounded-tl-2xl" />
      <div className="absolute bottom-0 right-0 w-6 h-6 border-r-2 border-b-2 border-white/20 rounded-br-2xl" />
    </div>
  );
} 