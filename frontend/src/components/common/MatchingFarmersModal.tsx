import React, { useRef } from 'react';
import { X, CheckCircle2, MapPin, Tag, Package, Send, Star } from 'lucide-react';
import { MatchedFarmerItem, BuyerRequirement } from '../../types';
import { useDialogAccessibility } from '../../hooks/useDialogAccessibility';
import { useLanguage } from '../../context/LanguageContext';
import { translateCropName, translateDomainValue } from '../../utils/i18nDomain';

interface MatchingFarmersModalProps {
  requirement: BuyerRequirement;
  matches: MatchedFarmerItem[];
  isOpen: boolean;
  onClose: () => void;
  onSendOffer: (match: MatchedFarmerItem) => void;
}

export const MatchingFarmersModal: React.FC<MatchingFarmersModalProps> = ({
  requirement,
  matches,
  isOpen,
  onClose,
  onSendOffer
}) => {
  const { t } = useLanguage();
  const dialogRef = useRef<HTMLDivElement | null>(null);
  useDialogAccessibility(isOpen, onClose, dialogRef);

  if (!isOpen) return null;
  const localizedCrop = translateCropName(requirement.crop_name, t);
  const localizedUnit = translateDomainValue('unit', requirement.unit, t);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={t('buyer.requirements.matching.title', 'Matching Farmers for: {crop}', { crop: requirement.title })}
        tabIndex={-1}
        className="bg-white rounded-2xl max-w-3xl w-full max-h-[90vh] overflow-y-auto shadow-2xl border border-slate-100 p-4 sm:p-6 space-y-5 focus:outline-none"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 pb-4 border-b border-slate-100">
          <div className="min-w-0">
            <span className="text-xs font-semibold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800">
              {t('buyer.requirements.matching.badge', 'Target Requirement Match')}
            </span>
            <h2 className="text-lg sm:text-xl font-bold text-slate-800 mt-1 break-words">
              {t('buyer.requirements.matching.title', 'Matching Farmers for: {crop}', { crop: requirement.title })}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {t('buyer.requirements.matching.targetSummary', 'Target: {qty} {unit} of {crop} @ ₹{price}/{unit}', {
                qty: requirement.quantity,
                unit: localizedUnit,
                crop: localizedCrop,
                price: requirement.target_price,
              })}
            </p>
          </div>
          <button
            type="button"
            aria-label={t('buyer.requirements.matching.closeAria', 'Close matching farmers modal')}
            onClick={onClose}
            className="min-w-[40px] min-h-[40px] p-2 inline-flex items-center justify-center text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Matches List */}
        {matches.length === 0 ? (
          <div className="text-center py-10 text-slate-500 space-y-2">
            <Package className="w-10 h-10 mx-auto text-slate-300" />
            <p className="font-semibold text-slate-700">{t('buyer.requirements.matching.noListingsTitle', 'No Direct Farmer Listings Found')}</p>
            <p className="text-xs max-w-md mx-auto">
              {t('buyer.requirements.matching.noListingsDesc', 'Currently no active farmer listings match this crop in your regional radius.')}
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {matches.map((m) => (
              <div
                key={m.listing_id}
                className="bg-slate-50 hover:bg-slate-50/80 border border-slate-200 rounded-xl p-4 transition space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h4 className="font-bold text-base text-slate-800">{m.farmer_name}</h4>
                      <div className="flex items-center gap-0.5 text-xs font-semibold text-amber-500 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                        <Star className="w-3 h-3 fill-amber-400" />
                        <span>{m.rating}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 text-xs text-slate-500 mt-1">
                      <MapPin className="w-3.5 h-3.5 text-slate-400" />
                      <span>{m.farm_location}</span>
                    </div>
                  </div>

                  {/* Match Score Badge */}
                  <div className="flex items-center gap-3 text-right">
                    <div>
                      <span className="text-xs uppercase font-bold text-slate-400 block">{t('buyer.requirements.matching.matchScore', 'Match Score')}</span>
                      <span className="text-xl font-black text-emerald-600">{m.match_score}%</span>
                    </div>
                    <button
                      onClick={() => onSendOffer(m)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-sm transition"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>{t('buyer.requirements.matching.sendOffer', 'Send Offer')}</span>
                    </button>
                  </div>
                </div>

                {/* Offer Stats */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-slate-200/60 text-xs">
                  <div>
                    <span className="text-slate-400 block">{t('buyer.requirements.matching.available', 'Available:')}</span>
                    <span className="font-semibold text-slate-700">{m.available_quantity} {translateDomainValue('unit', m.unit, t)}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block">{t('buyer.requirements.matching.askingPrice', 'Asking Price:')}</span>
                    <span className="font-bold text-emerald-700">₹{m.asking_price}/{translateDomainValue('unit', m.unit, t)}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block">{t('buyer.requirements.post.varietyLabel', 'Variety')}</span>
                    <span className="font-medium text-slate-700">{m.variety || t('buyer.requirements.matching.standard', 'Standard')}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block">{t('buyer.offers.qualitySpec', 'Quality Grade')}</span>
                    <span className="font-medium text-slate-700">{m.quality_grade}</span>
                  </div>
                </div>

                {/* Match Breakdown Criteria */}
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {m.match_breakdown.map((rule, idx) => (
                    <span
                      key={idx}
                      className="inline-flex items-center gap-1 text-[11px] bg-white border border-slate-200 text-slate-600 px-2 py-0.5 rounded-full"
                    >
                      <CheckCircle2 className="w-3 h-3 text-emerald-500 shrink-0" />
                      {rule}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="flex justify-end pt-3 border-t border-slate-100">
          <button
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-800 hover:bg-slate-100 rounded-lg transition"
          >
            {t('common.close', 'Close')}
          </button>
        </div>
      </div>
    </div>
  );
};
