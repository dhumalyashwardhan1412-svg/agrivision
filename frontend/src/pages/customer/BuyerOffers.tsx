import React, { useState, useEffect } from 'react';
import {
  Inbox,
  ArrowRightLeft,
  CheckCircle2,
  XCircle,
  Clock,
  Phone,
  MapPin,
  Star,
  Package,
  RefreshCw,
  Send,
  Check
} from 'lucide-react';
import { offersApi } from '../../services/offersApi';
import { reviewsApi } from '../../services/reviewsApi';
import { Offer } from '../../types';
import { NegotiationTimeline } from '../../components/common/NegotiationTimeline';
import { StarRating } from '../../components/common/StarRating';
import { PageHeader } from '../../components/ui/PageHeader';
import { Button } from '../../components/ui/Button';
import { CardSkeleton } from '../../components/ui/Skeleton';
import { ErrorAlert } from '../../components/ui/ErrorAlert';
import { EmptyState } from '../../components/ui/EmptyState';
import { useToast } from '../../components/ui/Toast';
import { useConfirm } from '../../components/ui/ConfirmModal';

export const CustomerBuyerOffers: React.FC = () => {
  const [offers, setOffers] = useState<Offer[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const toast = useToast();
  const confirmAction = useConfirm();

  // Counter Modal
  const [counteringOffer, setCounteringOffer] = useState<Offer | null>(null);
  const [counterPrice, setCounterPrice] = useState<number>(0);
  const [counterMessage, setCounterMessage] = useState<string>('');
  const [submittingCounter, setSubmittingCounter] = useState<boolean>(false);

  // Review Modal
  const [reviewingOffer, setReviewingOffer] = useState<Offer | null>(null);
  const [reviewRating, setReviewRating] = useState<number>(5);
  const [commRating, setCommRating] = useState<number>(5);
  const [qualRating, setQualRating] = useState<number>(5);
  const [delRating, setDelRating] = useState<number>(5);
  const [reviewComment, setReviewComment] = useState<string>('');
  const [submittingReview, setSubmittingReview] = useState<boolean>(false);
  const [reviewSuccess, setReviewSuccess] = useState<boolean>(false);

  const fetchOffers = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await offersApi.getOffers();
      setOffers(data);
    } catch (err) {
      console.error('Failed to load offers:', err);
      setError('Unable to load your direct trade offers right now. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOffers();
  }, []);

  const handleAccept = async (offer: Offer) => {
    const confirmed = await confirmAction({
      title: 'Accept Final Terms',
      message: `Accept final terms at ₹${offer.offered_price}/${offer.unit}?`,
      confirmLabel: 'Accept Terms',
      variant: 'primary',
    });
    if (!confirmed) return;
    try {
      const updated = await offersApi.acceptOffer(offer.id);
      setOffers((prev) => prev.map((o) => (o.id === offer.id ? updated : o)));
      toast.success('Offer accepted successfully.');
    } catch (err: any) {
      toast.error(err.response?.data?.detail || 'Failed to accept offer');
    }
  };

  const handleReject = async (offer: Offer) => {
    const confirmed = await confirmAction({
      title: 'Decline Proposal',
      message: `Decline this proposal for ${offer.produce_name}?`,
      confirmLabel: 'Decline',
      variant: 'danger',
    });
    if (!confirmed) return;
    try {
      const updated = await offersApi.rejectOffer(offer.id);
      setOffers((prev) => prev.map((o) => (o.id === offer.id ? updated : o)));
      toast.info('Proposal declined.');
    } catch (err: any) {
      toast.error(err.response?.data?.detail || 'Failed to decline offer');
    }
  };

  const handleOpenCounter = (offer: Offer) => {
    setCounteringOffer(offer);
    setCounterPrice(offer.offered_price);
    setCounterMessage('');
  };

  const submitCounter = async () => {
    if (!counteringOffer || counterPrice <= 0) return;
    setSubmittingCounter(true);
    try {
      const updated = await offersApi.counterOffer(counteringOffer.id, {
        counter_price: counterPrice,
        message: counterMessage
      });
      setOffers((prev) => prev.map((o) => (o.id === counteringOffer.id ? updated : o)));
      setCounteringOffer(null);
      toast.success('Counter offer sent to farmer.');
    } catch (err: any) {
      toast.error(err.response?.data?.detail || 'Failed to send counter offer');
    } finally {
      setSubmittingCounter(false);
    }
  };

  const submitReview = async () => {
    if (!reviewingOffer) return;
    setSubmittingReview(true);
    try {
      await reviewsApi.submitReview({
        review_type: 'BUYER_TO_FARMER',
        offer_id: reviewingOffer.id,
        target_user_id: reviewingOffer.farmer_user_id || reviewingOffer.farmer_id,
        rating: reviewRating,
        category_ratings: {
          Communication: commRating,
          'Produce Quality': qualRating,
          Delivery: delRating,
          Overall: reviewRating
        },
        comment: reviewComment
      });
      setReviewSuccess(true);
      setTimeout(() => {
        setReviewingOffer(null);
        setReviewSuccess(false);
      }, 1500);
    } catch (err: any) {
      toast.error(err.response?.data?.detail || 'Failed to submit farmer rating');
    } finally {
      setSubmittingReview(false);
    }
  };

  const filteredOffers = offers.filter((o) => {
    if (statusFilter !== 'ALL' && o.status !== statusFilter) return false;
    return true;
  });

  return (
    <div className="space-y-6 pb-12">
      {/* Top Banner */}
      <PageHeader
        variant="buyer"
        badge="Direct Trade Engine"
        badgeIcon={ArrowRightLeft}
        title="Negotiations & Offers with Farmers"
        subtitle="Track direct farmer proposals, counter-offer prices, inspect quality grades, and rate growers upon successful delivery."
        actions={
          <Button
            variant="secondary"
            size="sm"
            icon={RefreshCw}
            onClick={fetchOffers}
            disabled={loading}
            isLoading={loading}
          >
            Refresh Offers
          </Button>
        }
      />

      {/* Filter Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {['ALL', 'PENDING', 'COUNTERED', 'ACCEPTED', 'COMPLETED', 'REJECTED'].map((st) => (
          <button
            key={st}
            onClick={() => setStatusFilter(st)}
            className={`px-3.5 py-1.5 text-xs font-bold rounded-xl transition ${
              statusFilter === st
                ? 'bg-slate-900 text-white shadow-sm'
                : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            {st === 'ALL' ? 'All Offers' : st.charAt(0) + st.slice(1).toLowerCase()}
          </button>
        ))}
      </div>

      {/* Offers List */}
      {loading ? (
        <CardSkeleton count={3} columns="grid-cols-1 gap-4" />
      ) : error ? (
        <ErrorAlert
          variant="card"
          title="Could Not Load Offers"
          message={error}
          onRetry={fetchOffers}
        />
      ) : filteredOffers.length === 0 ? (
        <EmptyState
          icon={Inbox}
          title="No Active Offers Found"
          description="You have no negotiations matching this filter. Post a requirement or browse live produce listings."
          actionLabel={statusFilter !== 'ALL' ? 'Show All Offers' : 'Browse Marketplace'}
          actionTo={statusFilter === 'ALL' ? '/marketplace' : undefined}
          onAction={statusFilter !== 'ALL' ? () => setStatusFilter('ALL') : undefined}
        />
      ) : (
        <div className="space-y-6">
          {filteredOffers.map((offer) => (
            <div
              key={offer.id}
              className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm hover:shadow-md transition space-y-5"
            >
              {/* Header */}
              <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-100">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded">
                      {offer.offer_code}
                    </span>
                    <span
                      className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${
                        offer.status === 'ACCEPTED'
                          ? 'bg-emerald-100 text-emerald-800'
                          : offer.status === 'COUNTERED'
                          ? 'bg-amber-100 text-amber-800'
                          : offer.status === 'COMPLETED'
                          ? 'bg-blue-100 text-blue-800'
                          : offer.status === 'REJECTED'
                          ? 'bg-rose-100 text-rose-800'
                          : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {offer.status}
                    </span>
                  </div>
                  <h3 className="text-lg font-bold text-slate-800">{offer.produce_name}</h3>
                </div>

                <div className="text-right">
                  <span className="text-xs text-slate-400 font-medium block">Current Price</span>
                  <div className="flex items-baseline justify-end gap-1">
                    <span className="text-2xl font-black text-emerald-700">
                      ₹{offer.offered_price.toLocaleString('en-IN')}
                    </span>
                    <span className="text-xs text-slate-500 font-medium">{offer.price_unit}</span>
                  </div>
                  <span className="text-xs text-slate-500 font-semibold block">
                    Total: ₹{(offer.offered_price * offer.quantity).toLocaleString('en-IN')}
                  </span>
                </div>
              </div>

              {/* Deal Info */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 p-4 bg-slate-50 rounded-xl border border-slate-100 text-xs">
                <div>
                  <span className="text-slate-400 block font-medium">Quantity:</span>
                  <span className="font-bold text-slate-800 text-sm mt-0.5 block">
                    {offer.quantity} {offer.unit}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block font-medium">Farmer:</span>
                  <span className="font-bold text-slate-800 text-sm mt-0.5 block">
                    {offer.farmer_name || 'Verified Farmer'}
                  </span>
                  {offer.farmer_phone && (
                    <span className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5">
                      <Phone className="w-3 h-3" /> {offer.farmer_phone}
                    </span>
                  )}
                </div>
                <div>
                  <span className="text-slate-400 block font-medium">Delivery Preference:</span>
                  <span className="font-bold text-slate-800 text-sm mt-0.5 block">
                    {offer.delivery_preference}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block font-medium">Farm Location:</span>
                  <span className="font-bold text-slate-800 text-sm mt-0.5 block">
                    {offer.location || 'Local Farm'}
                  </span>
                </div>
              </div>

              {/* Negotiation Timeline */}
              <div className="space-y-2">
                <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Timeline & Communication
                </h4>
                <NegotiationTimeline negotiations={offer.negotiations} />
              </div>

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-100">
                <div className="text-xs text-slate-400">
                  Last active: {new Date(offer.created_at).toLocaleDateString()}
                </div>

                <div className="flex items-center gap-2">
                  {offer.status === 'PENDING' || offer.status === 'COUNTERED' ? (
                    <>
                      <button
                        onClick={() => handleReject(offer)}
                        className="flex items-center gap-1.5 px-3 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold rounded-xl transition"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>Decline</span>
                      </button>

                      <button
                        onClick={() => handleOpenCounter(offer)}
                        className="flex items-center gap-1.5 px-4 py-2 bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold rounded-xl shadow-sm transition"
                      >
                        <ArrowRightLeft className="w-3.5 h-3.5" />
                        <span>Counter Offer</span>
                      </button>

                      <button
                        onClick={() => handleAccept(offer)}
                        className="flex items-center gap-1.5 px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-md shadow-emerald-600/20 transition"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Accept Price</span>
                      </button>
                    </>
                  ) : offer.status === 'COMPLETED' || offer.status === 'ACCEPTED' ? (
                    <button
                      onClick={() => setReviewingOffer(offer)}
                      className="flex items-center gap-1.5 px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-sm transition"
                    >
                      <Star className="w-3.5 h-3.5 fill-amber-300 text-amber-300" />
                      <span>Rate Farmer Produce & Delivery</span>
                    </button>
                  ) : null}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Counter Offer Modal */}
      {counteringOffer && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-sm"
          onClick={(e) => {
            if (e.target === e.currentTarget) setCounteringOffer(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            className="bg-white rounded-2xl max-w-md w-full max-h-[90vh] overflow-y-auto p-4 sm:p-6 space-y-4 shadow-2xl border border-slate-100"
          >
            <h3 className="font-bold text-lg text-slate-800">
              Propose Counter Price
            </h3>
            <p className="text-xs text-slate-500">
              Offer Code: {counteringOffer.offer_code} • {counteringOffer.produce_name}
            </p>

            <div className="space-y-3 pt-2">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Counter Price (₹/{counteringOffer.unit})
                </label>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 font-bold">₹</span>
                  <input
                    type="number"
                    value={counterPrice}
                    onChange={(e) => setCounterPrice(Number(e.target.value))}
                    className="w-full pl-8 pr-4 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-500 font-bold text-slate-800"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Message to Farmer
                </label>
                <textarea
                  rows={3}
                  value={counterMessage}
                  onChange={(e) => setCounterMessage(e.target.value)}
                  placeholder="e.g. Willing to purchase entire lot if price is ₹2,100 with farmgate pickup on Thursday."
                  className="w-full p-3 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                onClick={() => setCounteringOffer(null)}
                className="px-4 py-2 text-xs font-bold text-slate-500 hover:text-slate-700 rounded-xl"
              >
                Cancel
              </button>
              <button
                onClick={submitCounter}
                disabled={submittingCounter || counterPrice <= 0}
                className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-sm transition"
              >
                {submittingCounter ? 'Sending...' : 'Send Counter Offer'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Farmer Rating Modal */}
      {reviewingOffer && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-sm"
          onClick={(e) => {
            if (e.target === e.currentTarget) setReviewingOffer(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            className="bg-white rounded-2xl max-w-md w-full max-h-[90vh] overflow-y-auto p-4 sm:p-6 space-y-4 shadow-2xl border border-slate-100"
          >
            <h3 className="font-bold text-lg text-slate-800">
              Rate Farmer & Harvest Quality
            </h3>
            <p className="text-xs text-slate-500">
              Farmer: {reviewingOffer.farmer_name || 'Grower'} • {reviewingOffer.produce_name}
            </p>

            {reviewSuccess ? (
              <div className="text-center py-6 space-y-2 text-emerald-600">
                <Check className="w-10 h-10 mx-auto bg-emerald-100 p-2 rounded-full" />
                <h4 className="font-bold text-base">Farmer Review Submitted!</h4>
                <p className="text-xs text-slate-500">Your feedback builds reputation and fair pricing across AgriVision.</p>
              </div>
            ) : (
              <>
                <div className="space-y-3 pt-2">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-2.5 bg-slate-50 rounded-xl border border-slate-100">
                    <span className="text-xs font-semibold text-slate-700">Overall Rating</span>
                    <StarRating value={reviewRating} onChange={setReviewRating} size="md" />
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-2.5 bg-slate-50 rounded-xl border border-slate-100">
                    <span className="text-xs font-semibold text-slate-700">Produce Freshness & Quality</span>
                    <StarRating value={qualRating} onChange={setQualRating} size="sm" />
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-2.5 bg-slate-50 rounded-xl border border-slate-100">
                    <span className="text-xs font-semibold text-slate-700">Communication & Responsiveness</span>
                    <StarRating value={commRating} onChange={setCommRating} size="sm" />
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-2.5 bg-slate-50 rounded-xl border border-slate-100">
                    <span className="text-xs font-semibold text-slate-700">Delivery & Handover Promptness</span>
                    <StarRating value={delRating} onChange={setDelRating} size="sm" />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Review Comments
                    </label>
                    <textarea
                      rows={3}
                      value={reviewComment}
                      onChange={(e) => setReviewComment(e.target.value)}
                      placeholder="Produce was fresh, neatly packed, and accurate weights verified..."
                      className="w-full p-3 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                  <button
                    onClick={() => setReviewingOffer(null)}
                    className="px-4 py-2 text-xs font-bold text-slate-500 hover:text-slate-700 rounded-xl"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={submitReview}
                    disabled={submittingReview}
                    className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-sm transition"
                  >
                    {submittingReview ? 'Submitting...' : 'Submit Review'}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
export default CustomerBuyerOffers;
