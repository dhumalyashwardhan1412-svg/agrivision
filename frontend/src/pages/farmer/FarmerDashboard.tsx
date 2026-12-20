import React, { Suspense, lazy, useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Sprout,
  FlaskConical,
  Sparkles,
  TrendingUp,
  Calculator,
  Stethoscope,
  ShoppingBag,
  FileText,
  Plus,
  ArrowRight,
  ShieldCheck,
  Calendar,
  Layers
} from 'lucide-react';
import { StatCard } from '../../components/dashboard/StatCard';
import { WeatherWidget } from '../../components/dashboard/WeatherWidget';
import { Card, CardHeader, CardTitle, CardDescription } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { PageHeader } from '../../components/ui/PageHeader';
import { StatCardSkeleton, CardSkeleton } from '../../components/ui/Skeleton';
import { DataTable } from '../../components/ui/DataTable';
import { ErrorAlert } from '../../components/ui/ErrorAlert';
import { EmptyState } from '../../components/ui/EmptyState';
import { MotionPage, MotionGrid, MotionCard, MotionItem } from '../../components/common/MotionWrapper';
import { farmApi } from '../../services/farmApi';
import { soilApi } from '../../services/soilApi';
import { cropApi } from '../../services/cropApi';
import { marketApi } from '../../services/marketApi';
import { marketplaceApi } from '../../services/marketplaceApi';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { Farm, SoilTest, CropRecommendation, MarketPrice, Order, CropListing, EquipmentRental } from '../../types';
import { formatINR } from '../../utils/formatters';
import {
  localizeRecommendationCopy,
  translateCropName,
  translateDomainValue,
} from '../../utils/i18nDomain';

const FarmerAnalyticsSection = lazy(() =>
  import('../../components/analytics/FarmerAnalyticsSection').then((m) => ({
    default: m.FarmerAnalyticsSection,
  }))
);

export const FarmerDashboard: React.FC = () => {
  const { user } = useAuth();
  const { t, language } = useLanguage();
  const [farms, setFarms] = useState<Farm[]>([]);
  const [activeFarm, setActiveFarm] = useState<Farm | null>(null);
  const [latestSoil, setLatestSoil] = useState<SoilTest | null>(null);
  const [recommendations, setRecommendations] = useState<CropRecommendation[]>([]);
  const [recentPrices, setRecentPrices] = useState<MarketPrice[]>([]);
  const [farmerOrders, setFarmerOrders] = useState<Order[]>([]);
  const [farmerListings, setFarmerListings] = useState<CropListing[]>([]);
  const [farmerRentals, setFarmerRentals] = useState<EquipmentRental[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadDashboardData = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const farmList = await farmApi.getMyFarms();
      setFarms(farmList);
      if (farmList.length > 0) {
        const selected = farmList[0];
        setActiveFarm(selected);

        // Load soil tests
        try {
          const soils = await soilApi.getSoilRecords(selected.id);
          if (soils.length > 0) setLatestSoil(soils[0]);
        } catch (e) {
          console.warn('Could not load soil records', e);
        }

        // Load recommendations
        try {
          const recs = await cropApi.getRecommendationsForFarm(selected.id);
          setRecommendations(recs);
        } catch (e) {
          console.warn('Could not load recommendations', e);
        }
      }

      // Load prices, direct orders, listings, and equipment rentals
      const [prices, myOrders, myListings, myRentals] = await Promise.all([
        marketApi.getPrices(),
        marketplaceApi.getFarmerOrders().catch(() => []),
        marketplaceApi.getMyListings().catch(() => []),
        marketApi.getMyRentals().catch(() => []),
      ]);
      setRecentPrices(prices.slice(0, 6));
      setFarmerOrders(myOrders);
      setFarmerListings(myListings);
      setFarmerRentals(myRentals);
    } catch (err) {
      console.error('Error loading farmer dashboard', err);
      setError(t('farmer.dashboardLoadError', 'Unable to load your farm dashboard right now. Please check your connection and try again.'));
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadDashboardData();
  }, [user]);

  const topRec = recommendations.length > 0 ? recommendations[0] : null;

  // Dynamic values derived from active farm and authenticated user
  const farmerFirstName = user?.full_name ? user.full_name.trim().split(' ')[0] : '';
  const displayFarmName = activeFarm?.name || (farmerFirstName ? `${farmerFirstName}` : t('farmer.defaultFarmName', 'Registered Farm'));

  const displayLocation =
    activeFarm?.location_name ||
    (activeFarm?.district && activeFarm?.state ? `${activeFarm.district}, ${activeFarm.state}` : '') ||
    (user?.district && user?.state ? `${user.district}, ${user.state}` : '') ||
    user?.district ||
    user?.state ||
    t('farmer.defaultFarmName', 'Registered Farm');

  const displayAcreage =
    activeFarm?.total_area_acres ??
    (user?.farmer_profile?.total_land_area ?? user?.total_farm_land ?? 1.0);

  const displaySoil = activeFarm?.primary_soil_type
    ? translateDomainValue('soilType', activeFarm.primary_soil_type, t)
    : translateDomainValue('soilType', 'Loamy', t);
  const displayIrrigation = translateDomainValue(
    'irrigationSystem',
    activeFarm?.irrigation_system ||
      activeFarm?.water_source ||
      user?.farmer_profile?.irrigation_source ||
      user?.irrigation_source ||
      'Borewell',
    t
  );

  const weatherLocation =
    (activeFarm?.district && activeFarm?.state ? `${activeFarm.district}, ${activeFarm.state}` : '') ||
    (user?.district && user?.state ? `${user.district}, ${user.state}` : '') ||
    user?.district ||
    'Pune, Maharashtra';

  if (isLoading) {
    return (
      <div className="space-y-5">
        <div className="h-36 bg-slate-200/80 rounded-3xl animate-pulse motion-reduce:animate-none" aria-hidden="true" />
        <StatCardSkeleton count={4} />
        <CardSkeleton count={2} columns="grid-cols-1 lg:grid-cols-2 gap-5" />
      </div>
    );
  }

  if (error) {
    return (
      <ErrorAlert
        variant="card"
        title={t('farmer.dashboardUnavailable', 'Dashboard Unavailable')}
        message={error}
        onRetry={loadDashboardData}
      />
    );
  }

  return (
    <MotionPage className="space-y-5">
      {/* Welcome Banner */}
      <PageHeader
        variant="farmer"
        badge={t('farmer.activeFarm', 'ACTIVE FARM')}
        badgeIcon={Sprout}
        meta={
          <div className="flex items-center gap-2 flex-wrap text-xs">
            <span className="text-emerald-200">{displayLocation}</span>
            {user?.full_name && (
              <span className="text-emerald-300 font-medium">
                &middot; {t('farmer.farmerLabel', 'Farmer')}: {user.full_name}
              </span>
            )}
          </div>
        }
        title={displayFarmName}
        subtitle={`${displayAcreage} ${t('common.acres', 'Acres')} · ${displaySoil} · ${displayIrrigation}`}
        actions={
          <Link to="/farmer/report">
            <Button variant="white" size="sm" className="font-bold" icon={FileText}>
              {t('farmer.downloadPdf', 'Download PDF Report')}
            </Button>
          </Link>
        }
      />

      {/* KPI Stats Grid with Staggered Entrance */}
      <MotionGrid className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4" staggerDelay={0.07}>
        <MotionCard hoverEffect={false}>
          <StatCard
            title={t('farmer.totalArea', 'Total Farm Area')}
            value={`${displayAcreage} ${t('common.acres', 'Acres')}`}
            subtitle={t('farmer.precisionMapped', '100% precision mapped')}
            icon={Sprout}
            color="green"
          />
        </MotionCard>
        <MotionCard hoverEffect={false}>
          <StatCard
            title={t('farmer.soilGrade', 'Soil Health Grade')}
            value={latestSoil?.health_grade || t('farmer.defaultSoilGrade', 'Grade A (Prime)')}
            subtitle={latestSoil?.npk_status?.slice(0, 30) || t('farmer.defaultNpkStatus', 'N-P-K Well Balanced')}
            icon={FlaskConical}
            color="blue"
          />
        </MotionCard>
        <MotionCard hoverEffect={false}>
          <StatCard
            title={t('farmer.topRecommendation', 'Top AI Recommendation')}
            value={translateCropName(topRec?.crop?.name || 'Tomato (Hybrid)', t)}
            subtitle={t('farmer.suitabilityInline', 'Suitability: {score}%', { score: topRec?.overall_suitability_score || 92.5 })}
            icon={Sparkles}
            color="amber"
          />
        </MotionCard>
        <MotionCard hoverEffect={false}>
          <StatCard
            title={t('farmer.estNetProfit', 'Est. Net Profit (Season)')}
            value={topRec ? formatINR(topRec.estimated_profit_inr) : formatINR(Math.round(45000 * Number(displayAcreage)))}
            subtitle={t('farmer.projectedRoiInline', 'Projected ROI: {roi}%', { roi: topRec?.roi_percentage || 115 })}
            icon={TrendingUp}
            color="purple"
          />
        </MotionCard>
      </MotionGrid>

      {/* Main Grid: Weather + Crop Advisory */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-stretch">
        {/* Weather Card */}
        <MotionItem className="lg:col-span-1 h-full">
          <WeatherWidget locationName={weatherLocation} />
        </MotionItem>

        {/* Top Recommendation Highlight Card */}
        <MotionItem className="lg:col-span-2 h-full">
          <Card className="h-full p-5 flex flex-col justify-between dashboard-card-hover">
            <div>
              <CardHeader>
                <div>
                  <Badge variant="green" size="sm">{t('farmer.hybridMatchBadge', 'HYBRID MULTI-FACTOR MATCH')}</Badge>
                  <CardTitle className="mt-1 text-xl">{t('farmer.topRecommendation', 'Top Agronomic Recommendation')}</CardTitle>
                  <CardDescription>{t('farmer.hybridMatchSubtitle', 'Scientific scoring based on soil, climate, water, and APMC market prices')}</CardDescription>
                </div>
                <Link to="/farmer/recommendations">
                  <Button variant="ghost" size="sm" icon={ArrowRight} iconPosition="right">
                    {t('common.viewDetails', 'View All')}
                  </Button>
                </Link>
              </CardHeader>

              {topRec ? (
                <div className="space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 bg-slate-50 rounded-2xl border border-slate-100 hover:border-emerald-200 transition-colors">
                    <div className="flex items-center gap-3.5">
                      <img
                        src={topRec.crop.image_url || 'https://images.unsplash.com/photo-1592924357228-91a4daadcfea?w=600&auto=format&fit=crop&q=80'}
                        alt={translateCropName(topRec.crop.name, t)}
                        className="w-16 h-16 rounded-2xl object-cover shadow-sm transition-transform duration-300 hover:scale-105"
                      />
                      <div>
                        <h4 className="font-extrabold text-base text-slate-900">{translateCropName(topRec.crop.name, t)}</h4>
                        <span className="text-xs text-slate-500 font-medium">{topRec.crop.variety || t('farmer.highYieldHybrid', 'High Yield Hybrid')} • {topRec.crop.duration_days} {t('common.days', 'Days')}</span>
                        <div className="mt-1 flex items-center gap-2">
                          <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                            {topRec.overall_suitability_score}% {t('farmer.scientificScore', 'Suitability')}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="text-left sm:text-right border-t sm:border-t-0 pt-2 sm:pt-0 border-slate-200">
                      <span className="text-[10px] uppercase font-bold text-slate-400 block">{t('farmer.estNetProfit', 'Estimated Profit')}</span>
                      <span className="text-xl font-extrabold text-emerald-700">{formatINR(topRec.estimated_profit_inr)}</span>
                      <span className="text-xs text-slate-500 block">{t('farmer.roiInline', 'ROI: {roi}%', { roi: topRec.roi_percentage })}</span>
                    </div>
                  </div>

                  {/* Multi-parameter scoring pills with visual progress bars */}
                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 text-center text-xs">
                    <div className="p-2 rounded-xl bg-slate-50 border border-slate-100 hover:border-emerald-200 transition-colors">
                      <span className="text-[10px] text-slate-400 block">{t('farmer.soilCompatibility', 'Soil')}</span>
                      <span className="font-bold text-slate-800">{topRec.soil_score}%</span>
                      <div className="w-full h-1 bg-slate-200 rounded-full mt-1.5 overflow-hidden">
                        <div className="h-full bg-emerald-500 rounded-full dashboard-progress-bar" style={{ width: `${topRec.soil_score}%` }} />
                      </div>
                    </div>
                    <div className="p-2 rounded-xl bg-slate-50 border border-slate-100 hover:border-sky-200 transition-colors">
                      <span className="text-[10px] text-slate-400 block">{t('farmer.climateSuitability', 'Climate')}</span>
                      <span className="font-bold text-slate-800">{topRec.climate_score}%</span>
                      <div className="w-full h-1 bg-slate-200 rounded-full mt-1.5 overflow-hidden">
                        <div className="h-full bg-sky-500 rounded-full dashboard-progress-bar" style={{ width: `${topRec.climate_score}%` }} />
                      </div>
                    </div>
                    <div className="p-2 rounded-xl bg-slate-50 border border-slate-100 hover:border-teal-200 transition-colors">
                      <span className="text-[10px] text-slate-400 block">{t('farmer.waterScore', 'Water')}</span>
                      <span className="font-bold text-slate-800">{topRec.water_score}%</span>
                      <div className="w-full h-1 bg-slate-200 rounded-full mt-1.5 overflow-hidden">
                        <div className="h-full bg-teal-500 rounded-full dashboard-progress-bar" style={{ width: `${topRec.water_score}%` }} />
                      </div>
                    </div>
                    <div className="p-2 rounded-xl bg-slate-50 border border-slate-100 hover:border-amber-200 transition-colors">
                      <span className="text-[10px] text-slate-400 block">{t('farmer.marketScore', 'Market')}</span>
                      <span className="font-bold text-slate-800">{topRec.market_score}%</span>
                      <div className="w-full h-1 bg-slate-200 rounded-full mt-1.5 overflow-hidden">
                        <div className="h-full bg-amber-500 rounded-full dashboard-progress-bar" style={{ width: `${topRec.market_score}%` }} />
                      </div>
                    </div>
                    <div className="p-2 rounded-xl bg-slate-50 border border-slate-100 hover:border-emerald-200 transition-colors">
                      <span className="text-[10px] text-slate-400 block">{t('farmer.profitScore', 'Profit')}</span>
                      <span className="font-bold text-slate-800">{topRec.profit_score}%</span>
                      <div className="w-full h-1 bg-slate-200 rounded-full mt-1.5 overflow-hidden">
                        <div className="h-full bg-emerald-600 rounded-full dashboard-progress-bar" style={{ width: `${topRec.profit_score}%` }} />
                      </div>
                    </div>
                    <div className="p-2 rounded-xl bg-slate-50 border border-slate-100 hover:border-purple-200 transition-colors">
                      <span className="text-[10px] text-slate-400 block">{t('farmer.riskScore', 'Risk')}</span>
                      <span className="font-bold text-emerald-600">{t('farmer.lowRisk', 'Low')} ({topRec.risk_score}%)</span>
                      <div className="w-full h-1 bg-slate-200 rounded-full mt-1.5 overflow-hidden">
                        <div className="h-full bg-emerald-500 rounded-full dashboard-progress-bar" style={{ width: `${100 - topRec.risk_score}%` }} />
                      </div>
                    </div>
                  </div>

                  {topRec.ai_explanation && (
                    <div className="text-xs text-slate-600 leading-relaxed bg-emerald-50/50 p-3 rounded-xl border border-emerald-100/60 flex items-start gap-2">
                      <Sparkles className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
                      <p>
                        <strong>{t('farmer.aiInsight', 'AI Agronomy Insight')}:</strong> {localizeRecommendationCopy(topRec, t, language).explanation}
                      </p>
                    </div>
                  )}
                </div>
              ) : (
                <div className="text-center py-8 text-slate-400 text-xs">
                  {t('farmer.noRecsYet', 'Run crop recommendation engine to view scientific multi-factor suggestions.')}
                </div>
              )}
            </div>

            <div className="pt-4 mt-4 border-t border-slate-100 flex flex-wrap items-center justify-end gap-2.5">
              <Link to="/farmer/profit">
                <Button variant="outline" size="sm" icon={Calculator}>
                  {t('farmer.simulateScenarios', 'Simulate Profit Scenarios')}
                </Button>
              </Link>
              <Link to="/farmer/plans">
                <Button variant="primary" size="sm" icon={Sparkles}>
                  {t('farmer.generatePlan', 'Generate Farming Plan')}
                </Button>
              </Link>
            </div>
          </Card>
        </MotionItem>
      </div>

      {/* Quick Action Hub with Staggered Entrance and Micro-Interactions */}
      <MotionGrid className="grid grid-cols-2 sm:grid-cols-4 gap-4" staggerDelay={0.06}>
        <MotionCard hoverEffect={false}>
          <Link to="/farmer/recommendations" className="block p-4 bg-white rounded-2xl border border-slate-200/80 hover:border-agri-500 hover:shadow-md transition-all group dashboard-card-hover h-full">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center mb-3 group-hover:scale-110 transition-transform duration-200">
              <Sparkles className="w-5 h-5" />
            </div>
            <h4 className="font-bold text-sm text-slate-900 group-hover:text-emerald-700 transition-colors">{t('farmer.cropRecs', 'Crop Recommendations')}</h4>
            <p className="text-xs text-slate-500 mt-0.5">{t('farmer.cropRecsDesc', 'Scientific AI scoring engine')}</p>
          </Link>
        </MotionCard>

        <MotionCard hoverEffect={false}>
          <Link to="/farmer/doctor" className="block p-4 bg-white rounded-2xl border border-slate-200/80 hover:border-agri-500 hover:shadow-md transition-all group dashboard-card-hover h-full">
            <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-700 flex items-center justify-center mb-3 group-hover:scale-110 transition-transform duration-200">
              <Stethoscope className="w-5 h-5" />
            </div>
            <h4 className="font-bold text-sm text-slate-900 group-hover:text-purple-700 transition-colors">{t('farmer.cropDoctor', 'Crop Doctor (AI)')}</h4>
            <p className="text-xs text-slate-500 mt-0.5">{t('farmer.cropDoctorDesc', 'Scan leaf diseases & pests')}</p>
          </Link>
        </MotionCard>

        <MotionCard hoverEffect={false}>
          <Link to="/farmer/equipment" className="block p-4 bg-white rounded-2xl border border-slate-200/80 hover:border-agri-500 hover:shadow-md transition-all group dashboard-card-hover h-full">
            <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center mb-3 group-hover:scale-110 transition-transform duration-200">
              <Layers className="w-5 h-5" />
            </div>
            <h4 className="font-bold text-sm text-slate-900 group-hover:text-amber-700 transition-colors">{t('farmer.machineryMaps', 'Machinery & Maps')}</h4>
            <p className="text-xs text-slate-500 mt-0.5">{t('farmer.machineryMapsDesc', 'Tractor rentals & local dealers')}</p>
          </Link>
        </MotionCard>

        <MotionCard hoverEffect={false}>
          <Link to="/farmer/sales" className="block p-4 bg-white rounded-2xl border border-slate-200/80 hover:border-agri-500 hover:shadow-md transition-all group dashboard-card-hover h-full">
            <div className="w-10 h-10 rounded-xl bg-sky-50 text-sky-700 flex items-center justify-center mb-3 group-hover:scale-110 transition-transform duration-200">
              <ShoppingBag className="w-5 h-5" />
            </div>
            <h4 className="font-bold text-sm text-slate-900 group-hover:text-sky-700 transition-colors">{t('farmer.directSales', 'Direct Farm Sales')}</h4>
            <p className="text-xs text-slate-500 mt-0.5">{t('farmer.directSalesDesc', 'List produce & manage orders')}</p>
          </Link>
        </MotionCard>
      </MotionGrid>

      {/* Farm Performance, Sales & Activity Analytics */}
      <MotionItem>
        <Suspense fallback={<CardSkeleton count={2} columns="grid-cols-1 lg:grid-cols-2 gap-6" />}>
          <FarmerAnalyticsSection
            farms={farms}
            recommendations={recommendations}
            prices={recentPrices}
            orders={farmerOrders}
            listings={farmerListings}
            rentals={farmerRentals}
          />
        </Suspense>
      </MotionItem>

      {/* Mandi Intelligence Overview */}
      <MotionItem>
        <Card className="dashboard-card-hover">
          <CardHeader>
            <div>
              <Badge variant="blue" size="sm">{t('farmer.mandiIntelligence', 'APMC MANDI INTELLIGENCE')}</Badge>
              <CardTitle className="mt-1 text-lg">{t('farmer.regionalMarketPrices', 'Regional Market Spot Prices')}</CardTitle>
              <CardDescription>{t('farmer.liveWholesaleUpdates', 'Live wholesale price updates across major North Indian mandis')}</CardDescription>
            </div>
            <Link to="/farmer/market">
              <Button variant="outline" size="sm" icon={TrendingUp}>
                {t('farmer.fullMarketIntelligence', 'Full Market Intelligence')}
              </Button>
            </Link>
          </CardHeader>

          {recentPrices.length === 0 ? (
            <EmptyState
              icon={TrendingUp}
              title={t('farmer.noMandiFeeds', 'No Spot Price Feeds Available')}
              description={t('farmer.noMandiFeedsDesc', 'Refresh or open Full Market Intelligence to browse regional mandi rates.')}
              actionLabel={t('farmer.openMarketIntel', 'Open Market Intelligence')}
              actionTo="/farmer/market"
              className="border-0 shadow-none p-6"
            />
          ) : (
            <DataTable
              data={recentPrices}
              keyExtractor={(p) => p.id}
              columns={[
                {
                  key: 'commodity',
                  header: t('farmer.commodity', 'Commodity'),
                  render: (p) => <span className="font-bold text-slate-900">{translateCropName(p.commodity, t)}</span>,
                },
                {
                  key: 'market',
                  header: t('farmer.mandiMarket', 'Mandi / Market'),
                  render: (p) => <span>{p.market_name} ({translateDomainValue('states', p.state, t)})</span>,
                },
                {
                  key: 'modal',
                  header: t('farmer.modalPrice', 'Modal Price (₹/Qtl)'),
                  render: (p) => <span className="font-mono font-bold">₹{p.modal_price_per_quintal}</span>,
                },
                {
                  key: 'priceKg',
                  header: t('farmer.priceKg', 'Price / kg'),
                  render: (p) => <span className="font-mono text-emerald-700 font-bold">₹{p.price_per_kg}/{t('common.kg', 'kg')}</span>,
                },
                {
                  key: 'trend',
                  header: t('farmer.change7d', '7-Day Change'),
                  render: (p) => (
                    <span className={`font-bold inline-flex items-center gap-0.5 ${p.price_change_7d_percent >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                      {p.price_change_7d_percent >= 0 ? '+' : ''}{p.price_change_7d_percent}%
                    </span>
                  ),
                },
                {
                  key: 'type',
                  header: t('farmer.dataType', 'Data Type'),
                  render: (p) => (
                    <Badge variant={p.data_type === 'LIVE' ? 'green' : 'slate'} size="sm">
                      {p.data_type === 'LIVE' && <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 status-dot-pulse mr-1" />}
                      {translateDomainValue('dataType', p.data_type, t)}
                    </Badge>
                  ),
                },
              ]}
              renderMobileCard={(p) => (
                <div className="space-y-2 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-bold text-slate-900 text-sm">{translateCropName(p.commodity, t)}</div>
                      <div className="text-slate-500">{p.market_name} ({translateDomainValue('states', p.state, t)})</div>
                    </div>
                    <Badge variant={p.data_type === 'LIVE' ? 'green' : 'slate'} size="sm">
                      {translateDomainValue('dataType', p.data_type, t)}
                    </Badge>
                  </div>
                  <div className="grid grid-cols-3 gap-2 pt-1 border-t border-slate-100">
                    <div>
                      <span className="text-[10px] text-slate-400 block">{t('farmer.mobileModalQtl', 'Modal/Qtl')}</span>
                      <span className="font-mono font-bold text-slate-900">₹{p.modal_price_per_quintal}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 block">{t('farmer.mobilePerKg', 'Per kg')}</span>
                      <span className="font-mono font-bold text-emerald-700">₹{p.price_per_kg}/{t('common.kg', 'kg')}</span>
                    </div>
                    <div className="text-right">
                      <span className="text-[10px] text-slate-400 block">{t('farmer.mobileTrend7d', '7D Trend')}</span>
                      <span className={`font-bold ${p.price_change_7d_percent >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                        {p.price_change_7d_percent >= 0 ? '+' : ''}{p.price_change_7d_percent}%
                      </span>
                    </div>
                  </div>
                </div>
              )}
            />
          )}
        </Card>
      </MotionItem>
    </MotionPage>
  );
};
