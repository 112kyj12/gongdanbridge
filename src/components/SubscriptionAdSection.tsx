import React, { useMemo, useState } from 'react';
import {
  Building2,
  Check,
  FileText,
  Handshake,
  ShieldCheck,
  Sparkles,
  Store,
  Trash2,
} from 'lucide-react';
import type { AdBanner, PaymentOrder, PlanTier } from '../types/sihwa';
import {
  AD_EXPOSURE_REGIONS,
  getAdRegions,
  isAdVisibleInRegion,
  REGION_OPTIONS,
  toAdExposureRegionId,
} from '../data/sihwaSeed';
import { HorizontalScrollBar } from './HorizontalScrollBar';

interface SubscriptionAdSectionProps {
  userPlan: PlanTier;
  cargoPartner: boolean;
  currentUserId: string | null;
  currentUserName: string;
  currentUserEmail: string;
  userPhone: string;
  isDeveloperAdmin: boolean;
  myBusinessCount: number;
  ads: AdBanner[];
  paymentOrders: PaymentOrder[];
  defaultRegion?: string;
  onChangePlan: (nextPlan: PlanTier) => Promise<void>;
  onToggleCargoPartner: (active: boolean) => Promise<void>;
  onCreateAd: (
    payload: Omit<AdBanner, 'id' | 'ownerId' | 'createdAt' | 'updatedAt' | 'status'>
  ) => Promise<void>;
  onDeleteAd: (adId: string) => Promise<void>;
  onCreatePaymentOrder: (
    payload: Omit<PaymentOrder, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onUpdatePaymentOrderStatus: (
    orderId: string,
    status: PaymentOrder['status']
  ) => Promise<void>;
  onRequireSignIn: () => void;
  onOpenRegisterBusiness?: () => void;
}

function isSafeBannerImage(url?: string): boolean {
  if (!url) return false;
  return (
    /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(url) ||
    url.startsWith('https://')
  );
}

export const SubscriptionAdSection: React.FC<SubscriptionAdSectionProps> = ({
  currentUserId,
  myBusinessCount,
  ads,
  defaultRegion,
  onDeleteAd,
  onOpenRegisterBusiness,
}) => {
  const [regionFilter, setRegionFilter] = useState<string>(
    defaultRegion && REGION_OPTIONS.includes(defaultRegion as (typeof REGION_OPTIONS)[number])
      ? toAdExposureRegionId(defaultRegion)
      : '전체'
  );

  const filteredAds = useMemo(
    () => ads.filter((ad) => isAdVisibleInRegion(ad, regionFilter)),
    [ads, regionFilter]
  );

  const benefits = [
    {
      icon: Building2,
      title: '초기 업체 무료 등록 (복수 사업장 포함)',
      desc: '대표 사업장뿐 아니라 지점·전시장·가공공장까지 개수 제한 없이 무료로 등록하고 관리할 수 있습니다.',
    },
    {
      icon: FileText,
      title: '견적 요청 · 비교표 · 시험성적서 전 기능 무료',
      desc: '여러 가공·유통 업체에 동시에 견적 요청을 보내고 금액·납기를 한눈에 비교할 수 있습니다.',
    },
    {
      icon: ShieldCheck,
      title: '가공도면 보안 열람 · 워터마크 무료',
      desc: '비밀유지 동의, 개인별 3명 열람 제한, 대각선 워터마크, 열람 로그와 증거 패키지 PDF를 무료로 제공합니다.',
    },
    {
      icon: Sparkles,
      title: '창립 파트너 메인 무료 노출',
      desc: '초기에 참여해 주신 사장님들의 사업장은 공단브릿지 메인 화면 창립 파트너 영역에 우선 소개됩니다.',
    },
    {
      icon: Store,
      title: '온라인 자체 박람회 무료 전시',
      desc: '업체당 최대 3개 주력 품목을 사진·사양과 함께 온라인 산업 박람회 부스에 무료로 올릴 수 있습니다.',
    },
  ];

  return (
    <section className="space-y-5">
      {/* Founding Partner Hero Card */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 pb-4">
          <div className="space-y-1.5">
            <div className="text-[13px] font-bold text-amber-800 inline-flex items-center gap-1.5">
              <Handshake className="w-4 h-4" />
              창립 파트너 혜택 안내
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-slate-950 break-keep">
              초기 업체 무료 등록 · 창립 파트너를 모집하고 있습니다
            </h2>
            <p className="text-[15px] text-slate-600 leading-relaxed break-keep">
              공단브릿지는 전국 유통상가와 공업단지 사장님들이 현장에서 바로 쓰는 B2B 연결 플랫폼입니다.
              초기 입점 기간 동안 사업장 등록, 견적 요청, 도면 보안 열람 등 모든 기능을 무료로 제공합니다.
            </p>
          </div>
          {currentUserId && myBusinessCount > 0 && (
            <div className="text-[13px] font-bold text-slate-800 border border-slate-200 px-3.5 py-2.5 rounded-xl font-mono-num shrink-0 self-start">
              내 등록 사업장 {myBusinessCount}곳
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {benefits.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="border border-slate-200 rounded-xl p-4 bg-white space-y-2"
              >
                <div className="flex items-center gap-2 text-slate-950 font-bold text-[15px]">
                  <Icon className="w-4 h-4 text-blue-700 shrink-0" />
                  <span className="break-keep">{item.title}</span>
                </div>
                <p className="text-[14px] text-slate-600 leading-relaxed break-keep">
                  {item.desc}
                </p>
              </div>
            );
          })}
        </div>

        <div className="border-t border-slate-200 pt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="text-[15px] font-bold text-slate-950 flex items-center gap-1.5">
              <Check className="w-4 h-4 text-emerald-700 shrink-0" />
              별도 가입비나 이용 요금 없이 바로 시작하실 수 있습니다
            </div>
            <p className="text-[14px] text-slate-600 break-keep">
              상단 사업장 등록 버튼으로 업체를 올리시면 초기 창립 파트너로 무료 안내해 드립니다.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {onOpenRegisterBusiness && (
              <button
                type="button"
                onClick={onOpenRegisterBusiness}
                className="flex-1 sm:flex-initial min-h-[44px] px-5 py-2.5 text-[15px] font-bold bg-blue-700 text-white rounded-xl hover:bg-blue-800 whitespace-nowrap"
              >
                사업장 무료 등록
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Founding Partner Spotlight List */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
          <div>
            <h3 className="text-base sm:text-lg font-bold text-slate-950">
              권역별 창립 파트너 무료 노출 업체
            </h3>
            <p className="text-[13px] text-slate-600 mt-0.5">
              지역별 메인 화면에 함께 소개되고 있는 창립 파트너 사업장입니다.
            </p>
          </div>
          {ads.length > 0 && (
            <span className="text-[13px] text-slate-600 font-mono-num font-semibold">
              {filteredAds.length}곳 소개 중
            </span>
          )}
        </div>

        <HorizontalScrollBar ariaLabel="창립 파트너 권역 필터" contentClassName="gap-2">
          {['전체', ...AD_EXPOSURE_REGIONS.map((opt) => opt.id)].map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRegionFilter(r)}
              className={`min-h-[40px] px-3.5 py-2 text-[13px] font-semibold rounded-xl whitespace-nowrap shrink-0 transition-colors ${
                regionFilter === r
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-800 border border-slate-200 hover:bg-slate-200'
              }`}
            >
              {r === '전체' ? '전국 전체' : r}
            </button>
          ))}
        </HorizontalScrollBar>

        {filteredAds.length === 0 ? (
          <div className="py-6 px-4 text-center space-y-3 border border-slate-200 rounded-xl bg-white">
            <p className="text-[15px] font-bold text-slate-900">
              창립 파트너 무료 노출 업체를 모집 중입니다
            </p>
            <p className="text-[14px] text-slate-600 break-keep">
              상단에서 사업장을 등록하시면 창립 파트너로 무료 소개해 드립니다.
            </p>
            {onOpenRegisterBusiness && (
              <div className="pt-1">
                <button
                  type="button"
                  onClick={onOpenRegisterBusiness}
                  className="min-h-[44px] px-5 py-2 text-[14px] font-bold bg-blue-700 text-white rounded-xl hover:bg-blue-800"
                >
                  사업장 무료 등록
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {filteredAds.map((ad) => {
              const isOwner = currentUserId && ad.ownerId === currentUserId && !ad.isSample;
              const exposedRegions = getAdRegions(ad);
              return (
                <div
                  key={ad.id}
                  className="border border-slate-200 rounded-xl p-4 flex items-start justify-between gap-3 bg-white"
                >
                  <div className="flex flex-col sm:flex-row items-start gap-3 min-w-0 flex-1">
                    {isSafeBannerImage(ad.imageUrl) && (
                      <img
                        src={ad.imageUrl}
                        alt={`${ad.companyName} 소개 이미지`}
                        className="w-full sm:w-28 h-28 sm:h-20 object-cover rounded-lg border border-slate-200 shrink-0"
                      />
                    )}
                    <div className="space-y-1 min-w-0 flex-1">
                      <div className="text-[13px] text-slate-600 flex flex-wrap items-center gap-x-1.5">
                        <span className="font-bold text-amber-800">창립 파트너</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-semibold text-slate-900">{ad.companyName}</span>
                      </div>
                      <div className="text-[15px] font-bold text-slate-950">{ad.headline}</div>
                      {ad.subcopy && <div className="text-[13px] text-slate-600">{ad.subcopy}</div>}
                      <div className="text-[13px] text-slate-600 pt-0.5">
                        소개 권역: <strong className="text-slate-900">{exposedRegions.join(', ')}</strong>
                      </div>
                      <div className="text-[13px] text-slate-600 font-mono-num">
                        {[ad.region || '시화유통상가', ad.zone, ad.dongHosu].filter(Boolean).join(' ')}
                      </div>
                    </div>
                  </div>
                  {isOwner && (
                    <button
                      type="button"
                      onClick={() => void onDeleteAd(ad.id)}
                      aria-label="소개 배너 삭제"
                      className="p-2 text-slate-500 hover:text-red-600 rounded-lg hover:bg-red-50 shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
};
