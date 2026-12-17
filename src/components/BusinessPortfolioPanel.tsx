import React, { useMemo, useState } from 'react';
import {
  Camera,
  Eye,
  EyeOff,
  FileImage,
  FileSpreadsheet,
  Megaphone,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { Business, BusinessPost, BusinessPostType } from '../types/sihwa';
import { HorizontalScrollBar } from './HorizontalScrollBar';

const POST_PHOTO_PREFIX = 'sihwa_post_photo_v1_';

const POST_TYPES: BusinessPostType[] = [
  '작업 포트폴리오',
  '사업장 홍보',
  '설비·재고 안내',
  '할인·이벤트',
];

function compressPortfolioImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxWidth = 900;
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('이미지 처리에 실패했습니다.'));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.74));
      };
      img.onerror = () => reject(new Error('올바른 이미지 파일이 아닙니다.'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('파일을 읽을 수 없습니다.'));
    reader.readAsDataURL(file);
  });
}

function buildPhotoKey(fileName: string): string {
  const token = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  const cleanName = fileName.replace(/[^a-zA-Z0-9가-힣._\-]/g, '_').slice(0, 90);
  return `${token}__${cleanName || 'photo.jpg'}`.slice(0, 120);
}

function displayPhotoName(storedKey: string): string {
  const sep = storedKey.indexOf('__');
  return sep >= 0 ? storedKey.slice(sep + 2) : storedKey;
}

export function getCachedPostPhoto(businessId: string, photoKey: string): string | null {
  if (!photoKey) return null;
  try {
    return localStorage.getItem(`${POST_PHOTO_PREFIX}${businessId}_${photoKey}`);
  } catch {
    return null;
  }
}

interface PhotoDraftItem {
  key: string;
  previewUrl: string | null;
}

interface BusinessPortfolioPanelProps {
  selectedBusiness: Business;
  posts: BusinessPost[];
  currentUserId: string | null;
  onSavePost: (
    payload: Omit<BusinessPost, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
    editId?: string
  ) => Promise<void>;
  onDeletePost: (postId: string) => Promise<void>;
  onInquireFromPost: (post: BusinessPost) => void;
  onRequireSignIn: () => void;
}

export const BusinessPortfolioPanel: React.FC<BusinessPortfolioPanelProps> = ({
  selectedBusiness,
  posts,
  currentUserId,
  onSavePost,
  onDeletePost,
  onInquireFromPost,
  onRequireSignIn,
}) => {
  const isOwner = Boolean(
    currentUserId && selectedBusiness.ownerId === currentUserId && !selectedBusiness.isSample
  );

  const [searchTerm, setSearchTerm] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('전체');
  const [showComposer, setShowComposer] = useState<boolean>(isOwner && posts.length === 0);
  const [editingPost, setEditingPost] = useState<BusinessPost | null>(null);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [lightboxPhoto, setLightboxPhoto] = useState<{ url: string; label: string } | null>(null);

  // Composer Form State
  const [postType, setPostType] = useState<BusinessPostType>('작업 포트폴리오');
  const [title, setTitle] = useState('');
  const [workSpec, setWorkSpec] = useState('');
  const [content, setContent] = useState('');
  const [photoDrafts, setPhotoDrafts] = useState<PhotoDraftItem[]>([]);
  const [status, setStatus] = useState<'active' | 'hidden'>('active');

  const resetForm = () => {
    setEditingPost(null);
    setPostType('작업 포트폴리오');
    setTitle('');
    setWorkSpec('');
    setContent('');
    setPhotoDrafts([]);
    setStatus('active');
    setFormError(null);
  };

  const openCreateForm = () => {
    if (!currentUserId) {
      onRequireSignIn();
      return;
    }
    resetForm();
    setShowComposer(true);
    setFeedback(null);
  };

  const openEditForm = (post: BusinessPost) => {
    setEditingPost(post);
    setPostType(post.postType);
    setTitle(post.title);
    setWorkSpec(post.workSpec || '');
    setContent(post.content);
    setPhotoDrafts(
      (post.photoNames || []).slice(0, 4).map((key) => ({
        key,
        previewUrl: getCachedPostPhoto(selectedBusiness.id, key),
      }))
    );
    setStatus(post.status);
    setFormError(null);
    setFeedback(null);
    setShowComposer(true);
  };

  const handlePhotosChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    const remaining = 4 - photoDrafts.length;
    if (remaining <= 0) {
      setFormError('사진은 게시글당 최대 4장까지 첨부할 수 있습니다.');
      return;
    }

    const targets = files.slice(0, remaining);
    setFormError(null);

    try {
      const processed = await Promise.all(
        targets.map(async (file) => {
          const previewUrl = await compressPortfolioImage(file);
          return {
            key: buildPhotoKey(file.name),
            previewUrl,
          };
        })
      );
      setPhotoDrafts((prev) => [...prev, ...processed].slice(0, 4));
    } catch (err) {
      setFormError(err instanceof Error ? err.message : '이미지 처리 중 오류가 발생했습니다.');
    } finally {
      e.target.value = '';
    }
  };

  const removeDraftPhoto = (idx: number) => {
    setPhotoDrafts((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUserId) {
      onRequireSignIn();
      return;
    }
    if (!isOwner) {
      setFormError('해당 사업장을 등록한 대표자 본인만 포트폴리오 및 홍보글을 작성할 수 있습니다.');
      return;
    }
    if (!title.trim() || !content.trim()) {
      setFormError('제목과 본문 내용을 모두 입력해 주세요.');
      return;
    }

    setSaving(true);
    setFormError(null);
    setFeedback(null);

    try {
      for (const item of photoDrafts) {
        if (item.previewUrl) {
          try {
            localStorage.setItem(
              `${POST_PHOTO_PREFIX}${selectedBusiness.id}_${item.key}`,
              item.previewUrl
            );
          } catch {
            // ignore localStorage quota errors
          }
        }
      }

      const trimmedTitle = title.trim().slice(0, 120);
      await onSavePost(
        {
          businessId: selectedBusiness.id,
          businessName: selectedBusiness.name.slice(0, 100),
          postType,
          title: trimmedTitle,
          content: content.trim().slice(0, 1500),
          workSpec: workSpec.trim().slice(0, 120),
          photoNames: photoDrafts.map((p) => p.key).slice(0, 4),
          status,
        },
        editingPost?.id
      );

      setFeedback(
        editingPost
          ? `'${trimmedTitle}' 게시글이 수정되었습니다.`
          : `'${trimmedTitle}' 포트폴리오·홍보글이 등록되었습니다.`
      );
      resetForm();
      setShowComposer(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : '게시글 저장 중 오류가 발생했습니다.');
    } finally {
      setSaving(false);
    }
  };

  const visiblePosts = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return posts.filter((p) => {
      if (!isOwner && p.status !== 'active') return false;
      if (typeFilter !== '전체' && p.postType !== typeFilter) return false;
      if (!q) return true;
      const haystack = [p.title, p.content, p.postType, p.workSpec || ''].join(' ').toLowerCase();
      return haystack.includes(q);
    });
  }, [posts, isOwner, typeFilter, searchTerm]);

  return (
    <div className="space-y-5">
      {/* Header & Filter Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-lg font-bold text-slate-900">
              '{selectedBusiness.name}' 작업 포트폴리오 · 홍보 게시판
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {isOwner
                ? '현장 작업 사진, 가공·시공 포트폴리오, 설비 소개 및 사업장 홍보글을 자유롭게 올려 거래처에 실력을 보여주세요.'
                : '사업장이 직접 올린 현장 작업 사진과 홍보 소식을 확인하고 바로 견적이나 상담을 문의할 수 있습니다.'}
            </p>
          </div>

          {isOwner && (
            <button
              type="button"
              onClick={() => (showComposer ? setShowComposer(false) : openCreateForm())}
              className="px-4 py-2 text-xs font-semibold bg-blue-700 text-white rounded-lg hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5"
            >
              {showComposer ? (
                <>
                  <X className="w-3.5 h-3.5" />
                  작성창 닫기
                </>
              ) : (
                <>
                  <Plus className="w-3.5 h-3.5" />
                  포트폴리오·홍보글 쓰기
                </>
              )}
            </button>
          )}
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-3 pt-2 border-t border-slate-100">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="포트폴리오 제목, 작업 내용, 설비·키워드 검색..."
              className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white"
            />
          </div>
          <div className="min-w-0 sm:max-w-[360px] sm:shrink-0">
            <HorizontalScrollBar ariaLabel="포트폴리오 분류 필터" contentClassName="gap-1.5">
              {['전체', ...POST_TYPES].map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTypeFilter(t)}
                  className={`px-3 py-1.5 min-h-[34px] text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                    typeFilter === t
                      ? 'bg-slate-950 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {t}
                </button>
              ))}
            </HorizontalScrollBar>
          </div>
        </div>
      </div>

      {feedback && (
        <div className="p-3.5 bg-blue-50 border border-blue-200 rounded-xl text-xs font-medium text-blue-900">
          {feedback}
        </div>
      )}

      {/* Owner Composer Form (Photos + Text) */}
      {isOwner && showComposer && (
        <form
          onSubmit={handleSubmit}
          className="bg-white border border-slate-300 rounded-xl p-6 space-y-4"
        >
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h4 className="text-base font-bold text-slate-900">
                {editingPost ? '포트폴리오 · 홍보글 수정' : '작업 포트폴리오 · 사업장 홍보글 올리기'}
              </h4>
              <p className="text-xs text-slate-500 mt-0.5">
                사진(최대 4장)과 함께 작업 사례, 설비 사진, 사업장 강점을 자유롭게 작성하세요.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                resetForm();
                setShowComposer(false);
              }}
              className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                게시글 분류 *
              </label>
              <select
                value={postType}
                onChange={(e) => setPostType(e.target.value as BusinessPostType)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                {POST_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                제목 *
              </label>
              <input
                type="text"
                required
                maxLength={120}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="예: SUS304 정밀 샤프트 CNC 선반 가공 납품 완료 / 매장 당일 방문 수령 안내"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              핵심 작업 사양 · 홍보 포인트 (선택)
            </label>
            <input
              type="text"
              maxLength={120}
              value={workSpec}
              onChange={(e) => setWorkSpec(e.target.value)}
              placeholder="예: 공차 ±0.01mm · 소량/긴급 가공 가능 · 시화유통상가 당일 출고"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              포트폴리오 / 홍보 글 내용 *
            </label>
            <textarea
              rows={5}
              required
              maxLength={1500}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="작업 공정, 납품 실적, 보유 설비 특장점, 취급 브랜드 및 방문 상담 안내 등 사업장을 알리는 내용을 자유롭게 작성해 주세요."
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 leading-relaxed"
            />
            <div className="text-right text-[11px] text-slate-400 font-mono-num mt-1">
              {content.length} / 1,500자
            </div>
          </div>

          {/* Multi-photo upload box */}
          <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-xs font-semibold text-slate-800 flex items-center gap-1.5">
                  <Camera className="w-4 h-4 text-blue-700" />
                  현장 · 작업 사진 올리기 (최대 4장, 선택)
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  가공 완료품, 매장 전경, 보유 설비 사진을 올려 홍보 효과를 높여보세요.
                </p>
              </div>
              <label
                className={`px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer flex items-center gap-1.5 ${
                  photoDrafts.length >= 4 ? 'opacity-50 pointer-events-none' : ''
                }`}
              >
                <Upload className="w-3.5 h-3.5" />
                사진 추가 ({photoDrafts.length}/4)
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  disabled={photoDrafts.length >= 4}
                  onChange={(e) => void handlePhotosChange(e)}
                  className="hidden"
                />
              </label>
            </div>

            {photoDrafts.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {photoDrafts.map((item, idx) => (
                  <div
                    key={item.key}
                    className="relative bg-white border border-slate-200 rounded-lg overflow-hidden"
                  >
                    {item.previewUrl ? (
                      <img
                        src={item.previewUrl}
                        alt={displayPhotoName(item.key)}
                        className="w-full h-24 object-cover"
                      />
                    ) : (
                      <div className="w-full h-24 bg-slate-100 flex flex-col items-center justify-center p-2 text-slate-500">
                        <FileImage className="w-5 h-5 mb-1" />
                        <span className="text-[11px] truncate max-w-full">
                          {displayPhotoName(item.key)}
                        </span>
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => removeDraftPhoto(idx)}
                      aria-label="사진 제거"
                      className="absolute top-1.5 right-1.5 p-1 bg-slate-900/75 text-white rounded-md hover:bg-slate-900"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <label className="flex items-center gap-2 text-xs text-slate-700 pt-1 cursor-pointer">
              <input
                type="checkbox"
                checked={status === 'active'}
                onChange={(e) => setStatus(e.target.checked ? 'active' : 'hidden')}
                className="w-3.5 h-3.5 rounded border-slate-300 text-blue-700"
              />
              <span>사업장 홍보 게시판에 즉시 공개 노출 (해제 시 비공개 보관)</span>
            </label>
          </div>

          {formError && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
              {formError}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => {
                resetForm();
                setShowComposer(false);
              }}
              className="px-4 py-2 text-xs font-semibold text-slate-600 border border-slate-200 rounded-lg hover:bg-slate-50"
            >
              취소
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 text-xs font-semibold bg-blue-700 text-white rounded-lg hover:bg-blue-800 disabled:opacity-50"
            >
              {saving
                ? '저장 중...'
                : editingPost
                ? '게시글 수정 완료'
                : '포트폴리오·홍보글 올리기'}
            </button>
          </div>
        </form>
      )}

      {/* Portfolio & Promotional Feed */}
      {visiblePosts.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3">
          <Megaphone className="w-9 h-9 text-slate-400 mx-auto" />
          <div className="space-y-1">
            <p className="text-sm font-bold text-slate-900">
              {posts.length === 0
                ? '아직 등록된 작업 포트폴리오 · 홍보글이 없습니다'
                : '검색 조건에 맞는 게시글이 없습니다'}
            </p>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              {isOwner
                ? '작업 완료 사진, 설비 사진, 사업장 소개 글을 올려 방문하는 거래처에게 신뢰감을 주세요.'
                : '등록된 글이 없더라도 견적서 보내기 또는 전화연결로 바로 작업 가능 여부와 단가를 문의할 수 있습니다.'}
            </p>
          </div>
          {isOwner && !showComposer && (
            <button
              type="button"
              onClick={openCreateForm}
              className="px-4 py-2 text-xs font-semibold bg-blue-700 text-white rounded-lg hover:bg-blue-800 inline-flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              첫 포트폴리오·홍보글 올리기
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {visiblePosts.map((post) => {
            const photoKeys = post.photoNames || [];

            return (
              <article
                key={post.id}
                className={`bg-white border rounded-xl p-5 space-y-4 ${
                  post.status === 'hidden' ? 'border-slate-300 bg-slate-50/70' : 'border-slate-200'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
                      <span className="font-semibold text-blue-700">{post.postType}</span>
                      {post.workSpec && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-slate-700 font-medium">{post.workSpec}</span>
                        </>
                      )}
                      {photoKeys.length > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono-num">사진 {photoKeys.length}장</span>
                        </>
                      )}
                      {post.status === 'hidden' && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-slate-600 inline-flex items-center gap-0.5">
                            <EyeOff className="w-3 h-3" />
                            비공개
                          </span>
                        </>
                      )}
                    </div>
                    <h4 className="text-lg font-bold text-slate-900">{post.title}</h4>
                  </div>

                  {isOwner && (
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          void onSavePost(
                            {
                              businessId: post.businessId,
                              businessName: post.businessName,
                              postType: post.postType,
                              title: post.title,
                              content: post.content,
                              workSpec: post.workSpec || '',
                              photoNames: post.photoNames || [],
                              status: post.status === 'active' ? 'hidden' : 'active',
                            },
                            post.id
                          )
                        }
                        title={post.status === 'active' ? '비공개 전환' : '공개 전환'}
                        className="p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:text-slate-900 hover:bg-slate-50"
                      >
                        {post.status === 'active' ? (
                          <Eye className="w-3.5 h-3.5" />
                        ) : (
                          <EyeOff className="w-3.5 h-3.5" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditForm(post)}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-1"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        수정
                      </button>
                      <button
                        type="button"
                        onClick={() => void onDeletePost(post.id)}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-600 hover:text-red-600 hover:bg-red-50 flex items-center gap-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        삭제
                      </button>
                    </div>
                  )}
                </div>

                {/* Photo Gallery */}
                {photoKeys.length > 0 && (
                  <div
                    className={`grid gap-3 ${
                      photoKeys.length === 1
                        ? 'grid-cols-1 sm:grid-cols-2'
                        : photoKeys.length === 2
                        ? 'grid-cols-2'
                        : 'grid-cols-2 sm:grid-cols-4'
                    }`}
                  >
                    {photoKeys.map((key) => {
                      const cachedUrl = getCachedPostPhoto(selectedBusiness.id, key);
                      const cleanLabel = displayPhotoName(key);
                      return cachedUrl ? (
                        <button
                          key={key}
                          type="button"
                          onClick={() => setLightboxPhoto({ url: cachedUrl, label: cleanLabel })}
                          className="group relative rounded-lg overflow-hidden border border-slate-200 bg-slate-100 text-left focus-visible:outline-2 focus-visible:outline-blue-600"
                        >
                          <img
                            src={cachedUrl}
                            alt={cleanLabel}
                            referrerPolicy="no-referrer"
                            className="w-full h-44 object-cover group-hover:scale-[1.02] transition-transform"
                          />
                        </button>
                      ) : (
                        <div
                          key={key}
                          className="h-32 rounded-lg border border-slate-200 bg-slate-50 flex flex-col items-center justify-center p-3 text-center text-slate-500"
                        >
                          <FileImage className="w-6 h-6 text-slate-400 mb-1.5" />
                          <span className="text-xs font-medium text-slate-700 truncate max-w-full">
                            {cleanLabel}
                          </span>
                          <span className="text-[11px] text-slate-400 mt-0.5">첨부 현장 사진</span>
                        </div>
                      );
                    })}
                  </div>
                )}

                <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                  {post.content}
                </p>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100">
                  <span className="text-xs text-slate-500">
                    작성 사업장: <strong className="text-slate-700">{post.businessName}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => onInquireFromPost(post)}
                    className="px-3.5 py-1.5 text-xs font-semibold bg-slate-900 text-white rounded-lg hover:bg-slate-800 flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                    이 사례·홍보글로 견적 문의
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Photo Lightbox Modal */}
      {lightboxPhoto && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setLightboxPhoto(null)}
        >
          <div
            className="bg-white rounded-xl max-w-3xl w-full overflow-hidden border border-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100">
              <span className="text-xs font-semibold text-slate-800 truncate">
                {lightboxPhoto.label}
              </span>
              <button
                type="button"
                onClick={() => setLightboxPhoto(null)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="bg-slate-900 flex items-center justify-center max-h-[75vh]">
              <img
                src={lightboxPhoto.url}
                alt={lightboxPhoto.label}
                referrerPolicy="no-referrer"
                className="max-h-[75vh] w-auto object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
