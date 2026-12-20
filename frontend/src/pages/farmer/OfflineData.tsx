import React, { useState, useEffect } from 'react';
import {
  Download,
  Database,
  Wifi,
  WifiOff,
  RefreshCw,
  CheckCircle2,
  Clock,
  FileText,
  TrendingUp,
  BookOpen,
  Send
} from 'lucide-react';
import { ConnectivityBadge } from '../../components/common/ConnectivityBadge';
import { PageHeader } from '../../components/ui/PageHeader';
import { Button } from '../../components/ui/Button';
import { Tabs } from '../../components/ui/Tabs';
import {
  cacheDataItems,
  getCachedDataItems,
  getPendingOfflineMutations,
  OfflineMutationQueueItem
} from '../../utils/offlineStorage';
import { syncPendingMutationsNow } from '../../services/offlineSync';
import { schemesApi } from '../../services/schemesApi';
import { marketApi } from '../../services/marketApi';
import { cropApi } from '../../services/cropApi';
import { GovernmentScheme } from '../../types';
import { useToast } from '../../components/ui/Toast';
import { useLanguage } from '../../context/LanguageContext';
import { formatDate, formatTimeOnly } from '../../utils/formatters';
import {
  localizeSchemeFields,
  translateCropName,
  translateDomainValue,
} from '../../utils/i18nDomain';

export const OfflineData: React.FC = () => {
  const { t, language } = useLanguage();
  const toast = useToast();
  const [isOnline, setIsOnline] = useState<boolean>(navigator.onLine);
  const [downloading, setDownloading] = useState<boolean>(false);
  const [downloadSuccess, setDownloadSuccess] = useState<string | null>(null);

  // Cached states
  const [cachedSchemes, setCachedSchemes] = useState<GovernmentScheme[]>([]);
  const [schemesTime, setSchemesTime] = useState<string | null>(null);

  const [cachedPrices, setCachedPrices] = useState<any[]>([]);
  const [pricesTime, setPricesTime] = useState<string | null>(null);

  const [cachedGuides, setCachedGuides] = useState<any[]>([]);
  const [guidesTime, setGuidesTime] = useState<string | null>(null);

  const [pendingQueue, setPendingQueue] = useState<OfflineMutationQueueItem[]>([]);
  const [activeTab, setActiveTab] = useState<'SCHEMES' | 'PRICES' | 'GUIDES' | 'QUEUE'>('SCHEMES');
  const [syncing, setSyncing] = useState<boolean>(false);

  const loadOfflineData = async () => {
    const [sData, pData, gData, qData] = await Promise.all([
      getCachedDataItems<GovernmentScheme>('schemes'),
      getCachedDataItems<any>('mandi_prices'),
      getCachedDataItems<any>('guides'),
      getPendingOfflineMutations()
    ]);

    setCachedSchemes(sData.items);
    setSchemesTime(sData.lastUpdated);

    setCachedPrices(pData.items);
    setPricesTime(pData.lastUpdated);

    setCachedGuides(gData.items);
    setGuidesTime(gData.lastUpdated);

    setPendingQueue(qData);
  };

  useEffect(() => {
    loadOfflineData();

    const handleStatus = () => setIsOnline(navigator.onLine);
    window.addEventListener('online', handleStatus);
    window.addEventListener('offline', handleStatus);

    return () => {
      window.removeEventListener('online', handleStatus);
      window.removeEventListener('offline', handleStatus);
    };
  }, []);

  const handleDownloadAll = async () => {
    if (!navigator.onLine) {
      toast.warning('You need an active internet connection to download data for offline use.');
      return;
    }
    setDownloading(true);
    setDownloadSuccess(null);

    try {
      // 1. Fetch & Cache Schemes
      const schemes = await schemesApi.getSchemes();
      await cacheDataItems('schemes', schemes);

      // 2. Fetch & Cache Mandi Prices
      const prices = await marketApi.getPrices({}).catch(() => []);
      if (prices && prices.length > 0) {
        await cacheDataItems('mandi_prices', prices);
      }

      // 3. Fetch & Cache Crops
      const crops = await cropApi.getCrops().catch(() => []);
      if (crops && crops.length > 0) {
        await cacheDataItems('guides', crops);
      }

      await loadOfflineData();
      setDownloadSuccess(t('offline.cachedSuccess', 'Essential agricultural datasets cached for offline access.'));
      toast.success(t('offline.cachedSuccess', 'Essential agricultural datasets cached for offline access.'));
      setTimeout(() => setDownloadSuccess(null), 4000);
    } catch (err) {
      console.error('Download offline data failed:', err);
      toast.error(t('offline.downloadError', 'Failed to cache offline datasets.'));
    } finally {
      setDownloading(false);
    }
  };

  const handleManualSync = async () => {
    if (!navigator.onLine) {
      toast.warning('Connect to internet to sync offline changes.');
      return;
    }
    setSyncing(true);
    try {
      const res = await syncPendingMutationsNow();
      toast.success(`${res.synced} ${t('offline.syncDoneToast', 'Pending offline mutations synchronized.')}`);
      await loadOfflineData();
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Top Banner */}
      <PageHeader
        variant="farmer"
        badge={t('offline.badge', 'PWA Offline Engine')}
        badgeIcon={Database}
        meta={<ConnectivityBadge />}
        title={t('offline.title', 'Offline & Low-Internet Data Center')}
        subtitle={t('offline.subtitle', 'Download essential schemes, mandi rates, and crop guides for reliable field access even without connectivity.')}
        actions={
          <Button
            variant="secondary"
            size="sm"
            icon={Download}
            onClick={handleDownloadAll}
            disabled={downloading || !isOnline}
            isLoading={downloading}
          >
            {downloading ? t('offline.downloading', 'Downloading...') : t('offline.downloadBtn', 'Download for Offline Use')}
          </Button>
        }
      />

      {downloadSuccess && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs font-semibold flex items-center gap-2 animate-in fade-in">
          <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
          <span>{downloadSuccess}</span>
        </div>
      )}

      {/* Storage Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm space-y-1">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-xs font-bold uppercase">{t('offline.cachedSchemes', 'Cached Schemes')}</span>
            <FileText className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-black text-slate-800">{cachedSchemes.length}</div>
          <p className="text-[11px] text-slate-500">
            {schemesTime ? t('offline.updatedAt', 'Updated {time}', { time: formatTimeOnly(schemesTime, language) }) : t('offline.notCached', 'Not cached')}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm space-y-1">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-xs font-bold uppercase">{t('offline.mandiPrices', 'Mandi Prices')}</span>
            <TrendingUp className="w-4 h-4 text-blue-600" />
          </div>
          <div className="text-2xl font-black text-slate-800">{cachedPrices.length}</div>
          <p className="text-[11px] text-slate-500">
            {pricesTime ? t('offline.updatedAt', 'Updated {time}', { time: formatTimeOnly(pricesTime, language) }) : t('offline.notCached', 'Not cached')}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm space-y-1">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-xs font-bold uppercase">{t('offline.cropsGuides', 'Crops & Guides')}</span>
            <BookOpen className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-2xl font-black text-slate-800">{cachedGuides.length}</div>
          <p className="text-[11px] text-slate-500">
            {guidesTime ? t('offline.updatedAt', 'Updated {time}', { time: formatDate(guidesTime, language) }) : t('offline.notCached', 'Not cached')}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm space-y-1">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-xs font-bold uppercase">{t('offline.pendingSync', 'Pending Sync Queue')}</span>
            <RefreshCw className={`w-4 h-4 ${pendingQueue.length > 0 ? 'text-amber-500' : 'text-slate-400'}`} />
          </div>
          <div className="text-2xl font-black text-slate-800">{pendingQueue.length}</div>
          <p className="text-[11px] text-slate-500">
            {pendingQueue.length > 0 ? t('offline.awaitingConnection', 'Awaiting Connection') : t('offline.syncDoneToast', 'All changes synchronized')}
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <Tabs
            tabs={[
              { id: 'SCHEMES', label: t('offline.tabSchemes', 'Government Schemes'), badge: cachedSchemes.length, icon: FileText },
              { id: 'PRICES', label: t('offline.tabMandi', 'Mandi Prices'), badge: cachedPrices.length, icon: TrendingUp },
              { id: 'GUIDES', label: t('offline.tabGuides', 'Farming Guides'), badge: cachedGuides.length, icon: BookOpen },
              { id: 'QUEUE', label: t('offline.tabSyncQueue', 'Sync Queue'), badge: pendingQueue.length, icon: Send },
            ]}
            activeTab={activeTab}
            onChange={(id) => setActiveTab(id as any)}
          />

          {activeTab === 'QUEUE' && pendingQueue.length > 0 && (
            <Button
              size="sm"
              variant="primary"
              icon={RefreshCw}
              onClick={handleManualSync}
              disabled={syncing || !isOnline}
              isLoading={syncing}
            >
              {t('offline.syncAllNow', 'Sync All Now')}
            </Button>
          )}
        </div>

        {/* Tab 1: Schemes */}
        {activeTab === 'SCHEMES' && (
          <div className="space-y-3">
            {cachedSchemes.length === 0 ? (
              <div className="text-center py-10 text-slate-500 text-xs">
                {t('offline.emptyDesc', 'Click Download for Offline Use while online to store data for field use.')}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {cachedSchemes.map((s) => {
                  const locS = localizeSchemeFields(s, t);
                  return (
                  <div
                    key={s.id}
                    className="p-4 rounded-xl border border-slate-200 bg-slate-50/60 space-y-2 relative"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800">
                        {translateDomainValue('schemeCategory', s.category, t)}
                      </span>
                      <span className="text-[10px] font-semibold text-slate-500 bg-white border border-slate-200 px-2 py-0.5 rounded-full">
                        {t('offline.cachedDataBadge', 'Cached Data')} • {schemesTime ? formatDate(schemesTime, language) : ''}
                      </span>
                    </div>

                    <h4 className="font-bold text-sm text-slate-800">{locS.name}</h4>
                    <p className="text-xs text-slate-600 line-clamp-2">{locS.short_description}</p>
                    <p className="text-xs text-emerald-800 font-medium pt-1 border-t border-slate-200/60">
                      {t('offline.benefitsLabel', 'Benefits:')} {locS.benefits}
                    </p>
                  </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Tab 2: Prices */}
        {activeTab === 'PRICES' && (
          <div className="space-y-3">
            <div className="p-3 bg-amber-50 border border-amber-200 text-amber-900 rounded-xl text-xs font-medium flex items-center gap-2">
              <Clock className="w-4 h-4 text-amber-600 shrink-0" />
              <span>
                <strong>{t('offline.mandiPrices', 'Mandi Prices')}:</strong> {pricesTime ? formatDate(pricesTime, language) : ''}
              </span>
            </div>

            {cachedPrices.length === 0 ? (
              <div className="text-center py-10 text-slate-500 text-xs">
                {t('offline.emptyDesc', 'Click Download for Offline Use while online to store data for field use.')}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                {cachedPrices.map((p, idx) => (
                  <div key={idx} className="p-3 bg-white border border-slate-200 rounded-xl space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-sm text-slate-800">{translateCropName(p.commodity || p.crop_name, t)}</span>
                      <span className="text-[10px] uppercase font-bold text-slate-400">{t('offline.cachedDataBadge', 'Cached Data')}</span>
                    </div>
                    <div className="text-xs text-slate-500">{p.market_name || p.district}, {translateDomainValue('states', p.state, t)}</div>
                    <div className="text-base font-black text-emerald-700">
                      ₹{p.modal_price_per_quintal ?? p.modal_price ?? p.current_price ?? 0}/{t('common.quintal', 'Quintal')}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Tab 3: Guides */}
        {activeTab === 'GUIDES' && (
          <div className="space-y-3">
            {cachedGuides.length === 0 ? (
              <div className="text-center py-10 text-slate-500 text-xs">
                {t('offline.emptyDesc', 'Click Download for Offline Use while online to store data for field use.')}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {cachedGuides.map((g, idx) => (
                  <div key={idx} className="p-4 rounded-xl border border-slate-200 bg-white space-y-2">
                    <div className="flex items-center justify-between">
                      <h4 className="font-bold text-base text-slate-800">{translateCropName(g.name, t)}</h4>
                      <span className="text-xs font-semibold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800">
                        {translateDomainValue('category', g.category, t)}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 line-clamp-2">{g.description}</p>
                    <div className="flex items-center gap-4 text-xs text-slate-500 pt-2 border-t border-slate-100">
                      <span>{t('offline.seasonLabel', 'Season:')} {translateDomainValue('season', g.season || 'Kharif / Rabi', t)}</span>
                      <span>{t('offline.waterLabel', 'Water:')} {translateDomainValue('waterNeed', g.water_requirement || 'Medium', t)}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Tab 4: Queue */}
        {activeTab === 'QUEUE' && (
          <div className="space-y-3">
            {pendingQueue.length === 0 ? (
              <div className="text-center py-10 text-slate-500 text-xs space-y-1">
                <CheckCircle2 className="w-8 h-8 mx-auto text-emerald-500" />
                <p className="font-bold text-slate-700">{t('offline.emptyTitle', 'No Cached Offline Data Here')}</p>
                <p>{t('offline.syncDoneToast', 'Pending offline mutations synchronized.')}</p>
              </div>
            ) : (
              <div className="space-y-2">
                {pendingQueue.map((item) => (
                  <div
                    key={item.client_item_id}
                    className="p-3 rounded-xl border border-amber-200 bg-amber-50/50 flex items-center justify-between gap-3 text-xs"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-800">{item.sync_type}</span>
                        <span className="font-mono text-[10px] text-slate-400">{item.client_item_id}</span>
                      </div>
                      <span className="text-[11px] text-slate-500">
                        {t('offline.queuedLabel', 'Queued:')} {formatTimeOnly(item.created_offline_at, language)}
                      </span>
                    </div>

                    <span className="px-2 py-0.5 rounded-full bg-amber-200/70 text-amber-900 text-[10px] font-bold">
                      {t('offline.awaitingConnection', 'Awaiting Connection')}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
export default OfflineData;
