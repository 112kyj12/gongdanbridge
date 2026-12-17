import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  Ban,
  Check,
  CheckCircle2,
  Download,
  Eye,
  FileText,
  FileUp,
  History,
  Lock,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Star,
  XCircle,
} from 'lucide-react';
import type { Business, Review } from '../../types/sihwa';
import type {
  DrawingAccount,
  DrawingGrant,
  DrawingMaskBox,
  DrawingRfq,
  DrawingStatusLog,
  DrawingViewLog,
  RfqQuoteSubmission,
} from '../../types/drawingAccess';
import {
  BUILTIN_BLUEPRINT_PRESETS,
  DEFAULT_FLANGE_MASK_BOXES,
  DISCLOSURE_STAGE_LABEL,
  DRAWING_PROCESS_OPTIONS,
  formatKoreanDateTime,
  formatRemainingTime,
  getEffectiveGrantStatus,
  GRANT_STATUS_LABEL,
  MASKABLE_SPEC_OPTIONS,
  RFQ_STATUS_LABEL,
  SUBMISSION_STATUS_LABEL,
} from '../../types/drawingAccess';
import { compressImageFileToDataUrl } from '../../utils/imageUpload';
import { downloadDrawingEvidencePdf } from '../../utils/evidencePdf';
import { BlueprintMaskEditor } from './BlueprintCanvasViewer';

interface TargetVendorOption {
  companyId: string;
  companyName: string;
  ownerUid: string;
  subtitle: string;
  rating?: number;
}

interface BuyerRfqScreenProps {
  buyerAccount: DrawingAccount | null;
  companyReps: DrawingAccount[];
  directoryBusinesses: Business[];
  reviews?: Review[];
  rfqs: DrawingRfq[];
  submissions: RfqQuoteSubmission[];
  grants: DrawingGrant[];
  statusLogs: DrawingStatusLog[];
  viewLogs: DrawingViewLog[];
  preselectedBusinessId?: string | null;
  onClearPreselectedBusiness?: () => void;
  busyAction: string | null;
  onCreateRfq: (payload: {
    buyerCompanyName: string;
    title: string;
    partName: string;
    processType: string;
    quantity: number;
    desiredDeliveryDate: string;
    deadlineDate: string;
    hasDrawing: boolean;
    drawingFileName: string;
    drawingImageUrl: string;
    maskedFields: string[];
    maskBoxes: DrawingMaskBox[];
    targetCompanyIds: string[];
    targetCompanyNames: string[];
    targetOwnerUids: string[];
  }) => Promise<void>;
  onApproveExtraGrant: (grant: DrawingGrant) => Promise<void>;
  onRejectExtraGrant: (grant: DrawingGrant) => Promise<void>;
  onSelectWinningVendor: (rfq: DrawingRfq, companyId: string, companyName: string) => Promise<void>;
  onCompleteRfqTrade: (rfq: DrawingRfq) => Promise<void>;
  onGrantOriginalAccess: (rfq: DrawingRfq, grant: DrawingGrant) => Promise<void>;
  onRevokeSingleGrant: (grant: DrawingGrant, reason: string) => Promise<void>;
  onBatchRevokeCompany: (rfq: DrawingRfq, companyId: string, companyName: string) => Promise<void>;
  onBatchRevokeRfq: (rfq: DrawingRfq) => Promise<void>;
  onOpenAuditForRfq: (rfqId: string) => void;
}

function getDefaultDateOffset(days: number): string {
  const d = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function statusTextClass(status: DrawingGrant['status']): string {
  switch (status) {
    case 'active':
      return 'text-emerald-700 font-semibold';
    case 'pending_nda':
      return 'text-amber-700 font-semibold';
    case 'pending_buyer_approval':
      return 'text-blue-700 font-semibold';
    case 'revoked':
    case 'company_removed':
      return 'text-red-700 font-semibold';
    default:
      return 'text-slate-500 font-medium';
  }
}

export const BuyerRfqScreen: React.FC<BuyerRfqScreenProps> = ({
  buyerAccount,
  companyReps,
  directoryBusinesses,
  reviews = [],
  rfqs,
  submissions,
  grants,
  statusLogs,
  viewLogs,
  preselectedBusinessId,
  onClearPreselectedBusiness,
  busyAction,
  onCreateRfq,
  onApproveExtraGrant,
  onRejectExtraGrant,
  onSelectWinningVendor,
  onCompleteRfqTrade,
  onGrantOriginalAccess,
  onRevokeSingleGrant,
  onBatchRevokeCompany,
  onBatchRevokeRfq,
  onOpenAuditForRfq,
}) => {
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [buyerCompanyName, setBuyerCompanyName] = useState(
    buyerAccount?.companyName || ''
  );
  const [title, setTitle] = useState('');
  const [partName, setPartName] = useState('');
  const [processType, setProcessType] = useState<string>(DRAWING_PROCESS_OPTIONS[0]);
  const [quantity, setQuantity] = useState(50);
  const [desiredDeliveryDate, setDesiredDeliveryDate] = useState(() => getDefaultDateOffset(14));
  const [deadlineDate, setDeadlineDate] = useState(() => getDefaultDateOffset(5));
  const [hasDrawing, setHasDrawing] = useState(true);
  const [drawingImageUrl, setDrawingImageUrl] = useState<string>(BUILTIN_BLUEPRINT_PRESETS[0].key);
  const [drawingFileName, setDrawingFileName] = useState<string>(
    BUILTIN_BLUEPRINT_PRESETS[0].fileName
  );
  const [maskedFields, setMaskedFields] = useState<string[]>([
    MASKABLE_SPEC_OPTIONS[0],
    MASKABLE_SPEC_OPTIONS[1],
    MASKABLE_SPEC_OPTIONS[2],
  ]);
  const [maskBoxes, setMaskBoxes] = useState<DrawingMaskBox[]>(DEFAULT_FLANGE_MASK_BOXES);
  const [selectedVendorIds, setSelectedVendorIds] = useState<string[]>([]);
  const [vendorSearch, setVendorSearch] = useState('');
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmBatchRevokeId, setConfirmBatchRevokeId] = useState<string | null>(null);
  const [confirmCompanyRevokeKey, setConfirmCompanyRevokeKey] = useState<string | null>(null);

  const ratingByCompanyId = useMemo(() => {
    const totals: Record<string, { sum: number; count: number }> = {};
    for (const r of reviews) {
      if (!r.businessId) continue;
      if (!totals[r.businessId]) totals[r.businessId] = { sum: 0, count: 0 };
      totals[r.businessId].sum += Number(r.rating) || 0;
      totals[r.businessId].count += 1;
    }
    const map: Record<string, { rating: number; reviewCount: number }> = {};
    for (const [bizId, agg] of Object.entries(totals)) {
      map[bizId] = {
        rating: agg.count > 0 ? Math.round((agg.sum / agg.count) * 10) / 10 : 0,
        reviewCount: agg.count,
      };
    }
    return map;
  }, [reviews]);

  // Merge real directory businesses + registered company rep accounts into selectable vendors
  const selectableVendors = useMemo<TargetVendorOption[]>(() => {
    const map = new Map<string, TargetVendorOption>();

    for (const biz of directoryBusinesses) {
      if (biz.approvalStatus === 'blocked' || biz.approvalStatus === 'rejected') continue;
      const stats = ratingByCompanyId[biz.id];
      map.set(biz.id, {
        companyId: biz.id,
        companyName: biz.name,
        ownerUid: biz.ownerId || '',
        subtitle: `${biz.region || '공단'} · ${biz.category}`,
        rating: stats?.rating,
      });
    }

    for (const rep of companyReps) {
      if (rep.employmentStatus !== 'active') continue;
      if (!map.has(rep.companyId)) {
        map.set(rep.companyId, {
          companyId: rep.companyId,
          companyName: rep.companyName,
          ownerUid: rep.ownerId || '',
          subtitle: `업체 대표 ${rep.personName}`,
        });
      }
    }

    return Array.from(map.values());
  }, [directoryBusinesses, companyReps, ratingByCompanyId]);

  const filteredVendorOptions = useMemo(() => {
    const q = vendorSearch.trim().toLowerCase();
    if (!q) return selectableVendors;
    return selectableVendors.filter((v) =>
      `${v.companyName} ${v.subtitle}`.toLowerCase().includes(q)
    );
  }, [selectableVendors, vendorSearch]);

  // If user clicked "견적 요청하기" from a business card/detail, open form and preselect it!
  useEffect(() => {
    if (!preselectedBusinessId) return;
    setShowCreateForm(true);
    setSelectedVendorIds((prev) =>
      prev.includes(preselectedBusinessId) ? prev : [...prev, preselectedBusinessId]
    );
    onClearPreselectedBusiness?.();
  }, [preselectedBusinessId, onClearPreselectedBusiness]);

  const pendingApprovals = useMemo(
    () => grants.filter((g) => g.status === 'pending_buyer_approval'),
    [grants]
  );

  const handleToggleVendor = (companyId: string) => {
    setSelectedVendorIds((prev) =>
      prev.includes(companyId) ? prev.filter((id) => id !== companyId) : [...prev, companyId]
    );
  };

  const handleToggleMaskedField = (field: string) => {
    setMaskedFields((prev) =>
      prev.includes(field) ? prev.filter((f) => f !== field) : [...prev, field]
    );
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    if (!file.type.startsWith('image/')) {
      setUploadError(
        '도면 이미지 파일(PNG, JPG, WEBP)을 선택해 주세요. CAD 파일은 이미지 변환본을 업로드합니다.'
      );
      return;
    }
    try {
      const dataUrl = await compressImageFileToDataUrl(file, {
        maxWidth: 1200,
        maxHeight: 900,
        maxChars: 340000,
      });
      setDrawingImageUrl(dataUrl);
      setDrawingFileName(file.name.slice(0, 120));
    } catch {
      setUploadError('도면 이미지를 처리하지 못했습니다. 다른 파일로 다시 시도해 주세요.');
    }
  };

  const handleSubmitRfq = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!title.trim() || !partName.trim()) {
      setFormError('견적 요청 제목과 품명을 입력해 주세요.');
      return;
    }
    if (selectedVendorIds.length === 0) {
      setFormError('견적을 요청할 대상 사업장을 1곳 이상 선택해 주세요.');
      return;
    }

    const chosenVendors = selectableVendors.filter((v) =>
      selectedVendorIds.includes(v.companyId)
    );
    if (chosenVendors.length === 0) {
      setFormError('선택한 사업장 정보를 확인할 수 없습니다. 다시 선택해 주세요.');
      return;
    }

    await onCreateRfq({
      buyerCompanyName: buyerCompanyName.trim() || '발주사',
      title: title.trim(),
      partName: partName.trim(),
      processType,
      quantity: Math.max(1, Number(quantity) || 1),
      desiredDeliveryDate,
      deadlineDate,
      hasDrawing,
      drawingFileName: hasDrawing ? drawingFileName.trim() || 'machining_drawing.png' : '',
      drawingImageUrl: hasDrawing ? drawingImageUrl : '',
      maskedFields: hasDrawing ? maskedFields : [],
      maskBoxes: hasDrawing ? maskBoxes : [],
      targetCompanyIds: chosenVendors.map((v) => v.companyId),
      targetCompanyNames: chosenVendors.map((v) => v.companyName),
      targetOwnerUids: Array.from(
        new Set(chosenVendors.map((v) => v.ownerUid).filter(Boolean))
      ),
    });

    setTitle('');
    setPartName('');
    setQuantity(50);
    setSelectedVendorIds([]);
    setShowCreateForm(false);
  };

  return (
    <div className="space-y-4">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <div>
          <div className="text-xs font-semibold text-blue-700">발주자 견적 · 도면 보안 관리</div>
          <h3 className="text-base font-bold text-slate-950 mt-0.5">
            견적 요청 등록 · 견적 비교표 · 업체 선정 · 도면 열람 초대 및 회수
          </h3>
          <p className="text-xs text-slate-600 mt-1">
            도면 파일을 이메일·메시지로 직접 보내지 않고, 대상 사업장을 지정해 플랫폼 내 도면 열람 초대를 보냅니다.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreateForm((v) => !v)}
          className="px-4 py-2.5 min-h-[44px] rounded-xl bg-blue-700 text-white text-xs font-bold hover:bg-blue-800 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          {showCreateForm ? '등록 양식 닫기' : '새 견적 요청 등록'}
        </button>
      </div>

      {/* Pending Extra-Viewer Approval Banner (> 3 viewers per company) */}
      {pendingApprovals.length > 0 && (
        <section className="rounded-xl border border-blue-200 bg-blue-50/70 p-4 space-y-3">
          <div className="flex items-center gap-2 text-xs font-bold text-blue-950">
            <ShieldAlert className="w-4 h-4 text-blue-700" />
            <span>업체당 기본 3명 초과 · 추가 열람자 승인 요청 ({pendingApprovals.length}건)</span>
          </div>
          <div className="divide-y divide-blue-200/70 rounded-lg border border-blue-200 bg-white">
            {pendingApprovals.map((grant) => (
              <div
                key={grant.id}
                className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
              >
                <div className="min-w-0">
                  <div className="font-bold text-slate-950">
                    {grant.companyName} · {grant.viewerName}
                  </div>
                  <div className="text-slate-600 mt-0.5">
                    대상 견적: {grant.rfqTitle} · 사유: {grant.lastChangeReason}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={busyAction === `approve_${grant.id}`}
                    onClick={() => void onApproveExtraGrant(grant)}
                    className="px-3 py-2 min-h-[40px] rounded-lg bg-blue-700 text-white font-bold hover:bg-blue-800 inline-flex items-center gap-1 disabled:opacity-50"
                  >
                    <Check className="w-3.5 h-3.5" />
                    추가 열람 승인
                  </button>
                  <button
                    type="button"
                    disabled={busyAction === `reject_${grant.id}`}
                    onClick={() => void onRejectExtraGrant(grant)}
                    className="px-3 py-2 min-h-[40px] rounded-lg border border-slate-300 bg-white text-slate-700 font-semibold hover:bg-slate-50 inline-flex items-center gap-1 disabled:opacity-50"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    반려
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* New RFQ Registration Form */}
      {showCreateForm && (
        <form
          onSubmit={handleSubmitRfq}
          className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <h4 className="text-sm font-bold text-slate-950">
              견적 요청 등록 및 대상 업체 선택 (도면 열람 초대 자동 연결)
            </h4>
            <span className="text-[11px] text-slate-500">
              권한 만료: 견적 마감일과 부여 후 7일 중 먼저 오는 날 자동 만료
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">발주 업체명</label>
              <input
                type="text"
                required
                value={buyerCompanyName}
                onChange={(e) => setBuyerCompanyName(e.target.value)}
                maxLength={80}
                placeholder="발주 사업장명 입력"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-950 focus:border-blue-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">견적 요청 제목</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={120}
                placeholder="예: 정밀 베어링 하우징 CNC 가공 견적"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-950 focus:border-blue-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">품목 / 도번</label>
              <input
                type="text"
                required
                value={partName}
                onChange={(e) => setPartName(e.target.value)}
                maxLength={80}
                placeholder="예: FL48 베어링 하우징"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-950 focus:border-blue-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">가공 종류</label>
              <select
                value={processType}
                onChange={(e) => setProcessType(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-950 focus:border-blue-600 focus:outline-none"
              >
                {DRAWING_PROCESS_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">수량 (EA)</label>
              <input
                type="number"
                min={1}
                max={1000000}
                required
                value={quantity}
                onChange={(e) => setQuantity(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono-num text-slate-950 focus:border-blue-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">희망 납기일</label>
              <input
                type="date"
                required
                value={desiredDeliveryDate}
                onChange={(e) => setDesiredDeliveryDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono-num text-slate-950 focus:border-blue-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">견적 마감일</label>
              <input
                type="date"
                required
                value={deadlineDate}
                onChange={(e) => setDeadlineDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono-num text-slate-950 focus:border-blue-600 focus:outline-none"
              />
            </div>
          </div>

          {/* Optional Drawing Attachment Toggle */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-3">
            <label className="inline-flex items-center gap-2 cursor-pointer text-xs font-bold text-slate-900">
              <input
                type="checkbox"
                checked={hasDrawing}
                onChange={(e) => setHasDrawing(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-blue-700"
              />
              <span>보안 가공도면 첨부 (선택 — 첨부 시 SHA-256 무결성 해시 자동 기록 및 마스킹본 공개)</span>
            </label>

            {hasDrawing && (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <label className="px-3 py-2 min-h-[40px] rounded-lg border border-blue-300 bg-blue-50 text-blue-800 text-xs font-bold hover:bg-blue-100 cursor-pointer inline-flex items-center gap-1.5">
                    <FileUp className="w-3.5 h-3.5" />
                    <span>도면 이미지 업로드 (PNG/JPG)</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={handleFileUpload}
                      className="hidden"
                    />
                  </label>
                  {BUILTIN_BLUEPRINT_PRESETS.map((preset) => (
                    <button
                      key={preset.key}
                      type="button"
                      onClick={() => {
                        setDrawingImageUrl(preset.key);
                        setDrawingFileName(preset.fileName);
                        setMaskBoxes([...preset.defaultBoxes]);
                        setUploadError(null);
                      }}
                      className={`px-3 py-2 min-h-[40px] rounded-lg border text-xs font-semibold transition-colors ${
                        drawingImageUrl === preset.key
                          ? 'border-slate-950 bg-slate-950 text-white'
                          : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
                {uploadError && <p className="text-xs text-red-600 font-medium">{uploadError}</p>}

                <BlueprintMaskEditor
                  drawingImageUrl={drawingImageUrl}
                  drawingFileName={drawingFileName}
                  title={title || '신규 가공 견적'}
                  partName={partName || '가공 부품'}
                  buyerCompanyName={buyerCompanyName || '발주사'}
                  maskBoxes={maskBoxes}
                  onChangeMaskBoxes={setMaskBoxes}
                />

                <div className="space-y-2">
                  <div className="text-xs font-semibold text-slate-700">
                    견적 단계 비공개(마스킹) 사양 항목 선택
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                    {MASKABLE_SPEC_OPTIONS.map((opt) => {
                      const checked = maskedFields.includes(opt);
                      return (
                        <label
                          key={opt}
                          className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-xs cursor-pointer transition-colors ${
                            checked
                              ? 'border-slate-900 bg-white text-slate-950 font-semibold'
                              : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => handleToggleMaskedField(opt)}
                            className="h-3.5 w-3.5 rounded border-slate-300 text-blue-700"
                          />
                          <span>{opt}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Target Machining Vendors Multi-select */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-semibold text-slate-700">
                요청 업체 선택 (여러 업체 동시 지정 가능 · 선택된 업체에 견적 요청 및 도면 열람 초대 알림 발송)
              </div>
              <input
                type="text"
                value={vendorSearch}
                onChange={(e) => setVendorSearch(e.target.value)}
                placeholder="사업장명·업종 검색..."
                className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs w-48"
              />
            </div>

            {selectableVendors.length === 0 ? (
              <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2.5">
                선택할 수 있는 등록 사업장이 아직 없습니다. [사업장·공단] 탭에서 사업장을 등록하거나, [업체 대표] 탭에서 가공업체를 먼저 등록해 주세요.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-56 overflow-y-auto pr-1">
                {filteredVendorOptions.map((vendor) => {
                  const selected = selectedVendorIds.includes(vendor.companyId);
                  return (
                    <label
                      key={vendor.companyId}
                      className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2.5 text-xs cursor-pointer ${
                        selected
                          ? 'border-blue-600 bg-blue-50/70 text-slate-950 font-semibold'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <input
                          type="checkbox"
                          checked={selected}
                          onChange={() => handleToggleVendor(vendor.companyId)}
                          className="h-4 w-4 rounded border-slate-300 text-blue-700"
                        />
                        <span className="truncate">{vendor.companyName}</span>
                      </span>
                      <span className="text-[11px] text-slate-500 shrink-0">{vendor.subtitle}</span>
                    </label>
                  );
                })}
              </div>
            )}
          </div>

          {formError && (
            <p className="text-xs font-semibold text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
              {formError}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setShowCreateForm(false)}
              className="px-4 py-2.5 min-h-[44px] rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              취소
            </button>
            <button
              type="submit"
              disabled={busyAction === 'create_rfq'}
              className="px-5 py-2.5 min-h-[44px] rounded-xl bg-slate-950 text-white text-xs font-bold hover:bg-slate-800 disabled:opacity-50"
            >
              {busyAction === 'create_rfq'
                ? '등록 및 초대 발송 중...'
                : `견적 요청 등록 (${selectedVendorIds.length}개 업체 지정)`}
            </button>
          </div>
        </form>
      )}

      {/* RFQ List & Quote Comparison & Permission Control Cards */}
      {rfqs.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center space-y-3">
          <div className="text-sm font-bold text-slate-900">등록된 견적 요청이 아직 없습니다</div>
          <p className="text-xs text-slate-600 max-w-md mx-auto">
            가공 품목과 도면(선택)을 등록하고 여러 가공업체를 지정하면 도면 열람 초대와 견적 비교를 한 화면에서 관리할 수 있습니다.
          </p>
          <button
            type="button"
            onClick={() => setShowCreateForm(true)}
            className="px-4 py-2.5 min-h-[42px] rounded-xl bg-blue-700 text-white text-xs font-bold hover:bg-blue-800 inline-flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            첫 견적 요청 등록하기
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {rfqs.map((rfq) => {
            const rfqGrants = grants.filter((g) => g.rfqId === rfq.id);
            const rfqSubmissions = submissions.filter((s) => s.rfqId === rfq.id);
            const lowestAmount =
              rfqSubmissions.length > 0
                ? Math.min(...rfqSubmissions.map((s) => s.quotedAmount))
                : null;
            const activeCount = rfqGrants.filter(
              (g) => getEffectiveGrantStatus(g) === 'active'
            ).length;
            const pendingCount = rfqGrants.filter(
              (g) =>
                getEffectiveGrantStatus(g) === 'pending_nda' ||
                getEffectiveGrantStatus(g) === 'pending_buyer_approval'
            ).length;

            return (
              <article
                key={rfq.id}
                className="rounded-xl border border-slate-200 bg-white overflow-hidden"
              >
                {/* RFQ Top Bar */}
                <div className="p-4 border-b border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
                      <span className="font-mono-num font-bold text-slate-900">{rfq.rfqNumber}</span>
                      <span>·</span>
                      <span
                        className={
                          rfq.status === 'completed' || rfq.status === 'vendor_selected'
                            ? 'text-emerald-700 font-bold'
                            : rfq.status === 'revoked_all'
                              ? 'text-red-700 font-bold'
                              : 'text-blue-700 font-bold'
                        }
                      >
                        {RFQ_STATUS_LABEL[rfq.status]}
                      </span>
                      <span>·</span>
                      <span>{rfq.processType}</span>
                      <span>·</span>
                      <span className="font-mono-num">수량 {rfq.quantity.toLocaleString()}EA</span>
                      <span>·</span>
                      <span className="font-mono-num text-amber-800 font-semibold">
                        마감 {rfq.deadlineDate}
                      </span>
                      {rfq.desiredDeliveryDate && (
                        <>
                          <span>·</span>
                          <span className="font-mono-num text-slate-600">
                            희망납기 {rfq.desiredDeliveryDate}
                          </span>
                        </>
                      )}
                    </div>
                    <h4 className="text-base font-bold text-slate-950 break-keep">{rfq.title}</h4>
                    <div className="text-xs text-slate-600 flex flex-wrap items-center gap-x-3 gap-y-1">
                      <span>발주처: {rfq.buyerCompanyName}</span>
                      <span>
                        도면: {rfq.hasDrawing === false ? '미첨부' : rfq.drawingFileName || '-'}
                      </span>
                      {rfq.drawingSha256 && (
                        <span className="font-mono-num text-[11px] text-slate-500">
                          SHA-256: {rfq.drawingSha256.slice(0, 14)}…
                        </span>
                      )}
                      <span className="font-mono-num">
                        열람자 활성 {activeCount} / 대기 {pendingCount} · 제출 견적 {rfqSubmissions.length}건
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        downloadDrawingEvidencePdf({
                          rfq,
                          grants,
                          statusLogs,
                          viewLogs,
                        })
                      }
                      className="px-3 py-2 min-h-[40px] rounded-lg border border-blue-200 bg-blue-50 text-xs font-bold text-blue-800 hover:bg-blue-100 inline-flex items-center gap-1.5"
                    >
                      <Download className="w-3.5 h-3.5" />
                      증거 패키지 PDF
                    </button>

                    <button
                      type="button"
                      onClick={() => onOpenAuditForRfq(rfq.id)}
                      className="px-3 py-2 min-h-[40px] rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-800 hover:bg-slate-50 inline-flex items-center gap-1.5"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      열람 기록
                    </button>

                    {rfq.status === 'vendor_selected' && (
                      <button
                        type="button"
                        disabled={busyAction === `complete_rfq_${rfq.id}`}
                        onClick={() => void onCompleteRfqTrade(rfq)}
                        className="px-3 py-2 min-h-[40px] rounded-lg bg-emerald-700 text-white text-xs font-bold hover:bg-emerald-800 inline-flex items-center gap-1.5 disabled:opacity-50"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        거래 완료 확정
                      </button>
                    )}

                    {rfq.status !== 'revoked_all' &&
                      rfq.status !== 'completed' &&
                      (confirmBatchRevokeId === rfq.id ? (
                        <div className="inline-flex items-center gap-1.5 rounded-lg border border-red-300 bg-red-50 px-2.5 py-1">
                          <span className="text-[11px] font-bold text-red-800">
                            전체 회수할까요?
                          </span>
                          <button
                            type="button"
                            disabled={busyAction === `batch_revoke_${rfq.id}`}
                            onClick={async () => {
                              await onBatchRevokeRfq(rfq);
                              setConfirmBatchRevokeId(null);
                            }}
                            className="px-2.5 py-1.5 rounded-md bg-red-600 text-white text-[11px] font-bold hover:bg-red-700"
                          >
                            확인
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmBatchRevokeId(null)}
                            className="px-2 py-1.5 text-[11px] font-medium text-slate-600"
                          >
                            취소
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmBatchRevokeId(rfq.id)}
                          className="px-3 py-2 min-h-[40px] rounded-lg border border-red-200 bg-red-50 text-xs font-bold text-red-700 hover:bg-red-100 inline-flex items-center gap-1.5"
                        >
                          <Ban className="w-3.5 h-3.5" />
                          전체 권한 회수
                        </button>
                      ))}
                  </div>
                </div>

                {/* Received Quotes Side-by-Side Comparison Table */}
                <div className="p-4 border-b border-slate-100 bg-slate-50/50 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                      <FileText className="w-4 h-4 text-blue-700" />
                      받은 견적 비교표 ({rfqSubmissions.length}건 제출 / 요청 {rfq.targetCompanyIds.length}곳)
                    </div>
                    {rfq.selectedCompanyName && (
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700">
                        <Award className="w-3.5 h-3.5" />
                        선정 업체: {rfq.selectedCompanyName}
                      </span>
                    )}
                  </div>

                  {rfqSubmissions.length === 0 ? (
                    <div className="rounded-lg border border-dashed border-slate-200 bg-white px-3.5 py-4 text-xs text-slate-500">
                      아직 제출된 견적이 없습니다. 지정된 가공업체가 [업체 대표 · 견적 제출] 화면에서 금액·납기·조건을 제출하면 이 비교표에 자동으로 모입니다.
                    </div>
                  ) : (
                    <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 font-semibold">
                            <th className="py-2.5 px-3">업체명</th>
                            <th className="py-2.5 px-3 text-right">견적 금액</th>
                            <th className="py-2.5 px-3">제안 납기</th>
                            <th className="py-2.5 px-3">거래 조건</th>
                            <th className="py-2.5 px-3">평점</th>
                            <th className="py-2.5 px-3">상태</th>
                            <th className="py-2.5 px-3 text-right">선정</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {rfqSubmissions.map((sub) => {
                            const bizMeta = ratingByCompanyId[sub.companyId];
                            const isLowest = lowestAmount !== null && sub.quotedAmount === lowestAmount;
                            const isWinner = rfq.selectedCompanyId === sub.companyId;
                            return (
                              <tr
                                key={sub.id}
                                className={isWinner ? 'bg-emerald-50/60' : 'hover:bg-slate-50/70'}
                              >
                                <td className="py-2.5 px-3 font-bold text-slate-950">
                                  {sub.companyName}
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono-num">
                                  <span className="font-bold text-slate-950">
                                    ₩{sub.quotedAmount.toLocaleString('ko-KR')}
                                  </span>
                                  {isLowest && (
                                    <span className="ml-1.5 text-[11px] font-bold text-blue-700">
                                      최저가
                                    </span>
                                  )}
                                </td>
                                <td className="py-2.5 px-3 font-mono-num text-slate-700">
                                  {sub.proposedDeliveryDate}
                                </td>
                                <td className="py-2.5 px-3 text-slate-700 max-w-[220px] truncate">
                                  {sub.terms || '-'}
                                </td>
                                <td className="py-2.5 px-3 font-mono-num text-slate-700">
                                  {bizMeta && bizMeta.reviewCount > 0 ? (
                                    <span className="inline-flex items-center gap-1">
                                      <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-400" />
                                      {bizMeta.rating.toFixed(1)} ({bizMeta.reviewCount})
                                    </span>
                                  ) : (
                                    <span className="text-slate-400">평점 없음</span>
                                  )}
                                </td>
                                <td className="py-2.5 px-3 font-bold">
                                  <span
                                    className={
                                      sub.status === 'selected' || sub.status === 'completed'
                                        ? 'text-emerald-700'
                                        : sub.status === 'not_selected'
                                          ? 'text-slate-400'
                                          : 'text-blue-700'
                                    }
                                  >
                                    {SUBMISSION_STATUS_LABEL[sub.status]}
                                  </span>
                                </td>
                                <td className="py-2.5 px-3 text-right">
                                  {rfq.status === 'quoting' && (
                                    <button
                                      type="button"
                                      disabled={busyAction === `select_vendor_${rfq.id}_${sub.companyId}`}
                                      onClick={() =>
                                        void onSelectWinningVendor(rfq, sub.companyId, sub.companyName)
                                      }
                                      className="px-3 py-1.5 rounded-lg bg-slate-950 text-white text-[11px] font-bold hover:bg-blue-700 disabled:opacity-50"
                                    >
                                      업체 선정
                                    </button>
                                  )}
                                  {isWinner && (
                                    <span className="text-[11px] font-bold text-emerald-700 inline-flex items-center gap-1">
                                      <CheckCircle2 className="w-3.5 h-3.5" />
                                      선정됨
                                    </span>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                {/* Target Vendors & Per-Company Instant Batch Revoke Row */}
                <div className="px-4 py-3 bg-white border-b border-slate-100 space-y-2">
                  <div className="text-xs font-bold text-slate-900">
                    대상 가공업체 관리 (특정 업체 전체 권한 즉시 일괄 회수 · 직접 업체 선정)
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {rfq.targetCompanyIds.map((companyId, idx) => {
                      const cName = rfq.targetCompanyNames[idx] || companyId;
                      const isWinner = rfq.selectedCompanyId === companyId;
                      const companyActiveGrants = rfqGrants.filter(
                        (g) =>
                          g.companyId === companyId &&
                          (getEffectiveGrantStatus(g) === 'active' ||
                            getEffectiveGrantStatus(g) === 'pending_nda' ||
                            getEffectiveGrantStatus(g) === 'pending_buyer_approval')
                      );
                      const revokeKey = `${rfq.id}_${companyId}`;

                      return (
                        <div
                          key={companyId}
                          className={`flex flex-wrap items-center gap-2 rounded-lg border px-3 py-2 text-xs ${
                            isWinner
                              ? 'border-emerald-300 bg-emerald-50/70 text-emerald-950 font-bold'
                              : 'border-slate-200 bg-slate-50/60 text-slate-700'
                          }`}
                        >
                          <span>{cName}</span>
                          {rfq.status === 'quoting' && (
                            <button
                              type="button"
                              disabled={busyAction === `select_vendor_${rfq.id}_${companyId}`}
                              onClick={() => void onSelectWinningVendor(rfq, companyId, cName)}
                              className="px-2 py-1 rounded-md bg-slate-900 text-white text-[11px] font-semibold hover:bg-blue-700 disabled:opacity-50"
                            >
                              선정
                            </button>
                          )}
                          {companyActiveGrants.length > 0 &&
                            rfq.status !== 'revoked_all' &&
                            (confirmCompanyRevokeKey === revokeKey ? (
                              <span className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  disabled={busyAction === `batch_company_${revokeKey}`}
                                  onClick={async () => {
                                    await onBatchRevokeCompany(rfq, companyId, cName);
                                    setConfirmCompanyRevokeKey(null);
                                  }}
                                  className="px-2 py-1 rounded-md bg-red-600 text-white text-[11px] font-bold"
                                >
                                  이 업체 권한 즉시 회수
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmCompanyRevokeKey(null)}
                                  className="text-[11px] text-slate-500 px-1"
                                >
                                  취소
                                </button>
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmCompanyRevokeKey(revokeKey)}
                                className="px-2 py-1 rounded-md border border-red-200 bg-white text-red-700 text-[11px] font-semibold hover:bg-red-50"
                              >
                                업체 권한 회수 ({companyActiveGrants.length})
                              </button>
                            ))}
                          {isWinner && <CheckCircle2 className="w-4 h-4 text-emerald-600" />}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Individual Grants Table */}
                <div className="p-4">
                  <div className="text-xs font-bold text-slate-900 mb-2.5">
                    개인별 도면 열람 권한 현황 ({rfqGrants.length}명)
                  </div>

                  {rfqGrants.length === 0 ? (
                    <div className="text-xs text-slate-500 py-2">
                      아직 지정된 개인 열람자가 없습니다. 상대 업체 대표가 [업체 대표] 탭에서 열람 담당자(최대 3명)를 지정하면 초대 코드와 상태가 여기에 표시됩니다.
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="border-b border-slate-200 text-slate-500 font-semibold">
                            <th className="py-2 pr-3">열람자 (소속)</th>
                            <th className="py-2 px-3">권한 상태</th>
                            <th className="py-2 px-3">공개 단계</th>
                            <th className="py-2 px-3">만료 일시</th>
                            <th className="py-2 px-3">비밀유지 동의</th>
                            <th className="py-2 pl-3 text-right">발주자 조치</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {rfqGrants.map((grant) => {
                            const effectiveStatus = getEffectiveGrantStatus(grant);
                            const canGrantOriginal =
                              (rfq.status === 'vendor_selected' || rfq.status === 'completed') &&
                              rfq.selectedCompanyId === grant.companyId &&
                              grant.disclosureStage === 'masked' &&
                              (effectiveStatus === 'active' || effectiveStatus === 'pending_nda');
                            const canRevoke =
                              effectiveStatus === 'active' ||
                              effectiveStatus === 'pending_nda' ||
                              effectiveStatus === 'pending_buyer_approval';

                            return (
                              <tr key={grant.id} className="hover:bg-slate-50/70">
                                <td className="py-2.5 pr-3">
                                  <div className="font-bold text-slate-950">
                                    {grant.viewerName}{' '}
                                    {grant.exceedsDefaultQuota && (
                                      <span className="text-[11px] font-semibold text-blue-700">
                                        · 추가인원
                                      </span>
                                    )}
                                  </div>
                                  <div className="text-[11px] text-slate-500">
                                    {grant.companyName}
                                    {grant.inviteCode ? ` · 초대 ${grant.inviteCode}` : ''}
                                  </div>
                                </td>
                                <td className="py-2.5 px-3">
                                  <span className={statusTextClass(effectiveStatus)}>
                                    {GRANT_STATUS_LABEL[effectiveStatus]}
                                  </span>
                                </td>
                                <td className="py-2.5 px-3">
                                  <span
                                    className={
                                      grant.disclosureStage === 'original'
                                        ? 'text-emerald-700 font-bold'
                                        : 'text-slate-700 font-medium'
                                    }
                                  >
                                    {DISCLOSURE_STAGE_LABEL[grant.disclosureStage]}
                                  </span>
                                </td>
                                <td className="py-2.5 px-3 font-mono-num text-slate-700">
                                  <div>{formatKoreanDateTime(grant.expiresAtIso)}</div>
                                  <div className="text-[11px] text-slate-500">
                                    {formatRemainingTime(grant.expiresAtIso)}
                                  </div>
                                </td>
                                <td className="py-2.5 px-3 text-[11px] text-slate-600 font-mono-num">
                                  {grant.ndaAgreedAtIso ? (
                                    <>
                                      <div className="text-emerald-700 font-semibold">
                                        {grant.ndaVersion || 'NDA-v1.0'}
                                      </div>
                                      <div className="text-slate-400">
                                        {formatKoreanDateTime(grant.ndaAgreedAtIso)}
                                      </div>
                                    </>
                                  ) : (
                                    <span className="text-slate-400">미동의</span>
                                  )}
                                </td>
                                <td className="py-2.5 pl-3 text-right">
                                  <div className="inline-flex items-center gap-1.5 justify-end">
                                    {effectiveStatus === 'pending_buyer_approval' && (
                                      <button
                                        type="button"
                                        disabled={busyAction === `approve_${grant.id}`}
                                        onClick={() => void onApproveExtraGrant(grant)}
                                        className="px-2.5 py-1.5 rounded-lg bg-blue-700 text-white text-[11px] font-bold hover:bg-blue-800"
                                      >
                                        승인
                                      </button>
                                    )}
                                    {canGrantOriginal && (
                                      <button
                                        type="button"
                                        disabled={busyAction === `original_${grant.id}`}
                                        onClick={() => void onGrantOriginalAccess(rfq, grant)}
                                        className="px-2.5 py-1.5 rounded-lg bg-emerald-700 text-white text-[11px] font-bold hover:bg-emerald-800 inline-flex items-center gap-1"
                                      >
                                        <ShieldCheck className="w-3.5 h-3.5" />
                                        원본 공개 부여
                                      </button>
                                    )}
                                    {canRevoke && (
                                      <button
                                        type="button"
                                        disabled={busyAction === `revoke_${grant.id}`}
                                        onClick={() =>
                                          void onRevokeSingleGrant(
                                            grant,
                                            '발주자 개별 열람 권한 회수'
                                          )
                                        }
                                        className="px-2.5 py-1.5 rounded-lg border border-red-200 text-red-700 text-[11px] font-semibold hover:bg-red-50"
                                      >
                                        회수
                                      </button>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                {/* RFQ Status Change History */}
                {rfq.statusHistory && rfq.statusHistory.length > 0 && (
                  <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-100 text-[11px] text-slate-600">
                    <div className="font-bold text-slate-800 inline-flex items-center gap-1 mr-2">
                      <History className="w-3.5 h-3.5" />
                      견적 상태 변경 이력:
                    </div>
                    <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1">
                      {rfq.statusHistory.map((h, i) => (
                        <span key={`${h.atIso}_${i}`} className="font-mono-num">
                          [{formatKoreanDateTime(h.atIso)}] {h.status} — {h.note} ({h.actorName})
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {rfq.status === 'vendor_selected' && (
                  <div className="px-4 py-2.5 bg-emerald-50/70 border-t border-emerald-200/70 text-[11px] text-emerald-900 flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                    <span>
                      선정 업체({rfq.selectedCompanyName})에게만 원본 공개가 허용됩니다. 지정 열람자 행에서{' '}
                      <strong>[원본 공개 부여]</strong>를 눌러 원본 열람을 열어주세요. 거래가 끝나면 상단의{' '}
                      <strong>[거래 완료 확정]</strong>을 누르면 검증 리뷰를 작성할 수 있습니다.
                    </span>
                  </div>
                )}

                {rfq.status === 'revoked_all' && (
                  <div className="px-4 py-2.5 bg-red-50/80 border-t border-red-200/70 text-[11px] text-red-800 flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5 text-red-600 shrink-0" />
                    <span>이 견적 요청의 모든 도면 열람 권한이 일괄 회수되어 더 이상 열람할 수 없습니다.</span>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
