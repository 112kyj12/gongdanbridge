import React, { useMemo, useState } from 'react';
import {
  Building2,
  Calendar,
  MapPin,
  PhoneCall,
  Plus,
  Search,
  Sparkles,
  Store,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { ExpoItem, PaymentOrder } from '../types/sihwa';
import { REGION_OPTIONS } from '../data/sihwaSeed';
import { compressImageFileToDataUrl, isSafeImageSrc } from '../utils/imageUpload';
import { normalizeTelHref } from '../utils/pdfGenerator';

const EXPO_CATEGORIES = [
  '전체',
  '정밀가공·CNC',
  '레이저·판금·용접',
  '산업기계·자동화',
  '유압·공압·기계요소',
  '전기·전장·제어',
  '공구·소모품·소재',
];

const MAX_EXPO_SLOTS = 3;

interface ExpoSectionProps {
  expoItems: ExpoItem[];
  currentUserId: string | null;
  currentUserName: string;
  currentUserEmail: string;
  userCompanyName: string;
  userPhone: string;
  defaultRegion: string;
  onCreatePaymentOrder: (
    payload: Omit<PaymentOrder, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onSaveExpoItem: (
    payload: Omit<ExpoItem, 'id' | 'ownerId' | 'status' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onDeleteExpoItem: (itemId: string) => Promise<void>;
  onRequireSignIn: () => void;
}

export const ExpoSection: React.FC<ExpoSectionProps> = ({
  expoItems,
  currentUserId,
  userCompanyName,
  userPhone,
  defaultRegion,
  onSaveExpoItem,
  onDeleteExpoItem,
  onRequireSignIn,
}) => {
  const [selectedCategory, setSelectedCategory] = useState('전체');
  const [keyword, setKeyword] = useState('');
  const [showRegisterForm, setShowRegisterForm] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Form states
  const [companyName, setCompanyName] = useState(userCompanyName || '');
  const [region, setRegion] = useState(
    defaultRegion && defaultRegion !== '전체' ? defaultRegion : '시화유통상가'
  );
  const [category, setCategory] = useState('정밀가공·CNC');
  const [productName, setProductName] = useState('');
  const [specSummary, setSpecSummary] = useState('');
  const [description, setDescription] = useState('');
  const [priceLabel, setPriceLabel] = useState('');
  const [phone, setPhone] = useState(userPhone || '');
  const [imageUrl, setImageUrl] = useState('');
  const [uploading, setUploading] = useState(false);

  const myExpoItems = useMemo(
    () => (currentUserId ? expoItems.filter((item) => item.ownerId === currentUserId) : []),
    [expoItems, currentUserId]
  );

  const nextAvailableSlot = useMemo<1 | 2 | 3 | null>(() => {
    const used = new Set(myExpoItems.map((i) => i.slotIndex));
    for (const slot of [1, 2, 3] as const) {
      if (!used.has(slot)) return slot;
    }
    return null;
  }, [myExpoItems]);

  const filteredItems = useMemo(() => {
    const q = keyword.trim().toLowerCase();
    return expoItems.filter((item) => {
      if (item.status !== 'active') return false;
      if (selectedCategory !== '전체' && item.category !== selectedCategory) return false;
      if (!q) return true;
      return (
        item.productName.toLowerCase().includes(q) ||
        item.companyName.toLowerCase().includes(q) ||
        item.specSummary.toLowerCase().includes(q) ||
        item.region.toLowerCase().includes(q)
      );
    });
  }, [expoItems, selectedCategory, keyword]);

  const handleOpenRegister = () => {
    if (!currentUserId) {
      onRequireSignIn();
      return;
    }
    setShowRegisterForm(true);
  };

  const handleSubmitExpoItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUserId) {
      onRequireSignIn();
      return;
    }
    if (!nextAvailableSlot) {
      setFeedback(
        '한 업체당 최대 3개 품목까지만 박람회에 등록할 수 있습니다. 기존 품목을 삭제 후 새로 등록해 주세요.'
      );
      return;
    }
    if (
      !companyName.trim() ||
      !productName.trim() ||
      !specSummary.trim() ||
      !description.trim() ||
      phone.trim().length < 7
    ) {
      setFeedback('업체명, 출품 품목명, 핵심 사양, 상세 소개, 연락처를 모두 입력해 주세요.');
      return;
    }

    setSaving(true);
    setFeedback(null);
    try {
      const savedName = productName.trim().slice(0, 120);
      await onSaveExpoItem({
        slotIndex: nextAvailableSlot,
        companyName: companyName.trim().slice(0, 100),
        region: region.slice(0, 60),
        category: category.slice(0, 60),
        productName: savedName,
        specSummary: specSummary.trim().slice(0, 160),
        description: description.trim().slice(0, 1000),
        priceLabel: priceLabel.trim().slice(0, 80),
        phone: phone.trim().slice(0, 30),
        imageUrl: imageUrl || undefined,
        registrationFee: 0,
      });
      setProductName('');
      setSpecSummary('');
      setDescription('');
      setPriceLabel('');
      setImageUrl('');
      setShowRegisterForm(false);
      setFeedback(`'${savedName}' 품목이 슬롯 #${nextAvailableSlot}에 무료 전시 등록되었습니다.`);
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : '전시 품목 등록 중 오류가 발생했습니다.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Expo Banner */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[13px] font-bold text-blue-700">
              <Store className="w-4 h-4" />
              공단브릿지 온라인 산업 박람회
            </div>
            <h2 className="text-lg sm:text-xl font-bold text-slate-950 mt-0.5 break-keep">
              전국 제조·유통사 신제품·주력품목 상시 전시관
            </h2>
            <p className="text-[13px] text-slate-600 mt-1 break-keep">
              초기 업체 무료 등록 혜택으로 한 업체당{' '}
              <strong className="text-slate-900">최대 {MAX_EXPO_SLOTS}개 품목</strong>까지 무료 전시할 수 있습니다.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              if (!currentUserId) {
                onRequireSignIn();
                return;
              }
              setShowRegisterForm((v) => !v);
            }}
            className="px-4 py-2.5 min-h-[44px] text-sm font-semibold border border-slate-300 bg-white text-slate-900 rounded-xl hover:bg-slate-50 inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
          >
            {showRegisterForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            {showRegisterForm ? '등록 양식 닫기' : '박람회 품목 무료 등록'}
          </button>
        </div>

        {/* My 3-Slot Quota Status */}
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-[13px] text-slate-700">
            <span className="font-bold text-slate-950">내 업체 박람회 전시 현황: </span>
            <span className="font-mono-num font-bold text-blue-700">
              {myExpoItems.length > 0 ? `${myExpoItems.length} / ${MAX_EXPO_SLOTS}품목` : '등록 가능 (최대 3품목 무료)'}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {([1, 2, 3] as const).map((slot) => {
              const item = myExpoItems.find((i) => i.slotIndex === slot);
              return (
                <div
                  key={slot}
                  className={`px-3 py-1.5 rounded-lg text-[13px] font-bold border ${
                    item
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                      : 'bg-white border-slate-300 text-slate-700'
                  }`}
                >
                  슬롯 {slot}: {item ? '전시중' : '등록가능'}
                </div>
              );
            })}
          </div>
        </div>

        {/* Category & Search */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 pt-1">
          <div className="flex flex-wrap items-center gap-1.5">
            {EXPO_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-3 py-2 min-h-[40px] text-[13px] font-semibold rounded-xl transition-colors whitespace-nowrap ${
                  selectedCategory === cat
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-800 border border-slate-200 hover:bg-slate-200'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder="전시 품목명·업체명·사양 검색"
              className="w-full min-h-[42px] pl-10 pr-3 py-2 text-sm bg-slate-50 border border-slate-300 rounded-xl placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white"
            />
          </div>
        </div>
      </div>

      {feedback && (
        <div className="p-3.5 bg-blue-50 border border-blue-200 rounded-xl text-[13px] font-semibold text-blue-900">
          {feedback}
        </div>
      )}

      {/* Expo Registration Form */}
      {showRegisterForm && (
        <form
          onSubmit={handleSubmitExpoItem}
          className="bg-white border border-blue-200 shadow-sm rounded-2xl p-4 sm:p-6 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
            <div>
              <h3 className="text-base font-bold text-slate-950">
                박람회 전시 품목 무료 등록{' '}
                {nextAvailableSlot ? `(슬롯 #${nextAvailableSlot} / 3)` : '(3/3 등록 완료)'}
              </h3>
              <p className="text-[13px] text-slate-600 mt-0.5">
                창립 파트너 혜택으로 등록 즉시 온라인 박람회 부스에 무료 전시됩니다.
              </p>
            </div>
            <span className="text-[13px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-lg">
              초기 업체 무료 등록
            </span>
          </div>

          {!nextAvailableSlot ? (
            <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl text-[13px] text-amber-900 font-semibold">
              이미 최대 3개 품목을 모두 전시 중입니다. 아래 전시 목록에서 본인 품목을 삭제하면 새 품목을 등록할 수 있습니다.
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[13px] font-semibold text-slate-800 mb-1">
                    참가 업체명 <span className="text-red-600">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={100}
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    placeholder="예: 시화정밀기계"
                    className="w-full min-h-[42px] px-3 py-2 text-sm border border-slate-300 rounded-xl placeholder:text-slate-500"
                  />
                </div>
                <div>
                  <label className="block text-[13px] font-semibold text-slate-800 mb-1">
                    전시 분야 <span className="text-red-600">*</span>
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full min-h-[42px] px-3 py-2 text-sm border border-slate-300 rounded-xl bg-white"
                  >
                    {EXPO_CATEGORIES.filter((c) => c !== '전체').map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[13px] font-semibold text-slate-800 mb-1">
                    소재 권역 <span className="text-red-600">*</span>
                  </label>
                  <select
                    value={region}
                    onChange={(e) => setRegion(e.target.value)}
                    className="w-full min-h-[42px] px-3 py-2 text-sm border border-slate-300 rounded-xl bg-white"
                  >
                    {REGION_OPTIONS.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[13px] font-semibold text-slate-800 mb-1">
                    출품 품목명 <span className="text-red-600">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={120}
                    value={productName}
                    onChange={(e) => setProductName(e.target.value)}
                    placeholder="예: 초정밀 5축 알루미늄 하우징 / 고속 유압 프레스"
                    className="w-full min-h-[42px] px-3 py-2 text-sm border border-slate-300 rounded-xl placeholder:text-slate-500"
                  />
                </div>
                <div>
                  <label className="block text-[13px] font-semibold text-slate-800 mb-1">
                    핵심 사양 요약 <span className="text-red-600">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={160}
                    value={specSummary}
                    onChange={(e) => setSpecSummary(e.target.value)}
                    placeholder="예: 공차 ±0.005mm · AL6061 · 월 3,000EA 양산 가능"
                    className="w-full min-h-[42px] px-3 py-2 text-sm border border-slate-300 rounded-xl placeholder:text-slate-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[13px] font-semibold text-slate-800 mb-1">
                    문의 연락처 <span className="text-red-600">*</span>
                  </label>
                  <input
                    type="tel"
                    required
                    maxLength={30}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="031-000-0000"
                    className="w-full min-h-[42px] px-3 py-2 text-sm border border-slate-300 rounded-xl font-mono-num placeholder:text-slate-500"
                  />
                </div>
                <div>
                  <label className="block text-[13px] font-semibold text-slate-800 mb-1">
                    참고 단가 / 박람회 특가 (선택)
                  </label>
                  <input
                    type="text"
                    maxLength={80}
                    value={priceLabel}
                    onChange={(e) => setPriceLabel(e.target.value)}
                    placeholder="예: 참고 단가 협의 / 대량 납품 가능"
                    className="w-full min-h-[42px] px-3 py-2 text-sm border border-slate-300 rounded-xl placeholder:text-slate-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[13px] font-semibold text-slate-800 mb-1">
                  제품 강점 및 상세 소개 <span className="text-red-600">*</span>
                </label>
                <textarea
                  required
                  rows={3}
                  maxLength={1000}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="제품의 차별화 포인트, 납기, 최소주문수량(MOQ), 시연 가능 여부 등을 입력해 주세요."
                  className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-xl placeholder:text-slate-500"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200">
                <div className="flex items-center gap-3">
                  <label className="min-h-[42px] px-3.5 py-2 text-[13px] font-semibold bg-white border border-slate-300 text-slate-800 rounded-xl hover:bg-slate-50 cursor-pointer inline-flex items-center gap-1.5">
                    <Upload className="w-4 h-4" />
                    {uploading ? '사진 처리 중...' : '전시 제품 사진 첨부 (선택)'}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        setUploading(true);
                        try {
                          const dataUrl = await compressImageFileToDataUrl(file);
                          setImageUrl(dataUrl);
                        } catch (err) {
                          setFeedback(err instanceof Error ? err.message : '사진 업로드 실패');
                        } finally {
                          setUploading(false);
                          e.target.value = '';
                        }
                      }}
                    />
                  </label>
                  {imageUrl && (
                    <span className="text-[13px] font-semibold text-emerald-700 inline-flex items-center gap-2">
                      사진 첨부 완료
                      <button
                        type="button"
                        onClick={() => setImageUrl('')}
                        className="text-red-600 hover:underline"
                      >
                        삭제
                      </button>
                    </span>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={saving}
                  className="min-h-[44px] px-5 py-2.5 text-sm font-bold bg-blue-700 text-white rounded-xl hover:bg-blue-800 disabled:opacity-50 inline-flex items-center gap-1.5"
                >
                  <Sparkles className="w-4 h-4" />
                  {saving ? '등록 중...' : '박람회 전시 무료 등록'}
                </button>
              </div>
            </>
          )}
        </form>
      )}

      {/* Expo Showcase Grid */}
      {filteredItems.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl py-6 px-4 text-center space-y-3">
          <div className="text-[15px] font-bold text-slate-900">
            전시 중인 박람회 품목이 아직 없습니다
          </div>
          <p className="text-[13px] text-slate-600 break-keep">
            우리 회사의 주력 제품과 가공품을 전국 사업자에게 무료로 홍보해 보세요.
          </p>
          <button
            type="button"
            onClick={handleOpenRegister}
            className="min-h-[44px] px-5 py-2.5 text-sm font-semibold border border-slate-300 bg-white text-slate-900 rounded-xl hover:bg-slate-50 inline-flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            첫 글 쓰기 · 무료 전시 등록
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredItems.map((item) => {
            const isOwner = Boolean(currentUserId && item.ownerId === currentUserId);
            const telHref = normalizeTelHref(item.phone);
            return (
              <article
                key={item.id}
                className="bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col"
              >
                {isSafeImageSrc(item.imageUrl) ? (
                  <div className="aspect-[16/10] bg-slate-100 overflow-hidden">
                    <img
                      src={item.imageUrl}
                      alt={item.productName}
                      className="w-full h-full object-cover"
                    />
                  </div>
                ) : (
                  <div className="aspect-[16/10] bg-slate-100 flex items-center justify-center text-slate-400">
                    <Building2 className="w-8 h-8" />
                  </div>
                )}

                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-slate-700">
                      <span className="font-bold text-blue-700">{item.category}</span>
                      <span className="inline-flex items-center gap-1 font-semibold text-slate-800">
                        <MapPin className="w-4 h-4 text-slate-600" />
                        {item.region}
                      </span>
                    </div>
                    <h3 className="text-base font-bold text-slate-950 break-keep">
                      {item.productName}
                    </h3>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-semibold text-slate-800">
                      <span>{item.companyName}</span>
                      <span aria-hidden="true" className="text-slate-300">·</span>
                      <span className="inline-flex items-center gap-1 text-slate-700 font-medium">
                        <Calendar className="w-3.5 h-3.5 text-slate-600" />
                        상시 온라인 전시
                      </span>
                    </div>
                    <div className="text-[13px] text-slate-700 bg-slate-50 border border-slate-200/80 rounded-lg px-3 py-2 break-keep">
                      {item.specSummary}
                    </div>
                    <p className="text-[13px] text-slate-600 leading-relaxed line-clamp-3 break-keep">
                      {item.description}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-slate-200 flex items-center justify-between gap-2">
                    <div className="text-sm font-bold text-slate-900 font-mono-num truncate">
                      {item.priceLabel || '견적·단가 협의'}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {telHref &&
                        (currentUserId ? (
                          <a
                            href={telHref}
                            className="min-h-[40px] px-3.5 py-2 text-[13px] font-bold bg-blue-700 text-white rounded-xl hover:bg-blue-800 inline-flex items-center gap-1.5"
                          >
                            <PhoneCall className="w-3.5 h-3.5" />
                            부스 전화
                          </a>
                        ) : (
                          <button
                            type="button"
                            onClick={onRequireSignIn}
                            className="min-h-[40px] px-3.5 py-2 text-[13px] font-semibold bg-white border border-slate-300 text-slate-800 rounded-xl hover:bg-slate-50 inline-flex items-center gap-1.5"
                          >
                            <PhoneCall className="w-3.5 h-3.5" />
                            로그인 후 문의
                          </button>
                        ))}
                      {isOwner && (
                        <button
                          type="button"
                          onClick={() => void onDeleteExpoItem(item.id)}
                          className="p-2 text-slate-500 hover:text-red-600 rounded-lg hover:bg-red-50"
                          aria-label="박람회 품목 삭제"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
