import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  EyeOff,
  RefreshCw,
  Send,
  ShieldAlert,
  UserMinus,
  UserPlus,
  Users,
} from 'lucide-react';
import type {
  DrawingAccount,
  DrawingGrant,
  DrawingRfq,
  RfqQuoteSubmission,
} from '../../types/drawingAccess';
import {
  DEFAULT_VIEWER_QUOTA_PER_COMPANY,
  formatKoreanDateTime,
  getEffectiveGrantStatus,
  GRANT_STATUS_LABEL,
  isSharedAccountName,
  SUBMISSION_STATUS_LABEL,
} from '../../types/drawingAccess';

interface CompanyRepScreenProps {
  companyReps: DrawingAccount[];
  selectedRepCompanyId: string;
  onSelectRepCompanyId: (companyId: string) => void;
  individuals: DrawingAccount[];
  rfqs: DrawingRfq[];
  submissions: RfqQuoteSubmission[];
  grants: DrawingGrant[];
  busyAction: string | null;
  onRegisterCompanyRep: (payload: {
    companyName: string;
    businessNumber: string;
    repName: string;
  }) => Promise<void>;
  onInviteEmployee: (payload: {
    companyId: string;
    companyName: string;
    personName: string;
    rawPhone: string;
  }) => Promise<void>;
  onDismissEmployee: (employee: DrawingAccount, repAccount: DrawingAccount) => Promise<void>;
  onAssignViewerToRfq: (
    rfq: DrawingRfq,
    employee: DrawingAccount,
    repAccount: DrawingAccount,
    exceedsQuota: boolean
  ) => Promise<void>;
  onReplaceViewerOnRfq: (
    rfq: DrawingRfq,
    outgoingGrant: DrawingGrant,
    replacementEmployee: DrawingAccount,
    repAccount: DrawingAccount
  ) => Promise<void>;
  onRevokeGrantByRep: (grant: DrawingGrant, repAccount: DrawingAccount) => Promise<void>;
  onSubmitRfqQuote: (payload: {
    rfq: DrawingRfq;
    companyId: string;
    companyName: string;
    quotedAmount: number;
    proposedDeliveryDate: string;
    terms: string;
  }) => Promise<void>;
}

export const CompanyRepScreen: React.FC<CompanyRepScreenProps> = ({
  companyReps,
  selectedRepCompanyId,
  onSelectRepCompanyId,
  individuals,
  rfqs,
  submissions,
  grants,
  busyAction,
  onRegisterCompanyRep,
  onInviteEmployee,
  onDismissEmployee,
  onAssignViewerToRfq,
  onReplaceViewerOnRfq,
  onRevokeGrantByRep,
  onSubmitRfqQuote,
}) => {
  const [showAddCompany, setShowAddCompany] = useState(false);
  const [newCompanyName, setNewCompanyName] = useState('');
  const [newBusinessNumber, setNewBusinessNumber] = useState('');
  const [newRepName, setNewRepName] = useState('');

  const [empName, setEmpName] = useState('');
  const [empPhone, setEmpPhone] = useState('');
  const [empError, setEmpError] = useState<string | null>(null);
  const [confirmDismissId, setConfirmDismissId] = useState<string | null>(null);
  const [repDirectViewBlockedMsg, setRepDirectViewBlockedMsg] = useState(false);

  // Quota alert state for exact 4th-viewer message
  const [quotaPrompt, setQuotaPrompt] = useState<{
    rfq: DrawingRfq;
    employee: DrawingAccount;
  } | null>(null);

  // Replace viewer inline state
  const [replaceGrantId, setReplaceGrantId] = useState<string | null>(null);

  // Per-RFQ Quote Submission draft state
  const [quoteDrafts, setQuoteDrafts] = useState<
    Record<string, { amount: string; deliveryDate: string; terms: string }>
  >({});

  const activeRep = useMemo(
    () => companyReps.find((r) => r.companyId === selectedRepCompanyId) || companyReps[0] || null,
    [companyReps, selectedRepCompanyId]
  );

  const companyEmployees = useMemo(() => {
    if (!activeRep) return [];
    return individuals.filter((i) => i.companyId === activeRep.companyId);
  }, [individuals, activeRep]);

  const activeEmployees = useMemo(
    () => companyEmployees.filter((e) => e.employmentStatus === 'active'),
    [companyEmployees]
  );

  const companyRfqs = useMemo(() => {
    if (!activeRep) return [];
    return rfqs.filter((r) => r.targetCompanyIds.includes(activeRep.companyId));
  }, [rfqs, activeRep]);

  const handleCreateCompany = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCompanyName.trim() || !newRepName.trim()) return;
    await onRegisterCompanyRep({
      companyName: newCompanyName.trim(),
      businessNumber: newBusinessNumber.trim(),
      repName: newRepName.trim(),
    });
    setNewCompanyName('');
    setNewBusinessNumber('');
    setNewRepName('');
    setShowAddCompany(false);
  };

  const handleInviteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setEmpError(null);
    if (!activeRep || !empName.trim()) return;
    if (isSharedAccountName(empName)) {
      setEmpError(
        '공용 계정(공용·대표계정·admin 등)은 도면 열람 담당자로 등록할 수 없습니다. 실제 열람하는 개인 실명을 입력해 주세요.'
      );
      return;
    }
    await onInviteEmployee({
      companyId: activeRep.companyId,
      companyName: activeRep.companyName,
      personName: empName.trim(),
      rawPhone: empPhone.trim(),
    });
    setEmpName('');
    setEmpPhone('');
  };

  const getDraft = (rfq: DrawingRfq) =>
    quoteDrafts[rfq.id] || {
      amount: '',
      deliveryDate: rfq.desiredDeliveryDate || rfq.deadlineDate,
      terms: '부가세 별도 · 납품 후 30일 정산',
    };

  const updateDraft = (rfqId: string, patch: Partial<{ amount: string; deliveryDate: string; terms: string }>) => {
    setQuoteDrafts((prev) => ({
      ...prev,
      [rfqId]: {
        amount: prev[rfqId]?.amount || '',
        deliveryDate: prev[rfqId]?.deliveryDate || '',
        terms: prev[rfqId]?.terms || '부가세 별도 · 납품 후 30일 정산',
        ...patch,
      },
    }));
  };

  return (
    <div className="space-y-4">
      {/* Header & Rep Account Selector */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="text-xs font-semibold text-blue-700">업체(대표) 계정 관리 · 견적 제출</div>
            <h3 className="text-base font-bold text-slate-950 mt-0.5">
              소속 열람자 지정·교체·해제 (업체당 기본 3명) 및 수신 견적 제출
            </h3>
            <p className="text-xs text-slate-600 mt-1">
              공용 계정으로는 도면을 열 수 없으며, 직원을 해제하면 보유 중인 모든 도면 열람 권한이 즉시 자동 회수됩니다.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowAddCompany((v) => !v)}
            className="px-3.5 py-2 min-h-[42px] rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-800 hover:bg-slate-50 inline-flex items-center gap-1.5"
          >
            <Building2 className="w-4 h-4" />
            {showAddCompany ? '닫기' : '내 가공업체 추가 등록'}
          </button>
        </div>

        {/* Strict Rule Banner: Rep / Shared Account CANNOT view drawings */}
        <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex items-start gap-2 text-xs text-amber-950">
            <EyeOff className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <div>
              <strong>공용·대표 계정 직접 열람 차단:</strong> 도면은 지정된{' '}
              <strong>개인 계정</strong>으로만 열람할 수 있으며, 대표 계정이나 공용 계정 자체로는 열람할 수 없습니다.
            </div>
          </div>
          <button
            type="button"
            onClick={() => setRepDirectViewBlockedMsg(true)}
            className="px-3 py-1.5 min-h-[36px] rounded-lg border border-amber-300 bg-white text-[11px] font-bold text-amber-900 hover:bg-amber-100 whitespace-nowrap shrink-0"
          >
            대표 계정 열람 시도 확인
          </button>
        </div>

        {repDirectViewBlockedMsg && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800 flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 font-semibold">
              <ShieldAlert className="w-4 h-4 text-red-600 shrink-0" />
              차단됨: 공용 계정 및 업체 대표 계정으로는 도면을 열람할 수 없습니다. 아래에서 개인 열람 담당자를 지정해 주세요.
            </span>
            <button
              type="button"
              onClick={() => setRepDirectViewBlockedMsg(false)}
              className="text-[11px] font-bold underline shrink-0"
            >
              확인
            </button>
          </div>
        )}

        {companyReps.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <span className="text-xs font-semibold text-slate-500">관리 중인 가공업체:</span>
            {companyReps.map((rep) => (
              <button
                key={rep.id}
                type="button"
                onClick={() => onSelectRepCompanyId(rep.companyId)}
                className={`px-3 py-1.5 min-h-[36px] rounded-lg text-xs font-semibold border transition-colors ${
                  activeRep?.companyId === rep.companyId
                    ? 'border-slate-950 bg-slate-950 text-white'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                }`}
              >
                {rep.companyName} (대표 {rep.personName})
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Add Vendor Company Form */}
      {showAddCompany && (
        <form
          onSubmit={handleCreateCompany}
          className="rounded-xl border border-slate-200 bg-white p-4 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
        >
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">가공업체명</label>
            <input
              type="text"
              required
              value={newCompanyName}
              onChange={(e) => setNewCompanyName(e.target.value)}
              placeholder="예: 시화정밀CNC"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">사업자번호 (선택)</label>
            <input
              type="text"
              value={newBusinessNumber}
              onChange={(e) => setNewBusinessNumber(e.target.value)}
              placeholder="등록 전이면 비워두세요"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono-num"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">대표자 성명</label>
            <input
              type="text"
              required
              value={newRepName}
              onChange={(e) => setNewRepName(e.target.value)}
              placeholder="대표자 실명"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
          </div>
          <button
            type="submit"
            disabled={busyAction === 'create_company_rep'}
            className="px-4 py-2 min-h-[38px] rounded-lg bg-blue-700 text-white text-xs font-bold hover:bg-blue-800"
          >
            업체 등록
          </button>
        </form>
      )}

      {!activeRep ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center space-y-3">
          <div className="text-sm font-bold text-slate-900">등록된 가공업체 대표 계정이 없습니다</div>
          <p className="text-xs text-slate-600">
            가공업체를 등록하면 소속 직원을 도면 열람 담당자로 지정하고 견적을 제출할 수 있습니다.
          </p>
          <button
            type="button"
            onClick={() => setShowAddCompany(true)}
            className="px-4 py-2.5 min-h-[42px] rounded-xl bg-slate-950 text-white text-xs font-bold hover:bg-slate-800 inline-flex items-center gap-1.5"
          >
            <Building2 className="w-4 h-4" />
            가공업체 등록하기
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Left Column: Employee Invite & Dismissal */}
          <div className="lg:col-span-5 space-y-4">
            <section className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-bold text-slate-950 flex items-center gap-1.5">
                  <Users className="w-4 h-4 text-slate-700" />
                  소속 개인 열람자 등록 및 해제
                </h4>
                <span className="text-[11px] text-slate-500 font-mono-num">
                  재직 {activeEmployees.length} / 전체 {companyEmployees.length}명
                </span>
              </div>

              <form onSubmit={handleInviteSubmit} className="space-y-2">
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                  <input
                    type="text"
                    required
                    value={empName}
                    onChange={(e) => {
                      setEmpName(e.target.value);
                      setEmpError(null);
                    }}
                    maxLength={40}
                    placeholder="개인 실명 (예: 김철수 과장)"
                    className="sm:col-span-5 rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  />
                  <input
                    type="tel"
                    value={empPhone}
                    onChange={(e) => setEmpPhone(e.target.value)}
                    maxLength={20}
                    placeholder="연락처 (선택)"
                    className="sm:col-span-4 rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono-num"
                  />
                  <button
                    type="submit"
                    disabled={busyAction === 'invite_employee'}
                    className="sm:col-span-3 px-3 py-2 min-h-[38px] rounded-lg bg-slate-950 text-white text-xs font-bold hover:bg-slate-800 inline-flex items-center justify-center gap-1"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    등록
                  </button>
                </div>
                {empError && (
                  <p className="text-xs font-semibold text-red-700 bg-red-50 border border-red-200 rounded-lg px-2.5 py-2">
                    {empError}
                  </p>
                )}
              </form>

              <div className="divide-y divide-slate-100 border-t border-slate-100">
                {companyEmployees.length === 0 ? (
                  <p className="py-4 text-xs text-slate-500 text-center">
                    등록된 소속 직원이 없습니다. 위에서 개인 실명 계정을 추가해 주세요.
                  </p>
                ) : (
                  companyEmployees.map((emp) => {
                    const isRemoved = emp.employmentStatus === 'removed';
                    const empGrantCount = grants.filter(
                      (g) =>
                        g.viewerAccountId === emp.id &&
                        (getEffectiveGrantStatus(g) === 'active' ||
                          getEffectiveGrantStatus(g) === 'pending_nda' ||
                          getEffectiveGrantStatus(g) === 'pending_buyer_approval')
                    ).length;

                    return (
                      <div
                        key={emp.id}
                        className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`font-bold ${
                                isRemoved ? 'text-slate-400 line-through' : 'text-slate-950'
                              }`}
                            >
                              {emp.personName}
                            </span>
                            {isRemoved ? (
                              <span className="text-[11px] font-bold text-red-700">· 해제됨</span>
                            ) : (
                              <span className="text-[11px] font-semibold text-emerald-700">
                                · 개인 계정 활성
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            {isRemoved
                              ? `해제 시각: ${formatKoreanDateTime(emp.removedAtIso)} (도면 권한 자동 회수 완료)`
                              : `현재 보유 도면 열람 권한 ${empGrantCount}건`}
                          </div>
                        </div>

                        {!isRemoved &&
                          (confirmDismissId === emp.id ? (
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                disabled={busyAction === `dismiss_${emp.id}`}
                                onClick={async () => {
                                  await onDismissEmployee(emp, activeRep);
                                  setConfirmDismissId(null);
                                }}
                                className="px-2.5 py-1.5 rounded-lg bg-red-600 text-white text-[11px] font-bold hover:bg-red-700"
                              >
                                해제 + 즉시 회수
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDismissId(null)}
                                className="px-2 py-1.5 text-[11px] text-slate-600"
                              >
                                취소
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDismissId(emp.id)}
                              className="px-2.5 py-1.5 min-h-[36px] rounded-lg border border-red-200 text-red-700 text-[11px] font-semibold hover:bg-red-50 inline-flex items-center gap-1 shrink-0"
                            >
                              <UserMinus className="w-3.5 h-3.5" />
                              직원 해제
                            </button>
                          ))}
                      </div>
                    );
                  })
                )}
              </div>
            </section>
          </div>

          {/* Right Column: Received RFQs — Assign/Replace Viewers + Submit Quotes */}
          <div className="lg:col-span-7 space-y-4">
            <section className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
              <div>
                <h4 className="text-sm font-bold text-slate-950">
                  수신 견적 요청 · 열람자 지정/교체/삭제 및 견적 제출
                </h4>
                <p className="text-xs text-slate-600 mt-0.5">
                  기본 열람자는 업체당 {DEFAULT_VIEWER_QUOTA_PER_COMPANY}명까지입니다. 4번째 인원 추가 시 발주자 승인 요청으로 전달됩니다.
                </p>
              </div>

              {quotaPrompt && (
                <div className="rounded-xl border border-amber-300 bg-amber-50 p-3.5 space-y-2.5 text-xs">
                  <div className="flex items-start gap-2 font-bold text-amber-950">
                    <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                    <span>
                      기본 열람자는 업체당 3명까지입니다. 추가는 발주자 승인이 필요합니다
                    </span>
                  </div>
                  <p className="text-amber-900">
                    <strong>{quotaPrompt.employee.personName}</strong>님을 4번째 이상 열람자로 추가하시겠습니까? 발주자 승인 후 도면을 열람할 수 있습니다.
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={busyAction === `assign_${quotaPrompt.rfq.id}_${quotaPrompt.employee.id}`}
                      onClick={async () => {
                        await onAssignViewerToRfq(
                          quotaPrompt.rfq,
                          quotaPrompt.employee,
                          activeRep,
                          true
                        );
                        setQuotaPrompt(null);
                      }}
                      className="px-3 py-2 rounded-lg bg-blue-700 text-white font-bold hover:bg-blue-800"
                    >
                      발주자에게 추가 승인 요청
                    </button>
                    <button
                      type="button"
                      onClick={() => setQuotaPrompt(null)}
                      className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 font-semibold"
                    >
                      취소
                    </button>
                  </div>
                </div>
              )}

              {companyRfqs.length === 0 ? (
                <div className="rounded-lg border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
                  현재 {activeRep.companyName}에 도착한 견적 요청이 없습니다.
                </div>
              ) : (
                <div className="space-y-4">
                  {companyRfqs.map((rfq) => {
                    const companyGrants = grants.filter(
                      (g) => g.rfqId === rfq.id && g.companyId === activeRep.companyId
                    );
                    const occupiedGrants = companyGrants.filter((g) => {
                      const eff = getEffectiveGrantStatus(g);
                      return (
                        eff === 'active' ||
                        eff === 'pending_nda' ||
                        eff === 'pending_buyer_approval'
                      );
                    });
                    const usedCount = occupiedGrants.length;
                    const quotaFull = usedCount >= DEFAULT_VIEWER_QUOTA_PER_COMPANY;
                    const isRevokedAll = rfq.status === 'revoked_all' || rfq.status === 'closed';

                    const assignableEmployees = activeEmployees.filter(
                      (emp) => !occupiedGrants.some((g) => g.viewerAccountId === emp.id)
                    );

                    const existingSub = submissions.find(
                      (s) => s.rfqId === rfq.id && s.companyId === activeRep.companyId
                    );
                    const draft = getDraft(rfq);

                    return (
                      <div
                        key={rfq.id}
                        className="rounded-xl border border-slate-200 p-3.5 space-y-3"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <div className="text-[11px] font-mono-num text-slate-500">
                              {rfq.rfqNumber} · 발주처 {rfq.buyerCompanyName} · 마감 {rfq.deadlineDate}
                              {rfq.desiredDeliveryDate ? ` · 희망납기 ${rfq.desiredDeliveryDate}` : ''}
                            </div>
                            <div className="text-sm font-bold text-slate-950 mt-0.5">
                              {rfq.title}
                            </div>
                          </div>
                          <div className="text-right font-mono-num">
                            <div
                              className={`text-xs font-bold ${
                                quotaFull ? 'text-amber-700' : 'text-blue-700'
                              }`}
                            >
                              열람자 {usedCount} / {DEFAULT_VIEWER_QUOTA_PER_COMPANY}명
                            </div>
                            {rfq.selectedCompanyId && (
                              <div
                                className={`text-[11px] font-bold ${
                                  rfq.selectedCompanyId === activeRep.companyId
                                    ? 'text-emerald-700'
                                    : 'text-slate-400'
                                }`}
                              >
                                {rfq.selectedCompanyId === activeRep.companyId
                                  ? '선정됨 (원본 열람 대상)'
                                  : '미선정'}
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Current Assigned Viewers with Replace & Remove actions */}
                        {companyGrants.length > 0 && (
                          <div className="divide-y divide-slate-100 rounded-lg border border-slate-100 bg-slate-50/70">
                            {companyGrants.map((g) => {
                              const eff = getEffectiveGrantStatus(g);
                              const canModify =
                                eff === 'active' ||
                                eff === 'pending_nda' ||
                                eff === 'pending_buyer_approval';
                              return (
                                <div key={g.id} className="px-3 py-2 space-y-1.5 text-xs">
                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div>
                                      <span className="font-bold text-slate-900">{g.viewerName}</span>
                                      {g.inviteCode && (
                                        <span className="ml-1.5 text-[11px] font-mono-num text-slate-500">
                                          초대 {g.inviteCode}
                                        </span>
                                      )}
                                      {g.exceedsDefaultQuota && (
                                        <span className="ml-1.5 text-[11px] font-semibold text-blue-700">
                                          · 3명 초과 요청
                                        </span>
                                      )}
                                    </div>
                                    <div className="flex flex-wrap items-center gap-2 text-[11px]">
                                      <span
                                        className={
                                          eff === 'active'
                                            ? 'text-emerald-700 font-bold'
                                            : eff === 'pending_nda'
                                              ? 'text-amber-700 font-bold'
                                              : eff === 'pending_buyer_approval'
                                                ? 'text-blue-700 font-bold'
                                                : 'text-red-700 font-bold'
                                        }
                                      >
                                        {GRANT_STATUS_LABEL[eff]}
                                      </span>
                                      {canModify && assignableEmployees.length > 0 && (
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setReplaceGrantId((prev) => (prev === g.id ? null : g.id))
                                          }
                                          className="text-blue-700 font-semibold hover:underline inline-flex items-center gap-0.5"
                                        >
                                          <RefreshCw className="w-3 h-3" />
                                          교체
                                        </button>
                                      )}
                                      {canModify && (
                                        <button
                                          type="button"
                                          disabled={busyAction === `rep_revoke_${g.id}`}
                                          onClick={() => void onRevokeGrantByRep(g, activeRep)}
                                          className="text-red-700 font-semibold hover:underline"
                                        >
                                          삭제
                                        </button>
                                      )}
                                    </div>
                                  </div>

                                  {replaceGrantId === g.id && assignableEmployees.length > 0 && (
                                    <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-200/70">
                                      <span className="text-[11px] text-slate-600">교체할 직원:</span>
                                      {assignableEmployees.map((emp) => (
                                        <button
                                          key={emp.id}
                                          type="button"
                                          disabled={busyAction === `replace_${g.id}_${emp.id}`}
                                          onClick={async () => {
                                            await onReplaceViewerOnRfq(rfq, g, emp, activeRep);
                                            setReplaceGrantId(null);
                                          }}
                                          className="px-2 py-1 rounded-md bg-blue-700 text-white text-[11px] font-bold hover:bg-blue-800"
                                        >
                                          {emp.personName}(으)로 교체
                                        </button>
                                      ))}
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        )}

                        {/* Assign New Employee Buttons */}
                        {isRevokedAll ? (
                          <div className="text-xs text-red-700 flex items-center gap-1.5">
                            <AlertTriangle className="w-3.5 h-3.5" />
                            발주자에 의해 권한이 회수되어 추가 담당자를 지정할 수 없습니다.
                          </div>
                        ) : assignableEmployees.length === 0 ? (
                          <div className="text-xs text-slate-500">
                            추가 지정 가능한 재직 직원이 없습니다. 왼쪽에서 개인 열람자를 먼저 등록해 주세요.
                          </div>
                        ) : (
                          <div className="flex flex-wrap gap-2">
                            {assignableEmployees.map((emp) => (
                              <button
                                key={emp.id}
                                type="button"
                                disabled={busyAction === `assign_${rfq.id}_${emp.id}`}
                                onClick={() => {
                                  if (quotaFull) {
                                    setQuotaPrompt({ rfq, employee: emp });
                                  } else {
                                    void onAssignViewerToRfq(rfq, emp, activeRep, false);
                                  }
                                }}
                                className={`px-3 py-2 min-h-[38px] rounded-lg text-xs font-bold border transition-colors ${
                                  quotaFull
                                    ? 'border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100'
                                    : 'border-slate-300 bg-white text-slate-900 hover:bg-slate-900 hover:text-white'
                                }`}
                              >
                                + {emp.personName}{' '}
                                {quotaFull ? '(4번째 · 발주자 승인 필요)' : '(열람자 지정)'}
                              </button>
                            ))}
                          </div>
                        )}

                        {/* Vendor Quote Submission Panel */}
                        <div className="border-t border-slate-200 pt-3 space-y-2">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-bold text-slate-900">견적서 제출 (금액 · 납기 · 조건)</span>
                            {existingSub && (
                              <span className="font-mono-num font-bold text-blue-700">
                                {SUBMISSION_STATUS_LABEL[existingSub.status]} · ₩
                                {existingSub.quotedAmount.toLocaleString('ko-KR')}
                              </span>
                            )}
                          </div>

                          {existingSub ? (
                            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs space-y-1">
                              <div className="flex flex-wrap justify-between gap-2">
                                <span className="font-bold text-slate-950 font-mono-num">
                                  제출 금액: ₩{existingSub.quotedAmount.toLocaleString('ko-KR')}원
                                </span>
                                <span className="font-mono-num text-slate-600">
                                  제안 납기: {existingSub.proposedDeliveryDate}
                                </span>
                              </div>
                              <div className="text-slate-600">조건: {existingSub.terms || '-'}</div>
                              <div className="text-[11px] font-bold text-emerald-700">
                                진행 상태: {SUBMISSION_STATUS_LABEL[existingSub.status]} (제출일시{' '}
                                {formatKoreanDateTime(existingSub.submittedAtIso)})
                              </div>
                            </div>
                          ) : rfq.status === 'quoting' ? (
                            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end">
                              <div className="sm:col-span-4">
                                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                                  견적 금액 (원)
                                </label>
                                <input
                                  type="number"
                                  min={1000}
                                  step={1000}
                                  value={draft.amount}
                                  onChange={(e) => updateDraft(rfq.id, { amount: e.target.value })}
                                  placeholder="예: 1850000"
                                  className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs font-mono-num"
                                />
                              </div>
                              <div className="sm:col-span-3">
                                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                                  제안 납기
                                </label>
                                <input
                                  type="date"
                                  value={draft.deliveryDate}
                                  onChange={(e) =>
                                    updateDraft(rfq.id, { deliveryDate: e.target.value })
                                  }
                                  className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs font-mono-num"
                                />
                              </div>
                              <div className="sm:col-span-5">
                                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                                  거래 조건
                                </label>
                                <input
                                  type="text"
                                  value={draft.terms}
                                  onChange={(e) => updateDraft(rfq.id, { terms: e.target.value })}
                                  maxLength={120}
                                  placeholder="부가세·정산·운송 조건"
                                  className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
                                />
                              </div>
                              <div className="sm:col-span-12 flex justify-end">
                                <button
                                  type="button"
                                  disabled={
                                    busyAction === `submit_quote_${rfq.id}` ||
                                    !(Number(draft.amount) > 0)
                                  }
                                  onClick={() =>
                                    void onSubmitRfqQuote({
                                      rfq,
                                      companyId: activeRep.companyId,
                                      companyName: activeRep.companyName,
                                      quotedAmount: Math.round(Number(draft.amount) || 0),
                                      proposedDeliveryDate:
                                        draft.deliveryDate || rfq.deadlineDate,
                                      terms: draft.terms.trim(),
                                    })
                                  }
                                  className="px-4 py-2 min-h-[38px] rounded-lg bg-blue-700 text-white text-xs font-bold hover:bg-blue-800 disabled:opacity-40 inline-flex items-center gap-1.5"
                                >
                                  <Send className="w-3.5 h-3.5" />
                                  견적 제출하기
                                </button>
                              </div>
                            </div>
                          ) : (
                            <p className="text-xs text-slate-500">견적 접수가 마감되었습니다.</p>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        </div>
      )}
    </div>
  );
};
