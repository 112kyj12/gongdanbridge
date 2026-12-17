import React, { useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import {
  Briefcase,
  Camera,
  CheckCircle2,
  Clock,
  MapPin,
  MessageSquare,
  Phone,
  Plus,
  Search,
  SlidersHorizontal,
  Trash2,
  UserCheck,
  UserPlus,
  Wrench,
  X,
} from 'lucide-react';
import {
  INDUSTRIAL_COMPLEX_REGIONS,
  JOB_CATEGORIES,
  JobPosting,
  JobPostingType,
  UserProfile,
} from '../types/sihwa';
import { compressImageFileToDataUrl, isSafeImageSrc } from '../utils/imageUpload';

interface JobBoardSectionProps {
  postings: JobPosting[];
  currentUser: User | null;
  userProfile: UserProfile | null;
  isAdmin: boolean;
  buddyFriendUids: string[];
  onRequireAuth: () => void;
  onCreatePosting: (
    payload: Omit<
      JobPosting,
      'id' | 'ownerId' | 'isFree' | 'status' | 'createdAt' | 'updatedAt' | 'isSample'
    >
  ) => Promise<void>;
  onToggleStatus: (posting: JobPosting) => Promise<void>;
  onDeletePosting: (jobId: string) => Promise<void>;
  onMessagePoster: (target: {
    ownerId: string;
    displayName: string;
    contextId: string;
    contextTitle: string;
  }) => void;
  onAddBuddy: (target: {
    friendUid: string;
    friendName: string;
    companyName?: string;
    region?: string;
  }) => Promise<void>;
}

export const JobBoardSection: React.FC<JobBoardSectionProps> = ({
  postings,
  currentUser,
  userProfile,
  isAdmin,
  buddyFriendUids,
  onRequireAuth,
  onCreatePosting,
  onToggleStatus,
  onDeletePosting,
  onMessagePoster,
  onAddBuddy,
}) => {
  const [filterType, setFilterType] = useState<'전체' | JobPostingType>('전체');
  const [filterRegion, setFilterRegion] = useState<string>('전체 공단');
  const [filterCategory, setFilterCategory] = useState<string>('전체 직종');
  const [openOnly, setOpenOnly] = useState(true);
  const [searchText, setSearchText] = useState('');
  const [showDetailedFilters, setShowDetailedFilters] = useState(false);
  const [showForm, setShowForm] = useState(false);

  const [postType, setPostType] = useState<JobPostingType>('구인 (업체 모집)');
  const [complexRegion, setComplexRegion] = useState<string>(INDUSTRIAL_COMPLEX_REGIONS[0]);
  const [jobCategory, setJobCategory] = useState<string>(JOB_CATEGORIES[0]);
  const [companyOrAuthorName, setCompanyOrAuthorName] = useState(
    userProfile?.companyName || userProfile?.displayName || ''
  );
  const [title, setTitle] = useState('');
  const [salaryText, setSalaryText] = useState('');
  const [experienceLevel, setExperienceLevel] = useState('경력 무관 (초보 가능)');
  const [workType, setWorkType] = useState('주간 근무 (주 5일)');
  const [phone, setPhone] = useState(userProfile?.phone || '');
  const [description, setDescription] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [photoUploading, setPhotoUploading] = useState(false);
  const [lightboxImage, setLightboxImage] = useState<{ src: string; title: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const allPostings = useMemo(() => {
    return postings.filter((p) => !p.isSample);
  }, [postings]);

  const filteredPostings = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return allPostings.filter((item) => {
      if (openOnly && item.status !== 'open') return false;
      if (filterType !== '전체' && item.postType !== filterType) return false;
      if (filterRegion !== '전체 공단' && item.complexRegion !== filterRegion) return false;
      if (filterCategory !== '전체 직종') {
        const matchesExact = item.jobCategory === filterCategory;
        const matchesWelding =
          filterCategory === '용접' && item.jobCategory.includes('용접');
        if (!matchesExact && !matchesWelding) return false;
      }
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.companyOrAuthorName.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.jobCategory.toLowerCase().includes(q) ||
        item.complexRegion.toLowerCase().includes(q)
      );
    });
  }, [allPostings, openOnly, filterType, filterRegion, filterCategory, searchText]);

  const handleOpenForm = () => {
    if (!currentUser) {
      onRequireAuth();
      return;
    }
    if (!companyOrAuthorName && (userProfile?.companyName || userProfile?.displayName)) {
      setCompanyOrAuthorName(userProfile.companyName || userProfile.displayName || '');
    }
    if (!phone && userProfile?.phone) {
      setPhone(userProfile.phone);
    }
    setShowForm((prev) => !prev);
  };

  const handlePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg('');
    setPhotoUploading(true);
    try {
      const dataUrl = await compressImageFileToDataUrl(file, {
        maxWidth: 1200,
        maxHeight: 900,
        maxChars: 320000,
      });
      setImageUrl(dataUrl);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '사진 업로드에 실패했습니다.');
    } finally {
      setPhotoUploading(false);
      e.target.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) {
      onRequireAuth();
      return;
    }
    if (!companyOrAuthorName.trim() || !title.trim() || !salaryText.trim() || !phone.trim() || !description.trim()) {
      setErrorMsg('필수 항목을 모두 입력해 주세요.');
      return;
    }
    setErrorMsg('');
    setSubmitting(true);
    try {
      await onCreatePosting({
        postType,
        complexRegion,
        jobCategory,
        companyOrAuthorName: companyOrAuthorName.trim(),
        title: title.trim(),
        salaryText: salaryText.trim(),
        experienceLevel: experienceLevel.trim() || '경력 무관',
        workType: workType.trim() || '주간 근무',
        phone: phone.trim(),
        description: description.trim(),
        imageUrl: imageUrl || '',
      });
      setTitle('');
      setSalaryText('');
      setDescription('');
      setImageUrl('');
      setShowForm(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '공고 등록에 실패했습니다.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="space-y-5">
      {/* Compact Header */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5">
        <div className="flex flex-col gap-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-blue-700">
              <Briefcase className="h-5 w-5" />
              <span className="text-[13px] font-bold">
                전국 공단 구인·구직 무료 등록·지원
              </span>
            </div>
            <h2 className="text-xl font-bold tracking-tight text-slate-950 sm:text-2xl">
              전국 공단별 구인구직
            </h2>
            <p className="text-[14px] text-slate-600 break-keep">
              시화·반월, 남동, 화성·평택, 창원·부산 등 전국 산업단지 CNC·밀링·선반·용접 기술인과 업체를 수수료 없이 직접 연결합니다.
            </p>
          </div>
          <button
            type="button"
            onClick={handleOpenForm}
            className="flex shrink-0 items-center justify-center gap-1.5 min-h-[44px] rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-blue-800"
          >
            <Plus className="h-4 w-4" />
            {showForm ? '등록창 닫기' : '구인·구직 글쓰기'}
          </button>
        </div>

        {/* Summary KPI Strip (Hide cold 0건) */}
        <div className="mt-4 grid grid-cols-3 gap-3 border-t border-slate-100 pt-3.5">
          <div>
            <div className="text-[13px] text-slate-600">이용 혜택</div>
            <div className="text-base sm:text-lg font-bold text-emerald-700">전액 무료</div>
          </div>
          <div>
            <div className="text-[13px] text-slate-600">진행 중 공고</div>
            <div className="font-mono-num text-base sm:text-lg font-bold text-slate-950">
              {allPostings.filter((p) => p.status === 'open').length > 0
                ? `${allPostings.filter((p) => p.status === 'open').length}건`
                : '모집 준비 중'}
            </div>
          </div>
          <div>
            <div className="text-[13px] text-slate-600">지원 권역</div>
            <div className="font-mono-num text-base sm:text-lg font-bold text-slate-950">전국 8대 공단</div>
          </div>
        </div>
      </div>

      {/* Registration Form */}
      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl border border-blue-200 bg-white p-5 shadow-xs space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <h3 className="text-base font-bold text-slate-900">
              전국 공단 구인·구직 무료 등록
            </h3>
            <span className="text-xs font-semibold text-emerald-700">
              등록비·성사 수수료 없음 (전액 무료)
            </span>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">구분 *</label>
              <select
                value={postType}
                onChange={(e) => setPostType(e.target.value as JobPostingType)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              >
                <option value="구인 (업체 모집)">구인 (업체 모집)</option>
                <option value="구직 (기술인 지원)">구직 (기술인 지원)</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">공단 지역 *</label>
              <select
                value={complexRegion}
                onChange={(e) => setComplexRegion(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              >
                {INDUSTRIAL_COMPLEX_REGIONS.map((region) => (
                  <option key={region} value={region}>
                    {region}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">가공·제조 직종 *</label>
              <select
                value={jobCategory}
                onChange={(e) => setJobCategory(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              >
                {JOB_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                {postType === '구인 (업체 모집)' ? '업체명 *' : '지원자 호칭 *'}
              </label>
              <input
                type="text"
                value={companyOrAuthorName}
                onChange={(e) => setCompanyOrAuthorName(e.target.value.slice(0, 100))}
                placeholder={
                  postType === '구인 (업체 모집)' ? '예: 아이큐테크' : '예: 김OO (CNC 8년차)'
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">연락처 *</label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value.slice(0, 30))}
                placeholder="예: 031-431-0000 또는 010-1234-5678"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                required
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">공고 제목 *</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value.slice(0, 120))}
              placeholder="예: [시화공단] 범용선반·밀링 경력직 정규직 모집 (기숙사 지원)"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              required
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                급여 / 희망급여 *
              </label>
              <input
                type="text"
                value={salaryText}
                onChange={(e) => setSalaryText(e.target.value.slice(0, 80))}
                placeholder="예: 월 360~420만원 / 면접 후 협의"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">경력 요건</label>
              <input
                type="text"
                value={experienceLevel}
                onChange={(e) => setExperienceLevel(e.target.value.slice(0, 60))}
                placeholder="예: 경력 3년 이상 / 초보 가능"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">근무 형태</label>
              <input
                type="text"
                value={workType}
                onChange={(e) => setWorkType(e.target.value.slice(0, 60))}
                placeholder="예: 주간 주5일 / 주야2교대"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">상세 내용 *</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value.slice(0, 1500))}
              rows={4}
              placeholder="사용 설비(화낙/마작/두산 등), 담당 업무, 복리후생, 기숙사·통근버스 여부 등을 자유롭게 적어주세요."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm leading-relaxed text-slate-900 focus:border-blue-600 focus:outline-none"
              required
            />
          </div>

          {/* Optional Photo Upload */}
          <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-xs font-bold text-slate-800">
                  현장·설비·작업장 사진 첨부 (선택)
                </div>
                <p className="text-[11px] text-slate-500">
                  공장 내부, 보유 장비, 기숙사·식당, 작업 포트폴리오 사진 1장을 첨부할 수 있습니다.
                </p>
              </div>
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-blue-200 bg-white px-3 py-1.5 text-xs font-bold text-blue-700 hover:bg-blue-50">
                <Camera className="h-3.5 w-3.5" />
                <span>{photoUploading ? '압축 중...' : imageUrl ? '사진 변경' : '사진 선택'}</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => void handlePhotoSelect(e)}
                  disabled={photoUploading}
                  className="sr-only"
                />
              </label>
            </div>
            {imageUrl && isSafeImageSrc(imageUrl) && (
              <div className="relative inline-block overflow-hidden rounded-xl border border-slate-200 bg-white">
                <img
                  src={imageUrl}
                  alt="첨부 사진 미리보기"
                  referrerPolicy="no-referrer"
                  className="h-36 w-60 object-cover"
                />
                <button
                  type="button"
                  onClick={() => setImageUrl('')}
                  className="absolute right-1.5 top-1.5 rounded-full bg-slate-900/75 p-1 text-white hover:bg-slate-900"
                  aria-label="첨부 사진 삭제"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>

          {errorMsg && (
            <p className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">{errorMsg}</p>
          )}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              취소
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-blue-600 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
            >
              {submitting ? '등록 중...' : '무료로 공고 등록'}
            </button>
          </div>
        </form>
      )}

      {/* Collapsed Filter Bar: Frequent Chips Always Visible + Single "필터" Toggle */}
      <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            {(['전체', '구인 (업체 모집)', '구직 (기술인 지원)'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setFilterType(t)}
                className={`min-h-[38px] rounded-xl px-3.5 py-1.5 text-[13px] font-bold transition ${
                  filterType === t
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-800 hover:bg-slate-200'
                }`}
              >
                {t === '구인 (업체 모집)' ? '구인' : t === '구직 (기술인 지원)' ? '구직' : '전체'}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setShowDetailedFilters((v) => !v)}
            className={`min-h-[38px] px-3.5 py-1.5 rounded-xl border text-[13px] font-bold inline-flex items-center gap-1.5 transition-colors ${
              showDetailedFilters ||
              filterRegion !== '전체 공단' ||
              filterCategory !== '전체 직종' ||
              searchText.trim() !== ''
                ? 'bg-blue-50 border-blue-400 text-blue-900'
                : 'bg-white border-slate-300 text-slate-800 hover:bg-slate-50'
            }`}
          >
            <SlidersHorizontal className="w-4 h-4 shrink-0" />
            필터
            {(filterRegion !== '전체 공단' ||
              filterCategory !== '전체 직종' ||
              searchText.trim() !== '') && (
              <span className="px-1.5 py-0.5 rounded bg-blue-700 text-white text-[11px] font-mono-num">
                {[
                  filterRegion !== '전체 공단',
                  filterCategory !== '전체 직종',
                  searchText.trim() !== '',
                ].filter(Boolean).length}
              </span>
            )}
          </button>
        </div>

        {/* Frequent Region & Machining Trade Quick Chips */}
        <div className="space-y-2 pt-2.5 border-t border-slate-100">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[13px] font-bold text-slate-700 mr-1">자주 찾는 조건 · 지역:</span>
            {INDUSTRIAL_COMPLEX_REGIONS.slice(0, 4).map((region) => (
              <button
                key={region}
                type="button"
                onClick={() => setFilterRegion((prev) => (prev === region ? '전체 공단' : region))}
                className={`min-h-[36px] px-2.5 py-1 rounded-lg text-[13px] font-semibold border transition-colors ${
                  filterRegion === region
                    ? 'bg-blue-700 border-blue-700 text-white'
                    : 'bg-white border-slate-300 text-slate-800 hover:bg-slate-50'
                }`}
              >
                {region.split(' ')[0]}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[13px] font-bold text-slate-700 mr-1">가공업 직종:</span>
            {(
              [
                'CNC 가공',
                '밀링 가공',
                '선반 가공',
                '용접',
                '절곡·판금',
                '레이저·워터젯',
                '용접·제관',
                '연마·방전·와이어',
                '프레스·금형',
                '열처리·도금',
                '기계제작·조립',
              ] as const
            ).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setFilterCategory((prev) => (prev === cat ? '전체 직종' : cat))}
                className={`min-h-[36px] px-2.5 py-1 rounded-lg text-[13px] font-semibold border transition-colors ${
                  filterCategory === cat
                    ? 'bg-slate-900 border-slate-900 text-white'
                    : 'bg-slate-50 border-slate-300 text-slate-800 hover:bg-slate-100'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* Collapsible Detailed Filter Panel */}
        {showDetailedFilters && (
          <div className="space-y-3 pt-3 border-t border-slate-200">
            <div className="grid gap-2.5 sm:grid-cols-3">
              <select
                value={filterRegion}
                onChange={(e) => setFilterRegion(e.target.value)}
                className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              >
                <option value="전체 공단">전국 공단 전체</option>
                {INDUSTRIAL_COMPLEX_REGIONS.map((region) => (
                  <option key={region} value={region}>
                    {region}
                  </option>
                ))}
              </select>

              <select
                value={filterCategory}
                onChange={(e) => setFilterCategory(e.target.value)}
                className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              >
                <option value="전체 직종">가공·제조 직종 전체</option>
                {JOB_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>

              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                <input
                  type="text"
                  value={searchText}
                  onChange={(e) => setSearchText(e.target.value)}
                  placeholder="업체명, 설비, 직종 검색"
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-500 focus:border-blue-600 focus:outline-none"
                />
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="flex cursor-pointer items-center gap-2 text-[13px] font-semibold text-slate-700">
                <input
                  type="checkbox"
                  checked={openOnly}
                  onChange={(e) => setOpenOnly(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-400 text-blue-700"
                />
                진행 중 공고만 보기
              </label>
              <button
                type="button"
                onClick={() => {
                  setFilterType('전체');
                  setFilterRegion('전체 공단');
                  setFilterCategory('전체 직종');
                  setSearchText('');
                  setOpenOnly(true);
                }}
                className="text-[13px] font-semibold text-slate-700 underline underline-offset-2 hover:text-slate-950"
              >
                조건 초기화
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Postings List */}
      <div className="grid gap-4 md:grid-cols-2">
        {filteredPostings.length === 0 ? (
          <div className="col-span-full rounded-2xl border border-dashed border-slate-300 bg-white py-6 px-5 text-center space-y-3">
            <p className="text-[15px] font-bold text-slate-900">
              등록된 구인·구직 글이 아직 없습니다
            </p>
            <p className="text-[13px] text-slate-600">
              CNC·선반·밀링·용접 기술인 모집이나 구직 글을 무료로 바로 올려보세요.
            </p>
            <button
              type="button"
              onClick={handleOpenForm}
              className="min-h-[44px] px-5 py-2.5 text-sm font-bold bg-blue-700 text-white rounded-xl hover:bg-blue-800 inline-flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              첫 글 쓰기
            </button>
          </div>
        ) : (
          filteredPostings.map((job) => {
            const isOwner = !job.isSample && currentUser && job.ownerId === currentUser.uid;
            const canManage = isOwner || (!job.isSample && isAdmin);
            const isHiring = job.postType === '구인 (업체 모집)';
            const canMessage = !job.isSample && (!currentUser || job.ownerId !== currentUser.uid);

            const isBuddy = !job.isSample && buddyFriendUids.includes(job.ownerId);
            const hasPhoto = Boolean(job.imageUrl && isSafeImageSrc(job.imageUrl));

            return (
              <article
                key={job.id}
                className={`flex flex-col justify-between rounded-2xl border bg-white p-5 transition ${
                  job.status === 'closed'
                    ? 'border-slate-200 opacity-75'
                    : 'border-slate-200 hover:border-blue-400'
                }`}
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-md text-[13px] font-bold border ${
                          isHiring
                            ? 'bg-blue-50 border-blue-300 text-blue-900'
                            : 'bg-emerald-50 border-emerald-300 text-emerald-900'
                        }`}
                      >
                        {isHiring ? '구인' : '구직'}
                      </span>
                      <span className="text-[13px] font-bold text-slate-800">{job.jobCategory}</span>
                    </div>
                    <span
                      className={`inline-flex items-center px-2.5 py-0.5 rounded-md text-[13px] font-bold border ${
                        job.status === 'open'
                          ? 'bg-emerald-100 border-emerald-300 text-emerald-950'
                          : 'bg-slate-100 border-slate-300 text-slate-700'
                      }`}
                    >
                      {job.status === 'open' ? '상시채용 · 진행중' : '마감됨'}
                    </span>
                  </div>

                  {hasPhoto && (
                    <button
                      type="button"
                      onClick={() =>
                        setLightboxImage({
                          src: job.imageUrl!,
                          title: `${job.companyOrAuthorName} · ${job.title}`,
                        })
                      }
                      className="mt-3 block w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-100 aspect-[16/9] group relative"
                    >
                      <img
                        src={job.imageUrl}
                        alt={`${job.companyOrAuthorName} 첨부 사진`}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.02]"
                      />
                      <span className="absolute bottom-2 right-2 rounded-md bg-slate-950/80 px-2.5 py-0.5 text-[13px] font-semibold text-white">
                        사진 크게 보기
                      </span>
                    </button>
                  )}

                  <h3 className="mt-3 text-base sm:text-[17px] font-bold text-slate-950 leading-snug">
                    {job.title}
                  </h3>
                  <div className="mt-1 text-sm font-bold text-slate-800">
                    {job.companyOrAuthorName}
                  </div>

                  <dl className="mt-3 grid grid-cols-1 gap-1.5 rounded-xl bg-slate-50 p-3.5 text-[13px] text-slate-800">
                    <div className="flex items-center gap-2">
                      <MapPin className="h-4 w-4 shrink-0 text-slate-600" />
                      <dt className="sr-only">공단</dt>
                      <dd className="font-semibold">{job.complexRegion}</dd>
                    </div>
                    <div className="flex items-center gap-2">
                      <Wrench className="h-4 w-4 shrink-0 text-slate-600" />
                      <dt className="sr-only">경력 및 급여</dt>
                      <dd className="font-mono-num font-bold text-blue-700">
                        {job.salaryText}{' '}
                        <span className="font-sans font-medium text-slate-600">
                          · {job.experienceLevel}
                        </span>
                      </dd>
                    </div>
                    <div className="flex items-center gap-2">
                      <Clock className="h-4 w-4 shrink-0 text-slate-600" />
                      <dt className="sr-only">근무형태</dt>
                      <dd>{job.workType}</dd>
                    </div>
                  </dl>

                  <p className="mt-3 whitespace-pre-wrap text-[14px] leading-relaxed text-slate-700">
                    {job.description}
                  </p>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {currentUser ? (
                      <a
                        href={`tel:${job.phone.replace(/[^0-9+]/g, '')}`}
                        className="flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                      >
                        <Phone className="h-3.5 w-3.5" />
                        <span className="font-mono-num">{job.phone}</span>
                      </a>
                    ) : (
                      <button
                        type="button"
                        onClick={onRequireAuth}
                        className="flex items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                      >
                        <Phone className="h-3.5 w-3.5 text-slate-500" />
                        <span>로그인 후 연락처 보기</span>
                      </button>
                    )}
                    {canMessage && (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            onMessagePoster({
                              ownerId: job.ownerId,
                              displayName: job.companyOrAuthorName,
                              contextId: `job_${job.id}`,
                              contextTitle: `[구인구직] ${job.companyOrAuthorName}`,
                            })
                          }
                          className="flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100"
                        >
                          <MessageSquare className="h-3.5 w-3.5" />
                          쪽지 보내기
                        </button>
                        {isBuddy ? (
                          <span className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-700">
                            <UserCheck className="h-3.5 w-3.5" />
                            친구
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() =>
                              void onAddBuddy({
                                friendUid: job.ownerId,
                                friendName: job.companyOrAuthorName,
                                companyName: job.companyOrAuthorName,
                                region: job.complexRegion,
                              })
                            }
                            className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            <UserPlus className="h-3.5 w-3.5" />
                            친구추가
                          </button>
                        )}
                      </>
                    )}
                  </div>

                  {canManage && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void onToggleStatus(job)}
                        className="flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {job.status === 'open' ? '마감 처리' : '다시 열기'}
                      </button>
                      <button
                        type="button"
                        onClick={() => void onDeletePosting(job.id)}
                        className="rounded-lg border border-red-200 p-1.5 text-red-600 hover:bg-red-50"
                        aria-label="공고 삭제"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </article>
            );
          })
        )}
      </div>

      {/* Photo Lightbox Modal */}
      {lightboxImage && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setLightboxImage(null)}
        >
          <div
            className="relative max-h-[90vh] max-w-3xl overflow-hidden rounded-2xl bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-2.5">
              <span className="truncate text-sm font-bold text-slate-900">
                {lightboxImage.title}
              </span>
              <button
                type="button"
                onClick={() => setLightboxImage(null)}
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                aria-label="닫기"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="bg-slate-950 flex items-center justify-center">
              <img
                src={lightboxImage.src}
                alt={lightboxImage.title}
                referrerPolicy="no-referrer"
                className="max-h-[78vh] w-auto object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
