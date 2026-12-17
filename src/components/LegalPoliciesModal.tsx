/**
 * 공단브릿지 법적 고지 및 정책 문서 (이용약관 · 개인정보처리방침 · 비밀유지 및 도면 보호 정책)
 *
 * [중요 주석] 본 문서는 프로토타입 초안입니다.
 * 실제 서비스 운영 및 사업자등록 완료 전 반드시 법률 전문가(변호사)의 검토와 보완이 필요합니다.
 */
import React, { useEffect, useState } from 'react';
import { AlertTriangle, FileText, Lock, Shield, X } from 'lucide-react';
import { NDA_CORE_PLEDGE, NDA_TERMS_VERSION } from '../types/drawingAccess';

export type LegalPolicyTab = 'terms' | 'privacy' | 'nda';

interface LegalPoliciesModalProps {
  isOpen: boolean;
  initialTab: LegalPolicyTab;
  onClose: () => void;
}

export const LegalPoliciesModal: React.FC<LegalPoliciesModalProps> = ({
  isOpen,
  initialTab,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<LegalPolicyTab>(initialTab);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab, isOpen]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="이용약관 및 정책 안내"
    >
      <div className="bg-white border border-slate-200 rounded-t-3xl sm:rounded-2xl max-w-3xl w-full max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2">
            <Shield className="w-5 h-5 text-blue-700" />
            <h2 className="text-base font-bold text-slate-950">공단브릿지 약관 및 보안 정책</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="닫기"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Legal Review Notice Banner */}
        <div className="px-5 py-2.5 bg-amber-50 border-b border-amber-200 flex items-start gap-2 text-xs text-amber-950 shrink-0">
          <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
          <p className="leading-relaxed break-keep">
            <strong>법률 검토 안내:</strong> 본 이용약관·개인정보처리방침·비밀유지 및 도면 보호 정책은 프로토타입 초안이며, <strong>실제 운영 전 법률 전문가의 검토가 필요합니다.</strong>
          </p>
        </div>

        {/* Tabs */}
        <div className="px-5 pt-3 border-b border-slate-100 flex flex-wrap gap-2 shrink-0">
          {(
            [
              { id: 'terms', label: '이용약관', Icon: FileText },
              { id: 'privacy', label: '개인정보처리방침', Icon: Shield },
              { id: 'nda', label: '비밀유지·도면 보호 정책', Icon: Lock },
            ] as const
          ).map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`px-3.5 py-2 text-xs font-bold border-b-2 inline-flex items-center gap-1.5 transition-colors ${
                activeTab === id
                  ? 'border-blue-700 text-blue-700'
                  : 'border-transparent text-slate-600 hover:text-slate-950'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {label}
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5 text-xs sm:text-sm text-slate-700 leading-relaxed break-keep">
          {activeTab === 'terms' && (
            <>
              <div className="space-y-1.5">
                <h3 className="text-base font-bold text-slate-950">공단브릿지 서비스 이용약관 (초안)</h3>
                <p className="text-xs text-slate-500">시행 예정일: 정식 서비스 개시일 기준 (실제 운영 전 법률 검토 필요)</p>
              </div>
              <section className="space-y-1.5">
                <h4 className="font-bold text-slate-900">제1조 (목적 및 플랫폼의 지위)</h4>
                <p>
                  공단브릿지(이하 "플랫폼")는 전국 유통상가 및 공업단지 입점 사업장과 발주자 간의 견적 요청, 가공도면 보안 열람, 구인구직, 현장 정보 교류를 지원하는 B2B 중개 플랫폼입니다. 플랫폼은 거래 당사자 간 실제 계약 체결·납품·대금 정산의 당사자가 아닙니다.
                </p>
              </section>
              <section className="space-y-1.5">
                <h4 className="font-bold text-slate-900">제2조 (회원 및 사업장 등록)</h4>
                <p>
                  회원은 정확한 사업장 정보와 연락처를 등록해야 하며, 허위 정보·타인 사칭·무단 영업 행위가 확인될 경우 관리자는 사전 통지 없이 사업장 노출 제한 또는 계정 차단 조치를 할 수 있습니다.
                </p>
              </section>
              <section className="space-y-1.5">
                <h4 className="font-bold text-slate-900">제3조 (거래 리뷰 및 신고)</h4>
                <p>
                  사업장 거래 리뷰는 플랫폼 내에서 실제 거래가 완료된 발주자에 한하여 작성할 수 있으며, 본인 사업장 리뷰 및 허위 후기 작성은 금지됩니다. 이용자는 허위 사업장이나 도면 유출 의심 행위를 발견한 경우 신고 기능을 통해 관리자에게 알릴 수 있습니다.
                </p>
              </section>
              <section className="space-y-1.5">
                <h4 className="font-bold text-slate-900">제4조 (금지 행위 및 책임)</h4>
                <p>
                  열람 권한을 부여받은 가공도면의 복제, 캡처·촬영 유포, 제3자 전달, 견적 외 상업적 이용은 엄격히 금지되며, 위반 시 민·형사상 책임(부정경쟁방지 및 영업비밀보호에 관한 법률 등)이 발생할 수 있습니다.
                </p>
              </section>
            </>
          )}

          {activeTab === 'privacy' && (
            <>
              <div className="space-y-1.5">
                <h3 className="text-base font-bold text-slate-950">개인정보처리방침 (초안)</h3>
                <p className="text-xs text-slate-500">실제 운영 전 개인정보 보호법 기준 법률 검토 필요</p>
              </div>
              <section className="space-y-1.5">
                <h4 className="font-bold text-slate-900">1. 수집하는 개인정보 항목</h4>
                <ul className="list-disc pl-5 space-y-1">
                  <li>구글 로그인 계정 정보: 이름, 이메일 주소, 계정 고유식별자(UID)</li>
                  <li>사업장 등록 및 참여 의향 정보: 상호명, 대표자명, 사업장 주소, 전화번호, 팩스번호, 담당자 연락처</li>
                  <li>도면 열람 보안 감사 기록: 개인 열람자 성명, 소속 업체명, 비밀유지 약관 동의 버전 및 시각, 열람 시작·종료 시각, 다운로드·인쇄·우클릭 시도 횟수</li>
                </ul>
              </section>
              <section className="space-y-1.5">
                <h4 className="font-bold text-slate-900">2. 연락처 및 사업자등록증 보호 조치</h4>
                <p>
                  사업장 전화번호는 비로그인 사용자에게 노출되지 않으며 로그인한 회원에게만 제공됩니다. 사업자등록증 첨부 이미지는 별도 보호 저장소에 보관되며, 등록 본인 및 관리자 외 제3자는 열람할 수 없습니다.
                </p>
              </section>
              <section className="space-y-1.5">
                <h4 className="font-bold text-slate-900">3. 보유 기간 및 감사 로그 불변성</h4>
                <p>
                  도면 열람 및 권한 변경 감사 기록은 영업비밀 침해 분쟁 대응을 위해 위변조 방지(추가 전용, 수정·삭제 불가) 방식으로 보관되며, 관련 법령 또는 분쟁 해결에 필요한 기간 동안 보존 후 파기합니다.
                </p>
              </section>
            </>
          )}

          {activeTab === 'nda' && (
            <>
              <div className="space-y-1.5">
                <h3 className="text-base font-bold text-slate-950">
                  비밀유지 및 가공도면 보호 정책 ({NDA_TERMS_VERSION})
                </h3>
                <p className="text-xs text-slate-500">실제 운영 전 영업비밀보호법 기준 법률 검토 필요</p>
              </div>
              <div className="p-3.5 bg-blue-50 border border-blue-200 rounded-xl text-blue-950 font-semibold">
                “{NDA_CORE_PLEDGE}”
              </div>
              <section className="space-y-1.5">
                <h4 className="font-bold text-slate-900">1. 플랫폼 내 전용 열람 원칙</h4>
                <p>
                  가공도면 원본 및 마스킹본은 이메일·메신저 첨부 파일로 외부 전송하지 않으며, 발주자가 지정한 업체의 개인 열람자가 비밀유지 동의 후 플랫폼 내 워터마크 뷰어에서만 열람합니다.
                </p>
              </section>
              <section className="space-y-1.5">
                <h4 className="font-bold text-slate-900">2. 개인 단위 권한 지정 및 3명 제한</h4>
                <p>
                  도면 열람 권한은 업체 공용 계정이 아닌 소속 개인 계정에게 부여되며, 업체당 기본 최대 3명까지 지정할 수 있습니다. 4명 이상 추가가 필요한 경우 발주자의 별도 승인이 필요합니다. 직원이 업체에서 해제되면 해당 개인의 열람 권한은 즉시 회수됩니다.
                </p>
              </section>
              <section className="space-y-1.5">
                <h4 className="font-bold text-slate-900">3. 단계별 공개 및 자동 만료·일괄 회수</h4>
                <p>
                  견적 단계에서는 핵심 치수·공차·재질을 가린 마스킹본만 공개하며, 발주자가 업체를 최종 선정하고 승인한 경우에만 선정 업체의 지정 열람자에게 원본을 공개합니다. 모든 열람 권한은 견적 마감일과 권한 부여 후 7일 중 먼저 도래하는 시점에 자동 만료되며, 발주자는 언제든지 특정 업체 전체 권한을 즉시 회수할 수 있습니다.
                </p>
              </section>
              <section className="space-y-1.5">
                <h4 className="font-bold text-slate-900">4. 워터마크 · 시도 기록 · 증거 패키지</h4>
                <p>
                  뷰어 화면 전체에는 열람자 이름, 소속 업체명, 열람 시각, 세션 식별 코드가 대각선 워터마크로 표시되어 스마트폰 촬영 시에도 출처가 남습니다. 다운로드·인쇄·우클릭 저장은 차단되며 시도 이력이 자동 기록됩니다. 발주자는 도면 SHA-256 해시, 동의 기록, 권한 이력, 열람 로그를 PDF 증거 패키지로 내려받을 수 있습니다.
                </p>
              </section>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-slate-200 flex items-center justify-end shrink-0 bg-slate-50">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 text-xs font-bold bg-slate-950 text-white rounded-xl hover:bg-slate-800"
          >
            확인
          </button>
        </div>
      </div>
    </div>
  );
};
