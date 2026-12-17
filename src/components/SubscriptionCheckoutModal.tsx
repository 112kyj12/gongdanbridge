import React, { useEffect, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  CreditCard,
  Download,
  ExternalLink,
  LogIn,
  ShieldCheck,
  Smartphone,
  X,
} from 'lucide-react';
import type {
  PaymentBillingCycle,
  PaymentMethodType,
  PaymentOrder,
  PaymentProductType,
} from '../types/sihwa';
import { downloadPaymentReceiptPdf } from '../utils/pdfGenerator';

export interface CheckoutDraft {
  productType: PaymentProductType;
  productName: string;
  monthlySupplyAmount: number;
  allowYearly?: boolean;
  defaultMemo?: string;
}

interface SubscriptionCheckoutModalProps {
  draft: CheckoutDraft | null;
  currentUserId: string | null;
  defaultPayerName: string;
  defaultPayerPhone: string;
  defaultEmail: string;
  onClose: () => void;
  onRequireSignIn: () => void;
  onSubmitOrder: (
    payload: Omit<PaymentOrder, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
}

function getSafeHostedCheckoutUrl(): string | null {
  const raw = import.meta.env.VITE_PAYMENT_CHECKOUT_URL as string | undefined;
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed.startsWith('https://')) return null;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' ? parsed.toString() : null;
  } catch {
    return null;
  }
}

export const SubscriptionCheckoutModal: React.FC<SubscriptionCheckoutModalProps> = ({
  draft,
  currentUserId,
  defaultPayerName,
  defaultPayerPhone,
  defaultEmail,
  onClose,
  onRequireSignIn,
  onSubmitOrder,
}) => {
  const [billingCycle, setBillingCycle] = useState<PaymentBillingCycle>('monthly');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodType>('card');
  const [payerName, setPayerName] = useState(defaultPayerName || '');
  const [payerPhone, setPayerPhone] = useState(defaultPayerPhone || '');
  const [businessNumber, setBusinessNumber] = useState('');
  const [taxInvoiceEmail, setTaxInvoiceEmail] = useState(defaultEmail || '');
  const [memo, setMemo] = useState('');
  const [agreeTerms, setAgreeTerms] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [completedOrder, setCompletedOrder] = useState<Omit<
    PaymentOrder,
    'id' | 'ownerId' | 'createdAt' | 'updatedAt'
  > | null>(null);

  useEffect(() => {
    if (draft) {
      setBillingCycle('monthly');
      setPaymentMethod('card');
      setPayerName(defaultPayerName || '');
      setPayerPhone(defaultPayerPhone || '');
      setTaxInvoiceEmail(defaultEmail || '');
      setMemo(draft.defaultMemo || '');
      setErrorMsg(null);
      setCompletedOrder(null);
    }
  }, [draft, defaultPayerName, defaultPayerPhone, defaultEmail]);

  if (!draft) return null;

  const supplyAmount =
    billingCycle === 'yearly' && draft.allowYearly
      ? Math.round(draft.monthlySupplyAmount * 12 * 0.9)
      : draft.monthlySupplyAmount;
  const vatAmount = Math.round(supplyAmount * 0.1);
  const totalAmount = supplyAmount + vatAmount;
  const hostedCheckoutUrl = getSafeHostedCheckoutUrl();

  const handleConfirmSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUserId) {
      onRequireSignIn();
      return;
    }
    if (!payerName.trim()) {
      setErrorMsg('결제자(또는 입금자·상호명)를 입력해 주세요.');
      return;
    }
    if (payerPhone.trim().length < 7) {
      setErrorMsg('연락 가능한 휴대폰 또는 사업장 전화번호를 입력해 주세요.');
      return;
    }
    if (!agreeTerms) {
      setErrorMsg('결제 및 서비스 이용 안내에 동의해 주세요.');
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);
    try {
      const orderNumber = `GB-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${Math.floor(
        1000 + Math.random() * 9000
      )}`;
      const payload: Omit<PaymentOrder, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'> = {
        orderNumber,
        productType: draft.productType,
        productName: draft.productName.slice(0, 120),
        billingCycle,
        paymentMethod,
        supplyAmount,
        vatAmount,
        totalAmount,
        payerName: payerName.trim().slice(0, 80),
        payerPhone: payerPhone.trim().slice(0, 30),
        businessNumber: businessNumber.trim().slice(0, 30),
        taxInvoiceEmail: taxInvoiceEmail.trim().slice(0, 160),
        memo: memo.trim().slice(0, 300),
        status: paymentMethod === 'bank_transfer' ? 'pending_deposit' : 'payment_requested',
      };

      await onSubmitOrder(payload);
      setCompletedOrder(payload);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : '결제 주문 처리 중 오류가 발생했습니다.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg bg-white rounded-t-2xl sm:rounded-2xl shadow-2xl border border-slate-200 max-h-[92vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="sticky top-0 z-10 bg-white border-b border-slate-200 px-5 py-4 flex items-center justify-between gap-2">
          <div>
            <div className="text-xs font-bold text-blue-700">공단브릿지 · 아이큐테크 결제</div>
            <h3 className="text-base sm:text-lg font-bold text-slate-950 leading-tight mt-0.5">
              {completedOrder ? '결제 주문이 접수되었습니다' : draft.productName}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="결제창 닫기"
            className="p-2 rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {completedOrder ? (
          <div className="p-5 space-y-4">
            <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 flex items-start gap-3">
              <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0 mt-0.5" />
              <div className="space-y-1 text-sm">
                <div className="font-bold text-emerald-950">
                  {completedOrder.productType === 'expo_booth'
                    ? '자체 박람회 품목이 즉시 전시 등록되었습니다'
                    : '구독/서비스가 즉시 활성화되었습니다'}
                </div>
                <p className="text-xs text-emerald-800 leading-relaxed break-keep">
                  주문번호 <strong className="font-mono-num">{completedOrder.orderNumber}</strong>가
                  정상 저장되었습니다.{' '}
                  {completedOrder.paymentMethod === 'bank_transfer'
                    ? '안내된 계좌 또는 아이큐테크(iqtech@daum.net) 확인 후 세금계산서가 발행됩니다.'
                    : '입력하신 연락처로 안전한 결제 링크가 안내되며, 바로 이용하실 수 있습니다.'}
                </p>
              </div>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-500">주문 번호</span>
                <span className="font-bold font-mono-num text-slate-900">
                  {completedOrder.orderNumber}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">상품명</span>
                <span className="font-bold text-slate-900">{completedOrder.productName}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">결제 수단</span>
                <span className="font-semibold text-slate-800">
                  {completedOrder.paymentMethod === 'card'
                    ? '신용·체크카드'
                    : completedOrder.paymentMethod === 'easy_pay'
                    ? '간편결제 (카카오·네이버)'
                    : '계좌이체 · 무통장입금'}
                </span>
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-slate-200">
                <span className="font-bold text-slate-800">최종 결제 금액 (VAT 포함)</span>
                <span className="text-base font-bold font-mono-num text-blue-700">
                  ₩{completedOrder.totalAmount.toLocaleString('ko-KR')}
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-2">
              {hostedCheckoutUrl && completedOrder.paymentMethod !== 'bank_transfer' && (
                <a
                  href={`${hostedCheckoutUrl}${
                    hostedCheckoutUrl.includes('?') ? '&' : '?'
                  }orderId=${encodeURIComponent(completedOrder.orderNumber)}&amount=${
                    completedOrder.totalAmount
                  }`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full min-h-[44px] py-2.5 text-xs font-bold bg-blue-700 text-white rounded-xl hover:bg-blue-800 flex items-center justify-center gap-1.5"
                >
                  <ExternalLink className="w-4 h-4" />
                  PG 결제 페이지에서 바로 결제하기
                </a>
              )}
              <button
                type="button"
                onClick={() => downloadPaymentReceiptPdf(completedOrder)}
                className="w-full min-h-[44px] py-2.5 text-xs font-bold bg-blue-50 text-blue-800 border border-blue-200 rounded-xl hover:bg-blue-100 flex items-center justify-center gap-1.5"
              >
                <Download className="w-4 h-4" />
                결제 확인서 · 거래명세서 PDF 저장
              </button>
              <button
                type="button"
                onClick={onClose}
                className="w-full min-h-[44px] py-2.5 text-xs font-bold bg-slate-950 text-white rounded-xl hover:bg-slate-800"
              >
                확인 완료
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleConfirmSubmit} className="p-5 space-y-4">
            {/* Billing Cycle (Subscriptions) */}
            {draft.allowYearly && (
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-800">결제 주기 선택</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setBillingCycle('monthly')}
                    className={`p-3 rounded-xl border text-left transition-colors ${
                      billingCycle === 'monthly'
                        ? 'border-blue-700 bg-blue-50/70 ring-1 ring-blue-700'
                        : 'border-slate-200 bg-white hover:bg-slate-50'
                    }`}
                  >
                    <div className="text-xs font-bold text-slate-900">월간 정기 결제</div>
                    <div className="text-sm font-bold font-mono-num text-blue-700 mt-0.5">
                      ₩{draft.monthlySupplyAmount.toLocaleString('ko-KR')}/월
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setBillingCycle('yearly')}
                    className={`p-3 rounded-xl border text-left transition-colors ${
                      billingCycle === 'yearly'
                        ? 'border-blue-700 bg-blue-50/70 ring-1 ring-blue-700'
                        : 'border-slate-200 bg-white hover:bg-slate-50'
                    }`}
                  >
                    <div className="text-xs font-bold text-slate-900">
                      연간 결제 <span className="text-emerald-700">(10% 할인)</span>
                    </div>
                    <div className="text-sm font-bold font-mono-num text-blue-700 mt-0.5">
                      ₩{Math.round(draft.monthlySupplyAmount * 12 * 0.9).toLocaleString('ko-KR')}/년
                    </div>
                  </button>
                </div>
              </div>
            )}

            {/* Payment Method */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-800">결제 수단 선택 *</label>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setPaymentMethod('card')}
                  className={`p-2.5 rounded-xl border text-center flex flex-col items-center justify-center gap-1 transition-colors ${
                    paymentMethod === 'card'
                      ? 'border-blue-700 bg-blue-50/80 ring-1 ring-blue-700 text-blue-900'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <CreditCard className="w-4 h-4" />
                  <span className="text-xs font-bold whitespace-nowrap">신용·체크카드</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentMethod('easy_pay')}
                  className={`p-2.5 rounded-xl border text-center flex flex-col items-center justify-center gap-1 transition-colors ${
                    paymentMethod === 'easy_pay'
                      ? 'border-blue-700 bg-blue-50/80 ring-1 ring-blue-700 text-blue-900'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <Smartphone className="w-4 h-4" />
                  <span className="text-xs font-bold whitespace-nowrap">간편결제</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentMethod('bank_transfer')}
                  className={`p-2.5 rounded-xl border text-center flex flex-col items-center justify-center gap-1 transition-colors ${
                    paymentMethod === 'bank_transfer'
                      ? 'border-blue-700 bg-blue-50/80 ring-1 ring-blue-700 text-blue-900'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <Building2 className="w-4 h-4" />
                  <span className="text-xs font-bold whitespace-nowrap">계좌이체</span>
                </button>
              </div>
              <p className="text-[11px] text-slate-500 leading-relaxed break-keep">
                {paymentMethod === 'bank_transfer'
                  ? '사업자 세금계산서 발행이 가능합니다. 주문 접수 즉시 구독이 활성화되며, 입금 확인 후 확정 처리됩니다.'
                  : hostedCheckoutUrl
                  ? '안전한 외부 PG 결제창으로 연결됩니다. 앱 내에 카드번호를 직접 저장하지 않습니다.'
                  : '보안을 위해 카드번호를 직접 입력받지 않으며, 주문 접수 즉시 이용 시작과 함께 아이큐테크 결제 링크가 발송됩니다.'}
              </p>
            </div>

            {/* Payer & Tax Invoice Fields */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  결제자 / 입금자(상호명) *
                </label>
                <input
                  type="text"
                  required
                  maxLength={80}
                  value={payerName}
                  onChange={(e) => setPayerName(e.target.value)}
                  placeholder="예: 홍길동 / 시화정밀"
                  className="w-full min-h-[42px] px-3 py-2 text-sm border border-slate-200 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  연락처 (결제·확인 안내용) *
                </label>
                <input
                  type="tel"
                  required
                  maxLength={30}
                  value={payerPhone}
                  onChange={(e) => setPayerPhone(e.target.value)}
                  placeholder="010-0000-0000"
                  className="w-full min-h-[42px] px-3 py-2 text-sm border border-slate-200 rounded-xl font-mono-num"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  사업자등록번호 (세금계산서용, 선택)
                </label>
                <input
                  type="text"
                  maxLength={30}
                  value={businessNumber}
                  onChange={(e) => setBusinessNumber(e.target.value)}
                  placeholder="000-00-00000"
                  className="w-full min-h-[42px] px-3 py-2 text-sm border border-slate-200 rounded-xl font-mono-num"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  세금계산서 / 영수증 이메일 (선택)
                </label>
                <input
                  type="email"
                  maxLength={160}
                  value={taxInvoiceEmail}
                  onChange={(e) => setTaxInvoiceEmail(e.target.value)}
                  placeholder="example@company.co.kr"
                  className="w-full min-h-[42px] px-3 py-2 text-sm border border-slate-200 rounded-xl"
                />
              </div>
            </div>

            {/* Amount Breakdown */}
            <div className="bg-slate-900 text-white rounded-xl p-4 space-y-1.5">
              <div className="flex items-center justify-between text-xs text-slate-300 font-mono-num">
                <span>공급가액</span>
                <span>₩{supplyAmount.toLocaleString('ko-KR')}</span>
              </div>
              <div className="flex items-center justify-between text-xs text-slate-300 font-mono-num">
                <span>부가세 (VAT 10%)</span>
                <span>₩{vatAmount.toLocaleString('ko-KR')}</span>
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-slate-700">
                <span className="text-sm font-bold">최종 결제 금액</span>
                <span className="text-lg font-bold font-mono-num text-amber-400">
                  ₩{totalAmount.toLocaleString('ko-KR')}
                </span>
              </div>
            </div>

            <label className="flex items-start gap-2 text-xs text-slate-600 cursor-pointer">
              <input
                type="checkbox"
                checked={agreeTerms}
                onChange={(e) => setAgreeTerms(e.target.checked)}
                className="w-4 h-4 mt-0.5 rounded border-slate-300 text-blue-700 shrink-0"
              />
              <span className="leading-relaxed break-keep">
                아이큐테크(경기도 시흥시 마유로 · iqtech@daum.net)의 공단브릿지 유료 서비스 이용 및 결제 안내를 확인했으며 이에 동의합니다.
              </span>
            </label>

            {errorMsg && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs font-medium text-red-700">
                {errorMsg}
              </div>
            )}

            {!currentUserId ? (
              <button
                type="button"
                onClick={onRequireSignIn}
                className="w-full min-h-[46px] py-3 text-sm font-bold bg-blue-700 text-white rounded-xl hover:bg-blue-800 flex items-center justify-center gap-2"
              >
                <LogIn className="w-4 h-4" />
                구글 로그인 후 ₩{totalAmount.toLocaleString('ko-KR')} 결제 진행
              </button>
            ) : (
              <button
                type="submit"
                disabled={submitting}
                className="w-full min-h-[46px] py-3 text-sm font-bold bg-blue-700 text-white rounded-xl hover:bg-blue-800 disabled:opacity-50 flex items-center justify-center gap-2"
              >
                <ShieldCheck className="w-4 h-4" />
                {submitting
                  ? '결제 주문 처리 중...'
                  : `₩${totalAmount.toLocaleString('ko-KR')} 결제 신청 및 즉시 시작`}
              </button>
            )}
          </form>
        )}
      </div>
    </div>
  );
};
