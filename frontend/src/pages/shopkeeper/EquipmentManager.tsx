import React, { useState, useEffect } from 'react';
import { Wrench, Plus, CheckCircle2, ShieldCheck } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { PageHeader } from '../../components/ui/PageHeader';
import { CardSkeleton } from '../../components/ui/Skeleton';
import { ErrorAlert } from '../../components/ui/ErrorAlert';
import { EmptyState } from '../../components/ui/EmptyState';
import { marketApi } from '../../services/marketApi';
import { Equipment } from '../../types';
import { formatINR } from '../../utils/formatters';
import { useLanguage } from '../../context/LanguageContext';
import { translateDomainValue } from '../../utils/i18nDomain';

export const EquipmentManager: React.FC = () => {
  const { t } = useLanguage();
  const [equipment, setEquipment] = useState<Equipment[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const loadEq = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await marketApi.getEquipment();
      setEquipment(data);
    } catch (err) {
      console.error('Failed to load rental machinery:', err);
      setError(t('dealer.equipment.loadError', 'Unable to load machinery fleet right now. Please try again.'));
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadEq();
  }, []);

  return (
    <div className="space-y-6">
      <PageHeader
        variant="dealer"
        badge={t('dealer.equipment.badge', 'MACHINERY & RENTALS')}
        badgeIcon={Wrench}
        title={t('dealer.equipment.title', 'Machinery Fleet & Custom Hiring Management')}
        subtitle={t('dealer.equipment.subtitle', 'Configure hourly and daily rental tariffs, availability slots, and specifications.')}
      />

      {isLoading ? (
        <CardSkeleton count={3} columns="grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6" />
      ) : error ? (
        <ErrorAlert
          variant="card"
          title={t('dealer.equipment.loadErrorTitle', 'Could Not Load Equipment')}
          message={error}
          onRetry={loadEq}
        />
      ) : equipment.length === 0 ? (
        <EmptyState
          icon={Wrench}
          title={t('dealer.equipment.emptyTitle', 'No Rental Machinery Listed')}
          description={t('dealer.equipment.emptyDesc', 'Your custom hiring machinery inventory is currently empty.')}
          actionLabel={t('dealer.equipment.refreshFleet', 'Refresh Fleet')}
          onAction={loadEq}
        />
      ) : (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {equipment.map((eq) => (
          <Card key={eq.id} className="p-5 space-y-4 border-slate-200/90 flex flex-col justify-between">
            <div className="space-y-3">
              <div className="flex items-start justify-between">
                <div>
                  <Badge variant="amber" size="sm">{translateDomainValue('category', eq.category, t)}</Badge>
                  <h4 className="font-bold text-slate-900 text-base mt-1">{eq.name}</h4>
                </div>
                <Badge variant={eq.is_available ? 'green' : 'red'} size="sm">
                  {translateDomainValue('status', eq.is_available ? 'AVAILABLE' : 'RENTED', t)}
                </Badge>
              </div>

              <p className="text-xs text-slate-500 line-clamp-2">{eq.description}</p>

              <div className="grid grid-cols-2 gap-2 p-3 bg-slate-50 rounded-xl text-xs">
                <div>
                  <span className="text-[10px] text-slate-400 block font-bold uppercase">{t('dealer.equipment.dailyTariff', 'Daily Tariff')}</span>
                  <strong className="text-amber-800 text-sm font-extrabold">{formatINR(eq.daily_rental_rate_inr)}</strong>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 block font-bold uppercase">{t('dealer.equipment.hourlyTariff', 'Hourly Tariff')}</span>
                  <strong className="text-slate-800 text-sm font-extrabold">{formatINR(eq.hourly_rental_rate_inr || eq.hourly_rate_inr || 0)}</strong>
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
              <span className="text-slate-500 font-medium">
                {eq.power_hp ? t('dealer.equipment.engineSpec', 'Engine: {hp} HP', { hp: eq.power_hp }) : t('dealer.equipment.electricDrone', 'Electric/Drone')}
              </span>
              <span className="text-emerald-700 font-bold flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" /> {t('dealer.equipment.readyDispatch', 'Ready for dispatch')}
              </span>
            </div>
          </Card>
        ))}
      </div>
      )}
    </div>
  );
};
