import React, { useMemo, useState } from 'react';
import {
  Flame,
  MessageCircle,
  Plus,
  Search,
  Send,
  ThumbsUp,
  Trash2,
  Upload,
  Wrench,
  X,
} from 'lucide-react';
import {
  GOINDOL_CATEGORIES,
  type GoindolCategory,
  type GoindolComment,
  type GoindolPost,
} from '../types/sihwa';
import { compressImageFileToDataUrl, isSafeImageSrc } from '../utils/imageUpload';

interface GoindolBoardSectionProps {
  posts: GoindolPost[];
  comments: GoindolComment[];
  currentUserId: string | null;
  currentUserName: string;
  userCompanyName: string;
  onCreatePost: (
    payload: Omit<GoindolPost, 'id' | 'ownerId' | 'likeCount' | 'status' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onDeletePost: (postId: string) => Promise<void>;
  onLikePost: (post: GoindolPost) => Promise<void>;
  onCreateComment: (
    payload: Omit<GoindolComment, 'id' | 'ownerId' | 'status' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onDeleteComment: (commentId: string) => Promise<void>;
  onRequireSignIn: () => void;
}

const CATEGORY_HINTS: Record<GoindolCategory, string> = {
  '레이저 고인물': '파이버·CO2 출력 조건, 절단면 버(Burr) 제어, 네스팅 노하우',
  '선반 고인물': '범용·CNC 선반 인서트 선정, 나사 가공, 진동·치수 공차 팁',
  'CNC 고인물': '머시닝센터 3·5축 CAM 툴패스, G코드 매크로, 치공구 세팅',
  '용접 고인물': 'TIG·CO2·알곤·SUS 변형 방지, 비드 품질, 특수재질 용접',
  '밀링 고인물': '범용·NC 밀링 직각도, 페이스커터 이송 속도, 바이스 셋업',
  '기계제작 고인물': '자동화 설비 설계, 조립 공차, 전장·유압·공압 트러블슈팅',
};

function formatPostTime(createdAt: unknown): string {
  const sec = (createdAt as { seconds?: number } | undefined)?.seconds;
  if (!sec) return '방금 전';
  return new Date(sec * 1000).toLocaleDateString('ko-KR', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const GoindolBoardSection: React.FC<GoindolBoardSectionProps> = ({
  posts,
  comments,
  currentUserId,
  currentUserName,
  userCompanyName,
  onCreatePost,
  onDeletePost,
  onLikePost,
  onCreateComment,
  onDeleteComment,
  onRequireSignIn,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<'전체' | GoindolCategory>('전체');
  const [keyword, setKeyword] = useState('');
  const [showComposer, setShowComposer] = useState(false);
  const [openCommentsId, setOpenCommentsId] = useState<string | null>(null);
  const [commentInputs, setCommentInputs] = useState<Record<string, string>>({});
  const [likedIds, setLikedIds] = useState<Record<string, boolean>>({});
  const [feedback, setFeedback] = useState<string | null>(null);

  // Composer state
  const [category, setCategory] = useState<GoindolCategory>('레이저 고인물');
  const [title, setTitle] = useState('');
  const [specTag, setSpecTag] = useState('');
  const [content, setContent] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  const categoryCounts = useMemo(() => {
    const map: Record<string, number> = { 전체: posts.length };
    for (const cat of GOINDOL_CATEGORIES) map[cat] = 0;
    for (const p of posts) {
      map[p.category] = (map[p.category] || 0) + 1;
    }
    return map;
  }, [posts]);

  const filteredPosts = useMemo(() => {
    const q = keyword.trim().toLowerCase();
    return posts.filter((p) => {
      if (selectedCategory !== '전체' && p.category !== selectedCategory) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.content.toLowerCase().includes(q) ||
        p.authorName.toLowerCase().includes(q) ||
        (p.specTag || '').toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
      );
    });
  }, [posts, selectedCategory, keyword]);

  const commentsByPost = useMemo(() => {
    const map = new Map<string, GoindolComment[]>();
    for (const c of comments) {
      const list = map.get(c.postId) || [];
      list.push(c);
      map.set(c.postId, list);
    }
    return map;
  }, [comments]);

  const handleSubmitPost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUserId) {
      onRequireSignIn();
      return;
    }
    if (!title.trim() || !content.trim()) {
      setFeedback('제목과 현장 노하우/질문 내용을 모두 입력해 주세요.');
      return;
    }
    setSaving(true);
    setFeedback(null);
    try {
      await onCreatePost({
        authorName: (currentUserName || '현장 기술인').slice(0, 80),
        authorCompany: (userCompanyName || '').slice(0, 100),
        category,
        title: title.trim().slice(0, 120),
        content: content.trim().slice(0, 2000),
        specTag: specTag.trim().slice(0, 100),
        imageUrl: imageUrl || undefined,
      });
      setTitle('');
      setSpecTag('');
      setContent('');
      setImageUrl('');
      setShowComposer(false);
      setSelectedCategory(category);
      setFeedback(`'${category}' 게시판에 글이 등록되었습니다.`);
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : '게시글 등록 중 오류가 발생했습니다.');
    } finally {
      setSaving(false);
    }
  };

  const handleSubmitComment = async (postId: string) => {
    if (!currentUserId) {
      onRequireSignIn();
      return;
    }
    const text = (commentInputs[postId] || '').trim();
    if (!text) return;
    try {
      await onCreateComment({
        postId,
        authorName: (userCompanyName
          ? `${currentUserName || '기술인'} (${userCompanyName})`
          : currentUserName || '현장 기술인'
        ).slice(0, 80),
        content: text.slice(0, 500),
      });
      setCommentInputs((prev) => ({ ...prev, [postId]: '' }));
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : '댓글 등록 중 오류가 발생했습니다.');
    }
  };

  const handleLike = async (post: GoindolPost) => {
    if (!currentUserId) {
      onRequireSignIn();
      return;
    }
    if (likedIds[post.id]) return;
    setLikedIds((prev) => ({ ...prev, [post.id]: true }));
    try {
      await onLikePost(post);
    } catch {
      setLikedIds((prev) => ({ ...prev, [post.id]: false }));
    }
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="bg-white border border-slate-200/80 shadow-[0_1px_4px_rgba(15,23,42,0.05)] rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-700">
              <Flame className="w-4 h-4 text-amber-500" />
              현장 장인·기술인 전용 커뮤니티
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-slate-950 mt-0.5 tracking-tight">
              고인돌 게시판
            </h2>
            <p className="text-xs text-slate-600 mt-1 break-keep">
              레이저·선반·CNC·용접·밀링·기계제작 각 분야 현업 고인물들이 가공 조건, 트러블슈팅, 제작 노하우를 나누는 공간입니다.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              if (!currentUserId) {
                onRequireSignIn();
                return;
              }
              if (selectedCategory !== '전체') setCategory(selectedCategory);
              setShowComposer((v) => !v);
            }}
            className="px-4 py-2.5 min-h-[42px] text-xs font-bold bg-blue-700 text-white rounded-xl hover:bg-blue-800 inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
          >
            {showComposer ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            {showComposer ? '글쓰기 닫기' : '고인돌 글쓰기'}
          </button>
        </div>

        {/* 6 Exact Goindol Categories (Hide 0건) */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2 pt-2 border-t border-slate-100">
          <button
            type="button"
            onClick={() => setSelectedCategory('전체')}
            className={`px-3 py-2.5 rounded-xl text-[13px] font-bold text-left transition-colors border ${
              selectedCategory === '전체'
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-slate-50 text-slate-800 border-slate-300 hover:bg-slate-100'
            }`}
          >
            <div>전체 고인물</div>
            {(categoryCounts['전체'] || 0) > 0 && (
              <div className="text-[13px] font-mono-num opacity-85 mt-0.5">
                {categoryCounts['전체']}건
              </div>
            )}
          </button>

          {GOINDOL_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`px-3 py-2.5 rounded-xl text-[13px] font-bold text-left transition-colors border ${
                selectedCategory === cat
                  ? 'bg-blue-700 text-white border-blue-700'
                  : 'bg-white text-slate-800 border-slate-300 hover:border-blue-400 hover:bg-blue-50/40'
              }`}
            >
              <div className="truncate">{cat}</div>
              {(categoryCounts[cat] || 0) > 0 && (
                <div className="text-[13px] font-mono-num opacity-85 mt-0.5">
                  {categoryCounts[cat]}건
                </div>
              )}
            </button>
          ))}
        </div>

        {selectedCategory !== '전체' && (
          <div className="text-xs text-slate-600 bg-slate-50 rounded-xl px-3.5 py-2.5 flex items-center gap-2">
            <Wrench className="w-4 h-4 text-blue-700 shrink-0" />
            <span>
              <strong className="text-slate-900">{selectedCategory}:</strong>{' '}
              {CATEGORY_HINTS[selectedCategory]}
            </span>
          </div>
        )}

        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            placeholder="가공 조건, 재질(SUS304·AL6061), 장비명, 질문 키워드 검색..."
            className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white"
          />
        </div>
      </div>

      {feedback && (
        <div className="p-3.5 bg-blue-50 border border-blue-200 rounded-xl text-xs font-semibold text-blue-900">
          {feedback}
        </div>
      )}

      {/* Composer */}
      {showComposer && (
        <form
          onSubmit={handleSubmitPost}
          className="bg-white border border-blue-200 shadow-sm rounded-2xl p-4 sm:p-6 space-y-4"
        >
          <div className="border-b border-slate-100 pb-3">
            <h3 className="text-base font-bold text-slate-950">고인돌 기술 공유 · 질문 작성</h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                게시판 선택 *
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as GoindolCategory)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white font-semibold"
              >
                {GOINDOL_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                장비 · 재질 · 가공조건 태그 (선택)
              </label>
              <input
                type="text"
                maxLength={100}
                value={specTag}
                onChange={(e) => setSpecTag(e.target.value)}
                placeholder="예: 파이버 6kW / SUS304 5T / 질소 절단"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">제목 *</label>
            <input
              type="text"
              required
              maxLength={120}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="예: SUS304 후판 절단 시 하부 드로스 잡는 노즐 높이 공유합니다"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">내용 *</label>
            <textarea
              required
              rows={4}
              maxLength={2000}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="현장에서 겪은 문제, 세팅 수치, 해결 방법 등을 자유롭게 작성해 주세요."
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
            <div className="flex items-center gap-3">
              <label className="px-3 py-2 text-xs font-semibold bg-slate-100 text-slate-800 rounded-lg hover:bg-slate-200 cursor-pointer inline-flex items-center gap-1.5">
                <Upload className="w-3.5 h-3.5" />
                {uploading ? '사진 처리 중...' : '현장 사진 첨부'}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    setUploading(true);
                    try {
                      const dataUrl = await compressImageFileToDataUrl(file);
                      setImageUrl(dataUrl);
                    } catch (err) {
                      setFeedback(err instanceof Error ? err.message : '사진 첨부 실패');
                    } finally {
                      setUploading(false);
                      e.target.value = '';
                    }
                  }}
                />
              </label>
              {imageUrl && (
                <span className="text-xs font-semibold text-emerald-700 inline-flex items-center gap-2">
                  사진 첨부됨
                  <button
                    type="button"
                    onClick={() => setImageUrl('')}
                    className="text-rose-600 hover:underline"
                  >
                    삭제
                  </button>
                </span>
              )}
            </div>

            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 text-xs font-bold bg-blue-700 text-white rounded-xl hover:bg-blue-800 disabled:opacity-50"
            >
              {saving ? '등록 중...' : '게시글 등록'}
            </button>
          </div>
        </form>
      )}

      {/* Post Feed */}
      {filteredPosts.length === 0 ? (
        <div className="bg-white border border-dashed border-slate-300 rounded-2xl py-6 px-5 text-center space-y-3">
          <Wrench className="w-7 h-7 text-slate-500 mx-auto" />
          <div className="text-[15px] font-bold text-slate-950">
            {selectedCategory === '전체'
              ? '아직 등록된 고인돌 게시글이 없습니다'
              : `'${selectedCategory}' 게시판의 첫 글을 작성해 보세요`}
          </div>
          <p className="text-[13px] text-slate-600 break-keep">
            현장 가공 노하우, 장비 세팅 질문, 제작 팁을 공유해 보세요.
          </p>
          <button
            type="button"
            onClick={() => {
              if (!currentUserId) {
                onRequireSignIn();
                return;
              }
              if (selectedCategory !== '전체') setCategory(selectedCategory);
              setShowComposer(true);
            }}
            className="min-h-[44px] px-5 py-2.5 text-sm font-bold bg-blue-700 text-white rounded-xl hover:bg-blue-800 inline-flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            첫 글 쓰기
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredPosts.map((post) => {
            const isOwner = Boolean(currentUserId && post.ownerId === currentUserId);
            const postComments = commentsByPost.get(post.id) || [];
            const isOpen = openCommentsId === post.id;

            return (
              <article
                key={post.id}
                className="bg-white border border-slate-200/90 shadow-[0_1px_4px_rgba(15,23,42,0.04)] rounded-2xl p-4 sm:p-5 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-[13px]">
                      <span className="font-bold text-blue-700">{post.category}</span>
                      {post.specTag && (
                        <>
                          <span className="text-slate-300">·</span>
                          <span className="text-slate-700 font-semibold">{post.specTag}</span>
                        </>
                      )}
                      <span className="text-slate-300">·</span>
                      <span className="text-slate-700 font-medium">
                        {post.authorName}
                        {post.authorCompany ? ` (${post.authorCompany})` : ''}
                      </span>
                      <span className="text-slate-600 font-mono-num">
                        {formatPostTime(post.createdAt)}
                      </span>
                    </div>
                    <h3 className="text-base sm:text-[17px] font-bold text-slate-950 mt-1 break-keep">
                      {post.title}
                    </h3>
                  </div>

                  {isOwner && (
                    <button
                      type="button"
                      onClick={() => void onDeletePost(post.id)}
                      className="p-1.5 text-slate-400 hover:text-rose-600 shrink-0"
                      aria-label="게시글 삭제"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>

                <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line break-keep">
                  {post.content}
                </p>

                {isSafeImageSrc(post.imageUrl) && (
                  <div className="rounded-xl overflow-hidden border border-slate-200 max-w-xl bg-slate-50">
                    <img
                      src={post.imageUrl}
                      alt={post.title}
                      className="w-full max-h-[340px] object-contain bg-slate-900/5"
                    />
                  </div>
                )}

                <div className="flex items-center gap-3 pt-2 border-t border-slate-100 text-xs">
                  <button
                    type="button"
                    onClick={() => void handleLike(post)}
                    className={`px-3 py-1.5 rounded-lg font-semibold inline-flex items-center gap-1.5 transition-colors ${
                      likedIds[post.id]
                        ? 'bg-blue-50 text-blue-700 border border-blue-200'
                        : 'bg-slate-50 text-slate-700 border border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <ThumbsUp className="w-3.5 h-3.5" />
                    고인물 추천 <span className="font-mono-num">{post.likeCount}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setOpenCommentsId(isOpen ? null : post.id)}
                    className="px-3 py-1.5 rounded-lg font-semibold bg-slate-50 text-slate-700 border border-slate-200 hover:bg-slate-100 inline-flex items-center gap-1.5"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    댓글 <span className="font-mono-num">{postComments.length}</span>
                  </button>
                </div>

                {isOpen && (
                  <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-3">
                    {postComments.length === 0 ? (
                      <div className="text-xs text-slate-500">첫 번째 기술 답변을 남겨보세요.</div>
                    ) : (
                      <div className="space-y-2">
                        {postComments.map((c) => (
                          <div
                            key={c.id}
                            className="bg-white border border-slate-200/80 rounded-lg p-2.5 flex items-start justify-between gap-2 text-xs"
                          >
                            <div className="min-w-0">
                              <div className="font-bold text-slate-900">
                                {c.authorName}{' '}
                                <span className="font-normal text-slate-400 font-mono-num ml-1">
                                  {formatPostTime(c.createdAt)}
                                </span>
                              </div>
                              <p className="text-slate-700 mt-1 break-keep whitespace-pre-line">
                                {c.content}
                              </p>
                            </div>
                            {currentUserId && c.ownerId === currentUserId && (
                              <button
                                type="button"
                                onClick={() => void onDeleteComment(c.id)}
                                className="p-1 text-slate-400 hover:text-rose-600 shrink-0"
                                aria-label="댓글 삭제"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        maxLength={500}
                        value={commentInputs[post.id] || ''}
                        onChange={(e) =>
                          setCommentInputs((prev) => ({ ...prev, [post.id]: e.target.value }))
                        }
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            void handleSubmitComment(post.id);
                          }
                        }}
                        placeholder={
                          currentUserId
                            ? '현장 경험이나 답변을 남겨주세요...'
                            : '로그인 후 댓글을 작성할 수 있습니다'
                        }
                        className="flex-1 min-w-0 px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                      />
                      <button
                        type="button"
                        onClick={() => void handleSubmitComment(post.id)}
                        className="px-3.5 py-2 text-xs font-bold bg-slate-950 text-white rounded-lg hover:bg-slate-800 inline-flex items-center gap-1 shrink-0"
                      >
                        <Send className="w-3.5 h-3.5" />
                        등록
                      </button>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
