import React, { useEffect, useState } from 'react';
import {
  Building2,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Navigation,
  PhoneCall,
  Sparkles,
} from 'lucide-react';
import type { AdBanner, Business } from '../types/sihwa';
import { getAdRegions } from '../data/sihwaSeed';
import {
  buildGoogleMapsLink,
  buildKakaoNaviLink,
  normalizeTelHref,
} from '../utils/pdfGenerator';

interface AdBannerSliderProps {
  ads: AdBanner[];
  variant: 'top' | 'feed';
  activeRegion?: string;
  businesses?: Business[];
  currentUserId?: string | null;
  onSelectBusiness?: (business: Business) => void;
  onRequireSignIn?: () => void;
  onOpenAdApply: () => void;
}

function isSafeBannerImageUrl(url?: string): boolean {
  if (!url) return false;
  return (
    /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(url) ||
    url.startsWith('https://')
  );
}

export const AdBannerSlider: React.FC<AdBannerSliderProps> = ({
  ads,
  variant,
  activeRegion = '시화유통상가',
  businesses = [],
  currentUserId = null,
  onSelectBusiness,
  onRequireSignIn,
  onOpenAdApply,
}) => {
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  const regionLabel =
    !activeRegion || activeRegion === '전체' ? '전국 공단·유통상가' : activeRegion;

  const showcaseBusinesses = businesses.slice(0, 4);

  const foundingSlides = [
    {
      id: `founding-main-${regionLabel}`,
      tag: `창립 파트너 안내 · ${regionLabel}`,
      title: '창립 파트너 업체 무료 노출 중',
      subtitle:
        '초기 등록 사업장은 별도 비용 없이 메인 배너와 지역 검색에 우선 소개됩니다.',
    },
    {
      id: `founding-benefit-${regionLabel}`,
      tag: '초기 업체 무료 등록 혜택',
      title: '사업장 등록 · 견적 요청 · 도면 보안 열람 전 기능 무료',
      subtitle:
        '현장 사장님들이 부담 없이 거래처를 연결할 수 있도록 모든 기능을 무료로 개방하고 있습니다.',
    },
  ];

  const mode: 'ads' | 'businesses' | 'founding' =
    ads.length > 0 ? 'ads' : showcaseBusinesses.length > 0 ? 'businesses' : 'founding';

  const slideCount =
    mode === 'ads'
      ? ads.length
      : mode === 'businesses'
      ? showcaseBusinesses.length + 1
      : foundingSlides.length;

  useEffect(() => {
    setActiveIndex(0);
  }, [activeRegion, ads.length, showcaseBusinesses.length]);

  useEffect(() => {
    if (activeIndex >= slideCount) {
      setActiveIndex(0);
    }
  }, [activeIndex, slideCount]);

  useEffect(() => {
    if (slideCount <= 1 || paused) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % slideCount);
    }, 5500);
    return () => window.clearInterval(timer);
  }, [slideCount, paused]);

  const handlePrev = () => {
    setActiveIndex((prev) => (prev - 1 + slideCount) % slideCount);
  };

  const handleNext = () => {
    setActiveIndex((prev) => (prev + 1) % slideCount);
  };

  const isFeed = variant === 'feed';

  return (
    <section
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className={`rounded-2xl border overflow-hidden ${
        isFeed
          ? 'col-span-full bg-stone-50 text-slate-900 border-stone-200'
          : 'bg-amber-50/60 text-slate-900 border-amber-200/80'
      }`}
      aria-label={`${regionLabel} 창립 파트너 무료 노출 안내`}
    >
      <div className="relative overflow-hidden">
        <div
          className="flex transition-transform duration-300 ease-out"
          style={{ transform: `translateX(-${activeIndex * 100}%)` }}
        >
          {mode === 'ads'
            ? ads.map((ad) => {
                const paidRegions = getAdRegions(ad);
                const mapHref = buildGoogleMapsLink({
                  region: ad.region || paidRegions[0] || '시화유통상가',
                  zone: ad.zone || '시화유통상가',
                  dong: ad.dongHosu || '',
                  hosu: '',
                  name: ad.companyName,
                });
                const kakaoNaviHref = buildKakaoNaviLink({
                  region: ad.region || paidRegions[0] || '시화유통상가',
                  zone: ad.zone || '시화유통상가',
                  dong: ad.dongHosu || '',
                  hosu: '',
                  name: ad.companyName,
                });
                return (
                  <div
                    key={ad.id}
                    className="w-full shrink-0 px-4 py-3.5 sm:px-5 sm:py-4 flex flex-col md:flex-row md:items-center justify-between gap-3"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center gap-3 min-w-0 flex-1">
                      {isSafeBannerImageUrl(ad.imageUrl) ? (
                        <img
                          src={ad.imageUrl}
                          alt={`${ad.companyName} 창립 파트너 배너`}
                          className="w-full sm:w-40 md:w-44 h-28 sm:h-20 object-cover rounded-xl shrink-0 border border-amber-200/80 bg-white"
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center shrink-0 border border-amber-200">
                          <Building2 className="w-5 h-5" />
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[13px] text-slate-700">
                          <span className="font-bold text-amber-800">
                            창립 파트너 무료 노출 · {regionLabel}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-bold text-slate-900">{ad.companyName}</span>
                          {(ad.zone || ad.dongHosu) && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>{[ad.zone, ad.dongHosu].filter(Boolean).join(' ')}</span>
                            </>
                          )}
                        </div>
                        <div className="text-[15px] sm:text-base font-bold text-slate-950 mt-1 leading-snug line-clamp-2 sm:truncate">
                          {ad.headline}
                        </div>
                        {ad.subcopy && (
                          <div className="text-[13px] text-slate-600 mt-1 leading-relaxed line-clamp-2 sm:truncate">
                            {ad.subcopy}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 shrink-0">
                      <a
                        href={kakaoNaviHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-h-[42px] px-3 py-2 text-[13px] font-semibold rounded-xl border border-slate-300 bg-white text-slate-800 hover:bg-slate-50 flex items-center justify-center gap-1.5 whitespace-nowrap"
                      >
                        <Navigation className="w-3.5 h-3.5 text-slate-700" />
                        카카오내비
                      </a>
                      <a
                        href={mapHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-h-[42px] px-3 py-2 text-[13px] font-semibold rounded-xl border border-slate-300 bg-white text-slate-800 hover:bg-slate-50 flex items-center justify-center gap-1.5 whitespace-nowrap"
                      >
                        <ExternalLink className="w-3.5 h-3.5 text-slate-700" />
                        구글지도
                      </a>
                      {currentUserId ? (
                        <a
                          href={normalizeTelHref(ad.phone)}
                          className="col-span-2 sm:col-span-1 min-h-[42px] px-3.5 py-2 text-[13px] font-bold rounded-xl border border-slate-400 bg-white text-slate-900 hover:bg-slate-100 flex items-center justify-center gap-1.5 whitespace-nowrap font-mono-num"
                        >
                          <PhoneCall className="w-3.5 h-3.5 text-blue-700" />
                          {ad.phone}
                        </a>
                      ) : (
                        <button
                          type="button"
                          onClick={onRequireSignIn || onOpenAdApply}
                          className="col-span-2 sm:col-span-1 min-h-[42px] px-3.5 py-2 text-[13px] font-semibold rounded-xl border border-slate-300 bg-white text-slate-800 hover:bg-slate-50 flex items-center justify-center gap-1.5 whitespace-nowrap"
                        >
                          <PhoneCall className="w-3.5 h-3.5 text-slate-700" />
                          로그인 후 전화
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            : mode === 'businesses'
            ? [
                ...showcaseBusinesses.map((biz) => (
                  <div
                    key={`biz-slide-${biz.id}`}
                    className="w-full shrink-0 px-4 py-3.5 sm:px-5 sm:py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
                      <div className="w-10 h-10 rounded-xl bg-white border border-amber-200 text-amber-800 flex items-center justify-center shrink-0">
                        <Building2 className="w-5 h-5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[13px] font-bold text-amber-900">
                          <span>창립 파트너 업체 무료 노출 중</span>
                          <span aria-hidden="true" className="text-amber-400">·</span>
                          <span className="text-slate-700 font-semibold">
                            {[biz.region || '시화유통상가', biz.dong, biz.hosu]
                              .filter(Boolean)
                              .join(' ')}
                          </span>
                        </div>
                        <div className="text-[15px] font-bold text-slate-950 mt-0.5 truncate">
                          {biz.name} · {biz.category}
                        </div>
                        <div className="text-[13px] text-slate-600 mt-0.5 truncate">
                          {biz.description || biz.equipment || `${biz.zone} 입점 사업장 · 무료 견적 요청 가능`}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {onSelectBusiness && (
                        <button
                          type="button"
                          onClick={() => onSelectBusiness(biz)}
                          className="flex-1 sm:flex-initial min-h-[42px] px-3.5 py-2 text-[13px] font-semibold rounded-xl border border-slate-300 bg-white text-slate-900 hover:bg-slate-50 whitespace-nowrap"
                        >
                          업체 상세 보기
                        </button>
                      )}
                    </div>
                  </div>
                )),
                <div
                  key="biz-slide-invite"
                  className="w-full shrink-0 px-4 py-3.5 sm:px-5 sm:py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-start sm:items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-white border border-amber-200 text-amber-800 flex items-center justify-center shrink-0">
                      <Sparkles className="w-5 h-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-[13px] font-bold text-amber-900">
                        창립 파트너 혜택 · {regionLabel}
                      </div>
                      <div className="text-[15px] font-bold text-slate-950 mt-0.5">
                        우리 사업장도 초기 창립 파트너로 무료 소개해 보세요
                      </div>
                      <div className="text-[13px] text-slate-600 mt-0.5">
                        초기 등록 업체는 별도 비용 없이 메인 배너와 검색 상단에 우선 안내됩니다.
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={onOpenAdApply}
                    className="w-full sm:w-auto min-h-[42px] px-4 py-2 text-[13px] font-semibold rounded-xl border border-amber-400 bg-white text-amber-900 hover:bg-amber-50 shrink-0 whitespace-nowrap"
                  >
                    파트너 안내 보기
                  </button>
                </div>,
              ]
            : foundingSlides.map((slide) => (
                <div
                  key={slide.id}
                  className="w-full shrink-0 px-4 py-3.5 sm:px-5 sm:py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-start sm:items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-white border border-amber-200 text-amber-800 flex items-center justify-center shrink-0">
                      <Sparkles className="w-5 h-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-[13px] font-bold text-amber-900">{slide.tag}</div>
                      <div className="text-[15px] font-bold text-slate-950 leading-snug mt-0.5">
                        {slide.title}
                      </div>
                      <div className="text-[13px] text-slate-600 mt-1 leading-relaxed">
                        {slide.subtitle}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={onOpenAdApply}
                    className="w-full sm:w-auto min-h-[42px] px-4 py-2 text-[13px] font-semibold rounded-xl border border-amber-400 bg-white text-amber-900 hover:bg-amber-50 shrink-0 whitespace-nowrap"
                  >
                    파트너 안내 보기
                  </button>
                </div>
              ))}
        </div>
      </div>

      {/* Slide Controls Footer Bar */}
      {slideCount > 1 && (
        <div className="px-4 py-2 border-t border-amber-200/70 bg-white/70 flex items-center justify-between text-[13px] text-slate-600">
          <div className="flex items-center gap-1.5">
            {Array.from({ length: slideCount }).map((_, i) => (
              <button
                key={i}
                type="button"
                onClick={() => setActiveIndex(i)}
                aria-label={`${i + 1}번 안내로 이동`}
                className={`h-2 rounded-full transition-all ${
                  i === activeIndex
                    ? 'w-6 bg-amber-700'
                    : 'w-2 bg-amber-300 hover:bg-amber-400'
                }`}
              />
            ))}
          </div>

          <div className="flex items-center gap-2">
            <span className="font-mono-num font-semibold text-slate-700">
              {activeIndex + 1} / {slideCount}
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handlePrev}
                aria-label="이전 안내"
                className="p-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={handleNext}
                aria-label="다음 안내"
                className="p-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
