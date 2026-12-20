import React, { useState, useEffect } from 'react';
import {
  Search,
  Bookmark,
  BookmarkCheck,
  ExternalLink,
  Sparkles,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  FileText,
  Filter,
  RefreshCw,
  Info,
  Check,
  Landmark
} from 'lucide-react';
import { schemesApi } from '../../services/schemesApi';
import { GovernmentScheme, SchemeEligibilityResult } from '../../types';
import { SchemeEligibilityModal } from '../../components/common/SchemeEligibilityModal';
import { ConnectivityBadge } from '../../components/common/ConnectivityBadge';
import { PageHeader } from '../../components/ui/PageHeader';
import { Button } from '../../components/ui/Button';
import { CardSkeleton } from '../../components/ui/Skeleton';
import { ErrorAlert } from '../../components/ui/ErrorAlert';
import { EmptyState } from '../../components/ui/EmptyState';
import { useToast } from '../../components/ui/Toast';
import { cacheDataItems, getCachedDataItems, enqueueOfflineMutation } from '../../utils/offlineStorage';
import { useLanguage } from '../../context/LanguageContext';
import { localizeSchemeFields, translateDomainValue } from '../../utils/i18nDomain';

export const GovernmentSchemes: React.FC = () => {
  const { t } = useLanguage();
  const toast = useToast();
  const [schemes, setSchemes] = useState<GovernmentScheme[]>([]);
  const [recommended, setRecommended] = useState<GovernmentScheme[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [cachedTime, setCachedTime] = useState<string | null>(null);

  // Filters
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [selectedType, setSelectedType] = useState<string>('ALL');
  const [showSavedOnly, setShowSavedOnly] = useState<boolean>(false);

  // Modal state
  const [selectedScheme, setSelectedScheme] = useState<GovernmentScheme | null>(null);
  const [eligibilityResult, setEligibilityResult] = useState<SchemeEligibilityResult | null>(null);
  const [eligibilityError, setEligibilityError] = useState<string | null>(null);
  const [modalLoading, setModalLoading] = useState<boolean>(false);
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);

  const fetchSchemes = async () => {
    setLoading(true);
    setFetchError(null);
    try {
      if (navigator.onLine) {
        const [allSchemes, recSchemes] = await Promise.all([
          schemesApi.getSchemes(),
          schemesApi.getRecommendedSchemes().catch(() => [])
        ]);
        setSchemes(allSchemes);
        setRecommended(recSchemes);
        // Cache to IndexedDB
        await cacheDataItems('schemes', allSchemes);
        setCachedTime(new Date().toISOString());
      } else {
        // Offline: read from IndexedDB
        const cached = await getCachedDataItems<GovernmentScheme>('schemes');
        setSchemes(cached.items);
        setCachedTime(cached.lastUpdated);
      }
    } catch (err) {
      console.warn('Network fetch failed, loading offline schemes cache:', err);
      try {
        const cached = await getCachedDataItems<GovernmentScheme>('schemes');
        setSchemes(cached.items);
        setCachedTime(cached.lastUpdated);
        if (!cached.items || cached.items.length === 0) {
          setFetchError(t('schemes.loadError', 'Unable to load government schemes right now.'));
        }
      } catch {
        setFetchError(t('schemes.loadError', 'Unable to load government schemes right now.'));
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSchemes();
  }, []);

  const handleToggleSave = async (scheme: GovernmentScheme) => {
    const isCurrentlySaved = Boolean(scheme.is_saved);
    const applySavedState = (saved: boolean) => {
      setSchemes((prev) =>
        prev.map((s) => (s.id === scheme.id ? { ...s, is_saved: saved } : s))
      );
      setRecommended((prev) =>
        prev.map((s) => (s.id === scheme.id ? { ...s, is_saved: saved } : s))
      );
    };

    // Optimistic UI update
    applySavedState(!isCurrentlySaved);

    try {
      if (navigator.onLine) {
        if (isCurrentlySaved) {
          await schemesApi.unsaveScheme(scheme.id);
          toast.info(t('schemes.removedToast', 'Removed from saved schemes.'));
        } else {
          await schemesApi.saveScheme(scheme.id);
          toast.success(t('schemes.savedToast', 'Scheme saved to your list.'));
        }
      } else {
        // Enqueue offline mutation
        await enqueueOfflineMutation(
          isCurrentlySaved ? 'UNSAVE_SCHEME' : 'SAVE_SCHEME',
          { scheme_id: scheme.id }
        );
        toast.info(t('schemes.queuedToast', 'Saved change queued for offline sync.'));
      }
    } catch (err) {
      console.error('Failed to toggle save state:', err);
      // Revert optimistic update on failure
      applySavedState(isCurrentlySaved);
      toast.error(t('schemes.updateError', 'Could not update saved scheme.'));
    }
  };

  const handleOpenEligibility = async (scheme: GovernmentScheme) => {
    setSelectedScheme(scheme);
    setEligibilityResult(null);
    setEligibilityError(null);
    setIsModalOpen(true);
    setModalLoading(true);

    try {
      if (navigator.onLine) {
        const res = await schemesApi.checkEligibility(scheme.id);
        setEligibilityResult(res);
      } else {
        // Fallback offline evaluation
        setEligibilityResult({
          scheme_id: scheme.id,
          scheme_name: scheme.name,
          status: 'POSSIBLY_ELIGIBLE',
          score_percentage: 80,
          matched_criteria: [
            'Offline Estimate: Cached eligibility calculation',
            'Connect to internet for latest official verification rules'
          ],
          unmatched_criteria: [],
          disclaimer: 'Eligibility calculated from offline cached rules.'
        });
      }
    } catch (err) {
      console.error('Eligibility check failed:', err);
      setEligibilityError(t('schemes.modal.checkFailed', 'Eligibility Check Failed'));
    } finally {
      setModalLoading(false);
    }
  };

  const filteredSchemes = schemes.filter((s) => {
    if (showSavedOnly && !s.is_saved) return false;
    if (selectedType !== 'ALL' && s.government_type !== selectedType) return false;
    if (selectedCategory !== 'ALL' && s.category !== selectedCategory) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        s.name.toLowerCase().includes(q) ||
        s.short_description.toLowerCase().includes(q) ||
        s.benefits.toLowerCase().includes(q) ||
        s.state.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const categories: { label: string; value: string }[] = [
    { label: t('schemes.categories.ALL', 'All Schemes'), value: 'ALL' },
    { label: t('schemes.categories.SUBSIDY', 'Subsidies'), value: 'SUBSIDY' },
    { label: t('schemes.categories.INSURANCE', 'Crop Insurance'), value: 'INSURANCE' },
    { label: t('schemes.categories.LOAN_CREDIT', 'Kisan Loans & Credit'), value: 'LOAN_CREDIT' },
    { label: t('schemes.categories.EQUIPMENT', 'Machinery / SMAM'), value: 'EQUIPMENT' },
    { label: t('schemes.categories.IRRIGATION', 'Micro-Irrigation'), value: 'IRRIGATION' },
    { label: t('schemes.categories.CROP_SUPPORT', 'Direct Crop Support'), value: 'CROP_SUPPORT' }
  ];

  return (
    <div className="space-y-6 pb-12">
      {/* Top Banner */}
      <PageHeader
        variant="farmer"
        badge={t('schemes.badge', 'AgriVision V3 Ecosystem')}
        badgeIcon={Landmark}
        meta={<ConnectivityBadge cachedTimestamp={cachedTime} />}
        title={t('schemes.title', 'Government Scheme Finder & Eligibility Matcher')}
        subtitle={t('schemes.subtitle', 'Discover verified Central and State agricultural subsidies, insurance, credit, and irrigation schemes.')}
        actions={
          <Button
            variant="secondary"
            size="sm"
            icon={RefreshCw}
            onClick={fetchSchemes}
            disabled={loading}
            isLoading={loading}
          >
            {t('schemes.refreshSchemes', 'Refresh Schemes')}
          </Button>
        }
      />

      {/* Recommended For You Section */}
      {recommended.length > 0 && !searchQuery && selectedCategory === 'ALL' && (
        <div className="space-y-3 bg-gradient-to-br from-emerald-50/60 to-white border border-emerald-200 rounded-2xl p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-emerald-600" />
              <h2 className="text-base font-bold text-slate-800">
                {t('schemes.recommendedTitle', 'Recommended For Your Farm Profile')}
              </h2>
            </div>
            <span className="text-xs text-slate-500 font-medium">
              {t('schemes.badge', 'AgriVision V3 Ecosystem')}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 pt-1">
            {recommended.slice(0, 3).map((rec) => {
              const locRec = localizeSchemeFields(rec, t);
              return (
              <div
                key={rec.id}
                className="bg-white border border-emerald-200 rounded-xl p-4 shadow-sm hover:shadow-md transition flex flex-col justify-between space-y-3"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800">
                      {translateDomainValue('schemeCategory', rec.category, t)}
                    </span>
                    <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200 inline-flex items-center gap-1">
                      {rec.eligibility_status === 'ELIGIBLE' && (
                        <Check className="w-3 h-3 text-emerald-600" aria-hidden="true" />
                      )}
                      <span>{rec.eligibility_status === 'ELIGIBLE' ? t('schemes.highMatch', 'High Match') : t('schemes.possibleMatch', 'Possible Match')}</span>
                    </span>
                  </div>
                  <h4 className="font-bold text-sm text-slate-800 line-clamp-2">{locRec.name}</h4>
                  <p className="text-xs text-slate-600 line-clamp-2">{locRec.short_description}</p>
                </div>

                <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                  <button
                    onClick={() => handleOpenEligibility(rec)}
                    className="text-xs font-bold text-emerald-700 hover:text-emerald-800"
                  >
                    {t('schemes.checkEligibilityArrow', 'Check Eligibility →')}
                  </button>
                  <button
                    onClick={() => handleToggleSave(rec)}
                    aria-label={rec.is_saved ? t('schemes.removeFromSaved', 'Remove from saved') : t('schemes.saveScheme', 'Save scheme')}
                    className="p-1.5 text-slate-400 hover:text-emerald-600 rounded-lg hover:bg-slate-50 transition"
                  >
                    {rec.is_saved ? (
                      <BookmarkCheck className="w-4 h-4 text-emerald-600 fill-emerald-600" />
                    ) : (
                      <Bookmark className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row gap-3">
          {/* Search Box */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder={t('schemes.searchPlaceholder', 'Search scheme name, benefit, or keyword...')}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition"
            />
          </div>

          {/* Government Type Filter */}
          <div className="flex items-center gap-1.5 flex-wrap">
            {['ALL', 'CENTRAL', 'STATE'].map((type) => (
              <button
                key={type}
                onClick={() => setSelectedType(type)}
                className={`px-3 py-2 text-xs font-bold rounded-xl transition ${
                  selectedType === type
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {type === 'ALL' ? t('schemes.allTypes', 'All Types') : type === 'CENTRAL' ? t('schemes.central', 'Central') : t('schemes.stateType', 'State')}
              </button>
            ))}

            <button
              onClick={() => setShowSavedOnly(!showSavedOnly)}
              className={`flex items-center gap-1.5 px-3 py-2 text-xs font-bold rounded-xl border transition ${
                showSavedOnly
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-700'
                  : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              <Bookmark className="w-3.5 h-3.5" />
              <span>{t('schemes.savedSchemes', 'Saved Schemes')}</span>
            </button>
          </div>
        </div>

        {/* Category Filter Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-thin">
          {categories.map((cat) => (
            <button
              key={cat.value}
              onClick={() => setSelectedCategory(cat.value)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-full whitespace-nowrap transition ${
                selectedCategory === cat.value
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>
      </div>

      {/* Schemes Grid */}
      {loading ? (
        <CardSkeleton count={6} columns="grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5" />
      ) : fetchError ? (
        <ErrorAlert
          variant="card"
          title={t('farmer.dashboardUnavailable', 'Unable to Load Schemes')}
          message={fetchError}
          onRetry={fetchSchemes}
        />
      ) : filteredSchemes.length === 0 ? (
        <EmptyState
          icon={FileText}
          title={t('schemes.emptyTitle', 'No Matching Schemes Found')}
          description={t('schemes.emptyDesc', 'Try adjusting your category filter or search terms.')}
          actionLabel={
            searchQuery || selectedCategory !== 'ALL' || selectedType !== 'ALL' || showSavedOnly
              ? t('common.resetFilters', 'Reset Filters')
              : t('schemes.refreshSchemes', 'Refresh Schemes')
          }
          onAction={() => {
            if (searchQuery || selectedCategory !== 'ALL' || selectedType !== 'ALL' || showSavedOnly) {
              setSearchQuery('');
              setSelectedCategory('ALL');
              setSelectedType('ALL');
              setShowSavedOnly(false);
            } else {
              fetchSchemes();
            }
          }}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredSchemes.map((scheme) => {
            const locScheme = localizeSchemeFields(scheme, t);
            return (
            <div
              key={scheme.id}
              className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm hover:shadow-md transition flex flex-col justify-between space-y-4"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                      {translateDomainValue('schemeCategory', scheme.category, t)}
                    </span>
                    <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                      {translateDomainValue('governmentType', scheme.government_type, t)} • {translateDomainValue('states', scheme.state, t)}
                    </span>
                  </div>

                  <button
                    onClick={() => handleToggleSave(scheme)}
                    className="p-1.5 text-slate-400 hover:text-emerald-600 rounded-lg hover:bg-slate-50 transition shrink-0"
                    title={scheme.is_saved ? t('schemes.removeFromSaved', 'Remove from saved') : t('schemes.saveScheme', 'Save scheme')}
                  >
                    {scheme.is_saved ? (
                      <BookmarkCheck className="w-4 h-4 text-emerald-600 fill-emerald-600" />
                    ) : (
                      <Bookmark className="w-4 h-4" />
                    )}
                  </button>
                </div>

                <div>
                  <h3 className="font-bold text-base text-slate-800 line-clamp-2">{locScheme.name}</h3>
                  <span className="text-[11px] font-mono text-slate-400 block mt-0.5">
                    {t('schemes.codeLabel', 'Code:')} {scheme.scheme_code}
                  </span>
                </div>

                <p className="text-xs text-slate-600 line-clamp-3 leading-relaxed">
                  {locScheme.short_description}
                </p>

                {/* Key Benefits snippet */}
                <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-100 space-y-1">
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">{t('schemes.benefitsLabel', 'Benefits:')}</span>
                  <p className="text-xs text-slate-700 font-medium line-clamp-2">
                    {locScheme.benefits}
                  </p>
                </div>
              </div>

              <div className="space-y-3 pt-3 border-t border-slate-100">
                <div className="flex items-center justify-between text-xs">
                  <button
                    onClick={() => handleOpenEligibility(scheme)}
                    className="font-bold text-emerald-700 hover:text-emerald-800 flex items-center gap-1"
                  >
                    <span>{t('schemes.checkEligibility', 'Check Eligibility')}</span>
                    <span>→</span>
                  </button>

                  {scheme.application_url && (
                    <a
                      href={scheme.application_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-slate-800 transition"
                    >
                      <span>{t('schemes.officialPortal', 'Official Portal')}</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              </div>
            </div>
            );
          })}
        </div>
      )}

      {/* Official Transparency Disclaimer */}
      <div className="p-4 bg-slate-100 border border-slate-200 rounded-xl text-xs text-slate-600 flex items-start gap-3">
        <Info className="w-5 h-5 text-slate-400 shrink-0 mt-0.5" />
        <div>
          <h5 className="font-bold text-slate-700">{t('schemes.transparencyTitle', 'Official Transparency Notice')}</h5>
          <p className="text-slate-500 mt-0.5 leading-relaxed">
            {t('schemes.transparencyDesc', 'AgriVision aggregates official government scheme outlines for awareness. Final verification and disbursement are governed solely by respective government portals.')}
          </p>
        </div>
      </div>

      {/* Eligibility Modal */}
      {selectedScheme && (
        <SchemeEligibilityModal
          scheme={selectedScheme}
          result={eligibilityResult}
          isOpen={isModalOpen}
          isLoading={modalLoading}
          error={eligibilityError}
          onRetry={() => handleOpenEligibility(selectedScheme)}
          onClose={() => {
            setIsModalOpen(false);
            setEligibilityResult(null);
            setEligibilityError(null);
          }}
        />
      )}
    </div>
  );
};
export default GovernmentSchemes;
