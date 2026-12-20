import React, { useState, useEffect } from 'react';
import { Wifi, WifiOff, RefreshCw } from 'lucide-react';
import { syncPendingMutationsNow } from '../../services/offlineSync';
import { getPendingOfflineMutations } from '../../utils/offlineStorage';
import { useLanguage } from '../../context/LanguageContext';
import { formatTimeOnly } from '../../utils/formatters';

interface ConnectivityBadgeProps {
  cachedTimestamp?: string | null;
  className?: string;
}

export const ConnectivityBadge: React.FC<ConnectivityBadgeProps> = ({
  cachedTimestamp,
  className = ''
}) => {
  const { t, language } = useLanguage();
  const [isOnline, setIsOnline] = useState<boolean>(navigator.onLine);
  const [pendingCount, setPendingCount] = useState<number>(0);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);

  const checkPending = async () => {
    try {
      const items = await getPendingOfflineMutations();
      setPendingCount(items.length);
    } catch {
      setPendingCount(0);
    }
  };

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      checkPending();
    };
    const handleOffline = () => {
      setIsOnline(false);
      checkPending();
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    checkPending();

    const interval = setInterval(checkPending, 5000);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      clearInterval(interval);
    };
  }, []);

  const handleManualSync = async () => {
    if (!navigator.onLine || isSyncing) return;
    setIsSyncing(true);
    try {
      await syncPendingMutationsNow();
      await checkPending();
    } finally {
      setIsSyncing(false);
    }
  };

  return (
    <div className={`inline-flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1.5 rounded-full text-xs font-medium transition-all motion-reduce:transition-none ${
      isOnline
        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
        : 'bg-amber-50 text-amber-700 border border-amber-200'
    } ${className}`}>
      {isOnline ? (
        <span className="flex items-center gap-1.5" title={t('offline.connectivity.online', 'Online')}>
          <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse motion-reduce:animate-none" />
          <Wifi className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
          <span className="hidden sm:inline">{t('offline.connectivity.online', 'Online')}</span>
        </span>
      ) : (
        <span className="flex items-center gap-1.5" title={t('offline.connectivity.offlineMode', 'Offline Mode')}>
          <span className="h-2 w-2 rounded-full bg-amber-500" />
          <WifiOff className="w-3.5 h-3.5 text-amber-600" aria-hidden="true" />
          <span className="hidden sm:inline">{t('offline.connectivity.offlineMode', 'Offline Mode')}</span>
        </span>
      )}

      {cachedTimestamp && !isOnline && (
        <span className="text-[10px] text-amber-600/80 border-l border-amber-300 pl-2">
          {t('offline.connectivity.cachedPrefix', 'Cached:')} {formatTimeOnly(cachedTimestamp, language)}
        </span>
      )}

      {pendingCount > 0 && (
        <span className="flex items-center gap-1 text-[11px] font-semibold bg-amber-200/60 px-2 py-0.5 rounded-full text-amber-900">
          {pendingCount} {t('offline.connectivity.unsyncedSuffix', 'unsynced')}
          {isOnline && (
            <button
              type="button"
              onClick={handleManualSync}
              disabled={isSyncing}
              title={t('offline.connectivity.syncNow', 'Sync now')}
              aria-label={t('offline.connectivity.syncAria', 'Sync pending offline mutations')}
              className="ml-1 p-0.5 hover:bg-amber-300 rounded transition"
            >
              <RefreshCw className={`w-3 h-3 ${isSyncing ? 'animate-spin motion-reduce:animate-none' : ''}`} aria-hidden="true" />
            </button>
          )}
        </span>
      )}
    </div>
  );
};
