import React, { useState, useEffect } from 'react';
import { Wrench, MapPin, Store, Phone, Clock, Star, ShieldCheck, Plus, Calendar, CheckCircle2 } from 'lucide-react';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { PageHeader } from '../../components/ui/PageHeader';
import { Modal } from '../../components/ui/Modal';
import { Input } from '../../components/ui/Input';
import { ErrorAlert } from '../../components/ui/ErrorAlert';
import { AgriMap } from '../../components/maps/AgriMap';
import { marketApi } from '../../services/marketApi';
import { farmApi } from '../../services/farmApi';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../components/ui/Toast';
import { Shop, Equipment, Farm, EquipmentRental } from '../../types';
import { formatINR } from '../../utils/formatters';
import { useLanguage } from '../../context/LanguageContext';
import { translateDomainValue } from '../../utils/i18nDomain';

export const EquipmentAndShops: React.FC = () => {
  const { user } = useAuth();
  const { t } = useLanguage();
  const toast = useToast();
  const [farms, setFarms] = useState<Farm[]>([]);
  const [activeFarm, setActiveFarm] = useState<Farm | null>(null);
  const [shops, setShops] = useState<Shop[]>([]);
  const [equipmentList, setEquipmentList] = useState<Equipment[]>([]);
  const [myRentals, setMyRentals] = useState<EquipmentRental[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedEquipment, setSelectedEquipment] = useState<Equipment | null>(null);
  const [isRentModalOpen, setIsRentModalOpen] = useState(false);
  const [startDate, setStartDate] = useState(new Date().toISOString().split('T')[0]);
  const [endDate, setEndDate] = useState(new Date(Date.now() + 86400000 * 2).toISOString().split('T')[0]);
  const [rentalNotes, setRentalNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const loadData = async (preferredFarmId?: number) => {
    setIsLoading(true);
    setError(null);
    try {
      const [farmList, eqData, rentals] = await Promise.all([
        farmApi.getMyFarms().catch(() => []),
        marketApi.getEquipment(),
        marketApi.getMyRentals(),
      ]);
      setFarms(farmList);
      const farm = preferredFarmId
        ? farmList.find((f) => f.id === preferredFarmId) || farmList[0] || null
        : farmList[0] || null;
      setActiveFarm(farm);

      const lat = farm?.latitude || user?.latitude || 18.5204;
      const lng = farm?.longitude || user?.longitude || 73.8567;
      const shopData = await marketApi.getShops({ user_lat: lat, user_lng: lng });

      setShops(shopData);
      setEquipmentList(eqData);
      setMyRentals(rentals);
    } catch (err) {
      console.error('Failed to load equipment and shops', err);
      setError(t('machinery.loadError', 'Unable to load nearby agricultural dealers and rental fleet right now.'));
    } finally {
      setIsLoading(false);
    }
  };

  const handleSelectFarm = async (farmId: number) => {
    const chosen = farms.find((f) => f.id === farmId) || null;
    setActiveFarm(chosen);
    if (!chosen) return;
    try {
      const lat = chosen.latitude || user?.latitude || 18.5204;
      const lng = chosen.longitude || user?.longitude || 73.8567;
      const shopData = await marketApi.getShops({ user_lat: lat, user_lng: lng });
      setShops(shopData);
    } catch (err) {
      console.error('Failed to refresh nearby shops for farm', err);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleBookRental = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEquipment) return;
    setIsSubmitting(true);
    try {
      await marketApi.rentEquipment({
        equipment_id: selectedEquipment.id,
        start_date: new Date(startDate).toISOString(),
        end_date: new Date(endDate).toISOString(),
        notes: rentalNotes,
      });
      setIsRentModalOpen(false);
      await loadData();
      toast.success(t('machinery.bookingConfirmed', 'Booking confirmed for {name}!', { name: selectedEquipment.name }), t('machinery.confirmBooking', 'Rental Booked'));
    } catch (err) {
      console.error('Rental failed', err);
      toast.error(t('machinery.bookingFailed', 'Failed to book rental.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <PageHeader
        variant="farmer"
        badge={t('machinery.badge', 'FARM MECHANIZATION & INPUT DEALERS')}
        badgeIcon={Wrench}
        title={t('machinery.title', 'Machinery Rentals & Nearby Agricultural Stores')}
        subtitle={t('machinery.subtitle', 'Rent high-efficiency tractors, laser levelers, and drone sprayers, or locate certified seed & fertilizer outlets.')}
        actions={
          farms.length > 1 ? (
            <select
              aria-label={t('machinery.centerMapAria', 'Center map on farm')}
              value={activeFarm?.id || ''}
              onChange={(e) => handleSelectFarm(Number(e.target.value))}
              className="rounded-xl border border-slate-700 bg-slate-800 text-white px-3 py-2 text-xs font-bold focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
            >
              {farms.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>
          ) : undefined
        }
      />

      {error && (
        <ErrorAlert
          variant="card"
          title={t('farmer.dashboardUnavailable', 'Could Not Load Map & Dealers')}
          message={error}
          onRetry={() => loadData(activeFarm?.id)}
        />
      )}

      {/* Leaflet Interactive Map */}
      {isLoading ? (
        <div className="h-[480px] rounded-3xl bg-slate-200/70 animate-pulse motion-reduce:animate-none" />
      ) : (
        <div className="h-[480px]">
          <AgriMap
            centerLat={activeFarm?.latitude || user?.latitude || 18.5204}
            centerLng={activeFarm?.longitude || user?.longitude || 73.8567}
            shops={shops}
            farmLat={activeFarm?.latitude || user?.latitude || 18.5204}
            farmLng={activeFarm?.longitude || user?.longitude || 73.8567}
            farmName={activeFarm?.name || (user?.full_name ? `${user.full_name.split(' ')[0]}` : t('machinery.myFarmFallback', 'My Farm'))}
          />
        </div>
      )}

      {/* Farm Equipment Available for Rent */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-xl font-extrabold text-slate-900">{t('machinery.rentalListTitle', 'Custom Hiring Centers & Machinery Rental')}</h3>
            <p className="text-xs text-slate-500">{t('machinery.subtitle', 'Rent tractors, rotavators, harvesters, and find nearby certified agricultural input dealers.')}</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {equipmentList.map((eq) => (
            <Card key={eq.id} className="p-0 overflow-hidden flex flex-col justify-between border-slate-200/90 hover:border-amber-500 hover:shadow-xl transition-all">
              <div className="relative h-44 bg-slate-100">
                <img
                  src={eq.image_url || 'https://images.unsplash.com/photo-1595246140625-573b715d11dc?w=600&auto=format&fit=crop&q=80'}
                  alt={eq.name}
                  className="w-full h-full object-cover"
                />
                <div className="absolute top-3 left-3">
                  <Badge variant="amber" size="sm">{translateDomainValue('category', eq.category, t)}</Badge>
                </div>
                {eq.power_hp && eq.power_hp > 0 && (
                  <div className="absolute bottom-3 right-3 bg-black/80 backdrop-blur-md text-white text-[11px] font-bold px-2 py-0.5 rounded-md">
                    {t('machinery.hpEngine', '{hp} HP Engine', { hp: eq.power_hp })}
                  </div>
                )}
              </div>

              <div className="p-5 space-y-3 flex-1 flex flex-col justify-between">
                <div>
                  <h4 className="font-bold text-slate-900 text-base">{eq.name}</h4>
                  <p className="text-xs text-slate-500 line-clamp-2 mt-1 leading-relaxed">{eq.description}</p>
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                  <div>
                    <span className="text-[10px] text-slate-400 block uppercase font-bold">{t('machinery.dailyRentalRate', 'Daily Rental Rate')}</span>
                    <span className="text-lg font-extrabold text-amber-700">{formatINR(eq.daily_rental_rate_inr)}</span>
                    <span className="text-xs text-slate-500"> / {t('common.day', 'day')}</span>
                  </div>

                  <Button
                    size="sm"
                    variant="amber"
                    icon={Wrench}
                    onClick={() => {
                      setSelectedEquipment(eq);
                      setIsRentModalOpen(true);
                    }}
                  >
                    {t('machinery.rentNow', 'Rent Now')}
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      </div>

      {/* Nearby Agri Shops Cards */}
      <div className="space-y-4 pt-4">
        <h3 className="text-xl font-extrabold text-slate-900">{t('machinery.nearbyShops', 'Nearby Certified Input Dealers')} ({shops.length})</h3>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {shops.map((shop) => (
            <Card key={shop.id} className="p-5 space-y-3 border-slate-200/90 flex flex-col justify-between">
              <div className="space-y-2">
                <div className="flex items-start justify-between">
                  <div>
                    <Badge variant="blue" size="sm">{translateDomainValue('category', shop.shop_type, t)}</Badge>
                    <h4 className="font-bold text-slate-900 text-base mt-1">{shop.shop_name}</h4>
                    <p className="text-xs text-slate-500 mt-0.5">{shop.address}</p>
                  </div>
                </div>

                <div className="flex items-center justify-between text-xs text-slate-600 pt-2 border-t border-slate-100">
                  <span className="flex items-center gap-1 text-amber-600 font-bold">
                    <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" /> {shop.rating}
                  </span>
                  <span className="font-bold text-slate-800">{shop.distance_km || 3.5} km</span>
                </div>
              </div>

              <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                <a
                  href={`tel:${shop.contact_phone}`}
                  className="flex-1 py-2 text-xs font-bold text-center bg-slate-900 text-white rounded-xl hover:bg-slate-800 transition flex items-center justify-center gap-1.5"
                >
                  <Phone className="w-3.5 h-3.5" /> {t('machinery.callStore', 'Call Store')}
                </a>
              </div>
            </Card>
          ))}
        </div>
      </div>

      {/* Rent Booking Modal */}
      {selectedEquipment && (
        <Modal
          isOpen={isRentModalOpen}
          onClose={() => setIsRentModalOpen(false)}
          title={t('machinery.rentModalTitle', 'Rent {name}', { name: selectedEquipment.name })}
          description={t('machinery.bookRental', 'Book Equipment Rental')}
          maxWidth="md"
        >
          <form onSubmit={handleBookRental} className="space-y-4 text-xs sm:text-sm">
            <div className="p-3 bg-amber-50 rounded-xl border border-amber-200/80 flex items-center justify-between">
              <div>
                <span className="text-[10px] uppercase font-bold text-amber-800 block">{t('machinery.rentalRateLabel', 'Rental Rate')}</span>
                <span className="font-extrabold text-base text-amber-900">{formatINR(selectedEquipment.daily_rental_rate_inr)} / {t('common.day', 'day')}</span>
              </div>
              <Badge variant="amber" size="sm">{t('machinery.availableImmediately', 'Available Immediately')}</Badge>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Input
                label={t('machinery.startDate', 'Rental Start Date')}
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                required
              />
              <Input
                label={t('machinery.returnDate', 'Rental Return Date')}
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">{t('machinery.specialInstructions', 'Special Instructions / Operator Request')}</label>
              <textarea
                value={rentalNotes}
                onChange={(e) => setRentalNotes(e.target.value)}
                placeholder={t('machinery.specialInstructionsPlaceholder', 'e.g. Need operator with rotavator attachment...')}
                rows={3}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-agri-600/30"
              />
            </div>

            <div className="pt-4 flex items-center justify-end gap-3 border-t border-slate-100">
              <Button variant="outline" type="button" onClick={() => setIsRentModalOpen(false)}>
                {t('common.cancel', 'Cancel')}
              </Button>
              <Button variant="amber" type="submit" isLoading={isSubmitting}>
                {t('machinery.confirmBooking', 'Confirm Rental Booking')}
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
};
