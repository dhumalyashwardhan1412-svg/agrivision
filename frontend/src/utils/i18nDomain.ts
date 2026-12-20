import { TranslationVars } from '../context/LanguageContext';
import {
  CropRecommendation,
  FarmingStage,
  NotificationItem,
  ProfitCalculationResponse,
  ScenarioItem,
  WhatIfComparisonResponse,
} from '../types';
import { formatINR } from './formatters';

export type TranslateFn = (
  key: string,
  defaultTextOrVars?: string | TranslationVars,
  vars?: TranslationVars
) => string;

const slugKey = (raw?: string | null): string =>
  (raw || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');

/**
 * Translates a canonical crop name while preserving backend crop identifiers when needed.
 */
export const translateCropName = (name: string | undefined | null, t: TranslateFn): string => {
  if (!name) return '';
  const key = slugKey(name);
  return t(`domain.crops.${key}`, name);
};

/**
 * Generic enum/category/unit translator using `domain.<group>.<slug>` dictionaries.
 */
export const translateDomainValue = (
  group: string,
  value: string | undefined | null,
  t: TranslateFn,
  fallback?: string
): string => {
  if (!value) return fallback || '';
  const key = slugKey(value);
  return t(`domain.${group}.${key}`, fallback || value);
};

/**
 * Translates an Indian state/UT name while preserving canonical selection values.
 */
export const translateStateName = (stateName: string | undefined | null, t: TranslateFn): string => {
  if (!stateName) return '';
  return t(`domain.states.${slugKey(stateName)}`, stateName);
};

/**
 * Translates a farming plan stage (title, objective, operations, inputs, precautions) cleanly.
 */
export const localizeFarmingStage = (
  stage: FarmingStage,
  t: TranslateFn
): FarmingStage => {
  const stageSlug = slugKey(stage.stage_name);
  return {
    ...stage,
    stage_name: t(`domain.planStages.${stageSlug}.title`, stage.stage_name),
    key_objectives: t(`domain.planStages.${stageSlug}.objectives`, stage.key_objectives),
    activities: (stage.activities || []).map((act, idx) =>
      t(`domain.planStages.${stageSlug}.activities.${idx}`, act)
    ),
    inputs_required: (stage.inputs_required || []).map((inp) =>
      t(`domain.planInputs.${slugKey(inp)}`, inp)
    ),
    precautions: (stage.precautions || []).map((prec, idx) =>
      t(`domain.planStages.${stageSlug}.precautions.${idx}`, prec)
    ),
  };
};

const EXACT_PLAN_TEXT_KEY_MAP: Array<[string, string]> = [
  ['Apply 6 tonnes FYM + 250kg Neem Cake', 'domain.planProtocols.organicFert'],
  ['IPM with Yellow/Blue sticky traps', 'domain.planProtocols.organicPest'],
  ['Basal: DAP (50kg) + MOP (30kg) + Zinc', 'domain.planProtocols.modernFert'],
  ['Integrated management: Mancozeb', 'domain.planProtocols.modernPest'],
  ['Automated Drip: 2 hours every 2 days', 'domain.planProtocols.irrigation'],
  ['Harvest at 75-80% maturity stage', 'domain.planProtocols.harvest'],
  ['Tractor 45HP, Rotavator, Drip Irrigation', 'domain.planProtocols.equipment'],
  ['Generated based on scientific agro-climatic', 'domain.planProtocols.notes'],
];

export const localizePlanProtocolText = (raw: string | undefined | null, t: TranslateFn): string => {
  if (!raw) return '';
  for (const [prefix, key] of EXACT_PLAN_TEXT_KEY_MAP) {
    if (raw.startsWith(prefix)) {
      return t(key, raw);
    }
  }
  return raw;
};

/**
 * Localizes profit calculation ratings, insights, and disclaimers dynamically from structured metrics.
 */
export const localizeProfitRating = (rating: string | undefined | null, t: TranslateFn): string => {
  return translateDomainValue('profitRating', rating, t);
};

export const localizeProfitInsights = (
  calc: ProfitCalculationResponse,
  t: TranslateFn,
  language: string
): string[] => {
  if (language === 'en' && Array.isArray(calc.insights) && calc.insights.length > 0) {
    return calc.insights;
  }
  const totalCost = calc.cost_breakdown?.total_cost_inr || 0;
  const labourPct =
    totalCost > 0 ? ((calc.cost_breakdown.labour_cost_inr / totalCost) * 100).toFixed(1) : '0.0';
  const fertAndManure =
    (calc.cost_breakdown?.fertilizer_cost_inr || 0) +
    (calc.cost_breakdown?.organic_manure_cost_inr || 0);
  const fertPct = totalCost > 0 ? ((fertAndManure / totalCost) * 100).toFixed(1) : '0.0';
  const quintals = (calc.break_even_yield_kg / 100).toFixed(1);

  return [
    t(
      'domain.profitInsights.breakEvenPrice',
      'Break-even selling price is ₹{price}/kg. Any mandi price above this earns net profit.',
      { price: calc.break_even_price_per_kg.toFixed(2) }
    ),
    t(
      'domain.profitInsights.breakEvenYield',
      'Minimum harvest yield needed to cover all input costs is {kg} kg ({quintals} quintals).',
      { kg: calc.break_even_yield_kg.toFixed(1), quintals }
    ),
    t(
      'domain.profitInsights.topCostShare',
      'Labour ({labourPct}%) and Fertilizers/Manure ({fertPct}%) represent the highest operational cost components.',
      { labourPct, fertPct }
    ),
  ];
};

export const localizeWhatIfVerdict = (
  result: WhatIfComparisonResponse,
  t: TranslateFn,
  language: string
): string => {
  if (language === 'en' && result.summary_verdict) {
    return result.summary_verdict;
  }
  const diff = result.profit_change_inr || 0;
  const pct = result.profit_change_percent || 0;
  const absAmount = formatINR(Math.abs(Math.round(diff)));
  if (diff > 0) {
    return t(
      'domain.profitVerdict.positive',
      'Positive Outcome: Projections show a net gain of {amount} (+{pct}%) under these adjusted parameters.',
      { amount: absAmount, pct: Math.abs(pct).toFixed(1) }
    );
  }
  if (diff < 0) {
    return t(
      'domain.profitVerdict.negative',
      'Caution: Assumptions indicate an estimated profit reduction of {amount} ({pct}%). Input costs or lower price press margins.',
      { amount: absAmount, pct: pct.toFixed(1) }
    );
  }
  return t(
    'domain.profitVerdict.neutral',
    'Neutral: Both scenarios result in identical estimated net earnings.'
  );
};

export const localizeScenarioCopy = (
  tier: 'conservative' | 'expected' | 'best_case',
  item: ScenarioItem,
  t: TranslateFn,
  language: string
): { riskLevel: string; tagline: string } => {
  if (language === 'en') {
    return { riskLevel: item.risk_level, tagline: item.tagline };
  }
  return {
    riskLevel: t(`domain.scenarios.${tier}.riskLevel`, item.risk_level),
    tagline: t(`domain.scenarios.${tier}.tagline`, item.tagline),
  };
};

/**
 * Localizes Crop Recommendation explanation / strengths / risk notes while preserving DB fields.
 */
export const localizeRecommendationCopy = (
  rec: CropRecommendation,
  t: TranslateFn,
  language: string
): { explanation: string; advantages: string; riskFactors: string } => {
  if (language === 'en') {
    return {
      explanation: rec.ai_explanation || '',
      advantages: rec.advantages || '',
      riskFactors: rec.risk_factors || '',
    };
  }
  const cropName = translateCropName(rec.crop?.name, t);
  const waterNeed = translateDomainValue('waterNeed', rec.crop?.water_need_level || 'Moderate', t);
  return {
    explanation: t(
      'domain.recommendationCopy.explanation',
      '{crop} achieves an overall suitability score of {score}% with projected net profit of {profit}.',
      {
        crop: cropName,
        score: rec.overall_suitability_score,
        profit: formatINR(rec.estimated_profit_inr),
      }
    ),
    advantages: t(
      'domain.recommendationCopy.advantages',
      'Strong soil match ({soil}%), benchmark mandi price (₹{price}/kg), and projected {roi}% ROI.',
      {
        soil: rec.soil_score,
        price: rec.crop?.benchmark_market_price_per_kg ?? 0,
        roi: Number(rec.roi_percentage || 0).toFixed(1),
      }
    ),
    riskFactors: t(
      'domain.recommendationCopy.riskFactors',
      'Monitor pests proactively during mid-growth stage and follow {water} irrigation scheduling.',
      { water: waterNeed }
    ),
  };
};

/**
 * Maps known seeded government schemes & criteria strings cleanly with fallback to raw text.
 */
export const localizeSchemeFields = <
  T extends {
    scheme_code?: string;
    name: string;
    short_description: string;
    benefits: string;
    required_documents?: string;
  }
>(
  scheme: T,
  t: TranslateFn
): T => {
  const code = slugKey(scheme.scheme_code);
  if (!code) return scheme;
  return {
    ...scheme,
    name: t(`domain.schemes.${code}.name`, scheme.name),
    short_description: t(`domain.schemes.${code}.short`, scheme.short_description),
    benefits: t(`domain.schemes.${code}.benefits`, scheme.benefits),
    required_documents: scheme.required_documents
      ? t(`domain.schemes.${code}.docs`, scheme.required_documents)
      : scheme.required_documents,
  };
};

/**
 * Localizes known notification templates while safely falling back to stored text.
 */
export const localizeNotificationItem = (
  notif: NotificationItem,
  t: TranslateFn,
  language: string
): { title: string; message: string } => {
  if (language === 'en') {
    return { title: notif.title, message: notif.message };
  }

  const rawTitle = (notif.title || '').trim();
  const strippedTitle = rawTitle.replace(/^[\p{Emoji_Presentation}\p{Extended_Pictographic}\s]+/u, '').trim();
  const titleSlug = slugKey(strippedTitle);
  const localizedTitle = t(`domain.notificationTitles.${titleSlug}`, rawTitle);

  const msg = notif.message || '';

  // Offer & counter offer patterns
  let m = msg.match(/^(.+?) offered ₹([\d,]+)\/(.+?) for your (.+?) \(([\d.,]+) (.+?)\)\.$/);
  if (m) {
    return {
      title: localizedTitle,
      message: t('domain.notificationMessages.buyerOffer', msg, {
        name: m[1],
        price: m[2],
        unit: translateDomainValue('unit', m[3], t),
        produce: translateCropName(m[4], t),
        qty: m[5],
      }),
    };
  }

  m = msg.match(/^(.+?) sent a new counter-offer of ₹([\d,]+)\/(.+?) for (.+?)\.$/);
  if (m) {
    return {
      title: localizedTitle,
      message: t('domain.notificationMessages.counterOffer', msg, {
        name: m[1],
        price: m[2],
        unit: translateDomainValue('unit', m[3], t),
        produce: translateCropName(m[4], t),
      }),
    };
  }

  m = msg.match(/^(.+?) accepted the deal for (.+?) at ₹([\d,]+)\/(.+?)!$/);
  if (m) {
    return {
      title: localizedTitle,
      message: t('domain.notificationMessages.offerAccepted', msg, {
        name: m[1],
        produce: translateCropName(m[2], t),
        price: m[3],
        unit: translateDomainValue('unit', m[4], t),
      }),
    };
  }

  m = msg.match(/^(.+?) is now out of stock \(0 (.+?)\)\.$/);
  if (m) {
    return {
      title: localizedTitle,
      message: t('domain.notificationMessages.outOfStock', msg, {
        product: m[1],
        unit: translateDomainValue('unit', m[2], t),
      }),
    };
  }

  m = msg.match(/^(.+?) is critically low \(([\d.,]+) (.+?) remaining, threshold: ([\d.,]+)\)\.$/);
  if (m) {
    return {
      title: localizedTitle,
      message: t('domain.notificationMessages.criticalStock', msg, {
        product: m[1],
        qty: m[2],
        unit: translateDomainValue('unit', m[3], t),
        threshold: m[4],
      }),
    };
  }

  m = msg.match(/^(.+?) has fallen below your configured threshold \(([\d.,]+) (.+?) remaining\)\.$/);
  if (m) {
    return {
      title: localizedTitle,
      message: t('domain.notificationMessages.lowStock', msg, {
        product: m[1],
        qty: m[2],
        unit: translateDomainValue('unit', m[3], t),
      }),
    };
  }

  m = msg.match(/^A new (\w+) account \((.+?)\) is waiting for administrator verification\.$/);
  if (m) {
    return {
      title: localizedTitle,
      message: t('domain.notificationMessages.verificationRequest', msg, {
        role: translateDomainValue('role', m[1], t),
        name: m[2],
      }),
    };
  }

  m = msg.match(/^A (\w+) \((.+?)\) submitted a verified (\d+)-star rating for your recent transaction\.$/);
  if (m) {
    return {
      title: localizedTitle,
      message: t('domain.notificationMessages.reviewReceived', msg, {
        role: translateDomainValue('role', m[1], t),
        name: m[2],
        rating: m[3],
      }),
    };
  }

  return { title: localizedTitle, message: msg };
};
