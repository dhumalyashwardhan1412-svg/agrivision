import React, { useState, useEffect } from 'react';
import { Package, CheckCircle2, MapPin, CreditCard, ShieldCheck, XCircle, Clock } from 'lucide-react';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { PageHeader } from '../../components/ui/PageHeader';
import { CardSkeleton } from '../../components/ui/Skeleton';
import { ErrorAlert } from '../../components/ui/ErrorAlert';
import { EmptyState } from '../../components/ui/EmptyState';
import { OrderStatusBadge } from '../../components/marketplace/OrderStatusBadge';
import { OrderPaymentModal } from '../../components/marketplace/OrderPaymentModal';
import { marketplaceApi } from '../../services/marketplaceApi';
import { Order } from '../../types';
import { formatINR, formatDate } from '../../utils/formatters';
import { useLanguage } from '../../context/LanguageContext';
import { translateCropName, translateDomainValue } from '../../utils/i18nDomain';

const isCodMethod = (method?: string) => {
  const norm = (method || '').trim().toUpperCase();
  return norm === 'COD' || norm === 'CASH ON DELIVERY';
};

export const CustomerOrders: React.FC = () => {
  const { t, language } = useLanguage();
  const [orders, setOrders] = useState<Order[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [activePaymentOrderId, setActivePaymentOrderId] = useState<number | null>(null);

  const loadOrders = async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const data = await marketplaceApi.getMyOrders();
      setOrders(data);
    } catch (err) {
      console.error('Failed to load orders', err);
      setLoadError(t('buyer.orders.loadError', 'Unable to load your order history right now. Please try again.'));
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadOrders();
  }, []);

  return (
    <div className="space-y-6">
      {/* Header */}
      <PageHeader
        variant="buyer"
        badge={t('buyer.orders.badge', 'BUYER ORDERS & HARVEST DISPATCH')}
        badgeIcon={Package}
        title={t('buyer.orders.title', 'My Direct Farm Orders & Tracking')}
        subtitle={t('buyer.orders.subtitle', 'Real-time order, payment, and harvest delivery updates directly from verified farmers.')}
      />

      {/* Orders List */}
      <div className="space-y-4">
        {isLoading && orders.length === 0 ? (
          <CardSkeleton count={3} columns="grid-cols-1 gap-4" />
        ) : loadError ? (
          <ErrorAlert
            variant="card"
            title={t('buyer.orders.loadErrorTitle', 'Could Not Load Orders')}
            message={loadError}
            onRetry={loadOrders}
          />
        ) : orders.length === 0 ? (
          <EmptyState
            icon={Package}
            title={t('buyer.dashboard.noOrdersTitle', 'No Orders Placed Yet')}
            description={t('buyer.orders.noOrdersDesc', 'Browse our fresh harvest marketplace and order directly from farmers.')}
            actionLabel={t('nav.marketplace', 'Browse Marketplace')}
            actionTo="/marketplace"
          />
        ) : (
          orders.map((order) => {
            const pStatus = (order.payment_status || 'PENDING').toUpperCase();
            const isPaid = pStatus === 'PAID';
            const isCancelled = pStatus === 'CANCELLED' || order.status === 'CANCELLED';
            const isFailed = pStatus === 'FAILED';
            const canCompletePayment = !isPaid && !isCancelled && !isCodMethod(order.payment_method);

            return (
              <Card key={order.id} className="p-6 border-slate-200/90 space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-slate-900">{t('buyer.dashboard.orderHash', 'Order #{num}', { num: order.order_number })}</span>
                      <OrderStatusBadge status={order.status} />
                      {isPaid ? (
                        <Badge variant="green" size="sm">
                          <CheckCircle2 className="w-3 h-3 mr-1 inline" />
                          {t('buyer.orders.paid', 'PAID')}
                        </Badge>
                      ) : isFailed ? (
                        <Badge variant="red" size="sm">
                          <XCircle className="w-3 h-3 mr-1 inline" />
                          {t('buyer.orders.paymentFailed', 'PAYMENT FAILED')}
                        </Badge>
                      ) : isCancelled ? (
                        <Badge variant="slate" size="sm">{t('buyer.orders.paymentCancelled', 'PAYMENT CANCELLED')}</Badge>
                      ) : (
                        <Badge variant="amber" size="sm">
                          <Clock className="w-3 h-3 mr-1 inline" />
                          {t('buyer.orders.paymentPending', 'PAYMENT PENDING')}
                        </Badge>
                      )}
                      {order.payment_mode === 'TEST_MODE' && (
                        <Badge variant="amber" size="sm">{t('sales.testMode', 'TEST MODE')}</Badge>
                      )}
                    </div>
                    <span className="text-xs text-slate-400 mt-1 block">
                      {t('buyer.orders.placedOn', 'Placed on {date}', { date: formatDate(order.created_at, language) })}
                      {order.farmer_name ? ` ${t('buyer.orders.farmerPrefix', '· Farmer: {name}', { name: order.farmer_name })}` : ''}
                    </span>
                  </div>

                  <div className="text-left sm:text-right">
                    <span className="text-[10px] uppercase font-bold text-slate-400 block">{t('buyer.orders.totalAmount', 'Total Amount')}</span>
                    <span className="text-xl font-extrabold text-emerald-700">{formatINR(order.total_amount_inr)}</span>
                    <span className="text-xs text-slate-500 font-medium block">
                      {t('buyer.orders.methodPrefix', 'Method: {method}', { method: order.payment_method })}
                    </span>
                    {order.payment_reference && (
                      <span className="text-[11px] font-mono text-emerald-700 font-semibold block">
                        {t('buyer.orders.refPrefix', 'Ref: {ref}', { ref: order.payment_reference })}
                      </span>
                    )}
                  </div>
                </div>

                {/* Order Items Table */}
                <div className="space-y-2">
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">{t('buyer.orders.harvestedProduce', 'Harvested Produce:')}</span>
                  <div className="space-y-2">
                    {order.items.map((item) => (
                      <div key={item.id} className="flex justify-between items-center p-3 bg-slate-50 rounded-xl text-xs">
                        <div>
                          <strong className="text-slate-900">{translateCropName(item.item_title || item.crop_name, t) || t('buyer.orders.freshProduce', 'Fresh Produce')}</strong>
                          <span className="text-slate-500 ml-2">
                            {t('buyer.orders.qtyPrefix', 'Qty: {qty}', { qty: `${item.quantity} ${translateDomainValue('unit', item.unit, t)}` })} &times; {formatINR(item.unit_price)}
                          </span>
                        </div>
                        <span className="font-mono font-bold text-slate-800">{formatINR(item.total_price || item.subtotal_inr || 0)}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Delivery Details + Pending Payment CTA */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 bg-slate-50 rounded-2xl text-xs text-slate-600">
                  <div className="flex items-start gap-2">
                    <MapPin className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                    <div>
                      <strong className="text-slate-800">{t('buyer.orders.deliveringTo', 'Delivering to:')}</strong>{' '}
                      {order.delivery_name || order.delivery_contact_name} ({order.delivery_phone || order.delivery_contact_phone})
                      <div className="text-slate-500">
                        {order.delivery_address}, {order.delivery_city}, {order.delivery_pincode}
                      </div>
                    </div>
                  </div>

                  {canCompletePayment && (
                    <Button
                      size="sm"
                      variant="primary"
                      icon={order.payment_method.toUpperCase().includes('UPI') ? ShieldCheck : CreditCard}
                      onClick={() => setActivePaymentOrderId(order.id)}
                    >
                      {isFailed ? t('buyer.orders.retryPayment', 'Retry Payment') : t('buyer.orders.completePayment', 'Complete Payment')}
                    </Button>
                  )}
                </div>
              </Card>
            );
          })
        )}
      </div>

      <OrderPaymentModal
        isOpen={Boolean(activePaymentOrderId)}
        orderId={activePaymentOrderId}
        onClose={() => setActivePaymentOrderId(null)}
        onOrderUpdated={() => {
          loadOrders();
        }}
      />
    </div>
  );
};
