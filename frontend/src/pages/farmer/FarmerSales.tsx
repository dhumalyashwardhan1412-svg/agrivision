import React, { useState, useEffect } from 'react';
import { ShoppingBag, Plus, PackageCheck, Truck, CheckCircle2, User, Phone, MapPin, Trash2 } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Tabs } from '../../components/ui/Tabs';
import { PageHeader } from '../../components/ui/PageHeader';
import { CardSkeleton } from '../../components/ui/Skeleton';
import { ErrorAlert } from '../../components/ui/ErrorAlert';
import { EmptyState } from '../../components/ui/EmptyState';
import { useToast } from '../../components/ui/Toast';
import { OrderStatusBadge } from '../../components/marketplace/OrderStatusBadge';
import { CreateListingModal } from '../../components/marketplace/CreateListingModal';
import { marketplaceApi } from '../../services/marketplaceApi';
import { CropListing, Order, OrderStatus } from '../../types';
import { formatINR, formatDate } from '../../utils/formatters';
import { useLanguage } from '../../context/LanguageContext';
import { translateDomainValue } from '../../utils/i18nDomain';

export const FarmerSales: React.FC = () => {
  const { t, language } = useLanguage();
  const toast = useToast();
  const [activeTab, setActiveTab] = useState<'ORDERS' | 'LISTINGS'>('ORDERS');
  const [listings, setListings] = useState<CropListing[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);

  const loadData = async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const [myListings, myOrders] = await Promise.all([
        marketplaceApi.getMyListings(),
        marketplaceApi.getFarmerOrders(),
      ]);
      setListings(myListings);
      setOrders(myOrders);
    } catch (err) {
      console.error('Failed to load farmer sales data', err);
      setLoadError(t('sales.loadError', 'Unable to load your produce sales and orders right now.'));
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleUpdateStatus = async (orderId: number, nextStatus: OrderStatus) => {
    setStatusError(null);
    try {
      await marketplaceApi.updateOrderStatus(orderId, nextStatus);
      toast.success(t('sales.orderUpdated', 'Order updated to {status}.', { status: translateDomainValue('status', nextStatus, t) }));
      await loadData();
    } catch (err: any) {
      console.error('Failed to update status', err);
      const msg = err?.response?.data?.detail || t('sales.orderUpdateFailed', 'Order status update failed.');
      setStatusError(msg);
      toast.error(msg);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <PageHeader
        variant="farmer"
        badge={t('sales.badge', 'DIRECT FARM COMMERCE ENGINE')}
        badgeIcon={ShoppingBag}
        title={t('sales.title', 'Produce Sales & Buyer Orders')}
        subtitle={t('sales.subtitle', 'Manage incoming buyer produce orders, dispatch status, and your active marketplace harvest listings.')}
        actions={
          <Button
            variant="secondary"
            icon={Plus}
            onClick={() => setIsCreateModalOpen(true)}
          >
            {t('sales.publishListing', 'Publish Harvest Listing')}
          </Button>
        }
      />

      {/* Mode Tabs */}
      <Tabs
        tabs={[
          { id: 'ORDERS', label: `${t('sales.ordersReceivedTab', 'Customer Orders Received')} (${orders.length})`, icon: PackageCheck },
          { id: 'LISTINGS', label: `${t('sales.activeListingsTab', 'My Active Produce Listings')} (${listings.length})`, icon: ShoppingBag },
        ]}
        activeTab={activeTab}
        onChange={(id) => setActiveTab(id as 'ORDERS' | 'LISTINGS')}
      />

      {loadError ? (
        <ErrorAlert
          variant="card"
          title={t('farmer.dashboardUnavailable', 'Unable to Load Produce Sales')}
          message={loadError}
          onRetry={loadData}
        />
      ) : isLoading ? (
        <CardSkeleton count={3} columns="grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6" />
      ) : activeTab === 'ORDERS' ? (
        <div className="space-y-4">
          {statusError && (
            <ErrorAlert
              message={statusError}
              onDismiss={() => setStatusError(null)}
            />
          )}
          {orders.length === 0 ? (
            <EmptyState
              icon={PackageCheck}
              title={t('sales.noOrdersTitle', 'No Buyer Orders Received Yet')}
              description={t('sales.noOrdersDesc', 'Publish fresh harvest listings so verified buyers can order directly from your farm.')}
              actionLabel={t('sales.publishListing', 'Publish Harvest Listing')}
              onAction={() => setIsCreateModalOpen(true)}
            />
          ) : (
            orders.map((ord) => {
              const pStatus = (ord.payment_status || 'PENDING').toUpperCase();
              return (
              <Card key={ord.id} className="p-6 border-slate-200/90 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold text-slate-500">{t('sales.orderNumber', 'Order #{num}', { num: ord.order_number })}</span>
                      <OrderStatusBadge status={ord.status} />
                      <Badge
                        variant={pStatus === 'PAID' ? 'green' : pStatus === 'FAILED' ? 'red' : pStatus === 'CANCELLED' ? 'slate' : 'amber'}
                        size="sm"
                      >
                        {t('sales.paymentPrefix', 'Payment: {status}', { status: translateDomainValue('status', pStatus, t) })}
                      </Badge>
                      {ord.payment_mode === 'TEST_MODE' && (
                        <Badge variant="amber" size="sm">{t('sales.testMode', 'TEST MODE')}</Badge>
                      )}
                    </div>
                    <span className="text-xs text-slate-400 mt-0.5 block">
                      {t('sales.placedOnMethod', 'Placed on {date} · Method: {method}', { date: formatDate(ord.created_at, language), method: ord.payment_method })}
                      {ord.payment_reference ? ` · ${ord.payment_reference}` : ''}
                    </span>
                  </div>

                  <div className="text-left sm:text-right">
                    <span className="text-[10px] uppercase font-bold text-slate-400 block">{t('sales.totalPayout', 'Total Payout')}</span>
                    <span className="text-xl font-extrabold text-emerald-700">{formatINR(ord.total_amount_inr)}</span>
                  </div>
                </div>

                {/* Items & Buyer Details */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                  <div className="space-y-2 p-3.5 bg-slate-50 rounded-2xl">
                    <span className="font-bold text-slate-800 uppercase text-[10px] block">{t('sales.orderItems', 'Order Items:')}</span>
                    {ord.items.map((item) => (
                      <div key={item.id} className="flex justify-between items-center text-slate-700 font-semibold">
                        <span>{item.item_title || item.crop_name || t('common.noData', 'Fresh Produce')} &times; {item.quantity} {translateDomainValue('unit', item.unit, t)}</span>
                        <span className="font-mono">{formatINR(item.total_price || item.subtotal_inr || 0)}</span>
                      </div>
                    ))}
                  </div>

                  <div className="space-y-1.5 p-3.5 bg-slate-50 rounded-2xl">
                    <span className="font-bold text-slate-800 uppercase text-[10px] block">{t('sales.deliveryBuyer', 'Delivery & Buyer:')}</span>
                    <p className="font-bold text-slate-900">
                      {ord.delivery_name || ord.delivery_contact_name} ({ord.delivery_phone || ord.delivery_contact_phone})
                    </p>
                    <p className="text-slate-600 flex items-start gap-1">
                      <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                      <span>{ord.delivery_address}, {ord.delivery_city}, {ord.delivery_pincode}</span>
                    </p>
                  </div>
                </div>

                {/* Order Status Action Controls */}
                <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <span className="text-slate-500 font-medium">{t('sales.updateOrderState', 'Update Order State:')}</span>
                  <div className="flex flex-wrap gap-2">
                    {ord.status === 'PENDING' && (
                      <Button
                        size="sm"
                        variant="primary"
                        icon={CheckCircle2}
                        onClick={() => handleUpdateStatus(ord.id, 'CONFIRMED')}
                      >
                        {t('sales.acceptConfirmOrder', 'Accept & Confirm Order')}
                      </Button>
                    )}
                    {ord.status === 'CONFIRMED' && (
                      <Button
                        size="sm"
                        variant="secondary"
                        icon={PackageCheck}
                        onClick={() => handleUpdateStatus(ord.id, 'PACKED')}
                      >
                        {t('sales.markHarvestedPacked', 'Mark as Harvested & Packed')}
                      </Button>
                    )}
                    {ord.status === 'PACKED' && (
                      <Button
                        size="sm"
                        variant="amber"
                        icon={Truck}
                        onClick={() => handleUpdateStatus(ord.id, 'IN_TRANSIT')}
                      >
                        {t('sales.dispatchTransit', 'Dispatch / In Transit')}
                      </Button>
                    )}
                    {ord.status === 'IN_TRANSIT' && (
                      <Button
                        size="sm"
                        variant="primary"
                        icon={CheckCircle2}
                        onClick={() => handleUpdateStatus(ord.id, 'DELIVERED')}
                      >
                        {t('sales.markDelivered', 'Mark as Delivered')}
                      </Button>
                    )}
                    {ord.status === 'DELIVERED' && (
                      <span className="font-bold text-emerald-700 flex items-center gap-1">
                        <CheckCircle2 className="w-4 h-4" /> {t('sales.orderCompletePaid', 'Order Complete & Paid')}
                      </span>
                    )}
                  </div>
                </div>
              </Card>
              );
            })
          )}
        </div>
      ) : listings.length === 0 ? (
        <EmptyState
          icon={ShoppingBag}
          title={t('sales.noListingsTitle', 'No Active Harvest Listings')}
          description={t('sales.noListingsDesc', 'Publish your produce with farmgate pricing to receive direct orders.')}
          actionLabel={t('sales.publishListing', 'Publish Harvest Listing')}
          onAction={() => setIsCreateModalOpen(true)}
        />
      ) : (
        /* Listings Tab */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {listings.map((item) => (
            <Card key={item.id} className="p-0 overflow-hidden flex flex-col justify-between border-slate-200/90">
              <div className="relative h-44 bg-slate-100">
                <img src={item.image_url} alt={item.title} className="w-full h-full object-cover" />
                <div className="absolute top-3 left-3">
                  {item.is_organic && <Badge variant="green" size="sm">{t('sales.organicBadge', '100% ORGANIC')}</Badge>}
                </div>
              </div>

              <div className="p-5 space-y-3 flex-1 flex flex-col justify-between">
                <div>
                  <h4 className="font-bold text-slate-900 text-base">{item.title}</h4>
                  <p className="text-xs text-slate-500 line-clamp-2 mt-1">{item.description}</p>
                  <div className="mt-2 text-xs font-semibold text-slate-600 flex justify-between">
                    <span>{t('sales.availableStock', 'Available Stock')}:</span>
                    <strong className="text-slate-900">{item.quantity_available} {translateDomainValue('unit', item.unit, t)}</strong>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                  <span className="text-base font-extrabold text-agri-800">{formatINR(item.price_per_unit)}/{translateDomainValue('unit', item.unit, t)}</span>
                  <Badge variant={item.status === 'ACTIVE' ? 'green' : 'slate'} size="sm">
                    {translateDomainValue('status', item.status, t)}
                  </Badge>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Create Listing Modal */}
      <CreateListingModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        onListingCreated={(newListing) => {
          setListings((prev) => [newListing, ...prev]);
          setActiveTab('LISTINGS');
        }}
      />
    </div>
  );
};
