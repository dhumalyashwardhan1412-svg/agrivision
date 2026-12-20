import React, { useRef } from 'react';
import { X, CheckCircle2, AlertTriangle, XCircle, ExternalLink, ShieldCheck, FileText } from 'lucide-react';
import { GovernmentScheme, SchemeEligibilityResult } from '../../types';
import { SkeletonText } from '../ui/Skeleton';
import { ErrorAlert } from '../ui/ErrorAlert';
import { useDialogAccessibility } from '../../hooks/useDialogAccessibility';
import { useLanguage } from '../../context/LanguageContext';
import { localizeSchemeFields, translateDomainValue, translateStateName } from '../../utils/i18nDomain';

interface SchemeEligibilityModalProps {
  scheme: GovernmentScheme;
  result: SchemeEligibilityResult | null;
  isOpen: boolean;
  onClose: () => void;
  isLoading?: boolean;
  error?: string | null;
  onRetry?: () => void;
}

export const SchemeEligibilityModal: React.FC<SchemeEligibilityModalProps> = ({
  scheme,
  result,
  isOpen,
  onClose,
  isLoading = false,
  error = null,
  onRetry,
}) => {
  const { t } = useLanguage();
  const dialogRef = useRef<HTMLDivElement | null>(null);
  useDialogAccessibility(isOpen, onClose, dialogRef);

  if (!isOpen) return null;

  const localizedScheme = localizeSchemeFields(scheme, t);
  const isEligible = result?.status === 'ELIGIBLE';
  const isPossibly = result?.status === 'POSSIBLY_ELIGIBLE';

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
        aria-label={localizedScheme.name}
        tabIndex={-1}
        className="bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-2xl border border-slate-100 p-4 sm:p-6 space-y-5 focus:outline-none"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 pb-4 border-b border-slate-100">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800">
                {translateDomainValue('schemeCategory', scheme.category, t)}
              </span>
              <span className="text-xs font-medium px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                {translateDomainValue('governmentType', scheme.government_type, t)} • {translateStateName(scheme.state, t)}
              </span>
            </div>
            <h2 className="text-lg sm:text-xl font-bold text-slate-800 mt-1 break-words">{localizedScheme.name}</h2>
            <p className="text-xs text-slate-500 font-mono mt-0.5">{t('schemes.codeLabel', 'Code:')} {scheme.scheme_code}</p>
          </div>
          <button
            type="button"
            aria-label={t('schemes.modal.closeAria', 'Close eligibility modal')}
            onClick={onClose}
            className="min-w-[40px] min-h-[40px] p-2 inline-flex items-center justify-center text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Loading / Error / Eligibility Status Banner */}
        {isLoading ? (
          <div className="p-4 rounded-xl border border-slate-100 bg-slate-50/80">
            <SkeletonText lines={4} />
          </div>
        ) : error ? (
          <ErrorAlert
            title={t('schemes.modal.checkFailed', 'Eligibility Check Failed')}
            message={error}
            onRetry={onRetry}
          />
        ) : result && (
          <div className={`p-4 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 ${
            isEligible
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : isPossibly
              ? 'bg-amber-50 border-amber-200 text-amber-900'
              : 'bg-rose-50 border-rose-200 text-rose-900'
          }`}>
            <div className="flex items-center gap-3">
              {isEligible ? (
                <CheckCircle2 className="w-7 h-7 text-emerald-600 shrink-0" />
              ) : isPossibly ? (
                <AlertTriangle className="w-7 h-7 text-amber-600 shrink-0" />
              ) : (
                <XCircle className="w-7 h-7 text-rose-600 shrink-0" />
              )}
              <div>
                <h4 className="font-bold text-base">
                  {isEligible
                    ? t('schemes.modal.eligible', 'Eligible for this Scheme')
                    : isPossibly
                    ? t('schemes.modal.possiblyEligible', 'Conditionally / Possibly Eligible')
                    : t('schemes.modal.ineligible', 'Currently Ineligible')}
                </h4>
                <p className="text-xs opacity-90">
                  {isEligible
                    ? t('schemes.modal.eligibleDesc', 'Your registered farm and profile attributes satisfy key scheme criteria.')
                    : isPossibly
                    ? t('schemes.modal.possibleDesc', 'Some criteria could not be auto-verified or require document validation on the official portal.')
                    : t('schemes.modal.ineligibleDesc', 'Your current farm location or land size falls outside the primary criteria.')}
                </p>
              </div>
            </div>

            <div className="text-right shrink-0">
              <span className="text-2xl font-black">{Math.round(result.score_percentage)}%</span>
              <span className="block text-[10px] uppercase font-bold tracking-wider opacity-70">{t('schemes.modal.matchScore', 'Match Score')}</span>
            </div>
          </div>
        )}

        {/* Benefits Breakdown */}
        <div className="space-y-2">
          <h4 className="text-sm font-bold text-slate-800 flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            {t('schemes.modal.benefitsHeading', 'Financial & Material Benefits')}
          </h4>
          <p className="text-xs text-slate-600 bg-slate-50 p-3 rounded-xl border border-slate-100 leading-relaxed">
            {localizedScheme.benefits}
          </p>
        </div>

        {/* Criteria Evaluation */}
        {result && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Matched */}
            <div className="space-y-2">
              <h5 className="text-xs font-bold text-emerald-800 uppercase tracking-wider flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                {t('schemes.modal.matchedCriteria', 'Matched Criteria ({count})', { count: result.matched_criteria.length })}
              </h5>
              <div className="space-y-1.5">
                {result.matched_criteria.map((item, idx) => (
                  <div key={idx} className="text-xs text-slate-700 bg-emerald-50/50 border border-emerald-100 p-2 rounded-lg">
                    {item}
                  </div>
                ))}
              </div>
            </div>

            {/* Unmatched / Cautions */}
            <div className="space-y-2">
              <h5 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />
                {t('schemes.modal.unmatchedCriteria', 'Unmatched / Requirements ({count})', { count: result.unmatched_criteria.length })}
              </h5>
              <div className="space-y-1.5">
                {result.unmatched_criteria.length > 0 ? (
                  result.unmatched_criteria.map((item, idx) => (
                    <div key={idx} className="text-xs text-slate-600 bg-amber-50/40 border border-amber-100 p-2 rounded-lg">
                      {item}
                    </div>
                  ))
                ) : (
                  <div className="text-xs text-slate-500 italic p-2 bg-slate-50 rounded-lg">
                    {t('schemes.modal.noDisqualifying', 'No disqualifying criteria detected.')}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Required Documents */}
        <div className="space-y-1.5">
          <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
            <FileText className="w-3.5 h-3.5 text-slate-500" />
            {t('schemes.modal.documentsHeading', 'Mandatory Documents Needed')}
          </h4>
          <p className="text-xs text-slate-600 bg-slate-50 p-2.5 rounded-lg border border-slate-100">
            {localizedScheme.required_documents}
          </p>
        </div>

        {/* Disclaimer */}
        <div className="p-3 rounded-lg bg-slate-100 text-[11px] text-slate-500 leading-normal border border-slate-200">
          {t('schemes.transparencyDesc', 'AgriVision aggregates official government scheme outlines for awareness. Final verification and disbursement are governed solely by respective government portals.')}
        </div>

        {/* Action Footer */}
        <div className="flex items-center justify-between pt-3 border-t border-slate-100">
          <button
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-800 hover:bg-slate-100 rounded-lg transition"
          >
            {t('common.close', 'Close')}
          </button>

          {scheme.application_url && (
            <a
              href={scheme.application_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-md shadow-emerald-600/20 transition"
            >
              <span>{t('schemes.modal.applyPortal', 'Apply on Official Portal')}</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}
        </div>
      </div>
    </div>
  );
};
