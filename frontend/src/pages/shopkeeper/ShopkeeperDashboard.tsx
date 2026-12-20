import React, { Suspense, lazy, useState, useEffect } from 'react';
import { Store, Wrench, Star } from 'lucide-react';
import { StatCard } from '../../components/dashboard/StatCard';
import { Card, CardHeader, CardTitle, CardDescription } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { PageHeader } from '../../components/ui/PageHeader';
import { StatCardSkeleton, CardSkeleton, TableSkeleton } from '../../components/ui/Skeleton';
import { ErrorAlert } from '../../components/ui/ErrorAlert';
import { EmptyState } from '../../components/ui/EmptyState';
import { DataTable } from '../../components/ui/DataTable';
import { MotionPage, MotionGrid, MotionCard, MotionItem } from '../../components/common/MotionWrapper';
import { marketApi } from '../../services/marketApi';
import { dealerV3Api, DealerProduct } from '../../services/dealerV3Api';
import { reviewsApi } from '../../services/reviewsApi';
import { Equipment, Shop, LowStockProduct, DemandInsightsResponse, UserRatingSummary } from '../../types';
import { formatINR } from '../../utils/formatters';
import { useLanguage } from '../../context/LanguageContext';
import { translateDomainValue } from '../../utils/i18nDomain';

const DealerAnalyticsSection = lazy(() =>
  import('../../components/analytics/DealerAnalyticsSection').then((m) => ({
    default: m.DealerAnalyticsSection,
  }))
);

export const ShopkeeperDashboard: React.FC = () => {
  const { t } = useLanguage();
  const [equipment, setEquipment] = useState<Equipment[]>([]);
  const [shops, setShops] = useState<Shop[]>([]);
  const [products, setProducts] = useState<DealerProduct[]>([]);
  const [lowStock, setLowStock] = useState<LowStockProduct[]>([]);
  const [demandInsights, setDemandInsights] = useState<DemandInsightsResponse | null>(null);
  const [ratingSummary, setRatingSummary] = useState<UserRatingSummary | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const loadShopDashboard = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [eq, sh, prods, low, demand] = await Promise.all([
        marketApi.getEquipment(),
        marketApi.getShops(),
        dealerV3Api.getProducts().catch(() => []),
        dealerV3Api.getLowStockProducts().catch(() => []),
        dealerV3Api.getDemandInsights().catch(() => null),
      ]);
      setEquipment(eq);
      setShops(sh);
      setProducts(prods);
      setLowStock(low);
      setDemandInsights(demand);

      const primaryShopId = sh[0]?.id ?? 1;
      try {
        const rating = await reviewsApi.getShopRatingSummary(primaryShopId);
        setRatingSummary(rating);
      } catch {
        setRatingSummary(null);
      }
    } catch (err) {
      console.error('Failed to load shopkeeper dashboard:', err);
      setError(t('dealer.dashboard.loadError', 'Unable to load store outlets and rental equipment right now. Please try again.'));
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadShopDashboard();
  }, []);

  return (
    <MotionPage className="space-y-5">
      <PageHeader
        variant="dealer"
        badge={t('dealer.dashboard.badge', 'INPUT DEALER & MACHINERY HUB')}
        badgeIcon={Store}
        title={t('dealer.dashboard.title', 'Agri Supplies & Rental Fleet Control')}
        subtitle={t('dealer.dashboard.subtitle', 'Manage your store inventory of certified seeds, fertilizers, and custom hiring rental machinery.')}
      />

      {error && (
        <ErrorAlert
          variant="card"
          title={t('dealer.dashboard.loadErrorTitle', 'Could Not Load Dealer Data')}
          message={error}
          onRetry={loadShopDashboard}
        />
      )}

      {/* KPI Cards with Staggered Entrance */}
      {isLoading ? (
        <StatCardSkeleton count={3} className="lg:grid-cols-3" />
      ) : (
      <MotionGrid className="grid grid-cols-1 sm:grid-cols-3 gap-4" staggerDelay={0.08}>
        <MotionCard hoverEffect={false}>
          <StatCard
            title={t('dealer.dashboard.fleetAvailable', 'Fleet Machinery Available')}
            value={equipment.length.toString()}
            subtitle={t('dealer.dashboard.fleetSub', 'Tractors, Drones, Levelers')}
            icon={Wrench}
            color="amber"
          />
        </MotionCard>
        <MotionCard hoverEffect={false}>
          <StatCard
            title={t('dealer.dashboard.storeOutlets', 'Managed Store Outlets')}
            value={shops.length.toString()}
            subtitle={t('dealer.dashboard.storeOutletsSub', 'GPS Mapped & Verified')}
            icon={Store}
            color="blue"
          />
        </MotionCard>
        <MotionCard hoverEffect={false}>
          <StatCard
            title={t('dealer.dashboard.storeRating', 'Verified Store Rating')}
            value={
              ratingSummary && ratingSummary.total_reviews > 0
                ? `${ratingSummary.average_rating.toFixed(1)} / 5.0`
                : t('dealer.dashboard.noReviewsYet', 'No Reviews Yet')
            }
            subtitle={
              ratingSummary && ratingSummary.total_reviews > 0
                ? t('dealer.dashboard.verifiedReviewsCount', '{count} verified farmer reviews', { count: ratingSummary.total_reviews })
                : t('dealer.dashboard.ratingPopulateNote', 'Completed store transactions populate ratings')
            }
            icon={Star}
            color="green"
          />
        </MotionCard>
      </MotionGrid>
      )}

      {/* Dealer Inventory & Demand Projection Analytics */}
      {!isLoading && !error && (
        <MotionItem>
          <Suspense fallback={<CardSkeleton count={2} columns="grid-cols-1 lg:grid-cols-2 gap-6" />}>
            <DealerAnalyticsSection
              products={products}
              lowStock={lowStock}
              demandInsights={demandInsights}
            />
          </Suspense>
        </MotionItem>
      )}

      {/* Rental Machinery List */}
      <MotionItem>
        <Card className="p-5 dashboard-card-hover">
          <CardHeader>
            <div>
              <CardTitle className="text-base">{t('dealer.dashboard.fleetTableTitle', 'Registered Rental Machinery Fleet')}</CardTitle>
              <CardDescription>{t('dealer.dashboard.fleetTableDesc', 'Machinery available for local farmer booking')}</CardDescription>
            </div>
          </CardHeader>

          {isLoading ? (
            <TableSkeleton rows={4} cols={6} />
          ) : equipment.length === 0 ? (
            <EmptyState
              icon={Wrench}
              title={t('dealer.dashboard.noEquipmentTitle', 'No Rental Equipment Listed')}
              description={t('dealer.dashboard.noEquipmentDesc', 'Add custom hiring machinery from your Equipment Manager page.')}
              actionLabel={t('dealer.dashboard.manageEquipment', 'Manage Equipment')}
              actionTo="/shopkeeper/equipment"
              className="border-0 shadow-none p-6"
            />
          ) : (
            <DataTable
              data={equipment}
              keyExtractor={(eq) => eq.id}
              columns={[
                {
                  key: 'name',
                  header: t('dealer.dashboard.colName', 'Equipment Name'),
                  render: (eq) => <span className="font-bold text-slate-900">{eq.name}</span>,
                },
                {
                  key: 'category',
                  header: t('dealer.dashboard.colCategory', 'Category'),
                  render: (eq) => translateDomainValue('category', eq.category, t),
                },
                {
                  key: 'power',
                  header: t('dealer.dashboard.colPower', 'Power (HP)'),
                  render: (eq) => <span className="font-mono">{eq.power_hp ? `${eq.power_hp} HP` : 'N/A'}</span>,
                },
                {
                  key: 'daily',
                  header: t('dealer.dashboard.colDailyRate', 'Daily Rate (INR)'),
                  render: (eq) => <span className="font-mono font-bold text-amber-700">{formatINR(eq.daily_rental_rate_inr)}</span>,
                },
                {
                  key: 'hourly',
                  header: t('dealer.dashboard.colHourlyRate', 'Hourly Rate'),
                  render: (eq) => <span className="font-mono font-semibold">{formatINR(eq.hourly_rental_rate_inr || eq.hourly_rate_inr || 0)}</span>,
                },
                {
                  key: 'avail',
                  header: t('dealer.dashboard.colAvailability', 'Availability'),
                  render: (eq) => {
                    const isAvail = eq.is_available ?? eq.is_available_for_rent ?? true;
                    return (
                    <Badge variant={isAvail ? 'green' : 'red'} size="sm">
                      {isAvail && (
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 status-dot-pulse mr-1 inline-block" />
                      )}
                      {translateDomainValue('status', isAvail ? 'AVAILABLE' : 'RENTED', t)}
                    </Badge>
                    );
                  },
                },
              ]}
              renderMobileCard={(eq) => {
                const avail = eq.is_available ?? eq.is_available_for_rent ?? true;
                return (
                  <div className="space-y-2 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-bold text-slate-900 text-sm">{eq.name}</div>
                        <div className="text-slate-500">{translateDomainValue('category', eq.category, t)}{eq.power_hp ? ` · ${eq.power_hp} HP` : ''}</div>
                      </div>
                      <Badge variant={avail ? 'green' : 'red'} size="sm">
                        {translateDomainValue('status', avail ? 'AVAILABLE' : 'RENTED', t)}
                      </Badge>
                    </div>
                    <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                      <div>
                        <span className="text-[10px] text-slate-400 block">{t('dealer.dashboard.colDailyRate', 'Daily Rate')}</span>
                        <span className="font-mono font-bold text-amber-700">{formatINR(eq.daily_rental_rate_inr)}</span>
                      </div>
                      <div className="text-right">
                        <span className="text-[10px] text-slate-400 block">{t('dealer.dashboard.colHourlyRate', 'Hourly Rate')}</span>
                        <span className="font-mono font-semibold text-slate-800">{formatINR(eq.hourly_rental_rate_inr || eq.hourly_rate_inr || 0)}</span>
                      </div>
                    </div>
                  </div>
                );
              }}
            />
          )}
        </Card>
      </MotionItem>
    </MotionPage>
  );
};
