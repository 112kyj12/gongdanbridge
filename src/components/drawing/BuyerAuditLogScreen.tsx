import React, { useMemo, useState } from 'react';
import { Clock, Download, Eye, History, Search, ShieldAlert, ShieldCheck } from 'lucide-react';
import type {
  DrawingGrant,
  DrawingRfq,
  DrawingStatusLog,
  DrawingViewLog,
} from '../../types/drawingAccess';
import {
  DISCLOSURE_STAGE_LABEL,
  formatDurationKorean,
  formatKoreanDateTime,
  getEffectiveGrantStatus,
  GRANT_STATUS_LABEL,
} from '../../types/drawingAccess';
import { downloadDrawingEvidencePdf } from '../../utils/evidencePdf';

interface BuyerAuditLogScreenProps {
  rfqs: DrawingRfq[];
  grants: DrawingGrant[];
  viewLogs: DrawingViewLog[];
  statusLogs: DrawingStatusLog[];
  initialRfqFilter?: string;
}

export const BuyerAuditLogScreen: React.FC<BuyerAuditLogScreenProps> = ({
  rfqs,
  grants,
  viewLogs,
  statusLogs,
  initialRfqFilter = 'all',
}) => {
  const [rfqFilter, setRfqFilter] = useState<string>(initialRfqFilter);
  const [stageFilter, setStageFilter] = useState<'all' | 'masked' | 'original'>('all');
  const [searchText, setSearchText] = useState('');
  const [activeLogTab, setActiveLogTab] = useState<'views' | 'status'>('views');

  // Keep synced if buyer clicks "열람 기록" on a specific RFQ
  React.useEffect(() => {
    if (initialRfqFilter) {
      setRfqFilter(initialRfqFilter);
    }
  }, [initialRfqFilter]);

  const filteredViewLogs = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return viewLogs.filter((log) => {
      if (rfqFilter !== 'all' && log.rfqId !== rfqFilter) return false;
      if (stageFilter !== 'all' && log.disclosureStage !== stageFilter) return false;
      if (
        q &&
        !`${log.viewerName} ${log.companyName} ${log.rfqTitle} ${log.drawingFileName} ${log.sessionCode || ''}`
          .toLowerCase()
          .includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [viewLogs, rfqFilter, stageFilter, searchText]);

  const filteredStatusLogs = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return statusLogs.filter((log) => {
      if (rfqFilter !== 'all' && log.rfqId !== rfqFilter) return false;
      if (stageFilter !== 'all' && log.disclosureStage !== stageFilter) return false;
      if (
        q &&
        !`${log.viewerName} ${log.companyName} ${log.actorName} ${log.reason} ${log.rfqTitle}`
          .toLowerCase()
          .includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [statusLogs, rfqFilter, stageFilter, searchText]);

  const totalViewSeconds = useMemo(
    () => filteredViewLogs.reduce((acc, log) => acc + (log.durationSeconds || 0), 0),
    [filteredViewLogs]
  );

  const totalViolations = useMemo(
    () =>
      filteredViewLogs.reduce(
        (acc, log) =>
          acc +
          (log.blockedDownloadCount || 0) +
          (log.blockedPrintCount || 0) +
          (log.blockedRightClickCount || 0),
        0
      ),
    [filteredViewLogs]
  );

  const activeGrantCount = useMemo(
    () =>
      grants.filter(
        (g) =>
          (rfqFilter === 'all' || g.rfqId === rfqFilter) &&
          getEffectiveGrantStatus(g) === 'active'
      ).length,
    [grants, rfqFilter]
  );

  const selectedRfqForPdf = useMemo(() => {
    if (rfqFilter !== 'all') {
      return rfqs.find((r) => r.id === rfqFilter) || null;
    }
    return rfqs[0] || null;
  }, [rfqs, rfqFilter]);

  return (
    <div className="space-y-4">
      {/* Header & KPI Strip */}
      <section className="rounded-xl border border-slate-200 bg-white p-4 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="text-xs font-semibold text-blue-700">발주자 감사 및 열람 기록 조회 (수정·삭제 불가)</div>
            <h3 className="text-base font-bold text-slate-950 mt-0.5">
              열람 로그 · 다운로드/인쇄/우클릭 차단 기록 · 증거 패키지 PDF
            </h3>
          </div>
          {selectedRfqForPdf && (
            <button
              type="button"
              onClick={() =>
                downloadDrawingEvidencePdf({
                  rfq: selectedRfqForPdf,
                  grants,
                  statusLogs,
                  viewLogs,
                })
              }
              className="px-4 py-2.5 min-h-[42px] rounded-xl bg-blue-700 text-white text-xs font-bold hover:bg-blue-800 inline-flex items-center gap-1.5 shrink-0"
            >
              <Download className="w-4 h-4" />
              증거 패키지 PDF 내려받기 ({selectedRfqForPdf.rfqNumber})
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-slate-100">
          <div>
            <div className="text-[11px] font-medium text-slate-500">총 도면 열람 횟수</div>
            <div className="text-lg font-bold font-mono-num text-slate-950 mt-0.5">
              {filteredViewLogs.length}회
            </div>
          </div>
          <div>
            <div className="text-[11px] font-medium text-slate-500">누적 열람 체류 시간</div>
            <div className="text-lg font-bold font-mono-num text-blue-700 mt-0.5">
              {formatDurationKorean(totalViewSeconds)}
            </div>
          </div>
          <div>
            <div className="text-[11px] font-medium text-slate-500">현재 활성 열람자</div>
            <div className="text-lg font-bold font-mono-num text-emerald-700 mt-0.5">
              {activeGrantCount}명
            </div>
          </div>
          <div>
            <div className="text-[11px] font-medium text-slate-500">저장·인쇄·우클릭 차단 감지</div>
            <div
              className={`text-lg font-bold font-mono-num mt-0.5 ${
                totalViolations > 0 ? 'text-red-700' : 'text-slate-950'
              }`}
            >
              {totalViolations}건
            </div>
          </div>
        </div>
      </section>

      {/* Filters & Log Switcher */}
      <section className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setActiveLogTab('views')}
              className={`px-3 py-2 min-h-[38px] rounded-md font-bold inline-flex items-center gap-1.5 ${
                activeLogTab === 'views'
                  ? 'bg-slate-950 text-white'
                  : 'text-slate-600 hover:text-slate-950'
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              열람 기록 ({filteredViewLogs.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveLogTab('status')}
              className={`px-3 py-2 min-h-[38px] rounded-md font-bold inline-flex items-center gap-1.5 ${
                activeLogTab === 'status'
                  ? 'bg-slate-950 text-white'
                  : 'text-slate-600 hover:text-slate-950'
              }`}
            >
              <History className="w-3.5 h-3.5" />
              권한 상태 변경 이력 ({filteredStatusLogs.length})
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 flex-1 sm:flex-initial justify-end">
            <select
              value={rfqFilter}
              onChange={(e) => setRfqFilter(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-800"
            >
              <option value="all">전체 견적 요청</option>
              {rfqs.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.rfqNumber} · {r.title.slice(0, 22)}
                </option>
              ))}
            </select>

            <select
              value={stageFilter}
              onChange={(e) => setStageFilter(e.target.value as 'all' | 'masked' | 'original')}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-800"
            >
              <option value="all">전체 공개 단계</option>
              <option value="masked">마스킹본만</option>
              <option value="original">원본만</option>
            </select>

            <div className="relative flex-1 sm:w-48">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="이름·업체·세션코드 검색"
                className="w-full rounded-lg border border-slate-300 bg-white pl-8 pr-3 py-2 text-xs"
              />
            </div>
          </div>
        </div>

        {/* Tab 1: Drawing View Audit Table & Mobile Cards */}
        {activeLogTab === 'views' &&
          (filteredViewLogs.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500">
              기록된 도면 열람 내역이 아직 없습니다. 개인 열람자가 비밀유지 동의 후 도면 뷰어를 열면 시작·종료 시각과 차단 시도가 자동 기록됩니다.
            </div>
          ) : (
            <>
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500 font-semibold">
                      <th className="py-2 pr-3">세션코드 / 열람자</th>
                      <th className="py-2 px-3">도면 · 견적건</th>
                      <th className="py-2 px-3">공개 단계</th>
                      <th className="py-2 px-3">열람 시작 ~ 종료</th>
                      <th className="py-2 px-3">저장·인쇄·우클릭 시도</th>
                      <th className="py-2 pl-3 text-right">체류 시간</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredViewLogs.map((log) => {
                      const dl = log.blockedDownloadCount || 0;
                      const pr = log.blockedPrintCount || 0;
                      const rc = log.blockedRightClickCount || 0;
                      const hasViolation = dl + pr + rc > 0;

                      return (
                        <tr key={log.id} className="hover:bg-slate-50/70">
                          <td className="py-2.5 pr-3">
                            <div className="font-mono-num text-[11px] font-bold text-blue-700">
                              {log.sessionCode || 'SES-LOG'}
                            </div>
                            <div className="font-bold text-slate-950">{log.viewerName}</div>
                            <div className="text-[11px] text-slate-500">{log.companyName}</div>
                          </td>
                          <td className="py-2.5 px-3">
                            <div className="font-semibold text-slate-900">{log.rfqTitle}</div>
                            <div className="text-[11px] font-mono-num text-slate-500">
                              {log.drawingFileName}
                            </div>
                          </td>
                          <td className="py-2.5 px-3">
                            <span
                              className={
                                log.disclosureStage === 'original'
                                  ? 'text-emerald-700 font-bold'
                                  : 'text-amber-700 font-semibold'
                              }
                            >
                              {DISCLOSURE_STAGE_LABEL[log.disclosureStage]}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 font-mono-num text-slate-700">
                            <div>{formatKoreanDateTime(log.startedAtIso)}</div>
                            <div className="text-[11px] text-slate-400">
                              종료 {log.endedAtIso ? formatKoreanDateTime(log.endedAtIso) : '열람 진행 중'}
                            </div>
                          </td>
                          <td className="py-2.5 px-3">
                            {hasViolation ? (
                              <span className="inline-flex items-center gap-1 font-bold text-red-700">
                                <ShieldAlert className="w-3.5 h-3.5" />
                                저장 {dl} · 인쇄 {pr} · 우클릭 {rc}
                              </span>
                            ) : (
                              <span className="text-emerald-700 font-medium">없음 (정상)</span>
                            )}
                          </td>
                          <td className="py-2.5 pl-3 text-right font-mono-num font-bold text-slate-950">
                            {formatDurationKorean(log.durationSeconds)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="md:hidden divide-y divide-slate-200 border border-slate-200 rounded-lg">
                {filteredViewLogs.map((log) => {
                  const dl = log.blockedDownloadCount || 0;
                  const pr = log.blockedPrintCount || 0;
                  const rc = log.blockedRightClickCount || 0;
                  const hasViolation = dl + pr + rc > 0;
                  return (
                    <div key={log.id} className="p-3 space-y-1.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-slate-950">
                          {log.viewerName} ({log.companyName})
                        </span>
                        <span className="font-mono-num font-bold text-blue-700 inline-flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5" />
                          {formatDurationKorean(log.durationSeconds)}
                        </span>
                      </div>
                      <div className="text-[11px] font-mono-num text-blue-700 font-semibold">
                        세션 {log.sessionCode || 'SES-LOG'} · {DISCLOSURE_STAGE_LABEL[log.disclosureStage]}
                      </div>
                      <div className="font-medium text-slate-800">{log.rfqTitle}</div>
                      <div className="text-[11px] font-mono-num text-slate-500">
                        {formatKoreanDateTime(log.startedAtIso)} ~{' '}
                        {log.endedAtIso ? formatKoreanDateTime(log.endedAtIso) : '열람 중'}
                      </div>
                      {hasViolation && (
                        <div className="text-[11px] font-bold text-red-700">
                          차단 감지: 저장 {dl} · 인쇄 {pr} · 우클릭 {rc}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </>
          ))}

        {/* Tab 2: Immutable Permission Status Transition Audit Trail */}
        {activeLogTab === 'status' && (
          filteredStatusLogs.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500">
              기록된 권한 상태 변경 이력이 없습니다.
            </div>
          ) : (
            <>
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500 font-semibold">
                      <th className="py-2 pr-3">변경 일시</th>
                      <th className="py-2 px-3">대상 열람자 · 견적</th>
                      <th className="py-2 px-3">상태 전이</th>
                      <th className="py-2 px-3">변경 주체 (누가)</th>
                      <th className="py-2 pl-3">변경 사유</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredStatusLogs.map((log) => (
                      <tr key={log.id} className="hover:bg-slate-50/70">
                        <td className="py-2.5 pr-3 font-mono-num text-slate-600 whitespace-nowrap">
                          {formatKoreanDateTime(log.changedAtIso)}
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="font-bold text-slate-950">
                            {log.viewerName} ({log.companyName})
                          </div>
                          <div className="text-[11px] text-slate-500">{log.rfqTitle}</div>
                        </td>
                        <td className="py-2.5 px-3">
                          <span className="text-slate-500">
                            {log.fromStatus === 'none'
                              ? '신규 지정'
                              : GRANT_STATUS_LABEL[log.fromStatus as keyof typeof GRANT_STATUS_LABEL] ||
                                log.fromStatus}
                          </span>
                          <span className="mx-1.5 text-slate-400">→</span>
                          <span className="font-bold text-slate-950">
                            {GRANT_STATUS_LABEL[log.toStatus]}
                          </span>
                          <div className="text-[11px] text-slate-500">
                            {DISCLOSURE_STAGE_LABEL[log.disclosureStage]}
                          </div>
                        </td>
                        <td className="py-2.5 px-3">
                          <span className="font-semibold text-slate-900">{log.actorName}</span>
                          <span className="text-slate-500"> ({log.actorRole})</span>
                        </td>
                        <td className="py-2.5 pl-3 text-slate-700">{log.reason}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="md:hidden divide-y divide-slate-200 border border-slate-200 rounded-lg">
                {filteredStatusLogs.map((log) => (
                  <div key={log.id} className="p-3 space-y-1 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-slate-950">
                        {log.viewerName} ({log.companyName})
                      </span>
                      <span className="text-[11px] font-mono-num text-slate-500">
                        {formatKoreanDateTime(log.changedAtIso)}
                      </span>
                    </div>
                    <div className="text-slate-800 font-semibold">
                      {log.fromStatus === 'none'
                        ? '신규 지정'
                        : GRANT_STATUS_LABEL[log.fromStatus as keyof typeof GRANT_STATUS_LABEL] ||
                          log.fromStatus}{' '}
                      → {GRANT_STATUS_LABEL[log.toStatus]}
                    </div>
                    <div className="text-[11px] text-slate-600">
                      변경자: {log.actorName} ({log.actorRole}) · {log.reason}
                    </div>
                  </div>
                ))}
              </div>
            </>
          )
        )}

        <div className="pt-2 border-t border-slate-100 text-[11px] text-slate-500 flex items-center gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          <span>
            모든 권한 상태 전이 로그는 수정·삭제가 차단된 불변(Append-Only) 감사 이력으로 Firestore에 저장됩니다.
          </span>
        </div>
      </section>
    </div>
  );
};
