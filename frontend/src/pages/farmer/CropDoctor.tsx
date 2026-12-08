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

export const CropDoctor: React.FC = () => {
  const [cropHint, setCropHint] = useState<string>('Tomato');
  const [diagnosis, setDiagnosis] = useState<CropDiagnosis | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [diagnosisError, setDiagnosisError] = useState<string | null>(null);
  const toast = useToast();

  const handleImageAnalysis = async (file: File) => {
    setIsLoading(true);
    setDiagnosisError(null);
    try {
      const result = await aiApi.analyzeCropLeaf(file, cropHint);
      setDiagnosis(result);
    } catch (err) {
      console.error('Diagnosis failure', err);
      const msg = 'Failed to analyze leaf photo. Please try a clearer image.';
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
        badge="AI COMPUTER VISION DIAGNOSTIC CLINIC"
        badgeIcon={Stethoscope}
        title="Crop Doctor & Disease Identification"
        subtitle="Capture or upload a photo of infected crop leaves to receive immediate pathogen identification, organic bio-treatments, and chemical spray dosages."
        actions={
          <div className="flex items-center gap-2">
            <label htmlFor="crop-focus-select" className="text-xs font-semibold text-slate-300">Crop Focus:</label>
            <select
              id="crop-focus-select"
              value={cropHint}
              onChange={(e) => setCropHint(e.target.value)}
              className="rounded-xl border border-emerald-700/60 bg-slate-800/90 text-white px-3 py-2 text-xs font-bold focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
            >
              <option value="Tomato">Tomato</option>
              <option value="Wheat">Wheat</option>
              <option value="Rice">Rice / Paddy</option>
              <option value="Cotton">Cotton</option>
              <option value="Potato">Potato</option>
              <option value="Other">Other Field Crop</option>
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
                <CardTitle className="text-base">Scan Crop Leaf / Foliage</CardTitle>
                <CardDescription>Position camera 10-15 cm from infected spot</CardDescription>
              </div>
            </CardHeader>

            <CameraDropzone
              onImageSelected={handleImageAnalysis}
              isLoading={isLoading}
              title="Capture Leaf or Fruit Photo"
              subtitle="Focus on spots, chlorosis, lesions, or wilting symptoms"
            />

            <div className="p-3 bg-purple-50/70 border border-purple-200/80 rounded-2xl text-xs text-purple-900 space-y-1">
              <span className="font-bold flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5 text-purple-700" /> Diagnosis Capabilities:
              </span>
              <p className="text-purple-800 text-[11px] leading-relaxed">
                Identifies Early/Late Blight, Powdery Mildew, Rust, Leaf Curl Virus, Bacterial Blight, and Nutrient Chlorosis with confidence percentages.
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
                  Analyzing Leaf Specimen...
                </span>
                <p className="text-xs text-slate-500">
                  Inspecting pigmentation, lesions, and foliar pathology against Indian agronomic benchmarks.
                </p>
              </div>
              <SkeletonText lines={6} />
            </Card>
          ) : diagnosisError ? (
            <ErrorAlert
              variant="card"
              title="Diagnosis Failed"
              message={diagnosisError}
              onDismiss={() => setDiagnosisError(null)}
            />
          ) : diagnosis ? (
            <DiagnosisResultCard diagnosis={diagnosis} />
          ) : (
            <EmptyState
              icon={Stethoscope}
              title="Awaiting Crop Snapshot"
              description="Take or upload a clear close-up photo on the left to initiate the Vision & Agronomy Diagnostic Engine."
              className="min-h-[360px]"
            />
          )}
        </div>
      </div>
    </div>
  );
};
