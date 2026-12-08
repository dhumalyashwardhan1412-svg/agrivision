import React, { useEffect, useState } from 'react';
import { Globe, Mail, MapPin, Phone, Save, ShieldCheck, User as UserIcon } from 'lucide-react';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { PageHeader, PageHeaderVariant } from '../../components/ui/PageHeader';
import { ErrorAlert } from '../../components/ui/ErrorAlert';
import { useToast } from '../../components/ui/Toast';
import { StateSelector } from '../../components/common/StateSelector';
import { PreferredLanguagePicker } from '../../components/common/PreferredLanguagePicker';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { authApi } from '../../services/authApi';
import { getLanguageMetadata } from '../../utils/indianLanguages';

const HEADER_VARIANT_BY_ROLE: Record<string, PageHeaderVariant> = {
  CUSTOMER: 'buyer',
  SHOPKEEPER: 'dealer',
  ADMIN: 'admin',
  FARMER: 'farmer',
};

export const AccountProfileSettings: React.FC = () => {
  const { user, refreshUser } = useAuth();
  const { setLanguage } = useLanguage();
  const toast = useToast();

  const [fullName, setFullName] = useState(user?.full_name || '');
  const [phoneNumber, setPhoneNumber] = useState(user?.phone_number || '');
  const [stateName, setStateName] = useState(user?.state || '');
  const [district, setDistrict] = useState(user?.district || '');
  const [address, setAddress] = useState(user?.address || '');
  const [preferredLanguage, setPreferredLanguage] = useState(user?.preferred_language || 'en');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    setFullName(user.full_name || '');
    setPhoneNumber(user.phone_number || '');
    setStateName(user.state || '');
    setDistrict(user.district || '');
    setAddress(user.address || '');
    setPreferredLanguage(user.preferred_language || 'en');
  }, [user]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!fullName.trim() || fullName.trim().length < 2) {
      setErrorMsg('Full name must be at least 2 characters.');
      return;
    }

    setSaving(true);
    try {
      const updated = await authApi.updateProfile({
        full_name: fullName.trim(),
        phone_number: phoneNumber.trim() || undefined,
        state: stateName.trim() || undefined,
        district: district.trim() || undefined,
        address: address.trim() || undefined,
        preferred_language: preferredLanguage,
      });
      setLanguage(updated.preferred_language || preferredLanguage, false);
      await refreshUser();
      setSuccessMsg('Profile and language preference updated successfully.');
      toast.success('Profile and language preference saved.');
    } catch (err: any) {
      const detail = err?.response?.data?.detail;
      const msg = Array.isArray(detail)
        ? detail[0]?.msg || 'Validation error.'
        : typeof detail === 'string'
        ? detail
        : 'Unable to update profile settings.';
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  const variant = HEADER_VARIANT_BY_ROLE[user?.role || 'CUSTOMER'] || 'buyer';
  const savedLangMeta = getLanguageMetadata(preferredLanguage);

  return (
    <form onSubmit={handleSave} className="space-y-6">
      <PageHeader
        variant={variant}
        badge="ACCOUNT & LANGUAGE PREFERENCES"
        badgeIcon={ShieldCheck}
        title="Profile & Regional Language Settings"
        subtitle="Manage your location, contact details, and saved preferred language for AgriVision and AI AgriGuide."
      />

      {errorMsg && (
        <ErrorAlert message={errorMsg} onDismiss={() => setErrorMsg(null)} />
      )}

      {successMsg && (
        <div
          role="status"
          className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm font-semibold"
        >
          {successMsg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="p-6 space-y-4 border-slate-200/90">
          <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
            <div className="w-10 h-10 rounded-2xl bg-emerald-50 border border-emerald-200 text-agri-700 flex items-center justify-center">
              <UserIcon className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-slate-900">Account Details</h2>
              <p className="text-xs text-slate-500">Your personal contact and regional address</p>
            </div>
          </div>

          <Input
            label="Full Name"
            icon={UserIcon}
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            required
          />
          <Input
            label="Email Address"
            icon={Mail}
            value={user?.email || ''}
            disabled
            helperText="Verified account email cannot be changed."
          />
          <Input
            label="Phone Number"
            icon={Phone}
            value={phoneNumber}
            onChange={(e) => setPhoneNumber(e.target.value)}
            placeholder="9876543210"
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <StateSelector
              label="State"
              value={stateName}
              onChange={(next) => setStateName(next)}
              placeholder="e.g. Maharashtra"
            />
            <Input
              label="District"
              icon={MapPin}
              value={district}
              onChange={(e) => setDistrict(e.target.value)}
              placeholder="e.g. Pune"
            />
          </div>

          <Input
            label="Address"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="Street / Locality / Landmark"
          />
        </Card>

        <Card className="p-6 space-y-4 border-slate-200/90">
          <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
            <div className="w-10 h-10 rounded-2xl bg-emerald-50 border border-emerald-200 text-agri-700 flex items-center justify-center">
              <Globe className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-slate-900">Language &amp; AI AgriGuide Preference</h2>
              <p className="text-xs text-slate-500">
                Customize your preferred language at any time
              </p>
            </div>
          </div>

          <PreferredLanguagePicker
            stateValue={stateName}
            value={preferredLanguage}
            onChange={(code) => setPreferredLanguage(code)}
            label="Preferred Language"
            helperText={`Saved language: ${savedLangMeta.name} (${savedLangMeta.native}). Changing your state keeps this saved preference until you explicitly choose another language.`}
          />
        </Card>
      </div>

      <div className="flex justify-end bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
        <Button type="submit" variant="primary" size="lg" icon={Save} isLoading={saving}>
          Save Profile &amp; Language Settings
        </Button>
      </div>
    </form>
  );
};

export default AccountProfileSettings;
