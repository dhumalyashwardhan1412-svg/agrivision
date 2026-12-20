import React, { useMemo } from 'react';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  Legend,
} from 'recharts';
import { PieChart as PieIcon } from 'lucide-react';
import { CostBreakdown } from '../../types';
import { EmptyState } from '../ui/EmptyState';
import { formatINR } from '../../utils/formatters';
import { useLanguage } from '../../context/LanguageContext';
import {
  CHART_TOOLTIP_STYLE,
  CHART_TOOLTIP_ITEM_STYLE,
  useChartAnimation,
} from './chartUtils';

interface CostPieChartProps {
  costBreakdown: CostBreakdown;
}

const COLORS = [
  '#16a34a', // Seeds
  '#0284c7', // Fertilizers
  '#d97706', // Labour
  '#0d9488', // Irrigation
  '#7c3aed', // Equipment
  '#ea580c', // Electricity/Fuel
  '#e11d48', // Crop Protection
  '#475569', // Transport & Packaging
];

export const CostPieChart: React.FC<CostPieChartProps> = React.memo(({ costBreakdown }) => {
  const { t } = useLanguage();
  const animate = useChartAnimation();

  const { data, total } = useMemo(() => {
    const items = [
      { name: t('profit.costCategories.seeds', 'Seeds'), value: costBreakdown.seed_cost_inr },
      { name: t('profit.costCategories.fertilizers', 'Fertilizers'), value: costBreakdown.fertilizer_cost_inr },
      { name: t('profit.costCategories.labour', 'Labour'), value: costBreakdown.labour_cost_inr },
      { name: t('profit.costCategories.irrigation', 'Irrigation'), value: costBreakdown.irrigation_cost_inr },
      { name: t('profit.costCategories.equipment', 'Equipment'), value: costBreakdown.equipment_cost_inr },
      { name: t('profit.costCategories.fuelPower', 'Fuel & Power'), value: costBreakdown.electricity_fuel_cost_inr },
      { name: t('profit.costCategories.cropCare', 'Crop Care'), value: costBreakdown.crop_protection_cost_inr },
      {
        name: t('profit.costCategories.postHarvest', 'Post-Harvest'),
        value:
          costBreakdown.transportation_cost_inr +
          costBreakdown.packaging_cost_inr +
          costBreakdown.other_costs_inr,
      },
    ].filter((d) => Number(d.value) > 0);
    const sum = items.reduce((acc, item) => acc + item.value, 0);
    return { data: items, total: sum };
  }, [costBreakdown, t]);

  if (data.length === 0 || total <= 0) {
    return (
      <EmptyState
        icon={PieIcon}
        title={t('profit.costPieEmptyTitle', 'No Cost Inputs Entered')}
        description={t('profit.costPieEmptyDesc', 'Add cultivation or post-harvest cost estimates to view your expense distribution.')}
        className="border-0 shadow-none p-6"
      />
    );
  }

  return (
    <div className="w-full h-80 sm:h-72 min-w-0">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart margin={{ top: 4, right: 8, bottom: 4, left: 8 }}>
          <Pie
            data={data}
            cx="50%"
            cy="44%"
            innerRadius="48%"
            outerRadius="72%"
            paddingAngle={2.5}
            dataKey="value"
            isAnimationActive={animate}
            animationDuration={450}
          >
            {data.map((entry, index) => (
              <Cell
                key={entry.name}
                fill={COLORS[index % COLORS.length]}
                stroke="#ffffff"
                strokeWidth={2}
              />
            ))}
          </Pie>
          <Tooltip
            contentStyle={CHART_TOOLTIP_STYLE}
            itemStyle={CHART_TOOLTIP_ITEM_STYLE}
            formatter={(value: any, name: any) => {
              const num = Number(value) || 0;
              const pct = total > 0 ? Math.round((num / total) * 100) : 0;
              return [`${formatINR(num)} (${pct}%)`, String(name)];
            }}
          />
          <Legend
            layout="horizontal"
            verticalAlign="bottom"
            align="center"
            iconType="circle"
            iconSize={8}
            wrapperStyle={{ fontSize: '11px', lineHeight: '16px', paddingTop: '6px' }}
          />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
});

CostPieChart.displayName = 'CostPieChart';
