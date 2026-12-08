import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  ArrowRight,
  Banknote,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  Loader2,
  MapPin,
  Package,
  QrCode,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  UserCheck,
  X,
  XCircle,
} from 'lucide-react';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import { marketplaceApi } from '../../services/marketplaceApi';
import { Order, OrderPaymentDetails } from '../../types';
import { formatINR, resolveMediaUrl } from '../../utils/formatters';

interface OrderPaymentModalProps {
  isOpen: boolean;
  orderId: number | null;
  onClose: () => void;
  onOrderUpdated?: (updatedOrder: Order) => void;
}

const isCodMethod = (method?: string) => {
  const norm = (method || '').trim().toUpperCase();
  return norm === 'COD' || norm === 'CASH ON DELIVERY';
};

const isUpiMethod = (method?: string) => (method || '').trim().toUpperCase().includes('UPI');

const PaymentStatusPill: React.FC<{ status?: string }> = ({ status }) => {
  const norm = (status || 'PENDING').toUpperCase();
  if (norm === 'PAID') {
    return (
      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold bg-emerald-100 text-emerald-800 border border-emerald-200">
        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
        PAID
      </span>
    );
  }
  if (norm === 'FAILED') {
    return (
      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold bg-rose-100 text-rose-800 border border-rose-200">
        <XCircle className="w-3.5 h-3.5 text-rose-600" />
        PAYMENT FAILED
      </span>
    );
  }
  if (norm === 'CANCELLED') {
    return (
      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold bg-slate-100 text-slate-700 border border-slate-200">
        <XCircle className="w-3.5 h-3.5 text-slate-500" />
        CANCELLED
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold bg-amber-100 text-amber-800 border border-amber-200">
      <Loader2 className="w-3.5 h-3.5 text-amber-600" />
      PAYMENT PENDING
    </span>
  );
};

export const OrderPaymentModal: React.FC<OrderPaymentModalProps> = ({
  isOpen,
  orderId,
  onClose,
  onOrderUpdated,
}) => {
  const navigate = useNavigate();
  const [details, setDetails] = useState<OrderPaymentDetails | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [actionBusy, setActionBusy] = useState<'confirm' | 'fail' | 'cancel' | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedUpi, setCopiedUpi] = useState<boolean>(false);

  const fetchPaymentDetails = async (id: number) => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const data = await marketplaceApi.getOrderPaymentDetails(id);
      setDetails(data);
    } catch (err: any) {
      setErrorMsg(
        err?.response?.data?.detail || 'Unable to load payment details for this order.'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen && orderId) {
      setDetails(null);
      setCopiedUpi(false);
      fetchPaymentDetails(orderId);
    }
  }, [isOpen, orderId]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen && !actionBusy) onClose();
    };
    if (isOpen) {
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', onKey);
    }
    return () => {
      document.body.style.overflow = 'unset';
      window.removeEventListener('keydown', onKey);
    };
  }, [isOpen, actionBusy, onClose]);

  if (!isOpen || !orderId) return null;

  const handleCopyUpi = async () => {
    if (!details?.upi_id) return;
    try {
      await navigator.clipboard.writeText(details.upi_id);
      setCopiedUpi(true);
      setTimeout(() => setCopiedUpi(false), 2000);
    } catch {
      // Clipboard blocked in some browsers
    }
  };

  const handleSimulateSuccess = async () => {
    if (!details || actionBusy) return;
    setActionBusy('confirm');
    setErrorMsg(null);
    try {
      const res = await marketplaceApi.simulateTestPaymentSuccess(details.order_id);
      onOrderUpdated?.(res.order);
      await fetchPaymentDetails(details.order_id);
    } catch (err: any) {
      setErrorMsg(err?.response?.data?.detail || 'Failed to confirm test payment.');
    } finally {
      setActionBusy(null);
    }
  };

  const handleSimulateFail = async () => {
    if (!details || actionBusy) return;
    setActionBusy('fail');
    setErrorMsg(null);
    try {
      const res = await marketplaceApi.simulateTestPaymentFail(
        details.order_id,
        'Simulated payment decline in Test Mode. You can retry or cancel this order.'
      );
      onOrderUpdated?.(res.order);
      await fetchPaymentDetails(details.order_id);
    } catch (err: any) {
      setErrorMsg(err?.response?.data?.detail || 'Failed to simulate failed payment.');
    } finally {
      setActionBusy(null);
    }
  };

  const handleCancelOrder = async () => {
    if (!details || actionBusy) return;
    setActionBusy('cancel');
    setErrorMsg(null);
    try {
      const res = await marketplaceApi.cancelUnpaidOrder(
        details.order_id,
        'Order cancelled by buyer on payment screen.'
      );
      onOrderUpdated?.(res.order);
      await fetchPaymentDetails(details.order_id);
    } catch (err: any) {
      setErrorMsg(err?.response?.data?.detail || 'Failed to cancel order.');
    } finally {
      setActionBusy(null);
    }
  };

  const primaryItem = details?.items?.[0];
  const resolvedProductImage =
    resolveMediaUrl(primaryItem?.image_url) ||
    'https://images.unsplash.com/photo-1592924357228-91a4daadcfea?w=600&auto=format&fit=crop&q=80';
  const resolvedQrImage = resolveMediaUrl(details?.upi_qr_url);
  const paymentStatus = (details?.payment_status || 'PENDING').toUpperCase();
  const isPaid = paymentStatus === 'PAID';
  const isFailed = paymentStatus === 'FAILED';
  const isCancelled = paymentStatus === 'CANCELLED' || details?.order_status === 'CANCELLED';
  const isUpi = isUpiMethod(details?.payment_method);
  const isCod = isCodMethod(details?.payment_method);

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto flex items-center justify-center p-3 sm:p-5">
      <div
        className="fixed inset-0 bg-slate-950/70 backdrop-blur-sm"
        onClick={() => !actionBusy && onClose()}
      />

      <motion.div
        initial={{ opacity: 0, y: 18, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 12, scale: 0.97 }}
        transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
        className="relative z-10 w-full max-w-2xl bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden my-4"
      >
        {/* Top Modal Bar */}
        <div className="bg-gradient-to-r from-[#0b3b2a] via-[#14532d] to-[#166534] px-5 sm:px-7 py-5 text-white flex items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/15 border border-white/20 text-[10px] font-extrabold uppercase tracking-wider text-emerald-100">
                <ShieldCheck className="w-3 h-3 text-[#a3e635]" />
                {isUpi ? 'Direct Farm UPI Checkout' : 'Direct Farm Order Checkout'}
              </span>
              {details && <PaymentStatusPill status={paymentStatus} />}
            </div>
            <h2 className="text-lg sm:text-xl font-extrabold tracking-tight mt-2">
              {isPaid
                ? 'Payment Confirmed'
                : isCancelled
                ? 'Order Cancelled'
                : isCod
                ? 'Order Placed — Cash on Delivery'
                : 'Complete Your Farm Produce Payment'}
            </h2>
            {details && (
              <p className="text-xs text-emerald-100/80 mt-0.5 font-mono">
                Order #{details.order_number} &middot; Payable: {formatINR(details.total_amount_inr)}
              </p>
            )}
          </div>
          <button
            type="button"
            disabled={Boolean(actionBusy)}
            onClick={onClose}
            aria-label="Close payment modal"
            className="min-w-[40px] min-h-[40px] p-2 inline-flex items-center justify-center rounded-full bg-white/10 hover:bg-white/20 text-white transition cursor-pointer disabled:opacity-40 shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 sm:p-7 space-y-5 max-h-[82vh] overflow-y-auto">
          {loading && !details ? (
            <div className="py-12 flex flex-col items-center justify-center gap-3 text-slate-600 text-sm">
              <Loader2 className="w-8 h-8 animate-spin text-emerald-700" />
              <span>Loading verified farmer payment details...</span>
            </div>
          ) : errorMsg && !details ? (
            <div className="p-5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-start gap-3">
              <AlertCircle className="w-5 h-5 shrink-0 text-rose-600 mt-0.5" />
              <div>
                <p className="font-bold">Could not load payment details</p>
                <p className="text-xs mt-1">{errorMsg}</p>
              </div>
            </div>
          ) : details ? (
            <AnimatePresence mode="wait">
              {isPaid ? (
                /* SUCCESS STATE */
                <motion.div
                  key="payment-success"
                  initial={{ opacity: 0, scale: 0.96 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.35 }}
                  className="text-center space-y-5 py-2"
                >
                  <div className="relative w-24 h-24 mx-auto flex items-center justify-center">
                    <motion.div
                      initial={{ scale: 0.6, opacity: 0.7 }}
                      animate={{ scale: 1.7, opacity: 0 }}
                      transition={{ duration: 1.1, ease: 'easeOut' }}
                      className="absolute inset-0 rounded-full bg-emerald-400/30 border border-emerald-400"
                    />
                    <motion.div
                      initial={{ scale: 0.7, opacity: 0.5 }}
                      animate={{ scale: 1.4, opacity: 0 }}
                      transition={{ duration: 0.9, delay: 0.15, ease: 'easeOut' }}
                      className="absolute inset-2 rounded-full border border-lime-400/70"
                    />
                    <motion.div
                      initial={{ scale: 0.7 }}
                      animate={{ scale: 1 }}
                      transition={{ type: 'spring', stiffness: 320, damping: 20 }}
                      className="relative w-20 h-20 rounded-full bg-gradient-to-br from-emerald-600 to-green-500 text-white flex items-center justify-center shadow-xl shadow-emerald-600/30"
                    >
                      <svg
                        viewBox="0 0 24 24"
                        className="w-10 h-10"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <motion.path
                          d="M5 13l4 4L19 7"
                          initial={{ pathLength: 0 }}
                          animate={{ pathLength: 1 }}
                          transition={{ duration: 0.48, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
                        />
                      </svg>
                    </motion.div>
                  </div>

                  <div className="space-y-2">
                    <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-[11px] font-extrabold text-emerald-800 uppercase tracking-wider">
                      <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                      <span>
                        {details.payment_mode === 'TEST_MODE'
                          ? 'Test Payment Successful (Demo)'
                          : 'Order Payment Confirmed'}
                      </span>
                    </div>
                    <h3 className="text-2xl font-extrabold text-slate-900">
                      Order Confirmed & Paid!
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-600 max-w-md mx-auto">
                      Your order from <strong>{details.farmer_name}</strong> is confirmed and now visible in both your order history and the farmer&apos;s incoming orders dashboard.
                    </p>
                  </div>

                  <div className="rounded-2xl bg-emerald-50/70 border border-emerald-200 p-4 text-left space-y-2 text-xs">
                    <div className="flex justify-between items-center">
                      <span className="text-slate-600">Order Number</span>
                      <span className="font-mono font-bold text-slate-900">#{details.order_number}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-slate-600">Payment Reference ID</span>
                      <span className="font-mono font-bold text-emerald-800">{details.payment_reference || 'N/A'}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-slate-600">Amount Paid (Simulated)</span>
                      <span className="font-extrabold text-emerald-800 text-sm">{formatINR(details.total_amount_inr)}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-slate-600">Mode</span>
                      <Badge variant="amber" size="sm">TEST PAYMENT MODE — No real money transferred</Badge>
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
                    <Button
                      variant="primary"
                      icon={ArrowRight}
                      onClick={() => {
                        onClose();
                        navigate('/customer/orders');
                      }}
                    >
                      View My Orders
                    </Button>
                    <Button variant="outline" onClick={onClose}>
                      Continue Browsing
                    </Button>
                  </div>
                </motion.div>
              ) : isCancelled ? (
                /* CANCELLED STATE */
                <motion.div
                  key="payment-cancelled"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="text-center space-y-4 py-4"
                >
                  <div className="w-16 h-16 rounded-full bg-slate-100 border border-slate-200 text-slate-500 flex items-center justify-center mx-auto">
                    <XCircle className="w-8 h-8" />
                  </div>
                  <div className="space-y-1.5">
                    <h3 className="text-xl font-extrabold text-slate-900">Payment & Order Cancelled</h3>
                    <p className="text-xs sm:text-sm text-slate-600 max-w-md mx-auto">
                      Order #{details.order_number} was cancelled before payment completion and reserved stock has been restored.
                    </p>
                  </div>
                  <div className="pt-2 flex justify-center gap-3">
                    <Button variant="primary" onClick={onClose}>
                      Back to Marketplace
                    </Button>
                  </div>
                </motion.div>
              ) : (
                /* ACTIVE CHECKOUT / UPI / COD / GATEWAY PENDING */
                <motion.div
                  key="payment-active"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="space-y-5"
                >
                  {/* Prominent TEST MODE Banner for Online Methods */}
                  {!isCod && (
                    <div className="rounded-2xl bg-amber-50 border border-amber-200 px-4 py-3 flex items-start gap-2.5 text-xs text-amber-900">
                      <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                      <div>
                        <span className="font-extrabold uppercase tracking-wide">TEST PAYMENT MODE:</span>{' '}
                        No Razorpay/PhonePe/Paytm gateway charge occurs and <strong>no real money is transferred</strong>. Use &ldquo;Simulate Successful Payment&rdquo; below to test verified UPI checkout.
                      </div>
                    </div>
                  )}

                  {/* Product & Price Summary Card */}
                  {primaryItem && (
                    <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="flex items-center gap-3.5">
                        <img
                          src={resolvedProductImage}
                          alt={primaryItem.item_title}
                          className="w-16 h-16 rounded-xl object-cover border border-slate-200 shrink-0 bg-white"
                        />
                        <div className="min-w-0">
                          <h4 className="font-bold text-slate-900 text-sm truncate">{primaryItem.item_title}</h4>
                          <p className="text-xs text-slate-600 mt-0.5">
                            Quantity: <strong>{primaryItem.quantity} {primaryItem.unit}</strong> &middot; Unit Price:{' '}
                            <strong>{formatINR(primaryItem.unit_price)}/{primaryItem.unit}</strong>
                          </p>
                          <p className="text-[11px] text-emerald-700 font-semibold mt-1 flex items-center gap-1">
                            <UserCheck className="w-3.5 h-3.5" />
                            <span>Farmer: {details.farmer_name}</span>
                            {details.farmer_location && (
                              <span className="text-slate-500 font-normal flex items-center gap-0.5 ml-1">
                                <MapPin className="w-3 h-3" /> {details.farmer_location}
                              </span>
                            )}
                          </p>
                        </div>
                      </div>
                      <div className="sm:text-right border-t sm:border-t-0 pt-2 sm:pt-0 border-slate-200 shrink-0">
                        <span className="text-[10px] font-bold uppercase text-slate-500 block">Total Payable</span>
                        <span className="text-2xl font-extrabold text-emerald-800">
                          {formatINR(details.total_amount_inr)}
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Failed Payment Alert Banner */}
                  {isFailed && (
                    <div
                      role="alert"
                      className="rounded-2xl bg-rose-50 border border-rose-200 p-3.5 text-xs text-rose-800 flex items-start gap-2.5"
                    >
                      <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                      <div>
                        <p className="font-bold">Previous Payment Attempt Failed</p>
                        <p className="mt-0.5">
                          {details.payment_notes || 'You can retry simulating payment below or cancel this order.'}
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Error Toast Banner */}
                  {errorMsg && (
                    <div
                      role="alert"
                      className="rounded-2xl bg-rose-50 border border-rose-200 p-3.5 text-xs font-medium text-rose-800 flex items-start gap-2.5"
                    >
                      <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                      <span>{errorMsg}</span>
                    </div>
                  )}

                  {/* METHOD 1: UPI PAYMENT SCREEN */}
                  {isUpi ? (
                    details.upi_configured ? (
                      <div className="rounded-3xl border border-emerald-200 bg-gradient-to-br from-emerald-50/70 via-white to-lime-50/40 p-5 space-y-5">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-center">
                          {/* Left: Farmer's Uploaded UPI QR Code */}
                          <div className="flex flex-col items-center justify-center bg-white rounded-2xl border border-emerald-200/80 p-4 shadow-sm">
                            {resolvedQrImage ? (
                              <img
                                src={resolvedQrImage}
                                alt={`${details.farmer_name} UPI QR Code`}
                                className="w-44 h-44 object-contain rounded-xl border border-slate-100"
                              />
                            ) : (
                              <div className="w-44 h-44 rounded-xl bg-slate-50 border border-dashed border-slate-300 flex flex-col items-center justify-center text-center p-4 text-slate-500 gap-2">
                                <QrCode className="w-10 h-10 text-emerald-600/70" />
                                <span className="text-[11px] font-medium">
                                  Farmer has not uploaded a QR image yet. Pay using their verified UPI ID.
                                </span>
                              </div>
                            )}
                            <span className="text-[11px] font-bold text-emerald-800 mt-2.5 uppercase tracking-wide">
                              Scan with GPay / PhonePe / Paytm / BHIM
                            </span>
                          </div>

                          {/* Right: Farmer UPI ID & Scan-and-Pay Steps */}
                          <div className="space-y-4">
                            <div className="rounded-2xl bg-white border border-slate-200 p-3.5 space-y-1.5">
                              <span className="text-[10px] uppercase font-bold text-slate-500 block">
                                Paying Directly To Farmer
                              </span>
                              <p className="text-sm font-extrabold text-slate-900">{details.farmer_name}</p>
                              {details.upi_id && (
                                <div className="pt-1 flex flex-wrap items-center justify-between gap-2">
                                  <div className="min-w-0 flex-1">
                                    <span className="text-[10px] text-slate-400 block">Farmer UPI ID</span>
                                    <span className="font-mono text-xs font-bold text-emerald-800 break-words">
                                      {details.upi_id}
                                    </span>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={handleCopyUpi}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-[11px] font-bold border border-emerald-200 transition shrink-0 cursor-pointer"
                                  >
                                    {copiedUpi ? (
                                      <>
                                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                                        <span>Copied</span>
                                      </>
                                    ) : (
                                      <>
                                        <Copy className="w-3.5 h-3.5" />
                                        <span>Copy</span>
                                      </>
                                    )}
                                  </button>
                                </div>
                              )}
                            </div>

                            <div className="rounded-2xl bg-white/80 border border-slate-200/80 p-3.5 space-y-1.5 text-xs text-slate-600">
                              <p className="font-bold text-slate-800 text-[11px] uppercase tracking-wide">
                                Scan &amp; Pay Instructions
                              </p>
                              <ol className="list-decimal list-inside space-y-1">
                                <li>Scan the farmer&apos;s QR code or copy their UPI ID above.</li>
                                <li>Verify farmer name &amp; total amount ({formatINR(details.total_amount_inr)}).</li>
                                <li>For Test Mode, click <strong>Simulate Successful Payment</strong> below to mark this order paid.</li>
                              </ol>
                            </div>
                          </div>
                        </div>

                        {/* Test Payment Action Buttons */}
                        <div className="pt-3 border-t border-emerald-200/70 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
                          <div className="flex flex-wrap gap-2">
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              isLoading={actionBusy === 'fail'}
                              disabled={Boolean(actionBusy)}
                              onClick={handleSimulateFail}
                            >
                              {isFailed ? 'Fail Again (Test)' : 'Simulate Failed Payment'}
                            </Button>
                            <Button
                              type="button"
                              variant="danger"
                              size="sm"
                              isLoading={actionBusy === 'cancel'}
                              disabled={Boolean(actionBusy)}
                              onClick={handleCancelOrder}
                            >
                              Cancel Order
                            </Button>
                          </div>

                          <Button
                            type="button"
                            variant="primary"
                            size="lg"
                            icon={isFailed ? RefreshCw : ShieldCheck}
                            isLoading={actionBusy === 'confirm'}
                            disabled={Boolean(actionBusy)}
                            onClick={handleSimulateSuccess}
                          >
                            {isFailed ? 'Retry: Simulate Successful Payment' : 'Simulate Successful Payment'}
                          </Button>
                        </div>
                      </div>
                    ) : (
                      /* FARMER HAS NOT CONFIGURED UPI */
                      <div className="rounded-3xl border border-amber-200 bg-amber-50/70 p-6 space-y-4 text-center">
                        <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center mx-auto">
                          <QrCode className="w-6 h-6" />
                        </div>
                        <div className="space-y-1.5">
                          <h4 className="text-base font-extrabold text-slate-900">
                            UPI Payment Currently Unavailable for This Farmer
                          </h4>
                          <p className="text-xs sm:text-sm text-slate-600 max-w-md mx-auto">
                            <strong>{details.farmer_name}</strong> has not configured their UPI ID or UPI QR code in their profile settings yet. No payment has been deducted.
                          </p>
                        </div>
                        <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-2">
                          <Button
                            type="button"
                            variant="danger"
                            size="sm"
                            isLoading={actionBusy === 'cancel'}
                            disabled={Boolean(actionBusy)}
                            onClick={handleCancelOrder}
                          >
                            Cancel Order &amp; Restore Stock
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              onClose();
                              navigate('/customer/orders');
                            }}
                          >
                            View in My Orders
                          </Button>
                        </div>
                      </div>
                    )
                  ) : isCod ? (
                    /* METHOD 2: CASH ON DELIVERY */
                    <div className="rounded-3xl border border-emerald-200 bg-emerald-50/60 p-6 text-center space-y-4">
                      <div className="w-14 h-14 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
                        <Banknote className="w-7 h-7" />
                      </div>
                      <div className="space-y-1.5">
                        <h4 className="text-lg font-extrabold text-slate-900">
                          Cash on Delivery Order Placed
                        </h4>
                        <p className="text-xs sm:text-sm text-slate-600 max-w-md mx-auto">
                          Your order #{details.order_number} has been routed to <strong>{details.farmer_name}</strong>. Pay <strong>{formatINR(details.total_amount_inr)}</strong> upon farm harvest delivery.
                        </p>
                      </div>
                      <div className="flex flex-col sm:flex-row justify-center gap-2.5 pt-2">
                        <Button
                          variant="primary"
                          icon={Package}
                          onClick={() => {
                            onClose();
                            navigate('/customer/orders');
                          }}
                        >
                          Track My Order
                        </Button>
                        <Button variant="outline" onClick={onClose}>
                          Continue Browsing
                        </Button>
                      </div>
                    </div>
                  ) : (
                    /* METHOD 3: CARD / NETBANKING (NOT INTEGRATED — NEVER FALSELY MARKED PAID) */
                    <div className="rounded-3xl border border-slate-200 bg-slate-50 p-6 text-center space-y-4">
                      <div className="w-14 h-14 rounded-2xl bg-slate-200/70 text-slate-700 flex items-center justify-center mx-auto">
                        <CreditCard className="w-7 h-7" />
                      </div>
                      <div className="space-y-1.5">
                        <h4 className="text-base font-extrabold text-slate-900">
                          {details.payment_method} Gateway Not Connected
                        </h4>
                        <p className="text-xs sm:text-sm text-slate-600 max-w-md mx-auto">
                          Live card and netbanking gateways are not enabled in this environment, so your order remains <strong>PAYMENT PENDING</strong>. To test instant checkout, place a new order using <strong>UPI</strong> or cancel this pending order.
                        </p>
                      </div>
                      <div className="flex flex-col sm:flex-row justify-center gap-2.5 pt-2">
                        <Button
                          type="button"
                          variant="danger"
                          size="sm"
                          isLoading={actionBusy === 'cancel'}
                          disabled={Boolean(actionBusy)}
                          onClick={handleCancelOrder}
                        >
                          Cancel Pending Order
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            onClose();
                            navigate('/customer/orders');
                          }}
                        >
                          View in My Orders
                        </Button>
                      </div>
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          ) : null}
        </div>
      </motion.div>
    </div>
  );
};
