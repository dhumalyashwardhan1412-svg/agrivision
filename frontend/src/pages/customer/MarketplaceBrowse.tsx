import React, { useState, useEffect } from 'react';
import { ShoppingBag, Search, AlertCircle, Sprout } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { PageHeader } from '../../components/ui/PageHeader';
import { CardSkeleton } from '../../components/ui/Skeleton';
import { ErrorAlert } from '../../components/ui/ErrorAlert';
import { EmptyState } from '../../components/ui/EmptyState';
import { ListingCard } from '../../components/marketplace/ListingCard';
import { OrderPaymentModal } from '../../components/marketplace/OrderPaymentModal';
import { marketplaceApi } from '../../services/marketplaceApi';
import { useAuth } from '../../context/AuthContext';
import { CropListing } from '../../types';
import { formatINR } from '../../utils/formatters';
import { useLanguage } from '../../context/LanguageContext';
import { translateDomainValue } from '../../utils/i18nDomain';

export const MarketplaceBrowse: React.FC = () => {
  const { t } = useLanguage();
  const { user } = useAuth();
  const [listings, setListings] = useState<CropListing[]>([]);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<string>('ALL');
  const [organicOnly, setOrganicOnly] = useState<boolean>(false);
  const [isLoadingListings, setIsLoadingListings] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedListing, setSelectedListing] = useState<CropListing | null>(null);
  const [isBuyModalOpen, setIsBuyModalOpen] = useState(false);

  // Payment screen state
  const [paymentOrderId, setPaymentOrderId] = useState<number | null>(null);
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);

  // Order form state
  const [orderQuantity, setOrderQuantity] = useState('25');
  const [contactName, setContactName] = useState(user?.full_name || 'Pooja Sharma');
  const [contactPhone, setContactPhone] = useState(user?.phone_number || '+91 98123 45678');
  const [address, setAddress] = useState(user?.address || 'Flat 402, Green Avenue Heights');
  const [city, setCity] = useState(user?.city || user?.district || 'Chandigarh');
  const [pincode, setPincode] = useState(user?.pincode || '160017');
  const [paymentMethod, setPaymentMethod] = useState('UPI');
  const [isPlacingOrder, setIsPlacingOrder] = useState(false);
  const [orderError, setOrderError] = useState<string | null>(null);
  const [clientRequestId, setClientRequestId] = useState<string>('');

  const loadListings = async () => {
    setIsLoadingListings(true);
    setLoadError(null);
    try {
      const data = await marketplaceApi.getListings();
      setListings(data);
    } catch (err) {
      console.error('Failed to load listings', err);
      setLoadError(t('marketplace.unavailableDesc', 'Unable to load marketplace produce listings right now. Please try again.'));
    } finally {
      setIsLoadingListings(false);
    }
  };

  useEffect(() => {
    loadListings();
  }, []);

  useEffect(() => {
    if (user) {
      if (user.full_name) setContactName(user.full_name);
      if (user.phone_number) setContactPhone(user.phone_number);
      if (user.address) setAddress(user.address);
      if (user.city || user.district) setCity(user.city || user.district || 'Chandigarh');
      if (user.pincode) setPincode(user.pincode);
    }
  }, [user]);

  const filteredListings = listings.filter((l) => {
    const matchesSearch =
      l.title.toLowerCase().includes(search.toLowerCase()) ||
      l.crop_name.toLowerCase().includes(search.toLowerCase()) ||
      l.location_city.toLowerCase().includes(search.toLowerCase());
    const matchesCat = category === 'ALL' || l.category.toLowerCase() === category.toLowerCase();
    const matchesOrganic = !organicOnly || l.is_organic;
    return matchesSearch && matchesCat && matchesOrganic;
  });

  const handleOpenBuy = (item: CropListing) => {
    setSelectedListing(item);
    setOrderQuantity(item.min_order_quantity.toString());
    setOrderError(null);
    setClientRequestId(`ord_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`);
    setIsBuyModalOpen(true);
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedListing || isPlacingOrder) return;
    setOrderError(null);

    const qty = parseFloat(orderQuantity);
    if (!Number.isFinite(qty) || qty <= 0) {
      setOrderError(t('marketplace.positiveQtyError', 'Please enter a valid positive quantity.'));
      return;
    }
    if (qty > selectedListing.quantity_available) {
      setOrderError(t('marketplace.exceedsStockError', 'Requested quantity exceeds available stock.'));
      return;
    }

    setIsPlacingOrder(true);
    try {
      const createdOrder = await marketplaceApi.createOrder({
        delivery_address: address,
        delivery_city: city,
        delivery_pincode: pincode,
        delivery_contact_name: contactName,
        delivery_contact_phone: contactPhone,
        payment_method: paymentMethod,
        client_request_id: clientRequestId,
        items: [
          {
            listing_id: selectedListing.id,
            quantity: qty,
          },
        ],
      });
      setIsBuyModalOpen(false);
      setPaymentOrderId(createdOrder.id);
      setIsPaymentModalOpen(true);
      await loadListings();
    } catch (err: any) {
      console.error('Order placement failure', err);
      const detail = err?.response?.data?.detail;
      setOrderError(typeof detail === 'string' ? detail : t('marketplace.orderCreateFailed', 'Failed to create order. Please sign in as a buyer and try again.'));
    } finally {
      setIsPlacingOrder(false);
    }
  };

  const calcTotalAmount = () => {
    if (!selectedListing) return 0;
    const qty = parseFloat(orderQuantity) || 0;
    return qty * selectedListing.price_per_unit;
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <PageHeader
        variant="buyer"
        badge={t('marketplace.badge', '0% MIDDLEMAN COMMISSION')}
        badgeIcon={ShoppingBag}
        title={t('marketplace.title', 'Direct Farm Produce Marketplace')}
        subtitle={t('marketplace.subtitle', 'Buy fresh produce directly from verified farmers.')}
      />

      {/* Filter & Search Bar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 bg-white p-4 rounded-2xl border border-slate-200/90 shadow-sm">
        <div className="w-full sm:w-80">
          <Input
            icon={Search}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('marketplace.searchPlaceholder', 'Search fresh crops, vegetables, grains...')}
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto overflow-x-auto">
          {[
            { id: 'ALL', label: t('common.all', 'All') },
            { id: 'Vegetables', label: t('marketplace.freshVegetables', 'Vegetables') },
            { id: 'Grains', label: t('marketplace.grainsPulses', 'Grains') },
            { id: 'Fruits', label: t('marketplace.fruits', 'Fruits') },
            { id: 'Pulses', label: t('marketplace.oilseeds', 'Pulses') },
          ].map((cat) => (
            <button
              key={cat.id}
              onClick={() => setCategory(cat.id)}
              className={`px-3 py-1.5 text-xs font-bold rounded-xl transition ${
                category === cat.id
                  ? 'bg-emerald-700 text-white shadow-sm'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {cat.label}
            </button>
          ))}

          <button
            type="button"
            onClick={() => setOrganicOnly(!organicOnly)}
            className={`px-3 py-1.5 text-xs font-bold rounded-xl transition inline-flex items-center gap-1.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-agri-500 ${
              organicOnly
                ? 'bg-agri-700 text-white'
                : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
            }`}
          >
            <Sprout className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{t('recommendations.organicReady', 'Organic Only')}</span>
          </button>
        </div>
      </div>

      {/* Listings Grid */}
      {isLoadingListings ? (
        <CardSkeleton count={6} columns="grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6" />
      ) : loadError ? (
        <ErrorAlert
          variant="card"
          title={t('marketplace.unavailableTitle', 'Marketplace Unavailable')}
          message={loadError}
          onRetry={loadListings}
        />
      ) : filteredListings.length === 0 ? (
        <EmptyState
          icon={ShoppingBag}
          title={listings.length === 0 ? t('marketplace.noListingsTitle', 'No Produce Listings Live Yet') : t('marketplace.noMatchTitle', 'No Matching Produce Found')}
          description={
            listings.length === 0
              ? t('marketplace.noListingsDesc', 'Check back shortly as verified farmers publish new harvests.')
              : t('marketplace.noMatchDesc', 'Try clearing your search terms or category filters.')
          }
          actionLabel={search || category !== 'ALL' || organicOnly ? t('marketplace.clearFilters', 'Clear Filters') : t('marketplace.refreshListings', 'Refresh Listings')}
          onAction={() => {
            if (search || category !== 'ALL' || organicOnly) {
              setSearch('');
              setCategory('ALL');
              setOrganicOnly(false);
            } else {
              loadListings();
            }
          }}
        />
      ) : (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredListings.map((item) => (
          <ListingCard key={item.id} listing={item} onBuyNow={handleOpenBuy} />
        ))}
      </div>
      )}

      {/* Buy Order Modal */}
      {selectedListing && (
        <Modal
          isOpen={isBuyModalOpen}
          onClose={() => !isPlacingOrder && setIsBuyModalOpen(false)}
          title={t('marketplace.orderFreshTitle', 'Order Fresh {title}', { title: selectedListing.title })}
          description={t('marketplace.directFulfillmentBy', 'Direct harvest fulfillment by {farmer}', { farmer: selectedListing.farmer_name || t('buyer.dashboard.verifiedFarmer', 'Verified Farmer') })}
          maxWidth="lg"
        >
          <form onSubmit={handlePlaceOrder} className="space-y-4 text-xs sm:text-sm">
            <div className="p-3.5 sm:p-4 bg-emerald-50/70 rounded-2xl border border-emerald-200 flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="text-[10px] uppercase font-bold text-emerald-800 block">{t('marketplace.unitPrice', 'Unit Price')}</span>
                <span className="font-extrabold text-base sm:text-lg text-emerald-950">{formatINR(selectedListing.price_per_unit)} / {translateDomainValue('unit', selectedListing.unit, t)}</span>
                <span className="text-xs text-emerald-800 block">{t('marketplace.availableLabel', 'Available: {qty} {unit}', { qty: selectedListing.quantity_available, unit: translateDomainValue('unit', selectedListing.unit, t) })}</span>
              </div>
              <div className="sm:text-right">
                <span className="text-[10px] uppercase font-bold text-emerald-800 block">{t('marketplace.totalOrderPayable', 'Total Order Payable')}</span>
                <span className="font-extrabold text-xl sm:text-2xl text-emerald-900">{formatINR(calcTotalAmount())}</span>
              </div>
            </div>

            {orderError && (
              <div
                role="alert"
                className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-medium text-rose-700 flex items-start gap-2"
              >
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <span>{orderError}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input
                label={t('marketplace.quantityLabel', 'Quantity ({unit})', { unit: translateDomainValue('unit', selectedListing.unit, t) })}
                type="number"
                step="any"
                min={selectedListing.min_order_quantity}
                max={selectedListing.quantity_available}
                value={orderQuantity}
                onChange={(e) => setOrderQuantity(e.target.value)}
                helperText={t('marketplace.minOrderLabel', 'Min order: {qty}', { qty: `${selectedListing.min_order_quantity} ${translateDomainValue('unit', selectedListing.unit, t)}` })}
                required
              />
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">{t('marketplace.paymentMethod', 'Payment Method')}</label>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-agri-600/30"
                >
                  <option value="UPI">{t('marketplace.paymentMethods.upi', 'UPI / Instant QR Payment')}</option>
                  <option value="CARD">{t('marketplace.paymentMethods.card', 'Credit / Debit Card')}</option>
                  <option value="NETBANKING">{t('marketplace.paymentMethods.netBanking', 'Net Banking')}</option>
                  <option value="COD">{t('marketplace.paymentMethods.cod', 'Cash on Delivery (Farm Escrow)')}</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input
                label={t('auth.fullName', 'Full Name')}
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
                required
              />
              <Input
                label={t('auth.phone', 'Phone Number')}
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                required
              />
            </div>

            <Input
              label={t('marketplace.deliveryAddress', 'Delivery Address')}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder={t('marketplace.addressPlaceholder', 'Flat / House / Street Name')}
              required
            />

            <div className="grid grid-cols-2 gap-3">
              <Input label={t('marketplace.city', 'City')} value={city} onChange={(e) => setCity(e.target.value)} required />
              <Input label={t('marketplace.pincode', 'Pincode')} value={pincode} onChange={(e) => setPincode(e.target.value)} required />
            </div>

            <div className="pt-4 flex items-center justify-end gap-3 border-t border-slate-100">
              <Button variant="outline" type="button" onClick={() => setIsBuyModalOpen(false)}>
                {t('common.cancel', 'Cancel')}
              </Button>
              <Button variant="primary" type="submit" icon={ShoppingBag} isLoading={isPlacingOrder}>
                {t('marketplace.confirmPurchase', 'Confirm Direct Farm Purchase')}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* Dedicated Buyer Payment Interface */}
      <OrderPaymentModal
        isOpen={isPaymentModalOpen}
        orderId={paymentOrderId}
        onClose={() => {
          setIsPaymentModalOpen(false);
          loadListings();
        }}
        onOrderUpdated={() => {
          loadListings();
        }}
      />
    </div>
  );
};
