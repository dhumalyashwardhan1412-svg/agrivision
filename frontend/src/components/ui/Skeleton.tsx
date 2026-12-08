import React from 'react';
import clsx from 'clsx';

interface SkeletonProps extends React.HTMLAttributes<HTMLDivElement> {
  rounded?: 'md' | 'lg' | 'xl' | '2xl' | 'full';
}

export const Skeleton: React.FC<SkeletonProps> = ({
  className,
  rounded = 'xl',
  ...props
}) => {
  const radii = {
    md: 'rounded-md',
    lg: 'rounded-lg',
    xl: 'rounded-xl',
    '2xl': 'rounded-2xl',
    full: 'rounded-full',
  };

  return (
    <div
      aria-hidden="true"
      className={clsx(
        'bg-slate-200/80 animate-pulse motion-reduce:animate-none',
        radii[rounded],
        className
      )}
      {...props}
    />
  );
};

export const SkeletonText: React.FC<{ lines?: number; className?: string }> = ({
  lines = 3,
  className,
}) => (
  <div aria-hidden="true" className={clsx('space-y-2', className)}>
    {Array.from({ length: lines }).map((_, idx) => (
      <Skeleton
        key={idx}
        rounded="md"
        className={clsx('h-3.5', idx === lines - 1 ? 'w-3/4' : 'w-full')}
      />
    ))}
  </div>
);

export const StatCardSkeleton: React.FC<{ count?: number; className?: string }> = ({
  count = 4,
  className,
}) => (
  <div aria-hidden="true" className={clsx('grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4', className)}>
    {Array.from({ length: count }).map((_, idx) => (
      <div
        key={idx}
        className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-sm flex items-start justify-between gap-3"
      >
        <div className="space-y-2.5 flex-1">
          <Skeleton className="h-3 w-24" rounded="md" />
          <Skeleton className="h-7 w-28" rounded="lg" />
          <Skeleton className="h-3 w-32" rounded="md" />
        </div>
        <Skeleton className="w-11 h-11 shrink-0" rounded="xl" />
      </div>
    ))}
  </div>
);

export const CardSkeleton: React.FC<{ count?: number; columns?: string; className?: string }> = ({
  count = 3,
  columns = 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5',
  className,
}) => (
  <div aria-hidden="true" className={clsx('grid', columns, className)}>
    {Array.from({ length: count }).map((_, idx) => (
      <div
        key={idx}
        className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-sm space-y-4"
      >
        <div className="flex items-center justify-between gap-3">
          <Skeleton className="h-5 w-36" rounded="lg" />
          <Skeleton className="h-5 w-16" rounded="full" />
        </div>
        <SkeletonText lines={3} />
        <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
          <Skeleton className="h-6 w-20" rounded="lg" />
          <Skeleton className="h-8 w-24" rounded="xl" />
        </div>
      </div>
    ))}
  </div>
);

export const TableSkeleton: React.FC<{ rows?: number; cols?: number; className?: string }> = ({
  rows = 5,
  cols = 5,
  className,
}) => (
  <div
    aria-hidden="true"
    className={clsx('bg-white border border-slate-200/80 rounded-2xl overflow-hidden shadow-sm', className)}
  >
    <div className="p-4 border-b border-slate-100 bg-slate-50/70 grid gap-4" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
      {Array.from({ length: cols }).map((_, i) => (
        <Skeleton key={i} className="h-3.5 w-3/4" rounded="md" />
      ))}
    </div>
    <div className="divide-y divide-slate-100">
      {Array.from({ length: rows }).map((_, rIdx) => (
        <div
          key={rIdx}
          className="p-4 grid gap-4 items-center"
          style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
        >
          {Array.from({ length: cols }).map((_, cIdx) => (
            <Skeleton
              key={cIdx}
              className={clsx('h-4', cIdx === 0 ? 'w-4/5' : 'w-2/3')}
              rounded="md"
            />
          ))}
        </div>
      ))}
    </div>
  </div>
);
