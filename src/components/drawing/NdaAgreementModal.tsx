import React, { useState } from 'react';
import { CheckSquare, FileCheck2, Lock, ShieldCheck, X } from 'lucide-react';
import type { DrawingGrant, DrawingRfq } from '../../types/drawingAccess';
import {
  DISCLOSURE_STAGE_LABEL,
  formatKoreanDateTime,
  NDA_CORE_PLEDGE,
  NDA_TERMS_VERSION,
} from '../../types/drawingAccess';

interface NdaAgreementModalProps {
  isOpen: boolean;
  grant: DrawingGrant | null;
  rfq: DrawingRfq | null;
  busy?: boolean;
  onClose: () => void;
  onAgreeAndOpen: (grant: DrawingGrant, ndaVersion: string) => Promise<void>;
}

export const NdaAgreementModal: React.FC<NdaAgreementModalProps> = ({
  isOpen,
  grant,
  rfq,
  busy = false,
  onClose,
  onAgreeAndOpen,
}) => {
  const [agreeCore, setAgreeCore] = useState(false);
  const [agreeAudit, setAgreeAudit] = useState(false);

  if (!isOpen || !grant || !rfq) return null;

  const allChecked = agreeCore && agreeAudit;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!allChecked || busy) return;
    await onAgreeAndOpen(grant, NDA_TERMS_VERSION);
    setAgreeCore(false);
    setAgreeAudit(false);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="nda-modal-title"
    >
      <div className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-5 py-4 bg-slate-50">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-950 text-white">
              <FileCheck2 className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 id="nda-modal-title" className="text-base font-bold text-slate-950 truncate">
                가공도면 비밀유지 동의 (열람 전 필수)
              </h2>
              <p className="text-xs text-slate-600 font-mono-num">
                약관 버전: <strong className="text-slate-900">{NDA_TERMS_VERSION}</strong> · 동의 전 도면 열람 불가
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-200 hover:text-slate-900 min-h-[40px] min-w-[40px] flex items-center justify-center"
            aria-label="닫기"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto p-5 space-y-4">
          {/* Core NDA Pledge Highlight Box */}
          <div className="rounded-xl border border-slate-900 bg-slate-950 p-4 text-white space-y-1.5">
            <div className="text-[11px] font-semibold text-amber-300">비밀유지 핵심 서약 ({NDA_TERMS_VERSION})</div>
            <p className="text-sm font-bold leading-relaxed break-keep">
              “{NDA_CORE_PLEDGE}”
            </p>
          </div>

          {/* Summary Table */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3.5 space-y-2 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div>
                <span className="text-slate-500">견적 요청건</span>
                <div className="font-bold text-slate-950 mt-0.5">
                  {rfq.rfqNumber} · {rfq.title}
                </div>
              </div>
              <div>
                <span className="text-slate-500">발주 업체 / 공개 단계</span>
                <div className="font-bold text-slate-950 mt-0.5">
                  {rfq.buyerCompanyName} · {DISCLOSURE_STAGE_LABEL[grant.disclosureStage]}
                </div>
              </div>
              <div>
                <span className="text-slate-500">지정 개인 열람자</span>
                <div className="font-bold text-slate-950 mt-0.5">
                  {grant.viewerName} ({grant.companyName})
                </div>
              </div>
              <div>
                <span className="text-slate-500">열람 권한 만료 (마감일 / 부여+7일 중 빠른 날)</span>
                <div className="font-bold font-mono-num text-amber-800 mt-0.5">
                  {formatKoreanDateTime(grant.expiresAtIso)}
                </div>
              </div>
            </div>
          </div>

          {/* Mandatory Checkboxes */}
          <div className="space-y-2.5">
            <label className="flex items-start gap-3 rounded-xl border border-slate-200 p-3.5 cursor-pointer hover:bg-slate-50 transition-colors">
              <input
                type="checkbox"
                checked={agreeCore}
                onChange={(e) => setAgreeCore(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600 shrink-0"
              />
              <span className="text-xs text-slate-800 leading-relaxed">
                <strong className="text-slate-950">[필수] 비밀유지 서약 동의:</strong> {NDA_CORE_PLEDGE} 플랫폼 내
                열람 전용 뷰어에서만 확인하며, 다운로드·인쇄·우클릭 저장·촬영 및 제3자 전달을 하지 않습니다.
              </span>
            </label>

            <label className="flex items-start gap-3 rounded-xl border border-slate-200 p-3.5 cursor-pointer hover:bg-slate-50 transition-colors">
              <input
                type="checkbox"
                checked={agreeAudit}
                onChange={(e) => setAgreeAudit(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600 shrink-0"
              />
              <span className="text-xs text-slate-800 leading-relaxed">
                <strong className="text-slate-950">[필수] 워터마크 및 열람 기록 저장 동의:</strong> 화면 전체에
                열람자 이름·업체명·열람 시각 워터마크와 세션 코드가 표시되며, 약관 버전({NDA_TERMS_VERSION})·동의 시각·열람
                시간·저장/인쇄 차단 시도가 발주자 감사 로그에 저장됨에 동의합니다.
              </span>
            </label>
          </div>

          <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200">
            <button
              type="button"
              onClick={() => {
                const next = !allChecked;
                setAgreeCore(next);
                setAgreeAudit(next);
              }}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 hover:text-slate-950 py-2"
            >
              <CheckSquare className="w-4 h-4 text-blue-700" />
              전체 동의
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-slate-300 px-4 py-2.5 min-h-[44px] text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                취소
              </button>
              <button
                type="submit"
                disabled={!allChecked || busy}
                className="rounded-xl bg-blue-700 px-4 py-2.5 min-h-[44px] text-xs font-bold text-white hover:bg-blue-800 disabled:opacity-40 inline-flex items-center gap-1.5"
              >
                {busy ? (
                  <span>처리 중...</span>
                ) : (
                  <>
                    <ShieldCheck className="w-4 h-4" />
                    <span>동의하고 도면 열람</span>
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
            <Lock className="w-3.5 h-3.5 shrink-0" />
            <span>동의 시각과 약관 버전({NDA_TERMS_VERSION})은 수정·삭제할 수 없는 불변 기록으로 저장됩니다.</span>
          </div>
        </form>
      </div>
    </div>
  );
};
