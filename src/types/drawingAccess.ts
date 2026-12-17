export type DrawingAccountType = 'buyer' | 'company_rep' | 'individual';

export type DrawingEmploymentStatus = 'active' | 'removed';

export type DrawingDisclosureStage = 'masked' | 'original';

export type DrawingGrantStatus =
  | 'pending_buyer_approval'
  | 'pending_nda'
  | 'active'
  | 'expired'
  | 'revoked'
  | 'company_removed';

export type DrawingRfqStatus =
  | 'quoting'
  | 'vendor_selected'
  | 'completed'
  | 'revoked_all'
  | 'closed';

export type RfqSubmissionStatus = 'quoted' | 'selected' | 'not_selected' | 'completed';

export type DrawingActorRole = '발주자' | '업체 대표' | '개인 열람자' | '시스템';

export const NDA_TERMS_VERSION = 'NDA-v1.0 (2026-04)';
export const NDA_CORE_PLEDGE =
  '이 도면은 견적 목적으로만 열람하며, 복제·전달·타 용도 사용을 하지 않습니다.';

export interface DrawingMaskBox {
  id: string;
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface RfqStatusHistoryEntry {
  status: string;
  actorName: string;
  atIso: string;
  note: string;
}

export interface DrawingAccount {
  id: string;
  ownerId: string;
  memberUid?: string;
  accountType: DrawingAccountType;
  companyId: string;
  companyName: string;
  businessNumber: string;
  businessVerified: boolean;
  personName: string;
  isSharedAccount?: boolean;
  phoneMasked: string;
  phoneLast4: string;
  phoneVerified: boolean;
  phoneVerifiedAtIso: string;
  employmentStatus: DrawingEmploymentStatus;
  removedAtIso: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface DrawingRfq {
  id: string;
  ownerId: string;
  buyerCompanyName: string;
  rfqNumber: string;
  title: string;
  partName: string;
  processType: string;
  quantity: number;
  desiredDeliveryDate?: string;
  deadlineDate: string; // YYYY-MM-DD
  hasDrawing?: boolean;
  drawingFileName: string;
  drawingImageUrl: string;
  drawingSha256?: string;
  drawingUploadedAtIso?: string;
  maskedFields: string[];
  maskBoxes: DrawingMaskBox[];
  targetCompanyIds: string[];
  targetCompanyNames: string[];
  targetOwnerUids?: string[];
  selectedCompanyId: string;
  selectedCompanyName: string;
  status: DrawingRfqStatus;
  statusHistory?: RfqStatusHistoryEntry[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface RfqQuoteSubmission {
  id: string;
  rfqId: string;
  rfqOwnerId: string;
  rfqTitle: string;
  companyId: string;
  companyName: string;
  vendorOwnerUid: string;
  quotedAmount: number;
  proposedDeliveryDate: string;
  terms: string;
  status: RfqSubmissionStatus;
  submittedAtIso: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface DrawingGrant {
  id: string;
  ownerId: string;
  rfqId: string;
  rfqTitle: string;
  companyId: string;
  companyName: string;
  viewerAccountId: string;
  viewerUid: string;
  viewerName: string;
  viewerPhoneMasked: string;
  disclosureStage: DrawingDisclosureStage;
  status: DrawingGrantStatus;
  exceedsDefaultQuota: boolean;
  inviteCode?: string;
  grantedAtIso: string;
  expiresAtIso: string;
  ndaVersion?: string;
  ndaAgreedAtIso: string;
  originalGrantedAtIso: string;
  originalGrantedByName: string;
  lastChangedByName: string;
  lastChangedByRole: DrawingActorRole;
  lastChangedAtIso: string;
  lastChangeReason: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface DrawingStatusLog {
  id: string;
  ownerId: string;
  rfqId: string;
  rfqTitle: string;
  grantId: string;
  companyName: string;
  viewerName: string;
  viewerUid: string;
  fromStatus: string;
  toStatus: DrawingGrantStatus;
  disclosureStage: DrawingDisclosureStage;
  actorName: string;
  actorRole: DrawingActorRole;
  reason: string;
  changedAtIso: string;
  createdAt?: unknown;
}

export interface DrawingViewLog {
  id: string;
  ownerId: string;
  rfqId: string;
  rfqTitle: string;
  drawingFileName: string;
  grantId: string;
  companyId: string;
  companyName: string;
  viewerAccountId: string;
  viewerUid: string;
  viewerName: string;
  viewerPhoneMasked: string;
  disclosureStage: DrawingDisclosureStage;
  sessionCode?: string;
  startedAtIso: string;
  endedAtIso: string;
  durationSeconds: number;
  blockedDownloadCount?: number;
  blockedPrintCount?: number;
  blockedRightClickCount?: number;
  violationSummary?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export const DEFAULT_VIEWER_QUOTA_PER_COMPANY = 3;
export const GRANT_MAX_DAYS = 7;

export const MASKABLE_SPEC_OPTIONS = [
  '핵심 내경·외경 공차 (±0.005mm)',
  '동심도·평행도 기하공차 (0.003)',
  '특수 합금 재질 및 열처리 경도 (SKD11 HRC 58)',
  '조립 기준면 정밀 치수 (DATUM A-B)',
  '표면조도 및 특수 코팅 사양 (Ra 0.4 / TiN)',
  '타이틀블록 고객사·도번 정보',
] as const;

export const DEFAULT_FLANGE_MASK_BOXES: DrawingMaskBox[] = [
  { id: 'box-bore-tol', label: '핵심 내경 공차 (±0.005)', x: 35, y: 17, w: 22, h: 11 },
  { id: 'box-geo-tol', label: '기하공차 (동심도 0.003)', x: 58, y: 31, w: 20, h: 12 },
  { id: 'box-material', label: '재질·열처리 (SKD11 HRC58)', x: 64, y: 69, w: 30, h: 13 },
  { id: 'box-title', label: '타이틀블록 원도번', x: 64, y: 83, w: 30, h: 11 },
];

export const BUILTIN_BLUEPRINT_PRESETS = [
  {
    key: 'builtin:flange_housing',
    label: '도면 양식 A · 베어링 하우징 플랜지 (CNC 5축)',
    fileName: 'KB-2026-FL48_Bearing_Housing_Rev3.dwg',
    defaultBoxes: DEFAULT_FLANGE_MASK_BOXES,
  },
  {
    key: 'builtin:shaft_gear',
    label: '도면 양식 B · 감속기 구동 샤프트 (선반·연마·열처리)',
    fileName: 'KB-2026-SH22_Drive_Shaft_Rev2.dwg',
    defaultBoxes: [
      { id: 'box-shaft-tol', label: '저널 외경 공차 (Ø32 h5)', x: 32, y: 16, w: 24, h: 11 },
      { id: 'box-runout', label: '원주 흔들림 공차 (0.004)', x: 58, y: 26, w: 22, h: 12 },
      { id: 'box-heat', label: '침탄 열처리 사양 (SCM420)', x: 64, y: 69, w: 30, h: 13 },
      { id: 'box-title', label: '타이틀블록 원도번', x: 64, y: 83, w: 30, h: 11 },
    ] as DrawingMaskBox[],
  },
] as const;

export const DRAWING_PROCESS_OPTIONS = [
  '기계 임가공',
  'CNC 정밀가공',
  '5축 밀링',
  'CNC 선반·연마',
  '열처리·표면처리',
  '와이어컷·방전',
  '워터젯·레이저',
  '기계제작·조립',
  '용접·제관',
  '금형·목형·주물',
] as const;

export const GRANT_STATUS_LABEL: Record<DrawingGrantStatus, string> = {
  pending_buyer_approval: '발주자 추가 승인 대기',
  pending_nda: '대기 (동의 전)',
  active: '활성',
  expired: '만료',
  revoked: '회수됨',
  company_removed: '업체 해제됨',
};

export const DISCLOSURE_STAGE_LABEL: Record<DrawingDisclosureStage, string> = {
  masked: '마스킹본 (견적 단계)',
  original: '원본 (선정 후 확인 부여)',
};

export const RFQ_STATUS_LABEL: Record<DrawingRfqStatus, string> = {
  quoting: '요청됨 · 견적 진행',
  vendor_selected: '업체 선정 완료',
  completed: '거래 완료',
  revoked_all: '권한 일괄 회수됨',
  closed: '견적 종료',
};

export const SUBMISSION_STATUS_LABEL: Record<RfqSubmissionStatus, string> = {
  quoted: '견적 제출',
  selected: '선정됨',
  not_selected: '미선정',
  completed: '거래 완료',
};

export function calculateGrantExpiryIso(deadlineDate: string, grantedAtMs: number = Date.now()): string {
  const sevenDaysMs = grantedAtMs + GRANT_MAX_DAYS * 24 * 60 * 60 * 1000;
  const parsedDeadline = /^\d{4}-\d{2}-\d{2}$/.test(deadlineDate)
    ? Date.parse(`${deadlineDate}T23:59:59+09:00`)
    : Number.NaN;

  const effectiveMs =
    Number.isFinite(parsedDeadline) && parsedDeadline < sevenDaysMs ? parsedDeadline : sevenDaysMs;
  return new Date(effectiveMs).toISOString();
}

export function getEffectiveGrantStatus(
  grant: Pick<DrawingGrant, 'status' | 'expiresAtIso'>,
  nowMs: number = Date.now()
): DrawingGrantStatus {
  if (grant.status === 'active' || grant.status === 'pending_nda') {
    const expMs = Date.parse(grant.expiresAtIso);
    if (Number.isFinite(expMs) && expMs <= nowMs) {
      return 'expired';
    }
  }
  return grant.status;
}

export function isSharedAccountName(name: string): boolean {
  const lowered = name.trim().toLowerCase();
  return /(공용|대표계정|공통|admin|info@|sales@|office@|master|단체)/i.test(lowered);
}

export function generateSessionCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = 'SES-';
  for (let i = 0; i < 6; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export async function computeSha256Hex(source: string): Promise<string> {
  try {
    const encoder = new TextEncoder();
    const data = encoder.encode(source);
    const hashBuf = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(hashBuf))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  } catch {
    // Fallback deterministic hex fingerprint if SubtleCrypto is unavailable
    let h1 = 0xdeadbeef;
    let h2 = 0x41c6ce57;
    for (let i = 0; i < source.length; i++) {
      const ch = source.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    return `${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`.repeat(4);
  }
}

export function maskPhoneNumber(rawPhone: string): { masked: string; last4: string } {
  const digits = rawPhone.replace(/\D/g, '');
  if (digits.length < 4) {
    return { masked: '010-****-0000', last4: '0000' };
  }
  const last4 = digits.slice(-4);
  const prefix = digits.slice(0, 3) || '010';
  return {
    masked: `${prefix}-****-${last4}`,
    last4,
  };
}

export function formatKoreanDateTime(iso: string): string {
  if (!iso) return '-';
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return iso;
  const d = new Date(ts);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${yyyy}.${mm}.${dd} ${hh}:${min}`;
}

export function formatDurationKorean(seconds: number): string {
  const safe = Math.max(0, Math.round(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  if (mins === 0) return `${secs}초`;
  return `${mins}분 ${String(secs).padStart(2, '0')}초`;
}

export function formatRemainingTime(expiresAtIso: string, nowMs: number = Date.now()): string {
  const expMs = Date.parse(expiresAtIso);
  if (!Number.isFinite(expMs)) return '-';
  const diffMs = expMs - nowMs;
  if (diffMs <= 0) return '열람 기간이 만료되었습니다';
  const totalHours = Math.floor(diffMs / (1000 * 60 * 60));
  const days = Math.floor(totalHours / 24);
  const hours = totalHours % 24;
  if (days > 0) return `D-${days} (${hours}시간 남음)`;
  const mins = Math.max(1, Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60)));
  return `${hours}시간 ${mins}분 남음`;
}

export function isSafeDrawingSrc(src: string): boolean {
  if (!src) return false;
  if (src.startsWith('builtin:')) return true;
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,/i.test(src)) return true;
  if (src.startsWith('https://')) return true;
  return false;
}
