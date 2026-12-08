import React, { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  Tag,
  Plus,
  Percent,
  Calendar,
  Package,
  Trash2,
  ToggleLeft,
  ToggleRight,
  AlertCircle,
  CheckCircle2,
  RefreshCw,
  ExternalLink,
  X
} from 'lucide-react';
import { dealerV3Api, CreateDiscountInput, DealerProduct } from '../../services/dealerV3Api';
import { DealerDiscount, DiscountType } from '../../types';
import { PageHeader } from '../../components/ui/PageHeader';
import { Button } from '../../components/ui/Button';
import { CardSkeleton } from '../../components/ui/Skeleton';
import { ErrorAlert } from '../../components/ui/ErrorAlert';
import { EmptyState } from '../../components/ui/EmptyState';
import { useToast } from '../../components/ui/Toast';
import { useConfirm } from '../../components/ui/ConfirmModal';
import { useDialogAccessibility } from '../../hooks/useDialogAccessibility';

export const OffersDiscounts: React.FC = () => {
  const [discounts, setDiscounts] = useState<DealerDiscount[]>([]);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const toast = useToast();
  const confirmAction = useConfirm();
  const [catalogProducts, setCatalogProducts] = useState<DealerProduct[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [successToast, setSuccessToast] = useState<string | null>(null);

  // New Discount Form State
  const [showCreateModal, setShowCreateModal] = useState<boolean>(false);
  const createModalRef = useRef<HTMLDivElement | null>(null);
  useDialogAccessibility(showCreateModal, () => setShowCreateModal(false), createModalRef);
  const [formData, setFormData] = useState<CreateDiscountInput>({
    product_id: 0,
    title: '',
    discount_type: 'PERCENTAGE',
    discount_value: 10,
    min_quantity: 1,
    max_discount_inr: 500,
    max_discount_cap: 500,
    start_date: new Date().toISOString().split('T')[0],
    end_date: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    description: '',
    is_active: true
  });
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fetchData = async () => {
    setLoading(true);
    setFetchError(null);
    try {
      const [discList, prodList] = await Promise.all([
        dealerV3Api.getDiscounts(),
        dealerV3Api.getProducts()
      ]);
      setDiscounts(discList);
      setCatalogProducts(prodList);
      if (prodList.length > 0 && formData.product_id === 0) {
        setFormData((prev) => ({ ...prev, product_id: prodList[0].id }));
      }
    } catch (err) {
      console.error('Failed to load dealer discount data:', err);
      setFetchError('Unable to load promotional discounts right now. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);


  const handleToggle = async (id: number) => {
    try {
      const updated = await dealerV3Api.toggleDiscount(id);
      setDiscounts((prev) => prev.map((d) => (d.id === id ? updated : d)));
    } catch (err) {
      toast.error('Failed to toggle discount state');
    }
  };

  const handleDelete = async (id: number) => {
    const confirmed = await confirmAction({
      title: 'Delete Discount',
      message: 'Delete this promotional discount?',
      confirmLabel: 'Delete',
      variant: 'danger',
    });
    if (!confirmed) return;
    try {
      await dealerV3Api.deleteDiscount(id);
      setDiscounts((prev) => prev.filter((d) => d.id !== id));
      toast.success('Promotional discount deleted.');
    } catch (err) {
      toast.error('Failed to delete discount');
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.product_id || formData.product_id === 0) {
      setErrorMsg('Please select a product from your catalog');
      return;
    }
    if (formData.discount_type === 'PERCENTAGE' && formData.discount_value > 90) {
      setErrorMsg('Percentage discount cannot exceed 90%');
      return;
    }
    if (Number(formData.discount_value) <= 0) {
      setErrorMsg('Discount value must be greater than 0');
      return;
    }
    if (new Date(formData.end_date) <= new Date(formData.start_date)) {
      setErrorMsg('End date must be after start date');
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);

    try {
      const payload: CreateDiscountInput = {
        product_id: Number(formData.product_id),
        title: formData.title.trim(),
        discount_type: formData.discount_type,
        discount_value: Number(formData.discount_value),
        min_quantity: Number(formData.min_quantity) || 1,
        max_discount_cap: formData.max_discount_cap ?? formData.max_discount_inr ?? undefined,
        max_discount_inr: formData.max_discount_inr ?? formData.max_discount_cap ?? undefined,
        start_date: new Date(formData.start_date).toISOString(),
        end_date: new Date(formData.end_date).toISOString(),
        description: formData.description?.trim() || undefined,
        is_active: true
      };

      await dealerV3Api.createDiscount(payload);
      
      // Close modal
      setShowCreateModal(false);

      // Show success toast
      setSuccessToast('Promotional offer activated successfully.');
      setTimeout(() => setSuccessToast(null), 5000);

      // Refresh active discounts list immediately
      await fetchData();

      // Reset form
      setFormData({
        product_id: catalogProducts[0]?.id || 0,
        title: '',
        discount_type: 'PERCENTAGE',
        discount_value: 10,
        min_quantity: 1,
        max_discount_inr: 500,
        max_discount_cap: 500,
        start_date: new Date().toISOString().split('T')[0],
        end_date: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        description: '',
        is_active: true
      });
    } catch (err: any) {
      setErrorMsg(err.response?.data?.detail || 'Failed to create discount');
    } finally {
      setSubmitting(false);
    }
  };

  const openCreateModal = () => {
    setErrorMsg(null);
    if (catalogProducts.length > 0 && (!formData.product_id || formData.product_id === 0)) {
      setFormData((prev) => ({ ...prev, product_id: catalogProducts[0].id }));
    }
    setShowCreateModal(true);
  };

  return (
    <div className="space-y-6 pb-12">
      <PageHeader
        variant="dealer"
        badge="DEALER GROWTH SUITE"
        badgeIcon={Tag}
        title="Promotional Offers & Discounts"
        subtitle="Create seasonal discounts for seeds, fertilizers, and equipment. Products on sale display verified badges on the farmer marketplace with transparent pricing rules."
        actions={
          <Button
            onClick={openCreateModal}
            variant="primary"
            size="sm"
            icon={Plus}
          >
            Create New Offer
          </Button>
        }
      />

      {/* Success Toast */}
      {successToast && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs font-bold flex items-center justify-between gap-2 shadow-sm animate-fade-in">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{successToast}</span>
          </div>
          <button
            type="button"
            onClick={() => setSuccessToast(null)}
            aria-label="Dismiss notification"
            className="text-emerald-700 hover:text-emerald-900 p-1 rounded-lg hover:bg-emerald-100/80 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Discounts List */}
      {loading ? (
        <CardSkeleton count={3} columns="grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5" />
      ) : fetchError ? (
        <ErrorAlert
          variant="card"
          title="Could Not Load Discounts"
          message={fetchError}
          onRetry={fetchData}
        />
      ) : discounts.length === 0 ? (
        <EmptyState
          icon={Tag}
          title="No Promotional Offers Active"
          description="Create seasonal offers for high-demand agricultural inputs to attract local farmers during sowing season."
          actionLabel="Create Promotional Discount"
          onAction={openCreateModal}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {discounts.map((disc) => (
            <div
              key={disc.id}
              className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm hover:shadow-md transition flex flex-col justify-between space-y-4"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                    {disc.discount_type === 'PERCENTAGE'
                      ? `${disc.discount_value}% OFF`
                      : `₹${disc.discount_value} OFF`}
                  </span>

                  <button
                    onClick={() => handleToggle(disc.id)}
                    className="flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-800 transition"
                  >
                    {disc.is_active ? (
                      <span className="flex items-center gap-1 text-emerald-600 font-bold">
                        <ToggleRight className="w-5 h-5" /> Active
                      </span>
                    ) : (
                      <span className="flex items-center gap-1 text-slate-400">
                        <ToggleLeft className="w-5 h-5" /> Paused
                      </span>
                    )}
                  </button>
                </div>

                <div>
                  <h3 className="font-bold text-base text-slate-800 line-clamp-1">{disc.title}</h3>
                  <span className="text-xs text-slate-500 font-medium block mt-0.5">
                    Product: {disc.product_name || `Product #${disc.product_id}`}
                  </span>
                </div>

                {/* Price Display */}
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-100 flex items-center justify-between">
                  <div>
                    <span className="text-[10px] uppercase font-bold text-slate-400 block">Original Price</span>
                    <span className="text-xs line-through text-slate-400">
                      ₹{disc.original_price?.toLocaleString('en-IN') || 0}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] uppercase font-bold text-emerald-600 block">Discounted Price</span>
                    <span className="text-lg font-black text-emerald-700">
                      ₹{disc.discounted_price?.toLocaleString('en-IN') || 0}
                    </span>
                  </div>
                </div>

                {disc.description && (
                  <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                    {disc.description}
                  </p>
                )}

                <div className="text-[11px] text-slate-500 space-y-1 pt-2 border-t border-slate-100">
                  <div className="flex items-center justify-between">
                    <span>Min Quantity:</span>
                    <span className="font-semibold text-slate-700">{disc.min_quantity} Units</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Valid Until:</span>
                    <span className="font-semibold text-slate-700">
                      {new Date(disc.end_date).toLocaleDateString()}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-end pt-3 border-t border-slate-100">
                <button
                  onClick={() => handleDelete(disc.id)}
                  className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 transition"
                  title="Delete offer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create Modal */}
      {showCreateModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-sm"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowCreateModal(false);
          }}
        >
          <div
            ref={createModalRef}
            role="dialog"
            aria-modal="true"
            aria-label="Create Promotional Offer"
            tabIndex={-1}
            className="bg-white rounded-2xl max-w-lg w-full p-4 sm:p-6 space-y-4 shadow-2xl border border-slate-100 max-h-[90vh] overflow-y-auto focus:outline-none"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="font-bold text-lg text-slate-800">
                  Create Promotional Offer
                </h3>
                <p className="text-xs text-slate-500">
                  Configure discounted prices for products in your store catalog.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close offer modal"
                onClick={() => setShowCreateModal(false)}
                className="min-w-[40px] min-h-[40px] p-2 inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {errorMsg && (
              <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl text-xs font-semibold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            <form onSubmit={handleCreate} className="space-y-4 pt-1">
              {/* Product Selection */}
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700">Select Catalog Product</label>
                {catalogProducts.length === 0 ? (
                  <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl space-y-2.5">
                    <div className="flex items-center gap-2 text-xs font-semibold text-amber-900">
                      <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                      <span>No products found in your catalog. Add a product first.</span>
                    </div>
                    <div>
                      <Link
                        to="/shopkeeper/products"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold transition shadow-sm"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Go to Product Catalog</span>
                        <ExternalLink className="w-3 h-3 ml-0.5" />
                      </Link>
                    </div>
                  </div>
                ) : (
                  <>
                    <select
                      required
                      value={formData.product_id || ''}
                      onChange={(e) => {
                        const selId = Number(e.target.value);
                        const selProd = catalogProducts.find((p) => p.id === selId);
                        setFormData((prev) => ({
                          ...prev,
                          product_id: selId,
                          title: prev.title || (selProd ? `Special Offer: ${selProd.name}` : '')
                        }));
                      }}
                      className="w-full p-3 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-500 font-semibold text-slate-800"
                    >
                      <option value="">Select a catalog product</option>
                      {catalogProducts.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} - ₹{p.price}
                        </option>
                      ))}
                    </select>

                    {formData.product_id > 0 && (() => {
                      const selected = catalogProducts.find((p) => p.id === formData.product_id);
                      if (!selected) return null;
                      const orig = selected.price;
                      const discVal = Number(formData.discount_value) || 0;
                      let calculated = orig;
                      if (formData.discount_type === 'PERCENTAGE') {
                        calculated = Math.max(0, orig * (1 - (discVal / 100)));
                      } else {
                        calculated = Math.max(0, orig - discVal);
                      }
                      return (
                        <div className="p-2.5 bg-emerald-50/70 border border-emerald-100 rounded-xl flex flex-wrap items-center justify-between text-xs gap-2">
                          <span className="text-slate-600 font-medium">Original: <strong className="text-slate-800">₹{orig}</strong></span>
                          <span className="text-emerald-700 font-bold">Offer Price: <strong>₹{calculated.toFixed(2)}</strong></span>
                          <span className="text-slate-500 text-[11px]">Stock: {selected.stock_quantity} {selected.unit}</span>
                        </div>
                      );
                    })()}
                  </>
                )}
              </div>

              {/* Offer Title */}
              <div className="space-y-1">
                <label className="block text-xs font-bold text-slate-700">Offer Title</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Sowing Special - 15% OFF Basmati Seeds"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  className="w-full p-3 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-500"
                />
              </div>

              {/* Discount Type & Value */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block text-xs font-bold text-slate-700">Discount Type</label>
                  <select
                    value={formData.discount_type}
                    onChange={(e) => setFormData({ ...formData, discount_type: e.target.value as DiscountType })}
                    className="w-full p-3 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-500 font-semibold"
                  >
                    <option value="PERCENTAGE">Percentage (%)</option>
                    <option value="FLAT_AMOUNT">Flat Amount (₹)</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-bold text-slate-700">
                    Discount Value {formData.discount_type === 'PERCENTAGE' ? '(%)' : '(₹)'}
                  </label>
                  <input
                    type="number"
                    min="1"
                    max={formData.discount_type === 'PERCENTAGE' ? 90 : 100000}
                    required
                    value={formData.discount_value}
                    onChange={(e) => setFormData({ ...formData, discount_value: Number(e.target.value) })}
                    className="w-full p-3 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-500 font-bold"
                  />
                </div>
              </div>

              {/* Min Quantity & Max Cap */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block text-xs font-bold text-slate-700">Min Quantity</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={formData.min_quantity}
                    onChange={(e) => setFormData({ ...formData, min_quantity: Number(e.target.value) })}
                    className="w-full p-3 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-500 font-semibold"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-bold text-slate-700">Max Discount Cap (₹)</label>
                  <input
                    type="number"
                    min="1"
                    value={formData.max_discount_cap ?? formData.max_discount_inr ?? ''}
                    onChange={(e) => {
                      const val = e.target.value ? Number(e.target.value) : undefined;
                      setFormData({ ...formData, max_discount_inr: val, max_discount_cap: val });
                    }}
                    placeholder="Optional max limit"
                    className="w-full p-3 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-500 font-semibold"
                  />
                </div>
              </div>

              {/* Start and End Date */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block text-xs font-bold text-slate-700">Start Date</label>
                  <input
                    type="date"
                    required
                    value={formData.start_date}
                    onChange={(e) => setFormData({ ...formData, start_date: e.target.value })}
                    className="w-full p-3 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-bold text-slate-700">End Date</label>
                  <input
                    type="date"
                    required
                    value={formData.end_date}
                    onChange={(e) => setFormData({ ...formData, end_date: e.target.value })}
                    className="w-full p-3 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              {/* Description */}
              <div className="space-y-1">
                <label className="block text-xs font-bold text-slate-700">Description / Terms</label>
                <textarea
                  rows={2}
                  placeholder="e.g. Valid on bulk purchase of certified hybrid seeds. Free local delivery on orders above ₹5,000."
                  value={formData.description || ''}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  className="w-full p-3 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 text-xs font-bold text-slate-500 hover:text-slate-700 rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting || catalogProducts.length === 0}
                  className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 disabled:cursor-not-allowed text-white text-xs font-bold rounded-xl shadow-sm transition"
                >
                  {submitting ? 'Activating Offer...' : 'Activate Discount'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
export default OffersDiscounts;
