import React, { useState } from 'react';
import { Stethoscope, Camera, ShieldCheck, Sparkles, RefreshCw, AlertCircle, Info } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { PageHeader } from '../../components/ui/PageHeader';
import { SkeletonText } from '../../components/ui/Skeleton';
import { ErrorAlert } from '../../components/ui/ErrorAlert';
import { EmptyState } from '../../components/ui/EmptyState';
import { CameraDropzone } from '../../components/camera/CameraDropzone';
import { DiagnosisResultCard } from '../../components/ai/DiagnosisResultCard';
import { useToast } from '../../components/ui/Toast';
import { aiApi } from '../../services/aiApi';
import { CropDiagnosis } from '../../types';
import { useLanguage } from '../../context/LanguageContext';
import { translateCropName } from '../../utils/i18nDomain';

export const CropDoctor: React.FC = () => {
  const { t, preferredLanguage } = useLanguage();
  const [cropHint, setCropHint] = useState<string>('Tomato');
  const [diagnosis, setDiagnosis] = useState<CropDiagnosis | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [diagnosisError, setDiagnosisError] = useState<string | null>(null);
  const toast = useToast();

  const handleImageAnalysis = async (file: File) => {
    setIsLoading(true);
    setDiagnosisError(null);
    try {
      const result = await aiApi.analyzeCropLeaf(file, cropHint, undefined, preferredLanguage);
      setDiagnosis(result);
    } catch (err) {
      console.error('Diagnosis failure', err);
      const msg = t('cropDoctor.diagnosisFailedDesc', 'Failed to analyze leaf photo. Please try a clearer image.');
      setDiagnosisError(msg);
      toast.error(msg);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <PageHeader
        variant="farmer"
        badge={t('cropDoctor.badge', 'AI COMPUTER VISION DIAGNOSTIC CLINIC')}
        badgeIcon={Stethoscope}
        title={t('cropDoctor.title', 'Crop Doctor & Disease Identification')}
        subtitle={t('cropDoctor.subtitle', 'Upload or photograph damaged crop leaves for instant AI visual disease identification and remedies.')}
        actions={
          <div className="flex items-center gap-2">
            <label htmlFor="crop-focus-select" className="text-xs font-semibold text-slate-300">{t('cropDoctor.cropFocus', 'Crop Focus:')}</label>
            <select
              id="crop-focus-select"
              value={cropHint}
              onChange={(e) => setCropHint(e.target.value)}
              className="rounded-xl border border-emerald-700/60 bg-slate-800/90 text-white px-3 py-2 text-xs font-bold focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
            >
              <option value="Tomato">{translateCropName('Tomato', t)}</option>
              <option value="Wheat">{translateCropName('Wheat', t)}</option>
              <option value="Rice">{translateCropName('Rice / Paddy', t)}</option>
              <option value="Cotton">{translateCropName('Cotton', t)}</option>
              <option value="Potato">{translateCropName('Potato', t)}</option>
              <option value="Other">{t('domain.category.other', 'Other Field Crop')}</option>
            </select>
          </div>
        }
      />

      {/* Main Grid: Upload vs Result */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Upload Zone */}
        <div className="lg:col-span-5 space-y-4">
          <Card className="p-6 space-y-4">
            <CardHeader>
              <div>
                <CardTitle className="text-base">{t('cropDoctor.scanCardTitle', 'Scan Crop Leaf / Foliage')}</CardTitle>
                <CardDescription>{t('cropDoctor.dropzoneSubtitle', 'Clear daylight photos help improve screening accuracy')}</CardDescription>
              </div>
            </CardHeader>

            <CameraDropzone
              onImageSelected={handleImageAnalysis}
              isLoading={isLoading}
              title={t('cropDoctor.dropzoneTitle', 'Drop leaf image or open camera')}
              subtitle={t('cropDoctor.dropzoneSubtitle', 'Clear daylight photos help improve screening accuracy')}
            />

            <div className="p-3 bg-purple-50/70 border border-purple-200/80 rounded-2xl text-xs text-purple-900 space-y-1">
              <span className="font-bold flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5 text-purple-700" /> {t('cropDoctor.capabilities', 'Diagnosis Capabilities:')}
              </span>
              <p className="text-purple-800 text-[11px] leading-relaxed">
                {t('cropDoctor.cap1', 'Early & late fungal blight screening')} • {t('cropDoctor.cap2', 'Pest damage & micronutrient chlorosis cues')} • {t('cropDoctor.cap3', 'Organic bio-remedy & approved IPM steps')}
              </p>
            </div>
          </Card>
        </div>

        {/* Diagnostic Output */}
        <div className="lg:col-span-7">
          {isLoading ? (
            <Card className="p-6 sm:p-8 space-y-5 min-h-[360px]">
              <div className="space-y-1">
                <span className="text-xs font-bold text-purple-700 uppercase tracking-wider">
                  {t('cropDoctor.diagnosing', 'Analyzing Leaf Specimen...')}
                </span>
                <p className="text-xs text-slate-500">
                  {t('cropDoctor.subtitle', 'Upload or photograph damaged crop leaves for instant AI visual disease identification and remedies.')}
                </p>
              </div>
              <SkeletonText lines={6} />
            </Card>
          ) : diagnosisError ? (
            <ErrorAlert
              variant="card"
              title={t('cropDoctor.diagnosisFailed', 'Diagnosis Failed')}
              message={diagnosisError}
              onDismiss={() => setDiagnosisError(null)}
            />
          ) : diagnosis ? (
            <DiagnosisResultCard diagnosis={diagnosis} />
          ) : (
            <EmptyState
              icon={Stethoscope}
              title={t('cropDoctor.awaitingTitle', 'Awaiting Crop Snapshot')}
              description={t('cropDoctor.awaitingDesc', 'Upload or capture a leaf photo on the left to inspect symptoms and treatment guidance.')}
              className="min-h-[360px]"
            />
          )}
        </div>
      </div>
    </div>
  );
};
