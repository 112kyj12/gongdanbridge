import React, { useMemo, useState } from 'react';
import {
  ArrowUpDown,
  Bookmark,
  Building2,
  Camera,
  CheckCircle2,
  ExternalLink,
  Factory,
  FileImage,
  FileText,
  Handshake,
  Lock,
  MapPin,
  MessageSquare,
  Navigation,
  Pencil,
  PhoneCall,
  Plus,
  Star,
  Trash2,
  Truck,
  Upload,
  UserCheck,
  UserPlus,
  Wrench,
  X,
} from 'lucide-react';
import type {
  AdBanner,
  Business,
  BusinessCategory,
  BusinessPost,
  Certificate,
  PlanTier,
  Quote,
  RegionKey,
  Review,
} from '../types/sihwa';
import {
  BUSINESS_CATEGORIES,
  DISTRIBUTION_REGIONS,
  getZonesForRegion,
  INDUSTRIAL_COMPLEX_REGION_KEYS,
  isAdVisibleInRegion,
  isCargoCategory,
  REGION_OPTIONS,
} from '../data/sihwaSeed';
import {
  buildGoogleMapsLink,
  buildKakaoNaviLink,
  downloadCertificatePdf,
  downloadQuotePdf,
  normalizeTelHref,
} from '../utils/pdfGenerator';
import { computeBusinessTrust } from '../utils/trustMetrics';
import { compressImageFileToDataUrl } from '../utils/imageUpload';
import { findSimilarBusinesses, scoreBusinessMatch } from '../utils/fuzzySearch';
import { AdBannerSlider } from './AdBannerSlider';
import { getCachedPostPhoto } from './BusinessPortfolioPanel';
import { HorizontalScrollBar } from './HorizontalScrollBar';

const LICENSE_CACHE_PREFIX = 'sihwa_biz_license_v1_';

interface DirectorySectionProps {
  businesses: Business[];
  posts: BusinessPost[];
  favorites: string[];
  mainPartners: string[];
  buddyFriendUids: string[];
  ads: AdBanner[];
  quotes: Quote[];
  certificates: Certificate[];
  reviews: Review[];
  selectedRegion: string;
  onChangeRegion: (region: string) => void;
  externalSearchTerm?: string;
  onChangeExternalSearchTerm?: (term: string) => void;
  currentUserId: string | null;
  userPlan: PlanTier;
  onToggleFavorite: (businessId: string) => void;
  onToggleMainPartner: (businessId: string) => void;
  onAddBuddy: (business: Business) => void;
  onSaveBusiness: (
    payload: Omit<Business, 'id' | 'ownerId' | 'createdAt' | 'updatedAt' | 'status'>,
    editId?: string
  ) => Promise<Business | undefined>;
  onDeleteBusiness: (businessId: string) => Promise<void>;
  onStartPortfolio: (business: Business) => void;
  onStartQuote: (business: Business) => void;
  onStartCertificate: (business: Business) => void;
  onStartReviews: (business: Business) => void;
  onOpenMessage: (business: Business) => void;
  onTrackCall?: (business: Business) => void;
  onOpenRegisterFromExternal: boolean;
  onCloseRegisterExternal: () => void;
  onRequireSignIn: () => void;
  onNavigateAdManage: () => void;
  completedTradeCountByBiz?: Record<string, number>;
  onRequestRfqWithBusiness?: (business: Business) => void;
  onStartNewRfq?: () => void;
  onUploadBusinessLicense?: (
    businessId: string,
    businessName: string,
    fileName: string,
    imageDataUrl: string
  ) => Promise<void>;
}

export const DirectorySection: React.FC<DirectorySectionProps> = ({
  businesses,
  posts,
  favorites,
  mainPartners,
  buddyFriendUids,
  ads,
  quotes,
  certificates,
  reviews,
  selectedRegion,
  onChangeRegion,
  externalSearchTerm,
  onChangeExternalSearchTerm,
  currentUserId,
  onToggleFavorite,
  onToggleMainPartner,
  onAddBuddy,
  onSaveBusiness,
  onDeleteBusiness,
  onStartPortfolio,
  onStartQuote,
  onOpenMessage,
  onTrackCall,
  onOpenRegisterFromExternal,
  onCloseRegisterExternal,
  onRequireSignIn,
  onNavigateAdManage,
  completedTradeCountByBiz = {},
  onRequestRfqWithBusiness,
  onStartNewRfq,
  onUploadBusinessLicense,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const effectiveSearchTerm = externalSearchTerm !== undefined ? externalSearchTerm : searchTerm;
  const updateSearchTerm = (val: string) => {
    setSearchTerm(val);
    onChangeExternalSearchTerm?.(val);
  };

  const [selectedCategory, setSelectedCategory] = useState<string>('전체');
  const [onlySameDay, setOnlySameDay] = useState(false);
  const [onlyDelivery, setOnlyDelivery] = useState(false);
  const [onlyWithTrades, setOnlyWithTrades] = useState(false);
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [onlyMine, setOnlyMine] = useState(false);
  const [sortBy, setSortBy] = useState<'recent' | 'rating' | 'trades'>('recent');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingBusiness, setEditingBusiness] = useState<Business | null>(null);
  const [justCreatedBusiness, setJustCreatedBusiness] = useState<Business | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formStep, setFormStep] = useState<1 | 2 | 3>(1);
  const [agreedTerms, setAgreedTerms] = useState(false);

  // Form states
  const [name, setName] = useState('');
  const [category, setCategory] = useState<BusinessCategory>('기계·공구');
  const [region, setRegion] = useState<RegionKey>(
    selectedRegion !== '전체' && REGION_OPTIONS.includes(selectedRegion as RegionKey)
      ? (selectedRegion as RegionKey)
      : REGION_OPTIONS[0]
  );
  const [zone, setZone] = useState<string>(getZonesForRegion(REGION_OPTIONS[0])[0]);
  const [dong, setDong] = useState('');
  const [hosu, setHosu] = useState('');
  const [roadAddress, setRoadAddress] = useState('');
  const [phone, setPhone] = useState('');
  const [fax, setFax] = useState('');
  const [email, setEmail] = useState('');
  const [businessNumber, setBusinessNumber] = useState('');
  const [businessLicenseFileName, setBusinessLicenseFileName] = useState('');
  const [licensePreviewUrl, setLicensePreviewUrl] = useState<string | null>(null);
  const [coverImageUrl, setCoverImageUrl] = useState('');
  const [representative, setRepresentative] = useState('');
  const [description, setDescription] = useState('');
  const [equipment, setEquipment] = useState('');
  const [materials, setMaterials] = useState('');
  const [hours, setHours] = useState('08:30 - 18:30');
  const [sameDayReady, setSameDayReady] = useState(true);
  const [deliveryAvailable, setDeliveryAvailable] = useState(false);

  const showRegisterModal = isModalOpen || onOpenRegisterFromExternal;

  const modalZoneOptions = useMemo(() => getZonesForRegion(region), [region]);

  const reviewsByBusiness = useMemo(() => {
    const map: Record<string, Review[]> = {};
    for (const r of reviews) {
      if (!map[r.businessId]) map[r.businessId] = [];
      map[r.businessId].push(r);
    }
    return map;
  }, [reviews]);

  const postsByBusiness = useMemo(() => {
    const map: Record<string, BusinessPost[]> = {};
    for (const p of posts) {
      if (p.status !== 'active' && p.ownerId !== currentUserId) continue;
      if (!map[p.businessId]) map[p.businessId] = [];
      map[p.businessId].push(p);
    }
    return map;
  }, [posts, currentUserId]);

  const openCreateModal = () => {
    if (!currentUserId) {
      onRequireSignIn();
      return;
    }
    const defaultRegion: RegionKey =
      selectedRegion !== '전체' && REGION_OPTIONS.includes(selectedRegion as RegionKey)
        ? (selectedRegion as RegionKey)
        : REGION_OPTIONS[0];

    setEditingBusiness(null);
    setJustCreatedBusiness(null);
    setName('');
    setCategory('기계·공구');
    setRegion(defaultRegion);
    setZone(getZonesForRegion(defaultRegion)[0]);
    setDong('');
    setHosu('');
    setRoadAddress('');
    setPhone('');
    setFax('');
    setEmail('');
    setBusinessNumber('');
    setBusinessLicenseFileName('');
    setLicensePreviewUrl(null);
    setCoverImageUrl('');
    setRepresentative('');
    setDescription('');
    setEquipment('');
    setMaterials('');
    setHours('08:30 - 18:30');
    setSameDayReady(true);
    setDeliveryAvailable(false);
    setFormStep(1);
    setAgreedTerms(false);
    setFormError(null);
    setIsModalOpen(true);
  };

  const openEditModal = (biz: Business) => {
    const bizRegion: RegionKey =
      biz.region && REGION_OPTIONS.includes(biz.region as RegionKey)
        ? (biz.region as RegionKey)
        : REGION_OPTIONS[0];
    setEditingBusiness(biz);
    setJustCreatedBusiness(null);
    setName(biz.name);
    setCategory(isCargoCategory(biz.category) ? '용달·화물·공장이사' : biz.category);
    setRegion(bizRegion);
    setZone(biz.zone || getZonesForRegion(bizRegion)[0]);
    setDong(biz.dong);
    setHosu(biz.hosu);
    setRoadAddress(biz.roadAddress || '');
    setPhone(biz.phone);
    setFax(biz.fax || '');
    setEmail(biz.email || '');
    setBusinessNumber(biz.businessNumber || '');
    setBusinessLicenseFileName(biz.businessLicenseFileName || '');
    setCoverImageUrl(biz.coverImageUrl || '');
    try {
      const cached = localStorage.getItem(`${LICENSE_CACHE_PREFIX}${biz.name}_${biz.dong}_${biz.hosu}`);
      setLicensePreviewUrl(cached || null);
    } catch {
      setLicensePreviewUrl(null);
    }
    setRepresentative(biz.representative || '');
    setDescription(biz.description || '');
    setEquipment(biz.equipment || '');
    setMaterials(biz.materials || '');
    setHours(biz.hours || '08:30 - 18:30');
    setSameDayReady(biz.sameDayReady);
    setDeliveryAvailable(Boolean(biz.deliveryAvailable));
    setFormStep(1);
    setAgreedTerms(false);
    setFormError(null);
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingBusiness(null);
    setJustCreatedBusiness(null);
    setFormStep(1);
    setAgreedTerms(false);
    setFormError(null);
    onCloseRegisterExternal();
  };

  const handleLicenseFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageFileToDataUrl(file, {
        maxWidth: 960,
        maxHeight: 1200,
        maxChars: 240000,
      });
      setBusinessLicenseFileName(file.name.slice(0, 120));
      setLicensePreviewUrl(dataUrl);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : '이미지 처리 중 오류가 발생했습니다.');
    }
  };

  const handleCoverPhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageFileToDataUrl(file, {
        maxWidth: 960,
        maxHeight: 640,
        maxChars: 200000,
      });
      setCoverImageUrl(dataUrl);
      setFormError(null);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : '대표 사진 처리 중 오류가 발생했습니다.');
    } finally {
      e.target.value = '';
    }
  };

  const myRegisteredCount = useMemo(
    () => businesses.filter((b) => !b.isSample && b.ownerId === currentUserId).length,
    [businesses, currentUserId]
  );

  const handleNextStep = () => {
    setFormError(null);
    if (formStep === 1) {
      if (!name.trim()) {
        setFormError('상호명을 입력해 주세요.');
        return;
      }
      setFormStep(2);
      return;
    }
    if (formStep === 2) {
      if (phone.trim().length < 7) {
        setFormError('대표 전화번호(7자 이상)를 정확히 입력해 주세요.');
        return;
      }
      setFormStep(3);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUserId) {
      onRequireSignIn();
      return;
    }
    if (formStep < 3) {
      handleNextStep();
      return;
    }
    if (!name.trim()) {
      setFormStep(1);
      setFormError('상호명을 입력해 주세요.');
      return;
    }
    if (phone.trim().length < 7) {
      setFormStep(2);
      setFormError('대표 전화번호(7자 이상)를 정확히 입력해 주세요.');
      return;
    }
    if (!agreedTerms) {
      setFormError('사업장 정보 공개 및 이용약관 동의 체크박스를 직접 선택해 주세요.');
      return;
    }

    setSaving(true);
    setFormError(null);
    try {
      const trimmedName = name.trim().slice(0, 100);
      const trimmedDong = dong.trim().slice(0, 30);
      const trimmedHosu = hosu.trim().slice(0, 30);

      if (licensePreviewUrl) {
        try {
          localStorage.setItem(
            `${LICENSE_CACHE_PREFIX}${trimmedName}_${trimmedDong}_${trimmedHosu}`,
            licensePreviewUrl
          );
        } catch {
          // ignore localStorage quota errors
        }
      }

      const created = await onSaveBusiness(
        {
          name: trimmedName,
          category,
          region: region.slice(0, 60),
          zone: zone.trim().slice(0, 60),
          dong: trimmedDong,
          hosu: trimmedHosu,
          roadAddress: roadAddress.trim().slice(0, 200),
          phone: phone.trim().slice(0, 30),
          fax: fax.trim().slice(0, 30),
          email: email.trim().slice(0, 160),
          businessNumber: businessNumber.trim().slice(0, 30),
          businessLicenseFileName: businessLicenseFileName.trim().slice(0, 120),
          coverImageUrl: coverImageUrl || undefined,
          representative: representative.trim().slice(0, 50),
          description: description.trim().slice(0, 600),
          equipment: equipment.trim().slice(0, 300),
          materials: materials.trim().slice(0, 300),
          hours: hours.trim().slice(0, 60),
          sameDayReady,
          deliveryAvailable,
          monthlyFee: 0,
        },
        editingBusiness?.id
      );

      const savedBizId = editingBusiness?.id || created?.id;
      if (savedBizId && licensePreviewUrl && onUploadBusinessLicense) {
        try {
          await onUploadBusinessLicense(
            savedBizId,
            trimmedName,
            businessLicenseFileName.trim() || '사업자등록증.jpg',
            licensePreviewUrl
          );
        } catch (licenseErr) {
          console.error('Business license upload failed:', licenseErr);
        }
      }

      if (!editingBusiness && created) {
        setJustCreatedBusiness(created);
      } else {
        closeModal();
      }
    } catch (err) {
      setFormError(err instanceof Error ? err.message : '저장 중 오류가 발생했습니다.');
    } finally {
      setSaving(false);
    }
  };

  const visibleBusinesses = useMemo(
    () =>
      businesses.filter((b) => {
        if (b.approvalStatus === 'blocked' || b.approvalStatus === 'rejected') {
          return Boolean(currentUserId && b.ownerId === currentUserId);
        }
        return true;
      }),
    [businesses, currentUserId]
  );

  const filteredBusinesses = useMemo(() => {
    const q = effectiveSearchTerm.trim();
    const matched: Array<{ biz: Business; score: number }> = [];

    for (const b of visibleBusinesses) {
      const bizRegion = b.region || '시화유통상가';
      if (selectedRegion === '전국 공업단지') {
        const isIndustrialComplex =
          bizRegion === '전국 공업단지' ||
          (INDUSTRIAL_COMPLEX_REGION_KEYS as readonly string[]).includes(bizRegion);
        if (!isIndustrialComplex) continue;
      } else if (selectedRegion !== '전체' && bizRegion !== selectedRegion) {
        continue;
      }
      if (
        selectedCategory !== '전체' &&
        (isCargoCategory(selectedCategory)
          ? !isCargoCategory(b.category)
          : b.category !== selectedCategory)
      ) {
        continue;
      }
      if (onlySameDay && !b.sameDayReady) continue;
      if (onlyDelivery && !b.deliveryAvailable) continue;
      if (onlyWithTrades && (completedTradeCountByBiz[b.id] || 0) <= 0) continue;
      if (onlyFavorites && !favorites.includes(b.id)) continue;
      if (onlyMine && (!currentUserId || b.ownerId !== currentUserId || b.isSample)) continue;

      if (!q) {
        matched.push({ biz: b, score: 1 });
        continue;
      }
      const score = scoreBusinessMatch(b, postsByBusiness[b.id] || [], q);
      if (score > 0) {
        matched.push({ biz: b, score });
      }
    }

    matched.sort((a, b) => {
      if (sortBy === 'rating') {
        const ta = computeBusinessTrust(reviewsByBusiness[a.biz.id] || []);
        const tb = computeBusinessTrust(reviewsByBusiness[b.biz.id] || []);
        if (tb.avgRating !== ta.avgRating) return tb.avgRating - ta.avgRating;
        if (tb.reviewCount !== ta.reviewCount) return tb.reviewCount - ta.reviewCount;
        return tb.temperature - ta.temperature;
      }
      if (sortBy === 'trades') {
        const ca = completedTradeCountByBiz[a.biz.id] || 0;
        const cb = completedTradeCountByBiz[b.biz.id] || 0;
        if (cb !== ca) return cb - ca;
        const ta = computeBusinessTrust(reviewsByBusiness[a.biz.id] || []);
        const tb = computeBusinessTrust(reviewsByBusiness[b.biz.id] || []);
        return tb.avgRating - ta.avgRating;
      }
      if (q && b.score !== a.score) return b.score - a.score;
      return 0;
    });

    return matched.map((m) => m.biz);
  }, [
    visibleBusinesses,
    postsByBusiness,
    reviewsByBusiness,
    completedTradeCountByBiz,
    effectiveSearchTerm,
    selectedRegion,
    selectedCategory,
    onlySameDay,
    onlyDelivery,
    onlyWithTrades,
    onlyFavorites,
    onlyMine,
    sortBy,
    currentUserId,
    favorites,
  ]);

  const similarBusinesses = useMemo(() => {
    if (filteredBusinesses.length > 0 || visibleBusinesses.length === 0) return [];
    return findSimilarBusinesses(
      visibleBusinesses,
      postsByBusiness,
      effectiveSearchTerm || selectedCategory !== '전체'
        ? `${effectiveSearchTerm} ${selectedCategory === '전체' ? '' : selectedCategory}`
        : '',
      selectedRegion,
      4
    );
  }, [
    filteredBusinesses.length,
    visibleBusinesses,
    postsByBusiness,
    effectiveSearchTerm,
    selectedCategory,
    selectedRegion,
  ]);

  const feedAds = useMemo(
    () =>
      ads.filter(
        (a) =>
          a.status === 'active' &&
          (a.placement === 'feed_card' || a.placement === 'both') &&
          isAdVisibleInRegion(a, selectedRegion)
      ),
    [ads, selectedRegion]
  );

  return (
    <section className="space-y-4">
      {/* Unified 2-Step Filter Card: 권역 (유통상가·공업단지) -> 업종 + 빠른필터 */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-3 min-w-0">
        {/* Step 1: 권역 선택 (Single Unified Location) */}
        <div className="space-y-2 min-w-0">
          <HorizontalScrollBar
            ariaLabel="유통상가 권역 선택"
            label={
              <span className="inline-flex items-center gap-1 text-[13px] font-bold text-slate-800 w-[72px] shrink-0">
                <MapPin className="w-4 h-4 text-blue-700 shrink-0" />
                유통상가
              </span>
            }
            contentClassName="gap-2"
          >
            {['전체', ...DISTRIBUTION_REGIONS].map((reg) => (
              <button
                key={reg}
                type="button"
                onClick={() => onChangeRegion(reg)}
                className={`px-3.5 py-2 min-h-[44px] text-[14px] font-semibold rounded-xl border transition-colors whitespace-nowrap shrink-0 ${
                  selectedRegion === reg
                    ? 'bg-slate-900 border-slate-900 text-white font-bold'
                    : 'bg-white border-slate-300 text-slate-800 hover:bg-slate-50'
                }`}
              >
                {reg === '전체' ? '전국 전체' : reg}
              </button>
            ))}
          </HorizontalScrollBar>

          <HorizontalScrollBar
            ariaLabel="공업단지 권역 선택"
            label={
              <span className="inline-flex items-center gap-1 text-[13px] font-bold text-slate-800 w-[72px] shrink-0">
                <Factory className="w-4 h-4 text-slate-700 shrink-0" />
                공업단지
              </span>
            }
            contentClassName="gap-2"
          >
            {['전국 공업단지', ...INDUSTRIAL_COMPLEX_REGION_KEYS].map((reg) => (
              <button
                key={reg}
                type="button"
                onClick={() => onChangeRegion(reg)}
                className={`px-3.5 py-2 min-h-[44px] text-[14px] font-semibold rounded-xl border transition-colors whitespace-nowrap shrink-0 ${
                  selectedRegion === reg
                    ? 'bg-slate-900 border-slate-900 text-white font-bold'
                    : 'bg-white border-slate-300 text-slate-800 hover:bg-slate-50'
                }`}
              >
                {reg === '전국 공업단지' ? '전국 전체' : reg}
              </button>
            ))}
          </HorizontalScrollBar>
        </div>

        {/* Step 2: 업종 선택 */}
        <div className="pt-3 border-t border-slate-200 min-w-0">
          <HorizontalScrollBar
            ariaLabel="업종 선택"
            label={<span className="text-[13px] font-bold text-slate-800 w-[72px] shrink-0">업종</span>}
            contentClassName="gap-2"
          >
            {['전체', ...BUSINESS_CATEGORIES].map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-3.5 py-2 min-h-[44px] text-[14px] rounded-xl border transition-colors whitespace-nowrap shrink-0 ${
                  selectedCategory === cat
                    ? 'bg-slate-900 border-slate-900 text-white font-bold'
                    : 'bg-white border-slate-300 text-slate-800 font-semibold hover:bg-slate-50'
                }`}
              >
                {cat}
              </button>
            ))}
          </HorizontalScrollBar>
        </div>

        {/* Quick Filter Chips (당일·긴급 lives ONLY here; unified 관심업체 label) */}
        <div className="pt-3 border-t border-slate-200 min-w-0">
          <HorizontalScrollBar
            ariaLabel="빠른 필터 메뉴"
            label={<span className="text-[13px] font-bold text-slate-800 w-[72px] shrink-0">빠른필터</span>}
            contentClassName="gap-2"
          >
            <button
              type="button"
              onClick={() => setOnlySameDay((v) => !v)}
              className={`px-3.5 py-2 min-h-[44px] text-[14px] font-semibold rounded-xl border transition-colors whitespace-nowrap shrink-0 ${
                onlySameDay
                  ? 'bg-slate-900 border-slate-900 text-white font-bold'
                  : 'bg-white border-slate-300 text-slate-800 hover:bg-slate-50'
              }`}
            >
              당일·긴급
            </button>
            <button
              type="button"
              onClick={() => setOnlyDelivery((v) => !v)}
              className={`px-3.5 py-2 min-h-[44px] text-[14px] font-semibold rounded-xl border transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 ${
                onlyDelivery
                  ? 'bg-slate-900 border-slate-900 text-white font-bold'
                  : 'bg-white border-slate-300 text-slate-800 hover:bg-slate-50'
              }`}
            >
              <Truck className="w-4 h-4" />
              배송·배달 가능
            </button>
            <button
              type="button"
              onClick={() => setOnlyWithTrades((v) => !v)}
              className={`px-3.5 py-2 min-h-[44px] text-[14px] font-semibold rounded-xl border transition-colors whitespace-nowrap shrink-0 ${
                onlyWithTrades
                  ? 'bg-slate-900 border-slate-900 text-white font-bold'
                  : 'bg-white border-slate-300 text-slate-800 hover:bg-slate-50'
              }`}
            >
              거래 이력 있는 업체
            </button>
            <button
              type="button"
              onClick={() => setOnlyFavorites((v) => !v)}
              className={`px-3.5 py-2 min-h-[44px] text-[14px] font-semibold rounded-xl border transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                onlyFavorites
                  ? 'bg-slate-900 border-slate-900 text-white font-bold'
                  : 'bg-white border-slate-300 text-slate-800 hover:bg-slate-50'
              }`}
            >
              <Bookmark className="w-4 h-4" />
              관심업체{favorites.length > 0 ? ` (${favorites.length})` : ''}
            </button>
            {currentUserId && myRegisteredCount > 0 && (
              <button
                type="button"
                onClick={() => setOnlyMine((v) => !v)}
                className={`px-3.5 py-2 min-h-[44px] text-[14px] font-semibold rounded-xl border transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                  onlyMine
                    ? 'bg-slate-900 border-slate-900 text-white font-bold'
                    : 'bg-white border-slate-300 text-slate-800 hover:bg-slate-50'
                }`}
              >
                <Camera className="w-4 h-4" />
                내 사업장 ({myRegisteredCount})
              </button>
            )}
          </HorizontalScrollBar>
        </div>
      </div>

      {/* Results Header & Sorting */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[15px] text-slate-800 px-1">
        <span className="font-bold text-slate-950">
          {selectedRegion === '전체'
            ? '전국 유통상가·공업단지'
            : selectedRegion === '전국 공업단지'
            ? '전국 공업단지 전체'
            : selectedRegion}{' '}
          {filteredBusinesses.length > 0 ? (
            <>
              사업장{' '}
              <strong className="text-blue-700 font-mono-num">{filteredBusinesses.length}</strong>곳
            </>
          ) : (
            <span className="text-slate-600 font-semibold">사업장 등록 준비 중</span>
          )}
        </span>
        <div className="flex items-center gap-1.5">
          <ArrowUpDown className="w-4 h-4 text-slate-600 shrink-0" />
          {(
            [
              { id: 'rating', label: '평점순' },
              { id: 'trades', label: '거래 많은 순' },
              { id: 'recent', label: '최근 등록순' },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setSortBy(opt.id)}
              className={`px-3.5 py-2 min-h-[44px] text-[13px] font-bold rounded-xl transition-colors whitespace-nowrap ${
                sortBy === opt.id
                  ? 'bg-slate-900 text-white'
                  : 'bg-white border border-slate-300 text-slate-700 hover:bg-slate-50'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Full-Width Mobile Cards (1-col Mobile / 2-col Tablet / 3-col Desktop / 4-col Wide) */}
      {visibleBusinesses.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl py-6 px-5 text-center space-y-3">
          <Building2 className="w-8 h-8 text-slate-600 mx-auto" />
          <div className="space-y-1">
            <p className="text-base font-bold text-slate-950">
              아직 등록된 사업장이 없습니다
            </p>
            <p className="text-[15px] text-slate-600 max-w-md mx-auto break-keep">
              초기 업체 무료 등록 기간입니다. 상단 사업장 등록 버튼으로 업체를 올리거나 견적 요청을 바로 시작해 보세요.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            <button
              type="button"
              onClick={openCreateModal}
              className="min-h-[44px] px-5 py-2.5 text-[15px] font-bold border border-slate-300 bg-white text-slate-900 rounded-xl hover:bg-slate-50 inline-flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              첫 사업장 등록하기
            </button>
            {onStartNewRfq && (
              <button
                type="button"
                onClick={onStartNewRfq}
                className="min-h-[44px] px-5 py-2.5 text-[15px] font-bold bg-orange-600 text-white rounded-xl hover:bg-orange-700 inline-flex items-center gap-1.5"
              >
                <FileText className="w-4 h-4" />
                견적 요청
              </button>
            )}
          </div>
        </div>
      ) : filteredBusinesses.length === 0 ? (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200/90 rounded-2xl py-6 px-5 text-center space-y-3">
            <Building2 className="w-8 h-8 text-slate-500 mx-auto" />
            <p className="text-base font-bold text-slate-950">
              {effectiveSearchTerm.trim()
                ? `'${effectiveSearchTerm.trim()}' 검색 조건에 맞는 사업장이 없습니다`
                : '선택한 필터 조건에 맞는 사업장이 없습니다'}
            </p>
            <p className="text-[14px] text-slate-600 break-keep max-w-lg mx-auto">
              조건을 초기화하거나 견적 요청을 등록해 여러 가공·자재 업체의 비교 견적을 받아보세요.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  updateSearchTerm('');
                  onChangeRegion('전체');
                  setSelectedCategory('전체');
                  setOnlySameDay(false);
                  setOnlyDelivery(false);
                  setOnlyWithTrades(false);
                  setOnlyFavorites(false);
                  setOnlyMine(false);
                }}
                className="min-h-[44px] px-4 py-2 text-[15px] font-semibold border border-slate-300 rounded-xl text-slate-800 hover:bg-slate-50"
              >
                필터 초기화
              </button>
              {onStartNewRfq && (
                <button
                  type="button"
                  onClick={onStartNewRfq}
                  className="min-h-[44px] px-5 py-2 text-[15px] font-bold bg-orange-600 text-white rounded-xl hover:bg-orange-700 inline-flex items-center gap-1.5"
                >
                  <FileText className="w-4 h-4" />
                  견적 요청
                </button>
              )}
            </div>
          </div>

          {similarBusinesses.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-base font-bold text-slate-950">비슷한 업종·지역 추천 사업장</h3>
                <span className="text-[13px] text-slate-600">누르면 상세 정보로 이동합니다</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                {similarBusinesses.map((sim) => {
                  const simTrust = computeBusinessTrust(reviewsByBusiness[sim.id] || []);
                  const simTrades = completedTradeCountByBiz[sim.id] || 0;
                  const simDetailLoc = [sim.dong, sim.hosu].filter(Boolean).join(' ') || sim.zone;
                  return (
                    <button
                      key={sim.id}
                      type="button"
                      onClick={() => onStartPortfolio(sim)}
                      className="text-left border border-slate-200 hover:border-blue-600 rounded-xl p-4 space-y-1.5 transition-colors bg-white"
                    >
                      <div className="text-[13px] font-bold text-blue-700">{sim.category}</div>
                      <div className="text-[15px] font-bold text-slate-950 truncate">{sim.name}</div>
                      <div className="text-[13px] text-slate-600 truncate">
                        {[sim.region || '시화유통상가', simDetailLoc].filter(Boolean).join(' · ')}
                      </div>
                      {sim.equipment && (
                        <div className="text-[13px] text-slate-600 line-clamp-1">{sim.equipment}</div>
                      )}
                      <div className="text-[13px] font-mono-num text-slate-700 pt-1 flex items-center justify-between">
                        <span className="text-amber-700 font-bold">
                          ★ {simTrust.reviewCount > 0 ? simTrust.avgRating.toFixed(1) : '신규'}
                        </span>
                        {simTrades > 0 && <span>거래 {simTrades}건</span>}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
          {filteredBusinesses.map((biz, idx) => {
            const isOwner = Boolean(currentUserId && biz.ownerId === currentUserId && !biz.isSample);
            const isFav = favorites.includes(biz.id);
            const bizPosts = postsByBusiness[biz.id] || [];
            const trust = computeBusinessTrust(reviewsByBusiness[biz.id] || []);
            const tradeCount = completedTradeCountByBiz[biz.id] || 0;
            const bizRegion = biz.region || '시화유통상가';
            const mapHref = buildGoogleMapsLink({
              region: bizRegion,
              zone: biz.zone,
              dong: biz.dong,
              hosu: biz.hosu,
              roadAddress: biz.roadAddress,
              name: biz.name,
            });
            const kakaoNaviHref = buildKakaoNaviLink({
              region: bizRegion,
              zone: biz.zone,
              dong: biz.dong,
              hosu: biz.hosu,
              roadAddress: biz.roadAddress,
              name: biz.name,
            });
            const firstPhotoKey = bizPosts.find((p) => p.photoNames && p.photoNames.length > 0)?.photoNames?.[0];
            const coverPhotoUrl =
              biz.coverImageUrl || (firstPhotoKey ? getCachedPostPhoto(biz.id, firstPhotoKey) : null);
            const adInsertIdx = filteredBusinesses.length >= 8 ? 7 : filteredBusinesses.length - 1;

            return (
              <React.Fragment key={biz.id}>
                <article
                  onClick={() => onStartPortfolio(biz)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onStartPortfolio(biz);
                    }
                  }}
                  className="cursor-pointer bg-white border border-slate-200/90 shadow-[0_2px_8px_rgba(15,23,42,0.05)] hover:border-blue-500 hover:shadow-[0_4px_14px_rgba(29,78,216,0.12)] active:scale-[0.99] rounded-2xl overflow-hidden flex flex-col justify-between transition-all min-w-0"
                >
                  {/* Visual Cover Preview */}
                  {coverPhotoUrl ? (
                    <div className="relative aspect-[16/10] w-full bg-slate-100 overflow-hidden border-b border-slate-100">
                      <img
                        src={coverPhotoUrl}
                        alt={`${biz.name} 대표 사진`}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                      <span className="absolute bottom-2.5 left-2.5 px-2.5 py-0.5 rounded-md bg-slate-950/80 text-white text-[13px] font-semibold">
                        {bizPosts.length > 0 ? `포트폴리오 ${bizPosts.length}` : '대표 사진'}
                      </span>
                    </div>
                  ) : (
                    <div className="relative h-20 w-full bg-slate-100/90 border-b border-slate-100 flex items-center justify-between px-3.5">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-white border border-slate-200 flex items-center justify-center shrink-0">
                          <Building2 className="w-5 h-5 text-blue-700" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-[13px] font-bold text-slate-900 truncate">{bizRegion}</div>
                          <div className="text-[13px] text-slate-600 truncate">{biz.zone}</div>
                        </div>
                      </div>
                      {bizPosts.length > 0 && (
                        <span className="text-[13px] font-semibold text-slate-700 shrink-0">
                          사진 {bizPosts.length}
                        </span>
                      )}
                    </div>
                  )}

                  <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                    <div className="space-y-2 min-w-0">
                      {/* Category + High-Contrast Same-Day Badge + Action Icons */}
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[13px] font-bold text-blue-700 leading-tight break-keep">
                            {biz.category}
                          </span>
                          {biz.sameDayReady && (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-amber-100 border border-amber-300 text-amber-950 text-[13px] font-bold">
                              당일가능
                            </span>
                          )}
                          {biz.deliveryAvailable && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-300 text-emerald-900 text-[13px] font-bold">
                              <Truck className="w-3.5 h-3.5 shrink-0" />
                              배송·배달 가능
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-0.5 shrink-0">
                          {!biz.isSample && !isOwner && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onAddBuddy(biz);
                              }}
                              title={
                                buddyFriendUids.includes(biz.ownerId)
                                  ? '등록된 버디 친구'
                                  : '버디 친구추가'
                              }
                              aria-label="친구추가"
                              className={`p-1.5 rounded-lg transition-colors ${
                                buddyFriendUids.includes(biz.ownerId)
                                  ? 'text-emerald-700 bg-emerald-50'
                                  : 'text-slate-500 hover:text-blue-700 hover:bg-blue-50'
                              }`}
                            >
                              {buddyFriendUids.includes(biz.ownerId) ? (
                                <UserCheck className="w-4 h-4" />
                              ) : (
                                <UserPlus className="w-4 h-4" />
                              )}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onToggleMainPartner(biz.id);
                            }}
                            title={mainPartners.includes(biz.id) ? '주거래처 해제' : '주거래처 등록'}
                            aria-label="주거래처 토글"
                            className={`p-1.5 rounded-lg transition-colors ${
                              mainPartners.includes(biz.id)
                                ? 'text-emerald-700 bg-emerald-50'
                                : 'text-slate-500 hover:text-slate-800'
                            }`}
                          >
                            <Handshake className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onToggleFavorite(biz.id);
                            }}
                            title={isFav ? '관심업체 해제' : '관심업체 등록'}
                            aria-label="관심업체 토글"
                            className={`p-2 min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-lg transition-colors ${
                              isFav ? 'text-blue-700 bg-slate-100' : 'text-slate-600 hover:text-slate-900'
                            }`}
                          >
                            <Bookmark className="w-4 h-4" fill={isFav ? 'currentColor' : 'none'} />
                          </button>
                          {isOwner && (
                            <>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openEditModal(biz);
                                }}
                                aria-label="사업장 수정"
                                className="p-2 min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-lg text-slate-600 hover:text-slate-950 hover:bg-slate-100"
                              >
                                <Pencil className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  void onDeleteBusiness(biz.id);
                                }}
                                aria-label="사업장 삭제"
                                className="p-2 min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-lg text-slate-600 hover:text-red-600 hover:bg-red-50"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </>
                          )}
                        </div>
                      </div>

                      {/* Business Name */}
                      <h3 className="text-[18px] font-extrabold text-slate-950 leading-snug line-clamp-2 break-keep">
                        {biz.name}
                      </h3>

                      {/* Clean High-Contrast Location Row (Pure White Card — No Nested Tinted Box) */}
                      <div className="pt-1 border-t border-slate-100 flex items-start gap-2 text-[15px] font-bold text-slate-950 leading-snug break-keep">
                        <MapPin className="w-4 h-4 text-blue-700 shrink-0 mt-1" />
                        <div className="min-w-0">
                          <div>
                            {[biz.dong, biz.hosu].filter(Boolean).join(' ') ||
                              biz.roadAddress ||
                              biz.zone ||
                              biz.region ||
                              '시화유통상가'}
                          </div>
                          <div className="text-[13px] font-medium text-slate-600 mt-0.5">
                            {[biz.region || '시화유통상가', biz.zone].filter(Boolean).join(' · ')}
                          </div>
                        </div>
                      </div>

                      {/* Approval status notice for owner */}
                      {isOwner && biz.approvalStatus && biz.approvalStatus !== 'approved' && (
                        <div
                          className={`text-[13px] font-bold px-2.5 py-1.5 rounded-lg ${
                            biz.approvalStatus === 'pending'
                              ? 'bg-amber-50 text-amber-900 border border-amber-300'
                              : 'bg-rose-50 text-rose-900 border border-rose-300'
                          }`}
                        >
                          {biz.approvalStatus === 'pending'
                            ? '관리자 검토 대기 중'
                            : biz.approvalStatus === 'rejected'
                            ? `반려됨${biz.rejectionReason ? `: ${biz.rejectionReason}` : ''}`
                            : '차단된 사업장 (비공개)'}
                        </div>
                      )}

                      {/* Key Equipment / Capabilities */}
                      {(biz.equipment || biz.description) && (
                        <div className="flex items-start gap-1.5 text-[13px] text-slate-600 leading-relaxed">
                          <Wrench className="w-3.5 h-3.5 text-slate-500 shrink-0 mt-0.5" />
                          <span className="line-clamp-2 break-keep">
                            {biz.equipment || biz.description}
                          </span>
                        </div>
                      )}

                      {/* Rating & Trade Count (Hide cold 0s) */}
                      <div className="flex flex-wrap items-center justify-between gap-1 text-[13px] text-slate-700 pt-0.5">
                        <span className="inline-flex items-center gap-1 font-mono-num font-bold text-amber-800">
                          <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500 shrink-0" />
                          {trust.reviewCount > 0
                            ? `${trust.avgRating.toFixed(1)} (${trust.reviewCount})`
                            : `${trust.temperature.toFixed(1)}°C`}
                        </span>
                        <span className="font-mono-num font-semibold text-slate-600">
                          {tradeCount > 0 ? `거래 ${tradeCount}회` : '견적·상담 가능'}
                        </span>
                      </div>
                    </div>

                    {/* Clear Button Hierarchy: ONLY 전화 (Blue) & 견적 요청 (Orange) are filled; others are outline */}
                    <div className="space-y-2 pt-3 border-t border-slate-100">
                      <div className="grid grid-cols-2 gap-2">
                        {currentUserId ? (
                          <a
                            href={normalizeTelHref(biz.phone)}
                            onClick={(e) => {
                              e.stopPropagation();
                              onTrackCall?.(biz);
                            }}
                            className="w-full flex items-center justify-center gap-1.5 min-h-[44px] bg-blue-700 text-white text-sm font-bold rounded-xl hover:bg-blue-800 transition-colors whitespace-nowrap px-2"
                          >
                            <PhoneCall className="w-4 h-4 shrink-0" />
                            전화
                          </a>
                        ) : (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onRequireSignIn();
                            }}
                            className="w-full flex items-center justify-center gap-1 min-h-[44px] bg-white border border-slate-300 text-slate-800 text-[13px] font-bold rounded-xl hover:bg-slate-50 transition-colors whitespace-nowrap px-2"
                          >
                            <Lock className="w-3.5 h-3.5 shrink-0" />
                            로그인 후 전화
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (onRequestRfqWithBusiness && !biz.isSample) {
                              onRequestRfqWithBusiness(biz);
                            } else {
                              onStartQuote(biz);
                            }
                          }}
                          className="w-full flex items-center justify-center gap-1.5 min-h-[44px] bg-orange-600 text-white text-sm font-bold rounded-xl hover:bg-orange-700 transition-colors whitespace-nowrap px-2"
                        >
                          <FileText className="w-4 h-4 shrink-0" />
                          견적 요청
                        </button>
                      </div>

                      <div className={`grid gap-1.5 ${!biz.isSample ? 'grid-cols-3' : 'grid-cols-2'}`}>
                        {!biz.isSample && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onOpenMessage(biz);
                            }}
                            className="flex items-center justify-center gap-1 min-h-[40px] bg-white border border-slate-300 text-slate-800 text-[13px] font-semibold rounded-xl hover:bg-slate-50 transition-colors whitespace-nowrap px-1.5"
                          >
                            <MessageSquare className="w-3.5 h-3.5 shrink-0 text-slate-600" />
                            쪽지
                          </button>
                        )}
                        <a
                          href={kakaoNaviHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="flex items-center justify-center gap-1 min-h-[40px] bg-white border border-slate-300 text-slate-800 text-[13px] font-semibold rounded-xl hover:bg-slate-50 transition-colors whitespace-nowrap px-1.5"
                        >
                          <Navigation className="w-3.5 h-3.5 shrink-0 text-slate-600" />
                          카카오내비
                        </a>
                        <a
                          href={mapHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="flex items-center justify-center gap-1 min-h-[40px] bg-white border border-slate-300 text-slate-800 text-[13px] font-semibold rounded-xl hover:bg-slate-50 transition-colors whitespace-nowrap px-1.5"
                        >
                          <ExternalLink className="w-3.5 h-3.5 shrink-0 text-slate-600" />
                          구글지도
                        </a>
                      </div>
                    </div>
                  </div>
                </article>

                {/* Founding Partner Feed Showcase */}
                {feedAds.length > 0 && idx === adInsertIdx && (
                  <AdBannerSlider
                    ads={feedAds}
                    businesses={filteredBusinesses}
                    variant="feed"
                    activeRegion={selectedRegion}
                    currentUserId={currentUserId}
                    onOpenAdApply={onNavigateAdManage}
                  />
                )}
              </React.Fragment>
            );
          })}
        </div>
      )}

      {filteredBusinesses.length === 0 && feedAds.length > 0 && (
        <AdBannerSlider
          ads={feedAds}
          businesses={visibleBusinesses}
          variant="feed"
          activeRegion={selectedRegion}
          currentUserId={currentUserId}
          onOpenAdApply={onNavigateAdManage}
        />
      )}

      {/* Recent Quotes & Certificates History */}
      {currentUserId && (quotes.length > 0 || certificates.length > 0) && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-2">
          <div className="bg-white border border-slate-200/90 shadow-[0_1px_4px_rgba(15,23,42,0.04)] rounded-2xl p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <h4 className="text-[15px] font-bold text-slate-950">최근 견적 요청</h4>
              <span className="text-[13px] text-slate-600 font-mono-num">{quotes.length}건</span>
            </div>
            {quotes.slice(0, 5).map((q) => (
              <div
                key={q.id}
                className="flex items-center justify-between gap-2 text-[13px] border-b border-slate-100 pb-2.5 last:border-b-0 last:pb-0"
              >
                <div className="min-w-0">
                  <div className="font-bold text-slate-900 break-keep">{q.recipientCompany}</div>
                  <div className="text-slate-600 font-mono-num">
                    ₩{q.totalAmount.toLocaleString('ko-KR')} ·{' '}
                    {q.deliveryMethod === 'fax'
                      ? `팩스 (${q.recipientFax || '-'})`
                      : q.recipientEmail
                      ? `이메일 PDF (${q.recipientEmail})`
                      : 'PDF 발송'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => downloadQuotePdf(q)}
                  className="px-3 py-1.5 border border-slate-300 bg-white text-slate-800 rounded-lg font-semibold hover:bg-slate-50 shrink-0"
                >
                  PDF
                </button>
              </div>
            ))}
          </div>

          <div className="bg-white border border-slate-200/90 shadow-[0_1px_4px_rgba(15,23,42,0.04)] rounded-2xl p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <h4 className="text-[15px] font-bold text-slate-950">최근 시험성적서 이력</h4>
              <span className="text-[13px] text-slate-600 font-mono-num">{certificates.length}건</span>
            </div>
            {certificates.slice(0, 5).map((c) => (
              <div
                key={c.id}
                className="flex items-center justify-between gap-2 text-[13px] border-b border-slate-100 pb-2.5 last:border-b-0 last:pb-0"
              >
                <div className="min-w-0">
                  <div className="font-bold text-slate-900 break-keep">
                    {c.issuerCompany} · {c.itemName}
                  </div>
                  <div className="text-slate-600">
                    {c.deliveryMethod !== 'fax'
                      ? c.recipientEmail
                        ? `이메일 PDF (${c.recipientEmail})`
                        : 'PDF 발급완료'
                      : c.status === 'fax_sent'
                      ? `팩스 전송완료 (${c.faxNumber})`
                      : `팩스 발송대기 (${c.faxNumber})`}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => downloadCertificatePdf(c)}
                  className="px-3 py-1.5 border border-slate-300 bg-white text-slate-800 rounded-lg font-semibold hover:bg-slate-50 shrink-0"
                >
                  PDF
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 3-Step Business Registration / Edit Modal */}
      {showRegisterModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-slate-200 rounded-t-3xl sm:rounded-2xl max-w-2xl w-full max-h-[92vh] overflow-y-auto p-5 sm:p-6 space-y-5 sm:my-8 pb-safe">
            <div className="sm:hidden w-10 h-1.5 bg-slate-300 rounded-full mx-auto -mt-1 mb-1" />
            <div className="flex items-start justify-between border-b border-slate-200 pb-4 gap-3">
              <div>
                <h3 className="text-lg sm:text-xl font-bold text-slate-950">
                  {justCreatedBusiness
                    ? '사업장 등록 완료'
                    : editingBusiness
                    ? '사업장 정보 수정'
                    : '사업장 무료 등록'}
                </h3>
                <p className="text-[13px] text-slate-600 mt-1 break-keep">
                  {justCreatedBusiness
                    ? `'${justCreatedBusiness.name}' 사업장의 작업 포트폴리오와 홍보글을 바로 올릴 수 있습니다.`
                    : '초기 업체 무료 등록 기간 · 사업장을 무료로 등록하고 거래처 견적 요청을 받아보세요.'}
                </p>
              </div>
              <button
                type="button"
                onClick={closeModal}
                aria-label="닫기"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-600 hover:text-slate-950 hover:bg-slate-100 shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {justCreatedBusiness ? (
              <div className="py-4 space-y-5">
                <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-5 space-y-2">
                  <div className="flex items-center gap-2 text-emerald-950 font-bold text-base">
                    <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" />
                    <span>'{justCreatedBusiness.name}' 사업장이 등록되었습니다</span>
                  </div>
                  <p className="text-[14px] text-emerald-900 leading-relaxed break-keep">
                    이제 작업 사진과 글을 올려 현장 포트폴리오, 보유 설비 소개를 자유롭게 관리할 수 있습니다.
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={closeModal}
                    className="min-h-[44px] px-4 py-2.5 text-sm font-semibold text-slate-700 border border-slate-300 rounded-xl hover:bg-slate-50"
                  >
                    목록으로 닫기
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const targetBiz = justCreatedBusiness;
                      closeModal();
                      onStartPortfolio(targetBiz);
                    }}
                    className="min-h-[44px] px-5 py-2.5 text-sm font-bold bg-blue-700 text-white rounded-xl hover:bg-blue-800 flex items-center gap-1.5"
                  >
                    <Camera className="w-4 h-4" />
                    지금 포트폴리오 올리기
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-5">
                {/* 3-Step Indicator */}
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { step: 1, title: '1. 기본 정보' },
                      { step: 2, title: '2. 연락처·위치' },
                      { step: 3, title: '3. 소개·사진' },
                    ] as const
                  ).map((item) => {
                    const active = formStep === item.step;
                    const done = formStep > item.step;
                    return (
                      <button
                        key={item.step}
                        type="button"
                        onClick={() => {
                          if (item.step < formStep) {
                            setFormError(null);
                            setFormStep(item.step);
                          }
                        }}
                        className={`min-h-[44px] px-2.5 py-2 rounded-xl border text-[13px] font-bold transition-colors text-center ${
                          active
                            ? 'bg-blue-700 border-blue-700 text-white'
                            : done
                            ? 'bg-blue-50 border-blue-300 text-blue-900'
                            : 'bg-slate-50 border-slate-200 text-slate-600'
                        }`}
                      >
                        {item.title}
                      </button>
                    );
                  })}
                </div>

                {/* Step 1: 기본 정보 */}
                {formStep === 1 && (
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-bold text-slate-800 mb-1.5">
                          상호명 <span className="text-red-600">*</span>
                        </label>
                        <input
                          type="text"
                          required
                          maxLength={100}
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          placeholder="예: 아이큐테크"
                          className="w-full min-h-[46px] px-3.5 py-2.5 text-[15px] border border-slate-300 rounded-xl placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-blue-600"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-bold text-slate-800 mb-1.5">
                          업종 / 주력취급품목 <span className="text-red-600">*</span>
                        </label>
                        <select
                          value={category}
                          onChange={(e) => setCategory(e.target.value as BusinessCategory)}
                          className="w-full min-h-[46px] px-3.5 py-2.5 text-[15px] border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-600 bg-white"
                        >
                          {BUSINESS_CATEGORIES.map((cat) => (
                            <option key={cat} value={cat}>
                              {cat}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-bold text-slate-800 mb-1.5">
                          대표자명 <span className="font-normal text-slate-600">(선택)</span>
                        </label>
                        <input
                          type="text"
                          maxLength={50}
                          value={representative}
                          onChange={(e) => setRepresentative(e.target.value)}
                          placeholder="대표자 성함"
                          className="w-full min-h-[46px] px-3.5 py-2.5 text-[15px] border border-slate-300 rounded-xl placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-blue-600"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-bold text-slate-800 mb-1.5">
                          사업자등록번호 <span className="font-normal text-slate-600">(선택)</span>
                        </label>
                        <input
                          type="text"
                          maxLength={30}
                          value={businessNumber}
                          onChange={(e) => setBusinessNumber(e.target.value)}
                          placeholder="000-00-00000"
                          className="w-full min-h-[46px] px-3.5 py-2.5 text-[15px] border border-slate-300 rounded-xl font-mono-num placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-blue-600"
                        />
                      </div>
                    </div>

                    <label className="flex items-start gap-3 p-3.5 bg-slate-50 border border-slate-200 rounded-xl cursor-pointer">
                      <input
                        type="checkbox"
                        checked={sameDayReady}
                        onChange={(e) => setSameDayReady(e.target.checked)}
                        className="w-5 h-5 mt-0.5 rounded border-slate-400 text-blue-700 focus:ring-blue-600 shrink-0"
                      />
                      <span className="text-[15px] font-semibold text-slate-900 leading-snug">
                        당일 긴급 대응 / 즉시 방문 수령 가능 사업장{' '}
                        <span className="font-normal text-slate-600 text-[13px]">(선택)</span>
                      </span>
                    </label>

                    <label className="flex items-start gap-3 p-3.5 bg-slate-50 border border-slate-200 rounded-xl cursor-pointer">
                      <input
                        type="checkbox"
                        checked={deliveryAvailable}
                        onChange={(e) => setDeliveryAvailable(e.target.checked)}
                        className="w-5 h-5 mt-0.5 rounded border-slate-400 text-blue-700 focus:ring-blue-600 shrink-0"
                      />
                      <span className="text-[15px] font-semibold text-slate-900 leading-snug">
                        배송·배달 가능 업체 (직납·용달·택배 등 배송 지원){' '}
                        <span className="font-normal text-slate-600 text-[13px]">(선택)</span>
                      </span>
                    </label>
                  </div>
                )}

                {/* Step 2: 연락처·위치 */}
                {formStep === 2 && (
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-bold text-slate-800 mb-1.5">
                          권역 <span className="text-red-600">*</span>
                        </label>
                        <select
                          value={region}
                          onChange={(e) => {
                            const nextRegion = e.target.value as RegionKey;
                            setRegion(nextRegion);
                            setZone(getZonesForRegion(nextRegion)[0]);
                          }}
                          className="w-full min-h-[46px] px-3.5 py-2.5 text-[15px] border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-600 bg-white"
                        >
                          <optgroup label="유통상가">
                            {DISTRIBUTION_REGIONS.map((r) => (
                              <option key={r} value={r}>
                                {r}
                              </option>
                            ))}
                          </optgroup>
                          <optgroup label="전국 공업단지">
                            {INDUSTRIAL_COMPLEX_REGION_KEYS.map((r) => (
                              <option key={r} value={r}>
                                {r}
                              </option>
                            ))}
                          </optgroup>
                        </select>
                      </div>
                      <div>
                        <label className="block text-sm font-bold text-slate-800 mb-1.5">
                          세부 구역 <span className="text-red-600">*</span>
                        </label>
                        <select
                          value={zone}
                          onChange={(e) => setZone(e.target.value)}
                          className="w-full min-h-[46px] px-3.5 py-2.5 text-[15px] border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-600 bg-white"
                        >
                          {modalZoneOptions.map((z) => (
                            <option key={z} value={z}>
                              {z}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-[15px] font-bold text-slate-900 mb-1.5">
                            동 <span className="font-normal text-[13px] text-slate-600">(선택)</span>
                          </label>
                          <input
                            type="text"
                            maxLength={30}
                            value={dong}
                            onChange={(e) => setDong(e.target.value)}
                            placeholder="예: 3동 또는 가동 (없으면 비워두세요)"
                            className="w-full min-h-[46px] px-3.5 py-2.5 text-[15px] border border-slate-300 rounded-xl placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-blue-600"
                          />
                        </div>
                        <div>
                          <label className="block text-[15px] font-bold text-slate-900 mb-1.5">
                            호수 <span className="font-normal text-[13px] text-slate-600">(선택)</span>
                          </label>
                          <input
                            type="text"
                            maxLength={30}
                            value={hosu}
                            onChange={(e) => setHosu(e.target.value)}
                            placeholder="예: 110호 (없으면 비워두세요)"
                            className="w-full min-h-[46px] px-3.5 py-2.5 text-[15px] border border-slate-300 rounded-xl placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-blue-600"
                          />
                        </div>
                      </div>
                      <p className="text-[13px] text-slate-600">
                        공단 단독 공장·가공업체 등 동·호수가 없는 경우 비워두시고 아래 도로명 주소를 입력해 주세요.
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-bold text-slate-800 mb-1.5">
                          대표 전화번호 <span className="text-red-600">*</span>
                        </label>
                        <input
                          type="tel"
                          required
                          maxLength={30}
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="031-000-0000"
                          className="w-full min-h-[46px] px-3.5 py-2.5 text-[15px] border border-slate-300 rounded-xl font-mono-num placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-blue-600"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-bold text-slate-800 mb-1.5">
                          영업시간 <span className="font-normal text-slate-600">(선택)</span>
                        </label>
                        <input
                          type="text"
                          maxLength={60}
                          value={hours}
                          onChange={(e) => setHours(e.target.value)}
                          placeholder="08:30 - 18:30"
                          className="w-full min-h-[46px] px-3.5 py-2.5 text-[15px] border border-slate-300 rounded-xl placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-blue-600"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-sm font-bold text-slate-800 mb-1.5">
                        도로명 주소 <span className="font-normal text-slate-600">(선택)</span>
                      </label>
                      <input
                        type="text"
                        maxLength={200}
                        value={roadAddress}
                        onChange={(e) => setRoadAddress(e.target.value)}
                        placeholder="예: 경기도 시흥시 공단1대로 259번길"
                        className="w-full min-h-[46px] px-3.5 py-2.5 text-[15px] border border-slate-300 rounded-xl placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-blue-600"
                      />
                    </div>

                    <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
                      <div className="text-[13px] font-bold text-slate-800">
                        견적 요청 수신 연락처 <span className="font-normal text-slate-600">(선택)</span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[13px] font-semibold text-slate-700 mb-1">
                            수신 이메일 (선택)
                          </label>
                          <input
                            type="email"
                            maxLength={160}
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="sales@company.co.kr"
                            className="w-full min-h-[44px] px-3 py-2 text-[15px] bg-white border border-slate-300 rounded-xl font-mono-num placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-blue-600"
                          />
                        </div>
                        <div>
                          <label className="block text-[13px] font-semibold text-slate-700 mb-1">
                            수신 팩스번호 (선택)
                          </label>
                          <input
                            type="tel"
                            maxLength={30}
                            value={fax}
                            onChange={(e) => setFax(e.target.value)}
                            placeholder="031-000-0001"
                            className="w-full min-h-[44px] px-3 py-2 text-[15px] bg-white border border-slate-300 rounded-xl font-mono-num placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-blue-600"
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Step 3: 소개·사진 + 약관 동의 */}
                {formStep === 3 && (
                  <div className="space-y-4">
                    <div>
                      <label className="block text-sm font-bold text-slate-800 mb-1.5">
                        사업장 소개 <span className="font-normal text-slate-600">(선택)</span>
                      </label>
                      <textarea
                        rows={2}
                        maxLength={600}
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        placeholder="예: 시화공단 20년 경력 정밀 CNC 선반·머시닝센터 임가공 전문 업체입니다."
                        className="w-full px-3.5 py-2.5 text-[15px] border border-slate-300 rounded-xl placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-blue-600"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-bold text-slate-800 mb-1.5">
                        보유 설비·가공 능력 <span className="font-normal text-slate-600">(선택)</span>
                      </label>
                      <textarea
                        rows={2}
                        maxLength={300}
                        value={equipment}
                        onChange={(e) => setEquipment(e.target.value)}
                        placeholder="예: 5축 MCT 3대, CNC 선반 4대, 와이어컷팅, 초경 엔드밀 당일출고"
                        className="w-full px-3.5 py-2.5 text-[15px] border border-slate-300 rounded-xl placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-blue-600"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-bold text-slate-800 mb-1.5">
                        보유 자재·취급 규격 <span className="font-normal text-slate-600">(선택)</span>
                      </label>
                      <input
                        type="text"
                        maxLength={300}
                        value={materials}
                        onChange={(e) => setMaterials(e.target.value)}
                        placeholder="예: SUS304, AL6061, S45C, SCM440, 엔지니어링 플라스틱"
                        className="w-full min-h-[46px] px-3.5 py-2.5 text-[15px] border border-slate-300 rounded-xl placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-blue-600"
                      />
                    </div>

                    {/* Optional Representative Cover Photo Upload */}
                    <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                            <Camera className="w-4 h-4 text-blue-700" />
                            업체 대표 사진 <span className="font-normal text-slate-600">(선택)</span>
                          </div>
                          <p className="text-[13px] text-slate-600 mt-0.5">
                            매장 전경·보유 설비·가공품 사진을 등록하면 업체 카드 상단에 노출됩니다.
                          </p>
                        </div>
                        <label className="min-h-[42px] px-3.5 py-2 bg-white border border-slate-300 rounded-xl text-[13px] font-bold text-slate-800 hover:bg-slate-100 cursor-pointer flex items-center gap-1.5">
                          <Upload className="w-4 h-4" />
                          대표 사진 선택
                          <input
                            type="file"
                            accept="image/*"
                            onChange={(e) => void handleCoverPhotoChange(e)}
                            className="hidden"
                          />
                        </label>
                      </div>
                      {coverImageUrl && (
                        <div className="flex items-center justify-between gap-3 bg-white border border-slate-200 rounded-xl p-2.5">
                          <div className="flex items-center gap-3 min-w-0">
                            <img
                              src={coverImageUrl}
                              alt="대표 사진 미리보기"
                              className="w-16 h-12 object-cover rounded border border-slate-200 shrink-0"
                            />
                            <div className="text-[13px] text-emerald-800 font-bold">대표 사진 첨부됨</div>
                          </div>
                          <button
                            type="button"
                            onClick={() => setCoverImageUrl('')}
                            className="text-[13px] font-semibold text-slate-600 hover:text-red-600 px-2.5 py-1"
                          >
                            삭제
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Optional Business License Photo Upload */}
                    <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                            <FileImage className="w-4 h-4 text-blue-700" />
                            사업자등록증 사진 <span className="font-normal text-slate-600">(선택 · 관리자 확인 전용)</span>
                          </div>
                          <p className="text-[13px] text-slate-600 mt-0.5">
                            일반 회원에게 공개되지 않으며 관리자 확인 화면에서만 조회됩니다.
                          </p>
                        </div>
                        <label className="min-h-[42px] px-3.5 py-2 bg-white border border-slate-300 rounded-xl text-[13px] font-bold text-slate-800 hover:bg-slate-100 cursor-pointer flex items-center gap-1.5">
                          <Upload className="w-4 h-4" />
                          사진 선택
                          <input
                            type="file"
                            accept="image/*"
                            onChange={(e) => void handleLicenseFileChange(e)}
                            className="hidden"
                          />
                        </label>
                      </div>

                      {(businessLicenseFileName || licensePreviewUrl) && (
                        <div className="flex items-center justify-between gap-3 bg-white border border-slate-200 rounded-xl p-2.5">
                          <div className="flex items-center gap-3 min-w-0">
                            {licensePreviewUrl && (
                              <img
                                src={licensePreviewUrl}
                                alt="사업자등록증 미리보기"
                                className="w-12 h-12 object-cover rounded border border-slate-200 shrink-0"
                              />
                            )}
                            <div className="min-w-0">
                              <div className="text-[13px] font-bold text-slate-900 truncate">
                                {businessLicenseFileName || '첨부된 사업자등록증 이미지'}
                              </div>
                              <div className="text-[13px] text-emerald-800">관리자 확인용으로 저장 예정</div>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setBusinessLicenseFileName('');
                              setLicensePreviewUrl(null);
                            }}
                            className="text-[13px] font-semibold text-slate-600 hover:text-red-600 px-2.5 py-1"
                          >
                            삭제
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Explicit Unchecked-by-Default Terms Agreement Checkbox */}
                    <label className="flex items-start gap-3 p-4 bg-blue-50/70 border border-blue-200 rounded-xl cursor-pointer">
                      <input
                        type="checkbox"
                        checked={agreedTerms}
                        onChange={(e) => setAgreedTerms(e.target.checked)}
                        className="w-5 h-5 mt-0.5 rounded border-slate-400 text-blue-700 focus:ring-blue-600 shrink-0"
                      />
                      <span className="space-y-1">
                        <span className="block text-[15px] font-bold text-slate-950 leading-snug">
                          사업장 정보 공개 및 이용약관에 동의합니다 <span className="text-red-600">*</span>
                        </span>
                        <span className="block text-[13px] text-slate-700 leading-relaxed break-keep">
                          등록하신 상호명, 위치, 연락처, 설비 정보는 공단브릿지 로그인 회원에게 거래 및 견적 요청 연결 목적으로 공개되며, 내 사업장 화면에서 언제든 수정·삭제할 수 있습니다.
                        </span>
                      </span>
                    </label>
                  </div>
                )}

                {formError && (
                  <div className="p-3.5 bg-red-50 border border-red-200 rounded-xl text-[14px] font-semibold text-red-800">
                    {formError}
                  </div>
                )}

                <div className="grid grid-cols-2 sm:flex sm:items-center sm:justify-between gap-2.5 pt-3 border-t border-slate-200">
                  {formStep > 1 ? (
                    <button
                      type="button"
                      onClick={() => {
                        setFormError(null);
                        setFormStep((prev) => (prev === 3 ? 2 : 1));
                      }}
                      className="min-h-[48px] px-5 py-2.5 text-sm font-bold text-slate-800 border border-slate-300 rounded-xl hover:bg-slate-50"
                    >
                      이전 단계
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={closeModal}
                      className="min-h-[48px] px-5 py-2.5 text-sm font-semibold text-slate-700 border border-slate-300 rounded-xl hover:bg-slate-50"
                    >
                      취소
                    </button>
                  )}

                  {formStep < 3 ? (
                    <button
                      type="button"
                      onClick={handleNextStep}
                      className="min-h-[48px] px-6 py-2.5 text-sm font-bold bg-blue-700 text-white rounded-xl hover:bg-blue-800"
                    >
                      다음 단계 ({formStep}/3)
                    </button>
                  ) : (
                    <button
                      type="submit"
                      disabled={saving}
                      className="min-h-[48px] px-6 py-2.5 text-sm font-bold bg-blue-700 text-white rounded-xl hover:bg-blue-800 disabled:opacity-50"
                    >
                      {saving ? '저장 중...' : editingBusiness ? '수정 완료' : '사업장 무료 등록'}
                    </button>
                  )}
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </section>
  );
};
