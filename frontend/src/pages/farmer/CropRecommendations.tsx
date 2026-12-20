import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Sprout, Sparkles, Calculator, BookOpen, ShieldAlert, CheckCircle2, Droplets, Clock, Sun, Tag, BarChart3 } from 'lucide-react';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { PageHeader } from '../../components/ui/PageHeader';
import { Progress } from '../../components/ui/Progress';
import { CardSkeleton } from '../../components/ui/Skeleton';
import { ErrorAlert } from '../../components/ui/ErrorAlert';
import { EmptyState } from '../../components/ui/EmptyState';
import { ChartCard } from '../../components/charts/chartUtils';
import { YieldChart } from '../../components/charts/YieldChart';
import { cropApi } from '../../services/cropApi';
import { farmApi } from '../../services/farmApi';
import { CropRecommendation, Farm } from '../../types';
import { formatINR } from '../../utils/formatters';
import { useLanguage } from '../../context/LanguageContext';
import {
  localizeRecommendationCopy,
  translateCropName,
  translateDomainValue,
} from '../../utils/i18nDomain';

export const CropRecommendations: React.FC = () => {
  const navigate = useNavigate();
  const { t, language } = useLanguage();
  const [farms, setFarms] = useState<Farm[]>([]);
  const [selectedFarm, setSelectedFarm] = useState<Farm | null>(null);
  const [recommendations, setRecommendations] = useState<CropRecommendation[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadRecommendations = async (farmId: number) => {
    setIsLoading(true);
    setError(null);
    try {
      const recs = await cropApi.getRecommendationsForFarm(farmId);
      setRecommendations(recs);
    } catch (err) {
      console.error('Failed to load crop recommendations', err);
      setError(t('recommendations.loadError', 'Unable to calculate crop recommendations right now. Please try again.'));
    } finally {
      setIsLoading(false);
    }
  };

  const loadFarmsAndRecommendations = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const myFarms = await farmApi.getMyFarms();
      setFarms(myFarms);
      if (myFarms.length > 0) {
        setSelectedFarm(myFarms[0]);
        await loadRecommendations(myFarms[0].id);
      } else {
        setSelectedFarm(null);
        setRecommendations([]);
        setIsLoading(false);
      }
    } catch (err) {
      console.error('Failed to load farms for recommendations', err);
      setError(t('recommendations.loadError', 'Unable to load your farm profiles. Please try again.'));
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadFarmsAndRecommendations();
  }, []);

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <PageHeader
        variant="farmer"
        badge={t('recommendations.badge', 'HYBRID MULTI-CRITERIA DECISION SYSTEM')}
        badgeIcon={Sparkles}
        title={t('recommendations.pageTitle', 'Top Recommended Crops for {farm}', { farm: selectedFarm?.name || t('recommendations.defaultFarm', 'Your Farm') })}
        subtitle={t('recommendations.subtitle', 'Multi-factor algorithmic ranking based on soil, climate, water, and mandi economics.')}
        actions={
          <div className="flex flex-wrap items-center gap-3">
            {farms.length > 1 && (
              <select
                aria-label={t('recommendations.selectFarmAria', 'Select farm')}
                value={selectedFarm?.id || ''}
                onChange={(e) => {
                  const f = farms.find((farm) => farm.id === parseInt(e.target.value));
                  if (f) {
                    setSelectedFarm(f);
                    loadRecommendations(f.id);
                  }
                }}
                className="rounded-xl border border-slate-700 bg-slate-800 text-white px-3 py-2 text-xs font-bold focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
              >
                {farms.map((f) => (
                  <option key={f.id} value={f.id}>{f.name}</option>
                ))}
              </select>
            )}

            <Button
              variant="secondary"
              size="sm"
              icon={Sparkles}
              disabled={!selectedFarm || isLoading}
              onClick={() => selectedFarm && loadRecommendations(selectedFarm.id)}
              isLoading={isLoading}
            >
              {t('recommendations.recalculateScores', 'Re-calculate Scores')}
            </Button>
          </div>
        }
      />

      {/* Loading / Error / Empty / Ranked Crop Recommendation Cards */}
      {isLoading ? (
        <CardSkeleton count={3} columns="grid-cols-1 gap-5" />
      ) : error ? (
        <ErrorAlert
          variant="card"
          title={t('farmer.dashboardUnavailable', 'Could Not Load Recommendations')}
          message={error}
          onRetry={() => (selectedFarm ? loadRecommendations(selectedFarm.id) : loadFarmsAndRecommendations())}
        />
      ) : farms.length === 0 ? (
        <EmptyState
          icon={Sprout}
          title={t('recommendations.noFarmTitle', 'No Farm Profile Yet')}
          description={t('recommendations.noFarmDesc', 'Add a farm with soil, water source, and location details to receive personalized AI crop recommendations.')}
          actionLabel={t('recommendations.addFarmBtn', 'Add Farm Profile')}
          actionTo="/farmer/farms"
        />
      ) : recommendations.length === 0 ? (
        <EmptyState
          icon={Sparkles}
          title={t('recommendations.noRecsTitle', 'No Crop Recommendations Generated')}
          description={t('recommendations.noRecsDesc', 'Run our multi-criteria agronomic scoring engine to rank the best crops for this farm.')}
          actionLabel={t('recommendations.runEngine', 'Calculate Crop Scores')}
          onAction={() => selectedFarm && loadRecommendations(selectedFarm.id)}
        />
      ) : (
      <div className="space-y-6">
        <ChartCard
          badge={t('recommendations.chartBadge', 'ROI & COST COMPARISON')}
          badgeVariant="green"
          icon={BarChart3}
          title={t('recommendations.chartTitle', 'Recommended Crop Performance Comparison')}
          subtitle={t('recommendations.pageTitle', 'Top Recommended Crops for {farm}', { farm: selectedFarm?.name || t('recommendations.defaultFarm', 'Your Farm') })}
        >
          <YieldChart
            data={recommendations.slice(0, 6).map((rec) => ({
              crop: translateCropName(rec.crop.name, t),
              suitability: rec.overall_suitability_score,
              estimated_profit: rec.estimated_profit_inr,
              cost: rec.estimated_cost_inr,
            }))}
          />
        </ChartCard>

        {recommendations.map((rec, index) => {
          const localizedCopy = localizeRecommendationCopy(rec, t, language);
          return (
          <Card key={rec.id} className="p-6 sm:p-8 border-2 border-slate-200/90 shadow-md hover:border-agri-500 transition-all">
            <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-6 pb-6 border-b border-slate-100">
              {/* Crop Details */}
              <div className="flex items-start gap-4">
                <div className="relative">
                  <img
                    src={rec.crop.image_url || 'https://images.unsplash.com/photo-1592924357228-91a4daadcfea?w=600&auto=format&fit=crop&q=80'}
                    alt={translateCropName(rec.crop.name, t)}
                    className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl object-cover shadow"
                  />
                  <span className="absolute -top-2 -left-2 w-7 h-7 bg-agri-800 text-white rounded-full flex items-center justify-center font-extrabold text-xs shadow-md">
                    #{index + 1}
                  </span>
                </div>

                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-xl sm:text-2xl font-extrabold text-slate-900">{translateCropName(rec.crop.name, t)}</h3>
                    <Badge variant="slate" size="sm">{translateDomainValue('category', rec.crop.category, t)}</Badge>
                    <span className="text-xs text-slate-500 font-medium">({rec.crop.scientific_name})</span>
                  </div>
                  <p className="text-xs text-slate-600 mt-1 max-w-xl leading-relaxed">
                    {rec.crop.description}
                  </p>

                  <div className="mt-3 flex flex-wrap gap-4 text-xs font-semibold text-slate-600">
                    <span className="inline-flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                      <span>{t('recommendations.duration', 'Duration')}: <strong>{rec.crop.duration_days} {t('common.days', 'Days')}</strong></span>
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Sun className="w-3.5 h-3.5 text-amber-500" aria-hidden="true" />
                      <span>{t('recommendations.season', 'Season')}: <strong>{translateDomainValue('season', rec.crop.growing_season, t)}</strong></span>
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Droplets className="w-3.5 h-3.5 text-sky-500" aria-hidden="true" />
                      <span>{t('recommendations.water', 'Water')}: <strong>{translateDomainValue('waterNeed', rec.crop.water_need_level, t)}</strong></span>
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Tag className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                      <span>{t('recommendations.mandiBenchmark', 'Mandi Benchmark')}: <strong>₹{rec.crop.benchmark_market_price_per_kg}/{t('common.kg', 'kg')}</strong></span>
                    </span>
                  </div>
                </div>
              </div>

              {/* Overall Score Badge */}
              <div className="text-left lg:text-right p-4 bg-emerald-50/70 border border-emerald-200/80 rounded-2xl shrink-0">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-800 block">{t('recommendations.overallSuitabilityScore', 'Overall Suitability Score')}</span>
                <span className="text-3xl sm:text-4xl font-extrabold text-emerald-700">{rec.overall_suitability_score}%</span>
                <span className="text-xs text-emerald-800 font-bold block mt-0.5">{t('recommendations.topAgronomicMatch', 'Top Agronomic Match')}</span>
              </div>
            </div>

            {/* Score Breakdown Bar Matrix */}
            <div className="py-5 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              <div className="p-3 bg-slate-50 rounded-xl space-y-1">
                <div className="flex justify-between text-xs font-bold text-slate-700">
                  <span>{t('recommendations.soilScore', 'Soil Score')}</span>
                  <span>{rec.soil_score}%</span>
                </div>
                <Progress value={rec.soil_score} color="green" size="sm" />
              </div>

              <div className="p-3 bg-slate-50 rounded-xl space-y-1">
                <div className="flex justify-between text-xs font-bold text-slate-700">
                  <span>{t('recommendations.climateFit', 'Climate Fit')}</span>
                  <span>{rec.climate_score}%</span>
                </div>
                <Progress value={rec.climate_score} color="blue" size="sm" />
              </div>

              <div className="p-3 bg-slate-50 rounded-xl space-y-1">
                <div className="flex justify-between text-xs font-bold text-slate-700">
                  <span>{t('recommendations.waterMatch', 'Water Match')}</span>
                  <span>{rec.water_score}%</span>
                </div>
                <Progress value={rec.water_score} color="blue" size="sm" />
              </div>

              <div className="p-3 bg-slate-50 rounded-xl space-y-1">
                <div className="flex justify-between text-xs font-bold text-slate-700">
                  <span>{t('recommendations.marketDemand', 'Market Demand')}</span>
                  <span>{rec.market_score}%</span>
                </div>
                <Progress value={rec.market_score} color="amber" size="sm" />
              </div>

              <div className="p-3 bg-slate-50 rounded-xl space-y-1">
                <div className="flex justify-between text-xs font-bold text-slate-700">
                  <span>{t('recommendations.profitability', 'Profitability')}</span>
                  <span>{rec.profit_score}%</span>
                </div>
                <Progress value={rec.profit_score} color="green" size="sm" />
              </div>

              <div className="p-3 bg-slate-50 rounded-xl space-y-1">
                <div className="flex justify-between text-xs font-bold text-slate-700">
                  <span>{t('recommendations.pestRisk', 'Pest & Risk')}</span>
                  <span className="text-emerald-700">{t('farmer.lowRisk', 'Low')} ({rec.risk_score}%)</span>
                </div>
                <Progress value={100 - rec.risk_score} color="green" size="sm" />
              </div>
            </div>

            {/* Financial Estimates Card */}
            <div className="p-4 bg-slate-900 text-white rounded-2xl grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
              <div>
                <span className="text-[10px] text-slate-400 block uppercase">{t('recommendations.estCost', 'Est. Cultivation Cost')}</span>
                <span className="text-base font-extrabold text-rose-300">{formatINR(rec.estimated_cost_inr)}</span>
              </div>
              <div>
                <span className="text-[10px] text-slate-400 block uppercase">{t('recommendations.estRevenue', 'Est. Gross Revenue')}</span>
                <span className="text-base font-extrabold text-sky-300">{formatINR(rec.estimated_revenue_inr)}</span>
              </div>
              <div>
                <span className="text-[10px] text-slate-400 block uppercase">{t('recommendations.estNetProfit', 'Est. Net Profit')}</span>
                <span className="text-lg font-extrabold text-emerald-400">{formatINR(rec.estimated_profit_inr)}</span>
              </div>
              <div>
                <span className="text-[10px] text-slate-400 block uppercase">{t('recommendations.projectedRoi', 'Return on Investment')}</span>
                <span className="text-lg font-extrabold text-amber-400">{rec.roi_percentage}% ROI</span>
              </div>
            </div>

            {/* AI Explanation & Advantages */}
            {rec.ai_explanation && (
              <div className="mt-4 p-4 bg-emerald-50/60 rounded-2xl border border-emerald-100 text-xs text-slate-700 space-y-2">
                <p className="leading-relaxed flex items-start gap-2">
                  <Sparkles className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
                  <span><strong>{t('recommendations.rationale', 'AI Recommendation Rationale:')}</strong> {localizedCopy.explanation}</span>
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                  <div className="flex items-start gap-1.5 text-emerald-800 font-medium">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span><strong>{t('recommendations.keyStrengths', 'Key Strengths:')}</strong> {localizedCopy.advantages}</span>
                  </div>
                  <div className="flex items-start gap-1.5 text-amber-900 font-medium">
                    <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <span><strong>{t('recommendations.riskManagement', 'Risk Management:')}</strong> {localizedCopy.riskFactors}</span>
                  </div>
                </div>
              </div>
            )}

            {/* Action Buttons */}
            <div className="mt-5 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-end gap-3">
              <Button
                variant="outline"
                size="sm"
                icon={Calculator}
                onClick={() => navigate('/farmer/profit', { state: { cropName: rec.crop.name } })}
              >
                {t('recommendations.customProfitSim', 'Custom Profit Simulation')}
              </Button>
              <Button
                variant="primary"
                size="sm"
                icon={BookOpen}
                onClick={() => navigate('/farmer/plans', { state: { cropId: rec.crop.id, cropName: rec.crop.name } })}
              >
                {t('recommendations.generatePlan', 'Generate Comprehensive Farming Plan')}
              </Button>
            </div>
          </Card>
          );
        })}
      </div>
      )}
    </div>
  );
};
