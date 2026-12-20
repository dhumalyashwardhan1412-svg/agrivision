import React, { useEffect, useState } from 'react';
import clsx from 'clsx';
import { Inbox } from 'lucide-react';
import { TableSkeleton } from './Skeleton';
import { EmptyState } from './EmptyState';
import { ErrorAlert } from './ErrorAlert';
import { useLanguage } from '../../context/LanguageContext';

export interface DataTableColumn<T> {
  key: string;
  header: string;
  align?: 'left' | 'right' | 'center';
  className?: string;
  headerClassName?: string;
  hideOnMobile?: boolean;
  render: (row: T) => React.ReactNode;
}

interface DataTableProps<T> {
  columns: DataTableColumn<T>[];
  data: T[];
  keyExtractor: (row: T, index: number) => string | number;
  isLoading?: boolean;
  skeletonRows?: number;
  error?: string | null;
  onRetry?: () => void;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyActionLabel?: string;
  onEmptyAction?: () => void;
  onRowClick?: (row: T) => void;
  renderMobileCard?: (row: T) => React.ReactNode;
  className?: string;
}

export function DataTable<T>({
  columns,
  data,
  keyExtractor,
  isLoading = false,
  skeletonRows = 5,
  error = null,
  onRetry,
  emptyTitle,
  emptyDescription,
  emptyActionLabel,
  onEmptyAction,
  onRowClick,
  renderMobileCard,
  className,
}: DataTableProps<T>) {
  const { t } = useLanguage();
  const [isDesktop, setIsDesktop] = useState<boolean>(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(min-width: 768px)').matches
      : true
  );

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(min-width: 768px)');
    const onChange = (e: MediaQueryListEvent) => setIsDesktop(e.matches);
    setIsDesktop(mq.matches);
    if (mq.addEventListener) {
      mq.addEventListener('change', onChange);
      return () => mq.removeEventListener('change', onChange);
    }
    mq.addListener(onChange);
    return () => mq.removeListener(onChange);
  }, []);

  if (isLoading) {
    return <TableSkeleton rows={skeletonRows} cols={Math.min(columns.length, 6)} className={className} />;
  }

  if (error) {
    return <ErrorAlert variant="card" message={error} onRetry={onRetry} className={className} />;
  }

  if (data.length === 0) {
    return (
      <EmptyState
        icon={Inbox}
        title={emptyTitle || t('ui.noRecordsFound', 'No Records Found')}
        description={emptyDescription || t('ui.adjustSearchFilter', 'Try adjusting your search or filter settings.')}
        actionLabel={emptyActionLabel}
        onAction={onEmptyAction}
        className={className}
      />
    );
  }

  const alignClass = (align?: 'left' | 'right' | 'center') =>
    align === 'right' ? 'text-right' : align === 'center' ? 'text-center' : 'text-left';

  return (
    <div className={clsx('bg-white border border-slate-200/80 rounded-2xl shadow-sm overflow-hidden', className)}>
      {!isDesktop ? (
        /* Responsive Mobile Stacked View */
        <div className="divide-y divide-slate-100">
          {data.map((row, idx) => (
            <div
              key={keyExtractor(row, idx)}
              onClick={onRowClick ? () => onRowClick(row) : undefined}
              className={clsx('p-4 space-y-2.5', onRowClick && 'cursor-pointer hover:bg-slate-50/80')}
            >
              {renderMobileCard ? (
                renderMobileCard(row)
              ) : (
                columns
                  .filter((c) => !c.hideOnMobile)
                  .map((col) => (
                    <div key={col.key} className="flex items-start justify-between gap-3 text-xs">
                      <span className="font-semibold text-slate-500 shrink-0">{col.header}</span>
                      <div className="text-right text-slate-800 min-w-0 break-words">{col.render(row)}</div>
                    </div>
                  ))
              )}
            </div>
          ))}
        </div>
      ) : (
        /* Tablet & Desktop Table */
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-500 font-bold border-b border-slate-100 uppercase text-[10px]">
              <tr>
                {columns.map((col) => (
                  <th key={col.key} className={clsx('py-3 px-4 whitespace-nowrap', alignClass(col.align), col.headerClassName)}>
                    {col.header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
              {data.map((row, idx) => (
                <tr
                  key={keyExtractor(row, idx)}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                  className={clsx('dashboard-table-row', onRowClick && 'cursor-pointer')}
                >
                  {columns.map((col) => (
                    <td key={col.key} className={clsx('py-3 px-4', alignClass(col.align), col.className)}>
                      {col.render(row)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
