import React, { useState, useEffect, useRef } from 'react';
import { PackageCheck, Plus, Search, Tag, CheckCircle2, AlertCircle, RefreshCw, X } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { PageHeader } from '../../components/ui/PageHeader';
import { TableSkeleton } from '../../components/ui/Skeleton';
import { ErrorAlert } from '../../components/ui/ErrorAlert';
import { EmptyState } from '../../components/ui/EmptyState';
import { DataTable } from '../../components/ui/DataTable';
import { useDialogAccessibility } from '../../hooks/useDialogAccessibility';
import { dealerV3Api, DealerProduct, CreateDealerProductInput } from '../../services/dealerV3Api';
import { formatINR } from '../../utils/formatters';
import { useLanguage } from '../../context/LanguageContext';
import { translateDomainValue } from '../../utils/i18nDomain';

export const ProductInventory: React.FC = () => {
  const { t } = useLanguage();
  const [products, setProducts] = useState<DealerProduct[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');

  // Add Product Modal
  const [showAddModal, setShowAddModal] = useState<boolean>(false);
  const addModalRef = useRef<HTMLDivElement | null>(null);
  useDialogAccessibility(showAddModal, () => setShowAddModal(false), addModalRef);
  const [newProduct, setNewProduct] = useState<CreateDealerProductInput>({
    name: '',
    category: 'Fertilizer',
    brand: '',
    price: 0,
    unit: '50kg Bag',
    stock_quantity: 100,
    low_stock_threshold: 10,
    is_organic: false,
    description: ''
  });
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [modalError, setModalError] = useState<string | null>(null);
  const [successToast, setSuccessToast] = useState<string | null>(null);

  const fetchProducts = async () => {
    setLoading(true);
    setFetchError(null);
    try {
      const data = await dealerV3Api.getProducts();
      setProducts(data);
    } catch (err) {
      console.error('Failed to load dealer catalog:', err);
      setFetchError(t('dealer.inventory.loadError', 'Unable to load your product catalog right now. Please try again.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProducts();
  }, []);

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProduct.name.trim()) {
      setModalError(t('dealer.inventory.nameError', 'Please provide a product name'));
      return;
    }
    if (newProduct.price <= 0) {
      setModalError(t('dealer.inventory.priceError', 'Price must be greater than ₹0'));
      return;
    }

    setSubmitting(true);
    setModalError(null);

    try {
      await dealerV3Api.createProduct({
        ...newProduct,
        name: newProduct.name.trim(),
        brand: newProduct.brand?.trim() || undefined,
        description: newProduct.description?.trim() || undefined
      });

      setShowAddModal(false);
      setSuccessToast(t('dealer.inventory.addedToast', 'Product "{name}" added to your catalog successfully.', { name: newProduct.name.trim() }));
      setTimeout(() => setSuccessToast(null), 5000);

      // Reset
      setNewProduct({
        name: '',
        category: 'Fertilizer',
        brand: '',
        price: 0,
        unit: '50kg Bag',
        stock_quantity: 100,
        low_stock_threshold: 10,
        is_organic: false,
        description: ''
      });

      await fetchProducts();
    } catch (err: any) {
      setModalError(err.response?.data?.detail || 'Failed to create product');
    } finally {
      setSubmitting(false);
    }
  };

  const categories = ['ALL', ...Array.from(new Set(products.map((p) => p.category)))];

  const filtered = products.filter((p) => {
    const matchesSearch =
      p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (p.brand && p.brand.toLowerCase().includes(searchQuery.toLowerCase()));
    const matchesCat = selectedCategory === 'ALL' || p.category === selectedCategory;
    return matchesSearch && matchesCat;
  });

  return (
    <div className="space-y-6">
      <PageHeader
        variant="dealer"
        badge={t('dealer.inventory.badge', 'STORE INVENTORY')}
        badgeIcon={PackageCheck}
        title={t('dealer.inventory.title', 'Agricultural Store Product Catalog')}
        subtitle={t('dealer.inventory.subtitle', 'Maintain stock levels, retail pricing, and supplier brands for local farmer lookup.')}
        actions={
          <Button
            variant="primary"
            size="sm"
            icon={Plus}
            onClick={() => {
              setModalError(null);
              setShowAddModal(true);
            }}
          >
            {t('dealer.inventory.addProduct', 'Add New Product')}
          </Button>
        }
      />

      {successToast && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs font-bold flex items-center justify-between gap-2 shadow-sm animate-fade-in">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{successToast}</span>
          </div>
          <button
            type="button"
            onClick={() => setSuccessToast(null)}
            aria-label={t('common.close', 'Dismiss notification')}
            className="text-emerald-700 hover:text-emerald-900 p-1 rounded-lg hover:bg-emerald-100/80 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Filters & Search */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
        <div className="relative flex-1 min-w-[240px]">
          <Search className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
          <input
            type="text"
            placeholder={t('dealer.inventory.searchPlaceholder', 'Search by product name or brand...')}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-4 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-500"
          />
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs font-bold text-slate-600">{t('dealer.inventory.categoryFilter', 'Category:')}</span>
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="p-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-500 font-semibold"
          >
            {categories.map((c) => (
              <option key={c} value={c}>
                {c === 'ALL' ? t('common.all', 'All') : translateDomainValue('category', c, t)}
              </option>
            ))}
          </select>
        </div>
      </div>

      <Card className="p-6">
        {loading ? (
          <TableSkeleton rows={5} cols={6} />
        ) : fetchError ? (
          <ErrorAlert
            variant="card"
            title={t('dealer.inventory.loadErrorTitle', 'Could Not Load Catalog')}
            message={fetchError}
            onRetry={fetchProducts}
          />
        ) : products.length === 0 ? (
          <EmptyState
            icon={PackageCheck}
            title={t('dealer.inventory.emptyTitle', 'Your Product Catalog is Empty')}
            description={t('dealer.inventory.subtitle', 'Add seeds, fertilizers, pesticides, and farm tools so local farmers can discover your store.')}
            actionLabel={t('dealer.inventory.addFirst', 'Add Your First Product')}
            onAction={() => {
              setModalError(null);
              setShowAddModal(true);
            }}
            className="border-0 shadow-none p-6"
          />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={Search}
            title={t('dealer.inventory.noMatchTitle', 'No Matching Products')}
            description={t('dealer.inventory.searchPlaceholder', 'No products match your search or selected category.')}
            actionLabel={t('marketplace.clearFilters', 'Clear Filters')}
            onAction={() => {
              setSearchQuery('');
              setSelectedCategory('ALL');
            }}
            className="border-0 shadow-none p-6"
          />
        ) : (
          <DataTable
            data={filtered}
            keyExtractor={(p) => p.id}
            columns={[
              {
                key: 'name',
                header: t('dealer.inventory.colItemName', 'Item Name'),
                render: (p) => (
                  <span className="font-bold text-slate-900">
                    {p.name}
                    {p.is_organic && (
                      <span className="ml-2 px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                        {t('dealer.inventory.organic', 'Organic')}
                      </span>
                    )}
                  </span>
                ),
              },
              { key: 'category', header: t('dealer.inventory.colCategory', 'Category'), render: (p) => translateDomainValue('category', p.category, t) },
              {
                key: 'brand',
                header: t('dealer.inventory.colBrand', 'Brand'),
                render: (p) => <span className="font-semibold text-slate-600">{p.brand || '—'}</span>,
              },
              {
                key: 'price',
                header: t('dealer.inventory.colPrice', 'Price'),
                render: (p) => <span className="font-mono font-bold text-slate-900">{formatINR(p.price)}</span>,
              },
              { key: 'unit', header: t('dealer.inventory.colPackUnit', 'Pack Unit'), render: (p) => p.unit },
              {
                key: 'stock',
                header: t('dealer.inventory.colStock', 'Stock on Hand'),
                render: (p) => <span className="font-bold text-slate-800">{p.stock_quantity} {t('domain.unit.units', 'Units')}</span>,
              },
              {
                key: 'status',
                header: t('dealer.inventory.colStatus', 'Status'),
                render: (p) => (
                  <Badge variant={p.stock_quantity > 0 ? 'green' : 'red'} size="sm">
                    {p.stock_quantity > 0 ? t('dealer.inventory.inStock', 'IN STOCK') : t('dealer.inventory.outOfStock', 'OUT OF STOCK')}
                  </Badge>
                ),
              },
            ]}
            renderMobileCard={(p) => (
              <div className="space-y-2 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-bold text-slate-900 text-sm">
                      {p.name}
                      {p.is_organic && (
                        <span className="ml-1.5 px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                          {t('dealer.inventory.organic', 'Organic')}
                        </span>
                      )}
                    </div>
                    <div className="text-slate-500">{translateDomainValue('category', p.category, t)} · {p.brand || t('dealer.inventory.standard', 'Standard')}</div>
                  </div>
                  <Badge variant={p.stock_quantity > 0 ? 'green' : 'red'} size="sm">
                    {p.stock_quantity > 0 ? t('dealer.inventory.inStock', 'IN STOCK') : t('dealer.inventory.outOfStock', 'OUT OF STOCK')}
                  </Badge>
                </div>
                <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100">
                  <div>
                    <span className="text-[10px] text-slate-400 block">{t('dealer.inventory.colPrice', 'Price')}</span>
                    <span className="font-mono font-bold text-slate-900">{formatINR(p.price)}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 block">{t('dealer.inventory.colPackUnit', 'Unit')}</span>
                    <span className="font-medium text-slate-700">{p.unit}</span>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] text-slate-400 block">{t('dealer.inventory.colStock', 'Stock')}</span>
                    <span className="font-bold text-slate-900">{p.stock_quantity} {t('domain.unit.units', 'Units')}</span>
                  </div>
                </div>
              </div>
            )}
          />
        )}
      </Card>

      {/* Add Product Modal */}
      {showAddModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-sm"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowAddModal(false);
          }}
        >
          <div
            ref={addModalRef}
            role="dialog"
            aria-modal="true"
            aria-label={t('dealer.inventory.modalTitle', 'Add Product to Store Catalog')}
            tabIndex={-1}
            className="bg-white rounded-2xl max-w-md w-full p-4 sm:p-6 space-y-4 shadow-2xl border border-slate-100 max-h-[90vh] overflow-y-auto focus:outline-none"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-bold text-base text-slate-800">{t('dealer.inventory.modalTitle', 'Add Product to Store Catalog')}</h3>
              <button
                type="button"
                aria-label={t('common.close', 'Close')}
                onClick={() => setShowAddModal(false)}
                className="min-w-[40px] min-h-[40px] p-2 inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {modalError && (
              <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl text-xs font-semibold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>{modalError}</span>
              </div>
            )}

            <form onSubmit={handleCreateProduct} className="space-y-3.5">
              <div className="space-y-1">
                <label className="block text-xs font-bold text-slate-700">{t('dealer.inventory.productName', 'Product Name')}</label>
                <input
                  type="text"
                  required
                  placeholder={t('dealer.inventory.productName', 'Product Name')}
                  value={newProduct.name}
                  onChange={(e) => setNewProduct({ ...newProduct, name: e.target.value })}
                  className="w-full p-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-500 font-semibold"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block text-xs font-bold text-slate-700">{t('dealer.inventory.colCategory', 'Category')}</label>
                  <select
                    value={newProduct.category}
                    onChange={(e) => setNewProduct({ ...newProduct, category: e.target.value })}
                    className="w-full p-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-500 font-semibold"
                  >
                    <option value="Fertilizer">{translateDomainValue('category', 'Fertilizer', t)}</option>
                    <option value="Seeds">{translateDomainValue('category', 'Seeds', t)}</option>
                    <option value="Bio-fertilizer">{translateDomainValue('category', 'Bio-fertilizer', t)}</option>
                    <option value="Pesticide">{translateDomainValue('category', 'Pesticide', t)}</option>
                    <option value="Herbicide">{translateDomainValue('category', 'Herbicide', t)}</option>
                    <option value="Irrigation">{translateDomainValue('category', 'Irrigation', t)}</option>
                    <option value="Tools">{translateDomainValue('category', 'Tools', t)}</option>
                    <option value="Bio-Organic">{translateDomainValue('category', 'Bio-Organic', t)}</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-bold text-slate-700">{t('dealer.inventory.brand', 'Brand / Manufacturer')}</label>
                  <input
                    type="text"
                    placeholder="e.g. IFFCO, Bayer, Syngenta"
                    value={newProduct.brand || ''}
                    onChange={(e) => setNewProduct({ ...newProduct, brand: e.target.value })}
                    className="w-full p-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block text-xs font-bold text-slate-700">{t('dealer.inventory.retailPrice', 'Retail Price (₹)')}</label>
                  <input
                    type="number"
                    min="1"
                    step="0.5"
                    required
                    value={newProduct.price || ''}
                    onChange={(e) => setNewProduct({ ...newProduct, price: Number(e.target.value) })}
                    className="w-full p-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-500 font-bold"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-bold text-slate-700">{t('dealer.inventory.packUnit', 'Pack Unit')}</label>
                  <input
                    type="text"
                    placeholder="e.g. 50kg Bag, 1 Litre"
                    value={newProduct.unit}
                    onChange={(e) => setNewProduct({ ...newProduct, unit: e.target.value })}
                    className="w-full p-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block text-xs font-bold text-slate-700">{t('dealer.inventory.stockOnHand', 'Stock on Hand')}</label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={newProduct.stock_quantity}
                    onChange={(e) => setNewProduct({ ...newProduct, stock_quantity: Number(e.target.value) })}
                    className="w-full p-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-500 font-semibold"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-bold text-slate-700">{t('dealer.inventory.lowStockThreshold', 'Low Stock Alert Threshold')}</label>
                  <input
                    type="number"
                    min="1"
                    value={newProduct.low_stock_threshold || 10}
                    onChange={(e) => setNewProduct({ ...newProduct, low_stock_threshold: Number(e.target.value) })}
                    className="w-full p-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-500 font-semibold"
                  />
                </div>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="is_organic"
                  checked={newProduct.is_organic}
                  onChange={(e) => setNewProduct({ ...newProduct, is_organic: e.target.checked })}
                  className="rounded text-emerald-600 focus:ring-emerald-500 h-4 w-4"
                />
                <label htmlFor="is_organic" className="text-xs text-slate-700 font-medium">
                  {t('dealer.inventory.certifiedOrganic', 'Certified Organic / Bio-friendly product')}
                </label>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-bold text-slate-700">{t('dealer.inventory.descriptionOpt', 'Description (Optional)')}</label>
                <textarea
                  rows={2}
                  placeholder={t('dealer.inventory.descriptionOpt', 'Description (Optional)')}
                  value={newProduct.description || ''}
                  onChange={(e) => setNewProduct({ ...newProduct, description: e.target.value })}
                  className="w-full p-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 text-xs font-bold text-slate-500 hover:text-slate-700 rounded-xl"
                >
                  {t('common.cancel', 'Cancel')}
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-sm transition"
                >
                  {submitting ? t('dealer.inventory.saving', 'Saving...') : t('dealer.inventory.addToCatalog', 'Add to Catalog')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default ProductInventory;

