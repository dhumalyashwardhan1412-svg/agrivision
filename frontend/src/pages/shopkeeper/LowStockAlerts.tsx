import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Package,
  CheckCircle,
  Plus,
  RefreshCw,
  Settings,
  ArrowUpRight,
  TrendingDown,
  ShieldCheck,
  Search
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { PageHeader } from '../../components/ui/PageHeader';
import { Modal } from '../../components/ui/Modal';
import { Input } from '../../components/ui/Input';
import { TableSkeleton } from '../../components/ui/Skeleton';
import { ErrorAlert } from '../../components/ui/ErrorAlert';
import { EmptyState } from '../../components/ui/EmptyState';
import { DataTable } from '../../components/ui/DataTable';
import { useToast } from '../../components/ui/Toast';
import { dealerV3Api } from '../../services/dealerV3Api';
import { LowStockProduct } from '../../types';
import { useLanguage } from '../../context/LanguageContext';
import { translateDomainValue } from '../../utils/i18nDomain';

export const LowStockAlerts: React.FC = () => {
  const { t } = useLanguage();
  const [products, setProducts] = useState<LowStockProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // Modals for threshold update & restock
  const [selectedProduct, setSelectedProduct] = useState<LowStockProduct | null>(null);
  const [thresholdModalOpen, setThresholdModalOpen] = useState(false);
  const [newThreshold, setNewThreshold] = useState<number>(10);

  const [restockModalOpen, setRestockModalOpen] = useState(false);
  const [restockAddAmount, setRestockAddAmount] = useState<number>(20);
  const [actionLoading, setActionLoading] = useState(false);
  const toast = useToast();

  const fetchProducts = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await dealerV3Api.getLowStockProducts();
      setProducts(res);
    } catch (err: any) {
      setError(err.response?.data?.detail || t('dealer.lowStock.loadError', 'Failed to fetch inventory stock statuses.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProducts();
  }, []);

  const handleOpenThreshold = (p: LowStockProduct) => {
    setSelectedProduct(p);
    setNewThreshold(p.low_stock_threshold);
    setThresholdModalOpen(true);
  };

  const handleSaveThreshold = async () => {
    if (!selectedProduct) return;
    if (newThreshold < 0) {
      toast.warning(t('dealer.lowStock.negativeThresholdErr', 'Threshold cannot be negative.'));
      return;
    }
    try {
      setActionLoading(true);
      await dealerV3Api.updateStockThreshold(selectedProduct.product_id, newThreshold);
      setThresholdModalOpen(false);
      toast.success(t('dealer.lowStock.thresholdUpdatedToast', 'Low-stock threshold updated.'));
      await fetchProducts();
    } catch (err: any) {
      toast.error(err.response?.data?.detail || t('dealer.lowStock.loadError', 'Failed to update threshold.'));
    } finally {
      setActionLoading(false);
    }
  };

  const handleOpenRestock = (p: LowStockProduct) => {
    setSelectedProduct(p);
    setRestockAddAmount(p.suggested_restock > 0 ? p.suggested_restock : 20);
    setRestockModalOpen(true);
  };

  const handleConfirmRestock = async () => {
    if (!selectedProduct) return;
    if (restockAddAmount <= 0) {
      toast.warning(t('dealer.lowStock.positiveRestockErr', 'Please enter a positive restock quantity.'));
      return;
    }
    const newTotal = selectedProduct.current_stock + restockAddAmount;
    try {
      setActionLoading(true);
      await dealerV3Api.updateStockQuantity(selectedProduct.product_id, newTotal);
      setRestockModalOpen(false);
      toast.success(t('dealer.lowStock.restockedToast', 'Restocked {name}.', { name: selectedProduct.product_name }));
      await fetchProducts();
    } catch (err: any) {
      toast.error(err.response?.data?.detail || t('dealer.lowStock.loadError', 'Failed to restock product.'));
    } finally {
      setActionLoading(false);
    }
  };

  const getStatusBadge = (status: 'HEALTHY' | 'LOW' | 'CRITICAL' | 'OUT_OF_STOCK') => {
    switch (status) {
      case 'OUT_OF_STOCK':
        return <Badge variant="red" size="sm">{t('dealer.lowStock.badges.OUT_OF_STOCK', 'Out of Stock (0)')}</Badge>;
      case 'CRITICAL':
        return <Badge variant="red" size="sm">{t('dealer.lowStock.badges.CRITICAL', 'Critical < 50%')}</Badge>;
      case 'LOW':
        return <Badge variant="amber" size="sm">{t('dealer.lowStock.badges.LOW', 'Low Stock')}</Badge>;
      case 'HEALTHY':
        return <Badge variant="green" size="sm">{t('dealer.lowStock.badges.HEALTHY', 'Healthy Stock')}</Badge>;
      default:
        return <Badge variant="slate" size="sm">{status}</Badge>;
    }
  };

  const filteredProducts = products.filter((p) => {
    const matchesFilter = statusFilter === 'ALL' || p.status === statusFilter;
    const matchesSearch =
      p.product_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.category.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesFilter && matchesSearch;
  });

  const criticalCount = products.filter(p => p.status === 'CRITICAL' || p.status === 'OUT_OF_STOCK').length;
  const lowCount = products.filter(p => p.status === 'LOW').length;
  const healthyCount = products.filter(p => p.status === 'HEALTHY').length;

  return (
    <div className="space-y-6">
      <PageHeader
        variant="dealer"
        badge={t('dealer.lowStock.badge', 'V3 INVENTORY MONITOR')}
        badgeIcon={AlertTriangle}
        title={t('dealer.lowStock.title', 'Low Stock & Replenishment Alerts')}
        subtitle={t('dealer.lowStock.subtitle', 'Real-time threshold surveillance preventing supply disruptions during peak planting seasons.')}
        actions={
          <Button
            onClick={fetchProducts}
            disabled={loading}
            variant="secondary"
            size="sm"
            className="gap-2 bg-white/10 text-white border-white/20 hover:bg-white/20"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            <span>{t('dealer.lowStock.refreshStock', 'Refresh Stock')}</span>
          </Button>
        }
      />

      {error && (
        <ErrorAlert
          variant="card"
          title={t('dealer.lowStock.loadErrorTitle', 'Could Not Load Stock Status')}
          message={error}
          onRetry={fetchProducts}
        />
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="p-4 border-l-4 border-l-rose-500">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">{t('dealer.lowStock.criticalOut', 'Critical / Out of Stock')}</span>
            <AlertTriangle className="w-5 h-5 text-rose-600" />
          </div>
          <div className="text-3xl font-black text-rose-600 mt-2">{criticalCount}</div>
          <p className="text-[11px] text-slate-400 mt-1">{t('dealer.lowStock.immediateReorder', 'Immediate reorder required')}</p>
        </Card>

        <Card className="p-4 border-l-4 border-l-amber-500">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">{t('dealer.lowStock.lowWarnings', 'Low Stock Warnings')}</span>
            <TrendingDown className="w-5 h-5 text-amber-600" />
          </div>
          <div className="text-3xl font-black text-amber-600 mt-2">{lowCount}</div>
          <p className="text-[11px] text-slate-400 mt-1">{t('dealer.lowStock.belowThreshold', 'Below configured trigger thresholds')}</p>
        </Card>

        <Card className="p-4 border-l-4 border-l-emerald-500">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">{t('dealer.lowStock.sufficientlyStocked', 'Sufficiently Stocked')}</span>
            <CheckCircle className="w-5 h-5 text-emerald-600" />
          </div>
          <div className="text-3xl font-black text-emerald-700 mt-2">{healthyCount}</div>
          <p className="text-[11px] text-slate-400 mt-1">{t('dealer.lowStock.aboveSafety', 'Buffer above safety margins')}</p>
        </Card>
      </div>

      {/* Filters & Search Bar */}
      <Card className="p-4">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
            <input
              type="text"
              placeholder={t('dealer.lowStock.searchPlaceholder', 'Search product or category...')}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-4 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto">
            {(['ALL', 'CRITICAL', 'OUT_OF_STOCK', 'LOW', 'HEALTHY'] as const).map((filter) => (
              <button
                key={filter}
                onClick={() => setStatusFilter(filter)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition whitespace-nowrap ${
                  statusFilter === filter
                    ? 'bg-slate-900 text-white shadow-sm'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {filter === 'ALL' ? t('common.all', 'All') : t(`dealer.lowStock.badges.${filter}`, filter.replace(/_/g, ' '))}
              </button>
            ))}
          </div>
        </div>
      </Card>

      {/* Products Table */}
      <Card className="p-6">
        <CardHeader className="px-0 pt-0 mb-4">
          <CardTitle className="text-base font-bold text-slate-900">
            {t('dealer.lowStock.tableTitle', 'Stock Monitor Table')}
          </CardTitle>
          <CardDescription className="text-xs text-slate-500">
            {t('dealer.lowStock.subtitle', 'Real-time threshold surveillance preventing supply disruptions during peak planting seasons.')}
          </CardDescription>
        </CardHeader>

        {loading ? (
          <TableSkeleton rows={5} cols={6} />
        ) : filteredProducts.length === 0 ? (
          <EmptyState
            icon={Package}
            title={t('dealer.lowStock.emptyTitle', 'No Products Match Stock Filter')}
            description={t('dealer.lowStock.searchPlaceholder', 'Adjust your search query or stock status filter to inspect products.')}
            actionLabel={searchQuery || statusFilter !== 'ALL' ? t('dealer.lowStock.showAllProducts', 'Show All Products') : t('dealer.lowStock.refreshStock', 'Refresh Stock')}
            onAction={() => {
              if (searchQuery || statusFilter !== 'ALL') {
                setSearchQuery('');
                setStatusFilter('ALL');
              } else {
                fetchProducts();
              }
            }}
            className="border-0 shadow-none p-6"
          />
        ) : (
          <DataTable
            data={filteredProducts}
            keyExtractor={(prod) => prod.product_id}
            columns={[
              {
                key: 'name',
                header: t('dealer.lowStock.colProduct', 'Product Name'),
                render: (prod) => <span className="font-bold text-slate-900">{prod.product_name}</span>,
              },
              {
                key: 'category',
                header: t('dealer.inventory.colCategory', 'Category'),
                render: (prod) => (
                  <span className="bg-slate-100 text-slate-700 px-2 py-0.5 rounded text-[11px] font-semibold">
                    {translateDomainValue('category', prod.category, t)}
                  </span>
                ),
              },
              {
                key: 'stock',
                header: t('dealer.lowStock.colCurrentStock', 'Current Stock'),
                render: (prod) => (
                  <span className={`font-mono font-bold ${prod.current_stock <= prod.low_stock_threshold ? 'text-rose-600' : 'text-slate-900'}`}>
                    {prod.current_stock} {prod.unit}
                  </span>
                ),
              },
              {
                key: 'thresh',
                header: t('dealer.lowStock.colThreshold', 'Alert Threshold'),
                render: (prod) => <span className="font-mono text-slate-500">{prod.low_stock_threshold} {prod.unit}</span>,
              },
              {
                key: 'status',
                header: t('dealer.inventory.colStatus', 'Status'),
                render: (prod) => getStatusBadge(prod.status),
              },
              {
                key: 'restock',
                header: t('dealer.lowStock.colSuggested', 'Suggested Restock'),
                render: (prod) => (
                  <span className="font-mono font-bold text-sky-700">
                    {prod.suggested_restock > 0 ? `+${prod.suggested_restock} ${prod.unit}` : '—'}
                  </span>
                ),
              },
              {
                key: 'actions',
                header: t('common.actions', 'Actions'),
                align: 'right',
                render: (prod) => (
                  <div className="flex items-center justify-end gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleOpenThreshold(prod)}
                      className="px-2.5 text-[11px] gap-1"
                    >
                      <Settings className="w-3 h-3" />
                      <span>{t('dealer.lowStock.thresholdBtn', 'Threshold')}</span>
                    </Button>
                    <Button
                      size="sm"
                      onClick={() => handleOpenRestock(prod)}
                      className="px-2.5 text-[11px] bg-sky-700 hover:bg-sky-800 text-white gap-1"
                    >
                      <Plus className="w-3 h-3" />
                      <span>{t('dealer.lowStock.restockBtn', 'Restock')}</span>
                    </Button>
                  </div>
                ),
              },
            ]}
            renderMobileCard={(prod) => (
              <div className="space-y-2.5 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-bold text-slate-900 text-sm">{prod.product_name}</div>
                    <div className="text-slate-500">{translateDomainValue('category', prod.category, t)}</div>
                  </div>
                  {getStatusBadge(prod.status)}
                </div>
                <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100">
                  <div>
                    <span className="text-[10px] text-slate-400 block">{t('dealer.inventory.colStock', 'Stock')}</span>
                    <span className={`font-mono font-bold ${prod.current_stock <= prod.low_stock_threshold ? 'text-rose-600' : 'text-slate-900'}`}>
                      {prod.current_stock} {prod.unit}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 block">{t('dealer.lowStock.thresholdBtn', 'Threshold')}</span>
                    <span className="font-mono text-slate-600">{prod.low_stock_threshold} {prod.unit}</span>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] text-slate-400 block">{t('dealer.lowStock.colSuggested', 'Suggested')}</span>
                    <span className="font-mono font-bold text-sky-700">
                      {prod.suggested_restock > 0 ? `+${prod.suggested_restock}` : '—'}
                    </span>
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleOpenThreshold(prod)}
                    className="flex-1 sm:flex-none gap-1"
                  >
                    <Settings className="w-3.5 h-3.5" />
                    <span>{t('dealer.lowStock.thresholdBtn', 'Threshold')}</span>
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => handleOpenRestock(prod)}
                    className="flex-1 sm:flex-none bg-sky-700 hover:bg-sky-800 text-white gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{t('dealer.lowStock.restockBtn', 'Restock')}</span>
                  </Button>
                </div>
              </div>
            )}
          />
        )}
      </Card>

      {/* Threshold Modal */}
      <Modal
        isOpen={thresholdModalOpen}
        onClose={() => setThresholdModalOpen(false)}
        title={t('dealer.lowStock.adjustModalTitle', 'Adjust Low Stock Alert Threshold')}
      >
        <div className="space-y-4 pt-2">
          <p className="text-xs text-slate-500">
            {selectedProduct?.product_name}
          </p>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              {t('dealer.lowStock.thresholdQty', 'Threshold Quantity ({unit})', { unit: selectedProduct?.unit || t('domain.unit.units', 'Units') })}
            </label>
            <input
              type="number"
              min={0}
              value={newThreshold}
              onChange={(e) => setNewThreshold(Number(e.target.value))}
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500 font-mono"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setThresholdModalOpen(false)}>
              {t('common.cancel', 'Cancel')}
            </Button>
            <Button
              onClick={handleSaveThreshold}
              disabled={actionLoading}
              className="bg-sky-700 hover:bg-sky-800 text-white"
            >
              {actionLoading ? t('dealer.inventory.saving', 'Saving...') : t('dealer.lowStock.updateThreshold', 'Update Threshold')}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Quick Restock Modal */}
      <Modal
        isOpen={restockModalOpen}
        onClose={() => setRestockModalOpen(false)}
        title={t('dealer.lowStock.restockModalTitle', 'Quick Restock Inventory')}
      >
        <div className="space-y-4 pt-2">
          <div className="p-3 bg-sky-50 border border-sky-200 rounded-xl text-xs text-sky-900">
            <span className="font-bold">{selectedProduct?.product_name}</span> ({selectedProduct?.current_stock} {selectedProduct?.unit})
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              {t('dealer.lowStock.addQty', 'Add Quantity ({unit})', { unit: selectedProduct?.unit || t('domain.unit.units', 'Units') })}
            </label>
            <input
              type="number"
              min={1}
              value={restockAddAmount}
              onChange={(e) => setRestockAddAmount(Number(e.target.value))}
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500 font-mono"
            />
            <p className="text-[11px] text-slate-500 mt-1">
              {t('dealer.lowStock.newTotalBecome', 'New Total will become: {total} {unit}', {
                total: (selectedProduct?.current_stock || 0) + (restockAddAmount || 0),
                unit: selectedProduct?.unit || '',
              })}
            </p>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setRestockModalOpen(false)}>
              {t('common.cancel', 'Cancel')}
            </Button>
            <Button
              onClick={handleConfirmRestock}
              disabled={actionLoading}
              className="bg-emerald-700 hover:bg-emerald-800 text-white"
            >
              {actionLoading ? t('dealer.lowStock.updatingStock', 'Updating Stock...') : t('dealer.lowStock.confirmRestock', 'Confirm Restock')}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
