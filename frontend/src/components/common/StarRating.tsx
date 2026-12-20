import React from 'react';
import { Star } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';

interface StarRatingProps {
  value: number; // 0 to 5
  onChange?: (val: number) => void;
  maxStars?: number;
  size?: 'sm' | 'md' | 'lg';
  readOnly?: boolean;
  showScore?: boolean;
  className?: string;
}

export const StarRating: React.FC<StarRatingProps> = ({
  value,
  onChange,
  maxStars = 5,
  size = 'md',
  readOnly = false,
  showScore = false,
  className = ''
}) => {
  const { t } = useLanguage();
  const sizeClasses = {
    sm: 'w-3.5 h-3.5',
    md: 'w-4 h-4',
    lg: 'w-6 h-6'
  };

  return (
    <div
      className={`inline-flex items-center gap-1 ${className}`}
      role={readOnly ? 'img' : 'group'}
      aria-label={
        readOnly
          ? t('ui.rating.ratedAria', 'Rated {rating} out of {max} stars', { rating: Number(value).toFixed(1), max: maxStars })
          : t('ui.rating.selectorAria', 'Star rating selector')
      }
    >
      {Array.from({ length: maxStars }).map((_, idx) => {
        const starNumber = idx + 1;
        const isFilled = starNumber <= Math.round(value);
        const starIcon = (
          <Star
            aria-hidden="true"
            className={`${sizeClasses[size]} ${
              isFilled ? 'fill-amber-400 text-amber-400' : 'fill-slate-100 text-slate-300'
            }`}
          />
        );

        if (readOnly) {
          return (
            <span key={idx} className="p-0.5 inline-flex">
              {starIcon}
            </span>
          );
        }

        return (
          <button
            type="button"
            key={idx}
            aria-label={t('ui.rating.rateAria', 'Rate {value} out of {max} stars', { value: starNumber, max: maxStars })}
            aria-pressed={starNumber === Math.round(value)}
            onClick={() => onChange && onChange(starNumber)}
            className="cursor-pointer hover:scale-110 transition-transform motion-reduce:transition-none motion-reduce:hover:scale-100 p-0.5 rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
          >
            {starIcon}
          </button>
        );
      })}

      {showScore && (
        <span className="ml-1 text-sm font-semibold text-slate-700">
          {Number(value).toFixed(1)}
        </span>
      )}
    </div>
  );
};
