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

const isCodMethod = (method?: string) => {
  const norm = (method || '').trim().toUpperCase();
  return norm === 'COD' || norm === 'CASH ON DELIVERY';
};

export const CustomerOrders: React.FC = () => {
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
      setLoadError('Unable to load your order history right now. Please try again.');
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
        badge="BUYER ORDERS & HARVEST DISPATCH"
        badgeIcon={Package}
        title="My Direct Farm Orders & Tracking"
        subtitle="Real-time order, payment, and harvest delivery updates directly from verified farmers."
      />

      {/* Orders List */}
      <div className="space-y-4">
        {isLoading && orders.length === 0 ? (
          <CardSkeleton count={3} columns="grid-cols-1 gap-4" />
        ) : loadError ? (
          <ErrorAlert
            variant="card"
            title="Could Not Load Orders"
            message={loadError}
            onRetry={loadOrders}
          />
        ) : orders.length === 0 ? (
          <EmptyState
            icon={Package}
            title="No Orders Placed Yet"
            description="Browse our fresh harvest marketplace and purchase produce directly from verified farmers."
            actionLabel="Browse Marketplace"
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
                      <span className="text-sm font-bold text-slate-900">Order #{order.order_number}</span>
                      <OrderStatusBadge status={order.status} />
                      {isPaid ? (
                        <Badge variant="green" size="sm">
                          <CheckCircle2 className="w-3 h-3 mr-1 inline" />
                          PAID
                        </Badge>
                      ) : isFailed ? (
                        <Badge variant="red" size="sm">
                          <XCircle className="w-3 h-3 mr-1 inline" />
                          PAYMENT FAILED
                        </Badge>
                      ) : isCancelled ? (
                        <Badge variant="slate" size="sm">PAYMENT CANCELLED</Badge>
                      ) : (
                        <Badge variant="amber" size="sm">
                          <Clock className="w-3 h-3 mr-1 inline" />
                          PAYMENT PENDING
                        </Badge>
                      )}
                      {order.payment_mode === 'TEST_MODE' && (
                        <Badge variant="amber" size="sm">TEST MODE</Badge>
                      )}
                    </div>
                    <span className="text-xs text-slate-400 mt-1 block">
                      Placed on {formatDate(order.created_at)}
                      {order.farmer_name ? ` · Farmer: ${order.farmer_name}` : ''}
                    </span>
                  </div>

                  <div className="text-left sm:text-right">
                    <span className="text-[10px] uppercase font-bold text-slate-400 block">Total Amount</span>
                    <span className="text-xl font-extrabold text-emerald-700">{formatINR(order.total_amount_inr)}</span>
                    <span className="text-xs text-slate-500 font-medium block">
                      Method: {order.payment_method}
                    </span>
                    {order.payment_reference && (
                      <span className="text-[11px] font-mono text-emerald-700 font-semibold block">
                        Ref: {order.payment_reference}
                      </span>
                    )}
                  </div>
                </div>

                {/* Order Items Table */}
                <div className="space-y-2">
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">Harvested Produce:</span>
                  <div className="space-y-2">
                    {order.items.map((item) => (
                      <div key={item.id} className="flex justify-between items-center p-3 bg-slate-50 rounded-xl text-xs">
                        <div>
                          <strong className="text-slate-900">{item.item_title || item.crop_name || 'Fresh Produce'}</strong>
                          <span className="text-slate-500 ml-2">
                            Qty: {item.quantity} {item.unit} &times; {formatINR(item.unit_price)}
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
                      <strong className="text-slate-800">Delivering to:</strong>{' '}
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
                      {isFailed ? 'Retry Payment' : 'Complete Payment'}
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
