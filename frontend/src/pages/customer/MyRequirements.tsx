import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  FilePlus,
  Users,
  MapPin,
  Calendar,
  DollarSign,
  Package,
  CheckCircle2,
  XCircle,
  Clock,
  Sparkles,
  RefreshCw
} from 'lucide-react';
import { requirementsApi } from '../../services/requirementsApi';
import { offersApi } from '../../services/offersApi';
import { BuyerRequirement, MatchedFarmerItem } from '../../types';
import { MatchingFarmersModal } from '../../components/common/MatchingFarmersModal';
import { PageHeader } from '../../components/ui/PageHeader';
import { Button } from '../../components/ui/Button';
import { CardSkeleton } from '../../components/ui/Skeleton';
import { ErrorAlert } from '../../components/ui/ErrorAlert';
import { EmptyState } from '../../components/ui/EmptyState';
import { useToast } from '../../components/ui/Toast';
import { useConfirm } from '../../components/ui/ConfirmModal';
import { useLanguage } from '../../context/LanguageContext';
import { formatDate } from '../../utils/formatters';
import { translateCropName, translateDomainValue } from '../../utils/i18nDomain';

export const MyRequirements: React.FC = () => {
  const navigate = useNavigate();
  const { t, language } = useLanguage();
  const toast = useToast();
  const confirmAction = useConfirm();
  const [requirements, setRequirements] = useState<BuyerRequirement[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Matching Modal state
  const [activeReq, setActiveReq] = useState<BuyerRequirement | null>(null);
  const [matches, setMatches] = useState<MatchedFarmerItem[]>([]);
  const [isMatchModalOpen, setIsMatchModalOpen] = useState<boolean>(false);
  const [fetchingMatches, setFetchingMatches] = useState<boolean>(false);

  const fetchRequirements = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await requirementsApi.listRequirements({ my_only: true });
      setRequirements(data);
    } catch (err) {
      console.error('Failed to load buyer requirements:', err);
      setError(t('buyer.requirements.loadError', 'Unable to load your purchase requirements right now. Please try again.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRequirements();
  }, []);

  const handleOpenMatches = async (req: BuyerRequirement) => {
    setActiveReq(req);
    setIsMatchModalOpen(true);
    setFetchingMatches(true);
    try {
      const matched = await requirementsApi.getMatchingFarmers(req.id);
      setMatches(matched);
    } catch (err) {
      console.error('Failed to get matching farmers:', err);
    } finally {
      setFetchingMatches(false);
    }
  };

  const handleCloseRequirement = async (id: number) => {
    const confirmed = await confirmAction({
      title: t('buyer.requirements.closeTitle', 'Close Requirement'),
      message: t('buyer.requirements.closeMsg', 'Are you sure you want to close this purchase requirement?'),
      confirmLabel: t('buyer.requirements.closeOrder', 'Close Order'),
      variant: 'danger',
    });
    if (!confirmed) return;
    try {
      const updated = await requirementsApi.closeRequirement(id);
      setRequirements((prev) => prev.map((r) => (r.id === id ? updated : r)));
      toast.info(t('buyer.requirements.closedToast', 'Purchase requirement closed.'));
    } catch (err) {
      toast.error(t('buyer.requirements.closeFailed', 'Failed to close requirement.'));
    }
  };

  const handleSendOfferToMatch = async (match: MatchedFarmerItem) => {
    if (!activeReq) return;
    try {
      await offersApi.createOffer({
        requirement_id: activeReq.id,
        listing_id: match.listing_id,
        farmer_id: match.farmer_id,
        produce_name: match.crop_name,
        quantity: Math.min(match.available_quantity, activeReq.quantity),
        unit: activeReq.unit,
        offered_price: activeReq.target_price,
        delivery_preference: activeReq.delivery_preference,
        message: t('buyer.requirements.directProposalNote', 'Direct proposal from requirement: {title}', { title: activeReq.title })
      });
      toast.success(t('buyer.requirements.offerSentToast', 'Offer sent to {name}!', { name: match.farmer_name }));
      setIsMatchModalOpen(false);
      navigate('/customer/offers');
    } catch (err: any) {
      toast.error(err.response?.data?.detail || t('buyer.requirements.offerFailed', 'Failed to send offer.'));
    }
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Top Banner */}
      <PageHeader
        variant="buyer"
        badge={t('buyer.requirements.badge', 'Buyer Dashboard')}
        badgeIcon={FilePlus}
        title={t('buyer.requirements.title', 'My Sourcing Requirements')}
        subtitle={t('buyer.requirements.subtitle', 'Manage your open purchase orders, match verified regional farmer produce listings, and initiate direct negotiations.')}
        actions={
          <Link to="/customer/post-requirement">
            <Button variant="secondary" size="sm" icon={FilePlus}>
              {t('buyer.requirements.postNew', 'Post New Requirement')}
            </Button>
          </Link>
        }
      />

      {/* Requirements List */}
      {loading ? (
        <CardSkeleton count={3} columns="grid-cols-1 gap-4" />
      ) : error ? (
        <ErrorAlert
          variant="card"
          title={t('buyer.requirements.loadErrorTitle', 'Could Not Load Requirements')}
          message={error}
          onRetry={fetchRequirements}
        />
      ) : requirements.length === 0 ? (
        <EmptyState
          icon={Package}
          title={t('buyer.requirements.emptyTitle', 'No Purchase Requirements Posted Yet')}
          description={t('buyer.requirements.emptyDesc', 'Post your first commodity purchase requirement so regional farmers can respond directly.')}
          actionLabel={t('buyer.requirements.postNow', 'Post Requirement Now')}
          actionTo="/customer/post-requirement"
        />
      ) : (
        <div className="space-y-4">
          {requirements.map((req) => (
            <div
              key={req.id}
              className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm hover:shadow-md transition space-y-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800">
                      {translateCropName(req.crop_name, t)}
                    </span>
                    <span
                      className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${
                        req.status === 'OPEN'
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {translateDomainValue('status', req.status, t)}
                    </span>
                  </div>
                  <h3 className="text-lg font-bold text-slate-800">{req.title}</h3>
                  {req.variety && (
                    <span className="text-xs text-slate-500 block">{t('buyer.requirements.varietyLabel', 'Variety:')} {req.variety}</span>
                  )}
                </div>

                <div className="text-right">
                  <span className="text-xs text-slate-400 block font-medium">{t('buyer.requirements.targetPrice', 'Target Price')}</span>
                  <span className="text-xl font-black text-emerald-700">
                    ₹{req.target_price.toLocaleString('en-IN')}
                  </span>
                  <span className="text-xs text-slate-500 font-medium"> /{translateDomainValue('unit', req.unit, t)}</span>
                </div>
              </div>

              {/* Requirement Details Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3.5 bg-slate-50 rounded-xl border border-slate-100 text-xs">
                <div>
                  <span className="text-slate-400 block font-medium">{t('buyer.requirements.quantityNeeded', 'Quantity Needed:')}</span>
                  <span className="font-bold text-slate-800 text-sm mt-0.5 block">
                    {req.quantity} {translateDomainValue('unit', req.unit, t)}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block font-medium">{t('buyer.requirements.qualityGrade', 'Quality Grade:')}</span>
                  <span className="font-bold text-slate-800 text-sm mt-0.5 block">
                    {req.min_quality_grade}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block font-medium">{t('buyer.requirements.locationLabel', 'Location:')}</span>
                  <span className="font-bold text-slate-800 text-sm mt-0.5 block">
                    {req.location_city}, {translateDomainValue('states', req.state, t)}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block font-medium">{t('buyer.requirements.deliveryMode', 'Delivery Mode:')}</span>
                  <span className="font-bold text-slate-800 text-sm mt-0.5 block">
                    {req.delivery_preference}
                  </span>
                </div>
              </div>

              {req.description && (
                <p className="text-xs text-slate-600 bg-slate-50/50 p-2.5 rounded-lg border border-slate-100">
                  {req.description}
                </p>
              )}

              {/* Actions */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100">
                <div className="text-xs text-slate-400 flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5" />
                  <span>{t('buyer.requirements.postedOn', 'Posted {date}', { date: formatDate(req.created_at, language) })}</span>
                </div>

                <div className="flex items-center gap-2">
                  {req.status === 'OPEN' && (
                    <button
                      onClick={() => handleCloseRequirement(req.id)}
                      className="px-3.5 py-1.5 border border-slate-300 hover:bg-slate-50 text-slate-600 text-xs font-semibold rounded-xl transition"
                    >
                      {t('buyer.requirements.closeOrder', 'Close Order')}
                    </button>
                  )}

                  <button
                    onClick={() => handleOpenMatches(req)}
                    className="flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-sm transition"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{t('buyer.requirements.viewMatchingFarmers', 'View Matching Farmers')}</span>
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Matching Farmers Modal */}
      {activeReq && (
        <MatchingFarmersModal
          requirement={activeReq}
          matches={matches}
          isOpen={isMatchModalOpen}
          onClose={() => setIsMatchModalOpen(false)}
          onSendOffer={handleSendOfferToMatch}
        />
      )}
    </div>
  );
};
export default MyRequirements;
