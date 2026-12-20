import React from 'react';
import { Truck, CheckCircle2 } from 'lucide-react';
import { OrderStatus } from '../../types';
import { Badge } from '../ui/Badge';
import { useLanguage } from '../../context/LanguageContext';

interface OrderStatusBadgeProps {
  status: OrderStatus;
}

export const OrderStatusBadge: React.FC<OrderStatusBadgeProps> = ({ status }) => {
  const { t } = useLanguage();
  switch (status) {
    case 'PENDING':
      return <Badge variant="amber">{t('domain.status.pending_confirmation', 'PENDING CONFIRMATION')}</Badge>;
    case 'CONFIRMED':
      return <Badge variant="blue">{t('domain.status.order_confirmed', 'ORDER CONFIRMED')}</Badge>;
    case 'PACKED':
      return <Badge variant="purple">{t('domain.status.harvested_packed', 'HARVESTED & PACKED')}</Badge>;
    case 'IN_TRANSIT':
      return <Badge variant="amber" icon={Truck}>{t('domain.status.in_transit', 'IN TRANSIT')}</Badge>;
    case 'DELIVERED':
      return <Badge variant="green" icon={CheckCircle2}>{t('domain.status.delivered', 'DELIVERED')}</Badge>;
    case 'CANCELLED':
      return <Badge variant="red">{t('domain.status.cancelled', 'CANCELLED')}</Badge>;
    default:
      return <Badge variant="slate">{status}</Badge>;
  }
};
