import React, { Suspense, lazy, useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ShoppingBag, Package, Truck, Heart, ArrowRight, ShieldCheck, Star, Lock, Award } from 'lucide-react';
import { StatCard } from '../../components/dashboard/StatCard';
import { Card, CardHeader, CardTitle, CardDescription } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { PageHeader } from '../../components/ui/PageHeader';
import { MotionPage, MotionGrid, MotionCard, MotionItem } from '../../components/common/MotionWrapper';
import { OrderStatusBadge } from '../../components/marketplace/OrderStatusBadge';
import { marketplaceApi } from '../../services/marketplaceApi';
import { reviewsApi } from '../../services/reviewsApi';
import { useAuth } from '../../context/AuthContext';
import { Order, CropListing, UserRatingSummary, TransactionReview } from '../../types';
import { formatINR, formatDate } from '../../utils/formatters';
import { useLanguage } from '../../context/LanguageContext';
import { translateCropName, translateDomainValue } from '../../utils/i18nDomain';
import { StarRating } from '../../components/common/StarRating';
import { StatCardSkeleton, SkeletonText, CardSkeleton } from '../../components/ui/Skeleton';
import { ErrorAlert } from '../../components/ui/ErrorAlert';
import { EmptyState } from '../../components/ui/EmptyState';

const CustomerAnalyticsSection = lazy(() =>
  import('../../components/analytics/CustomerAnalyticsSection').then((m) => ({
    default: m.CustomerAnalyticsSection,
  }))
);

export const CustomerDashboard: React.FC = () => {
  const { user } = useAuth();
  const { t, language } = useLanguage();
  const [orders, setOrders] = useState<Order[]>([]);
  const [, setFeatured] = useState<CropListing[]>([]);
  const [loadingOrders, setLoadingOrders] = useState<boolean>(true);
  const [ordersError, setOrdersError] = useState<string | null>(null);
  const [ratingSummary, setRatingSummary] = useState<UserRatingSummary | null>(null);
  const [reviews, setReviews] = useState<TransactionReview[]>([]);
  const [loadingReviews, setLoadingReviews] = useState<boolean>(true);
  const [reviewsError, setReviewsError] = useState<string | null>(null);

  const loadDashboardData = async () => {
    setLoadingOrders(true);
    setOrdersError(null);
    try {
      const [ord, list] = await Promise.all([
        marketplaceApi.getMyOrders(),
        marketplaceApi.getListings(),
      ]);
      setOrders(ord);
      setFeatured(list.slice(0, 3));
    } catch (err) {
      console.error('Failed to load buyer orders overview:', err);
      setOrdersError(t('buyer.dashboard.ordersLoadError', 'Unable to load your recent orders. Please try again.'));
    } finally {
      setLoadingOrders(false);
    }
  };

  useEffect(() => {
    loadDashboardData();
  }, []);

  const fetchRatings = async () => {
    if (!user?.id) {
      setLoadingReviews(false);
      return;
    }
    setLoadingReviews(true);
    setReviewsError(null);
    try {
      const [sum, revs] = await Promise.all([
        reviewsApi.getUserRatingSummary(user.id),
        reviewsApi.getUserReviews(user.id)
      ]);
      setRatingSummary(sum);
      setReviews(revs);
    } catch (err) {
      console.error('Failed to load ratings:', err);
      setReviewsError(t('buyer.dashboard.reputationLoadError', 'Unable to load buyer reputation metrics right now.'));
    } finally {
      setLoadingReviews(false);
    }
  };

  useEffect(() => {
    fetchRatings();
  }, [user?.id]);

  const totalSpent = orders.reduce((sum, o) => sum + o.total_amount_inr, 0);

  return (
    <MotionPage className="space-y-5">
      {/* Banner */}
      <PageHeader
        variant="buyer"
        badge={t('buyer.dashboard.badge', 'BUYER OVERVIEW')}
        badgeIcon={ShoppingBag}
        title={t('buyer.dashboard.title', 'Welcome to Direct Farm Commerce')}
        subtitle={t('buyer.dashboard.subtitle', 'Access 100% verified farm harvests, zero middleman markup, and farm-to-table deliveries.')}
        actions={
          <Link to="/marketplace">
            <Button variant="secondary" icon={ShoppingBag}>
              {t('buyer.dashboard.exploreBtn', 'Explore Produce Marketplace')}
            </Button>
          </Link>
        }
      />

      {/* KPI Cards with Staggered Entrance */}
      {loadingOrders ? (
        <StatCardSkeleton count={3} className="lg:grid-cols-3" />
      ) : (
      <MotionGrid className="grid grid-cols-1 sm:grid-cols-3 gap-4" staggerDelay={0.08}>
        <MotionCard hoverEffect={false}>
          <StatCard
            title={t('buyer.dashboard.totalOrders', 'Total Orders Placed')}
            value={orders.length.toString()}
            subtitle={t('buyer.dashboard.directFromFarms', 'Direct from farms')}
            icon={Package}
            color="green"
          />
        </MotionCard>
        <MotionCard hoverEffect={false}>
          <StatCard
            title={t('buyer.dashboard.totalSpend', 'Total Spend')}
            value={formatINR(totalSpent)}
            subtitle={t('buyer.dashboard.savedVsRetail', 'Saved ~18% vs retail prices')}
            icon={ShoppingBag}
            color="blue"
          />
        </MotionCard>
        <MotionCard hoverEffect={false}>
          <StatCard
            title={t('buyer.dashboard.activeDeliveries', 'Active Deliveries')}
            value={orders.filter((o) => o.status === 'IN_TRANSIT' || o.status === 'CONFIRMED').length.toString()}
            subtitle={t('buyer.dashboard.onSchedule', 'On schedule')}
            icon={Truck}
            color="amber"
          />
        </MotionCard>
      </MotionGrid>
      )}

      {/* Purchase History, Spending & Category Analytics */}
      {!loadingOrders && !ordersError && (
        <MotionItem>
          <Suspense fallback={<CardSkeleton count={2} columns="grid-cols-1 lg:grid-cols-2 gap-6" />}>
            <CustomerAnalyticsSection orders={orders} />
          </Suspense>
        </MotionItem>
      )}

      {/* Recent Orders Overview */}
      <MotionItem>
        <Card className="p-5 dashboard-card-hover">
          <CardHeader>
            <div>
              <CardTitle className="text-base">{t('buyer.dashboard.recentOrders', 'Recent Produce Orders')}</CardTitle>
              <CardDescription>{t('buyer.dashboard.recentOrdersDesc', 'Status and tracking for your recent farm purchases')}</CardDescription>
            </div>
            <Link to="/customer/orders" className="shrink-0">
              <Button variant="ghost" size="sm" icon={ArrowRight} iconPosition="right">
                {t('buyer.dashboard.viewAllOrders', 'View All Orders')}
              </Button>
            </Link>
          </CardHeader>

          {loadingOrders ? (
            <CardSkeleton count={2} columns="grid-cols-1 gap-3" />
          ) : ordersError ? (
            <ErrorAlert message={ordersError} onRetry={loadDashboardData} />
          ) : orders.length === 0 ? (
            <EmptyState
              icon={ShoppingBag}
              title={t('buyer.dashboard.noOrdersTitle', 'No Orders Placed Yet')}
              description={t('buyer.dashboard.noOrdersDesc', 'Browse verified farmers and purchase fresh harvests directly.')}
              actionLabel={t('nav.marketplace', 'Browse Marketplace')}
              actionTo="/marketplace"
              className="border-0 shadow-none p-5 sm:p-6"
            />
          ) : (
            <div className="space-y-3">
              {orders.slice(0, 3).map((o) => (
                <div key={o.id} className="p-4 bg-slate-50 hover:bg-slate-100/80 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs transition-colors dashboard-table-row">
                  <div>
                    <div className="flex items-center gap-2">
                      <strong className="text-slate-900">{t('buyer.dashboard.orderHash', 'Order #{num}', { num: o.order_number })}</strong>
                      <OrderStatusBadge status={o.status} />
                    </div>
                    <span className="text-slate-500 mt-0.5 block">{o.items.map((i) => `${translateCropName(i.crop_name, t)} (${i.quantity} ${translateDomainValue('unit', i.unit, t)})`).join(', ')}</span>
                  </div>
                  <div className="text-left sm:text-right">
                    <span className="font-extrabold text-sm text-emerald-700">{formatINR(o.total_amount_inr)}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </MotionItem>

      {/* Buyer Rating & Reputation Section */}
      <MotionItem>
        <Card className="p-5 dashboard-card-hover">
          <CardHeader className="flex-wrap gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="p-2 bg-amber-50 text-amber-600 rounded-xl shrink-0">
                <Star className="w-5 h-5 fill-amber-400 text-amber-500 animate-pulse-subtle" />
              </div>
              <div className="min-w-0">
                <CardTitle className="text-base flex items-center gap-2 flex-wrap">
                  <span>{t('buyer.dashboard.reputationTitle', 'My Buyer Rating & Farm Reputation')}</span>
                  <span className="text-[10px] font-bold uppercase tracking-wider bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full inline-flex items-center gap-1 shrink-0">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 status-dot-pulse" />
                    {t('buyer.dashboard.verifiedReviewsBadge', 'Verified Reviews')}
                  </span>
                </CardTitle>
                <CardDescription>
                  {t('buyer.dashboard.reputationDesc', 'Ratings submitted by verified farmers on completed produce deals')}
                </CardDescription>
              </div>
            </div>
            <div className="flex items-center gap-1 text-[11px] text-slate-500 bg-slate-50 px-2.5 py-1 rounded-lg border border-slate-100 shrink-0">
              <Lock className="w-3 h-3 text-slate-400" />
              <span>{t('buyer.dashboard.permanentRecords', 'Permanent records')}</span>
            </div>
          </CardHeader>

          {loadingReviews ? (
            <div className="py-4">
              <SkeletonText lines={4} />
            </div>
          ) : reviewsError ? (
            <ErrorAlert message={reviewsError} onRetry={fetchRatings} />
          ) : (
            <div className="space-y-5">
              {/* Top Stats Overview */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {/* Average Score Box */}
                <div className="p-5 bg-gradient-to-br from-amber-50/70 to-emerald-50/40 rounded-2xl border border-amber-100/80 flex flex-col justify-between dashboard-card-hover">
                  <div>
                    <span className="text-xs font-bold text-slate-500 uppercase tracking-wider block mb-1">
                      {t('buyer.dashboard.overallScore', 'Overall Buyer Score')}
                    </span>
                    <div className="flex items-baseline gap-2">
                      <span className="text-4xl font-black text-slate-900">
                        {(ratingSummary?.average_rating || 5.0).toFixed(1)}
                      </span>
                      <span className="text-sm font-semibold text-slate-400">/ 5.0</span>
                    </div>
                    <div className="mt-2">
                      <StarRating
                        value={ratingSummary?.average_rating || 5.0}
                        size="md"
                        readOnly
                      />
                    </div>
                  </div>

                  <div className="mt-4 pt-3 border-t border-amber-100 flex items-center justify-between text-xs text-slate-600 font-semibold">
                    <span>{t('buyer.dashboard.totalVerifiedReviews', 'Total Verified Reviews')}</span>
                    <span className="px-2 py-0.5 bg-white rounded-md shadow-sm font-bold text-slate-800">
                      {ratingSummary?.total_reviews || 0}
                    </span>
                  </div>
                </div>

                {/* Rating Distribution (5★ to 1★ %) */}
                <div className="p-5 bg-slate-50 rounded-2xl border border-slate-100 flex flex-col justify-center space-y-2">
                  <span className="text-xs font-bold text-slate-600 block mb-1">
                    {t('buyer.dashboard.ratingDistribution', 'Rating Distribution')}
                  </span>
                  {[5, 4, 3, 2, 1].map((stars) => {
                    const count = ratingSummary?.rating_distribution?.[stars.toString()] || 0;
                    const total = ratingSummary?.total_reviews || 0;
                    const pct = total > 0 ? Math.round((count / total) * 100) : stars === 5 ? 100 : 0;
                    return (
                      <div key={stars} className="flex items-center gap-2 text-xs">
                        <span className="w-6 font-bold text-slate-600 text-right">{stars}★</span>
                        <div className="flex-1 h-2 bg-slate-200 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-amber-400 rounded-full dashboard-progress-bar"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <span className="w-10 text-[11px] text-slate-500 text-right font-medium">
                          {pct}%
                        </span>
                      </div>
                    );
                  })}
                </div>

                {/* Category Breakdown Scorecards */}
                <div className="p-5 bg-slate-50 rounded-2xl border border-slate-100 space-y-2.5">
                  <span className="text-xs font-bold text-slate-600 block mb-1">
                    {t('buyer.dashboard.categoryPerformance', 'Category Performance')}
                  </span>
                  {[
                    { key: 'Communication', label: t('domain.reviewCategory.communication', 'Communication') },
                    { key: 'Payment Reliability', label: t('domain.reviewCategory.payment_reliability', 'Payment Reliability') },
                    { key: 'Pickup / Delivery Experience', label: t('domain.reviewCategory.pickup_delivery_experience', 'Pickup & Delivery') },
                    { key: 'Professional Behaviour', label: t('domain.reviewCategory.professional_behaviour', 'Professional Behaviour') }
                  ].map((cat) => {
                    const val = ratingSummary?.category_averages?.[cat.key] || 5.0;
                    return (
                      <div key={cat.key} className="flex items-center justify-between text-xs p-1.5 bg-white rounded-xl border border-slate-100 hover:border-amber-200 transition-colors">
                        <span className="font-semibold text-slate-700">{cat.label}</span>
                        <div className="flex items-center gap-1">
                          <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                          <span className="font-extrabold text-slate-800">{Number(val).toFixed(1)}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Recent Verified Reviews List */}
              <div className="space-y-3 pt-2 border-t border-slate-100">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <h4 className="text-xs font-extrabold text-slate-700 uppercase tracking-wider">
                    {t('buyer.dashboard.recentFeedback', 'Recent Verified Farmer Feedback ({count})', { count: reviews.length })}
                  </h4>
                  <span className="text-[11px] text-slate-400 italic">
                    {t('buyer.dashboard.immutableNotice', 'Reviews are strictly verified and cannot be modified by buyers')}
                  </span>
                </div>

                {reviews.length === 0 ? (
                  <div className="p-6 bg-slate-50 rounded-2xl text-center text-slate-400 text-xs space-y-1">
                    <Award className="w-8 h-8 mx-auto text-slate-300" />
                    <p className="font-semibold text-slate-600">{t('buyer.dashboard.noReviewsTitle', 'No farmer reviews received yet')}</p>
                    <p className="text-[11px] text-slate-400">
                      {t('buyer.dashboard.noReviewsDesc', 'Once you finalize and complete purchase offers, farmer ratings will appear here.')}
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {reviews.slice(0, 5).map((rev) => (
                      <div
                        key={rev.id}
                        className="p-4 bg-slate-50 rounded-2xl border border-slate-100 space-y-2 text-xs dashboard-card-hover hover:border-slate-300 transition-colors"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <div className="w-7 h-7 rounded-full bg-emerald-100 text-emerald-800 flex items-center justify-center font-bold text-xs">
                              {rev.reviewer_name ? rev.reviewer_name.charAt(0) : 'F'}
                            </div>
                            <div>
                              <strong className="text-slate-900 block font-bold">
                                {rev.reviewer_name || t('buyer.dashboard.verifiedFarmer', 'Verified Farmer')}
                              </strong>
                              <span className="text-[10px] text-emerald-700 font-semibold flex items-center gap-1">
                                <ShieldCheck className="w-3 h-3" /> {t('buyer.dashboard.verifiedParticipant', 'Verified Trade Participant')}
                              </span>
                            </div>
                          </div>

                          <div className="flex items-center gap-3">
                            <StarRating value={rev.rating} size="sm" readOnly />
                            <span className="text-[11px] text-slate-400">
                              {formatDate(rev.created_at, language)}
                            </span>
                          </div>
                        </div>

                        {rev.comment && (
                          <p className="text-slate-600 bg-white p-2.5 rounded-xl border border-slate-100 italic">
                            "{rev.comment}"
                          </p>
                        )}

                        {rev.category_ratings && Object.keys(rev.category_ratings).length > 0 && (
                          <div className="flex flex-wrap gap-2 pt-1">
                            {Object.entries(rev.category_ratings).map(([cat, val]: [string, any]) => (
                              <span
                                key={cat}
                                className="text-[10px] font-semibold bg-white px-2 py-0.5 rounded-md border border-slate-200/60 text-slate-600"
                              >
                                {translateDomainValue('reviewCategory', cat, t)}: <strong className="text-slate-800">{val}★</strong>
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </Card>
      </MotionItem>
    </MotionPage>
  );
};
