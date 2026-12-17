import React, { useState } from 'react';
import { CheckCircle2, ClipboardList, X } from 'lucide-react';
import { BUSINESS_CATEGORIES, REGION_OPTIONS } from '../data/sihwaSeed';
import type { PreRegistration } from '../types/sihwa';

interface PreRegistrationModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUserId: string | null;
  onRequireSignIn: () => void;
  onSubmit: (
    payload: Omit<PreRegistration, 'id' | 'ownerId' | 'status' | 'createdAtIso' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
}

const FEATURE_OPTIONS = [
  '가공도면 보안 열람 · 워터마크 뷰어',
  '복수 업체 비교 견적 요청',
  '사업장 홍보 · 포트폴리오 등록',
  '무료 공단 구인구직',
  '기계 경매 · 자체 박람회',
  '고철 시세 · 용달·공장이사',
] as const;

export const PreRegistrationModal: React.FC<PreRegistrationModalProps> = ({
  isOpen,
  onClose,
  currentUserId,
  onRequireSignIn,
  onSubmit,
}) => {
  const [companyName, setCompanyName] = useState('');
  const [category, setCategory] = useState<string>(BUSINESS_CATEGORIES[0]);
  const [region, setRegion] = useState<string>(REGION_OPTIONS[0]);
  const [contactName, setContactName] = useState('');
  const [contactPhoneOrEmail, setContactPhoneOrEmail] = useState('');
  const [interestedFeatures, setInterestedFeatures] = useState<string[]>([
    FEATURE_OPTIONS[0],
    FEATURE_OPTIONS[1],
  ]);
  const [memo, setMemo] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const toggleFeature = (feat: string) => {
    setInterestedFeatures((prev) =>
      prev.includes(feat) ? prev.filter((f) => f !== feat) : [...prev, feat]
    );
  };

  const handleClose = () => {
    setDone(false);
    setError(null);
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUserId) {
      onRequireSignIn();
      return;
    }
    if (!companyName.trim() || !contactName.trim() || !contactPhoneOrEmail.trim()) {
      setError('업체명, 담당자명, 연락처를 모두 입력해 주세요.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await onSubmit({
        companyName: companyName.trim().slice(0, 100),
        category,
        region,
        contactName: contactName.trim().slice(0, 60),
        contactPhoneOrEmail: contactPhoneOrEmail.trim().slice(0, 100),
        interestedFeatures,
        memo: memo.trim().slice(0, 300),
      });
      setDone(true);
      setCompanyName('');
      setContactName('');
      setContactPhoneOrEmail('');
      setMemo('');
    } catch (err) {
      setError(err instanceof Error ? err.message : '참여 의향 접수 중 오류가 발생했습니다.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="정식 입점 전 참여 의향 등록"
    >
      <div className="bg-white border border-slate-200 rounded-t-3xl sm:rounded-2xl max-w-lg w-full max-h-[92vh] overflow-y-auto p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <ClipboardList className="w-5 h-5 text-blue-700" />
            <div>
              <h2 className="text-base font-bold text-slate-950">사전 참여 의향 남기기</h2>
              <p className="text-xs text-slate-500">
                정식 등록 전 입점·이용 의향을 남겨주시면 우선 안내해 드립니다.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="닫기"
            className="p-2 rounded-lg text-slate-500 hover:bg-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {done ? (
          <div className="py-6 text-center space-y-3">
            <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto" />
            <h3 className="text-base font-bold text-slate-950">
              참여 의향이 정상 접수되었습니다
            </h3>
            <p className="text-xs text-slate-600 break-keep max-w-sm mx-auto">
              남겨주신 정보는 관리자 전용으로 안전하게 보관되며, 정식 오픈 및 입점 안내 시 연락드리겠습니다.
            </p>
            <button
              type="button"
              onClick={handleClose}
              className="px-5 py-2.5 text-xs font-bold bg-slate-950 text-white rounded-xl hover:bg-slate-800"
            >
              닫기
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3.5">
            {!currentUserId && (
              <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl text-xs text-blue-900 flex items-center justify-between gap-2">
                <span>스팸 방지를 위해 구글 로그인 후 제출할 수 있습니다.</span>
                <button
                  type="button"
                  onClick={onRequireSignIn}
                  className="px-3 py-1.5 bg-blue-700 text-white font-bold rounded-lg shrink-0"
                >
                  로그인
                </button>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">업체명 *</label>
              <input
                type="text"
                required
                maxLength={100}
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                placeholder="예: (주)시화정밀가공"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">업종 *</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
                >
                  {BUSINESS_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">지역 *</label>
                <select
                  value={region}
                  onChange={(e) => setRegion(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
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
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  담당자 성명 *
                </label>
                <input
                  type="text"
                  required
                  maxLength={60}
                  value={contactName}
                  onChange={(e) => setContactName(e.target.value)}
                  placeholder="홍길동 팀장"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  담당자 연락처 (전화 또는 이메일) *
                </label>
                <input
                  type="text"
                  required
                  maxLength={100}
                  value={contactPhoneOrEmail}
                  onChange={(e) => setContactPhoneOrEmail(e.target.value)}
                  placeholder="010-0000-0000 또는 이메일"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono-num"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700">
                관심 기능 (복수 선택 가능)
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {FEATURE_OPTIONS.map((feat) => {
                  const checked = interestedFeatures.includes(feat);
                  return (
                    <label
                      key={feat}
                      className={`flex items-center gap-2 px-2.5 py-2 rounded-lg border text-xs cursor-pointer transition-colors ${
                        checked
                          ? 'bg-blue-50 border-blue-300 text-blue-950 font-semibold'
                          : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleFeature(feat)}
                        className="rounded border-slate-300 text-blue-700"
                      />
                      <span className="break-keep">{feat}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                추가 요청사항 (선택)
              </label>
              <textarea
                rows={2}
                maxLength={300}
                value={memo}
                onChange={(e) => setMemo(e.target.value)}
                placeholder="보유 설비나 필요한 기능이 있으면 자유롭게 적어주세요."
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>

            {error && (
              <div className="p-2.5 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-800">
                {error}
              </div>
            )}

            <p className="text-[11px] text-slate-500">
              수집된 참여 의향 목록은 관리자만 열람하며 외부에 공개되지 않습니다.
            </p>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={handleClose}
                className="px-4 py-2 text-xs font-semibold text-slate-700 border border-slate-200 rounded-xl hover:bg-slate-50"
              >
                취소
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-5 py-2 text-xs font-bold bg-blue-700 text-white rounded-xl hover:bg-blue-800 disabled:opacity-50"
              >
                {submitting ? '접수 중...' : '참여 의향 남기기'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
