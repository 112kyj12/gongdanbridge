import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Gavel,
  History,
  MapPin,
  PhoneCall,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { AuctionBid, AuctionCondition, MachineryAuction } from '../types/sihwa';
import { REGION_OPTIONS } from '../data/sihwaSeed';
import { compressImageFileToDataUrl, isSafeImageSrc } from '../utils/imageUpload';
import { normalizeTelHref } from '../utils/pdfGenerator';

interface MachineryAuctionSectionProps {
  auctions: MachineryAuction[];
  bids: AuctionBid[];
  currentUserId: string | null;
  currentUserName: string;
  userCompanyName: string;
  userPhone: string;
  defaultRegion: string;
  onCreateAuction: (
    payload: Omit<
      MachineryAuction,
      | 'id'
      | 'ownerId'
      | 'currentBid'
      | 'bidCount'
      | 'highestBidderId'
      | 'highestBidderName'
      | 'status'
      | 'createdAt'
      | 'updatedAt'
    >
  ) => Promise<void>;
  onPlaceBid: (
    auction: MachineryAuction,
    bidAmount: number,
    bidderName: string,
    isBuyout?: boolean
  ) => Promise<void>;
  onCloseAuction: (auctionId: string) => Promise<void>;
  onDeleteAuction: (auctionId: string) => Promise<void>;
  onRequireSignIn: () => void;
}

const CONDITIONS: AuctionCondition[] = [
  '신품·미사용',
  'A급 중고',
  '현장 가동중',
  '수리·부품용',
];

function formatRemainingTime(endsAtIso: string, status: MachineryAuction['status']): string {
  if (status === 'closed') return '경매 마감';
  const diff = new Date(endsAtIso).getTime() - Date.now();
  if (Number.isNaN(diff) || diff <= 0) return '시간 만료';
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const mins = Math.floor((diff / (1000 * 60)) % 60);
  if (days > 0) return `${days}일 ${hours}시간 남음`;
  return `${hours}시간 ${mins}분 남음`;
}

export const MachineryAuctionSection: React.FC<MachineryAuctionSectionProps> = ({
  auctions,
  bids,
  currentUserId,
  currentUserName,
  userCompanyName,
  userPhone,
  defaultRegion,
  onCreateAuction,
  onPlaceBid,
  onCloseAuction,
  onDeleteAuction,
  onRequireSignIn,
}) => {
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'closed'>('active');
  const [keyword, setKeyword] = useState('');
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [expandedBidsId, setExpandedBidsId] = useState<string | null>(null);
  const [bidInputs, setBidInputs] = useState<Record<string, string>>({});
  const [biddingId, setBiddingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Create form state
  const [sellerCompany, setSellerCompany] = useState(userCompanyName || '');
  const [sellerPhone, setSellerPhone] = useState(userPhone || '');
  const [region, setRegion] = useState(
    defaultRegion && defaultRegion !== '전체' ? defaultRegion : '시화유통상가'
  );
  const [title, setTitle] = useState('');
  const [manufacturer, setManufacturer] = useState('');
  const [modelYear, setModelYear] = useState('');
  const [condition, setCondition] = useState<AuctionCondition>('A급 중고');
  const [description, setDescription] = useState('');
  const [startPrice, setStartPrice] = useState('5000000');
  const [bidStep, setBidStep] = useState('100000');
  const [buyoutPrice, setBuyoutPrice] = useState('');
  const [durationDays, setDurationDays] = useState('7');
  const [imageUrl, setImageUrl] = useState('');
  const [imageUploading, setImageUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  const filteredAuctions = useMemo(() => {
    const q = keyword.trim().toLowerCase();
    return auctions.filter((a) => {
      if (statusFilter !== 'all' && a.status !== statusFilter) return false;
      if (!q) return true;
      return (
        a.title.toLowerCase().includes(q) ||
        a.manufacturer.toLowerCase().includes(q) ||
        a.sellerCompany.toLowerCase().includes(q) ||
        a.region.toLowerCase().includes(q) ||
        a.description.toLowerCase().includes(q)
      );
    });
  }, [auctions, statusFilter, keyword]);

  const bidsByAuction = useMemo(() => {
    const map = new Map<string, AuctionBid[]>();
    for (const b of bids) {
      const arr = map.get(b.auctionId) || [];
      arr.push(b);
      map.set(b.auctionId, arr);
    }
    map.forEach((arr) => arr.sort((a, b) => b.amount - a.amount));
    return map;
  }, [bids]);

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUserId) {
      onRequireSignIn();
      return;
    }
    const parsedStart = Math.max(10000, Math.round(Number(startPrice) || 0));
    const parsedStep = Math.max(1000, Math.round(Number(bidStep) || 10000));
    const parsedBuyout = buyoutPrice.trim() ? Math.round(Number(buyoutPrice) || 0) : undefined;

    if (!sellerCompany.trim() || !title.trim() || !manufacturer.trim() || sellerPhone.trim().length < 7) {
      setFeedback('출품 업체명, 연락처, 기계·제품명, 제조사를 모두 입력해 주세요.');
      return;
    }
    if (parsedBuyout !== undefined && parsedBuyout < parsedStart) {
      setFeedback('즉시구매가는 시작가보다 크거나 같아야 합니다.');
      return;
    }

    const endDate = new Date();
    endDate.setDate(endDate.getDate() + Math.max(1, Math.min(30, Number(durationDays) || 7)));

    setSaving(true);
    setFeedback(null);
    try {
      await onCreateAuction({
        sellerCompany: sellerCompany.trim().slice(0, 100),
        sellerPhone: sellerPhone.trim().slice(0, 30),
        region: region.slice(0, 60),
        title: title.trim().slice(0, 120),
        manufacturer: manufacturer.trim().slice(0, 80),
        modelYear: modelYear.trim().slice(0, 40),
        condition,
        description: description.trim().slice(0, 1000),
        imageUrl: imageUrl || undefined,
        startPrice: parsedStart,
        bidStep: parsedStep,
        buyoutPrice: parsedBuyout,
        endsAtIso: endDate.toISOString(),
      });
      setTitle('');
      setManufacturer('');
      setModelYear('');
      setDescription('');
      setBuyoutPrice('');
      setImageUrl('');
      setShowCreateForm(false);
      setFeedback('기계·설비 경매 출품이 등록되었습니다.');
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : '경매 등록 중 오류가 발생했습니다.');
    } finally {
      setSaving(false);
    }
  };

  const handleSubmitBid = async (auction: MachineryAuction, isBuyout = false) => {
    if (!currentUserId) {
      onRequireSignIn();
      return;
    }
    if (auction.ownerId === currentUserId) {
      setFeedback('본인이 출품한 경매에는 입찰할 수 없습니다.');
      return;
    }
    const minNext = auction.currentBid + auction.bidStep;
    const rawVal = bidInputs[auction.id];
    const amount = isBuyout && auction.buyoutPrice
      ? auction.buyoutPrice
      : rawVal
      ? Math.round(Number(rawVal))
      : minNext;

    if (!Number.isFinite(amount) || amount < minNext) {
      setFeedback(`최소 입찰 가능 금액은 ₩${minNext.toLocaleString('ko-KR')} 이상입니다.`);
      return;
    }

    const bidderLabel = (userCompanyName || currentUserName || '인증 사업자').slice(0, 80);
    setBiddingId(auction.id);
    setFeedback(null);
    try {
      await onPlaceBid(auction, amount, bidderLabel, isBuyout);
      setBidInputs((prev) => ({ ...prev, [auction.id]: String(amount + auction.bidStep) }));
      setFeedback(
        isBuyout
          ? `'${auction.title}' 즉시구매 낙찰(₩${amount.toLocaleString('ko-KR')})이 완료되었습니다.`
          : `'${auction.title}'에 ₩${amount.toLocaleString('ko-KR')} 입찰이 완료되었습니다.`
      );
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : '입찰 처리 중 오류가 발생했습니다.');
    } finally {
      setBiddingId(null);
    }
  };

  return (
    <div className="space-y-4">
      {/* Header & Controls */}
      <div className="bg-white border border-slate-200/80 shadow-[0_1px_4px_rgba(15,23,42,0.05)] rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-700">
              <Gavel className="w-4 h-4" />
              공단브릿지 기계회사 제품 경매장
            </div>
            <h2 className="text-lg sm:text-xl font-bold text-slate-950 mt-0.5 break-keep">
              CNC·선반·레이저·산업기계 실시간 입찰 경매
            </h2>
            <p className="text-xs text-slate-600 mt-1 break-keep">
              기계 제작사·유통사가 보유한 신품·유휴 설비 및 부품을 직접 경매에 올리고 실시간 입찰로 거래할 수 있습니다.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              if (!currentUserId) {
                onRequireSignIn();
                return;
              }
              setShowCreateForm((v) => !v);
            }}
            className="px-4 py-2.5 min-h-[42px] text-xs font-bold bg-blue-700 text-white rounded-xl hover:bg-blue-800 inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
          >
            {showCreateForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            {showCreateForm ? '출품 양식 닫기' : '기계 경매 출품하기'}
          </button>
        </div>

        {/* Filter & Search Bar */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 pt-2 border-t border-slate-100">
          <div className="flex items-center gap-1.5">
            {(
              [
                ['active', '진행중'],
                ['closed', '마감·낙찰'],
                ['all', '전체'],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setStatusFilter(val)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                  statusFilter === val
                    ? 'bg-slate-950 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="relative flex-1 min-w-0">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder="기계명, 제조사(화천·두산·아마다 등), 출품업체 검색..."
              className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white"
            />
          </div>
        </div>
      </div>

      {feedback && (
        <div className="p-3.5 bg-blue-50 border border-blue-200 rounded-xl text-xs font-semibold text-blue-900">
          {feedback}
        </div>
      )}

      {/* Auction Listing Composer */}
      {showCreateForm && (
        <form
          onSubmit={handleCreateSubmit}
          className="bg-white border border-blue-200 shadow-sm rounded-2xl p-4 sm:p-6 space-y-4"
        >
          <div className="border-b border-slate-100 pb-3">
            <h3 className="text-base font-bold text-slate-950">새 기계·설비 경매 출품</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              실제 보유 장비 사진과 시작가·입찰단위를 입력하면 즉시 실시간 경매가 시작됩니다.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">출품 업체명 *</label>
              <input
                type="text"
                required
                maxLength={100}
                value={sellerCompany}
                onChange={(e) => setSellerCompany(e.target.value)}
                placeholder="예: 시화정밀기계"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">담당자 연락처 *</label>
              <input
                type="tel"
                required
                maxLength={30}
                value={sellerPhone}
                onChange={(e) => setSellerPhone(e.target.value)}
                placeholder="010-0000-0000"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono-num"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">소재 권역 *</label>
              <select
                value={region}
                onChange={(e) => setRegion(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
              >
                {REGION_OPTIONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                경매 기계·제품명 *
              </label>
              <input
                type="text"
                required
                maxLength={120}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="예: 두산 CNC 선반 PUMA 2600Y (8인치 척)"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">제조사 *</label>
              <input
                type="text"
                required
                maxLength={80}
                value={manufacturer}
                onChange={(e) => setManufacturer(e.target.value)}
                placeholder="예: DN솔루션즈 / 화천"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">연식·상태</label>
              <div className="grid grid-cols-2 gap-1.5">
                <input
                  type="text"
                  maxLength={40}
                  value={modelYear}
                  onChange={(e) => setModelYear(e.target.value)}
                  placeholder="2021년식"
                  className="w-full px-2.5 py-2 text-xs border border-slate-200 rounded-lg"
                />
                <select
                  value={condition}
                  onChange={(e) => setCondition(e.target.value as AuctionCondition)}
                  className="w-full px-2 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                >
                  {CONDITIONS.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">시작가 (원) *</label>
              <input
                type="number"
                required
                min={10000}
                step={10000}
                value={startPrice}
                onChange={(e) => setStartPrice(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono-num"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">입찰 단위 (원) *</label>
              <input
                type="number"
                required
                min={1000}
                step={10000}
                value={bidStep}
                onChange={(e) => setBidStep(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono-num"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                즉시구매가 (선택)
              </label>
              <input
                type="number"
                min={0}
                step={10000}
                value={buyoutPrice}
                onChange={(e) => setBuyoutPrice(e.target.value)}
                placeholder="미입력 시 생략"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono-num"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">경매 기간 (일)</label>
              <select
                value={durationDays}
                onChange={(e) => setDurationDays(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
              >
                <option value="3">3일간 진행</option>
                <option value="7">7일간 진행</option>
                <option value="14">14일간 진행</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              설비 제원 및 상태 설명 *
            </label>
            <textarea
              required
              rows={3}
              maxLength={1000}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="컨트롤러 종류(FANUC 등), 주축 RPM, 상차 조건, 시운전 가능 여부 등을 입력해 주세요."
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
            <div className="flex items-center gap-3">
              <label className="px-3 py-2 text-xs font-semibold bg-slate-100 text-slate-800 rounded-lg hover:bg-slate-200 cursor-pointer inline-flex items-center gap-1.5">
                <Upload className="w-3.5 h-3.5" />
                {imageUploading ? '사진 최적화 중...' : '장비 사진 첨부'}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    setImageUploading(true);
                    try {
                      const dataUrl = await compressImageFileToDataUrl(file);
                      setImageUrl(dataUrl);
                    } catch (err) {
                      setFeedback(err instanceof Error ? err.message : '사진 업로드 실패');
                    } finally {
                      setImageUploading(false);
                      e.target.value = '';
                    }
                  }}
                />
              </label>
              {imageUrl && (
                <div className="flex items-center gap-2 text-xs text-emerald-700 font-semibold">
                  <span>사진 첨부됨</span>
                  <button
                    type="button"
                    onClick={() => setImageUrl('')}
                    className="text-rose-600 hover:underline"
                  >
                    삭제
                  </button>
                </div>
              )}
            </div>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 text-xs font-bold bg-blue-700 text-white rounded-xl hover:bg-blue-800 disabled:opacity-50"
            >
              {saving ? '경매 등록 중...' : '경매 출품 등록'}
            </button>
          </div>
        </form>
      )}

      {/* Auction Grid */}
      {filteredAuctions.length === 0 ? (
        <div className="bg-white border border-dashed border-slate-300 rounded-2xl py-6 px-5 text-center space-y-3">
          <Gavel className="w-7 h-7 text-slate-500 mx-auto" />
          <div className="text-[15px] font-bold text-slate-950">
            등록된 기계 경매 매물이 아직 없습니다
          </div>
          <p className="text-[13px] text-slate-600 break-keep">
            첫 번째로 CNC·선반·밀링·레이저 등 산업기계나 부품을 경매에 출품해 보세요.
          </p>
          <button
            type="button"
            onClick={() => {
              if (!currentUserId) {
                onRequireSignIn();
                return;
              }
              setShowCreateForm(true);
            }}
            className="min-h-[44px] px-5 py-2.5 text-sm font-bold bg-blue-700 text-white rounded-xl hover:bg-blue-800 inline-flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            첫 글 쓰기 · 경매 출품
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filteredAuctions.map((auction) => {
            const isOwner = Boolean(currentUserId && auction.ownerId === currentUserId);
            const isExpired = new Date(auction.endsAtIso).getTime() <= Date.now();
            const canBid = auction.status === 'active' && !isExpired && !isOwner;
            const minNextBid = auction.currentBid + auction.bidStep;
            const auctionBids = bidsByAuction.get(auction.id) || [];
            const telHref = normalizeTelHref(auction.sellerPhone);

            return (
              <article
                key={auction.id}
                className="bg-white border border-slate-200/90 shadow-[0_1px_4px_rgba(15,23,42,0.04)] rounded-2xl overflow-hidden flex flex-col"
              >
                {isSafeImageSrc(auction.imageUrl) && (
                  <div className="aspect-[16/9] bg-slate-100 overflow-hidden">
                    <img
                      src={auction.imageUrl}
                      alt={auction.title}
                      className="w-full h-full object-cover"
                    />
                  </div>
                )}

                <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between gap-4">
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-[13px] font-semibold text-slate-700 flex flex-wrap items-center gap-1.5">
                          <span className="text-blue-700 font-bold">{auction.manufacturer}</span>
                          {auction.modelYear && <span>· {auction.modelYear}</span>}
                          <span>· {auction.condition}</span>
                          <span className="inline-flex items-center gap-0.5">
                            · <MapPin className="w-3.5 h-3.5" /> {auction.region}
                          </span>
                        </div>
                        <h3 className="text-base sm:text-[17px] font-bold text-slate-950 mt-1 break-keep">
                          {auction.title}
                        </h3>
                      </div>
                      <span
                        className={`text-[13px] font-bold whitespace-nowrap shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border ${
                          auction.status === 'active' && !isExpired
                            ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                            : 'bg-slate-100 border-slate-300 text-slate-700'
                        }`}
                      >
                        <Clock className="w-3.5 h-3.5" />
                        {formatRemainingTime(auction.endsAtIso, auction.status)}
                      </span>
                    </div>

                    <p className="text-[14px] text-slate-700 leading-relaxed break-keep line-clamp-3">
                      {auction.description}
                    </p>

                    {/* Price & Bid Info */}
                    <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 grid grid-cols-2 gap-3">
                      <div>
                        <div className="text-[13px] text-slate-600 font-medium">
                          {auction.bidCount > 0 ? '현재 최고 입찰가' : '경매 시작가'}
                        </div>
                        <div className="text-lg font-bold font-mono-num text-blue-700">
                          ₩{auction.currentBid.toLocaleString('ko-KR')}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-[13px] text-slate-600">
                          {auction.bidCount > 0 ? `입찰 ${auction.bidCount}건 · ` : ''}호가 +₩
                          {auction.bidStep.toLocaleString('ko-KR')}
                        </div>
                        <div className="text-[13px] font-bold text-slate-900 mt-1 truncate">
                          {auction.highestBidderName
                            ? `최고가: ${auction.highestBidderName}`
                            : `출품: ${auction.sellerCompany}`}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="space-y-2.5 pt-2 border-t border-slate-100">
                    {canBid && (
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          type="number"
                          min={minNextBid}
                          step={auction.bidStep}
                          value={bidInputs[auction.id] ?? String(minNextBid)}
                          onChange={(e) =>
                            setBidInputs((prev) => ({ ...prev, [auction.id]: e.target.value }))
                          }
                          className="flex-1 min-w-[130px] px-3 py-2 text-xs font-mono-num font-bold border border-slate-300 rounded-lg"
                        />
                        <button
                          type="button"
                          disabled={biddingId === auction.id}
                          onClick={() => void handleSubmitBid(auction, false)}
                          className="px-4 py-2 text-xs font-bold bg-blue-700 text-white rounded-lg hover:bg-blue-800 disabled:opacity-50 whitespace-nowrap"
                        >
                          {biddingId === auction.id ? '입찰 중...' : '입찰하기'}
                        </button>
                        {auction.buyoutPrice && auction.buyoutPrice > auction.currentBid && (
                          <button
                            type="button"
                            disabled={biddingId === auction.id}
                            onClick={() => void handleSubmitBid(auction, true)}
                            className="px-3 py-2 text-xs font-bold bg-amber-600 text-white rounded-lg hover:bg-amber-700 disabled:opacity-50 whitespace-nowrap font-mono-num"
                          >
                            즉시구매 ₩{auction.buyoutPrice.toLocaleString('ko-KR')}
                          </button>
                        )}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2">
                        {telHref &&
                          (currentUserId ? (
                            <a
                              href={telHref}
                              className="px-2.5 py-1.5 font-semibold border border-slate-200 text-slate-800 rounded-lg hover:bg-slate-50 inline-flex items-center gap-1"
                            >
                              <PhoneCall className="w-3.5 h-3.5 text-blue-700" />
                              {auction.sellerCompany} 문의
                            </a>
                          ) : (
                            <button
                              type="button"
                              onClick={onRequireSignIn}
                              className="px-2.5 py-1.5 font-semibold border border-slate-200 bg-slate-50 text-slate-700 rounded-lg hover:bg-slate-100 inline-flex items-center gap-1"
                            >
                              <PhoneCall className="w-3.5 h-3.5 text-slate-500" />
                              로그인 후 연락처
                            </button>
                          ))}
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedBidsId((prev) => (prev === auction.id ? null : auction.id))
                          }
                          className="px-2.5 py-1.5 font-semibold text-slate-600 hover:text-slate-950 inline-flex items-center gap-1"
                        >
                          <History className="w-3.5 h-3.5" />
                          입찰내역 ({auctionBids.length})
                        </button>
                      </div>

                      {isOwner && (
                        <div className="flex items-center gap-1.5">
                          {auction.status === 'active' && (
                            <button
                              type="button"
                              onClick={() => void onCloseAuction(auction.id)}
                              className="px-2.5 py-1.5 font-semibold bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 inline-flex items-center gap-1"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              낙찰·마감
                            </button>
                          )}
                          {auction.bidCount === 0 && (
                            <button
                              type="button"
                              onClick={() => void onDeleteAuction(auction.id)}
                              className="p-1.5 text-slate-400 hover:text-rose-600"
                              aria-label="경매 삭제"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      )}
                    </div>

                    {expandedBidsId === auction.id && (
                      <div className="bg-slate-50 rounded-xl p-3 space-y-1.5 text-xs">
                        {auctionBids.length === 0 ? (
                          <div className="text-slate-500">아직 입찰 내역이 없습니다.</div>
                        ) : (
                          auctionBids.slice(0, 6).map((b, i) => (
                            <div
                              key={b.id}
                              className="flex items-center justify-between border-b border-slate-200/60 last:border-0 pb-1 last:pb-0"
                            >
                              <span className="font-semibold text-slate-800">
                                {i === 0 ? '최고 · ' : ''}
                                {b.bidderName}
                              </span>
                              <span className="font-mono-num font-bold text-blue-700">
                                ₩{b.amount.toLocaleString('ko-KR')}
                              </span>
                            </div>
                          ))
                        )}
                      </div>
                    )}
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
