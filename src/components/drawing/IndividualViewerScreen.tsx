import React, { useMemo } from 'react';
import {
  CheckCircle2,
  Clock,
  Eye,
  FileCheck2,
  Link2,
  Lock,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import type { DrawingAccount, DrawingGrant, DrawingRfq } from '../../types/drawingAccess';
import {
  DISCLOSURE_STAGE_LABEL,
  formatKoreanDateTime,
  formatRemainingTime,
  getEffectiveGrantStatus,
  GRANT_STATUS_LABEL,
  isSharedAccountName,
} from '../../types/drawingAccess';

interface IndividualViewerScreenProps {
  individuals: DrawingAccount[];
  selectedIndividualId: string;
  onSelectIndividualId: (accountId: string) => void;
  rfqs: DrawingRfq[];
  grants: DrawingGrant[];
  onRequestOpenNda: (grant: DrawingGrant, rfq: DrawingRfq) => void;
  onRequestOpenViewer: (grant: DrawingGrant, rfq: DrawingRfq) => void;
}

export const IndividualViewerScreen: React.FC<IndividualViewerScreenProps> = ({
  individuals,
  selectedIndividualId,
  onSelectIndividualId,
  rfqs,
  grants,
  onRequestOpenNda,
  onRequestOpenViewer,
}) => {
  const activeIndividual = useMemo(
    () => individuals.find((i) => i.id === selectedIndividualId) || individuals[0] || null,
    [individuals, selectedIndividualId]
  );

  const myGrants = useMemo(() => {
    if (!activeIndividual) return [];
    return grants.filter((g) => g.viewerAccountId === activeIndividual.id);
  }, [grants, activeIndividual]);

  const isSharedBlocked =
    !!activeIndividual &&
    (activeIndividual.isSharedAccount ||
      activeIndividual.accountType !== 'individual' ||
      isSharedAccountName(activeIndividual.personName));

  return (
    <div className="space-y-4">
      {/* Personal Account Selector */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
        <div>
          <div className="text-xs font-semibold text-blue-700">개인 열람자 전용 · 도면 열람 초대</div>
          <h3 className="text-base font-bold text-slate-950 mt-0.5">
            도면 열람 초대 확인 → 비밀유지 동의 → 워터마크 열람 전용 뷰어
          </h3>
          <p className="text-xs text-slate-600 mt-1">
            도면 파일은 이메일·메시지로 전달되지 않으며, 초대받은 개인 계정으로 비밀유지 동의 후 플랫폼 안에서만 열람할 수 있습니다.
          </p>
        </div>

        {individuals.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-slate-500">지정된 개인 열람자 계정:</span>
            {individuals.map((person) => {
              const selected = activeIndividual?.id === person.id;
              const removed = person.employmentStatus === 'removed';
              return (
                <button
                  key={person.id}
                  type="button"
                  onClick={() => onSelectIndividualId(person.id)}
                  className={`px-3 py-1.5 min-h-[36px] rounded-lg text-xs font-semibold border transition-colors ${
                    selected
                      ? 'border-blue-700 bg-blue-700 text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {person.personName} ({person.companyName})
                  {removed ? ' · 해제됨' : ''}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {!activeIndividual ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center space-y-2">
          <div className="text-sm font-bold text-slate-900">등록된 개인 열람자 계정이 없습니다</div>
          <p className="text-xs text-slate-600">
            [업체 대표] 탭에서 소속 직원을 개인 열람자로 등록하고 견적 요청에 지정하면 이곳에서 도면 열람 초대를 확인할 수 있습니다.
          </p>
        </div>
      ) : (
        <>
          {/* Personal Profile Card (No external phone OTP required) */}
          <section className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-xs text-slate-500">개인 열람자 계정 정보</div>
                <div className="text-base font-bold text-slate-950 mt-0.5 flex flex-wrap items-center gap-x-2">
                  <span>{activeIndividual.personName}</span>
                  <span className="text-slate-400">·</span>
                  <span className="text-sm font-semibold text-slate-700">
                    {activeIndividual.companyName}
                  </span>
                </div>
              </div>

              <div className="text-xs font-bold">
                {activeIndividual.employmentStatus === 'removed' ? (
                  <span className="text-red-700 inline-flex items-center gap-1">
                    <ShieldAlert className="w-4 h-4" />
                    소속 업체 해제됨 (접근 차단)
                  </span>
                ) : isSharedBlocked ? (
                  <span className="text-red-700 inline-flex items-center gap-1">
                    <ShieldAlert className="w-4 h-4" />
                    공용 계정 열람 불가
                  </span>
                ) : (
                  <span className="text-emerald-700 inline-flex items-center gap-1">
                    <CheckCircle2 className="w-4 h-4" />
                    개인 열람자 확인됨 (비밀유지 동의 후 열람 가능)
                  </span>
                )}
              </div>
            </div>
          </section>

          {/* Assigned Drawing Invites List */}
          <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-sm font-bold text-slate-950">
                나에게 도착한 도면 열람 초대 ({myGrants.length}건)
              </h4>
              <span className="text-[11px] text-slate-500">
                플랫폼 내 열람 전용 · 다운로드/인쇄/우클릭 차단 · 대각선 워터마크 적용
              </span>
            </div>

            {myGrants.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                도착한 도면 열람 초대가 없습니다. [업체 대표] 탭에서 이 직원을 열람 담당자로 지정하면 초대가 표시됩니다.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {myGrants.map((grant) => {
                  const rfq = rfqs.find((r) => r.id === grant.rfqId);
                  if (!rfq) return null;
                  const effectiveStatus = getEffectiveGrantStatus(grant);
                  const blockedByDismissal = activeIndividual.employmentStatus === 'removed';
                  const isExpired = effectiveStatus === 'expired';
                  const canSignNda =
                    !blockedByDismissal &&
                    !isSharedBlocked &&
                    !isExpired &&
                    effectiveStatus === 'pending_nda';
                  const canViewDrawing =
                    !blockedByDismissal &&
                    !isSharedBlocked &&
                    !isExpired &&
                    effectiveStatus === 'active';

                  return (
                    <div
                      key={grant.id}
                      className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-3"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                          <span className="font-mono-num font-bold text-slate-900">
                            {rfq.rfqNumber}
                          </span>
                          <span className="text-slate-400">·</span>
                          <span
                            className={
                              effectiveStatus === 'active'
                                ? 'text-emerald-700 font-bold'
                                : effectiveStatus === 'pending_nda'
                                  ? 'text-amber-700 font-bold'
                                  : effectiveStatus === 'pending_buyer_approval'
                                    ? 'text-blue-700 font-bold'
                                    : 'text-red-700 font-bold'
                            }
                          >
                            {GRANT_STATUS_LABEL[effectiveStatus]}
                          </span>
                          <span className="text-slate-400">·</span>
                          <span
                            className={
                              grant.disclosureStage === 'original'
                                ? 'text-emerald-700 font-bold'
                                : 'text-slate-700 font-semibold'
                            }
                          >
                            {DISCLOSURE_STAGE_LABEL[grant.disclosureStage]}
                          </span>
                          {grant.inviteCode && (
                            <>
                              <span className="text-slate-400">·</span>
                              <span className="inline-flex items-center gap-1 font-mono-num text-[11px] text-blue-700 font-semibold">
                                <Link2 className="w-3 h-3" />
                                초대링크 #{grant.inviteCode}
                              </span>
                            </>
                          )}
                        </div>

                        <div className="text-sm font-bold text-slate-950">{rfq.title}</div>

                        <div className="text-xs text-slate-600 flex flex-wrap items-center gap-x-3 gap-y-1">
                          <span>발주처: {rfq.buyerCompanyName}</span>
                          <span>도면: {rfq.drawingFileName || '도면 파일'}</span>
                          <span className="font-mono-num inline-flex items-center gap-1 text-amber-800">
                            <Clock className="w-3.5 h-3.5" />
                            만료 {formatKoreanDateTime(grant.expiresAtIso)} (
                            {formatRemainingTime(grant.expiresAtIso)})
                          </span>
                        </div>

                        {isExpired && (
                          <p className="text-xs text-red-700 font-bold">
                            열람 기간이 만료되었습니다
                          </p>
                        )}
                        {effectiveStatus === 'company_removed' && (
                          <p className="text-xs text-red-700 font-medium">
                            사유: {grant.lastChangeReason} ({formatKoreanDateTime(grant.lastChangedAtIso)})
                          </p>
                        )}
                        {effectiveStatus === 'revoked' && (
                          <p className="text-xs text-red-700 font-medium">
                            권한 회수: {grant.lastChangeReason} ({formatKoreanDateTime(grant.lastChangedAtIso)})
                          </p>
                        )}
                      </div>

                      <div className="shrink-0">
                        {blockedByDismissal ? (
                          <span className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-bold text-red-700">
                            <Lock className="w-3.5 h-3.5" />
                            업체 해제로 접근 불가
                          </span>
                        ) : isSharedBlocked ? (
                          <span className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-bold text-red-700">
                            <Lock className="w-3.5 h-3.5" />
                            공용 계정 열람 불가
                          </span>
                        ) : isExpired ? (
                          <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-100 px-3 py-2 text-xs font-bold text-slate-600">
                            <Lock className="w-3.5 h-3.5" />
                            열람 기간이 만료되었습니다
                          </span>
                        ) : canSignNda ? (
                          <button
                            type="button"
                            onClick={() => onRequestOpenNda(grant, rfq)}
                            className="w-full md:w-auto px-4 py-2.5 min-h-[44px] rounded-xl bg-amber-600 text-white text-xs font-bold hover:bg-amber-700 inline-flex items-center justify-center gap-1.5"
                          >
                            <FileCheck2 className="w-4 h-4" />
                            초대 수락 · 비밀유지 동의 후 열람
                          </button>
                        ) : canViewDrawing ? (
                          <button
                            type="button"
                            onClick={() => onRequestOpenViewer(grant, rfq)}
                            className="w-full md:w-auto px-4 py-2.5 min-h-[44px] rounded-xl bg-blue-700 text-white text-xs font-bold hover:bg-blue-800 inline-flex items-center justify-center gap-1.5"
                          >
                            <Eye className="w-4 h-4" />
                            {grant.disclosureStage === 'original'
                              ? '원본 도면 뷰어 열기'
                              : '마스킹본 도면 뷰어 열기'}
                          </button>
                        ) : effectiveStatus === 'pending_buyer_approval' ? (
                          <span className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-800">
                            <ShieldCheck className="w-3.5 h-3.5" />
                            발주자 추가 승인 대기 중
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-500">
                            <Lock className="w-3.5 h-3.5" />
                            {GRANT_STATUS_LABEL[effectiveStatus]} (열람 불가)
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
};
