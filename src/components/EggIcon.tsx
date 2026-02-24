import { cn } from '@/lib/utils';

// Pastel color mapping for all 17 egg shell colors
const EGG_COLOR_MAP: Record<string, { fill: string; stroke: string; speckled?: boolean }> = {
  'White': { fill: '#F5F5F0', stroke: '#E5E5DC' },
  'Cream/White': { fill: '#FDF5E6', stroke: '#EDE5D6' },
  'Cream': { fill: '#FDF5E6', stroke: '#EDE5D6' },
  'Cream/Tinted': { fill: '#F5E6D3', stroke: '#E5D6C3' },
  'Brown': { fill: '#C4A484', stroke: '#B49474' },
  'Light Brown': { fill: '#D4B896', stroke: '#C4A886' },
  'Medium Brown': { fill: '#B8956E', stroke: '#A8855E' },
  'Dark Brown': { fill: '#8B7355', stroke: '#7B6345' },
  'Dark Chocolate': { fill: '#5C4033', stroke: '#4C3023' },
  'Dark Terra Cotta': { fill: '#A0522D', stroke: '#8B4513' },
  'Pinkish Brown': { fill: '#BC8F8F', stroke: '#AC7F7F' },
  'Blue': { fill: '#B4D7E8', stroke: '#A4C7D8' },
  'Sky Blue': { fill: '#87CEEB', stroke: '#77BEDB' },
  'Bluish/White': { fill: '#E8F4F8', stroke: '#D8E4E8' },
  'Blue-Green': { fill: '#A8D5D8', stroke: '#98C5C8' },
  'Green': { fill: '#B8D4B8', stroke: '#A8C4A8' },
  'Greenish': { fill: '#C8D8C4', stroke: '#B8C8B4' },
  'Mint': { fill: '#98E4D0', stroke: '#88D4C0' },
  'Olive': { fill: '#A9B388', stroke: '#99A378' },
  'Olive/Brown': { fill: '#A9B388', stroke: '#99A378' },
  'Buff': { fill: '#E8D4B8', stroke: '#D8C4A8' },
  'Pink-Tinted': { fill: '#F4E1E1', stroke: '#E4D1D1' },
  'Speckled': { fill: '#D4B896', stroke: '#C4A886', speckled: true },
  'Cream/Speckled': { fill: '#FDF5E6', stroke: '#EDE5D6', speckled: true },
  'Light Brown/Speckled': { fill: '#D4B896', stroke: '#C4A886', speckled: true },
  'Spotted White': { fill: '#F5F5F0', stroke: '#E5E5DC', speckled: true },
  'Multi-color': { fill: '#E8D4B8', stroke: '#D8C4A8', speckled: true },
  'Black/Green': { fill: '#2F4F4F', stroke: '#1F3F3F' },
  'Variable': { fill: '#E8D4B8', stroke: '#D8C4A8' },
};

// Get color config for a given shell color, with fallback
export const getEggColorConfig = (color: string | null | undefined) => {
  if (!color) return EGG_COLOR_MAP['Cream'];
  
  // Try exact match first
  if (EGG_COLOR_MAP[color]) return EGG_COLOR_MAP[color];
  
  // Try case-insensitive partial match
  const lowerColor = color.toLowerCase();
  for (const [key, value] of Object.entries(EGG_COLOR_MAP)) {
    if (key.toLowerCase().includes(lowerColor) || lowerColor.includes(key.toLowerCase())) {
      return value;
    }
  }
  
  return EGG_COLOR_MAP['Cream'];
};

// Get age-based border color
// Green: 0-6 days, Yellow: 7-9 days, Orange: 10-13 days, Red: 14+ days
export const getEggAgeBorderColor = (laidDate: string | Date | null | undefined): string => {
  if (!laidDate) return '#22c55e'; // Default to green (fresh)
  
  const laid = new Date(laidDate);
  const now = new Date();
  const diffDays = Math.floor((now.getTime() - laid.getTime()) / (1000 * 60 * 60 * 24));
  
  if (diffDays <= 6) return '#22c55e';  // Green - fresh (0-6 days)
  if (diffDays <= 9) return '#eab308';  // Yellow - aging (7-9 days)
  if (diffDays <= 13) return '#f97316'; // Orange - old (10-13 days)
  return '#ef4444';                      // Red - stale (14+ days)
};

export const getEggAgeLabel = (laidDate: string | Date | null | undefined): string => {
  if (!laidDate) return 'Fresh';
  
  const laid = new Date(laidDate);
  const now = new Date();
  const diffDays = Math.floor((now.getTime() - laid.getTime()) / (1000 * 60 * 60 * 24));
  
  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return '1 day';
  return `${diffDays} days`;
};

interface EggIconProps {
  color?: string | null;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
  laidDate?: string | Date | null; // For age-based border
  showAgeBorder?: boolean; // Whether to show the age border
  selected?: boolean; // Whether to show egg-shaped selection outline
}

const SIZE_MAP = {
  xs: 12,
  sm: 16,
  md: 24,
  lg: 32,
};

export function EggIcon({ color, size = 'md', className, laidDate, showAgeBorder = false, selected = false }: EggIconProps) {
  const { fill, stroke, speckled } = getEggColorConfig(color);
  const pixels = SIZE_MAP[size];
  const selectionColor = selected ? 'hsl(221, 83%, 53%)' : null; // primary blue
  const borderColor = selectionColor || (showAgeBorder ? getEggAgeBorderColor(laidDate) : null);
  
  // Calculate stroke width based on size for visibility
  const borderWidth = size === 'xs' ? 1.5 : size === 'sm' ? 2 : 2.5;
  
  return (
    <svg
      width={pixels}
      height={pixels}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn('inline-block flex-shrink-0', className)}
    >
      {/* Age-based outer border (drawn first so it's behind) */}
      {borderColor && (
        <ellipse
          cx="12"
          cy="13"
          rx="8"
          ry="10"
          fill="none"
          stroke={borderColor}
          strokeWidth={borderWidth + 1.5}
        />
      )}
      
      {/* Egg shape */}
      <ellipse
        cx="12"
        cy="13"
        rx="8"
        ry="10"
        fill={fill}
        stroke={borderColor || stroke}
        strokeWidth={borderColor ? borderWidth : 1.5}
      />
      
      {/* Speckles for spotted eggs */}
      {speckled && (
        <>
          <circle cx="9" cy="10" r="0.8" fill="#8B7355" opacity="0.6" />
          <circle cx="14" cy="8" r="0.6" fill="#8B7355" opacity="0.5" />
          <circle cx="11" cy="14" r="0.7" fill="#8B7355" opacity="0.55" />
          <circle cx="15" cy="12" r="0.5" fill="#8B7355" opacity="0.5" />
          <circle cx="8" cy="16" r="0.6" fill="#8B7355" opacity="0.45" />
          <circle cx="13" cy="17" r="0.55" fill="#8B7355" opacity="0.5" />
        </>
      )}
      
      {/* Subtle highlight for 3D effect */}
      <ellipse
        cx="10"
        cy="10"
        rx="3"
        ry="4"
        fill="white"
        opacity="0.25"
      />
    </svg>
  );
}

// Display multiple eggs in a row
interface EggRowProps {
  colors: (string | null | undefined)[];
  size?: 'xs' | 'sm' | 'md' | 'lg';
  maxDisplay?: number;
  className?: string;
  laidDates?: (string | Date | null | undefined)[];
  showAgeBorders?: boolean;
}

export function EggRow({ colors, size = 'sm', maxDisplay = 5, className, laidDates, showAgeBorders = false }: EggRowProps) {
  const displayColors = colors.slice(0, maxDisplay);
  const remaining = colors.length - maxDisplay;
  
  return (
    <div className={cn('flex items-center gap-0.5', className)}>
      {displayColors.map((color, i) => (
        <EggIcon 
          key={i} 
          color={color} 
          size={size} 
          className="-ml-1 first:ml-0" 
          laidDate={laidDates?.[i]}
          showAgeBorder={showAgeBorders}
        />
      ))}
      {remaining > 0 && (
        <span className="text-xs text-muted-foreground ml-1">+{remaining}</span>
      )}
    </div>
  );
}
