import React from 'react';
import {
  Sparkles,
  FlaskConical,
  Droplets,
  Radio,
  Sun,
  Cpu,
  Layers,
  CheckCircle2,
} from 'lucide-react';
import { StoryStepInfo, WeatherType } from '../state/useFarm3DStore';
import { useLanguage } from '../../../context/LanguageContext';

interface CinematicHUDProps {
  currentStep: StoryStepInfo;
  weather: WeatherType;
  growthProgress: number;
}

export const CinematicHUD: React.FC<CinematicHUDProps> = ({
  currentStep,
  weather,
  growthProgress,
}) => {
  const { t } = useLanguage();
  const airTemp = weather === 'RAIN' || weather === 'STORM' ? '22.4°C' : '28.5°C';
  const humidity = weather === 'RAIN' || weather === 'STORM' ? '88%' : '62%';
  const windSpeed = weather === 'STORM' ? '38 km/h' : '12 km/h';
  const solarPower = weather === 'RAIN' || weather === 'STORM' ? '1.2 kW' : '4.8 kW';

  return (
    <div className="pointer-events-none absolute inset-0 z-20 p-3 sm:p-5 lg:p-6 flex flex-col md:flex-row md:justify-between items-start gap-2.5 sm:gap-4 pb-24 sm:pb-28">
      {/* --- Left Telemetry HUD Card --- */}
      <div className="pointer-events-auto w-full sm:w-80 max-w-full bg-slate-950/85 backdrop-blur-xl border border-white/15 rounded-2xl sm:rounded-3xl p-3.5 sm:p-5 shadow-2xl text-white space-y-3 sm:space-y-4 animate-in fade-in slide-in-from-left duration-300 motion-reduce:animate-none">
        {/* Brand Header */}
        <div className="flex items-center justify-between pb-2.5 sm:pb-3 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-400 flex items-center justify-center shrink-0">
              <Cpu className="w-4 h-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h3 className="font-extrabold text-xs sm:text-sm tracking-tight text-white truncate">{t('farm3d.brandTitle', 'AgriVision 3D Twin')}</h3>
              <span className="text-[10px] text-emerald-400 font-bold uppercase tracking-wider block -mt-0.5 truncate">
                {t('farm3d.brandSubtitle', 'Precision Agritech OS')}
              </span>
            </div>
          </div>

          <span className="flex items-center gap-1 text-[10px] font-bold text-emerald-400 bg-emerald-500/20 px-2 py-0.5 rounded-md shrink-0">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse motion-reduce:animate-none" aria-hidden="true"></span>
            {t('farm3d.live', 'LIVE')}
          </span>
        </div>

        {/* Compact Micro-Climate Strip for Mobile (< md screens where side card moves into compact chip bar) */}
        <div className="flex md:hidden items-center justify-between gap-2 px-2.5 py-2 rounded-xl bg-white/5 border border-white/10 text-[11px]">
          <span className="inline-flex items-center gap-1 font-bold text-amber-300 shrink-0">
            <Sun className="w-3.5 h-3.5" aria-hidden="true" /> {weather === 'SUNNY' ? t('farm3d.weather.sunny', 'Sunny') : weather === 'RAIN' ? t('farm3d.weather.rain', 'Rain') : weather === 'STORM' ? t('farm3d.weather.storm', 'Storm') : weather === 'OVERCAST' ? t('farm3d.weather.overcast', 'Overcast') : t('farm3d.weather.cloudy', 'Cloudy')}
          </span>
          <span className="text-slate-300 font-semibold truncate">
            {airTemp} · {humidity} · {solarPower}
          </span>
        </div>

        {/* Step-Specific Dynamic Telemetry Display */}
        {currentStep.key === 'SOIL' || currentStep.key === 'ROOTS' || currentStep.key === 'AI_SCAN' ? (
          <div className="space-y-3">
            <span className="text-[10px] font-extrabold uppercase text-slate-400 tracking-wider flex items-center gap-1.5">
              <FlaskConical className="w-3.5 h-3.5 text-sky-400" /> {t('farm3d.soilAssays', 'Soil Strata Assays')}
            </span>

            <div className="grid grid-cols-3 gap-2 text-center text-xs">
              <div className="p-2 rounded-xl bg-white/5 border border-white/10">
                <span className="text-[10px] text-slate-400 block">{t('farm3d.nitrogen', 'Nitrogen (N)')}</span>
                <strong className="text-sky-300 text-sm">245</strong>
                <span className="text-[9px] text-slate-500 block">kg/ha</span>
              </div>
              <div className="p-2 rounded-xl bg-white/5 border border-white/10">
                <span className="text-[10px] text-slate-400 block">{t('farm3d.phosphorus', 'Phosphorus (P)')}</span>
                <strong className="text-amber-300 text-sm">22.5</strong>
                <span className="text-[9px] text-slate-500 block">kg/ha</span>
              </div>
              <div className="p-2 rounded-xl bg-white/5 border border-white/10">
                <span className="text-[10px] text-slate-400 block">{t('farm3d.potassium', 'Potassium (K)')}</span>
                <strong className="text-purple-300 text-sm">195</strong>
                <span className="text-[9px] text-slate-500 block">kg/ha</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="p-2 bg-white/5 rounded-xl border border-white/10">
                <span className="text-[10px] text-slate-400 block">{t('farm3d.soilPh', 'Soil pH Reaction')}</span>
                <strong className="text-emerald-400 font-extrabold">{t('farm3d.phNeutral', '6.8 (Neutral)')}</strong>
              </div>
              <div className="p-2 bg-white/5 rounded-xl border border-white/10">
                <span className="text-[10px] text-slate-400 block">{t('farm3d.organicCarbon', 'Organic Carbon')}</span>
                <strong className="text-emerald-400 font-extrabold">{t('farm3d.ocHigh', '0.78% (High)')}</strong>
              </div>
            </div>
          </div>
        ) : currentStep.key === 'WATER' ? (
          <div className="space-y-3">
            <span className="text-[10px] font-extrabold uppercase text-slate-400 tracking-wider flex items-center gap-1.5">
              <Droplets className="w-3.5 h-3.5 text-sky-400" /> {t('farm3d.dripTelemetry', 'Smart Drip Telemetry')}
            </span>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="p-2.5 bg-white/5 rounded-xl border border-white/10">
                <span className="text-[10px] text-slate-400 block">{t('farm3d.flowPressure', 'Flow Pressure')}</span>
                <strong className="text-sky-300 text-sm">2.4 Bar</strong>
              </div>
              <div className="p-2.5 bg-white/5 rounded-xl border border-white/10">
                <span className="text-[10px] text-slate-400 block">{t('farm3d.flowRate', 'Flow Rate')}</span>
                <strong className="text-sky-300 text-sm">12.5 L/min</strong>
              </div>
              <div className="p-2.5 bg-white/5 rounded-xl border border-white/10 col-span-2">
                <div className="flex justify-between items-center">
                  <span className="text-[10px] text-slate-400">{t('farm3d.rootMoisture', 'Root Zone Moisture')}</span>
                  <strong className="text-emerald-400 font-bold">{t('farm3d.moistureOptimal', '68% Optimal')}</strong>
                </div>
              </div>
            </div>
          </div>
        ) : currentStep.key === 'DRONE' ? (
          <div className="space-y-3">
            <span className="text-[10px] font-extrabold uppercase text-slate-400 tracking-wider flex items-center gap-1.5">
              <Radio className="w-3.5 h-3.5 text-emerald-400" /> {t('farm3d.droneTelemetry', 'Hexacopter LiDAR Telemetry')}
            </span>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="p-2.5 bg-white/5 rounded-xl border border-white/10">
                <span className="text-[10px] text-slate-400 block">{t('farm3d.altitude', 'Altitude')}</span>
                <strong className="text-white text-sm">8.5 {t('farm3d.meters', 'meters')}</strong>
              </div>
              <div className="p-2.5 bg-white/5 rounded-xl border border-white/10">
                <span className="text-[10px] text-slate-400 block">{t('farm3d.ndviIndex', 'NDVI Health Index')}</span>
                <strong className="text-emerald-400 text-sm">{t('farm3d.ndviPrime', '0.86 (Prime)')}</strong>
              </div>
              <div className="p-2.5 bg-emerald-500/10 border border-emerald-500/30 rounded-xl col-span-2 text-emerald-300 text-xs flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" aria-hidden="true" />
                <span>{t('farm3d.ndviDetail', '94% Healthy Foliage · 6% Water Stressed Area Detected')}</span>
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <span className="text-[10px] font-extrabold uppercase text-slate-400 tracking-wider flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-emerald-400" /> {t('farm3d.farmStatus', 'Farm Status')}
            </span>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="p-2.5 bg-white/5 rounded-xl border border-white/10">
                <span className="text-[10px] text-slate-400 block">{t('farm3d.totalArea', 'Total Area')}</span>
                <strong className="text-white text-sm">3.5 {t('common.acres', 'Acres')}</strong>
              </div>
              <div className="p-2.5 bg-white/5 rounded-xl border border-white/10">
                <span className="text-[10px] text-slate-400 block">{t('farm3d.growthStage', 'Growth Stage')}</span>
                <strong className="text-amber-400 text-sm">{t('farm3d.pctMature', '{pct}% Mature', { pct: Math.round(growthProgress * 100) })}</strong>
              </div>
            </div>
          </div>
        )}

        {/* AI Insight Snippet */}
        <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 rounded-2xl text-[11px] text-emerald-200 leading-relaxed">
          <span className="font-bold flex items-center gap-1 text-emerald-400 mb-1">
            <Sparkles className="w-3.5 h-3.5" /> {t('farm3d.aiAdvisoryPrefix', 'AI Agronomy Advisory:')}
          </span>
          {currentStep.description}
        </div>
      </div>

      {/* --- Right Weather & Energy Telemetry Card --- */}
      <div className="pointer-events-auto hidden md:flex flex-col gap-3 w-56 lg:w-64 bg-slate-950/85 backdrop-blur-xl border border-white/15 rounded-3xl p-4 shadow-2xl text-white animate-in fade-in slide-in-from-right duration-300 motion-reduce:animate-none">
        <div className="flex items-center justify-between pb-2 border-b border-white/10 text-xs font-extrabold text-slate-300">
          <span className="flex items-center gap-1.5">
            <Sun className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" /> {t('farm3d.microClimate', 'Micro-Climate')}
          </span>
          <span className="text-[10px] text-slate-400">{weather === 'SUNNY' ? t('farm3d.weather.sunny', 'Sunny') : weather === 'RAIN' ? t('farm3d.weather.rain', 'Rain') : weather === 'STORM' ? t('farm3d.weather.storm', 'Storm') : weather === 'OVERCAST' ? t('farm3d.weather.overcast', 'Overcast') : t('farm3d.weather.cloudy', 'Cloudy')}</span>
        </div>

        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="p-2 bg-white/5 rounded-xl border border-white/10">
            <span className="text-[10px] text-slate-400 block">{t('farm3d.airTemp', 'Air Temp')}</span>
            <strong className="text-white font-bold">{airTemp}</strong>
          </div>
          <div className="p-2 bg-white/5 rounded-xl border border-white/10">
            <span className="text-[10px] text-slate-400 block">{t('weather.humidity', 'Humidity')}</span>
            <strong className="text-white font-bold">{humidity}</strong>
          </div>
          <div className="p-2 bg-white/5 rounded-xl border border-white/10">
            <span className="text-[10px] text-slate-400 block">{t('farm3d.windVelocity', 'Wind Velocity')}</span>
            <strong className="text-white font-bold">{windSpeed}</strong>
          </div>
          <div className="p-2 bg-white/5 rounded-xl border border-white/10">
            <span className="text-[10px] text-slate-400 block">{t('farm3d.solarPower', 'Solar Power')}</span>
            <strong className="text-emerald-400 font-bold">{solarPower}</strong>
          </div>
        </div>
      </div>
    </div>
  );
};
