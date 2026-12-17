import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Camera,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  Eye,
  FileCheck2,
  FileSpreadsheet,
  FileText,
  Flag,
  Lock,
  Mail,
  MapPin,
  MessageSquare,
  MessageSquareHeart,
  Navigation,
  PhoneCall,
  Plus,
  Printer,
  RefreshCw,
  Send,
  ShieldCheck,
  Star,
  Trash2,
  Upload,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';
import type {
  Business,
  BusinessPost,
  Certificate,
  DocumentDispatchLog,
  PlanTier,
  Quote,
  QuoteLineItem,
  QuoteVisibilityScope,
  Review,
} from '../types/sihwa';
import {
  buildGoogleMapsLink,
  buildKakaoNaviLink,
  downloadCertificatePdf,
  downloadQuotePdf,
  normalizeTelHref,
} from '../utils/pdfGenerator';
import { compressImageFileToDataUrl } from '../utils/imageUpload';
import { computeBusinessTrust } from '../utils/trustMetrics';
import { BusinessPortfolioPanel } from './BusinessPortfolioPanel';
import {
  SecureDrawingViewer,
  VISIBILITY_SCOPE_LABELS,
  VISIBILITY_SCOPE_SHORT,
} from './SecureDrawingViewer';

interface QuoteCertificateSectionProps {
  initialMode: 'portfolio' | 'quote' | 'certificate' | 'review';
  selectedBusiness: Business;
  allBusinesses?: Business[];
  onBackToDirectory: () => void;
  posts: BusinessPost[];
  quotes: Quote[];
  certificates: Certificate[];
  documentDispatches?: DocumentDispatchLog[];
  reviews: Review[];
  currentUserId: string | null;
  currentUserName: string;
  userCompanyName: string;
  userPhone: string;
  userFax: string;
  userPlan: PlanTier;
  onCreateQuote: (
    payload: Omit<Quote, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onUpdateQuoteStatus: (quoteId: string, status: Quote['status']) => Promise<void>;
  onCreateCertificate: (
    payload: Omit<Certificate, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onMarkFaxSent: (certId: string) => Promise<void>;
  onLogDocumentDispatch?: (payload: {
    targetBusinessId?: string;
    docType: 'quote' | 'certificate';
    docNumber: string;
    senderCompany: string;
    recipientCompany: string;
    channel: 'email' | 'fax';
    recipientTarget: string;
    summaryText: string;
    status: 'sent' | 'failed' | 'pending_integration';
    failureReason?: string;
  }) => Promise<void>;
  onCreateReview: (
    payload: Omit<Review, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onSavePost: (
    payload: Omit<BusinessPost, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
    editId?: string
  ) => Promise<void>;
  onDeletePost: (postId: string) => Promise<void>;
  onOpenMessage?: (business: Business) => void;
  onTrackCall?: (business: Business) => void;
  isBuddy?: boolean;
  onAddBuddy?: (business: Business) => void;
  onRequireSignIn: () => void;
  canWriteVerifiedReview?: boolean;
  onRequestRfqWithBusiness?: (business: Business) => void;
  onReportBusiness?: (business: Business, reason: string, details: string) => Promise<void>;
}

const SATISFACTION_OPTIONS: Review['satisfactionLabel'][] = [
  '최고예요',
  '만족해요',
  '보통이에요',
  '아쉬워요',
];

const REPORT_REASONS = [
  '허위 정보·사칭',
  '도면 유출·부정 사용 의심',
  '연락 두절·거래 불이행',
  '스팸·부적절한 홍보',
  '기타',
] as const;

function formatKoreanDateTime(iso?: string): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 16).replace('T', ' ');
  return d.toLocaleString('ko-KR', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

export const QuoteCertificateSection: React.FC<QuoteCertificateSectionProps> = ({
  initialMode,
  selectedBusiness,
  allBusinesses = [],
  onBackToDirectory,
  posts,
  quotes,
  certificates,
  documentDispatches = [],
  reviews,
  currentUserId,
  currentUserName,
  userCompanyName,
  userPhone,
  userFax,
  onCreateQuote,
  onUpdateQuoteStatus,
  onCreateCertificate,
  onMarkFaxSent,
  onLogDocumentDispatch,
  onCreateReview,
  onSavePost,
  onDeletePost,
  onOpenMessage,
  onTrackCall,
  isBuddy,
  onAddBuddy,
  onRequireSignIn,
  canWriteVerifiedReview = false,
  onRequestRfqWithBusiness,
  onReportBusiness,
}) => {
  const [activeTab, setActiveTab] = useState<'portfolio' | 'quote' | 'certificate' | 'review'>(
    initialMode
  );

  useEffect(() => {
    setActiveTab(initialMode);
  }, [initialMode]);

  const bizPosts = useMemo(
    () =>
      posts.filter(
        (p) =>
          p.businessId === selectedBusiness.id &&
          (p.status === 'active' || (currentUserId && p.ownerId === currentUserId))
      ),
    [posts, selectedBusiness.id, currentUserId]
  );

  // Reviews scoped to selected business
  const bizReviews = useMemo(
    () => reviews.filter((r) => r.businessId === selectedBusiness.id),
    [reviews, selectedBusiness.id]
  );
  const trust = useMemo(() => computeBusinessTrust(bizReviews), [bizReviews]);

  const isSelfBusiness = Boolean(
    currentUserId && selectedBusiness.ownerId === currentUserId && !selectedBusiness.isSample
  );

  // Report Modal States
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [reportReason, setReportReason] = useState<string>(REPORT_REASONS[0]);
  const [reportDetails, setReportDetails] = useState('');
  const [reportSubmitting, setReportSubmitting] = useState(false);
  const [reportFeedback, setReportFeedback] = useState<string | null>(null);

  // Review Form States
  const [reviewRating, setReviewRating] = useState<number>(5);
  const [reviewSatisfaction, setReviewSatisfaction] =
    useState<Review['satisfactionLabel']>('최고예요');
  const [reviewComment, setReviewComment] = useState('');
  const [reviewSaving, setReviewSaving] = useState(false);
  const [reviewFeedback, setReviewFeedback] = useState<string | null>(null);

  // Available businesses for recipient picker (always includes selectedBusiness)
  const recipientBusinessOptions = useMemo(() => {
    const map = new Map<string, Business>();
    map.set(selectedBusiness.id, selectedBusiness);
    for (const biz of allBusinesses) {
      if (!map.has(biz.id)) map.set(biz.id, biz);
    }
    return Array.from(map.values());
  }, [allBusinesses, selectedBusiness]);

  // Quote Builder States
  const [senderCompany, setSenderCompany] = useState(userCompanyName || '내 사업장');
  const [senderPhone, setSenderPhone] = useState(userPhone || '031-000-0000');
  const [quoteRecipientBizId, setQuoteRecipientBizId] = useState(selectedBusiness.id);
  const [quoteRecipientCompany, setQuoteRecipientCompany] = useState(selectedBusiness.name);
  const [quoteEmail, setQuoteEmail] = useState(selectedBusiness.email || '');
  const [quoteFaxNumber, setQuoteFaxNumber] = useState(selectedBusiness.fax || '');
  const [deliveryDate, setDeliveryDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 5);
    return d.toISOString().slice(0, 10);
  });
  const [quoteNotes, setQuoteNotes] = useState('');
  const [quoteVisibilityScope, setQuoteVisibilityScope] =
    useState<QuoteVisibilityScope>('designated_only');
  const [preventRedistribution, setPreventRedistribution] = useState(true);
  const [customWatermark, setCustomWatermark] = useState('');
  const [drawingFileName, setDrawingFileName] = useState('');
  const [drawingImageUrl, setDrawingImageUrl] = useState('');
  const [drawingUploading, setDrawingUploading] = useState(false);
  const [viewingQuote, setViewingQuote] = useState<Quote | null>(null);
  const [items, setItems] = useState<QuoteLineItem[]>([
    {
      itemName: 'LS산전 배선용 차단기 / V벨트 등',
      spec: '규격 입력',
      material: '표준품',
      quantity: 10,
      unitPrice: 28000,
      amount: 280000,
    },
  ]);
  const [quoteSaving, setQuoteSaving] = useState(false);
  const [quoteFeedback, setQuoteFeedback] = useState<{
    tone: 'warning' | 'info' | 'error';
    message: string;
  } | null>(null);

  // Certificate States
  const [certNumber, setCertNumber] = useState(
    () => `SH-${new Date().toISOString().slice(2, 10).replace(/-/g, '')}-01`
  );
  const [certRecipientBizId, setCertRecipientBizId] = useState(selectedBusiness.id);
  const [certRecipient, setCertRecipient] = useState(selectedBusiness.name || userCompanyName || '수신 거래처명');
  const [certItemName, setCertItemName] = useState('초경 엔드밀 / 동력전달 벨트 / 정밀부품');
  const [materialSpec, setMaterialSpec] = useState('KS 규격 / SUS304');
  const [lotNumber, setLotNumber] = useState('LOT-2612-A04');
  const [certQuantity, setCertQuantity] = useState('50 EA');
  const [certEmail, setCertEmail] = useState(selectedBusiness.email || '');
  const [certFaxNumber, setCertFaxNumber] = useState(selectedBusiness.fax || userFax || '');
  const [inspectionSummary, setInspectionSummary] = useState(
    '규격·치수 및 외관 전수검사 완료 (출고 기준 적합)'
  );
  const [judgment, setJudgment] = useState<'합격' | '조건부합격'>('합격');
  const [certSaving, setCertSaving] = useState(false);
  const [certFeedback, setCertFeedback] = useState<{
    tone: 'warning' | 'info' | 'error';
    message: string;
  } | null>(null);

  // Preview Modal & Local Dispatch Session Fallback (for guests before login)
  const [previewMode, setPreviewMode] = useState<'quote' | 'certificate' | null>(null);
  const [localDispatches, setLocalDispatches] = useState<DocumentDispatchLog[]>([]);
  const [resendingId, setResendingId] = useState<string | null>(null);

  useEffect(() => {
    setQuoteRecipientBizId(selectedBusiness.id);
    setQuoteRecipientCompany(selectedBusiness.name);
    setQuoteEmail(selectedBusiness.email || '');
    setQuoteFaxNumber(selectedBusiness.fax || '');
    setCertRecipientBizId(selectedBusiness.id);
    setCertRecipient(selectedBusiness.name || userCompanyName || '');
    setCertEmail(selectedBusiness.email || '');
    setCertFaxNumber(selectedBusiness.fax || userFax || '');
    setQuoteFeedback(null);
    setCertFeedback(null);
    setReviewFeedback(null);
  }, [selectedBusiness, userFax, userCompanyName]);

  useEffect(() => {
    if (userCompanyName) {
      setSenderCompany(userCompanyName);
    }
    if (userPhone) setSenderPhone(userPhone);
  }, [userCompanyName, userPhone]);

  const supplyAmount = useMemo(
    () => items.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0),
    [items]
  );
  const vatAmount = Math.round(supplyAmount * 0.1);
  const totalAmount = supplyAmount + vatAmount;

  const allDispatches = useMemo(() => {
    const merged = [...documentDispatches, ...localDispatches];
    const seen = new Set<string>();
    return merged.filter((item) => {
      if (seen.has(item.id)) return false;
      seen.add(item.id);
      return true;
    });
  }, [documentDispatches, localDispatches]);

  const quoteDispatches = useMemo(
    () => allDispatches.filter((d) => d.docType === 'quote'),
    [allDispatches]
  );

  const certDispatches = useMemo(
    () => allDispatches.filter((d) => d.docType === 'certificate'),
    [allDispatches]
  );

  const handleSelectQuoteRecipient = (bizId: string) => {
    setQuoteRecipientBizId(bizId);
    if (!bizId) return;
    const found = recipientBusinessOptions.find((b) => b.id === bizId);
    if (found) {
      setQuoteRecipientCompany(found.name);
      setQuoteEmail(found.email || '');
      setQuoteFaxNumber(found.fax || '');
    }
  };

  const handleSelectCertRecipient = (bizId: string) => {
    setCertRecipientBizId(bizId);
    if (!bizId) return;
    const found = recipientBusinessOptions.find((b) => b.id === bizId);
    if (found) {
      setCertRecipient(found.name);
      setCertEmail(found.email || '');
      setCertFaxNumber(found.fax || '');
    }
  };

  const updateItem = (idx: number, patch: Partial<QuoteLineItem>) => {
    setItems((prev) =>
      prev.map((row, i) => {
        if (i !== idx) return row;
        const next = { ...row, ...patch };
        next.amount = Math.max(0, Number(next.quantity) || 0) * Math.max(0, Number(next.unitPrice) || 0);
        return next;
      })
    );
  };

  const addItemRow = () => {
    if (items.length >= 20) return;
    setItems((prev) => [
      ...prev,
      { itemName: '', spec: '', material: '표준품', quantity: 1, unitPrice: 0, amount: 0 },
    ]);
  };

  const removeItemRow = (idx: number) => {
    if (items.length <= 1) return;
    setItems((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleInquireFromPost = (post: BusinessPost) => {
    const newRow: QuoteLineItem = {
      itemName: post.title.slice(0, 80),
      spec: post.workSpec || '작업 사양 협의',
      material: post.postType,
      quantity: 1,
      unitPrice: 0,
      amount: 0,
    };

    setItems((prev) => {
      const isDefaultPlaceholder =
        prev.length === 1 && prev[0].itemName === 'LS산전 배선용 차단기 / V벨트 등';
      if (isDefaultPlaceholder) return [newRow];
      if (prev.length >= 20) return prev;
      return [...prev, newRow];
    });
    setQuoteNotes(`[${post.postType}] ${post.title} 사례·홍보글 보고 견적 문의드립니다.`);
    setQuoteFeedback({
      tone: 'info',
      message: `'${post.title}' 내용이 견적 요청 양식에 반영되었습니다.`,
    });
    setActiveTab('quote');
  };

  const handleDirectQuoteDispatch = async (channel: 'email' | 'fax') => {
    if (!senderCompany.trim() || !quoteRecipientCompany.trim() || items.some((it) => !it.itemName.trim())) {
      setQuoteFeedback({
        tone: 'error',
        message: '발신 사업장, 받는 거래처명, 품명을 모두 입력해 주세요.',
      });
      return;
    }

    const trimmedEmail = quoteEmail.trim().slice(0, 160);
    const trimmedFax = quoteFaxNumber.trim().slice(0, 30);

    if (channel === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setQuoteFeedback({
        tone: 'error',
        message: '받는 사람 이메일 주소를 정확히 입력해 주세요.',
      });
      return;
    }
    if (channel === 'fax' && trimmedFax.replace(/[^0-9]/g, '').length < 7) {
      setQuoteFeedback({
        tone: 'error',
        message: '받는 팩스 번호(숫자 7자리 이상)를 정확히 입력해 주세요.',
      });
      return;
    }

    const quoteNumber = `QT-${new Date().toISOString().slice(2, 10).replace(/-/g, '')}-${Math.floor(
      100 + Math.random() * 900
    )}`;
    const resolvedWatermark = (
      customWatermark.trim() ||
      `공단브릿지 출처 · ${senderCompany.trim()} → ${quoteRecipientCompany.trim()} · ${quoteNumber} · 무단배포금지`
    ).slice(0, 160);

    const failureReason =
      channel === 'email'
        ? '외부 메일 발송 서비스 미연동 (연결 예정)'
        : '외부 팩스 발송 서비스 미연동 (연결 예정)';
    const recipientTarget = channel === 'email' ? trimmedEmail : trimmedFax;
    const summaryText = `${items[0]?.itemName || '견적 품목'}${
      items.length > 1 ? ` 외 ${items.length - 1}건` : ''
    } · 합계 ₩${totalAmount.toLocaleString('ko-KR')}`;

    const targetBiz =
      recipientBusinessOptions.find((b) => b.id === quoteRecipientBizId) || selectedBusiness;

    setQuoteSaving(true);
    setQuoteFeedback(null);
    try {
      if (currentUserId) {
        const quotePayload: Omit<Quote, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'> = {
          quoteNumber,
          senderCompany: senderCompany.trim().slice(0, 100),
          senderPhone: senderPhone.trim().slice(0, 30),
          targetBusinessId: targetBiz.id.slice(0, 128),
          recipientCompany: quoteRecipientCompany.trim().slice(0, 100),
          recipientContact: (targetBiz.representative || '').slice(0, 60),
          recipientEmail: trimmedEmail,
          recipientFax: trimmedFax,
          deliveryMethod: channel === 'fax' ? 'fax' : 'email_pdf',
          deliveryDate: deliveryDate.slice(0, 30),
          notes: quoteNotes.trim().slice(0, 500),
          watermarkText: resolvedWatermark,
          visibilityScope: quoteVisibilityScope,
          preventRedistribution,
          drawingFileName: drawingFileName.slice(0, 120),
          drawingImageUrl,
          items,
          supplyAmount,
          vatAmount,
          totalAmount,
          status: channel === 'fax' ? 'fax_queued' : 'reviewing',
        };
        await onCreateQuote(quotePayload);

        if (onLogDocumentDispatch) {
          await onLogDocumentDispatch({
            targetBusinessId: targetBiz.id,
            docType: 'quote',
            docNumber: quoteNumber,
            senderCompany: senderCompany.trim(),
            recipientCompany: quoteRecipientCompany.trim(),
            channel,
            recipientTarget,
            summaryText,
            status: 'failed',
            failureReason,
          });
        }
      } else {
        setLocalDispatches((prev) => [
          {
            id: `local-${Date.now()}`,
            ownerId: 'guest',
            targetBusinessId: targetBiz.id,
            docType: 'quote',
            docNumber: quoteNumber,
            senderCompany: senderCompany.trim(),
            recipientCompany: quoteRecipientCompany.trim(),
            channel,
            recipientTarget,
            summaryText,
            status: 'failed',
            failureReason,
            dispatchedAtIso: new Date().toISOString(),
          },
          ...prev,
        ]);
      }

      setPreviewMode(null);
      setQuoteFeedback({
        tone: 'warning',
        message: `${
          channel === 'email' ? `이메일(${trimmedEmail})` : `팩스(${trimmedFax})`
        } 바로 발송을 요청했으나, 외부 ${
          channel === 'email' ? '메일' : '팩스'
        } 발송 서비스가 아직 연결되지 않아 발송 실패(연결 예정)로 이력에 기록되었습니다.`,
      });
    } catch (err) {
      setQuoteFeedback({
        tone: 'error',
        message: err instanceof Error ? err.message : '견적서 발송 요청 기록 중 오류가 발생했습니다.',
      });
    } finally {
      setQuoteSaving(false);
    }
  };

  const handleDirectCertDispatch = async (channel: 'email' | 'fax') => {
    if (!certRecipient.trim() || !certItemName.trim()) {
      setCertFeedback({
        tone: 'error',
        message: '받는 거래처명과 품명을 모두 입력해 주세요.',
      });
      return;
    }

    const trimmedEmail = certEmail.trim().slice(0, 160);
    const trimmedFax = certFaxNumber.trim().slice(0, 30);

    if (channel === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setCertFeedback({
        tone: 'error',
        message: '받는 사람 이메일 주소를 정확히 입력해 주세요.',
      });
      return;
    }
    if (channel === 'fax' && trimmedFax.replace(/[^0-9]/g, '').length < 7) {
      setCertFeedback({
        tone: 'error',
        message: '받는 팩스 번호(숫자 7자리 이상)를 정확히 입력해 주세요.',
      });
      return;
    }

    const failureReason =
      channel === 'email'
        ? '외부 메일 발송 서비스 미연동 (연결 예정)'
        : '외부 팩스 발송 서비스 미연동 (연결 예정)';
    const recipientTarget = channel === 'email' ? trimmedEmail : trimmedFax;
    const summaryText = `${certItemName.trim()} (${materialSpec.trim() || '-'}) · LOT ${lotNumber.trim() || '-'} · ${judgment}`;
    const targetBiz =
      recipientBusinessOptions.find((b) => b.id === certRecipientBizId) || selectedBusiness;

    setCertSaving(true);
    setCertFeedback(null);
    try {
      if (currentUserId) {
        const certPayload: Omit<Certificate, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'> = {
          targetBusinessId: targetBiz.id.slice(0, 128),
          certNumber: certNumber.trim().slice(0, 60),
          issuerCompany: (senderCompany || selectedBusiness.name).slice(0, 100),
          recipientCompany: certRecipient.trim().slice(0, 100),
          itemName: certItemName.trim().slice(0, 120),
          materialSpec: materialSpec.trim().slice(0, 80),
          lotNumber: lotNumber.trim().slice(0, 60),
          quantity: certQuantity.trim().slice(0, 40),
          deliveryMethod: channel === 'fax' ? 'fax' : 'email_pdf',
          recipientEmail: trimmedEmail,
          faxNumber: trimmedFax,
          inspectionSummary: inspectionSummary.trim().slice(0, 300),
          judgment,
          status: channel === 'fax' ? 'fax_queued' : 'issued',
        };
        await onCreateCertificate(certPayload);

        if (onLogDocumentDispatch) {
          await onLogDocumentDispatch({
            targetBusinessId: targetBiz.id,
            docType: 'certificate',
            docNumber: certNumber.trim(),
            senderCompany: (senderCompany || selectedBusiness.name).trim(),
            recipientCompany: certRecipient.trim(),
            channel,
            recipientTarget,
            summaryText,
            status: 'failed',
            failureReason,
          });
        }
      } else {
        setLocalDispatches((prev) => [
          {
            id: `local-${Date.now()}`,
            ownerId: 'guest',
            targetBusinessId: targetBiz.id,
            docType: 'certificate',
            docNumber: certNumber.trim(),
            senderCompany: (senderCompany || selectedBusiness.name).trim(),
            recipientCompany: certRecipient.trim(),
            channel,
            recipientTarget,
            summaryText,
            status: 'failed',
            failureReason,
            dispatchedAtIso: new Date().toISOString(),
          },
          ...prev,
        ]);
      }

      setPreviewMode(null);
      setCertFeedback({
        tone: 'warning',
        message: `${
          channel === 'email' ? `이메일(${trimmedEmail})` : `팩스(${trimmedFax})`
        } 바로 발송을 요청했으나, 외부 ${
          channel === 'email' ? '메일' : '팩스'
        } 발송 서비스가 아직 연결되지 않아 발송 실패(연결 예정)로 이력에 기록되었습니다.`,
      });
      setCertNumber(
        `SH-${new Date().toISOString().slice(2, 10).replace(/-/g, '')}-${Math.floor(10 + Math.random() * 89)}`
      );
    } catch (err) {
      setCertFeedback({
        tone: 'error',
        message: err instanceof Error ? err.message : '시험성적서 발송 요청 기록 중 오류가 발생했습니다.',
      });
    } finally {
      setCertSaving(false);
    }
  };

  const handleResendDispatch = async (log: DocumentDispatchLog) => {
    setResendingId(log.id);
    const failureReason =
      log.channel === 'email'
        ? '외부 메일 발송 서비스 미연동 (재발송 요청 · 연결 예정)'
        : '외부 팩스 발송 서비스 미연동 (재발송 요청 · 연결 예정)';
    try {
      if (currentUserId && onLogDocumentDispatch) {
        await onLogDocumentDispatch({
          targetBusinessId: log.targetBusinessId,
          docType: log.docType,
          docNumber: log.docNumber,
          senderCompany: log.senderCompany,
          recipientCompany: log.recipientCompany,
          channel: log.channel,
          recipientTarget: log.recipientTarget,
          summaryText: log.summaryText || '',
          status: 'failed',
          failureReason,
        });
      } else {
        setLocalDispatches((prev) => [
          {
            ...log,
            id: `local-resend-${Date.now()}`,
            status: 'failed',
            failureReason,
            dispatchedAtIso: new Date().toISOString(),
          },
          ...prev,
        ]);
      }

      const notice = {
        tone: 'warning' as const,
        message: `[다시 보내기] ${log.recipientCompany} (${log.recipientTarget}) 재발송을 시도했으나, 외부 ${
          log.channel === 'email' ? '메일' : '팩스'
        } 서비스가 연결 예정 상태여서 실패 이력으로 기록되었습니다.`,
      };
      if (log.docType === 'quote') {
        setQuoteFeedback(notice);
      } else {
        setCertFeedback(notice);
      }
    } finally {
      setResendingId(null);
    }
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUserId) {
      onRequireSignIn();
      return;
    }
    if (isSelfBusiness) {
      setReviewFeedback('본인이 등록한 사업장에는 거래 리뷰를 작성할 수 없습니다.');
      return;
    }
    if (!canWriteVerifiedReview) {
      setReviewFeedback('실제 거래가 완료된 발주자만 거래 리뷰를 작성할 수 있습니다.');
      return;
    }
    if (!reviewComment.trim()) {
      setReviewFeedback('거래 후기 내용을 입력해 주세요.');
      return;
    }

    setReviewSaving(true);
    setReviewFeedback(null);
    try {
      await onCreateReview({
        businessId: selectedBusiness.id,
        reviewerName: (userCompanyName || currentUserName || '공단브릿지 거래처').slice(0, 80),
        rating: reviewRating,
        satisfactionLabel: reviewSatisfaction,
        comment: reviewComment.trim().slice(0, 300),
      });
      setReviewComment('');
      setReviewFeedback('거래 만족도와 리뷰가 등록되어 거래 레벨에 반영되었습니다.');
    } catch (err) {
      setReviewFeedback(err instanceof Error ? err.message : '리뷰 등록 중 오류가 발생했습니다.');
    } finally {
      setReviewSaving(false);
    }
  };

  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUserId) {
      onRequireSignIn();
      return;
    }
    if (!onReportBusiness) return;
    if (!reportDetails.trim()) {
      setReportFeedback('신고 상세 내용을 입력해 주세요.');
      return;
    }
    setReportSubmitting(true);
    setReportFeedback(null);
    try {
      await onReportBusiness(selectedBusiness, reportReason, reportDetails.trim());
      setReportDetails('');
      setReportFeedback('신고가 정상 접수되었습니다. 관리자가 사실 확인 후 조치합니다.');
      window.setTimeout(() => {
        setReportModalOpen(false);
        setReportFeedback(null);
      }, 1400);
    } catch (err) {
      setReportFeedback(err instanceof Error ? err.message : '신고 접수 중 오류가 발생했습니다.');
    } finally {
      setReportSubmitting(false);
    }
  };

  const selectedMapHref = buildGoogleMapsLink({
    region: selectedBusiness.region || '시화유통상가',
    zone: selectedBusiness.zone,
    dong: selectedBusiness.dong,
    hosu: selectedBusiness.hosu,
    roadAddress: selectedBusiness.roadAddress,
    name: selectedBusiness.name,
  });
  const selectedKakaoNaviHref = buildKakaoNaviLink({
    region: selectedBusiness.region || '시화유통상가',
    zone: selectedBusiness.zone,
    dong: selectedBusiness.dong,
    hosu: selectedBusiness.hosu,
    roadAddress: selectedBusiness.roadAddress,
    name: selectedBusiness.name,
  });

  const tempRatio = Math.min(100, Math.max(15, trust.temperature));
  const unitText = [selectedBusiness.dong, selectedBusiness.hosu].filter(Boolean).join(' ');
  const primaryLocationLabel =
    [selectedBusiness.zone, unitText].filter(Boolean).join(' ') ||
    selectedBusiness.roadAddress ||
    selectedBusiness.region ||
    '공단 사업장';

  return (
    <section className="space-y-4 sm:space-y-5">
      {/* Business Detail Header */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
          <div className="space-y-2.5 min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2 text-[13px] text-slate-600">
              <span className="font-bold text-blue-700">{selectedBusiness.category}</span>
              <span aria-hidden="true">·</span>
              <span className="font-semibold text-slate-800">
                {selectedBusiness.region || '시화유통상가'}
              </span>
              {selectedBusiness.sameDayReady && (
                <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-amber-100 border border-amber-300 text-amber-950 text-[13px] font-bold">
                  당일·긴급
                </span>
              )}
              {selectedBusiness.deliveryAvailable && (
                <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-300 text-emerald-900 text-[13px] font-bold">
                  배송·배달 가능
                </span>
              )}
              {selectedBusiness.businessLicenseFileName && (
                <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-800 text-[13px] font-bold">
                  사업자확인
                </span>
              )}
            </div>

            <h2 className="text-xl sm:text-2xl font-bold text-slate-950 leading-snug break-keep">
              {selectedBusiness.name}
            </h2>

            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[15px] font-bold text-slate-900">
              <MapPin className="w-4 h-4 text-blue-700 shrink-0" />
              <span>{primaryLocationLabel}</span>
              {selectedBusiness.roadAddress && primaryLocationLabel !== selectedBusiness.roadAddress && (
                <span className="text-[13px] font-medium text-slate-600 break-keep">
                  ({selectedBusiness.roadAddress})
                </span>
              )}
            </div>

            {selectedBusiness.description && (
              <p className="text-[15px] text-slate-800 leading-relaxed break-keep">
                {selectedBusiness.description}
              </p>
            )}

            {(selectedBusiness.equipment || selectedBusiness.materials) && (
              <div className="border-t border-slate-100 pt-3 space-y-1.5 text-[14px] text-slate-700">
                {selectedBusiness.equipment && (
                  <p className="leading-relaxed break-keep">
                    <strong className="text-slate-950">보유 설비·가공:</strong>{' '}
                    {selectedBusiness.equipment}
                  </p>
                )}
                {selectedBusiness.materials && (
                  <p className="leading-relaxed break-keep">
                    <strong className="text-slate-950">보유 자재:</strong>{' '}
                    {selectedBusiness.materials}
                  </p>
                )}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1.5 text-[13px] text-slate-700 font-mono-num">
              {currentUserId ? (
                <span className="font-bold text-slate-900">TEL {selectedBusiness.phone}</span>
              ) : (
                <button
                  type="button"
                  onClick={onRequireSignIn}
                  className="font-sans font-bold text-blue-700 hover:underline inline-flex items-center gap-1"
                >
                  <Lock className="w-3.5 h-3.5 shrink-0" />
                  TEL 로그인 후 확인 가능
                </button>
              )}
              {currentUserId && selectedBusiness.fax && <span>FAX {selectedBusiness.fax}</span>}
              {currentUserId && selectedBusiness.email && (
                <a
                  href={`mailto:${encodeURIComponent(selectedBusiness.email)}`}
                  className="text-blue-700 hover:underline underline-offset-2 inline-flex items-center gap-1"
                >
                  <Mail className="w-3.5 h-3.5 shrink-0" />
                  {selectedBusiness.email}
                </a>
              )}
              {selectedBusiness.hours && (
                <span className="font-sans text-slate-600">영업 {selectedBusiness.hours}</span>
              )}
              <span className="font-sans font-bold text-amber-800">
                {trust.levelLabel} · {trust.temperature.toFixed(1)}°C
                {trust.reviewCount > 0 ? ` (리뷰 ${trust.reviewCount}건)` : ''}
              </span>
            </div>
          </div>

          {/* Action Panel: Primary Call (Blue) + Quote Request (Orange), All Secondary Outline */}
          <div className="space-y-2 shrink-0 lg:w-72">
            <div className="grid grid-cols-2 gap-2">
              {currentUserId ? (
                <a
                  href={normalizeTelHref(selectedBusiness.phone)}
                  onClick={() => onTrackCall?.(selectedBusiness)}
                  className="min-h-[46px] px-3.5 py-2.5 bg-blue-700 text-white text-sm font-bold rounded-xl hover:bg-blue-800 flex items-center justify-center gap-1.5 whitespace-nowrap"
                >
                  <PhoneCall className="w-4 h-4 shrink-0" />
                  전화
                </a>
              ) : (
                <button
                  type="button"
                  onClick={onRequireSignIn}
                  className="min-h-[46px] px-3 py-2.5 bg-white border border-slate-300 text-slate-800 text-[13px] font-bold rounded-xl hover:bg-slate-50 flex items-center justify-center gap-1 whitespace-nowrap"
                >
                  <Lock className="w-3.5 h-3.5 shrink-0" />
                  로그인 후 전화
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  if (onRequestRfqWithBusiness && !selectedBusiness.isSample) {
                    onRequestRfqWithBusiness(selectedBusiness);
                  } else {
                    setActiveTab('quote');
                  }
                }}
                className="min-h-[46px] px-3.5 py-2.5 bg-orange-600 text-white text-sm font-bold rounded-xl hover:bg-orange-700 flex items-center justify-center gap-1.5 whitespace-nowrap"
              >
                <FileText className="w-4 h-4 shrink-0" />
                견적 요청
              </button>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              {onOpenMessage && !selectedBusiness.isSample && (
                <button
                  type="button"
                  onClick={() => onOpenMessage(selectedBusiness)}
                  className="min-h-[42px] px-3 py-2 bg-white border border-slate-300 text-slate-800 text-[13px] font-semibold rounded-xl hover:bg-slate-50 flex items-center justify-center gap-1 whitespace-nowrap"
                >
                  <MessageSquare className="w-3.5 h-3.5 shrink-0 text-slate-600" />
                  쪽지 보내기
                </button>
              )}
              {onAddBuddy &&
                !selectedBusiness.isSample &&
                (!currentUserId || selectedBusiness.ownerId !== currentUserId) && (
                  <button
                    type="button"
                    onClick={() => onAddBuddy(selectedBusiness)}
                    className={`min-h-[42px] px-3 py-2 text-[13px] font-semibold rounded-xl border flex items-center justify-center gap-1 whitespace-nowrap transition-colors ${
                      isBuddy
                        ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                        : 'bg-white border-slate-300 text-slate-800 hover:bg-slate-50'
                    }`}
                  >
                    {isBuddy ? (
                      <>
                        <UserCheck className="w-3.5 h-3.5 shrink-0" />
                        등록된 친구
                      </>
                    ) : (
                      <>
                        <UserPlus className="w-3.5 h-3.5 shrink-0" />
                        친구추가
                      </>
                    )}
                  </button>
                )}
              <a
                href={selectedKakaoNaviHref}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[42px] px-3 py-2 bg-white border border-slate-300 text-slate-800 text-[13px] font-semibold rounded-xl hover:bg-slate-50 flex items-center justify-center gap-1 whitespace-nowrap"
              >
                <Navigation className="w-3.5 h-3.5 shrink-0 text-slate-600" />
                카카오내비
              </a>
              <a
                href={selectedMapHref}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[42px] px-3 py-2 bg-white border border-slate-300 text-slate-800 text-[13px] font-semibold rounded-xl hover:bg-slate-50 flex items-center justify-center gap-1 whitespace-nowrap"
              >
                <ExternalLink className="w-3.5 h-3.5 shrink-0 text-slate-600" />
                구글지도
              </a>
              {onReportBusiness && !isSelfBusiness && !selectedBusiness.isSample && (
                <button
                  type="button"
                  onClick={() => {
                    if (!currentUserId) {
                      onRequireSignIn();
                      return;
                    }
                    setReportFeedback(null);
                    setReportModalOpen(true);
                  }}
                  className="min-h-[42px] px-3 py-2 bg-white border border-rose-300 text-rose-700 text-[13px] font-semibold rounded-xl hover:bg-rose-50 flex items-center justify-center gap-1 whitespace-nowrap"
                >
                  <Flag className="w-3.5 h-3.5 shrink-0" />
                  신고
                </button>
              )}
              <button
                type="button"
                onClick={onBackToDirectory}
                className="min-h-[42px] px-3 py-2 bg-white border border-slate-300 text-slate-800 text-[13px] font-semibold rounded-xl hover:bg-slate-50 flex items-center justify-center gap-1 whitespace-nowrap"
              >
                <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
                목록으로
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Business Report Modal */}
      {reportModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-slate-200 rounded-t-3xl sm:rounded-2xl max-w-md w-full p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0" />
                <h3 className="text-base font-bold text-slate-950">업체 신고하기</h3>
              </div>
              <button
                type="button"
                onClick={() => setReportModalOpen(false)}
                aria-label="닫기"
                className="p-2 rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleReportSubmit} className="space-y-3">
              <div className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
                신고 대상 사업장: <strong className="text-slate-900">{selectedBusiness.name}</strong>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  신고 사유 *
                </label>
                <select
                  value={reportReason}
                  onChange={(e) => setReportReason(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
                >
                  {REPORT_REASONS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  상세 내용 *
                </label>
                <textarea
                  rows={3}
                  required
                  maxLength={500}
                  value={reportDetails}
                  onChange={(e) => setReportDetails(e.target.value)}
                  placeholder="발생 일시 및 구체적인 상황을 입력해 주세요. 관리자 검토 화면으로 전달됩니다."
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-rose-600"
                />
              </div>
              {reportFeedback && (
                <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800">
                  {reportFeedback}
                </div>
              )}
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setReportModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50"
                >
                  취소
                </button>
                <button
                  type="submit"
                  disabled={reportSubmitting}
                  className="px-4 py-2 text-xs font-bold bg-rose-600 text-white rounded-lg hover:bg-rose-700 disabled:opacity-50"
                >
                  {reportSubmitting ? '접수 중...' : '신고 접수하기'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Business-Scoped Action Tabs (Unified Terminology) */}
      <div className="bg-white border border-slate-200 rounded-2xl p-1.5 grid grid-cols-2 sm:inline-flex sm:flex-wrap items-center gap-1.5 w-full sm:w-auto">
        <button
          type="button"
          onClick={() => setActiveTab('portfolio')}
          className={`min-h-[44px] px-3.5 sm:px-4 py-2 text-[14px] font-bold rounded-xl transition-colors whitespace-nowrap flex items-center justify-center gap-1.5 ${
            activeTab === 'portfolio'
              ? 'bg-blue-700 text-white'
              : 'text-slate-700 hover:text-slate-950 hover:bg-slate-100'
          }`}
        >
          <Camera className="w-4 h-4 shrink-0" />
          포트폴리오{bizPosts.length > 0 ? ` (${bizPosts.length})` : ''}
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('quote')}
          className={`min-h-[44px] px-3.5 sm:px-4 py-2 text-[14px] font-bold rounded-xl transition-colors whitespace-nowrap flex items-center justify-center gap-1.5 ${
            activeTab === 'quote'
              ? 'bg-orange-600 text-white'
              : 'text-slate-700 hover:text-slate-950 hover:bg-slate-100'
          }`}
        >
          <FileSpreadsheet className="w-4 h-4 shrink-0" />
          견적 요청
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('certificate')}
          className={`min-h-[44px] px-3.5 sm:px-4 py-2 text-[14px] font-bold rounded-xl transition-colors whitespace-nowrap flex items-center justify-center gap-1.5 ${
            activeTab === 'certificate'
              ? 'bg-blue-700 text-white'
              : 'text-slate-700 hover:text-slate-950 hover:bg-slate-100'
          }`}
        >
          <FileCheck2 className="w-4 h-4 shrink-0" />
          시험성적서
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('review')}
          className={`min-h-[44px] px-3.5 sm:px-4 py-2 text-[14px] font-bold rounded-xl transition-colors whitespace-nowrap flex items-center justify-center gap-1.5 ${
            activeTab === 'review'
              ? 'bg-blue-700 text-white'
              : 'text-slate-700 hover:text-slate-950 hover:bg-slate-100'
          }`}
        >
          <MessageSquareHeart className="w-4 h-4 shrink-0" />
          만족도·리뷰{bizReviews.length > 0 ? ` (${bizReviews.length})` : ''}
        </button>
      </div>

      {activeTab === 'portfolio' ? (
        <BusinessPortfolioPanel
          selectedBusiness={selectedBusiness}
          posts={bizPosts}
          currentUserId={currentUserId}
          onSavePost={onSavePost}
          onDeletePost={onDeletePost}
          onInquireFromPost={handleInquireFromPost}
          onRequireSignIn={onRequireSignIn}
        />
      ) : activeTab === 'quote' ? (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          <div className="xl:col-span-7 bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5">
            <div className="border-b border-slate-100 pb-4">
              <h3 className="text-[20px] font-bold text-slate-950 break-keep">
                견적 요청 작성 및 바로 발송
              </h3>
              <p className="text-[14px] text-slate-600 mt-1 break-keep">
                견적 품목을 입력한 뒤 미리보기로 확인하고 이메일 또는 팩스로 바로 보낼 수 있습니다.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div>
                <label className="block text-[13px] font-bold text-slate-800 mb-1.5">
                  발신 사업장명 *
                </label>
                <input
                  type="text"
                  required
                  maxLength={100}
                  value={senderCompany}
                  onChange={(e) => setSenderCompany(e.target.value)}
                  placeholder="예: 대한정밀"
                  className="w-full min-h-[44px] px-3.5 py-2 text-[15px] text-slate-900 bg-white border border-slate-300 rounded-xl placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
              <div>
                <label className="block text-[13px] font-bold text-slate-800 mb-1.5">
                  받는 거래처명 *
                </label>
                <input
                  type="text"
                  required
                  maxLength={100}
                  value={quoteRecipientCompany}
                  onChange={(e) => setQuoteRecipientCompany(e.target.value)}
                  placeholder="예: 시화정공"
                  className="w-full min-h-[44px] px-3.5 py-2 text-[15px] text-slate-900 bg-white border border-slate-300 rounded-xl placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
              <div>
                <label className="block text-[13px] font-bold text-slate-800 mb-1.5">
                  납기 희망일
                </label>
                <input
                  type="date"
                  value={deliveryDate}
                  onChange={(e) => setDeliveryDate(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2 text-[15px] text-slate-900 bg-white border border-slate-300 rounded-xl font-mono-num focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[14px] font-bold text-slate-900">견적 품목 내역 (최대 20건)</span>
                <button
                  type="button"
                  onClick={addItemRow}
                  className="min-h-[40px] px-3 py-1.5 text-[13px] font-bold text-blue-700 border border-slate-300 rounded-xl hover:bg-slate-50 flex items-center gap-1"
                >
                  <Plus className="w-4 h-4" />
                  품목 추가
                </button>
              </div>
              <div className="space-y-2.5">
                {items.map((row, idx) => (
                  <div
                    key={idx}
                    className="grid grid-cols-12 gap-2 items-center bg-white border border-slate-200 rounded-xl p-3"
                  >
                    <input
                      type="text"
                      placeholder="품명 *"
                      value={row.itemName}
                      onChange={(e) => updateItem(idx, { itemName: e.target.value })}
                      className="col-span-12 sm:col-span-3 min-h-[42px] px-3 py-2 text-[14px] text-slate-900 bg-white border border-slate-300 rounded-lg placeholder:text-slate-600"
                    />
                    <input
                      type="text"
                      placeholder="규격"
                      value={row.spec}
                      onChange={(e) => updateItem(idx, { spec: e.target.value })}
                      className="col-span-6 sm:col-span-2 min-h-[42px] px-3 py-2 text-[14px] text-slate-900 bg-white border border-slate-300 rounded-lg placeholder:text-slate-600"
                    />
                    <input
                      type="text"
                      placeholder="재질/브랜드"
                      value={row.material}
                      onChange={(e) => updateItem(idx, { material: e.target.value })}
                      className="col-span-6 sm:col-span-2 min-h-[42px] px-3 py-2 text-[14px] text-slate-900 bg-white border border-slate-300 rounded-lg placeholder:text-slate-600"
                    />
                    <input
                      type="number"
                      min={1}
                      placeholder="수량"
                      value={row.quantity}
                      onChange={(e) => updateItem(idx, { quantity: Number(e.target.value) })}
                      className="col-span-4 sm:col-span-2 min-h-[42px] px-3 py-2 text-[14px] text-slate-900 bg-white border border-slate-300 rounded-lg font-mono-num text-right placeholder:text-slate-600"
                    />
                    <input
                      type="number"
                      min={0}
                      step={100}
                      placeholder="단가"
                      value={row.unitPrice}
                      onChange={(e) => updateItem(idx, { unitPrice: Number(e.target.value) })}
                      className="col-span-6 sm:col-span-2 min-h-[42px] px-3 py-2 text-[14px] text-slate-900 bg-white border border-slate-300 rounded-lg font-mono-num text-right placeholder:text-slate-600"
                    />
                    <button
                      type="button"
                      onClick={() => removeItemRow(idx)}
                      disabled={items.length <= 1}
                      aria-label="품목 삭제"
                      className="col-span-2 sm:col-span-1 min-h-[42px] p-2 text-slate-600 hover:text-red-700 disabled:opacity-30 flex justify-center items-center"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-[13px] font-bold text-slate-800 mb-1.5">
                특기사항 및 납품 조건
              </label>
              <input
                type="text"
                maxLength={500}
                value={quoteNotes}
                onChange={(e) => setQuoteNotes(e.target.value)}
                placeholder="예: 매장 방문 수령 또는 1톤 용달 직납 요청"
                className="w-full min-h-[44px] px-3.5 py-2 text-[15px] text-slate-900 bg-white border border-slate-300 rounded-xl placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            {/* Security Provenance Watermark, Visibility Scope & Site-Only Machining Drawing */}
            <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-[14px] font-bold text-slate-950">
                  <ShieldCheck className="w-4 h-4 text-blue-700 shrink-0" />
                  출처 워터마크 · 공개 범위 · 가공도면 보안
                </div>
                <span className="text-[13px] font-bold text-blue-700">무단배포 방지</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[13px] font-bold text-slate-800 mb-1">
                    공개 범위 *
                  </label>
                  <select
                    value={quoteVisibilityScope}
                    onChange={(e) =>
                      setQuoteVisibilityScope(e.target.value as QuoteVisibilityScope)
                    }
                    className="w-full min-h-[44px] px-3 py-2 text-[14px] text-slate-900 bg-white border border-slate-300 rounded-xl font-medium focus:outline-none focus:ring-2 focus:ring-blue-600"
                  >
                    {(Object.keys(VISIBILITY_SCOPE_LABELS) as QuoteVisibilityScope[]).map(
                      (scopeKey) => (
                        <option key={scopeKey} value={scopeKey}>
                          {VISIBILITY_SCOPE_LABELS[scopeKey]}
                        </option>
                      )
                    )}
                  </select>
                </div>

                <div>
                  <label className="block text-[13px] font-bold text-slate-800 mb-1">
                    출처 워터마크 문구 (선택)
                  </label>
                  <input
                    type="text"
                    maxLength={160}
                    value={customWatermark}
                    onChange={(e) => setCustomWatermark(e.target.value)}
                    placeholder="미입력 시 자동 생성"
                    className="w-full min-h-[44px] px-3 py-2 text-[14px] text-slate-900 bg-white border border-slate-300 rounded-xl placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
              </div>

              <label className="flex items-start gap-2.5 p-3 bg-white border border-slate-200 rounded-xl cursor-pointer">
                <input
                  type="checkbox"
                  checked={preventRedistribution}
                  onChange={(e) => setPreventRedistribution(e.target.checked)}
                  className="w-4 h-4 mt-1 rounded border-slate-400 text-blue-700 shrink-0"
                />
                <div className="text-[13px] leading-relaxed break-keep">
                  <div className="font-bold text-slate-950 flex items-center gap-1">
                    <Lock className="w-3.5 h-3.5 text-blue-700" />
                    무단배포 금지 및 사이트 내 보안 열람 강제
                  </div>
                  <p className="text-[13px] text-slate-600 mt-0.5">
                    수신자의 외부 저장·우클릭·복사·인쇄를 차단하고 출처 워터마크를 각인합니다.
                  </p>
                </div>
              </label>

              {/* In-site-only Machining Drawing Upload */}
              <div className="bg-white border border-dashed border-slate-300 rounded-xl p-3.5 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-[14px] font-bold text-slate-950">
                      가공도면 첨부 (사이트 내 전용 열람)
                    </div>
                    <p className="text-[13px] text-slate-600 break-keep mt-0.5">
                      첨부 도면은 워터마크 보안 뷰어에서만 열람할 수 있습니다.
                    </p>
                  </div>
                  <label className="min-h-[42px] px-3.5 py-2 text-[13px] font-bold bg-white text-slate-900 border border-slate-300 rounded-xl hover:bg-slate-50 cursor-pointer inline-flex items-center gap-1.5 shrink-0">
                    <Upload className="w-4 h-4" />
                    {drawingUploading ? '도면 처리 중...' : '도면 이미지 첨부'}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        setDrawingUploading(true);
                        try {
                          const dataUrl = await compressImageFileToDataUrl(file, {
                            maxWidth: 1280,
                            maxHeight: 960,
                            maxChars: 310000,
                          });
                          setDrawingFileName(file.name.slice(0, 120));
                          setDrawingImageUrl(dataUrl);
                          setQuoteFeedback(null);
                        } catch (err) {
                          setQuoteFeedback({
                            tone: 'error',
                            message:
                              err instanceof Error ? err.message : '도면 업로드 중 오류가 발생했습니다.',
                          });
                        } finally {
                          setDrawingUploading(false);
                          e.target.value = '';
                        }
                      }}
                    />
                  </label>
                </div>

                {drawingImageUrl && (
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 text-[13px]">
                    <span className="font-bold text-emerald-700 truncate">
                      보안 도면 첨부됨: {drawingFileName} (외부 다운로드 불가)
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setDrawingFileName('');
                        setDrawingImageUrl('');
                      }}
                      className="text-rose-700 hover:underline font-bold shrink-0"
                    >
                      도면 제거
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Totals Summary */}
            <div className="bg-slate-900 text-white rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-0.5 text-[13px] text-slate-200 font-mono-num">
                <div>공급가액: ₩{supplyAmount.toLocaleString('ko-KR')}</div>
                <div>부가세(10%): ₩{vatAmount.toLocaleString('ko-KR')}</div>
              </div>
              <div className="text-right">
                <div className="text-[13px] text-slate-300">총 견적 합계 (VAT 포함)</div>
                <div className="text-xl font-bold font-mono-num">
                  ₩{totalAmount.toLocaleString('ko-KR')} 원
                </div>
              </div>
            </div>

            {/* Direct Email & Fax Dispatch Section */}
            <div className="border-t border-slate-200 pt-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="text-[16px] font-bold text-slate-950">
                    작성 후 바로 보내기 (이메일 · 팩스)
                  </h4>
                  <p className="text-[13px] text-slate-600 mt-0.5 break-keep">
                    파일을 저장해 다시 첨부할 필요 없이, 받는 거래처를 고르거나 직접 입력해 바로 발송을 요청합니다.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setPreviewMode('quote')}
                  className="min-h-[44px] px-4 py-2 text-[14px] font-bold bg-white border border-slate-300 text-slate-900 rounded-xl hover:bg-slate-50 inline-flex items-center gap-1.5 shrink-0"
                >
                  <Eye className="w-4 h-4" />
                  미리보기
                </button>
              </div>

              {/* Honest Integration Notice */}
              <div className="border border-amber-300 rounded-xl p-3.5 bg-white flex items-start gap-2.5">
                <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
                <div className="text-[13px] text-slate-800 leading-relaxed break-keep">
                  <strong className="text-slate-950">외부 메일·팩스 자동 발송 서비스 연결 예정</strong> —
                  현재는 발송 버튼을 누르면 실제 전송 대신 발송 요청과 미연동 사유가 아래 발송 이력에 기록됩니다.
                </div>
              </div>

              {/* Registered Business Picker */}
              <div>
                <label className="block text-[13px] font-bold text-slate-800 mb-1.5">
                  등록된 거래처 선택 (이메일·팩스 자동 입력)
                </label>
                <select
                  value={quoteRecipientBizId}
                  onChange={(e) => handleSelectQuoteRecipient(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2 text-[15px] text-slate-900 bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-600"
                >
                  <option value="">직접 입력</option>
                  {recipientBusinessOptions.map((biz) => (
                    <option key={biz.id} value={biz.id}>
                      {biz.name} ({biz.region || '시화유통상가'}
                      {biz.email ? ` · ${biz.email}` : ''}
                      {biz.fax ? ` · FAX ${biz.fax}` : ''})
                    </option>
                  ))}
                </select>
              </div>

              {/* Email Direct Row */}
              <div className="space-y-1.5">
                <label className="block text-[13px] font-bold text-slate-800">
                  받는 사람 이메일
                </label>
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                  <input
                    type="email"
                    maxLength={160}
                    value={quoteEmail}
                    onChange={(e) => setQuoteEmail(e.target.value)}
                    placeholder="예: sales@company.co.kr"
                    className="flex-1 min-w-0 min-h-[46px] px-3.5 py-2 text-[15px] text-slate-900 bg-white border border-slate-300 rounded-xl font-mono-num placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                  <button
                    type="button"
                    disabled={quoteSaving}
                    onClick={() => void handleDirectQuoteDispatch('email')}
                    className="min-h-[46px] px-5 py-2.5 text-[14px] font-bold bg-blue-700 text-white rounded-xl hover:bg-blue-800 disabled:opacity-50 inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <Send className="w-4 h-4" />
                    {quoteSaving ? '처리 중...' : '메일로 바로 보내기'}
                  </button>
                </div>
              </div>

              {/* Fax Direct Row */}
              <div className="space-y-1.5">
                <label className="block text-[13px] font-bold text-slate-800">
                  받는 팩스 번호
                </label>
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                  <input
                    type="tel"
                    maxLength={30}
                    value={quoteFaxNumber}
                    onChange={(e) => setQuoteFaxNumber(e.target.value)}
                    placeholder="예: 031-000-0001"
                    className="flex-1 min-w-0 min-h-[46px] px-3.5 py-2 text-[15px] text-slate-900 bg-white border border-slate-300 rounded-xl font-mono-num placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                  <button
                    type="button"
                    disabled={quoteSaving}
                    onClick={() => void handleDirectQuoteDispatch('fax')}
                    className="min-h-[46px] px-5 py-2.5 text-[14px] font-bold bg-white border border-slate-900 text-slate-950 rounded-xl hover:bg-slate-50 disabled:opacity-50 inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <Printer className="w-4 h-4" />
                    {quoteSaving ? '처리 중...' : '팩스로 바로 보내기'}
                  </button>
                </div>
              </div>

              {quoteFeedback && (
                <div
                  className={`p-3.5 rounded-xl border text-[14px] leading-relaxed break-keep ${
                    quoteFeedback.tone === 'error'
                      ? 'bg-white border-rose-300 text-rose-800 font-semibold'
                      : quoteFeedback.tone === 'warning'
                      ? 'bg-white border-amber-400 text-slate-900 font-medium'
                      : 'bg-white border-blue-300 text-slate-900 font-medium'
                  }`}
                >
                  {quoteFeedback.message}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() =>
                    downloadQuotePdf({
                      senderCompany: senderCompany || '발신 사업장',
                      senderPhone,
                      recipientCompany: quoteRecipientCompany || selectedBusiness.name,
                      recipientEmail: quoteEmail || selectedBusiness.email || '',
                      recipientFax: quoteFaxNumber || selectedBusiness.fax || '',
                      deliveryMethod: 'email_pdf',
                      deliveryDate,
                      notes: quoteNotes,
                      watermarkText:
                        customWatermark.trim() ||
                        `공단브릿지 출처 · ${senderCompany || '발신 사업장'} → ${
                          quoteRecipientCompany || selectedBusiness.name
                        } · 무단배포금지`,
                      visibilityScope: quoteVisibilityScope,
                      preventRedistribution,
                      drawingFileName,
                      drawingImageUrl,
                      items,
                      supplyAmount,
                      vatAmount,
                      totalAmount,
                      status: 'reviewing',
                    })
                  }
                  className="min-h-[44px] px-4 py-2 text-[13px] font-bold bg-white border border-slate-300 text-slate-800 rounded-xl hover:bg-slate-50 inline-flex items-center justify-center gap-1.5"
                >
                  <Download className="w-4 h-4" />
                  보관용 PDF 저장
                </button>
              </div>
            </div>
          </div>

          {/* Right Column: Quote Dispatch History + Saved Quote Archive */}
          <div className="xl:col-span-5 space-y-5">
            {/* Direct Dispatch History */}
            <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <h3 className="text-[18px] font-bold text-slate-950">견적서 발송 이력</h3>
                  <p className="text-[13px] text-slate-600 mt-0.5">
                    받는 사람 · 발송 시각 · 성공/실패 여부 · 다시 보내기
                  </p>
                </div>
                {quoteDispatches.length > 0 && (
                  <span className="text-[13px] font-bold text-slate-700 font-mono-num">
                    {quoteDispatches.length}건
                  </span>
                )}
              </div>

              {quoteDispatches.length === 0 ? (
                <div className="py-6 px-4 text-center border border-dashed border-slate-300 rounded-xl space-y-1">
                  <p className="text-[14px] font-bold text-slate-800">
                    아직 견적서 발송 이력이 없습니다.
                  </p>
                  <p className="text-[13px] text-slate-600">
                    이메일 또는 팩스로 바로 보내기를 실행하면 발송 기록이 여기에 표시됩니다.
                  </p>
                </div>
              ) : (
                <div className="space-y-3 max-h-[380px] overflow-y-auto pr-1">
                  {quoteDispatches.map((log) => (
                    <div
                      key={log.id}
                      className="border border-slate-200 rounded-xl p-4 space-y-2 bg-white"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5 text-[13px] font-bold">
                            <span className="text-slate-950">{log.recipientCompany}</span>
                            <span className="text-slate-600 font-normal">
                              ({log.channel === 'email' ? '이메일' : '팩스'})
                            </span>
                          </div>
                          <div className="text-[14px] font-mono-num font-semibold text-slate-800 break-all mt-0.5">
                            {log.recipientTarget}
                          </div>
                        </div>
                        <span
                          className={`px-2.5 py-1 rounded-lg text-[13px] font-bold shrink-0 ${
                            log.status === 'sent'
                              ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
                              : 'bg-rose-50 border border-rose-200 text-rose-800'
                          }`}
                        >
                          {log.status === 'sent' ? '발송 성공' : '발송 실패 · 연결 예정'}
                        </span>
                      </div>

                      {log.summaryText && (
                        <p className="text-[13px] text-slate-700 break-keep">{log.summaryText}</p>
                      )}

                      {log.failureReason && log.status !== 'sent' && (
                        <p className="text-[13px] font-semibold text-rose-700 break-keep">
                          사유: {log.failureReason}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                        <span className="text-[13px] text-slate-600 font-mono-num inline-flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5" />
                          {formatKoreanDateTime(log.dispatchedAtIso)}
                        </span>
                        <button
                          type="button"
                          disabled={resendingId === log.id}
                          onClick={() => void handleResendDispatch(log)}
                          className="min-h-[40px] px-3.5 py-1.5 text-[13px] font-bold bg-white border border-slate-300 text-slate-900 rounded-lg hover:bg-slate-50 disabled:opacity-50 inline-flex items-center gap-1.5"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          {resendingId === log.id ? '재시도 중...' : '다시 보내기'}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Saved Quotes Archive */}
            <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="text-[16px] font-bold text-slate-950">보관된 견적서</h3>
                {quotes.length > 0 && (
                  <span className="text-[13px] text-slate-600 font-mono-num">{quotes.length}건</span>
                )}
              </div>

              {!currentUserId ? (
                <div className="py-6 text-center space-y-3">
                  <p className="text-[14px] text-slate-700 break-keep">
                    로그인하면 작성한 견적서와 발송 이력이 계정에 보관됩니다.
                  </p>
                  <button
                    type="button"
                    onClick={onRequireSignIn}
                    className="min-h-[44px] px-4 py-2 bg-white border border-slate-300 text-slate-900 text-[14px] font-bold rounded-xl hover:bg-slate-50"
                  >
                    로그인하고 이력 보관
                  </button>
                </div>
              ) : quotes.length === 0 ? (
                <div className="py-6 text-center text-[14px] text-slate-600">
                  보관된 견적서가 아직 없습니다.
                </div>
              ) : (
                <div className="space-y-3 max-h-[360px] overflow-y-auto pr-1">
                  {quotes.map((q) => (
                    <div
                      key={q.id}
                      className="border border-slate-200 rounded-xl p-4 space-y-2.5 bg-white"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-[15px] font-bold text-slate-950 break-keep">
                            {q.recipientCompany}
                          </div>
                          <div className="text-[13px] text-slate-600">
                            품목 {q.items.length}건 · 납기 {q.deliveryDate || '협의'} ·{' '}
                            {VISIBILITY_SCOPE_SHORT[q.visibilityScope || 'designated_only']}
                            {q.drawingImageUrl ? ' · 보안도면 첨부' : ''}
                          </div>
                        </div>
                        <span className="text-[15px] font-bold font-mono-num text-blue-700 shrink-0">
                          ₩{q.totalAmount.toLocaleString('ko-KR')}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                        <span className="text-[13px] font-bold text-slate-700 inline-flex items-center gap-1">
                          <CheckCircle2 className="w-4 h-4 text-blue-700 shrink-0" />
                          {q.status === 'accepted'
                            ? '수주확정'
                            : q.status === 'fax_queued'
                            ? '팩스 요청됨'
                            : '견적 보관'}
                        </span>

                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setViewingQuote(q)}
                            className="min-h-[38px] px-3 py-1.5 text-[13px] font-bold border border-slate-300 bg-white text-slate-900 rounded-lg hover:bg-slate-50 inline-flex items-center gap-1"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            {q.drawingImageUrl ? '보안 도면' : '상세'}
                          </button>
                          {q.status !== 'accepted' && (
                            <button
                              type="button"
                              onClick={() =>
                                void onUpdateQuoteStatus(
                                  q.id,
                                  q.status === 'reviewing' ? 'accepted' : 'reviewing'
                                )
                              }
                              className="min-h-[38px] px-3 py-1.5 text-[13px] font-bold border border-slate-300 bg-white rounded-lg hover:bg-slate-50 text-slate-800"
                            >
                              {q.status === 'reviewing' ? '수주확정' : '검토중'}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => downloadQuotePdf(q)}
                            className="min-h-[38px] px-3 py-1.5 text-[13px] font-bold border border-slate-300 bg-white text-slate-900 rounded-lg hover:bg-slate-50 flex items-center gap-1"
                          >
                            <Download className="w-3.5 h-3.5" />
                            PDF
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <SecureDrawingViewer
            quote={viewingQuote}
            viewerLabel={currentUserName || senderCompany || '로그인 사업자'}
            isOwner={Boolean(currentUserId && viewingQuote?.ownerId === currentUserId)}
            onClose={() => setViewingQuote(null)}
            onDownloadPdf={(q) => downloadQuotePdf(q)}
          />
        </div>
      ) : activeTab === 'certificate' ? (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          <div className="xl:col-span-7 bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5">
            <div className="border-b border-slate-100 pb-4">
              <h3 className="text-[20px] font-bold text-slate-950 break-keep">
                시험성적서 작성 및 바로 발송
              </h3>
              <p className="text-[14px] text-slate-600 mt-1 break-keep">
                시험성적서 항목을 입력한 뒤 미리보기로 확인하고 이메일 또는 팩스로 바로 보낼 수 있습니다.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[13px] font-bold text-slate-800 mb-1.5">
                  성적서 번호 *
                </label>
                <input
                  type="text"
                  required
                  maxLength={60}
                  value={certNumber}
                  onChange={(e) => setCertNumber(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2 text-[15px] text-slate-900 bg-white border border-slate-300 rounded-xl font-mono-num focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
              <div>
                <label className="block text-[13px] font-bold text-slate-800 mb-1.5">
                  발행 사업장
                </label>
                <input
                  type="text"
                  value={senderCompany}
                  onChange={(e) => setSenderCompany(e.target.value)}
                  placeholder="발행 업체명"
                  className="w-full min-h-[44px] px-3.5 py-2 text-[15px] text-slate-900 bg-white border border-slate-300 rounded-xl placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[13px] font-bold text-slate-800 mb-1.5">
                  받는 거래처명 *
                </label>
                <input
                  type="text"
                  required
                  maxLength={100}
                  value={certRecipient}
                  onChange={(e) => setCertRecipient(e.target.value)}
                  placeholder="예: 한국정밀"
                  className="w-full min-h-[44px] px-3.5 py-2 text-[15px] text-slate-900 bg-white border border-slate-300 rounded-xl placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
              <div>
                <label className="block text-[13px] font-bold text-slate-800 mb-1.5">
                  품명 / 부품명 *
                </label>
                <input
                  type="text"
                  required
                  maxLength={120}
                  value={certItemName}
                  onChange={(e) => setCertItemName(e.target.value)}
                  placeholder="예: 정밀 샤프트"
                  className="w-full min-h-[44px] px-3.5 py-2 text-[15px] text-slate-900 bg-white border border-slate-300 rounded-xl placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-[13px] font-bold text-slate-800 mb-1.5">
                  재질 및 규격 *
                </label>
                <input
                  type="text"
                  required
                  maxLength={80}
                  value={materialSpec}
                  onChange={(e) => setMaterialSpec(e.target.value)}
                  placeholder="예: SUS304"
                  className="w-full min-h-[44px] px-3.5 py-2 text-[15px] text-slate-900 bg-white border border-slate-300 rounded-xl placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
              <div>
                <label className="block text-[13px] font-bold text-slate-800 mb-1.5">
                  LOT 번호 *
                </label>
                <input
                  type="text"
                  required
                  maxLength={60}
                  value={lotNumber}
                  onChange={(e) => setLotNumber(e.target.value)}
                  placeholder="예: LOT-2612-A04"
                  className="w-full min-h-[44px] px-3.5 py-2 text-[15px] text-slate-900 bg-white border border-slate-300 rounded-xl font-mono-num placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
              <div>
                <label className="block text-[13px] font-bold text-slate-800 mb-1.5">
                  수량 / 최종 판정
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    maxLength={40}
                    value={certQuantity}
                    onChange={(e) => setCertQuantity(e.target.value)}
                    placeholder="50 EA"
                    className="w-1/2 min-h-[44px] px-3 py-2 text-[15px] text-slate-900 bg-white border border-slate-300 rounded-xl font-mono-num placeholder:text-slate-600"
                  />
                  <select
                    value={judgment}
                    onChange={(e) => setJudgment(e.target.value as '합격' | '조건부합격')}
                    className="w-1/2 min-h-[44px] px-2.5 py-2 text-[15px] text-slate-900 border border-slate-300 rounded-xl bg-white"
                  >
                    <option value="합격">합격</option>
                    <option value="조건부합격">조건부합격</option>
                  </select>
                </div>
              </div>
            </div>

            <div>
              <label className="block text-[13px] font-bold text-slate-800 mb-1.5">
                검사 소견 및 특기사항
              </label>
              <textarea
                rows={2}
                maxLength={300}
                value={inspectionSummary}
                onChange={(e) => setInspectionSummary(e.target.value)}
                placeholder="검사 결과 및 특기사항을 입력해 주세요."
                className="w-full px-3.5 py-2.5 text-[15px] text-slate-900 bg-white border border-slate-300 rounded-xl placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            {/* Direct Email & Fax Dispatch Section for Certificate */}
            <div className="border-t border-slate-200 pt-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="text-[16px] font-bold text-slate-950">
                    작성 후 바로 보내기 (이메일 · 팩스)
                  </h4>
                  <p className="text-[13px] text-slate-600 mt-0.5 break-keep">
                    성적서 내용을 미리 확인한 뒤 거래처 이메일이나 팩스 번호로 바로 발송을 요청합니다.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setPreviewMode('certificate')}
                  className="min-h-[44px] px-4 py-2 text-[14px] font-bold bg-white border border-slate-300 text-slate-900 rounded-xl hover:bg-slate-50 inline-flex items-center gap-1.5 shrink-0"
                >
                  <Eye className="w-4 h-4" />
                  미리보기
                </button>
              </div>

              <div className="border border-amber-300 rounded-xl p-3.5 bg-white flex items-start gap-2.5">
                <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
                <div className="text-[13px] text-slate-800 leading-relaxed break-keep">
                  <strong className="text-slate-950">외부 메일·팩스 자동 발송 서비스 연결 예정</strong> —
                  현재는 발송 버튼을 누르면 실제 전송 대신 발송 요청과 미연동 사유가 발송 이력에 기록됩니다.
                </div>
              </div>

              <div>
                <label className="block text-[13px] font-bold text-slate-800 mb-1.5">
                  등록된 거래처 선택 (이메일·팩스 자동 입력)
                </label>
                <select
                  value={certRecipientBizId}
                  onChange={(e) => handleSelectCertRecipient(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2 text-[15px] text-slate-900 bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-600"
                >
                  <option value="">직접 입력</option>
                  {recipientBusinessOptions.map((biz) => (
                    <option key={biz.id} value={biz.id}>
                      {biz.name} ({biz.region || '시화유통상가'}
                      {biz.email ? ` · ${biz.email}` : ''}
                      {biz.fax ? ` · FAX ${biz.fax}` : ''})
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="block text-[13px] font-bold text-slate-800">
                  받는 사람 이메일
                </label>
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                  <input
                    type="email"
                    maxLength={160}
                    value={certEmail}
                    onChange={(e) => setCertEmail(e.target.value)}
                    placeholder="예: quality@company.co.kr"
                    className="flex-1 min-w-0 min-h-[46px] px-3.5 py-2 text-[15px] text-slate-900 bg-white border border-slate-300 rounded-xl font-mono-num placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                  <button
                    type="button"
                    disabled={certSaving}
                    onClick={() => void handleDirectCertDispatch('email')}
                    className="min-h-[46px] px-5 py-2.5 text-[14px] font-bold bg-blue-700 text-white rounded-xl hover:bg-blue-800 disabled:opacity-50 inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <Send className="w-4 h-4" />
                    {certSaving ? '처리 중...' : '메일로 바로 보내기'}
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-[13px] font-bold text-slate-800">
                  받는 팩스 번호
                </label>
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                  <input
                    type="tel"
                    maxLength={30}
                    value={certFaxNumber}
                    onChange={(e) => setCertFaxNumber(e.target.value)}
                    placeholder="예: 031-000-0001"
                    className="flex-1 min-w-0 min-h-[46px] px-3.5 py-2 text-[15px] text-slate-900 bg-white border border-slate-300 rounded-xl font-mono-num placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                  <button
                    type="button"
                    disabled={certSaving}
                    onClick={() => void handleDirectCertDispatch('fax')}
                    className="min-h-[46px] px-5 py-2.5 text-[14px] font-bold bg-white border border-slate-900 text-slate-950 rounded-xl hover:bg-slate-50 disabled:opacity-50 inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <Printer className="w-4 h-4" />
                    {certSaving ? '처리 중...' : '팩스로 바로 보내기'}
                  </button>
                </div>
              </div>

              {certFeedback && (
                <div
                  className={`p-3.5 rounded-xl border text-[14px] leading-relaxed break-keep ${
                    certFeedback.tone === 'error'
                      ? 'bg-white border-rose-300 text-rose-800 font-semibold'
                      : certFeedback.tone === 'warning'
                      ? 'bg-white border-amber-400 text-slate-900 font-medium'
                      : 'bg-white border-blue-300 text-slate-900 font-medium'
                  }`}
                >
                  {certFeedback.message}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() =>
                    downloadCertificatePdf({
                      certNumber,
                      issuerCompany: senderCompany || selectedBusiness.name,
                      recipientCompany: certRecipient || selectedBusiness.name,
                      itemName: certItemName,
                      materialSpec,
                      lotNumber,
                      quantity: certQuantity,
                      deliveryMethod: 'email_pdf',
                      recipientEmail: certEmail,
                      faxNumber: certFaxNumber,
                      inspectionSummary,
                      judgment,
                      status: 'issued',
                    })
                  }
                  className="min-h-[44px] px-4 py-2 text-[13px] font-bold bg-white border border-slate-300 text-slate-800 rounded-xl hover:bg-slate-50 inline-flex items-center justify-center gap-1.5"
                >
                  <Download className="w-4 h-4" />
                  보관용 PDF 저장
                </button>
              </div>
            </div>
          </div>

          {/* Right Column: Certificate Dispatch History + Saved Certificates */}
          <div className="xl:col-span-5 space-y-5">
            <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <h3 className="text-[18px] font-bold text-slate-950">시험성적서 발송 이력</h3>
                  <p className="text-[13px] text-slate-600 mt-0.5">
                    받는 사람 · 발송 시각 · 성공/실패 여부 · 다시 보내기
                  </p>
                </div>
                {certDispatches.length > 0 && (
                  <span className="text-[13px] font-bold text-slate-700 font-mono-num">
                    {certDispatches.length}건
                  </span>
                )}
              </div>

              {certDispatches.length === 0 ? (
                <div className="py-6 px-4 text-center border border-dashed border-slate-300 rounded-xl space-y-1">
                  <p className="text-[14px] font-bold text-slate-800">
                    아직 성적서 발송 이력이 없습니다.
                  </p>
                  <p className="text-[13px] text-slate-600">
                    이메일 또는 팩스로 바로 보내기를 실행하면 발송 기록이 여기에 표시됩니다.
                  </p>
                </div>
              ) : (
                <div className="space-y-3 max-h-[380px] overflow-y-auto pr-1">
                  {certDispatches.map((log) => (
                    <div
                      key={log.id}
                      className="border border-slate-200 rounded-xl p-4 space-y-2 bg-white"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5 text-[13px] font-bold">
                            <span className="text-slate-950">{log.recipientCompany}</span>
                            <span className="text-slate-600 font-normal">
                              ({log.channel === 'email' ? '이메일' : '팩스'})
                            </span>
                          </div>
                          <div className="text-[14px] font-mono-num font-semibold text-slate-800 break-all mt-0.5">
                            {log.recipientTarget}
                          </div>
                        </div>
                        <span
                          className={`px-2.5 py-1 rounded-lg text-[13px] font-bold shrink-0 ${
                            log.status === 'sent'
                              ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
                              : 'bg-rose-50 border border-rose-200 text-rose-800'
                          }`}
                        >
                          {log.status === 'sent' ? '발송 성공' : '발송 실패 · 연결 예정'}
                        </span>
                      </div>

                      {log.summaryText && (
                        <p className="text-[13px] text-slate-700 break-keep">{log.summaryText}</p>
                      )}

                      {log.failureReason && log.status !== 'sent' && (
                        <p className="text-[13px] font-semibold text-rose-700 break-keep">
                          사유: {log.failureReason}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                        <span className="text-[13px] text-slate-600 font-mono-num inline-flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5" />
                          {formatKoreanDateTime(log.dispatchedAtIso)}
                        </span>
                        <button
                          type="button"
                          disabled={resendingId === log.id}
                          onClick={() => void handleResendDispatch(log)}
                          className="min-h-[40px] px-3.5 py-1.5 text-[13px] font-bold bg-white border border-slate-300 text-slate-900 rounded-lg hover:bg-slate-50 disabled:opacity-50 inline-flex items-center gap-1.5"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          {resendingId === log.id ? '재시도 중...' : '다시 보내기'}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Saved Certificates Archive */}
            <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="text-[16px] font-bold text-slate-950">보관된 시험성적서</h3>
                {certificates.length > 0 && (
                  <span className="text-[13px] text-slate-600 font-mono-num">
                    {certificates.length}건
                  </span>
                )}
              </div>

              {!currentUserId ? (
                <div className="py-6 text-center space-y-3">
                  <p className="text-[14px] text-slate-700 break-keep">
                    로그인하면 작성한 시험성적서와 발송 이력이 계정에 보관됩니다.
                  </p>
                  <button
                    type="button"
                    onClick={onRequireSignIn}
                    className="min-h-[44px] px-4 py-2 bg-white border border-slate-300 text-slate-900 text-[14px] font-bold rounded-xl hover:bg-slate-50"
                  >
                    로그인하고 이력 보관
                  </button>
                </div>
              ) : certificates.length === 0 ? (
                <div className="py-6 text-center text-[14px] text-slate-600">
                  보관된 시험성적서가 아직 없습니다.
                </div>
              ) : (
                <div className="space-y-3 max-h-[360px] overflow-y-auto pr-1">
                  {certificates.map((c) => (
                    <div
                      key={c.id}
                      className="border border-slate-200 rounded-xl p-4 space-y-2.5 bg-white"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-[13px] text-slate-600 font-mono-num">
                            {c.certNumber} · {c.lotNumber}
                          </div>
                          <div className="text-[15px] font-bold text-slate-950 mt-0.5">
                            {c.itemName} ({c.materialSpec})
                          </div>
                          <div className="text-[13px] text-slate-700 mt-0.5">
                            {c.issuerCompany} → {c.recipientCompany}
                          </div>
                        </div>
                        <span className="text-[13px] font-bold text-emerald-700 shrink-0">
                          {c.judgment}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                        <span className="text-[13px] font-bold text-slate-700">
                          {c.deliveryMethod === 'fax'
                            ? c.status === 'fax_sent'
                              ? `팩스 완료 (${c.faxNumber})`
                              : `팩스 요청 (${c.faxNumber})`
                            : c.recipientEmail
                            ? `이메일 (${c.recipientEmail})`
                            : '보관됨'}
                        </span>

                        <div className="flex items-center gap-1.5">
                          {c.deliveryMethod === 'fax' && c.status === 'fax_queued' && (
                            <button
                              type="button"
                              onClick={() => void onMarkFaxSent(c.id)}
                              className="min-h-[38px] px-3 py-1.5 text-[13px] font-bold border border-slate-300 bg-white rounded-lg hover:bg-slate-50 text-slate-800"
                            >
                              전송 확인
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => downloadCertificatePdf(c)}
                            className="min-h-[38px] px-3 py-1.5 text-[13px] font-bold border border-slate-300 bg-white text-slate-900 rounded-lg hover:bg-slate-50 flex items-center gap-1"
                          >
                            <Download className="w-3.5 h-3.5" />
                            PDF
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      ) : (
        /* Trade Level, Satisfaction Temperature & Review Workspace */
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          <div className="xl:col-span-6 space-y-5">
            {/* Trust Summary Card */}
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
                <div>
                  <div className="text-xs font-semibold text-slate-500">거래 신뢰 지표</div>
                  <h3 className="text-lg font-bold text-slate-900 mt-0.5">{trust.levelLabel}</h3>
                </div>
                <div className="text-right">
                  <div className="text-xs text-slate-500">거래 만족 온도</div>
                  <div className="text-2xl font-bold font-mono-num text-amber-600">
                    {trust.temperature.toFixed(1)}°C
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-amber-500 rounded-full transition-all"
                    style={{ width: `${tempRatio}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-xs text-slate-500 font-mono-num">
                  <span>기본 온도 36.5°C</span>
                  <span>
                    평균 별점 {trust.reviewCount > 0 ? trust.avgRating.toFixed(1) : '-'} / 5.0 · 만족률{' '}
                    {trust.reviewCount > 0 ? `${trust.satisfactionRate}%` : '-'}
                  </span>
                </div>
              </div>
            </div>

            {/* Write Review Form (Verified Completed Transaction Only; Self-Review Blocked) */}
            {!currentUserId ? (
              <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3 text-center">
                <Lock className="w-7 h-7 text-slate-400 mx-auto" />
                <h4 className="text-base font-bold text-slate-900">
                  거래 완료 발주자 전용 리뷰 작성
                </h4>
                <p className="text-xs text-slate-600 break-keep">
                  허위 리뷰 방지를 위해 로그인 후 실제 거래가 완료된 발주자만 리뷰를 남길 수 있습니다.
                </p>
                <button
                  type="button"
                  onClick={onRequireSignIn}
                  className="px-4 py-2 text-xs font-bold bg-slate-950 text-white rounded-lg hover:bg-slate-800"
                >
                  구글 로그인
                </button>
              </div>
            ) : isSelfBusiness ? (
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-6 space-y-2">
                <h4 className="text-sm font-bold text-amber-950">
                  본인 사업장에는 리뷰를 작성할 수 없습니다
                </h4>
                <p className="text-xs text-amber-800 leading-relaxed break-keep">
                  공정한 거래 신뢰도 관리를 위해 본인이 등록한 사업장에는 자체 리뷰 작성이 차단됩니다.
                </p>
              </div>
            ) : !canWriteVerifiedReview ? (
              <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
                <div className="flex items-start gap-2.5">
                  <ShieldCheck className="w-5 h-5 text-blue-700 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <h4 className="text-sm font-bold text-slate-950">
                      실제 거래가 완료된 발주자만 리뷰를 작성할 수 있습니다
                    </h4>
                    <p className="text-xs text-slate-600 leading-relaxed break-keep">
                      거래 이력이 없는 허위·홍보성 후기를 막기 위해, 공단브릿지에서 견적 요청 → 업체 선정 → <strong>거래 완료</strong>가 확인된 발주자만 리뷰를 남길 수 있습니다.
                    </p>
                  </div>
                </div>
                {onRequestRfqWithBusiness && (
                  <button
                    type="button"
                    onClick={() => onRequestRfqWithBusiness(selectedBusiness)}
                    className="w-full min-h-[44px] py-2.5 text-sm font-bold bg-orange-600 text-white rounded-xl hover:bg-orange-700 inline-flex items-center justify-center gap-1.5"
                  >
                    <FileText className="w-4 h-4" />
                    '{selectedBusiness.name}'에 견적 요청
                  </button>
                )}
              </div>
            ) : (
              <form
                onSubmit={handleReviewSubmit}
                className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
              >
                <div className="border-b border-slate-100 pb-3">
                  <div className="text-[13px] font-bold text-emerald-700 mb-1">
                    거래 완료 확인됨 · 실거래 리뷰 작성 가능
                  </div>
                  <h4 className="text-base font-bold text-slate-900">
                    '{selectedBusiness.name}' 거래 만족도 및 리뷰 남기기
                  </h4>
                  <p className="text-[13px] text-slate-600 mt-0.5">
                    실제 납기, 응대, 견적·성적서 처리 경험을 남겨 다른 거래처에 도움을 주세요.
                  </p>
                </div>

                <div className="space-y-2">
                  <label className="block text-[13px] font-bold text-slate-800">
                    거래 평점 <span className="text-red-600">*</span>
                  </label>
                  <div className="flex items-center gap-1.5">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setReviewRating(star)}
                        className="p-2 rounded-lg border border-slate-300 hover:bg-slate-50"
                        aria-label={`${star}점`}
                      >
                        <Star
                          className={`w-5 h-5 ${
                            star <= reviewRating
                              ? 'text-amber-500 fill-amber-500'
                              : 'text-slate-300'
                          }`}
                        />
                      </button>
                    ))}
                    <span className="text-sm font-bold font-mono-num text-slate-800 ml-2">
                      {reviewRating}.0점
                    </span>
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="block text-[13px] font-bold text-slate-800">
                    만족도 선택 <span className="text-red-600">*</span>
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {SATISFACTION_OPTIONS.map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setReviewSatisfaction(opt)}
                        className={`min-h-[42px] py-2 px-3 text-[13px] font-bold rounded-xl border transition-colors ${
                          reviewSatisfaction === opt
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-white text-slate-800 border-slate-300 hover:bg-slate-50'
                        }`}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-[13px] font-bold text-slate-800 mb-1">
                    상세 거래 후기 <span className="text-red-600">*</span>
                  </label>
                  <textarea
                    rows={3}
                    required
                    maxLength={300}
                    value={reviewComment}
                    onChange={(e) => setReviewComment(e.target.value)}
                    placeholder="예: 납기를 정확히 지켜주셨고 가공 치수 및 성적서 처리도 깔끔했습니다."
                    className="w-full px-3.5 py-2.5 text-[15px] border border-slate-300 rounded-xl placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>

                {reviewFeedback && (
                  <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl text-[13px] text-blue-900">
                    {reviewFeedback}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={reviewSaving}
                  className="w-full min-h-[46px] py-2.5 text-sm font-bold bg-blue-700 text-white rounded-xl hover:bg-blue-800 disabled:opacity-50"
                >
                  {reviewSaving ? '등록 중...' : '거래 만족도 · 리뷰 등록하기'}
                </button>
              </form>
            )}
          </div>

          {/* Review Feed with Owner Replies */}
          <div className="xl:col-span-6 bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-950">거래처 리뷰 내역</h3>
              {bizReviews.length > 0 && (
                <span className="text-[13px] text-slate-600 font-mono-num">
                  총 {bizReviews.length}건
                </span>
              )}
            </div>

            {bizReviews.length === 0 ? (
              <div className="py-6 px-4 text-center space-y-1.5 border border-dashed border-slate-300 rounded-xl">
                <p className="text-sm font-bold text-slate-800">
                  아직 등록된 거래 리뷰가 없습니다.
                </p>
                <p className="text-[13px] text-slate-600">
                  첫 거래 완료 후기를 남기면 이 사업장의 거래 온도와 신뢰도가 올라갑니다.
                </p>
              </div>
            ) : (
              <div className="space-y-3 max-h-[600px] overflow-y-auto pr-1">
                {bizReviews.map((rev) => (
                  <div key={rev.id} className="border border-slate-200 rounded-xl p-4 space-y-2.5">
                    <div className="flex items-center justify-between gap-2 text-[13px]">
                      <span className="font-bold text-slate-950">{rev.reviewerName}</span>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-amber-800">{rev.satisfactionLabel}</span>
                        <span aria-hidden="true" className="text-slate-300">
                          ·
                        </span>
                        <span className="inline-flex items-center gap-0.5 font-mono-num font-bold text-slate-900">
                          <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                          {rev.rating}.0
                        </span>
                      </div>
                    </div>
                    <p className="text-[15px] text-slate-800 leading-relaxed break-keep">
                      {rev.comment}
                    </p>
                    {rev.ownerReply && (
                      <div className="bg-blue-50/70 border border-blue-200 rounded-xl p-3 space-y-1">
                        <div className="flex items-center justify-between gap-2 text-[13px]">
                          <span className="font-bold text-blue-900">사장님 답글</span>
                          {rev.ownerReplyAtIso && (
                            <span className="text-slate-600 font-mono-num">
                              {rev.ownerReplyAtIso.slice(0, 10)}
                            </span>
                          )}
                        </div>
                        <p className="text-[14px] text-slate-800 leading-relaxed break-keep">
                          {rev.ownerReply}
                        </p>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Document Preview Modal (Before Sending Quote or Certificate) */}
      {previewMode && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="발송 문서 미리보기"
        >
          <div className="bg-white border border-slate-200 rounded-t-3xl sm:rounded-2xl max-w-2xl w-full max-h-[92vh] overflow-y-auto p-5 sm:p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3.5">
              <div>
                <h3 className="text-[20px] font-bold text-slate-950">
                  {previewMode === 'quote' ? '견적서 미리보기' : '시험성적서 미리보기'}
                </h3>
                <p className="text-[13px] text-slate-600 mt-0.5">
                  실제 발송될 문서 내용을 확인한 뒤 이메일 또는 팩스로 바로 보낼 수 있습니다.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewMode(null)}
                aria-label="미리보기 닫기"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-700 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {previewMode === 'quote' ? (
              <div className="border border-slate-300 rounded-xl p-5 space-y-4 bg-white">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-3">
                  <div>
                    <div className="text-[20px] font-bold text-slate-950">견 적 서</div>
                    <div className="text-[13px] text-slate-600 mt-0.5">
                      납기 희망일: {deliveryDate || '협의'}
                    </div>
                  </div>
                  <div className="text-right text-[13px] text-slate-700 space-y-0.5">
                    <div>
                      <strong className="text-slate-950">발신:</strong> {senderCompany || '-'} ({senderPhone || '-'})
                    </div>
                    <div>
                      <strong className="text-slate-950">수신:</strong> {quoteRecipientCompany || '-'}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[13px] text-slate-700 border-b border-slate-100 pb-3">
                  <div>
                    <strong className="text-slate-950">받는 이메일:</strong>{' '}
                    <span className="font-mono-num">{quoteEmail || '미입력'}</span>
                  </div>
                  <div>
                    <strong className="text-slate-950">받는 팩스:</strong>{' '}
                    <span className="font-mono-num">{quoteFaxNumber || '미입력'}</span>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-[14px]">
                    <thead>
                      <tr className="border-b border-slate-300 text-slate-900">
                        <th className="py-2 pr-2 font-bold">품명</th>
                        <th className="py-2 px-2 font-bold">규격/재질</th>
                        <th className="py-2 px-2 font-bold text-right">수량</th>
                        <th className="py-2 pl-2 font-bold text-right">금액</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {items.map((row, idx) => (
                        <tr key={idx}>
                          <td className="py-2 pr-2 font-semibold text-slate-950">
                            {row.itemName || '-'}
                          </td>
                          <td className="py-2 px-2 text-slate-700">
                            {[row.spec, row.material].filter(Boolean).join(' / ') || '-'}
                          </td>
                          <td className="py-2 px-2 text-right font-mono-num text-slate-800">
                            {row.quantity}
                          </td>
                          <td className="py-2 pl-2 text-right font-mono-num font-bold text-slate-950">
                            ₩{row.amount.toLocaleString('ko-KR')}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="border-t border-slate-200 pt-3 flex flex-wrap items-center justify-between gap-2 text-[14px]">
                  <span className="text-slate-700 font-mono-num">
                    공급가액 ₩{supplyAmount.toLocaleString('ko-KR')} + 부가세 ₩
                    {vatAmount.toLocaleString('ko-KR')}
                  </span>
                  <span className="text-[18px] font-bold text-blue-700 font-mono-num">
                    합계 ₩{totalAmount.toLocaleString('ko-KR')}원
                  </span>
                </div>

                {quoteNotes && (
                  <div className="text-[13px] text-slate-700 border-t border-slate-100 pt-2.5">
                    <strong className="text-slate-950">특기사항:</strong> {quoteNotes}
                  </div>
                )}
              </div>
            ) : (
              <div className="border border-slate-300 rounded-xl p-5 space-y-4 bg-white">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-3">
                  <div>
                    <div className="text-[20px] font-bold text-slate-950">시 험 성 적 서</div>
                    <div className="text-[13px] text-slate-600 font-mono-num mt-0.5">
                      성적서 번호: {certNumber}
                    </div>
                  </div>
                  <span className="px-3 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-[14px] font-bold">
                    최종 판정: {judgment}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[14px] text-slate-800">
                  <div>
                    <strong className="text-slate-950">발행 사업장:</strong> {senderCompany || selectedBusiness.name}
                  </div>
                  <div>
                    <strong className="text-slate-950">받는 거래처:</strong> {certRecipient || '-'}
                  </div>
                  <div>
                    <strong className="text-slate-950">품명:</strong> {certItemName || '-'}
                  </div>
                  <div>
                    <strong className="text-slate-950">재질·규격:</strong> {materialSpec || '-'}
                  </div>
                  <div>
                    <strong className="text-slate-950">LOT 번호:</strong>{' '}
                    <span className="font-mono-num">{lotNumber || '-'}</span>
                  </div>
                  <div>
                    <strong className="text-slate-950">수량:</strong>{' '}
                    <span className="font-mono-num">{certQuantity || '-'}</span>
                  </div>
                  <div>
                    <strong className="text-slate-950">받는 이메일:</strong>{' '}
                    <span className="font-mono-num">{certEmail || '미입력'}</span>
                  </div>
                  <div>
                    <strong className="text-slate-950">받는 팩스:</strong>{' '}
                    <span className="font-mono-num">{certFaxNumber || '미입력'}</span>
                  </div>
                </div>

                {inspectionSummary && (
                  <div className="border-t border-slate-200 pt-3 text-[14px] text-slate-800 leading-relaxed break-keep">
                    <strong className="text-slate-950">검사 소견:</strong> {inspectionSummary}
                  </div>
                )}
              </div>
            )}

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setPreviewMode(null)}
                className="min-h-[44px] px-4 py-2 text-[14px] font-bold bg-white border border-slate-300 text-slate-800 rounded-xl hover:bg-slate-50"
              >
                닫기
              </button>
              <button
                type="button"
                disabled={previewMode === 'quote' ? quoteSaving : certSaving}
                onClick={() =>
                  void (previewMode === 'quote'
                    ? handleDirectQuoteDispatch('fax')
                    : handleDirectCertDispatch('fax'))
                }
                className="min-h-[44px] px-4 py-2 text-[14px] font-bold bg-white border border-slate-900 text-slate-950 rounded-xl hover:bg-slate-50 inline-flex items-center justify-center gap-1.5"
              >
                <Printer className="w-4 h-4" />
                팩스로 바로 보내기
              </button>
              <button
                type="button"
                disabled={previewMode === 'quote' ? quoteSaving : certSaving}
                onClick={() =>
                  void (previewMode === 'quote'
                    ? handleDirectQuoteDispatch('email')
                    : handleDirectCertDispatch('email'))
                }
                className="min-h-[44px] px-5 py-2 text-[14px] font-bold bg-blue-700 text-white rounded-xl hover:bg-blue-800 inline-flex items-center justify-center gap-1.5"
              >
                <Send className="w-4 h-4" />
                메일로 바로 보내기
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
