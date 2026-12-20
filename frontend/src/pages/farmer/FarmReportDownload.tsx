import React, { useState, useEffect } from 'react';
import { FileText, Download, ShieldCheck, CheckCircle2, Sprout, Sparkles, Printer, ArrowLeft } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { PageHeader } from '../../components/ui/PageHeader';
import { reportApi } from '../../services/reportApi';
import { farmApi } from '../../services/farmApi';
import { cropApi } from '../../services/cropApi';
import { Farm, CropRecommendation } from '../../types';
import { formatINR, formatDate } from '../../utils/formatters';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../components/ui/Toast';
import { useLanguage } from '../../context/LanguageContext';
import {
  localizeRecommendationCopy,
  translateCropName,
  translateDomainValue,
} from '../../utils/i18nDomain';

export const FarmReportDownload: React.FC = () => {
  const { user } = useAuth();
  const { t, language } = useLanguage();
  const toast = useToast();
  const [farms, setFarms] = useState<Farm[]>([]);
  const [selectedFarm, setSelectedFarm] = useState<Farm | null>(null);
  const [recommendations, setRecommendations] = useState<CropRecommendation[]>([]);
  const [isDownloading, setIsDownloading] = useState(false);

  useEffect(() => {
    const init = async () => {
      try {
        const farmList = await farmApi.getMyFarms();
        setFarms(farmList);
        if (farmList.length > 0) {
          setSelectedFarm(farmList[0]);
          const recs = await cropApi.getRecommendationsForFarm(farmList[0].id);
          setRecommendations(recs);
        }
      } catch (err) {
        console.error(err);
      }
    };
    init();
  }, []);

  const handleDownloadPDF = async () => {
    if (!selectedFarm) return;
    setIsDownloading(true);
    try {
      await reportApi.downloadFarmReportPDF(selectedFarm.id);
    } catch (err) {
      console.error('Download err', err);
      toast.error(t('reports.pdfFailed', 'Failed to generate PDF report. Please try again.'));
    } finally {
      setIsDownloading(false);
    }
  };

  const topRec = recommendations.length > 0 ? recommendations[0] : null;
  const localizedTop = topRec ? localizeRecommendationCopy(topRec, t, language) : null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <PageHeader
        variant="farmer"
        badge={t('reports.badge', 'CERTIFIED AGRONOMIC INTELLIGENCE')}
        badgeIcon={FileText}
        title={t('reports.title', 'Smart Farm Advisory & Soil Report')}
        subtitle={t('reports.subtitle', 'Generate and download an official decision-support farm dossier for crop planning and financial review.')}
        actions={
          <Button
            variant="white"
            size="lg"
            className="font-extrabold shadow-lg"
            icon={Download}
            onClick={handleDownloadPDF}
            isLoading={isDownloading}
          >
            {t('reports.downloadPdf', 'Download PDF Report')}
          </Button>
        }
      />

      {/* Live Visual Dossier Preview */}
      <Card className="p-8 max-w-4xl mx-auto border-2 border-slate-300/80 shadow-2xl bg-white space-y-8">
        {/* Report Header */}
        <div className="border-b-2 border-slate-900 pb-6 flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-agri-800 text-white flex items-center justify-center shadow-md">
              <Sprout className="w-7 h-7" />
            </div>
            <div>
              <h2 className="text-2xl font-black tracking-tight text-slate-900">{t('reports.dossierTitle', 'AgriVision Smart Farm Report')}</h2>
              <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                {t('reports.certifiedFooter', 'AgriVision Certified Decision-Support Intelligence Document')}
              </p>
            </div>
          </div>

          <div className="text-right text-xs text-slate-500">
            <span className="font-bold text-slate-900 block">{t('reports.reportRef', 'Report Ref:')} #AGR-{selectedFarm?.id || 101}-{Date.now().toString().slice(-4)}</span>
            <span>{t('common.date', 'Date')}: {formatDate(new Date().toISOString(), language)}</span>
          </div>
        </div>

        {/* Farmer & Farm Summary */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 p-4 bg-slate-50 rounded-2xl border border-slate-200 text-xs">
          <div>
            <span className="text-[10px] text-slate-400 font-bold uppercase block">{t('reports.farmProfile', 'Farm Profile')}</span>
            <strong className="text-slate-900 text-sm block mt-0.5">
              {selectedFarm?.name || (user?.full_name ? `${user.full_name.split(' ')[0]}` : t('farmer.defaultFarmName', 'Registered Farm'))}
            </strong>
          </div>
          <div>
            <span className="text-[10px] text-slate-400 font-bold uppercase block">{t('reports.location', 'Location')}</span>
            <strong className="text-slate-900 text-sm block mt-0.5">
              {selectedFarm?.district || user?.district || t('reports.location', 'Location')}, {translateDomainValue('states', selectedFarm?.state || user?.state || '', t)}
            </strong>
          </div>
          <div>
            <span className="text-[10px] text-slate-400 font-bold uppercase block">{t('reports.totalArea', 'Total Area')}</span>
            <strong className="text-slate-900 text-sm block mt-0.5">
              {selectedFarm?.total_area_acres ?? (user?.farmer_profile?.total_land_area ?? user?.total_farm_land ?? 1.0)} {t('common.acres', 'Acres')}
            </strong>
          </div>
          <div>
            <span className="text-[10px] text-slate-400 font-bold uppercase block">{t('reports.irrigationMode', 'Irrigation Mode')}</span>
            <strong className="text-slate-900 text-sm block mt-0.5">
              {translateDomainValue('irrigationSystem', selectedFarm?.irrigation_system || user?.farmer_profile?.irrigation_source || user?.irrigation_source || 'Borewell', t)} ({translateDomainValue('irrigationSystem', selectedFarm?.water_source || 'Borewell', t)})
            </strong>
          </div>
        </div>

        {/* Top Recommendation Highlight */}
        {topRec && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-base text-slate-900">{t('reports.rankedHeading', 'Ranked Crop Suitability & Financial Projection')}</h3>
              <Badge variant="green" size="sm">{t('recommendations.suitabilityScore', 'Suitability Score')}: {topRec.overall_suitability_score}%</Badge>
            </div>

            <div className="p-5 bg-emerald-50/60 border border-emerald-200/80 rounded-2xl space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="font-bold text-emerald-950 text-base">{translateCropName(topRec.crop.name, t)} ({topRec.crop.scientific_name})</h4>
                  <span className="text-emerald-800 font-medium">{t('recommendations.duration', 'Duration')}: {topRec.crop.duration_days} {t('common.days', 'Days')} • {t('recommendations.season', 'Season')}: {translateDomainValue('season', topRec.crop.growing_season, t)}</span>
                </div>
                <div className="text-right">
                  <span className="text-[10px] uppercase font-bold text-emerald-800 block">{t('recommendations.estNetProfit', 'Est. Net Profit')}</span>
                  <span className="text-xl font-extrabold text-emerald-900">{formatINR(topRec.estimated_profit_inr)}</span>
                </div>
              </div>

              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 text-center pt-2 border-t border-emerald-200/60">
                <div className="bg-white p-2 rounded-xl border border-emerald-100">
                  <span className="text-[9px] font-bold text-slate-400 block">{t('farmer.soilCompatibility', 'Soil')}</span>
                  <strong className="text-slate-800">{topRec.soil_score}%</strong>
                </div>
                <div className="bg-white p-2 rounded-xl border border-emerald-100">
                  <span className="text-[9px] font-bold text-slate-400 block">{t('farmer.climateSuitability', 'Climate')}</span>
                  <strong className="text-slate-800">{topRec.climate_score}%</strong>
                </div>
                <div className="bg-white p-2 rounded-xl border border-emerald-100">
                  <span className="text-[9px] font-bold text-slate-400 block">{t('farmer.waterScore', 'Water')}</span>
                  <strong className="text-slate-800">{topRec.water_score}%</strong>
                </div>
                <div className="bg-white p-2 rounded-xl border border-emerald-100">
                  <span className="text-[9px] font-bold text-slate-400 block">{t('farmer.marketScore', 'Market')}</span>
                  <strong className="text-slate-800">{topRec.market_score}%</strong>
                </div>
                <div className="bg-white p-2 rounded-xl border border-emerald-100">
                  <span className="text-[9px] font-bold text-slate-400 block">{t('farmer.profitScore', 'Profit')}</span>
                  <strong className="text-slate-800">{topRec.profit_score}%</strong>
                </div>
                <div className="bg-white p-2 rounded-xl border border-emerald-100">
                  <span className="text-[9px] font-bold text-slate-400 block">{t('farmer.riskScore', 'Risk')}</span>
                  <strong className="text-emerald-700">{t('farmer.lowRisk', 'Low')} ({topRec.risk_score}%)</strong>
                </div>
              </div>

              <p className="text-emerald-900 pt-1 leading-relaxed">
                <strong>{t('reports.agronomistRationale', 'Agronomist Rationale:')}</strong> {localizedTop?.explanation || topRec.ai_explanation}
              </p>
            </div>
          </div>
        )}

        {/* Verification Footer */}
        <div className="pt-6 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs text-slate-500">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-emerald-600" />
            <span>{t('reports.certifiedFooter', 'AgriVision Certified Decision-Support Intelligence Document')}</span>
          </div>

          <Button variant="primary" icon={Download} onClick={handleDownloadPDF} isLoading={isDownloading}>
            {t('reports.downloadCertified', 'Download Certified PDF')}
          </Button>
        </div>
      </Card>
    </div>
  );
};
