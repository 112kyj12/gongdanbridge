export type PlanTier = 'free' | 'pro';

export type RegionKey =
  | '시화유통상가'
  | '시화 스틸랜드'
  | '수도권 유통상가'
  | '충청권 유통상가'
  | '영남권 유통상가'
  | '호남권 유통상가'
  | '시화공업단지'
  | '안산·반월공업단지'
  | '화성공업단지'
  | '인천 남동·주안공단'
  | '평택·오산공단'
  | '창원·김해·부산공단'
  | '구미·대구·울산공단'
  | '천안·아산·충청공단'
  | '광주·여수·호남공단'
  | '전국 공업단지';

export type BusinessCategory =
  // 가공·제조 전문
  | 'CNC 가공'
  | '밀링 가공'
  | '선반 가공'
  | '열처리'
  | '기계제작'
  | '도금·표면처리'
  | '워터젯·레이저'
  | '용접·제관'
  | '연마·방전·와이어'
  // 유통상가 입점 품목 (괄호 입점 점포수 제외)
  | '간판·광고·인쇄'
  | '고무제품'
  | '금융·보험'
  | '금형·목형·주물'
  | '기계 임가공'
  | '기계·공구'
  | '냉동·공조·보일러'
  | '닥트·보온·단열·천막'
  | '모타·펌프·감속기'
  | '배관자재'
  | '베어링·바퀴·프로파일'
  | '볼트·너트'
  | '비철금속·연마제'
  | '사무용기기·용품'
  | '세무·회계·컨설팅'
  | '송풍기·콤프레셔'
  | '아크릴·합성수지'
  | '안전용품·작업복'
  | '앵글·샤시·유리'
  | '용접기·용접봉·히터'
  | '무역·용역·문서대행'
  | '산업·운반·기계설비'
  | '유공압기기'
  | '윤활유·유화제품'
  | '자동제어·자동화'
  | '전기·소방·계장공사'
  | '전기·조명기자재'
  | '전자부품'
  | '중장비 대여'
  | '철강·철망·와이어'
  | '철물·잡화'
  | '컴퓨터·주변기기'
  | '토목·건축·도장'
  | '통신·네트워크장비'
  | '페인트·도료'
  | '포장자재·소모잡화'
  | '특송·화물운송'
  | '이화학기계·장치'
  | '화학·화공약품'
  | '환경오염방지기기'
  // 기존 호환 카테고리
  | '전기·전장제품'
  | '벨트·풀리·체인'
  | '키·핀·기계요소'
  | '절삭공구·초경'
  | '철강·비철금속'
  | '볼트·패스너'
  | '유압·공압'
  | '용달·물류'
  | '용달·화물·공장이사'
  | '공구·소모품';

export type CargoOperatorType = '용달차 업체' | '화물차 업체' | '공장이사 업체';

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  plan: PlanTier;
  cargoPartner?: boolean;
  companyName?: string;
  phone?: string;
  faxNumber?: string;
  favorites: string[];
  mainPartners?: string[];
  blocked?: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type BusinessApprovalStatus = 'approved' | 'pending' | 'rejected' | 'blocked';

export interface Business {
  id: string;
  ownerId: string;
  name: string;
  category: BusinessCategory;
  region?: string;
  zone: string;
  dong: string;
  hosu: string;
  roadAddress?: string;
  phone: string;
  fax?: string;
  email?: string;
  businessNumber?: string;
  businessLicenseFileName?: string;
  coverImageUrl?: string;
  representative?: string;
  description?: string;
  equipment?: string;
  materials?: string;
  hours?: string;
  sameDayReady: boolean;
  deliveryAvailable?: boolean;
  monthlyFee?: number;
  approvalStatus?: BusinessApprovalStatus;
  rejectionReason?: string;
  status: 'active' | 'hidden';
  isSample?: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type SiteNotificationType =
  | 'rfq_received'
  | 'drawing_invite'
  | 'quote_submitted'
  | 'vendor_selected'
  | 'system';

export interface SiteNotification {
  id: string;
  recipientUid: string;
  type: SiteNotificationType;
  title: string;
  body: string;
  linkTab?: 'drawing' | 'directory' | 'myhub';
  rfqId?: string;
  read: boolean;
  createdAtIso: string;
  createdAt?: unknown;
}

export interface BusinessReport {
  id: string;
  reporterUid: string;
  reporterName: string;
  businessId: string;
  businessName: string;
  businessOwnerId: string;
  reasonCategory: '허위 정보·사칭' | '도면 유출·부정 사용 의심' | '연락 두절·거래 불이행' | '스팸·부적절한 홍보' | '기타';
  details: string;
  status: 'pending' | 'reviewed' | 'resolved' | 'dismissed';
  adminNote?: string;
  createdAtIso: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PreRegistration {
  id: string;
  ownerId?: string;
  companyName: string;
  category: string;
  region: string;
  contactName: string;
  contactPhoneOrEmail: string;
  interestedFeatures: string[];
  memo?: string;
  status: 'new' | 'contacted' | 'registered';
  createdAtIso: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SiteAnnouncement {
  id: string;
  authorUid: string;
  authorName: string;
  title: string;
  body: string;
  pinned: boolean;
  status: 'active' | 'hidden';
  createdAtIso: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface BusinessLicenseDoc {
  id: string; // businessId
  ownerId: string;
  businessId: string;
  businessName: string;
  fileName: string;
  imageDataUrl: string;
  uploadedAtIso: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface QuoteLineItem {
  itemName: string;
  spec: string;
  material: string;
  quantity: number;
  unitPrice: number;
  amount: number;
}

export type QuoteVisibilityScope = 'designated_only' | 'partner_verified' | 'internal_only';

export interface Quote {
  id: string;
  ownerId: string;
  quoteNumber?: string;
  senderCompany: string;
  senderPhone?: string;
  targetBusinessId?: string;
  recipientCompany: string;
  recipientContact?: string;
  recipientEmail?: string;
  recipientFax?: string;
  deliveryMethod?: 'pdf' | 'email_pdf' | 'fax';
  deliveryDate?: string;
  notes?: string;
  watermarkText?: string;
  visibilityScope?: QuoteVisibilityScope;
  preventRedistribution?: boolean;
  drawingFileName?: string;
  drawingImageUrl?: string;
  items: QuoteLineItem[];
  supplyAmount: number;
  vatAmount: number;
  totalAmount: number;
  status: 'sent' | 'fax_queued' | 'fax_sent' | 'reviewing' | 'accepted';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Certificate {
  id: string;
  ownerId: string;
  targetBusinessId?: string;
  certNumber: string;
  issuerCompany: string;
  recipientCompany: string;
  itemName: string;
  materialSpec: string;
  lotNumber: string;
  quantity?: string;
  deliveryMethod: 'pdf' | 'email_pdf' | 'fax';
  recipientEmail?: string;
  faxNumber?: string;
  inspectionSummary?: string;
  judgment: '합격' | '조건부합격';
  status: 'issued' | 'fax_queued' | 'fax_sent';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface DocumentDispatchLog {
  id: string;
  ownerId: string;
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
  dispatchedAtIso: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AdBanner {
  id: string;
  ownerId: string;
  companyName: string;
  headline: string;
  subcopy?: string;
  region?: string;
  targetRegions?: string[];
  zone?: string;
  dongHosu?: string;
  phone: string;
  placement: 'top_banner' | 'feed_card' | 'both';
  monthlyFee?: number;
  status: 'active' | 'paused';
  imageUrl?: string;
  isSample?: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Review {
  id: string;
  ownerId: string;
  businessId: string;
  reviewerName: string;
  rating: number;
  satisfactionLabel: '최고예요' | '만족해요' | '보통이에요' | '아쉬워요';
  comment: string;
  ownerReply?: string;
  ownerReplyAtIso?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface BusinessMetricEvent {
  id: string;
  businessId: string;
  businessOwnerId: string;
  eventType: 'view' | 'call' | 'message';
  actorUid: string;
  dateKey: string; // YYYY-MM-DD
  createdAt?: unknown;
}

export interface FieldRequest {
  id: string;
  ownerId: string;
  companyName: string;
  requestType: CargoOperatorType;
  vehicleSpec?: string;
  title: string;
  description?: string;
  region?: string;
  zone?: string;
  dongHosu?: string;
  phone: string;
  urgent: boolean;
  monthlyFee?: number;
  status: 'open' | 'matched';
  isSample?: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface DevMessage {
  id: string;
  ownerId: string;
  senderName: string;
  category: '기능 제안' | '정보 수정요청' | '광고·제휴 문의' | '오류 신고' | '기타';
  title: string;
  replyContact?: string;
  body: string;
  status: 'received' | 'reviewing' | 'replied';
  adminReply?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CargoInquiry {
  id: string;
  ownerId: string;
  targetOperatorId: string;
  targetCompanyName: string;
  targetPhone?: string;
  senderName: string;
  senderPhone: string;
  cargoItemName: string;
  totalWeightKg: number;
  dimensionsText: string;
  packageCount?: string;
  loadingMethod?: string;
  originPlace?: string;
  destPlace?: string;
  recommendedVehicle?: string;
  notes?: string;
  quotedPrice?: number;
  operatorReply?: string;
  status: 'requested' | 'quoted' | 'confirmed';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type BusinessPostType =
  | '작업 포트폴리오'
  | '사업장 홍보'
  | '설비·재고 안내'
  | '할인·이벤트';

export interface BusinessPost {
  id: string;
  ownerId: string;
  businessId: string;
  businessName: string;
  postType: BusinessPostType;
  title: string;
  content: string;
  workSpec?: string;
  photoNames: string[];
  status: 'active' | 'hidden';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type PaymentProductType =
  | 'pro_subscription'
  | 'cargo_partner'
  | 'ad_banner'
  | 'expo_booth';
export type PaymentMethodType = 'card' | 'bank_transfer' | 'easy_pay';
export type PaymentBillingCycle = 'monthly' | 'yearly';
export type PaymentOrderStatus = 'pending_deposit' | 'payment_requested' | 'paid' | 'cancelled';

export interface PaymentOrder {
  id: string;
  ownerId: string;
  orderNumber: string;
  productType: PaymentProductType;
  productName: string;
  billingCycle: PaymentBillingCycle;
  paymentMethod: PaymentMethodType;
  supplyAmount: number;
  vatAmount: number;
  totalAmount: number;
  payerName: string;
  payerPhone: string;
  businessNumber?: string;
  taxInvoiceEmail?: string;
  memo?: string;
  status: PaymentOrderStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type ScrapCategory = '철스크랩' | '구리·신주' | '스텐·알루미늄' | '특수·기타';

export interface ScrapPriceItem {
  id: string;
  category: ScrapCategory;
  name: string;
  gradeSpec: string;
  pricePerKg: number;
  previousPricePerKg: number;
  changeAmount: number;
  changePercent: number;
  note?: string;
}

export interface ScrapPriceSource {
  title: string;
  uri: string;
}

export interface ScrapDailySnapshot {
  id: string;
  dateKey: string;
  updatedBy?: string;
  sourceType: 'live_search' | 'admin_manual';
  marketSummary: string;
  items: ScrapPriceItem[];
  sources: ScrapPriceSource[];
  status: 'published';
  updatedAtText?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type AuctionCondition = '신품·미사용' | 'A급 중고' | '현장 가동중' | '수리·부품용';

export interface MachineryAuction {
  id: string;
  ownerId: string;
  sellerCompany: string;
  sellerPhone: string;
  region: string;
  title: string;
  manufacturer: string;
  modelYear: string;
  condition: AuctionCondition;
  description: string;
  imageUrl?: string;
  startPrice: number;
  bidStep: number;
  buyoutPrice?: number;
  currentBid: number;
  bidCount: number;
  highestBidderId?: string;
  highestBidderName?: string;
  endsAtIso: string;
  status: 'active' | 'closed';
  isSample?: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AuctionBid {
  id: string;
  auctionId: string;
  ownerId: string;
  bidderName: string;
  amount: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ExpoItem {
  id: string;
  ownerId: string;
  slotIndex: 1 | 2 | 3;
  companyName: string;
  region: string;
  category: string;
  productName: string;
  specSummary: string;
  description: string;
  priceLabel?: string;
  phone: string;
  imageUrl?: string;
  registrationFee: number;
  paymentOrderNumber?: string;
  status: 'active' | 'hidden';
  isSample?: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type GoindolCategory =
  | '레이저 고인물'
  | '선반 고인물'
  | 'CNC 고인물'
  | '용접 고인물'
  | '밀링 고인물'
  | '기계제작 고인물';

export const GOINDOL_CATEGORIES: GoindolCategory[] = [
  '레이저 고인물',
  '선반 고인물',
  'CNC 고인물',
  '용접 고인물',
  '밀링 고인물',
  '기계제작 고인물',
];

export interface GoindolPost {
  id: string;
  ownerId: string;
  authorName: string;
  authorCompany?: string;
  category: GoindolCategory;
  title: string;
  content: string;
  specTag?: string;
  imageUrl?: string;
  likeCount: number;
  status: 'active' | 'hidden';
  isSample?: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface GoindolComment {
  id: string;
  postId: string;
  ownerId: string;
  authorName: string;
  content: string;
  status: 'active';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface DirectThread {
  id: string;
  participants: string[];
  initiatorId: string;
  initiatorName: string;
  receiverId: string;
  receiverName: string;
  businessId: string;
  businessName: string;
  lastMessage: string;
  lastSenderId: string;
  initiatorLastReadAt?: unknown;
  receiverLastReadAt?: unknown;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type BuddyGroup = '자주 찾는 친구' | '일반 친구';

export interface BuddyContact {
  id: string;
  ownerId: string;
  friendUid: string;
  friendName: string;
  companyName?: string;
  region?: string;
  group: BuddyGroup;
  memo?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface BuddyPublicProfile {
  uid: string;
  displayName: string;
  companyName?: string;
  region?: string;
  buddyId: string;
  updatedAt?: unknown;
}

export interface DirectMessage {
  id: string;
  threadId: string;
  participants: string[];
  senderId: string;
  senderName: string;
  body: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type BambooMood =
  | '오늘 하루 하소연'
  | '살면서 힘든 고민'
  | '현장·거래처 속풀이'
  | '가족·인간관계'
  | '그래도 힘나는 이야기';

export const BAMBOO_MOODS: BambooMood[] = [
  '오늘 하루 하소연',
  '살면서 힘든 고민',
  '현장·거래처 속풀이',
  '가족·인간관계',
  '그래도 힘나는 이야기',
];

export interface BambooPost {
  id: string;
  ownerId: string;
  anonymousName: string;
  mood: BambooMood;
  title: string;
  content: string;
  empathyCount: number;
  status: 'active' | 'hidden';
  isSample?: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface BambooComment {
  id: string;
  postId: string;
  ownerId: string;
  anonymousName: string;
  content: string;
  status: 'active';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type JobPostingType = '구인 (업체 모집)' | '구직 (기술인 지원)';

export const INDUSTRIAL_COMPLEX_REGIONS = [
  '시화·반월 국가산단',
  '인천 남동·주안산단',
  '화성·평택·경기남부',
  '창원·김해·부산산단',
  '구미·대구·울산산단',
  '천안·아산·충청산단',
  '광주·여수·호남산단',
  '기타 전국 공단',
] as const;

export type IndustrialComplexRegion = (typeof INDUSTRIAL_COMPLEX_REGIONS)[number];

export const JOB_CATEGORIES = [
  'CNC 가공',
  '밀링 가공',
  '선반 가공',
  '용접',
  '절곡·판금',
  '레이저·워터젯',
  '용접·제관',
  '연마·방전·와이어',
  '프레스·금형',
  '열처리·도금',
  '기계제작·조립',
  '전기·전장·자동화',
  '설계·품질·관리',
  '생산·납품·물류',
] as const;

export type JobCategory = (typeof JOB_CATEGORIES)[number];

export interface JobPosting {
  id: string;
  ownerId: string;
  postType: JobPostingType;
  complexRegion: string;
  jobCategory: string;
  companyOrAuthorName: string;
  title: string;
  salaryText: string;
  experienceLevel: string;
  workType: string;
  description: string;
  phone: string;
  imageUrl?: string;
  isFree: true;
  status: 'open' | 'closed';
  isSample?: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}
