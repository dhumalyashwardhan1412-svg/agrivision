import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  CreditCard,
  Globe,
  Landmark,
  Loader2,
  Mail,
  MapPin,
  Phone,
  QrCode,
  Save,
  ShieldCheck,
  Sprout,
  Trash2,
  Upload,
  User,
} from 'lucide-react';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { PageHeader } from '../../components/ui/PageHeader';
import { Input } from '../../components/ui/Input';
import { Badge } from '../../components/ui/Badge';
import { farmerProfileApi } from '../../services/farmerProfileApi';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { StateSelector } from '../../components/common/StateSelector';
import { PreferredLanguagePicker } from '../../components/common/PreferredLanguagePicker';
import { FarmerProfileSettings } from '../../types';
import { resolveMediaUrl } from '../../utils/formatters';
import { getLanguageMetadata } from '../../utils/indianLanguages';
import { translateDomainValue } from '../../utils/i18nDomain';

const UPI_REGEX = /^[a-zA-Z0-9.\-_]{2,256}@[a-zA-Z][a-zA-Z0-9.\-]{1,64}$/;
const PINCODE_REGEX = /^\d{6}$/;
const IFSC_REGEX = /^[A-Z]{4}0[A-Z0-9]{6}$/;
const BANK_ACC_REGEX = /^\d{9,18}$/;

export const FarmerProfileSettingsPage: React.FC = () => {
  const { refreshUser } = useAuth();
  const { setLanguage, t } = useLanguage();
  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [uploadingPhoto, setUploadingPhoto] = useState<boolean>(false);
  const [uploadingQr, setUploadingQr] = useState<boolean>(false);
  const [removingQr, setRemovingQr] = useState<boolean>(false);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const qrInputRef = useRef<HTMLInputElement | null>(null);

  const [profile, setProfile] = useState<FarmerProfileSettings | null>(null);

  // Form state fields
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');

  const [farmName, setFarmName] = useState('');
  const [farmLocation, setFarmLocation] = useState('');
  const [totalLandArea, setTotalLandArea] = useState('1');
  const [primaryCrops, setPrimaryCrops] = useState('');
  const [irrigationSource, setIrrigationSource] = useState('Drip');

  const [village, setVillage] = useState('');
  const [city, setCity] = useState('');
  const [district, setDistrict] = useState('');
  const [stateName, setStateName] = useState('');
  const [preferredLanguage, setPreferredLanguage] = useState('en');
  const [pincode, setPincode] = useState('');
  const [address, setAddress] = useState('');

  const [upiId, setUpiId] = useState('');
  const [bankHolder, setBankHolder] = useState('');
  const [bankName, setBankName] = useState('');
  const [bankAccountNumber, setBankAccountNumber] = useState('');
  const [bankIfsc, setBankIfsc] = useState('');

  const hydrateForm = (data: FarmerProfileSettings) => {
    setProfile(data);
    setFullName(data.full_name || '');
    setEmail(data.email || '');
    setPhoneNumber(data.phone_number || '');
    setFarmName(data.farm_name || '');
    setFarmLocation(data.farm_location || '');
    setTotalLandArea(String(data.total_land_area ?? 0));
    setPrimaryCrops(data.primary_crops || '');
    setIrrigationSource(data.irrigation_source || 'Drip');
    setVillage(data.village || '');
    setCity(data.city || '');
    setDistrict(data.district || '');
    setStateName(data.state || '');
    setPreferredLanguage(data.preferred_language || 'en');
    setPincode(data.pincode || '');
    setAddress(data.address || '');
    setUpiId(data.upi_id || '');
    setBankHolder(data.bank_account_holder || '');
    setBankName(data.bank_name || '');
    setBankAccountNumber(data.bank_account_number || '');
    setBankIfsc(data.bank_ifsc_code || '');
  };

  useEffect(() => {
    const loadProfile = async () => {
      setLoading(true);
      setErrorMsg(null);
      try {
        const data = await farmerProfileApi.getProfile();
        hydrateForm(data);
      } catch (err: any) {
        setErrorMsg(err?.response?.data?.detail || t('profile.loadError', 'Failed to load farmer profile settings.'));
      } finally {
        setLoading(false);
      }
    };
    loadProfile();
  }, []);

  const validateClientForm = (): string | null => {
    if (fullName.trim().length < 2) {
      return t('profile.errors.nameMin', 'Full name must be at least 2 characters.');
    }
    const phoneClean = phoneNumber.trim();
    if (phoneClean) {
      const digits = phoneClean.replace(/\D/g, '');
      if (digits.length < 10) {
        return t('profile.errors.phoneFormat', 'Phone number must be a valid 10-digit Indian mobile number.');
      }
    }
    const areaVal = parseFloat(totalLandArea);
    if (!Number.isFinite(areaVal) || areaVal < 0 || areaVal > 10000) {
      return t('profile.errors.landRange', 'Farm size must be between 0 and 10,000 acres.');
    }
    if (pincode.trim() && !PINCODE_REGEX.test(pincode.trim())) {
      return t('profile.errors.pincodeFormat', 'Pincode must be a 6-digit number.');
    }
    if (upiId.trim() && !UPI_REGEX.test(upiId.trim())) {
      return t('profile.errors.upiFormat', 'Enter a valid UPI ID (e.g. name@okaxis).');
    }
    const accCompact = bankAccountNumber.trim().replace(/\s+/g, '');
    if (accCompact && !BANK_ACC_REGEX.test(accCompact)) {
      return t('profile.errors.bankAccFormat', 'Bank account number must be 9 to 18 digits.');
    }
    const ifscNorm = bankIfsc.trim().replace(/\s+/g, '').toUpperCase();
    if (ifscNorm && !IFSC_REGEX.test(ifscNorm)) {
      return t('profile.errors.ifscFormat', 'IFSC code must be 11 characters (e.g. SBIN0001234).');
    }
    return null;
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const validationError = validateClientForm();
    if (validationError) {
      setErrorMsg(validationError);
      return;
    }

    setSaving(true);
    try {
      const updated = await farmerProfileApi.updateProfile({
        full_name: fullName.trim(),
        phone_number: phoneNumber.trim() || undefined,
        farm_name: farmName.trim(),
        farm_location: farmLocation.trim(),
        total_land_area: parseFloat(totalLandArea) || 0,
        primary_crops: primaryCrops.trim(),
        irrigation_source: irrigationSource.trim(),
        village: village.trim(),
        city: city.trim(),
        district: district.trim() || city.trim(),
        state: stateName.trim(),
        preferred_language: preferredLanguage,
        pincode: pincode.trim(),
        address: address.trim(),
        upi_id: upiId.trim(),
        bank_account_holder: bankHolder.trim(),
        bank_name: bankName.trim(),
        bank_account_number: bankAccountNumber.trim(),
        bank_ifsc_code: bankIfsc.trim(),
      });
      hydrateForm(updated);
      setLanguage(updated.preferred_language || preferredLanguage, false);
      await refreshUser();
      setSuccessMsg(t('profile.savedSuccess', 'Profile, farm address, and payment settings saved successfully.'));
    } catch (err: any) {
      const detail = err?.response?.data?.detail;
      if (Array.isArray(detail) && detail.length > 0) {
        setErrorMsg(detail[0]?.msg || t('profile.validationError', 'Validation failed. Please review your entries.'));
      } else {
        setErrorMsg(typeof detail === 'string' ? detail : t('profile.saveError', 'Failed to save profile settings.'));
      }
    } finally {
      setSaving(false);
    }
  };

  const validateImageFile = (file: File): string | null => {
    const allowed = ['image/png', 'image/jpeg', 'image/webp'];
    if (!allowed.includes(file.type)) {
      return t('profile.errors.imageType', 'Only PNG, JPG, or WEBP image files are supported.');
    }
    if (file.size > 5 * 1024 * 1024) {
      return t('profile.errors.imageSize', 'Image file must be 5 MB or smaller.');
    }
    return null;
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setErrorMsg(null);
    setSuccessMsg(null);
    const err = validateImageFile(file);
    if (err) {
      setErrorMsg(err);
      return;
    }

    setUploadingPhoto(true);
    try {
      const res = await farmerProfileApi.uploadProfilePhoto(file);
      hydrateForm(res.profile);
      await refreshUser();
      setSuccessMsg(res.message);
    } catch (uploadErr: any) {
      setErrorMsg(uploadErr?.response?.data?.detail || t('profile.photoError', 'Failed to upload profile photo.'));
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleQrUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setErrorMsg(null);
    setSuccessMsg(null);
    const err = validateImageFile(file);
    if (err) {
      setErrorMsg(err);
      return;
    }

    setUploadingQr(true);
    try {
      const res = await farmerProfileApi.uploadUpiQr(file);
      hydrateForm(res.profile);
      await refreshUser();
      setSuccessMsg(res.message);
    } catch (uploadErr: any) {
      setErrorMsg(uploadErr?.response?.data?.detail || t('profile.qrError', 'Failed to upload UPI QR code image.'));
    } finally {
      setUploadingQr(false);
    }
  };

  const handleRemoveQr = async () => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setRemovingQr(true);
    try {
      const res = await farmerProfileApi.deleteUpiQr();
      hydrateForm(res.profile);
      await refreshUser();
      setSuccessMsg(res.message);
    } catch (err: any) {
      setErrorMsg(err?.response?.data?.detail || t('profile.qrRemoveError', 'Failed to remove UPI QR code.'));
    } finally {
      setRemovingQr(false);
    }
  };

  const resolvedAvatar = resolveMediaUrl(profile?.avatar_url);
  const resolvedQr = resolveMediaUrl(profile?.upi_qr_url);
  const isUpiReady = Boolean((upiId || '').trim() || resolvedQr);

  if (loading) {
    return (
      <div className="p-12 flex flex-col items-center justify-center gap-3 text-slate-600 text-sm">
        <Loader2 className="w-8 h-8 animate-spin text-agri-700" />
        <span>{t('profile.loading', 'Loading your profile & payment settings...')}</span>
      </div>
    );
  }

  return (
    <form onSubmit={handleSaveProfile} className="space-y-6 pb-24">
      {/* Header Banner */}
      <PageHeader
        variant="farmer"
        badge={t('profile.badge', 'FARMER ACCOUNT & PAYMENT PREFERENCES')}
        badgeIcon={ShieldCheck}
        title={t('profile.title', 'My Profile & Settings')}
        subtitle={t('profile.subtitle', 'Update your farm profile, regional language, and UPI payout settings for direct buyer orders.')}
        actions={
          <div className="flex items-center gap-2 bg-white/10 border border-white/15 rounded-2xl px-4 py-2.5 text-xs font-bold shrink-0">
            <ShieldCheck className={`w-4 h-4 ${isUpiReady ? 'text-[#a3e635]' : 'text-amber-300'}`} aria-hidden="true" />
            <span>{isUpiReady ? t('profile.upiEnabled', 'UPI Checkout Enabled') : t('profile.upiPending', 'UPI Setup Pending')}</span>
          </div>
        }
      />

      {/* Feedback Alerts */}
      <AnimatePresence>
        {errorMsg && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            role="alert"
            className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-xs sm:text-sm font-medium text-rose-800 flex items-start gap-2.5"
          >
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </motion.div>
        )}

        {successMsg && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs sm:text-sm font-medium text-emerald-900 flex items-start gap-2.5"
          >
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <span>{successMsg}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* SECTION A & B GRID: Personal + Farm Info */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* A. Personal Information */}
        <Card className="p-6 space-y-5 border-slate-200/90">
          <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
            <div className="w-10 h-10 rounded-2xl bg-emerald-50 border border-emerald-200 text-agri-700 flex items-center justify-center">
              <User className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-slate-900">{t('profile.personalSection', 'Personal Information')}</h2>
              <p className="text-xs text-slate-500">{t('profile.accountDetailsDesc', 'Your personal contact and regional address')}</p>
            </div>
          </div>

          {/* Profile Photo */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-4 p-4 rounded-2xl bg-slate-50 border border-slate-200/70">
            <div className="w-16 h-16 rounded-2xl bg-agri-700 text-white flex items-center justify-center font-extrabold text-xl overflow-hidden border-2 border-white shadow-sm shrink-0">
              {resolvedAvatar ? (
                <img src={resolvedAvatar} alt={fullName || 'Farmer Photo'} className="w-full h-full object-cover" />
              ) : (
                <span>{(fullName || 'F').charAt(0).toUpperCase()}</span>
              )}
            </div>
            <div className="flex-1 space-y-2">
              <div>
                <p className="text-xs font-bold text-slate-800">{t('profile.profilePhoto', 'Profile Photo')}</p>
                <p className="text-[11px] text-slate-500">{t('profile.errors.imageSize', 'Image file must be 5 MB or smaller.')}</p>
              </div>
              <input
                ref={photoInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={handlePhotoUpload}
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                icon={Camera}
                isLoading={uploadingPhoto}
                onClick={() => photoInputRef.current?.click()}
              >
                {resolvedAvatar ? t('profile.changePhoto', 'Change Photo') : t('profile.uploadPhoto', 'Upload Photo')}
              </Button>
            </div>
          </div>

          <div className="space-y-3.5">
            <Input
              label={t('auth.fullName', 'Full Name')}
              icon={User}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder={t('auth.namePlaceholder', 'e.g. Rajesh Kumar')}
              required
            />
            <div>
              <Input
                label={t('auth.email', 'Email Address')}
                icon={Mail}
                value={email}
                disabled
                helperText={t('profile.emailReadOnly', 'Registered login email (cannot be changed here)')}
              />
            </div>
            <Input
              label={t('auth.phone', 'Phone Number')}
              icon={Phone}
              value={phoneNumber}
              onChange={(e) => setPhoneNumber(e.target.value)}
              placeholder={t('auth.phonePlaceholder', '9876543210')}
            />
          </div>
        </Card>

        {/* B. Farm Information */}
        <Card className="p-6 space-y-5 border-slate-200/90">
          <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
            <div className="w-10 h-10 rounded-2xl bg-lime-50 border border-lime-200 text-agri-700 flex items-center justify-center">
              <Sprout className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-slate-900">{t('profile.farmSection', 'Farm Information')}</h2>
              <p className="text-xs text-slate-500">{t('profile.subtitle', 'Update your farm profile, regional language, and UPI payout settings for direct buyer orders.')}</p>
            </div>
          </div>

          <div className="space-y-3.5">
            <Input
              label={t('profile.farmName', 'Farm Name')}
              value={farmName}
              onChange={(e) => setFarmName(e.target.value)}
              placeholder={t('profile.farmName', 'Farm Name')}
            />
            <Input
              label={t('profile.farmLocation', 'Farm Location')}
              icon={MapPin}
              value={farmLocation}
              onChange={(e) => setFarmLocation(e.target.value)}
              placeholder={t('auth.districtPlaceholder', 'e.g. Pune')}
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input
                label={t('profile.farmSize', 'Farm Size (Acres)')}
                type="number"
                step="0.1"
                min="0"
                value={totalLandArea}
                onChange={(e) => setTotalLandArea(e.target.value)}
              />
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  {t('auth.irrigation', 'Primary Irrigation Source')}
                </label>
                <select
                  value={irrigationSource}
                  onChange={(e) => setIrrigationSource(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-agri-600/30"
                >
                  <option value="Drip">{translateDomainValue('irrigationSystem', 'Drip Irrigation', t)}</option>
                  <option value="Sprinkler">{translateDomainValue('irrigationSystem', 'Sprinkler', t)}</option>
                  <option value="Tubewell">{translateDomainValue('irrigationSystem', 'Tubewell / Borewell', t)}</option>
                  <option value="Canal">{translateDomainValue('irrigationSystem', 'Canal', t)}</option>
                  <option value="Rainfed">{translateDomainValue('irrigationSystem', 'Rainfed', t)}</option>
                </select>
              </div>
            </div>
            <Input
              label={t('profile.cropsGrown', 'Crops Grown')}
              value={primaryCrops}
              onChange={(e) => setPrimaryCrops(e.target.value)}
              placeholder={t('profile.cropsGrown', 'Crops Grown')}
            />
          </div>
        </Card>
      </div>

      {/* SECTION C: Address Information */}
      <Card className="p-6 space-y-5 border-slate-200/90">
        <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
          <div className="w-10 h-10 rounded-2xl bg-emerald-50 border border-emerald-200 text-agri-700 flex items-center justify-center">
            <MapPin className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-extrabold text-slate-900">{t('profile.addressSection', 'Address Information')}</h2>
            <p className="text-xs text-slate-500">{t('profile.accountDetailsDesc', 'Your personal contact and regional address')}</p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Input
            label={t('profile.village', 'Village')}
            value={village}
            onChange={(e) => setVillage(e.target.value)}
            placeholder={t('profile.village', 'Village')}
          />
          <Input
            label={t('profile.cityTaluka', 'City / Taluka')}
            value={city}
            onChange={(e) => setCity(e.target.value)}
            placeholder={t('auth.districtPlaceholder', 'e.g. Pune')}
          />
          <StateSelector
            label={t('auth.state', 'State')}
            value={stateName}
            onChange={(next) => setStateName(next)}
            placeholder="e.g. Maharashtra"
          />
          <Input
            label={t('profile.pincode', 'Pincode')}
            value={pincode}
            onChange={(e) => setPincode(e.target.value)}
            placeholder="e.g. 411001"
            maxLength={6}
          />
        </div>

        <Input
          label={t('profile.completeAddress', 'Complete Address')}
          value={address}
          onChange={(e) => setAddress(e.target.value)}
          placeholder={t('profile.completeAddress', 'Complete Address')}
        />
      </Card>

      {/* SECTION C2: Language Preference */}
      <Card className="p-6 space-y-4 border-slate-200/90">
        <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
          <div className="w-10 h-10 rounded-2xl bg-emerald-50 border border-emerald-200 text-agri-700 flex items-center justify-center">
            <Globe className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-base font-extrabold text-slate-900">{t('profile.languageSection', 'Language & AI AgriGuide Preference')}</h2>
            <p className="text-xs text-slate-500">
              {t('profile.languageHelper', 'Changing language updates the AgriVision workspace, AI AgriGuide responses, and supported voice controls.')}
            </p>
          </div>
        </div>

        <PreferredLanguagePicker
          stateValue={stateName}
          value={preferredLanguage}
          onChange={(code) => setPreferredLanguage(code)}
          label={t('auth.preferredLanguage', 'Preferred Language')}
          helperText={`${getLanguageMetadata(preferredLanguage).name} (${getLanguageMetadata(preferredLanguage).native}) — ${t('profile.languageHelper', 'Changing language updates the AgriVision workspace, AI AgriGuide responses, and supported voice controls.')}`}
        />
      </Card>

      {/* SECTION D: Dedicated UPI Payment Settings + Bank Details */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* UPI Payment Settings Card */}
        <Card className="lg:col-span-3 p-6 border-emerald-200 bg-gradient-to-br from-emerald-50/60 via-white to-lime-50/40 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-emerald-100">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-agri-700 to-emerald-600 text-white flex items-center justify-center shadow-sm">
                <QrCode className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-extrabold text-slate-900">{t('profile.upiSection', 'UPI Payment Settings')}</h2>
                <p className="text-xs text-slate-600">
                  {t('profile.howUpiWorksDesc', 'Verified buyers paying via UPI will see your configured UPI ID and QR code to transfer produce payments directly to you.')}
                </p>
              </div>
            </div>

            <Badge variant={isUpiReady ? 'green' : 'amber'} size="sm">
              {isUpiReady ? t('profile.upiReadyBadge', 'READY FOR BUYER UPI') : t('profile.upiNotConfigured', 'NOT CONFIGURED')}
            </Badge>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-start">
            {/* UPI ID Input */}
            <div className="space-y-4">
              <Input
                label={t('profile.farmerUpiId', 'Farmer UPI ID')}
                value={upiId}
                onChange={(e) => setUpiId(e.target.value)}
                placeholder="e.g. ramesh.patil@oksbi"
              />

              <div className="rounded-2xl bg-white/90 border border-emerald-200/80 p-3.5 text-xs text-slate-600 space-y-1.5">
                <p className="font-bold text-emerald-900 flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-600" />
                  {t('profile.howUpiWorksTitle', 'How Buyer UPI Checkout Works')}
                </p>
                <p>
                  {t('profile.howUpiWorksDesc', 'Verified buyers paying via UPI will see your configured UPI ID and QR code to transfer produce payments directly to you.')}
                </p>
              </div>
            </div>

            {/* UPI QR Upload & Preview */}
            <div className="rounded-2xl bg-white border border-emerald-200/90 p-4 flex flex-col items-center text-center space-y-3 shadow-sm">
              <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-800">
                {t('profile.qrPreview', 'UPI QR Code Preview')}
              </span>

              {resolvedQr ? (
                <div className="relative p-2 rounded-2xl bg-slate-50 border border-slate-200">
                  <img
                    src={resolvedQr}
                    alt={t('profile.qrPreview', 'UPI QR Code Preview')}
                    className="w-40 h-40 object-contain rounded-xl bg-white"
                  />
                </div>
              ) : (
                <div className="w-40 h-40 rounded-2xl bg-slate-50 border-2 border-dashed border-emerald-300/70 flex flex-col items-center justify-center p-3 text-slate-500 gap-2">
                  <QrCode className="w-9 h-9 text-emerald-600/60" />
                  <span className="text-[11px] font-medium">{t('profile.noQrYet', 'No UPI QR uploaded yet')}</span>
                </div>
              )}

              <input
                ref={qrInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={handleQrUpload}
              />

              <div className="flex flex-wrap items-center justify-center gap-2 w-full">
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  icon={Upload}
                  isLoading={uploadingQr}
                  disabled={removingQr}
                  onClick={() => qrInputRef.current?.click()}
                >
                  {resolvedQr ? t('profile.replaceQr', 'Replace QR Code') : t('profile.uploadQr', 'Upload QR Code')}
                </Button>

                {resolvedQr && (
                  <Button
                    type="button"
                    variant="danger"
                    size="sm"
                    icon={Trash2}
                    isLoading={removingQr}
                    disabled={uploadingQr}
                    onClick={handleRemoveQr}
                  >
                    {t('profile.removeQr', 'Remove QR')}
                  </Button>
                )}
              </div>
              <span className="text-[10px] text-slate-400">{t('profile.errors.imageSize', 'Image file must be 5 MB or smaller.')}</span>
            </div>
          </div>
        </Card>

        {/* Bank Details Card */}
        <Card className="lg:col-span-2 p-6 space-y-4 border-slate-200/90">
          <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
            <div className="w-10 h-10 rounded-2xl bg-slate-100 border border-slate-200 text-slate-700 flex items-center justify-center">
              <Landmark className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-slate-900">{t('profile.bankSection', 'Bank Settlement Details')}</h2>
              <p className="text-xs text-slate-500">{t('profile.howUpiWorksTitle', 'How Buyer UPI Checkout Works')}</p>
            </div>
          </div>

          <div className="space-y-3.5">
            <Input
              label={t('profile.accountHolder', 'Account Holder Name')}
              value={bankHolder}
              onChange={(e) => setBankHolder(e.target.value)}
              placeholder={t('profile.accountHolder', 'Account Holder Name')}
            />
            <Input
              label={t('profile.bankName', 'Bank Name')}
              value={bankName}
              onChange={(e) => setBankName(e.target.value)}
              placeholder={t('profile.bankName', 'Bank Name')}
            />
            <Input
              label={t('profile.accountNumber', 'Account Number')}
              icon={CreditCard}
              value={bankAccountNumber}
              onChange={(e) => setBankAccountNumber(e.target.value)}
              placeholder={t('profile.accountNumber', 'Account Number')}
            />
            <Input
              label={t('profile.ifscCode', 'IFSC Code')}
              value={bankIfsc}
              onChange={(e) => setBankIfsc(e.target.value.toUpperCase())}
              placeholder="e.g. SBIN0001234"
              maxLength={11}
            />
          </div>
        </Card>
      </div>

      {/* Save Action Bar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
        <p className="text-xs text-slate-500">
          {t('profile.subtitle', 'Update your farm profile, regional language, and UPI payout settings for direct buyer orders.')}
        </p>
        <Button
          type="submit"
          variant="primary"
          size="lg"
          icon={Save}
          isLoading={saving}
        >
          {t('profile.savePaymentBtn', 'Save Profile & Payment Settings')}
        </Button>
      </div>
    </form>
  );
};

export default FarmerProfileSettingsPage;
