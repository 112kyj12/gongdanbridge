import React, { useState } from 'react';
import {
  AlertTriangle,
  Ban,
  Building2,
  CheckCircle2,
  ClipboardList,
  Eye,
  FileImage,
  Megaphone,
  Pin,
  ShieldCheck,
  Trash2,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import type {
  Business,
  BusinessLicenseDoc,
  BusinessReport,
  PreRegistration,
  SiteAnnouncement,
  UserProfile,
} from '../types/sihwa';

interface AdminConsoleSectionProps {
  businesses: Business[];
  reports: BusinessReport[];
  users: UserProfile[];
  announcements: SiteAnnouncement[];
  preRegistrations: PreRegistration[];
  onApproveBusiness: (
    businessId: string,
    status: 'approved' | 'rejected' | 'blocked',
    reason?: string
  ) => Promise<void>;
  onInspectBusinessLicense: (businessId: string) => Promise<BusinessLicenseDoc | null>;
  onUpdateReportStatus: (
    reportId: string,
    status: BusinessReport['status'],
    adminNote?: string
  ) => Promise<void>;
  onToggleBlockUser: (uid: string, blocked: boolean) => Promise<void>;
  onCreateAnnouncement: (payload: {
    title: string;
    body: string;
    pinned: boolean;
  }) => Promise<void>;
  onToggleAnnouncementStatus: (
    announcementId: string,
    status: 'active' | 'hidden'
  ) => Promise<void>;
  onDeleteAnnouncement: (announcementId: string) => Promise<void>;
  onUpdatePreRegistrationStatus: (
    id: string,
    status: PreRegistration['status']
  ) => Promise<void>;
}

type AdminTab = 'businesses' | 'reports' | 'users' | 'announcements' | 'prereg';

export const AdminConsoleSection: React.FC<AdminConsoleSectionProps> = ({
  businesses,
  reports,
  users,
  announcements,
  preRegistrations,
  onApproveBusiness,
  onInspectBusinessLicense,
  onUpdateReportStatus,
  onToggleBlockUser,
  onCreateAnnouncement,
  onToggleAnnouncementStatus,
  onDeleteAnnouncement,
  onUpdatePreRegistrationStatus,
}) => {
  const [tab, setTab] = useState<AdminTab>('businesses');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [rejectReasonDraft, setRejectReasonDraft] = useState<Record<string, string>>({});
  const [reportNoteDraft, setReportNoteDraft] = useState<Record<string, string>>({});

  // Business License Viewer Modal (Admin-only)
  const [licenseModalOpen, setLicenseModalOpen] = useState(false);
  const [licenseLoading, setLicenseLoading] = useState(false);
  const [inspectedLicense, setInspectedLicense] = useState<BusinessLicenseDoc | null>(null);
  const [inspectedBizName, setInspectedBizName] = useState('');

  // Announcement creation form
  const [annTitle, setAnnTitle] = useState('');
  const [annBody, setAnnBody] = useState('');
  const [annPinned, setAnnPinned] = useState(true);
  const [annSaving, setAnnSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const realBusinesses = businesses.filter((b) => !b.isSample);
  const pendingReportsCount = reports.filter((r) => r.status === 'pending').length;
  const newPreRegCount = preRegistrations.filter((p) => p.status === 'new').length;

  const handleOpenLicense = async (biz: Business) => {
    setInspectedBizName(biz.name);
    setInspectedLicense(null);
    setLicenseModalOpen(true);
    setLicenseLoading(true);
    try {
      const docData = await onInspectBusinessLicense(biz.id);
      setInspectedLicense(docData);
    } finally {
      setLicenseLoading(false);
    }
  };

  const handleSubmitAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!annTitle.trim() || !annBody.trim()) return;
    setAnnSaving(true);
    setFeedback(null);
    try {
      await onCreateAnnouncement({
        title: annTitle.trim(),
        body: annBody.trim(),
        pinned: annPinned,
      });
      setAnnTitle('');
      setAnnBody('');
      setFeedback('공지가 등록되었습니다.');
    } finally {
      setAnnSaving(false);
    }
  };

  return (
    <section className="space-y-4">
      <div className="bg-slate-950 text-white rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-bold text-blue-300">
            <ShieldCheck className="w-4 h-4" />
            공단브릿지 관리자 전용 콘솔
          </div>
          <h2 className="text-lg sm:text-xl font-bold">
            업체 승인·반려, 사업자등록증 검토, 신고 처리, 차단 및 공지 관리
          </h2>
          <p className="text-xs text-slate-300">
            사업자등록증 첨부 파일과 참여 의향 수집 목록은 관리자 계정에서만 조회할 수 있습니다.
          </p>
        </div>
        <div className="grid grid-cols-3 gap-3 text-center shrink-0">
          <div className="bg-white/10 rounded-xl px-3 py-2">
            <div className="text-[11px] text-slate-300">등록 업체</div>
            <div className="text-base font-bold font-mono-num">{realBusinesses.length}</div>
          </div>
          <div className="bg-white/10 rounded-xl px-3 py-2">
            <div className="text-[11px] text-slate-300">미처리 신고</div>
            <div className="text-base font-bold font-mono-num text-rose-300">
              {pendingReportsCount}
            </div>
          </div>
          <div className="bg-white/10 rounded-xl px-3 py-2">
            <div className="text-[11px] text-slate-300">신규 참여의향</div>
            <div className="text-base font-bold font-mono-num text-emerald-300">
              {newPreRegCount}
            </div>
          </div>
        </div>
      </div>

      {/* Sub-navigation */}
      <div className="bg-white border border-slate-200/80 rounded-2xl p-1.5 flex flex-wrap items-center gap-1.5 shadow-xs">
        {(
          [
            { id: 'businesses', label: `업체 승인·차단 (${realBusinesses.length})`, Icon: Building2 },
            { id: 'reports', label: `신고 처리 (${pendingReportsCount})`, Icon: AlertTriangle },
            { id: 'users', label: `회원 차단 (${users.length})`, Icon: Users },
            { id: 'announcements', label: `공지 관리 (${announcements.length})`, Icon: Megaphone },
            { id: 'prereg', label: `참여 의향 목록 (${preRegistrations.length})`, Icon: ClipboardList },
          ] as const
        ).map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`px-3.5 py-2 min-h-[40px] text-xs font-bold rounded-xl inline-flex items-center gap-1.5 transition-colors ${
              tab === id
                ? 'bg-slate-950 text-white'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            <Icon className="w-3.5 h-3.5" />
            {label}
          </button>
        ))}
      </div>

      {feedback && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs font-semibold text-emerald-800">
          {feedback}
        </div>
      )}

      {/* TAB 1: Business Approval, Rejection, Blocking & License Inspection */}
      {tab === 'businesses' && (
        <div className="bg-white border border-slate-200/80 rounded-2xl p-4 sm:p-5 space-y-3">
          <h3 className="text-base font-bold text-slate-950">등록 사업장 검토 · 승인/반려/차단</h3>
          {realBusinesses.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-500 border border-dashed border-slate-200 rounded-xl">
              등록된 사업장이 없습니다.
            </div>
          ) : (
            <div className="space-y-3">
              {realBusinesses.map((biz) => {
                const status = biz.approvalStatus || 'approved';
                return (
                  <div
                    key={biz.id}
                    className="border border-slate-200 rounded-xl p-4 space-y-3"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-bold text-blue-700">{biz.category}</span>
                          <span className="text-slate-400">·</span>
                          <span className="text-slate-600">
                            {[biz.region || '시화유통상가', biz.zone, biz.dong, biz.hosu]
                              .filter(Boolean)
                              .join(' ')}
                          </span>
                          <span
                            className={`font-bold ${
                              status === 'approved'
                                ? 'text-emerald-700'
                                : status === 'pending'
                                ? 'text-amber-700'
                                : 'text-rose-700'
                            }`}
                          >
                            [
                            {status === 'approved'
                              ? '승인됨'
                              : status === 'pending'
                              ? '승인 대기'
                              : status === 'rejected'
                              ? '반려됨'
                              : '차단됨'}
                            ]
                          </span>
                        </div>
                        <div className="text-sm font-bold text-slate-950">{biz.name}</div>
                        <div className="text-xs text-slate-600 font-mono-num">
                          대표: {biz.representative || '-'} · 연락처: {biz.phone} · 사업자번호:{' '}
                          {biz.businessNumber || '-'}
                        </div>
                        {biz.rejectionReason && (
                          <div className="text-xs text-rose-700">
                            사유: {biz.rejectionReason}
                          </div>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => void handleOpenLicense(biz)}
                          className="px-3 py-1.5 text-xs font-bold bg-blue-50 border border-blue-200 text-blue-800 rounded-lg hover:bg-blue-100 inline-flex items-center gap-1"
                        >
                          <FileImage className="w-3.5 h-3.5" />
                          사업자등록증 보기
                        </button>
                        <button
                          type="button"
                          disabled={busyId === biz.id}
                          onClick={async () => {
                            setBusyId(biz.id);
                            try {
                              await onApproveBusiness(biz.id, 'approved');
                            } finally {
                              setBusyId(null);
                            }
                          }}
                          className="px-3 py-1.5 text-xs font-bold bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 disabled:opacity-50 inline-flex items-center gap-1"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          승인
                        </button>
                        <button
                          type="button"
                          disabled={busyId === biz.id}
                          onClick={async () => {
                            setBusyId(biz.id);
                            try {
                              await onApproveBusiness(
                                biz.id,
                                'rejected',
                                (rejectReasonDraft[biz.id] || '사업자 정보 보완 필요').trim()
                              );
                            } finally {
                              setBusyId(null);
                            }
                          }}
                          className="px-3 py-1.5 text-xs font-bold bg-amber-600 text-white rounded-lg hover:bg-amber-700 disabled:opacity-50 inline-flex items-center gap-1"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          반려
                        </button>
                        <button
                          type="button"
                          disabled={busyId === biz.id}
                          onClick={async () => {
                            setBusyId(biz.id);
                            try {
                              await onApproveBusiness(
                                biz.id,
                                'blocked',
                                (rejectReasonDraft[biz.id] || '운영 정책 위반으로 차단').trim()
                              );
                            } finally {
                              setBusyId(null);
                            }
                          }}
                          className="px-3 py-1.5 text-xs font-bold bg-rose-600 text-white rounded-lg hover:bg-rose-700 disabled:opacity-50 inline-flex items-center gap-1"
                        >
                          <Ban className="w-3.5 h-3.5" />
                          차단
                        </button>
                      </div>
                    </div>

                    <input
                      type="text"
                      value={rejectReasonDraft[biz.id] || ''}
                      onChange={(e) =>
                        setRejectReasonDraft((prev) => ({ ...prev, [biz.id]: e.target.value }))
                      }
                      placeholder="반려 또는 차단 사유 입력 (선택)"
                      className="w-full px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg"
                    />
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: Reports */}
      {tab === 'reports' && (
        <div className="bg-white border border-slate-200/80 rounded-2xl p-4 sm:p-5 space-y-3">
          <h3 className="text-base font-bold text-slate-950">접수된 업체 신고 내역</h3>
          {reports.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-500 border border-dashed border-slate-200 rounded-xl">
              접수된 신고 내역이 없습니다.
            </div>
          ) : (
            <div className="space-y-3">
              {reports.map((rep) => (
                <div key={rep.id} className="border border-slate-200 rounded-xl p-4 space-y-2.5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-0.5">
                      <div className="text-xs font-bold text-rose-700">
                        {rep.reasonCategory} · 대상 업체: {rep.businessName}
                      </div>
                      <div className="text-xs text-slate-500 font-mono-num">
                        신고자: {rep.reporterName} · 접수: {rep.createdAtIso.slice(0, 16).replace('T', ' ')}
                      </div>
                    </div>
                    <span
                      className={`text-xs font-bold ${
                        rep.status === 'pending'
                          ? 'text-rose-700'
                          : rep.status === 'resolved'
                          ? 'text-emerald-700'
                          : 'text-slate-600'
                      }`}
                    >
                      {rep.status === 'pending'
                        ? '미처리'
                        : rep.status === 'reviewed'
                        ? '검토 중'
                        : rep.status === 'resolved'
                        ? '조치 완료'
                        : '기각됨'}
                    </span>
                  </div>
                  <p className="text-sm text-slate-800 bg-slate-50 rounded-lg p-3 leading-relaxed">
                    {rep.details}
                  </p>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={reportNoteDraft[rep.id] ?? rep.adminNote ?? ''}
                      onChange={(e) =>
                        setReportNoteDraft((prev) => ({ ...prev, [rep.id]: e.target.value }))
                      }
                      placeholder="관리자 처리 메모 입력"
                      className="flex-1 px-3 py-1.5 text-xs border border-slate-200 rounded-lg"
                    />
                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          void onUpdateReportStatus(
                            rep.id,
                            'resolved',
                            reportNoteDraft[rep.id] ?? rep.adminNote ?? ''
                          )
                        }
                        className="px-3 py-1.5 text-xs font-bold bg-emerald-600 text-white rounded-lg hover:bg-emerald-700"
                      >
                        조치 완료
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void onUpdateReportStatus(
                            rep.id,
                            'dismissed',
                            reportNoteDraft[rep.id] ?? rep.adminNote ?? ''
                          )
                        }
                        className="px-3 py-1.5 text-xs font-semibold border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50"
                      >
                        기각
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void onApproveBusiness(
                            rep.businessId,
                            'blocked',
                            `신고 조치: ${rep.reasonCategory}`
                          )
                        }
                        className="px-3 py-1.5 text-xs font-bold bg-rose-600 text-white rounded-lg hover:bg-rose-700"
                      >
                        해당 업체 차단
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: User Blocking */}
      {tab === 'users' && (
        <div className="bg-white border border-slate-200/80 rounded-2xl p-4 sm:p-5 space-y-3">
          <h3 className="text-base font-bold text-slate-950">가입 회원 관리 · 차단</h3>
          {users.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-500 border border-dashed border-slate-200 rounded-xl">
              회원 목록이 없습니다.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
              {users.map((u) => (
                <div
                  key={u.uid}
                  className="p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-bold text-slate-950 flex items-center gap-2">
                      <span>{u.displayName}</span>
                      {u.companyName && (
                        <span className="text-slate-500 font-medium">({u.companyName})</span>
                      )}
                      {u.blocked && <span className="text-rose-600 font-extrabold">[차단됨]</span>}
                    </div>
                    <div className="text-slate-500 font-mono-num">
                      {u.email} · UID: {u.uid.slice(0, 10)}...
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void onToggleBlockUser(u.uid, !u.blocked)}
                    className={`px-3 py-1.5 text-xs font-bold rounded-lg ${
                      u.blocked
                        ? 'bg-emerald-50 border border-emerald-300 text-emerald-800 hover:bg-emerald-100'
                        : 'bg-rose-50 border border-rose-200 text-rose-700 hover:bg-rose-100'
                    }`}
                  >
                    {u.blocked ? '차단 해제' : '회원 차단'}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: Announcements */}
      {tab === 'announcements' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <form
            onSubmit={handleSubmitAnnouncement}
            className="lg:col-span-5 bg-white border border-slate-200/80 rounded-2xl p-5 space-y-3"
          >
            <h3 className="text-base font-bold text-slate-950">새 공지사항 등록</h3>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">공지 제목 *</label>
              <input
                type="text"
                required
                maxLength={120}
                value={annTitle}
                onChange={(e) => setAnnTitle(e.target.value)}
                placeholder="예: 공단브릿지 가공도면 보안 열람 기능 정식 오픈 안내"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">공지 내용 *</label>
              <textarea
                rows={4}
                required
                maxLength={1000}
                value={annBody}
                onChange={(e) => setAnnBody(e.target.value)}
                placeholder="사용자에게 안내할 공지 내용을 입력하세요."
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={annPinned}
                onChange={(e) => setAnnPinned(e.target.checked)}
                className="rounded border-slate-300 text-blue-700"
              />
              메인 화면 상단 배너로 고정 노출
            </label>
            <button
              type="submit"
              disabled={annSaving}
              className="w-full py-2.5 text-xs font-bold bg-blue-700 text-white rounded-xl hover:bg-blue-800 disabled:opacity-50"
            >
              {annSaving ? '등록 중...' : '공지 등록하기'}
            </button>
          </form>

          <div className="lg:col-span-7 bg-white border border-slate-200/80 rounded-2xl p-5 space-y-3">
            <h3 className="text-base font-bold text-slate-950">등록된 공지 목록</h3>
            {announcements.length === 0 ? (
              <div className="py-10 text-center text-sm text-slate-500 border border-dashed border-slate-200 rounded-xl">
                등록된 공지가 없습니다.
              </div>
            ) : (
              <div className="space-y-2.5">
                {announcements.map((a) => (
                  <div
                    key={a.id}
                    className="border border-slate-200 rounded-xl p-3.5 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-1.5 text-sm font-bold text-slate-950">
                          {a.pinned && <Pin className="w-3.5 h-3.5 text-blue-700 shrink-0" />}
                          <span>{a.title}</span>
                        </div>
                        <div className="text-[11px] text-slate-500 font-mono-num">
                          {a.createdAtIso.slice(0, 16).replace('T', ' ')} ·{' '}
                          {a.status === 'active' ? '노출 중' : '숨김'}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            void onToggleAnnouncementStatus(
                              a.id,
                              a.status === 'active' ? 'hidden' : 'active'
                            )
                          }
                          className="px-2.5 py-1 text-xs font-semibold border border-slate-200 rounded-lg hover:bg-slate-50"
                        >
                          {a.status === 'active' ? '숨기기' : '노출하기'}
                        </button>
                        <button
                          type="button"
                          onClick={() => void onDeleteAnnouncement(a.id)}
                          aria-label="공지 삭제"
                          className="p-1.5 text-slate-400 hover:text-rose-600"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                    <p className="text-xs text-slate-700 whitespace-pre-wrap">{a.body}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 5: Pre-registration Leads (Admin-only) */}
      {tab === 'prereg' && (
        <div className="bg-white border border-slate-200/80 rounded-2xl p-4 sm:p-5 space-y-3">
          <div>
            <h3 className="text-base font-bold text-slate-950">
              사전 참여 의향 접수 목록 (관리자 전용 열람)
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              정식 입점 전 참여 의향을 남긴 업체 정보입니다. 일반 회원에게는 공개되지 않습니다.
            </p>
          </div>
          {preRegistrations.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-500 border border-dashed border-slate-200 rounded-xl">
              아직 접수된 참여 의향 내역이 없습니다.
            </div>
          ) : (
            <div className="space-y-3">
              {preRegistrations.map((pr) => (
                <div key={pr.id} className="border border-slate-200 rounded-xl p-4 space-y-2">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="text-sm font-bold text-slate-950">
                        {pr.companyName}{' '}
                        <span className="text-xs font-semibold text-blue-700">({pr.category})</span>
                      </div>
                      <div className="text-xs text-slate-600 font-mono-num mt-0.5">
                        지역: {pr.region} · 담당자: {pr.contactName} · 연락처:{' '}
                        <strong>{pr.contactPhoneOrEmail}</strong>
                      </div>
                    </div>
                    <select
                      value={pr.status}
                      onChange={(e) =>
                        void onUpdatePreRegistrationStatus(
                          pr.id,
                          e.target.value as PreRegistration['status']
                        )
                      }
                      className="px-2.5 py-1.5 text-xs font-bold border border-slate-300 rounded-lg bg-white"
                    >
                      <option value="new">신규 접수</option>
                      <option value="contacted">연락 완료</option>
                      <option value="registered">정식 입점 완료</option>
                    </select>
                  </div>
                  <div className="text-xs text-slate-700">
                    관심 기능: <strong>{pr.interestedFeatures.join(', ') || '-'}</strong>
                  </div>
                  {pr.memo && (
                    <div className="text-xs text-slate-600 bg-slate-50 rounded-lg p-2.5">
                      메모: {pr.memo}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Admin-Only Business License Inspection Modal */}
      {licenseModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-slate-200 rounded-2xl max-w-xl w-full max-h-[88vh] overflow-y-auto p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <Eye className="w-4 h-4 text-blue-700" />
                <h3 className="text-sm font-bold text-slate-950">
                  사업자등록증 검토 — {inspectedBizName}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setLicenseModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
                aria-label="닫기"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {licenseLoading ? (
              <div className="py-12 text-center text-xs text-slate-500">
                사업자등록증 파일을 불러오는 중...
              </div>
            ) : !inspectedLicense ? (
              <div className="py-12 text-center space-y-1 text-xs text-slate-500">
                <p className="font-semibold text-slate-800">첨부된 사업자등록증 파일이 없습니다.</p>
                <p>사업자가 등록 시 사업자등록증 이미지를 첨부하면 이곳에서 확인할 수 있습니다.</p>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="text-xs text-slate-600 font-mono-num">
                  파일명: {inspectedLicense.fileName} · 업로드:{' '}
                  {inspectedLicense.uploadedAtIso.slice(0, 16).replace('T', ' ')}
                </div>
                <div className="border border-slate-200 rounded-xl overflow-hidden bg-slate-50">
                  <img
                    src={inspectedLicense.imageDataUrl}
                    alt={`${inspectedBizName} 사업자등록증`}
                    className="w-full h-auto max-h-[60vh] object-contain"
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
};
