import React, { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Bookmark,
  Briefcase,
  Building2,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Download,
  Edit3,
  Eye,
  FileSpreadsheet,
  Handshake,
  Image as ImageIcon,
  Inbox,
  Lock,
  LogIn,
  MapPin,
  MessageSquare,
  PhoneCall,
  Plus,
  Printer,
  Save,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
  Star,
  Trash2,
  XCircle,
} from 'lucide-react';
import type { Business, BusinessMetricEvent, Quote, Review } from '../types/sihwa';
import type {
  DrawingGrant,
  DrawingRfq,
  DrawingViewLog,
  RfqQuoteSubmission,
} from '../types/drawingAccess';
import {
  DISCLOSURE_STAGE_LABEL,
  formatDurationKorean,
  formatKoreanDateTime,
  formatRemainingTime,
  getEffectiveGrantStatus,
  GRANT_STATUS_LABEL,
  RFQ_STATUS_LABEL,
  SUBMISSION_STATUS_LABEL,
} from '../types/drawingAccess';
import { downloadQuotePdf, normalizeTelHref } from '../utils/pdfGenerator';
import { compressImageFileToDataUrl, isSafeImageSrc } from '../utils/imageUpload';
import { SecureDrawingViewer, VISIBILITY_SCOPE_SHORT } from './SecureDrawingViewer';

interface MyBusinessHubSectionProps {
  currentUserId: string | null;
  currentUserName: string;
  currentUserEmail: string;
  businesses: Business[];
  myBusinesses: Business[];
  reviews: Review[];
  favorites: string[];
  mainPartners: string[];
  issuedQuotes: Quote[];
  receivedQuotes: Quote[];
  sentRfqs: DrawingRfq[];
  receivedRfqs: DrawingRfq[];
  buyerRfqSubmissions: RfqQuoteSubmission[];
  vendorRfqSubmissions: RfqQuoteSubmission[];
  myDrawingGrants: DrawingGrant[];
  invitedDrawingGrants: DrawingGrant[];
  myDrawingViewLogs: DrawingViewLog[];
  businessMetrics: BusinessMetricEvent[];
  onToggleFavorite: (businessId: string) => Promise<void>;
  onToggleMainPartner: (businessId: string) => Promise<void>;
  onOpenRegisterBusiness: () => void;
  onUpdateBusinessProfile: (
    businessId: string,
    patch: {
      description?: string;
      equipment?: string;
      materials?: string;
      coverImageUrl?: string;
      hours?: string;
      sameDayReady?: boolean;
      deliveryAvailable?: boolean;
    }
  ) => Promise<void>;
  onReplyReview: (reviewId: string, ownerReply: string) => Promise<void>;
  onSubmitRfqQuote: (payload: {
    rfq: DrawingRfq;
    companyId: string;
    companyName: string;
    quotedAmount: number;
    proposedDeliveryDate: string;
    terms: string;
  }) => Promise<void>;
  onRevokeDrawingGrant: (grant: DrawingGrant) => Promise<void>;
  onOpenDrawingHub: () => void;
  onStartQuote: (biz: Business) => void;
  onStartCertificate: (biz: Business) => void;
  onStartPortfolio: (biz: Business) => void;
  onUpdateQuoteStatus: (quoteId: string, status: Quote['status']) => Promise<void>;
  onRequireSignIn: () => void;
}

type HubTab =
  | 'received_rfqs'
  | 'profile'
  | 'sent_rfqs'
  | 'drawing_access'
  | 'reviews'
  | 'stats'
  | 'partners';

type StatsPeriod = '7d' | '30d' | 'all';

function getTodayDateStr(offsetDays = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function getTimestampMs(val: unknown, fallbackIso?: string): number {
  if (val && typeof val === 'object') {
    const obj = val as { toMillis?: () => number; seconds?: number };
    if (typeof obj.toMillis === 'function') return obj.toMillis();
    if (typeof obj.seconds === 'number') return obj.seconds * 1000;
  }
  if (fallbackIso) {
    const parsed = Date.parse(fallbackIso);
    if (Number.isFinite(parsed)) return parsed;
  }
  return 0;
}

export const MyBusinessHubSection: React.FC<MyBusinessHubSectionProps> = ({
  currentUserId,
  currentUserName,
  currentUserEmail,
  businesses,
  myBusinesses,
  reviews,
  favorites,
  mainPartners,
  issuedQuotes,
  receivedQuotes,
  sentRfqs,
  receivedRfqs,
  buyerRfqSubmissions,
  vendorRfqSubmissions,
  myDrawingGrants,
  invitedDrawingGrants,
  myDrawingViewLogs,
  businessMetrics,
  onToggleFavorite,
  onToggleMainPartner,
  onOpenRegisterBusiness,
  onUpdateBusinessProfile,
  onReplyReview,
  onSubmitRfqQuote,
  onRevokeDrawingGrant,
  onOpenDrawingHub,
  onStartQuote,
  onStartCertificate,
  onStartPortfolio,
  onUpdateQuoteStatus,
  onRequireSignIn,
}) => {
  const [selectedBizId, setSelectedBizId] = useState<string>(myBusinesses[0]?.id || '');
  const [hubTab, setHubTab] = useState<HubTab>(
    myBusinesses.length > 0 ? 'received_rfqs' : 'sent_rfqs'
  );
  const [statsPeriod, setStatsPeriod] = useState<StatsPeriod>('30d');

  // Business profile edit state
  const [editDescription, setEditDescription] = useState('');
  const [editEquipment, setEditEquipment] = useState('');
  const [editMaterials, setEditMaterials] = useState('');
  const [editCoverImageUrl, setEditCoverImageUrl] = useState('');
  const [editHours, setEditHours] = useState('');
  const [editSameDayReady, setEditSameDayReady] = useState(true);
  const [editDeliveryAvailable, setEditDeliveryAvailable] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [profileNotice, setProfileNotice] = useState<string | null>(null);

  // Incoming RFQ inline quote form state
  const [quotingRfqId, setQuotingRfqId] = useState<string | null>(null);
  const [quoteAmountInput, setQuoteAmountInput] = useState('');
  const [quoteDeliveryInput, setQuoteDeliveryInput] = useState(getTodayDateStr(7));
  const [quoteTermsInput, setQuoteTermsInput] = useState('부가세 별도, 현장 검수 후 출고');
  const [submittingRfqQuote, setSubmittingRfqQuote] = useState(false);
  const [rfqQuoteNotice, setRfqQuoteNotice] = useState<string | null>(null);

  // Review owner reply state
  const [replyingReviewId, setReplyingReviewId] = useState<string | null>(null);
  const [replyDraft, setReplyDraft] = useState('');
  const [savingReply, setSavingReply] = useState(false);

  // Drawing revoke state
  const [revokingGrantId, setRevokingGrantId] = useState<string | null>(null);
  const [grantNotice, setGrantNotice] = useState<string | null>(null);

  // Partners & legacy quotes state
  const [partnerSubView, setPartnerSubView] = useState<'partners' | 'favorites' | 'quotes'>(
    'partners'
  );
  const [quoteFilter, setQuoteFilter] = useState<'all' | 'issued' | 'received' | 'drawing'>('all');
  const [quoteKeyword, setQuoteKeyword] = useState('');
  const [partnerSearch, setPartnerSearch] = useState('');
  const [viewingQuote, setViewingQuote] = useState<Quote | null>(null);

  // Keep selectedBizId synchronized when myBusinesses changes
  useEffect(() => {
    if (myBusinesses.length === 0) {
      setSelectedBizId('');
      return;
    }
    if (!myBusinesses.some((b) => b.id === selectedBizId)) {
      setSelectedBizId(myBusinesses[0].id);
    }
  }, [myBusinesses, selectedBizId]);

  const activeBusiness = useMemo(
    () => myBusinesses.find((b) => b.id === selectedBizId) || myBusinesses[0] || null,
    [myBusinesses, selectedBizId]
  );

  // Sync edit fields whenever activeBusiness updates
  useEffect(() => {
    if (!activeBusiness) return;
    setEditDescription(activeBusiness.description || '');
    setEditEquipment(activeBusiness.equipment || '');
    setEditMaterials(activeBusiness.materials || '');
    setEditCoverImageUrl(activeBusiness.coverImageUrl || '');
    setEditHours(activeBusiness.hours || '평일 08:30 ~ 18:00');
    setEditSameDayReady(Boolean(activeBusiness.sameDayReady));
    setEditDeliveryAvailable(Boolean(activeBusiness.deliveryAvailable));
    setProfileNotice(null);
  }, [
    activeBusiness?.id,
    activeBusiness?.description,
    activeBusiness?.equipment,
    activeBusiness?.materials,
    activeBusiness?.coverImageUrl,
    activeBusiness?.hours,
    activeBusiness?.sameDayReady,
    activeBusiness?.deliveryAvailable,
  ]);

  // Incoming RFQs sorted by nearest deadline first
  const sortedReceivedRfqs = useMemo(() => {
    return [...receivedRfqs].sort((a, b) => {
      const aTime = Date.parse(`${a.deadlineDate}T23:59:59+09:00`);
      const bTime = Date.parse(`${b.deadlineDate}T23:59:59+09:00`);
      const safeA = Number.isFinite(aTime) ? aTime : Number.MAX_SAFE_INTEGER;
      const safeB = Number.isFinite(bTime) ? bTime : Number.MAX_SAFE_INTEGER;
      return safeA - safeB;
    });
  }, [receivedRfqs]);

  const unquotedRfqCount = useMemo(() => {
    const quotedRfqIds = new Set(vendorRfqSubmissions.map((s) => s.rfqId));
    return receivedRfqs.filter(
      (rfq) => rfq.status === 'quoting' && !quotedRfqIds.has(rfq.id)
    ).length;
  }, [receivedRfqs, vendorRfqSubmissions]);

  const activeBizReviews = useMemo(() => {
    if (!activeBusiness) return [];
    return reviews.filter((r) => r.businessId === activeBusiness.id);
  }, [reviews, activeBusiness]);

  const unrepliedReviewCount = useMemo(
    () => activeBizReviews.filter((r) => !r.ownerReply).length,
    [activeBizReviews]
  );

  const activeGrantCount = useMemo(() => {
    const nowMs = Date.now();
    return myDrawingGrants.filter((g) => {
      const eff = getEffectiveGrantStatus(g, nowMs);
      return eff === 'active' || eff === 'pending_nda' || eff === 'pending_buyer_approval';
    }).length;
  }, [myDrawingGrants]);

  // Period-filtered simple statistics for active business
  const statsSummary = useMemo(() => {
    const nowMs = Date.now();
    const cutoffMs =
      statsPeriod === '7d'
        ? nowMs - 7 * 24 * 60 * 60 * 1000
        : statsPeriod === '30d'
        ? nowMs - 30 * 24 * 60 * 60 * 1000
        : 0;

    const scopedMetrics = businessMetrics.filter((ev) => {
      if (activeBusiness && ev.businessId !== activeBusiness.id) return false;
      if (cutoffMs === 0) return true;
      const evMs = getTimestampMs(ev.createdAt, ev.dateKey ? `${ev.dateKey}T12:00:00+09:00` : '');
      return evMs >= cutoffMs;
    });

    const viewCount = scopedMetrics.filter((ev) => ev.eventType === 'view').length;
    const callCount = scopedMetrics.filter((ev) => ev.eventType === 'call').length;
    const messageCount = scopedMetrics.filter((ev) => ev.eventType === 'message').length;

    const rfqCount = receivedRfqs.filter((rfq) => {
      if (activeBusiness && rfq.targetCompanyIds?.length) {
        const targeted = rfq.targetCompanyIds.includes(activeBusiness.id);
        if (!targeted && myBusinesses.length > 1) return false;
      }
      if (cutoffMs === 0) return true;
      const ts = getTimestampMs(rfq.createdAt, rfq.drawingUploadedAtIso || `${rfq.deadlineDate}T00:00:00+09:00`);
      return ts === 0 || ts >= cutoffMs;
    }).length;

    const legacyReceivedQuoteCount = receivedQuotes.filter((q) => {
      if (activeBusiness && q.targetBusinessId && q.targetBusinessId !== activeBusiness.id) {
        return false;
      }
      if (cutoffMs === 0) return true;
      const ts = getTimestampMs(q.createdAt);
      return ts === 0 || ts >= cutoffMs;
    }).length;

    return {
      viewCount,
      callCount,
      messageCount,
      inquiryTotal: callCount + messageCount,
      rfqTotal: rfqCount + legacyReceivedQuoteCount,
    };
  }, [businessMetrics, activeBusiness, statsPeriod, receivedRfqs, receivedQuotes, myBusinesses.length]);

  // Partners & favorites
  const favoriteBusinesses = useMemo(
    () => businesses.filter((b) => favorites.includes(b.id)),
    [businesses, favorites]
  );

  const mainPartnerBusinesses = useMemo(
    () => businesses.filter((b) => mainPartners.includes(b.id)),
    [businesses, mainPartners]
  );

  const partnerAddCandidates = useMemo(() => {
    const q = partnerSearch.trim().toLowerCase();
    return businesses
      .filter((b) => !mainPartners.includes(b.id))
      .filter((b) => {
        if (!q) return true;
        return (
          b.name.toLowerCase().includes(q) ||
          b.category.toLowerCase().includes(q) ||
          (b.region || '').toLowerCase().includes(q) ||
          b.dong.toLowerCase().includes(q)
        );
      })
      .slice(0, 6);
  }, [businesses, mainPartners, partnerSearch]);

  const combinedQuotes = useMemo(() => {
    const map = new Map<string, { quote: Quote; direction: 'issued' | 'received' }>();
    for (const q of issuedQuotes) {
      map.set(q.id, { quote: q, direction: 'issued' });
    }
    for (const q of receivedQuotes) {
      if (!map.has(q.id)) {
        map.set(q.id, { quote: q, direction: 'received' });
      }
    }
    const kw = quoteKeyword.trim().toLowerCase();
    return Array.from(map.values()).filter(({ quote, direction }) => {
      if (quoteFilter === 'issued' && direction !== 'issued') return false;
      if (quoteFilter === 'received' && direction !== 'received') return false;
      if (quoteFilter === 'drawing' && !quote.drawingImageUrl) return false;
      if (!kw) return true;
      return (
        quote.senderCompany.toLowerCase().includes(kw) ||
        quote.recipientCompany.toLowerCase().includes(kw) ||
        (quote.quoteNumber || '').toLowerCase().includes(kw) ||
        (quote.drawingFileName || '').toLowerCase().includes(kw) ||
        quote.items.some((item) => item.itemName.toLowerCase().includes(kw))
      );
    });
  }, [issuedQuotes, receivedQuotes, quoteFilter, quoteKeyword]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeBusiness) return;
    setSavingProfile(true);
    setProfileNotice(null);
    try {
      await onUpdateBusinessProfile(activeBusiness.id, {
        description: editDescription.trim(),
        equipment: editEquipment.trim(),
        materials: editMaterials.trim(),
        coverImageUrl: editCoverImageUrl,
        hours: editHours.trim(),
        sameDayReady: editSameDayReady,
        deliveryAvailable: editDeliveryAvailable,
      });
      setProfileNotice('사업장 정보가 저장되었습니다. 업체 상세 페이지에 즉시 반영됩니다.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    setProfileNotice(null);
    try {
      const dataUrl = await compressImageFileToDataUrl(file);
      setEditCoverImageUrl(dataUrl);
    } catch {
      setProfileNotice('사진을 불러오지 못했습니다. JPG·PNG 파일로 다시 시도해 주세요.');
    } finally {
      setUploadingPhoto(false);
      e.target.value = '';
    }
  };

  const handleSubmitInlineQuote = async (e: React.FormEvent, rfq: DrawingRfq) => {
    e.preventDefault();
    const numericAmount = Number(quoteAmountInput.replace(/[^\d]/g, ''));
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setRfqQuoteNotice('견적 금액을 숫자로 입력해 주세요.');
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(quoteDeliveryInput)) {
      setRfqQuoteNotice('제안 납기일을 정확히 선택해 주세요.');
      return;
    }
    const companyId = activeBusiness?.id || rfq.targetCompanyIds[0] || currentUserId || 'vendor';
    const companyName =
      activeBusiness?.name || currentUserName || '가공업체';
    setSubmittingRfqQuote(true);
    setRfqQuoteNotice(null);
    try {
      await onSubmitRfqQuote({
        rfq,
        companyId,
        companyName,
        quotedAmount: numericAmount,
        proposedDeliveryDate: quoteDeliveryInput,
        terms: quoteTermsInput.trim() || '협의',
      });
      setQuotingRfqId(null);
      setQuoteAmountInput('');
      setRfqQuoteNotice(`'${rfq.title}' 건에 견적이 제출되었습니다.`);
    } finally {
      setSubmittingRfqQuote(false);
    }
  };

  const handleSaveOwnerReply = async (reviewId: string) => {
    if (!replyDraft.trim()) return;
    setSavingReply(true);
    try {
      await onReplyReview(reviewId, replyDraft.trim());
      setReplyingReviewId(null);
      setReplyDraft('');
    } finally {
      setSavingReply(false);
    }
  };

  const handleInstantRevokeGrant = async (grant: DrawingGrant) => {
    setRevokingGrantId(grant.id);
    setGrantNotice(null);
    try {
      await onRevokeDrawingGrant(grant);
      setGrantNotice(
        `${grant.companyName} (${grant.viewerName})의 도면 열람 권한을 즉시 회수했습니다.`
      );
    } finally {
      setRevokingGrantId(null);
    }
  };

  if (!currentUserId) {
    return (
      <section className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 text-center max-w-2xl mx-auto">
        <div className="w-14 h-14 rounded-2xl bg-blue-50 text-blue-700 flex items-center justify-center mx-auto mb-4">
          <Building2 className="w-7 h-7" />
        </div>
        <h2 className="text-xl font-bold text-slate-950">내 사업장 관리</h2>
        <p className="text-sm text-slate-600 mt-2 max-w-md mx-auto leading-relaxed">
          로그인하면 내 사업장 정보 수정, 받은 견적 요청 확인, 도면 열람 권한 관리,
          거래처 리뷰 답글까지 한 곳에서 간편하게 관리할 수 있습니다.
        </p>
        <button
          type="button"
          onClick={onRequireSignIn}
          className="mt-5 px-5 min-h-[46px] text-sm font-bold text-white bg-blue-700 hover:bg-blue-800 rounded-xl inline-flex items-center gap-2"
        >
          <LogIn className="w-4 h-4" />
          구글 계정으로 로그인하기
        </button>
      </section>
    );
  }

  return (
    <div className="space-y-5">
      {/* Top Owner Header / Business Switcher or Registration CTA */}
      {myBusinesses.length === 0 ? (
        <section className="bg-white border border-blue-200 rounded-2xl p-5 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-1.5 text-[13px] font-bold text-blue-800 bg-blue-50 border border-blue-200 px-2.5 py-1 rounded-lg">
                <Building2 className="w-4 h-4" />
                내 사업장 관리
              </span>
              <h2 className="text-xl font-extrabold text-slate-950 mt-2.5">
                아직 등록된 내 사업장이 없습니다
              </h2>
              <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">
                사업장을 등록하면 전국 공단 거래처 검색에 노출되고, 받은 견적 요청·리뷰 답글·간단 통계를 바로 관리할 수 있습니다.
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenRegisterBusiness}
              className="px-5 min-h-[48px] text-sm font-bold text-white bg-blue-700 hover:bg-blue-800 rounded-xl inline-flex items-center justify-center gap-2 shrink-0"
            >
              <Plus className="w-4 h-4" />
              내 사업장 등록하기
            </button>
          </div>
        </section>
      ) : (
        <section className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 text-[13px] font-bold text-blue-800 bg-blue-50 border border-blue-200 px-2.5 py-0.5 rounded-lg">
                  <Building2 className="w-3.5 h-3.5" />
                  내 사업장 관리
                </span>
                {activeBusiness?.approvalStatus === 'pending' ? (
                  <span className="text-[13px] font-bold text-amber-800 bg-amber-50 border border-amber-200 px-2.5 py-0.5 rounded-lg">
                    검수 중
                  </span>
                ) : (
                  <span className="text-[13px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-lg">
                    운영 중
                  </span>
                )}
              </div>
              <h2 className="text-xl font-extrabold text-slate-950 mt-2 truncate">
                {activeBusiness?.name}
              </h2>
              <p className="text-[13px] text-slate-600 mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <span>{activeBusiness?.category}</span>
                <span>·</span>
                <span>
                  {[activeBusiness?.region || '시화유통상가', activeBusiness?.dong, activeBusiness?.hosu]
                    .filter(Boolean)
                    .join(' ')}
                </span>
                {activeBusiness?.phone && (
                  <>
                    <span>·</span>
                    <span className="font-mono-num">{activeBusiness.phone}</span>
                  </>
                )}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {activeBusiness && (
                <button
                  type="button"
                  onClick={() => onStartPortfolio(activeBusiness)}
                  className="px-3.5 min-h-[44px] text-[13px] font-bold text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-xl inline-flex items-center gap-1.5"
                >
                  <Eye className="w-4 h-4 text-slate-600" />
                  업체 상세 보기
                </button>
              )}
              <button
                type="button"
                onClick={onOpenRegisterBusiness}
                className="px-4 min-h-[44px] text-[13px] font-bold text-white bg-blue-700 hover:bg-blue-800 rounded-xl inline-flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                새 사업장 추가
              </button>
            </div>
          </div>

          {/* Multi-business selector when user owns 2+ businesses */}
          {myBusinesses.length > 1 && (
            <div className="mt-4 pt-3.5 border-t border-slate-200">
              <div className="text-[13px] font-bold text-slate-700 mb-2">
                관리할 사업장 선택 ({myBusinesses.length}개)
              </div>
              <div className="flex flex-wrap gap-2">
                {myBusinesses.map((biz) => {
                  const selected = biz.id === activeBusiness?.id;
                  return (
                    <button
                      key={biz.id}
                      type="button"
                      onClick={() => setSelectedBizId(biz.id)}
                      className={`px-3.5 min-h-[44px] text-[13px] font-bold rounded-xl border transition-colors ${
                        selected
                          ? 'bg-slate-950 text-white border-slate-950'
                          : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      {biz.name}
                      <span
                        className={`ml-1.5 text-[13px] font-medium ${
                          selected ? 'text-slate-300' : 'text-slate-500'
                        }`}
                      >
                        ({biz.region || '시화유통상가'})
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </section>
      )}

      {/* Navigation Tabs */}
      <div className="relative">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 pr-6 no-scrollbar">
          {[
            ...(myBusinesses.length > 0
              ? [
                  {
                    id: 'received_rfqs' as HubTab,
                    label: '받은 견적 요청',
                    badge: unquotedRfqCount > 0 ? `${unquotedRfqCount} NEW` : undefined,
                    badgeTone: 'orange' as const,
                    icon: Inbox,
                  },
                  {
                    id: 'profile' as HubTab,
                    label: '사업장 정보 수정',
                    icon: Edit3,
                  },
                ]
              : []),
            {
              id: 'sent_rfqs' as HubTab,
              label: '보낸 견적 요청',
              badge: sentRfqs.length > 0 ? `${sentRfqs.length}` : undefined,
              badgeTone: 'slate' as const,
              icon: Send,
            },
            {
              id: 'drawing_access' as HubTab,
              label: '도면 권한 관리',
              badge:
                activeGrantCount + invitedDrawingGrants.length > 0
                  ? `${activeGrantCount + invitedDrawingGrants.length}`
                  : undefined,
              badgeTone: 'slate' as const,
              icon: Lock,
            },
            ...(myBusinesses.length > 0
              ? [
                  {
                    id: 'reviews' as HubTab,
                    label: '리뷰 관리',
                    badge: unrepliedReviewCount > 0 ? `미답변 ${unrepliedReviewCount}` : undefined,
                    badgeTone: 'orange' as const,
                    icon: MessageSquare,
                  },
                  {
                    id: 'stats' as HubTab,
                    label: '간단 통계',
                    icon: BarChart3,
                  },
                ]
              : []),
            {
              id: 'partners' as HubTab,
              label: '거래처·견적서함',
              icon: Handshake,
            },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = hubTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setHubTab(tab.id)}
                className={`px-3.5 min-h-[44px] text-[13px] font-bold rounded-xl border whitespace-nowrap inline-flex items-center gap-1.5 shrink-0 transition-colors ${
                  active
                    ? 'bg-slate-950 text-white border-slate-950'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{tab.label}</span>
                {tab.badge && (
                  <span
                    className={`px-1.5 py-0.5 rounded-md text-[12px] font-extrabold ${
                      tab.badgeTone === 'orange'
                        ? 'bg-orange-600 text-white'
                        : active
                        ? 'bg-slate-700 text-white'
                        : 'bg-slate-200 text-slate-800'
                    }`}
                  >
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-0 top-0 bottom-1 w-8 bg-gradient-to-l from-slate-50 to-transparent"
        />
      </div>

      {/* TAB 1: 받은 견적 요청 */}
      {hubTab === 'received_rfqs' && (
        <section className="space-y-3">
          <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-extrabold text-slate-950">
                  받은 견적 요청 (마감 임박순)
                </h3>
                <p className="text-[13px] text-slate-600 mt-0.5">
                  발주처가 내 사업장을 지정해 보낸 견적 요청입니다. 바로 금액과 납기를 회신할 수 있습니다.
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenDrawingHub}
                className="px-3.5 min-h-[44px] text-[13px] font-bold text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-xl inline-flex items-center gap-1.5 shrink-0"
              >
                <Lock className="w-4 h-4 text-slate-600" />
                보안 도면 열람하기
              </button>
            </div>

            {rfqQuoteNotice && (
              <div className="mt-3 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-[13px] font-bold text-emerald-900">
                {rfqQuoteNotice}
              </div>
            )}

            {sortedReceivedRfqs.length === 0 ? (
              <div className="mt-4 py-6 px-4 rounded-xl bg-slate-50 border border-slate-200 text-center">
                <p className="text-sm font-bold text-slate-800">
                  아직 받은 견적 요청이 없습니다.
                </p>
                <p className="text-[13px] text-slate-600 mt-1">
                  사업장 소개와 보유 설비를 채워두면 발주처의 견적 요청을 더 빨리 받을 수 있습니다.
                </p>
                <button
                  type="button"
                  onClick={() => setHubTab('profile')}
                  className="mt-3 px-4 min-h-[44px] text-[13px] font-bold text-slate-800 bg-white border border-slate-300 hover:bg-slate-100 rounded-xl inline-flex items-center gap-1.5"
                >
                  <Edit3 className="w-4 h-4" />
                  사업장 정보 보완하기
                </button>
              </div>
            ) : (
              <div className="mt-4 space-y-3">
                {sortedReceivedRfqs.map((rfq) => {
                  const mySubmission = vendorRfqSubmissions.find((s) => s.rfqId === rfq.id);
                  const isNew = rfq.status === 'quoting' && !mySubmission;
                  const isQuotingThis = quotingRfqId === rfq.id;
                  const deadlinePassed =
                    Date.parse(`${rfq.deadlineDate}T23:59:59+09:00`) < Date.now();

                  return (
                    <article
                      key={rfq.id}
                      className={`rounded-xl border p-4 ${
                        isNew
                          ? 'bg-orange-50/40 border-orange-300'
                          : 'bg-white border-slate-200'
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                        <div className="min-w-0 space-y-1.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            {isNew && (
                              <span className="px-2 py-0.5 rounded-md bg-orange-600 text-white text-[13px] font-extrabold">
                                NEW
                              </span>
                            )}
                            <span
                              className={`px-2 py-0.5 rounded-md text-[13px] font-bold ${
                                rfq.status === 'quoting'
                                  ? 'bg-blue-100 text-blue-900'
                                  : rfq.status === 'vendor_selected'
                                  ? 'bg-emerald-100 text-emerald-900'
                                  : 'bg-slate-200 text-slate-800'
                              }`}
                            >
                              {RFQ_STATUS_LABEL[rfq.status]}
                            </span>
                            {rfq.hasDrawing && (
                              <span className="px-2 py-0.5 rounded-md bg-slate-900 text-white text-[13px] font-bold inline-flex items-center gap-1">
                                <Lock className="w-3.5 h-3.5" />
                                보안 도면 포함
                              </span>
                            )}
                            <span
                              className={`text-[13px] font-bold font-mono-num ${
                                deadlinePassed ? 'text-rose-700' : 'text-slate-700'
                              }`}
                            >
                              마감 {rfq.deadlineDate}
                            </span>
                          </div>

                          <h4 className="text-base font-extrabold text-slate-950">
                            {rfq.title}
                          </h4>
                          <div className="text-[13px] text-slate-700 flex flex-wrap gap-x-3 gap-y-1">
                            <span>
                              발주처: <strong className="text-slate-950">{rfq.buyerCompanyName}</strong>
                            </span>
                            <span>
                              품목·공정: <strong className="text-slate-950">{rfq.partName}</strong> ({rfq.processType})
                            </span>
                            <span className="font-mono-num">
                              수량: <strong className="text-slate-950">{rfq.quantity.toLocaleString('ko-KR')}개</strong>
                            </span>
                            {rfq.desiredDeliveryDate && (
                              <span className="font-mono-num">
                                희망 납기: <strong className="text-slate-950">{rfq.desiredDeliveryDate}</strong>
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          {rfq.hasDrawing && (
                            <button
                              type="button"
                              onClick={onOpenDrawingHub}
                              className="px-3.5 min-h-[44px] text-[13px] font-bold text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-xl inline-flex items-center gap-1.5"
                            >
                              <Eye className="w-4 h-4" />
                              도면 열람
                            </button>
                          )}
                          {mySubmission ? (
                            <div className="px-3.5 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-[13px] font-bold text-emerald-900">
                              제출 완료 · ₩{mySubmission.quotedAmount.toLocaleString('ko-KR')} (
                              {SUBMISSION_STATUS_LABEL[mySubmission.status]})
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setQuotingRfqId(isQuotingThis ? null : rfq.id);
                                setQuoteDeliveryInput(
                                  rfq.desiredDeliveryDate && /^\d{4}-\d{2}-\d{2}$/.test(rfq.desiredDeliveryDate)
                                    ? rfq.desiredDeliveryDate
                                    : getTodayDateStr(7)
                                );
                                setRfqQuoteNotice(null);
                              }}
                              className="px-4 min-h-[44px] text-[13px] font-bold text-white bg-orange-600 hover:bg-orange-700 rounded-xl inline-flex items-center gap-1.5"
                            >
                              <Send className="w-4 h-4" />
                              {isQuotingThis ? '입력 닫기' : '견적 제출'}
                            </button>
                          )}
                        </div>
                      </div>

                      {isQuotingThis && !mySubmission && (
                        <form
                          onSubmit={(e) => void handleSubmitInlineQuote(e, rfq)}
                          className="mt-4 pt-4 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-3"
                        >
                          <div>
                            <label className="block text-[13px] font-bold text-slate-800 mb-1">
                              견적 금액 (원) <span className="text-red-600">*</span>
                            </label>
                            <input
                              type="text"
                              inputMode="numeric"
                              value={quoteAmountInput}
                              onChange={(e) => setQuoteAmountInput(e.target.value)}
                              placeholder="예: 1500000"
                              required
                              className="w-full min-h-[44px] px-3 text-sm bg-white border border-slate-300 rounded-xl placeholder:text-slate-500"
                            />
                          </div>
                          <div>
                            <label className="block text-[13px] font-bold text-slate-800 mb-1">
                              제안 납기일 <span className="text-red-600">*</span>
                            </label>
                            <input
                              type="date"
                              value={quoteDeliveryInput}
                              onChange={(e) => setQuoteDeliveryInput(e.target.value)}
                              required
                              className="w-full min-h-[44px] px-3 text-sm bg-white border border-slate-300 rounded-xl"
                            />
                          </div>
                          <div>
                            <label className="block text-[13px] font-bold text-slate-800 mb-1">
                              거래 조건 (선택)
                            </label>
                            <input
                              type="text"
                              value={quoteTermsInput}
                              onChange={(e) => setQuoteTermsInput(e.target.value)}
                              placeholder="예: 부가세 별도, 착불 출고"
                              className="w-full min-h-[44px] px-3 text-sm bg-white border border-slate-300 rounded-xl placeholder:text-slate-500"
                            />
                          </div>
                          <div className="sm:col-span-3 flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setQuotingRfqId(null)}
                              className="px-4 min-h-[44px] text-[13px] font-bold text-slate-700 bg-white border border-slate-300 rounded-xl"
                            >
                              취소
                            </button>
                            <button
                              type="submit"
                              disabled={submittingRfqQuote}
                              className="px-5 min-h-[44px] text-[13px] font-bold text-white bg-orange-600 hover:bg-orange-700 disabled:opacity-60 rounded-xl inline-flex items-center gap-1.5"
                            >
                              <Send className="w-4 h-4" />
                              {submittingRfqQuote ? '제출 중...' : '견적 보내기'}
                            </button>
                          </div>
                        </form>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      )}

      {/* TAB 2: 사업장 정보 수정 */}
      {hubTab === 'profile' && activeBusiness && (
        <section className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-200">
            <div>
              <h3 className="text-base font-extrabold text-slate-950">
                사업장 정보 수정 · {activeBusiness.name}
              </h3>
              <p className="text-[13px] text-slate-600 mt-0.5">
                수정한 내용은 저장 즉시 업체 상세 페이지에 반영됩니다.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onStartPortfolio(activeBusiness)}
              className="px-3.5 min-h-[44px] text-[13px] font-bold text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-xl inline-flex items-center gap-1.5 shrink-0"
            >
              <Eye className="w-4 h-4" />
              상세 화면에서 확인
            </button>
          </div>

          {profileNotice && (
            <div className="mt-4 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-[13px] font-bold text-emerald-900 flex flex-wrap items-center justify-between gap-2">
              <span>{profileNotice}</span>
              <button
                type="button"
                onClick={() => onStartPortfolio(activeBusiness)}
                className="px-3 py-1.5 rounded-lg bg-white border border-emerald-300 text-emerald-900 text-[13px] font-bold"
              >
                상세 바로 보기
              </button>
            </div>
          )}

          <form onSubmit={(e) => void handleSaveProfile(e)} className="mt-4 space-y-4">
            <div>
              <label className="block text-sm font-bold text-slate-900 mb-1.5">
                사업장 소개 (선택)
              </label>
              <textarea
                rows={4}
                value={editDescription}
                onChange={(e) => setEditDescription(e.target.value)}
                maxLength={1000}
                placeholder="주력 가공 품목, 정밀도 강점, 거래 방식 등을 자유롭게 소개해 주세요."
                className="w-full p-3.5 text-sm bg-white border border-slate-300 rounded-xl placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-bold text-slate-900 mb-1.5">
                  보유 설비·가공 능력 (선택)
                </label>
                <input
                  type="text"
                  value={editEquipment}
                  onChange={(e) => setEditEquipment(e.target.value)}
                  maxLength={200}
                  placeholder="예: 5축 머시닝센터 3대, CNC 선반 5대, 3차원 측정기"
                  className="w-full min-h-[46px] px-3.5 text-sm bg-white border border-slate-300 rounded-xl placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
              <div>
                <label className="block text-sm font-bold text-slate-900 mb-1.5">
                  취급·보유 자재 (선택)
                </label>
                <input
                  type="text"
                  value={editMaterials}
                  onChange={(e) => setEditMaterials(e.target.value)}
                  maxLength={300}
                  placeholder="예: AL6061, SUS304, S45C, SKD11, MC나일론 상시 보유"
                  className="w-full min-h-[46px] px-3.5 text-sm bg-white border border-slate-300 rounded-xl placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-bold text-slate-900 mb-1.5">
                  영업시간 (선택)
                </label>
                <input
                  type="text"
                  value={editHours}
                  onChange={(e) => setEditHours(e.target.value)}
                  maxLength={100}
                  placeholder="예: 평일 08:30 ~ 18:00 (토요일 오전 가능)"
                  className="w-full min-h-[46px] px-3.5 text-sm bg-white border border-slate-300 rounded-xl placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
              <div className="flex flex-col justify-end gap-2">
                <label className="w-full min-h-[46px] px-3.5 rounded-xl border border-slate-300 bg-slate-50 flex items-center gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editSameDayReady}
                    onChange={(e) => setEditSameDayReady(e.target.checked)}
                    className="w-5 h-5 rounded border-slate-400 text-blue-700"
                  />
                  <span className="text-sm font-bold text-slate-900">
                    당일 긴급 대응·상담 가능
                  </span>
                </label>
                <label className="w-full min-h-[46px] px-3.5 rounded-xl border border-slate-300 bg-slate-50 flex items-center gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editDeliveryAvailable}
                    onChange={(e) => setEditDeliveryAvailable(e.target.checked)}
                    className="w-5 h-5 rounded border-slate-400 text-blue-700"
                  />
                  <span className="text-sm font-bold text-slate-900">
                    배송·배달 가능 업체 (직납·용달·택배)
                  </span>
                </label>
              </div>
            </div>

            <div>
              <label className="block text-sm font-bold text-slate-900 mb-1.5">
                사업장 대표 사진 (선택)
              </label>
              <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                {editCoverImageUrl && isSafeImageSrc(editCoverImageUrl) ? (
                  <div className="relative w-full sm:w-52 h-32 rounded-xl overflow-hidden border border-slate-200 bg-slate-100 shrink-0">
                    <img
                      src={editCoverImageUrl}
                      alt={`${activeBusiness.name} 대표 사진`}
                      className="w-full h-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => setEditCoverImageUrl('')}
                      className="absolute top-2 right-2 px-2 py-1 rounded-lg bg-slate-950/80 text-white text-[12px] font-bold"
                    >
                      삭제
                    </button>
                  </div>
                ) : (
                  <div className="w-full sm:w-52 h-32 rounded-xl border border-dashed border-slate-300 bg-slate-50 flex flex-col items-center justify-center text-[13px] text-slate-600 shrink-0">
                    <ImageIcon className="w-6 h-6 text-slate-500 mb-1" />
                    등록된 사진 없음
                  </div>
                )}

                <div className="space-y-2">
                  <label className="inline-flex items-center justify-center gap-2 px-4 min-h-[44px] text-[13px] font-bold text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-xl cursor-pointer">
                    <ImageIcon className="w-4 h-4" />
                    {uploadingPhoto ? '사진 처리 중...' : '대표 사진 선택·변경'}
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => void handlePhotoUpload(e)}
                      className="hidden"
                    />
                  </label>
                  <p className="text-[13px] text-slate-600">
                    공장 외관, 가공 설비, 대표 시제품 사진을 올리면 거래처 신뢰도가 높아집니다.
                  </p>
                </div>
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="submit"
                disabled={savingProfile || uploadingPhoto}
                className="px-6 min-h-[48px] text-sm font-bold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-xl inline-flex items-center gap-2"
              >
                <Save className="w-4 h-4" />
                {savingProfile ? '저장 중...' : '변경사항 저장'}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* TAB 3: 내가 보낸 견적 요청 */}
      {hubTab === 'sent_rfqs' && (
        <section className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-extrabold text-slate-950">내가 보낸 견적 요청</h3>
              <p className="text-[13px] text-slate-600 mt-0.5">
                가공업체에 보낸 견적 요청과 도착한 업체별 견적 금액·납기 비교 현황입니다.
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenDrawingHub}
              className="px-4 min-h-[44px] text-[13px] font-bold text-white bg-orange-600 hover:bg-orange-700 rounded-xl inline-flex items-center justify-center gap-1.5 shrink-0"
            >
              <Plus className="w-4 h-4" />
              새 견적 요청 · 업체 선정
            </button>
          </div>

          {sentRfqs.length === 0 ? (
            <div className="py-6 px-4 rounded-xl bg-slate-50 border border-slate-200 text-center">
              <p className="text-sm font-bold text-slate-800">아직 보낸 견적 요청이 없습니다.</p>
              <p className="text-[13px] text-slate-600 mt-1">
                여러 가공업체를 한 번에 선택해 도면과 함께 안전하게 견적을 요청해 보세요.
              </p>
              <button
                type="button"
                onClick={onOpenDrawingHub}
                className="mt-3 px-4 min-h-[44px] text-[13px] font-bold text-white bg-orange-600 hover:bg-orange-700 rounded-xl inline-flex items-center gap-1.5"
              >
                <Send className="w-4 h-4" />
                첫 견적 요청 보내기
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {sentRfqs.map((rfq) => {
                const subs = buyerRfqSubmissions
                  .filter((s) => s.rfqId === rfq.id)
                  .sort((a, b) => a.quotedAmount - b.quotedAmount);
                return (
                  <article key={rfq.id} className="rounded-xl border border-slate-200 p-4">
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="px-2 py-0.5 rounded-md bg-blue-100 text-blue-900 text-[13px] font-bold">
                            {RFQ_STATUS_LABEL[rfq.status]}
                          </span>
                          <span className="text-[13px] font-mono-num text-slate-600">
                            마감 {rfq.deadlineDate}
                          </span>
                          {rfq.selectedCompanyName && (
                            <span className="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-900 text-[13px] font-bold">
                              선정 업체: {rfq.selectedCompanyName}
                            </span>
                          )}
                        </div>
                        <h4 className="text-base font-extrabold text-slate-950 mt-1.5">
                          {rfq.title}
                        </h4>
                        <p className="text-[13px] text-slate-600 mt-0.5">
                          대상 업체: {rfq.targetCompanyNames.join(', ') || '지정 업체'} · 수량{' '}
                          {rfq.quantity.toLocaleString('ko-KR')}개
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={onOpenDrawingHub}
                        className="px-3.5 min-h-[44px] text-[13px] font-bold text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-xl shrink-0"
                      >
                        선정·상세 관리
                      </button>
                    </div>

                    {subs.length > 0 ? (
                      <div className="mt-3 overflow-x-auto border border-slate-200 rounded-xl">
                        <table className="w-full text-[13px] border-collapse">
                          <thead>
                            <tr className="bg-slate-50 border-b border-slate-200 text-slate-700">
                              <th className="py-2.5 px-3 text-left font-bold">견적 업체</th>
                              <th className="py-2.5 px-3 text-right font-bold">견적 금액</th>
                              <th className="py-2.5 px-3 text-left font-bold">제안 납기</th>
                              <th className="py-2.5 px-3 text-left font-bold">조건</th>
                              <th className="py-2.5 px-3 text-left font-bold">상태</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {subs.map((sub) => (
                              <tr key={sub.id}>
                                <td className="py-2.5 px-3 font-bold text-slate-950">
                                  {sub.companyName}
                                </td>
                                <td className="py-2.5 px-3 text-right font-extrabold font-mono-num text-blue-800">
                                  ₩{sub.quotedAmount.toLocaleString('ko-KR')}
                                </td>
                                <td className="py-2.5 px-3 font-mono-num text-slate-700">
                                  {sub.proposedDeliveryDate}
                                </td>
                                <td className="py-2.5 px-3 text-slate-700">
                                  {sub.terms || '-'}
                                </td>
                                <td className="py-2.5 px-3">
                                  <span
                                    className={`px-2 py-0.5 rounded-md text-[12px] font-bold ${
                                      sub.status === 'selected' || sub.status === 'completed'
                                        ? 'bg-emerald-100 text-emerald-900'
                                        : 'bg-slate-100 text-slate-700'
                                    }`}
                                  >
                                    {SUBMISSION_STATUS_LABEL[sub.status]}
                                  </span>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <p className="mt-3 text-[13px] text-slate-600 bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5">
                        아직 도착한 견적이 없습니다. 업체가 견적을 제출하면 이곳에 자동 비교표가 표시됩니다.
                      </p>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* TAB 4: 도면 권한 관리 */}
      {hubTab === 'drawing_access' && (
        <section className="space-y-4">
          {/* Granted by me */}
          <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-extrabold text-slate-950 flex items-center gap-1.5">
                  <ShieldCheck className="w-5 h-5 text-blue-700" />
                  내가 부여한 도면 열람 권한
                </h3>
                <p className="text-[13px] text-slate-600 mt-0.5">
                  업체·열람자별 만료일을 확인하고 필요 시 즉시 열람 권한을 회수할 수 있습니다.
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenDrawingHub}
                className="px-3.5 min-h-[44px] text-[13px] font-bold text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-xl shrink-0"
              >
                도면 보안 전체 관리
              </button>
            </div>

            {grantNotice && (
              <div className="mt-3 p-3 rounded-xl bg-amber-50 border border-amber-200 text-[13px] font-bold text-amber-900">
                {grantNotice}
              </div>
            )}

            {myDrawingGrants.length === 0 ? (
              <div className="mt-3 py-6 px-4 rounded-xl bg-slate-50 border border-slate-200 text-center">
                <p className="text-sm font-bold text-slate-800">
                  부여한 도면 열람 권한이 아직 없습니다.
                </p>
                <p className="text-[13px] text-slate-600 mt-1">
                  도면을 첨부해 견적을 요청하면 업체별 열람 권한과 만료 기간이 이곳에 표시됩니다.
                </p>
              </div>
            ) : (
              <div className="mt-4 space-y-2.5">
                {myDrawingGrants.map((grant) => {
                  const effectiveStatus = getEffectiveGrantStatus(grant);
                  const canRevoke =
                    effectiveStatus === 'active' ||
                    effectiveStatus === 'pending_nda' ||
                    effectiveStatus === 'pending_buyer_approval';
                  return (
                    <div
                      key={grant.id}
                      className="rounded-xl border border-slate-200 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`px-2 py-0.5 rounded-md text-[13px] font-bold ${
                              effectiveStatus === 'active'
                                ? 'bg-emerald-100 text-emerald-900'
                                : effectiveStatus === 'pending_nda' ||
                                  effectiveStatus === 'pending_buyer_approval'
                                ? 'bg-amber-100 text-amber-900'
                                : 'bg-slate-200 text-slate-800'
                            }`}
                          >
                            {GRANT_STATUS_LABEL[effectiveStatus]}
                          </span>
                          <span className="px-2 py-0.5 rounded-md bg-blue-50 text-blue-900 text-[13px] font-bold">
                            {DISCLOSURE_STAGE_LABEL[grant.disclosureStage]}
                          </span>
                        </div>
                        <div className="text-sm font-extrabold text-slate-950">
                          {grant.companyName} · 열람자 {grant.viewerName}
                          {grant.viewerPhoneMasked ? ` (${grant.viewerPhoneMasked})` : ''}
                        </div>
                        <div className="text-[13px] text-slate-600">
                          도면 요청: {grant.rfqTitle} · 만료:{' '}
                          <span className="font-mono-num font-bold text-slate-800">
                            {formatKoreanDateTime(grant.expiresAtIso)}
                          </span>{' '}
                          ({formatRemainingTime(grant.expiresAtIso)})
                        </div>
                      </div>

                      {canRevoke ? (
                        <button
                          type="button"
                          disabled={revokingGrantId === grant.id}
                          onClick={() => void handleInstantRevokeGrant(grant)}
                          className="px-4 min-h-[44px] text-[13px] font-bold text-rose-700 bg-white border border-rose-300 hover:bg-rose-50 disabled:opacity-60 rounded-xl inline-flex items-center justify-center gap-1.5 shrink-0"
                        >
                          <XCircle className="w-4 h-4" />
                          {revokingGrantId === grant.id ? '회수 중...' : '권한 즉시 회수'}
                        </button>
                      ) : (
                        <span className="text-[13px] font-bold text-slate-600 shrink-0">
                          {GRANT_STATUS_LABEL[effectiveStatus]}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Drawing View Logs */}
          <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5">
            <h3 className="text-base font-extrabold text-slate-950 flex items-center gap-1.5">
              <ClipboardList className="w-5 h-5 text-slate-800" />
              도면 열람 기록
            </h3>
            <p className="text-[13px] text-slate-600 mt-0.5">
              누가 언제 어떤 도면을 몇 분 동안 열람했는지 수정·삭제 불가능한 이력으로 보관됩니다.
            </p>

            {myDrawingViewLogs.length === 0 ? (
              <div className="mt-3 py-5 px-4 rounded-xl bg-slate-50 border border-slate-200 text-center text-[13px] text-slate-600">
                아직 기록된 도면 열람 이력이 없습니다.
              </div>
            ) : (
              <div className="mt-3 space-y-2">
                {myDrawingViewLogs.slice(0, 20).map((log) => {
                  const blockedTotal =
                    (log.blockedDownloadCount || 0) +
                    (log.blockedPrintCount || 0) +
                    (log.blockedRightClickCount || 0);
                  return (
                    <div
                      key={log.id}
                      className="rounded-xl border border-slate-200 p-3.5 text-[13px] flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <div className="space-y-0.5">
                        <div className="font-bold text-slate-950">
                          {log.viewerName} ({log.companyName}) ·{' '}
                          <span className="text-blue-800">
                            {DISCLOSURE_STAGE_LABEL[log.disclosureStage]}
                          </span>
                        </div>
                        <div className="text-slate-600">
                          {log.rfqTitle} ({log.drawingFileName})
                        </div>
                        <div className="text-slate-600 font-mono-num">
                          열람: {formatKoreanDateTime(log.startedAtIso)} ~{' '}
                          {formatKoreanDateTime(log.endedAtIso)} ·{' '}
                          <strong className="text-slate-900">
                            {formatDurationKorean(log.durationSeconds)}
                          </strong>
                        </div>
                      </div>
                      {blockedTotal > 0 ? (
                        <span className="px-2.5 py-1 rounded-lg bg-rose-100 text-rose-900 font-bold inline-flex items-center gap-1 shrink-0">
                          <ShieldAlert className="w-4 h-4" />
                          차단 시도 {blockedTotal}건
                        </span>
                      ) : (
                        <span className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-900 font-bold shrink-0">
                          정상 열람
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Invitations received by me */}
          {invitedDrawingGrants.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-base font-extrabold text-slate-950">
                  나에게 도착한 도면 열람 초대
                </h3>
                <button
                  type="button"
                  onClick={onOpenDrawingHub}
                  className="px-3.5 min-h-[44px] text-[13px] font-bold text-slate-800 bg-white border border-slate-300 rounded-xl"
                >
                  도면 뷰어 열기
                </button>
              </div>
              <div className="mt-3 space-y-2">
                {invitedDrawingGrants.map((grant) => {
                  const eff = getEffectiveGrantStatus(grant);
                  return (
                    <div
                      key={grant.id}
                      className="rounded-xl border border-slate-200 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[13px]"
                    >
                      <div>
                        <div className="font-bold text-slate-950">{grant.rfqTitle}</div>
                        <div className="text-slate-600">
                          {GRANT_STATUS_LABEL[eff]} · {DISCLOSURE_STAGE_LABEL[grant.disclosureStage]}{' '}
                          · {formatRemainingTime(grant.expiresAtIso)}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={onOpenDrawingHub}
                        className="px-3.5 min-h-[44px] text-[13px] font-bold text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-xl shrink-0"
                      >
                        열람 화면으로 이동
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </section>
      )}

      {/* TAB 5: 리뷰 관리 */}
      {hubTab === 'reviews' && activeBusiness && (
        <section className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-extrabold text-slate-950">
                거래처 리뷰 관리 · {activeBusiness.name}
              </h3>
              <p className="text-[13px] text-slate-600 mt-0.5">
                작성한 사장님 답글은 업체 상세 페이지의 리뷰 아래에 바로 표시됩니다.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onStartPortfolio(activeBusiness)}
              className="px-3.5 min-h-[44px] text-[13px] font-bold text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-xl shrink-0"
            >
              상세 리뷰 화면 보기
            </button>
          </div>

          {activeBizReviews.length === 0 ? (
            <div className="mt-4 py-6 px-4 rounded-xl bg-slate-50 border border-slate-200 text-center">
              <p className="text-sm font-bold text-slate-800">아직 등록된 거래처 리뷰가 없습니다.</p>
              <p className="text-[13px] text-slate-600 mt-1">
                거래 완료 후 거래처가 남긴 후기가 이곳에 표시됩니다.
              </p>
            </div>
          ) : (
            <div className="mt-4 space-y-3">
              {activeBizReviews.map((rev) => {
                const isEditingReply = replyingReviewId === rev.id;
                return (
                  <article key={rev.id} className="rounded-xl border border-slate-200 p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-extrabold text-slate-950">
                          {rev.reviewerName}
                        </span>
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-100 text-amber-900 text-[13px] font-bold">
                          <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                          {rev.rating}.0 · {rev.satisfactionLabel}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          if (isEditingReply) {
                            setReplyingReviewId(null);
                          } else {
                            setReplyingReviewId(rev.id);
                            setReplyDraft(rev.ownerReply || '');
                          }
                        }}
                        className="px-3.5 min-h-[40px] text-[13px] font-bold text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-xl"
                      >
                        {isEditingReply
                          ? '닫기'
                          : rev.ownerReply
                          ? '답글 수정'
                          : '사장님 답글 달기'}
                      </button>
                    </div>

                    <p className="text-sm text-slate-800 leading-relaxed">{rev.comment}</p>

                    {rev.ownerReply && !isEditingReply && (
                      <div className="rounded-xl bg-blue-50/70 border border-blue-200 p-3.5">
                        <div className="flex items-center justify-between gap-2 text-[13px] font-bold text-blue-950">
                          <span>사장님 답글</span>
                          {rev.ownerReplyAtIso && (
                            <span className="font-mono-num text-slate-600 font-normal">
                              {formatKoreanDateTime(rev.ownerReplyAtIso)}
                            </span>
                          )}
                        </div>
                        <p className="text-sm text-slate-800 mt-1 leading-relaxed">
                          {rev.ownerReply}
                        </p>
                      </div>
                    )}

                    {isEditingReply && (
                      <div className="space-y-2 pt-2 border-t border-slate-200">
                        <textarea
                          rows={3}
                          value={replyDraft}
                          onChange={(e) => setReplyDraft(e.target.value)}
                          maxLength={500}
                          placeholder="거래처에 감사 인사나 안내 말씀을 남겨 주세요."
                          className="w-full p-3 text-sm bg-white border border-slate-300 rounded-xl placeholder:text-slate-500"
                        />
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setReplyingReviewId(null)}
                            className="px-4 min-h-[44px] text-[13px] font-bold text-slate-700 bg-white border border-slate-300 rounded-xl"
                          >
                            취소
                          </button>
                          <button
                            type="button"
                            disabled={savingReply || !replyDraft.trim()}
                            onClick={() => void handleSaveOwnerReply(rev.id)}
                            className="px-4 min-h-[44px] text-[13px] font-bold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-xl"
                          >
                            {savingReply ? '저장 중...' : '답글 저장'}
                          </button>
                        </div>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* TAB 6: 간단 통계 */}
      {hubTab === 'stats' && activeBusiness && (
        <section className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-extrabold text-slate-950">
                사업장 간단 통계 · {activeBusiness.name}
              </h3>
              <p className="text-[13px] text-slate-600 mt-0.5">
                사업장 조회, 전화·쪽지 문의, 받은 견적 요청 현황을 기간별로 확인합니다.
              </p>
            </div>
            <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
              {(
                [
                  { id: '7d', label: '최근 7일' },
                  { id: '30d', label: '최근 30일' },
                  { id: 'all', label: '전체' },
                ] as { id: StatsPeriod; label: string }[]
              ).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setStatsPeriod(p.id)}
                  className={`px-3.5 min-h-[40px] text-[13px] font-bold rounded-lg transition-colors ${
                    statsPeriod === p.id
                      ? 'bg-slate-950 text-white'
                      : 'text-slate-700 hover:bg-white'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div className="flex items-center gap-2 text-[13px] font-bold text-slate-700">
                <Eye className="w-4 h-4 text-blue-700" />
                사업장 조회수
              </div>
              <div className="mt-2 text-2xl font-extrabold font-mono-num text-slate-950">
                {statsSummary.viewCount > 0 ? `${statsSummary.viewCount.toLocaleString('ko-KR')}회` : '집계 준비 중'}
              </div>
              <p className="text-[13px] text-slate-600 mt-1">
                거래처가 내 사업장 상세 페이지를 열어본 횟수
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div className="flex items-center gap-2 text-[13px] font-bold text-slate-700">
                <PhoneCall className="w-4 h-4 text-emerald-700" />
                전화·쪽지 문의 수
              </div>
              <div className="mt-2 text-2xl font-extrabold font-mono-num text-slate-950">
                {statsSummary.inquiryTotal > 0
                  ? `${statsSummary.inquiryTotal.toLocaleString('ko-KR')}건`
                  : '집계 준비 중'}
              </div>
              <p className="text-[13px] text-slate-600 mt-1">
                {statsSummary.inquiryTotal > 0
                  ? `전화 ${statsSummary.callCount}건 · 쪽지 ${statsSummary.messageCount}건`
                  : '전화 연결 또는 쪽지 문의가 발생하면 자동 집계됩니다.'}
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div className="flex items-center gap-2 text-[13px] font-bold text-slate-700">
                <Calendar className="w-4 h-4 text-orange-600" />
                받은 견적 요청 수
              </div>
              <div className="mt-2 text-2xl font-extrabold font-mono-num text-slate-950">
                {statsSummary.rfqTotal > 0
                  ? `${statsSummary.rfqTotal.toLocaleString('ko-KR')}건`
                  : '집계 준비 중'}
              </div>
              <p className="text-[13px] text-slate-600 mt-1">
                내 사업장을 지정해 도착한 견적 요청 및 견적서 건수
              </p>
            </div>
          </div>
        </section>
      )}

      {/* TAB 7: 주거래처·관심업체·견적서함 */}
      {hubTab === 'partners' && (
        <section className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-2xl p-2 flex flex-wrap gap-1.5">
            {(
              [
                { id: 'partners', label: '주거래처', count: mainPartnerBusinesses.length, icon: Handshake },
                { id: 'favorites', label: '관심업체', count: favoriteBusinesses.length, icon: Bookmark },
                { id: 'quotes', label: '발행·수신 견적서함', count: combinedQuotes.length, icon: FileSpreadsheet },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              const active = partnerSubView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setPartnerSubView(item.id)}
                  className={`px-3.5 min-h-[44px] text-[13px] font-bold rounded-xl inline-flex items-center gap-1.5 transition-colors ${
                    active
                      ? 'bg-slate-950 text-white'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                  {item.count > 0 && (
                    <span
                      className={`px-1.5 py-0.5 rounded-md text-[12px] font-mono-num ${
                        active ? 'bg-slate-700 text-white' : 'bg-slate-200 text-slate-800'
                      }`}
                    >
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {partnerSubView === 'partners' && (
            <div className="space-y-4">
              <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5">
                <h3 className="text-base font-extrabold text-slate-950">주거래처 빠른 추가</h3>
                <div className="mt-3 relative">
                  <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={partnerSearch}
                    onChange={(e) => setPartnerSearch(e.target.value)}
                    placeholder="업체명·업종·지역으로 검색해 주거래처 추가"
                    className="w-full min-h-[44px] pl-10 pr-3 text-sm bg-slate-50 border border-slate-300 rounded-xl placeholder:text-slate-500"
                  />
                </div>
                {partnerAddCandidates.length > 0 && (
                  <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                    {partnerAddCandidates.map((biz) => (
                      <div
                        key={biz.id}
                        className="p-3 rounded-xl border border-slate-200 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-slate-950 truncate">{biz.name}</div>
                          <div className="text-[13px] text-slate-600 truncate">
                            {biz.category} · {biz.region || '시화유통상가'}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => void onToggleMainPartner(biz.id)}
                          className="px-3 min-h-[40px] text-[13px] font-bold text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg inline-flex items-center gap-1 shrink-0"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          추가
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {mainPartnerBusinesses.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-2xl py-6 px-4 text-center text-[13px] text-slate-600">
                  아직 등록된 주거래처가 없습니다. 위 검색창에서 자주 거래하는 업체를 추가해 보세요.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {mainPartnerBusinesses.map((biz) => (
                    <article key={biz.id} className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h4 className="text-base font-extrabold text-slate-950 truncate">{biz.name}</h4>
                          <p className="text-[13px] text-slate-600 mt-0.5 flex items-center gap-1">
                            <MapPin className="w-3.5 h-3.5 shrink-0" />
                            <span className="truncate">
                              {[biz.region || '시화유통상가', biz.dong, biz.hosu]
                                .filter(Boolean)
                                .join(' ')}
                            </span>
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => void onToggleMainPartner(biz.id)}
                          aria-label="주거래처 해제"
                          className="p-2 text-slate-500 hover:text-rose-700 rounded-lg"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <a
                          href={normalizeTelHref(biz.phone)}
                          className="min-h-[44px] text-[13px] font-bold text-white bg-blue-700 hover:bg-blue-800 rounded-xl inline-flex items-center justify-center gap-1.5"
                        >
                          <PhoneCall className="w-4 h-4" />
                          전화
                        </a>
                        <button
                          type="button"
                          onClick={() => onStartQuote(biz)}
                          className="min-h-[44px] text-[13px] font-bold text-white bg-orange-600 hover:bg-orange-700 rounded-xl inline-flex items-center justify-center gap-1.5"
                        >
                          <FileSpreadsheet className="w-4 h-4" />
                          견적 요청
                        </button>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => onStartCertificate(biz)}
                          className="min-h-[40px] text-[13px] font-bold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-xl"
                        >
                          시험성적서
                        </button>
                        <button
                          type="button"
                          onClick={() => onStartPortfolio(biz)}
                          className="min-h-[40px] text-[13px] font-bold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-xl"
                        >
                          상세 보기
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </div>
          )}

          {partnerSubView === 'favorites' && (
            <div>
              {favoriteBusinesses.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-2xl py-6 px-4 text-center text-[13px] text-slate-600">
                  찜한 관심업체가 없습니다. 업체 목록에서 북마크를 눌러 저장할 수 있습니다.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {favoriteBusinesses.map((biz) => (
                    <article key={biz.id} className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h4 className="text-base font-extrabold text-slate-950 truncate">{biz.name}</h4>
                          <p className="text-[13px] text-slate-600 mt-0.5">
                            {biz.category} ·{' '}
                            {[biz.region || '시화유통상가', biz.dong, biz.hosu]
                              .filter(Boolean)
                              .join(' ')}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => void onToggleFavorite(biz.id)}
                          aria-label="관심업체 해제"
                          className="p-2 text-slate-500 hover:text-rose-700 rounded-lg"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <a
                          href={normalizeTelHref(biz.phone)}
                          className="min-h-[44px] text-[13px] font-bold text-white bg-blue-700 hover:bg-blue-800 rounded-xl inline-flex items-center justify-center gap-1.5"
                        >
                          <PhoneCall className="w-4 h-4" />
                          전화
                        </a>
                        <button
                          type="button"
                          onClick={() => onStartQuote(biz)}
                          className="min-h-[44px] text-[13px] font-bold text-white bg-orange-600 hover:bg-orange-700 rounded-xl inline-flex items-center justify-center gap-1.5"
                        >
                          <FileSpreadsheet className="w-4 h-4" />
                          견적 요청
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </div>
          )}

          {partnerSubView === 'quotes' && (
            <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      { id: 'all', label: '전체' },
                      { id: 'issued', label: '발행 견적' },
                      { id: 'received', label: '수신 견적' },
                      { id: 'drawing', label: '도면 첨부' },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setQuoteFilter(f.id)}
                      className={`px-3 min-h-[40px] text-[13px] font-bold rounded-xl border ${
                        quoteFilter === f.id
                          ? 'bg-slate-950 text-white border-slate-950'
                          : 'bg-white text-slate-700 border-slate-300'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
                <div className="relative sm:w-64">
                  <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={quoteKeyword}
                    onChange={(e) => setQuoteKeyword(e.target.value)}
                    placeholder="업체명·품목 검색"
                    className="w-full min-h-[40px] pl-9 pr-3 text-[13px] bg-slate-50 border border-slate-300 rounded-xl placeholder:text-slate-500"
                  />
                </div>
              </div>

              {combinedQuotes.length === 0 ? (
                <div className="py-6 text-center text-[13px] text-slate-600 bg-slate-50 rounded-xl border border-slate-200">
                  조건에 맞는 견적서가 없습니다.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {combinedQuotes.map(({ quote, direction }) => {
                    const isOwner = quote.ownerId === currentUserId;
                    const preventRedistribution = quote.preventRedistribution !== false;
                    return (
                      <article
                        key={quote.id}
                        className="rounded-xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`px-2 py-0.5 rounded-md text-[12px] font-bold ${
                                direction === 'issued'
                                  ? 'bg-blue-100 text-blue-900'
                                  : 'bg-emerald-100 text-emerald-900'
                              }`}
                            >
                              {direction === 'issued' ? '발행' : '수신'}
                            </span>
                            {quote.visibilityScope && (
                              <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[12px] font-bold">
                                {VISIBILITY_SCOPE_SHORT[quote.visibilityScope]}
                              </span>
                            )}
                            {quote.drawingImageUrl && (
                              <span className="px-2 py-0.5 rounded-md bg-slate-900 text-white text-[12px] font-bold inline-flex items-center gap-1">
                                <Lock className="w-3 h-3" />
                                도면 첨부
                              </span>
                            )}
                          </div>
                          <div className="text-sm font-extrabold text-slate-950">
                            {quote.senderCompany} → {quote.recipientCompany}
                          </div>
                          <div className="text-[13px] text-slate-600 font-mono-num">
                            합계{' '}
                            <strong className="text-slate-950">
                              ₩{quote.totalAmount.toLocaleString('ko-KR')}
                            </strong>
                            {quote.deliveryDate ? ` · 납기 ${quote.deliveryDate}` : ''}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => setViewingQuote(quote)}
                            className="px-3.5 min-h-[42px] text-[13px] font-bold text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-xl inline-flex items-center gap-1.5"
                          >
                            <Eye className="w-4 h-4" />
                            보안 열람
                          </button>
                          {(isOwner || !preventRedistribution) && (
                            <button
                              type="button"
                              onClick={() => downloadQuotePdf(quote)}
                              className="px-3.5 min-h-[42px] text-[13px] font-bold text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-xl inline-flex items-center gap-1.5"
                            >
                              <Download className="w-4 h-4" />
                              PDF
                            </button>
                          )}
                          {isOwner && quote.status !== 'accepted' && (
                            <button
                              type="button"
                              onClick={() => void onUpdateQuoteStatus(quote.id, 'accepted')}
                              className="px-3.5 min-h-[42px] text-[13px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-300 hover:bg-emerald-100 rounded-xl inline-flex items-center gap-1"
                            >
                              <CheckCircle2 className="w-4 h-4" />
                              수주 확정
                            </button>
                          )}
                          {quote.deliveryMethod === 'fax' && (
                            <span className="text-[13px] text-slate-600 inline-flex items-center gap-1">
                              <Printer className="w-3.5 h-3.5" />
                              팩스
                            </span>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* Secure Drawing Viewer for Legacy Quotes */}
      <SecureDrawingViewer
        quote={viewingQuote}
        viewerLabel={currentUserName || currentUserEmail || '로그인 사업자'}
        isOwner={Boolean(viewingQuote && viewingQuote.ownerId === currentUserId)}
        onClose={() => setViewingQuote(null)}
        onDownloadPdf={(q) => downloadQuotePdf(q)}
      />
    </div>
  );
};
