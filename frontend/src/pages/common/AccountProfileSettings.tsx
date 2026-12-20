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
  const { setLanguage, t } = useLanguage();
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
      setErrorMsg(t('profile.errors.nameMin', 'Full name must be at least 2 characters.'));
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
      const savedTxt = t('profile.accountSavedSuccess', 'Profile and language preference updated successfully.');
      setSuccessMsg(savedTxt);
      toast.success(savedTxt);
    } catch (err: any) {
      const detail = err?.response?.data?.detail;
      const msg = Array.isArray(detail)
        ? detail[0]?.msg || t('profile.validationError', 'Validation error.')
        : typeof detail === 'string'
        ? detail
        : t('profile.saveError', 'Unable to update profile settings.');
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
        badge={t('profile.accountBadge', 'ACCOUNT & LANGUAGE PREFERENCES')}
        badgeIcon={ShieldCheck}
        title={t('profile.accountTitle', 'Profile & Regional Language Settings')}
        subtitle={t(
          'profile.accountSubtitle',
          'Manage your personal details, regional address, and preferred AI AgriGuide language.'
        )}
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
              <h2 className="text-base font-extrabold text-slate-900">
                {t('profile.accountDetails', 'Account Details')}
              </h2>
              <p className="text-xs text-slate-500">
                {t('profile.accountDetailsDesc', 'Your personal contact and regional address')}
              </p>
            </div>
          </div>

          <Input
            label={t('auth.fullName', 'Full Name')}
            icon={UserIcon}
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            required
          />
          <Input
            label={t('auth.email', 'Email Address')}
            icon={Mail}
            value={user?.email || ''}
            disabled
            helperText={t('profile.emailReadOnly', 'Registered login email (cannot be changed here)')}
          />
          <Input
            label={t('auth.phone', 'Phone Number')}
            icon={Phone}
            value={phoneNumber}
            onChange={(e) => setPhoneNumber(e.target.value)}
            placeholder={t('auth.phonePlaceholder', '9876543210')}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <StateSelector
              label={t('auth.state', 'State')}
              value={stateName}
              onChange={(next) => setStateName(next)}
              placeholder={t('ui.statePlaceholder', 'e.g. Maharashtra')}
            />
            <Input
              label={t('auth.district', 'District')}
              icon={MapPin}
              value={district}
              onChange={(e) => setDistrict(e.target.value)}
              placeholder={t('auth.districtPlaceholder', 'e.g. Pune')}
            />
          </div>

          <Input
            label={t('profile.completeAddress', 'Complete Address')}
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder={t('marketplace.addressPlaceholder', 'Flat / House / Street Name')}
          />
        </Card>

        <Card className="p-6 space-y-4 border-slate-200/90">
          <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
            <div className="w-10 h-10 rounded-2xl bg-emerald-50 border border-emerald-200 text-agri-700 flex items-center justify-center">
              <Globe className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-slate-900">
                {t('profile.languageSection', 'Language & AI AgriGuide Preference')}
              </h2>
              <p className="text-xs text-slate-500">
                {t(
                  'profile.languageHelper',
                  'Changing language updates the AgriVision workspace, AI AgriGuide responses, and supported voice controls.'
                )}
              </p>
            </div>
          </div>

          <PreferredLanguagePicker
            stateValue={stateName}
            value={preferredLanguage}
            onChange={(code) => setPreferredLanguage(code)}
            label={t('auth.preferredLanguage', 'Preferred Language')}
            helperText={t(
              'ui.pickerDefaultHelper',
              'AI AgriGuide will respond in {name} ({native}). Hindi and English are always available and you can update this anytime in Profile Settings.',
              { name: savedLangMeta.name, native: savedLangMeta.native }
            )}
          />
        </Card>
      </div>

      <div className="flex justify-end bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
        <Button type="submit" variant="primary" size="lg" icon={Save} isLoading={saving}>
          {t('profile.saveAccountBtn', 'Save Profile & Language Settings')}
        </Button>
      </div>
    </form>
  );
};

export default AccountProfileSettings;
