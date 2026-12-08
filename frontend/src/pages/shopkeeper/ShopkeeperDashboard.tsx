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

const DealerAnalyticsSection = lazy(() =>
  import('../../components/analytics/DealerAnalyticsSection').then((m) => ({
    default: m.DealerAnalyticsSection,
  }))
);

export const ShopkeeperDashboard: React.FC = () => {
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
      setError('Unable to load store outlets and rental equipment right now. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadShopDashboard();
  }, []);

  return (
    <MotionPage className="space-y-6">
      <PageHeader
        variant="dealer"
        badge="INPUT DEALER & MACHINERY HUB"
        badgeIcon={Store}
        title="Agri Supplies & Rental Fleet Control"
        subtitle="Manage your store inventory of certified seeds, fertilizers, and custom hiring rental machinery."
      />

      {error && (
        <ErrorAlert
          variant="card"
          title="Could Not Load Dealer Data"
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
            title="Fleet Machinery Available"
            value={equipment.length.toString()}
            subtitle="Tractors, Drones, Levelers"
            icon={Wrench}
            color="amber"
          />
        </MotionCard>
        <MotionCard hoverEffect={false}>
          <StatCard
            title="Managed Store Outlets"
            value={shops.length.toString()}
            subtitle="GPS Mapped & Verified"
            icon={Store}
            color="blue"
          />
        </MotionCard>
        <MotionCard hoverEffect={false}>
          <StatCard
            title="Verified Store Rating"
            value={
              ratingSummary && ratingSummary.total_reviews > 0
                ? `${ratingSummary.average_rating.toFixed(1)} / 5.0`
                : 'No Reviews Yet'
            }
            subtitle={
              ratingSummary && ratingSummary.total_reviews > 0
                ? `${ratingSummary.total_reviews} verified farmer reviews`
                : 'Completed store transactions populate ratings'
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
        <Card className="p-6 dashboard-card-hover">
          <CardHeader>
            <div>
              <CardTitle className="text-base">Registered Rental Machinery Fleet</CardTitle>
              <CardDescription>Machinery available for local farmer booking</CardDescription>
            </div>
          </CardHeader>

          {isLoading ? (
            <TableSkeleton rows={4} cols={6} />
          ) : equipment.length === 0 ? (
            <EmptyState
              icon={Wrench}
              title="No Rental Equipment Listed"
              description="Add tractors, harvesters, drones, or tillers to your fleet so local farmers can book custom hiring."
              actionLabel="Manage Equipment"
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
                  header: 'Equipment Name',
                  render: (eq) => <span className="font-bold text-slate-900">{eq.name}</span>,
                },
                {
                  key: 'category',
                  header: 'Category',
                  render: (eq) => eq.category,
                },
                {
                  key: 'power',
                  header: 'Power (HP)',
                  render: (eq) => <span className="font-mono">{eq.power_hp ? `${eq.power_hp} HP` : 'N/A'}</span>,
                },
                {
                  key: 'daily',
                  header: 'Daily Rate (INR)',
                  render: (eq) => <span className="font-mono font-bold text-amber-700">{formatINR(eq.daily_rental_rate_inr)}</span>,
                },
                {
                  key: 'hourly',
                  header: 'Hourly Rate',
                  render: (eq) => <span className="font-mono font-semibold">{formatINR(eq.hourly_rental_rate_inr || eq.hourly_rate_inr || 0)}</span>,
                },
                {
                  key: 'avail',
                  header: 'Availability',
                  render: (eq) => (
                    <Badge variant={(eq.is_available ?? eq.is_available_for_rent ?? true) ? 'green' : 'red'} size="sm">
                      {(eq.is_available ?? eq.is_available_for_rent ?? true) ? (
                        <span className="inline-flex items-center gap-1">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 status-dot-pulse" />
                          AVAILABLE
                        </span>
                      ) : 'RENTED'}
                    </Badge>
                  ),
                },
              ]}
              renderMobileCard={(eq) => {
                const avail = eq.is_available ?? eq.is_available_for_rent ?? true;
                return (
                  <div className="space-y-2 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-bold text-slate-900 text-sm">{eq.name}</div>
                        <div className="text-slate-500">{eq.category}{eq.power_hp ? ` · ${eq.power_hp} HP` : ''}</div>
                      </div>
                      <Badge variant={avail ? 'green' : 'red'} size="sm">
                        {avail ? 'AVAILABLE' : 'RENTED'}
                      </Badge>
                    </div>
                    <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                      <div>
                        <span className="text-[10px] text-slate-400 block">Daily Rate</span>
                        <span className="font-mono font-bold text-amber-700">{formatINR(eq.daily_rental_rate_inr)}</span>
                      </div>
                      <div className="text-right">
                        <span className="text-[10px] text-slate-400 block">Hourly Rate</span>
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
