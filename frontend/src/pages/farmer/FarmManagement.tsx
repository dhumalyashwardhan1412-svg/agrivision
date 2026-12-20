import React, { useState, useEffect } from 'react';
import { Sprout, Plus, MapPin, Droplets, Wallet, Layers, Trash2, Edit3, CheckCircle } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { PageHeader } from '../../components/ui/PageHeader';
import { CardSkeleton } from '../../components/ui/Skeleton';
import { ErrorAlert } from '../../components/ui/ErrorAlert';
import { EmptyState } from '../../components/ui/EmptyState';
import { useToast } from '../../components/ui/Toast';
import { useConfirm } from '../../components/ui/ConfirmModal';
import { farmApi } from '../../services/farmApi';
import { useAuth } from '../../context/AuthContext';
import { Farm } from '../../types';
import { formatINR } from '../../utils/formatters';
import { useLanguage } from '../../context/LanguageContext';
import { translateDomainValue } from '../../utils/i18nDomain';

export const FarmManagement: React.FC = () => {
  const { user } = useAuth();
  const { t } = useLanguage();
  const toast = useToast();
  const confirmAction = useConfirm();
  const [farms, setFarms] = useState<Farm[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [locationName, setLocationName] = useState('');
  const [state, setState] = useState(user?.state || 'Maharashtra');
  const [district, setDistrict] = useState(user?.district || 'Pune');
  const [village, setVillage] = useState('');
  const [area, setArea] = useState(user?.farmer_profile?.total_land_area?.toString() || user?.total_farm_land?.toString() || '5.0');
  const [soilType, setSoilType] = useState('Alluvial');
  const [waterSource, setWaterSource] = useState(user?.farmer_profile?.irrigation_source || user?.irrigation_source || 'Borewell');
  const [irrigation, setIrrigation] = useState(user?.farmer_profile?.irrigation_source || user?.irrigation_source || 'Drip');
  const [budget, setBudget] = useState('75000');
  const [isLoading, setIsLoading] = useState(false);
  const [isFetchingFarms, setIsFetchingFarms] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);

  const loadFarms = async () => {
    setIsFetchingFarms(true);
    setFetchError(null);
    try {
      const data = await farmApi.getMyFarms();
      setFarms(data);
    } catch (err) {
      console.error('Failed to load farms', err);
      setFetchError(t('farms.loadError', 'Unable to load your farm profiles right now.'));
    } finally {
      setIsFetchingFarms(false);
    }
  };

  useEffect(() => {
    loadFarms();
  }, []);

  const handleCreateFarm = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    try {
      await farmApi.createFarm({
        name,
        location_name: locationName,
        state,
        district,
        village,
        total_area_acres: parseFloat(area) || 1.0,
        primary_soil_type: soilType,
        water_source: waterSource,
        irrigation_system: irrigation,
        budget_inr: parseFloat(budget) || 50000,
        latitude: 30.9010,
        longitude: 75.8573,
      });
      setIsModalOpen(false);
      toast.success(t('farms.createdToast', 'Farm profile created successfully.'));
      await loadFarms();
    } catch (err) {
      console.error('Failed to create farm', err);
      toast.error(t('farms.saveError', 'Failed to save farm profile.'));
    } finally {
      setIsLoading(false);
    }
  };

  const handleDeleteFarm = async (farmId: number, farmName: string) => {
    const confirmed = await confirmAction({
      title: t('farms.deleteConfirmTitle', 'Delete Farm Profile'),
      message: t('farms.deleteConfirmMsg', 'Are you sure you want to delete {name}? Related recommendations will be removed.', { name: farmName }),
      confirmLabel: t('common.delete', 'Delete'),
      variant: 'danger',
    });
    if (!confirmed) return;
    try {
      await farmApi.deleteFarm(farmId);
      toast.success(t('farms.deletedToast', 'Farm profile removed.'));
      await loadFarms();
    } catch (err) {
      console.error('Failed to delete farm', err);
      toast.error(t('farms.saveError', 'Failed to remove farm profile.'));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        variant="farmer"
        badge={t('farms.badge', 'LAND & SOIL REGISTRY')}
        badgeIcon={Sprout}
        title={t('farms.title', 'Farm & Land Profiling')}
        subtitle={t('farms.subtitle', 'Register land parcels, soil texture, water sources, and seasonal budgets for precision AI guidance.')}
        actions={
          <Button variant="secondary" icon={Plus} onClick={() => setIsModalOpen(true)}>
            {t('farms.registerNew', 'Register New Farm')}
          </Button>
        }
      />

      {/* Farms List */}
      {isFetchingFarms ? (
        <CardSkeleton count={2} columns="grid-cols-1 md:grid-cols-2 gap-6" />
      ) : fetchError ? (
        <ErrorAlert
          variant="card"
          title={t('farmer.dashboardUnavailable', 'Could Not Load Farm Profiles')}
          message={fetchError}
          onRetry={loadFarms}
        />
      ) : farms.length === 0 ? (
        <EmptyState
          icon={Sprout}
          title={t('farms.emptyTitle', 'No Farms Registered Yet')}
          description={t('farms.emptyDesc', 'Register your first farm parcel to unlock AI crop recommendations and schedules.')}
          actionLabel={t('farms.registerNew', 'Register New Farm')}
          onAction={() => setIsModalOpen(true)}
        />
      ) : (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {farms.map((farm) => (
          <Card key={farm.id} className="p-6 space-y-5 border-slate-200/90 flex flex-col justify-between">
            <div className="space-y-3">
              <div className="flex items-start justify-between">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-agri-700 bg-agri-50 px-2 py-0.5 rounded">
                    {t('farms.farmIndex', 'Farm #{id}', { id: farm.id })}
                  </span>
                  <h3 className="text-xl font-bold text-slate-900 mt-1">{farm.name}</h3>
                  <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                    <MapPin className="w-3.5 h-3.5 text-slate-400" />
                    <span>{farm.location_name}, {farm.district}, {translateDomainValue('states', farm.state, t)}</span>
                  </p>
                </div>
                <div className="p-3 rounded-2xl bg-emerald-50 text-emerald-700">
                  <Sprout className="w-6 h-6" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-3 border-t border-slate-100 text-xs">
                <div className="p-3 bg-slate-50 rounded-xl">
                  <span className="text-slate-400 block text-[10px] uppercase font-bold">{t('farms.totalLandArea', 'Total Land Area')}</span>
                  <span className="font-extrabold text-slate-900 text-base">{farm.total_area_acres} {t('common.acres', 'Acres')}</span>
                </div>
                <div className="p-3 bg-slate-50 rounded-xl">
                  <span className="text-slate-400 block text-[10px] uppercase font-bold">{t('farms.soilTexture', 'Soil Texture')}</span>
                  <span className="font-extrabold text-slate-900 text-base">{translateDomainValue('soilType', farm.primary_soil_type, t)}</span>
                </div>
                <div className="p-3 bg-slate-50 rounded-xl">
                  <span className="text-slate-400 block text-[10px] uppercase font-bold">{t('farms.irrigationSystem', 'Irrigation System')}</span>
                  <span className="font-extrabold text-slate-900 text-base">{translateDomainValue('irrigationSystem', farm.irrigation_system, t)}</span>
                </div>
                <div className="p-3 bg-slate-50 rounded-xl">
                  <span className="text-slate-400 block text-[10px] uppercase font-bold">{t('farms.allocatedBudget', 'Allocated Budget')}</span>
                  <span className="font-extrabold text-emerald-700 text-base">{formatINR(farm.budget_inr)}</span>
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
              <span className="text-slate-400 flex items-center gap-1 font-medium">
                <CheckCircle className="w-3.5 h-3.5 text-emerald-600" /> {t('farms.activeEntity', 'Active Farm Entity')}
              </span>
              <button
                onClick={() => handleDeleteFarm(farm.id, farm.name)}
                aria-label={t('farms.deleteConfirmTitle', 'Delete Farm Profile')}
                className="p-2 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 transition"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </Card>
        ))}
      </div>
      )}

      {/* Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={t('farms.modalTitle', 'Register New Farm Profile')}
        description={t('farms.modalDesc', 'Add agronomic land and irrigation parameters for personalized crop advisory.')}
        maxWidth="lg"
      >
        <form onSubmit={handleCreateFarm} className="space-y-4 text-xs sm:text-sm">
          <Input
            label={t('farms.farmName', 'Farm Name')}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={t('farms.farmNamePlaceholder', 'e.g. Green Valley Plot A')}
            required
          />
          <Input
            label={t('farms.locationName', 'Village / Location Name')}
            value={locationName}
            onChange={(e) => setLocationName(e.target.value)}
            placeholder={t('farms.locationPlaceholder', 'e.g. Baramati')}
            required
          />

          <div className="grid grid-cols-2 gap-3">
            <Input label={t('auth.state', 'State')} value={state} onChange={(e) => setState(e.target.value)} required />
            <Input label={t('auth.district', 'District')} value={district} onChange={(e) => setDistrict(e.target.value)} required />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Input
              label={t('auth.farmLand', 'Total Land Area (Acres)')}
              type="number"
              step="0.5"
              value={area}
              onChange={(e) => setArea(e.target.value)}
              required
            />
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">{t('farms.primarySoilType', 'Primary Soil Type')}</label>
              <select
                value={soilType}
                onChange={(e) => setSoilType(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-agri-600/30"
              >
                <option value="Loamy">{translateDomainValue('soilType', 'Loamy', t)}</option>
                <option value="Alluvial">{translateDomainValue('soilType', 'Alluvial', t)}</option>
                <option value="Black Cotton">{translateDomainValue('soilType', 'Black Cotton', t)}</option>
                <option value="Red Soil">{translateDomainValue('soilType', 'Red', t)}</option>
                <option value="Clay Loam">{translateDomainValue('soilType', 'Clay', t)}</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">{t('farms.waterSource', 'Water Source')}</label>
              <select
                value={waterSource}
                onChange={(e) => setWaterSource(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-agri-600/30"
              >
                <option value="Borewell">{translateDomainValue('irrigationSystem', 'Borewell', t)}</option>
                <option value="Canal">{translateDomainValue('irrigationSystem', 'Canal', t)}</option>
                <option value="River">River / Stream</option>
                <option value="Rainfed">{translateDomainValue('irrigationSystem', 'Rainfed', t)}</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">{t('farms.irrigationSystem', 'Irrigation System')}</label>
              <select
                value={irrigation}
                onChange={(e) => setIrrigation(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-agri-600/30"
              >
                <option value="Drip">{translateDomainValue('irrigationSystem', 'Drip Irrigation', t)}</option>
                <option value="Sprinkler">{translateDomainValue('irrigationSystem', 'Sprinkler', t)}</option>
                <option value="Flood">Flood / Furrow</option>
                <option value="Rainfed">{translateDomainValue('irrigationSystem', 'Rainfed', t)}</option>
              </select>
            </div>
          </div>

          <Input
            label={t('farms.allocatedBudgetInr', 'Allocated Input Budget (₹)')}
            type="number"
            value={budget}
            onChange={(e) => setBudget(e.target.value)}
            required
          />

          <div className="pt-4 flex items-center justify-end gap-3 border-t border-slate-100">
            <Button variant="outline" type="button" onClick={() => setIsModalOpen(false)}>
              {t('common.cancel', 'Cancel')}
            </Button>
            <Button variant="primary" type="submit" isLoading={isLoading}>
              {t('farms.saveFarmProfile', 'Save Farm Profile')}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
