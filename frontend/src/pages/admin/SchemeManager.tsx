import React, { useEffect, useState } from 'react';
import {
  Landmark,
  Plus,
  CheckCircle,
  ExternalLink,
  Edit2,
  Trash2,
  RefreshCw,
  Search,
  ShieldCheck,
  AlertCircle
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { PageHeader } from '../../components/ui/PageHeader';
import { Modal } from '../../components/ui/Modal';
import { TableSkeleton } from '../../components/ui/Skeleton';
import { ErrorAlert } from '../../components/ui/ErrorAlert';
import { EmptyState } from '../../components/ui/EmptyState';
import { DataTable } from '../../components/ui/DataTable';
import { useToast } from '../../components/ui/Toast';
import { useConfirm } from '../../components/ui/ConfirmModal';
import { adminV3Api } from '../../services/adminV3Api';
import { GovernmentScheme, SchemeCategory, GovernmentType } from '../../types';
import { useLanguage } from '../../context/LanguageContext';
import { localizeSchemeFields, translateDomainValue, translateStateName } from '../../utils/i18nDomain';

export const SchemeManager: React.FC = () => {
  const { t } = useLanguage();
  const [schemes, setSchemes] = useState<GovernmentScheme[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');

  // Create / Edit modal
  const [modalOpen, setModalOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [selectedSchemeId, setSelectedSchemeId] = useState<number | null>(null);

  const [formData, setFormData] = useState({
    name: '',
    scheme_code: '',
    government_type: 'CENTRAL' as GovernmentType,
    state: 'All India',
    category: 'SUBSIDY' as SchemeCategory,
    short_description: '',
    benefits: '',
    eligibility_criteria_text: '',
    eligible_farmer_categories: 'ALL',
    eligible_crops: 'ALL',
    min_land_acres: 0,
    max_land_acres: 50,
    required_documents: 'Aadhaar, Land Registry 7/12, Bank Passbook',
    official_website_url: '',
    application_url: '',
    is_active: true
  });

  const [actionLoading, setActionLoading] = useState(false);
  const toast = useToast();
  const confirmAction = useConfirm();

  const fetchSchemes = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await adminV3Api.getSchemes();
      setSchemes(data);
    } catch (err: any) {
      setError(err.response?.data?.detail || t('admin.schemes.loadError', 'Failed to fetch government schemes.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSchemes();
  }, []);

  const handleOpenAdd = () => {
    setIsEditing(false);
    setSelectedSchemeId(null);
    setFormData({
      name: '',
      scheme_code: '',
      government_type: 'CENTRAL',
      state: 'All India',
      category: 'SUBSIDY',
      short_description: '',
      benefits: '',
      eligibility_criteria_text: '',
      eligible_farmer_categories: 'ALL',
      eligible_crops: 'ALL',
      min_land_acres: 0,
      max_land_acres: 50,
      required_documents: 'Aadhaar, Land Registry 7/12, Bank Passbook',
      official_website_url: '',
      application_url: '',
      is_active: true
    });
    setModalOpen(true);
  };

  const handleOpenEdit = (s: GovernmentScheme) => {
    setIsEditing(true);
    setSelectedSchemeId(s.id);
    setFormData({
      name: s.name,
      scheme_code: s.scheme_code,
      government_type: s.government_type,
      state: s.state,
      category: s.category,
      short_description: s.short_description,
      benefits: s.benefits,
      eligibility_criteria_text: s.eligibility_criteria_text,
      eligible_farmer_categories: s.eligible_farmer_categories,
      eligible_crops: s.eligible_crops,
      min_land_acres: s.min_land_acres,
      max_land_acres: s.max_land_acres || 50,
      required_documents: s.required_documents,
      official_website_url: s.official_website_url || '',
      application_url: s.application_url || '',
      is_active: s.is_active
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setActionLoading(true);
      if (isEditing && selectedSchemeId) {
        await adminV3Api.updateScheme(selectedSchemeId, formData);
        toast.success(t('admin.schemes.updatedToast', 'Government scheme updated.'));
      } else {
        await adminV3Api.createScheme(formData);
        toast.success(t('admin.schemes.createdToast', 'Government scheme created.'));
      }
      setModalOpen(false);
      await fetchSchemes();
    } catch (err: any) {
      toast.error(err.response?.data?.detail || t('admin.schemes.saveErr', 'Failed to save scheme.'));
    } finally {
      setActionLoading(false);
    }
  };

  const handleVerify = async (id: number) => {
    try {
      setActionLoading(true);
      await adminV3Api.verifyScheme(id);
      toast.success(t('admin.schemes.verifiedToast', 'Scheme verified.'));
      await fetchSchemes();
    } catch (err: any) {
      toast.error(err.response?.data?.detail || t('admin.schemes.verifyErr', 'Failed to verify scheme.'));
    } finally {
      setActionLoading(false);
    }
  };

  const handleDelete = async (id: number, name?: string) => {
    const confirmed = await confirmAction({
      title: t('admin.schemes.deleteTitle', 'Delete Government Scheme'),
      message: t('admin.schemes.deleteMsg', 'Are you sure you want to delete {name}?', { name: name || '' }),
      confirmLabel: t('common.delete', 'Delete'),
      variant: 'danger',
    });
    if (!confirmed) return;
    try {
      setActionLoading(true);
      await adminV3Api.deleteScheme(id);
      toast.success(t('admin.schemes.deletedToast', 'Scheme deleted.'));
      await fetchSchemes();
    } catch (err: any) {
      toast.error(err.response?.data?.detail || t('admin.schemes.deleteErr', 'Failed to delete scheme.'));
    } finally {
      setActionLoading(false);
    }
  };

  const filteredSchemes = schemes.filter((s) => {
    const matchesCategory = categoryFilter === 'ALL' || s.category === categoryFilter;
    const matchesSearch =
      s.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.state.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.scheme_code.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  return (
    <div className="space-y-6">
      <PageHeader
        variant="admin"
        badge={t('admin.schemes.badge', 'ADMIN SCHEME GOVERNANCE')}
        badgeIcon={Landmark}
        title={t('admin.schemes.title', 'Government Schemes Registry')}
        subtitle={t('admin.schemes.subtitle', 'Maintain verified Central & State agricultural welfare initiatives across regions.')}
        actions={
          <div className="flex items-center gap-2">
            <Button onClick={handleOpenAdd} variant="primary" size="sm" icon={Plus}>
              {t('admin.schemes.addOfficialScheme', 'Add Official Scheme')}
            </Button>
            <Button
              onClick={fetchSchemes}
              disabled={loading}
              variant="secondary"
              size="sm"
              aria-label={t('common.refresh', 'Refresh')}
              className="bg-white/10 text-white border-white/20 hover:bg-white/20"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </Button>
          </div>
        }
      />

      {error && (
        <ErrorAlert
          variant="card"
          title={t('admin.schemes.loadErrorTitle', 'Could Not Load Schemes')}
          message={error}
          onRetry={fetchSchemes}
        />
      )}

      {/* Filter Bar */}
      <Card className="p-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
          <input
            type="text"
            placeholder={t('admin.schemes.searchPlaceholder', 'Search scheme name, state, or code...')}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-4 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500"
          />
        </div>

        <div className="flex items-center gap-2">
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="text-xs border border-slate-200 rounded-xl px-3 py-2 bg-white font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-purple-500"
          >
            <option value="ALL">{t('common.all', 'All')}</option>
            <option value="SUBSIDY">{translateDomainValue('schemeCategory', 'SUBSIDY', t)}</option>
            <option value="INSURANCE">{translateDomainValue('schemeCategory', 'INSURANCE', t)}</option>
            <option value="LOAN_CREDIT">{translateDomainValue('schemeCategory', 'LOAN_CREDIT', t)}</option>
            <option value="EQUIPMENT">{translateDomainValue('schemeCategory', 'EQUIPMENT', t)}</option>
            <option value="IRRIGATION">{translateDomainValue('schemeCategory', 'IRRIGATION', t)}</option>
            <option value="CROP_SUPPORT">{translateDomainValue('schemeCategory', 'CROP_SUPPORT', t)}</option>
          </select>
        </div>
      </Card>

      {/* Schemes List */}
      <Card className="p-6">
        <CardHeader className="px-0 pt-0 mb-4">
          <CardTitle className="text-base font-bold text-slate-900">
            {t('admin.schemes.registeredCount', 'Registered Schemes ({count})', { count: filteredSchemes.length })}
          </CardTitle>
          <CardDescription className="text-xs text-slate-500">
            {t('admin.schemes.subtitle', 'Maintain verified Central & State agricultural welfare initiatives across regions.')}
          </CardDescription>
        </CardHeader>

        {loading ? (
          <TableSkeleton rows={5} cols={6} />
        ) : filteredSchemes.length === 0 ? (
          <EmptyState
            icon={Landmark}
            title={t('admin.schemes.emptyTitle', 'No Schemes Match Criteria')}
            description={t('ui.adjustSearchFilter', 'Try adjusting your search or filter settings.')}
            actionLabel={searchQuery || categoryFilter !== 'ALL' ? t('common.reset', 'Reset') : t('admin.schemes.addOfficialScheme', 'Add Official Scheme')}
            onAction={() => {
              if (searchQuery || categoryFilter !== 'ALL') {
                setSearchQuery('');
                setCategoryFilter('ALL');
              } else {
                handleOpenAdd();
              }
            }}
            className="border-0 shadow-none p-6"
          />
        ) : (
          <DataTable
            data={filteredSchemes}
            keyExtractor={(s) => s.id}
            columns={[
              {
                key: 'details',
                header: t('admin.schemes.colSchemeDetails', 'Scheme Details'),
                className: 'max-w-xs',
                render: (s) => {
                  const loc = localizeSchemeFields(s, t);
                  return (
                  <div>
                    <div className="font-bold text-slate-900 text-sm">{loc.name}</div>
                    <div className="text-[11px] text-slate-400 font-mono mt-0.5">{s.scheme_code}</div>
                    {s.official_website_url && (
                      <a
                        href={s.official_website_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] text-sky-700 hover:underline mt-1 font-semibold"
                      >
                        <ExternalLink className="w-3 h-3" /> {t('admin.schemes.portalLink', 'Portal')}
                      </a>
                    )}
                  </div>
                  );
                },
              },
              {
                key: 'type',
                header: t('admin.schemes.colTypeJurisdiction', 'Type / Jurisdiction'),
                render: (s) => (
                  <div>
                    <Badge variant={s.government_type === 'CENTRAL' ? 'blue' : 'purple'} size="sm">
                      {translateDomainValue('governmentType', s.government_type, t)}
                    </Badge>
                    <div className="text-[11px] text-slate-500 mt-1">{translateStateName(s.state, t)}</div>
                  </div>
                ),
              },
              {
                key: 'category',
                header: t('admin.schemes.colCategory', 'Category'),
                render: (s) => (
                  <span className="bg-slate-100 text-slate-700 px-2 py-0.5 rounded text-[10px] font-bold uppercase">
                    {translateDomainValue('schemeCategory', s.category, t)}
                  </span>
                ),
              },
              {
                key: 'benefits',
                header: t('admin.schemes.colKeyBenefits', 'Key Benefits'),
                className: 'max-w-xs text-slate-600',
                render: (s) => <span className="line-clamp-2">{localizeSchemeFields(s, t).benefits}</span>,
              },
              {
                key: 'verified',
                header: t('admin.schemes.colVerification', 'Official Verification'),
                render: (s) =>
                  s.is_verified ? (
                    <div>
                      <span className="inline-flex items-center gap-1 text-emerald-700 font-bold text-[11px]">
                        <CheckCircle className="w-3.5 h-3.5" /> {t('common.verified', 'Verified')}
                      </span>
                      <div className="text-[10px] text-slate-400 font-mono mt-0.5">
                        {s.last_verified_date || t('common.active', 'Active')}
                      </div>
                    </div>
                  ) : (
                    <Button
                      size="sm"
                      onClick={() => handleVerify(s.id)}
                      className="px-2.5 text-[10px] bg-emerald-700 hover:bg-emerald-800 text-white gap-1"
                    >
                      <ShieldCheck className="w-3 h-3" /> {t('admin.schemes.verifyNow', 'Verify Now')}
                    </Button>
                  ),
              },
              {
                key: 'actions',
                header: t('common.actions', 'Actions'),
                align: 'right',
                render: (s) => (
                  <div className="flex items-center justify-end gap-1.5">
                    <Button
                      size="sm"
                      variant="outline"
                      aria-label={`${t('common.edit', 'Edit')} ${s.name}`}
                      onClick={() => handleOpenEdit(s)}
                      className="px-2.5 text-[11px]"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      aria-label={`${t('common.delete', 'Delete')} ${s.name}`}
                      onClick={() => handleDelete(s.id, localizeSchemeFields(s, t).name)}
                      className="px-2.5 text-[11px] text-rose-600 border-rose-200 hover:bg-rose-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                ),
              },
            ]}
            renderMobileCard={(s) => {
              const loc = localizeSchemeFields(s, t);
              return (
              <div className="space-y-2.5 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-bold text-slate-900 text-sm break-words">{loc.name}</div>
                    <div className="text-[11px] text-slate-400 font-mono">{s.scheme_code} · {translateStateName(s.state, t)}</div>
                  </div>
                  <Badge variant={s.government_type === 'CENTRAL' ? 'blue' : 'purple'} size="sm">
                    {translateDomainValue('governmentType', s.government_type, t)}
                  </Badge>
                </div>
                <p className="text-slate-600 line-clamp-2">{loc.benefits}</p>
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                  <span className="bg-slate-100 text-slate-700 px-2 py-0.5 rounded text-[10px] font-bold uppercase">
                    {translateDomainValue('schemeCategory', s.category, t)}
                  </span>
                  {s.is_verified ? (
                    <span className="inline-flex items-center gap-1 text-emerald-700 font-bold text-[11px]">
                      <CheckCircle className="w-3.5 h-3.5" /> {t('common.verified', 'Verified')}
                    </span>
                  ) : (
                    <Button
                      size="sm"
                      onClick={() => handleVerify(s.id)}
                      className="bg-emerald-700 hover:bg-emerald-800 text-white gap-1"
                    >
                      <ShieldCheck className="w-3.5 h-3.5" /> {t('admin.schemes.verifyNow', 'Verify Now')}
                    </Button>
                  )}
                </div>
                <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                  {s.official_website_url && (
                    <a
                      href={s.official_website_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs text-sky-700 hover:underline font-semibold mr-auto"
                    >
                      <ExternalLink className="w-3.5 h-3.5" /> {t('admin.schemes.portalLink', 'Portal')}
                    </a>
                  )}
                  <Button size="sm" variant="outline" onClick={() => handleOpenEdit(s)} className="gap-1">
                    <Edit2 className="w-3.5 h-3.5" /> {t('common.edit', 'Edit')}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleDelete(s.id, loc.name)}
                    className="text-rose-600 border-rose-200 hover:bg-rose-50 gap-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> {t('common.delete', 'Delete')}
                  </Button>
                </div>
              </div>
              );
            }}
          />
        )}
      </Card>

      {/* Scheme Create / Edit Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={isEditing ? t('admin.schemes.editTitle', 'Edit Government Scheme') : t('admin.schemes.createTitle', 'Register New Government Scheme')}
      >
        <form onSubmit={handleSubmit} className="space-y-4 pt-2 max-h-[75vh] overflow-y-auto px-1">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">{t('admin.schemes.fieldTitle', 'Scheme Title *')}</label>
              <input
                type="text"
                required
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="PMFBY"
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">{t('admin.schemes.fieldCode', 'Scheme Code *')}</label>
              <input
                type="text"
                required
                value={formData.scheme_code}
                onChange={(e) => setFormData({ ...formData, scheme_code: e.target.value })}
                placeholder="PMFBY-CENTRAL"
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500 font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">{t('admin.schemes.fieldGovLevel', 'Government Level')}</label>
              <select
                value={formData.government_type}
                onChange={(e) => setFormData({ ...formData, government_type: e.target.value as any })}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white"
              >
                <option value="CENTRAL">{t('admin.schemes.centralGov', 'Central Government')}</option>
                <option value="STATE">{t('admin.schemes.stateGov', 'State Government')}</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">{t('admin.schemes.fieldState', 'Jurisdiction / State')}</label>
              <input
                type="text"
                value={formData.state}
                onChange={(e) => setFormData({ ...formData, state: e.target.value })}
                placeholder="Maharashtra"
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">{t('admin.schemes.colCategory', 'Category')}</label>
              <select
                value={formData.category}
                onChange={(e) => setFormData({ ...formData, category: e.target.value as any })}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white"
              >
                <option value="SUBSIDY">{translateDomainValue('schemeCategory', 'SUBSIDY', t)}</option>
                <option value="INSURANCE">{translateDomainValue('schemeCategory', 'INSURANCE', t)}</option>
                <option value="LOAN_CREDIT">{translateDomainValue('schemeCategory', 'LOAN_CREDIT', t)}</option>
                <option value="EQUIPMENT">{translateDomainValue('schemeCategory', 'EQUIPMENT', t)}</option>
                <option value="IRRIGATION">{translateDomainValue('schemeCategory', 'IRRIGATION', t)}</option>
                <option value="CROP_SUPPORT">{translateDomainValue('schemeCategory', 'CROP_SUPPORT', t)}</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">{t('admin.schemes.fieldSummary', 'Short Summary / Highlights *')}</label>
            <input
              type="text"
              required
              value={formData.short_description}
              onChange={(e) => setFormData({ ...formData, short_description: e.target.value })}
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">{t('admin.schemes.fieldBenefits', 'Direct Financial & Equipment Benefits *')}</label>
            <textarea
              rows={2}
              required
              value={formData.benefits}
              onChange={(e) => setFormData({ ...formData, benefits: e.target.value })}
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">{t('admin.schemes.fieldEligibility', 'Eligibility Criteria Details *')}</label>
            <textarea
              rows={2}
              required
              value={formData.eligibility_criteria_text}
              onChange={(e) => setFormData({ ...formData, eligibility_criteria_text: e.target.value })}
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">{t('admin.schemes.fieldPortalUrl', 'Official Portal URL (.gov.in) *')}</label>
              <input
                type="url"
                required
                value={formData.official_website_url}
                onChange={(e) => setFormData({ ...formData, official_website_url: e.target.value })}
                placeholder="https://pmkisan.gov.in"
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">{t('admin.schemes.fieldAppUrl', 'Online Application URL')}</label>
              <input
                type="url"
                value={formData.application_url}
                onChange={(e) => setFormData({ ...formData, application_url: e.target.value })}
                placeholder="https://pmkisan.gov.in/RegistrationForm.aspx"
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl font-mono"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">{t('admin.schemes.fieldDocs', 'Required Documents')}</label>
            <input
              type="text"
              value={formData.required_documents}
              onChange={(e) => setFormData({ ...formData, required_documents: e.target.value })}
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl"
            />
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <Button variant="outline" type="button" onClick={() => setModalOpen(false)}>
              {t('common.cancel', 'Cancel')}
            </Button>
            <Button type="submit" disabled={actionLoading} className="bg-purple-700 hover:bg-purple-800 text-white">
              {actionLoading ? t('admin.schemes.saving', 'Saving...') : isEditing ? t('admin.schemes.saveChanges', 'Save Changes') : t('admin.schemes.publishScheme', 'Publish Scheme')}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
