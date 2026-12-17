import React, { useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import {
  Heart,
  MessageCircle,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Trash2,
  Trees,
} from 'lucide-react';
import {
  BAMBOO_MOODS,
  BambooComment,
  BambooMood,
  BambooPost,
} from '../types/sihwa';

interface BambooForestSectionProps {
  posts: BambooPost[];
  comments: BambooComment[];
  currentUser: User | null;
  isAdmin: boolean;
  onRequireAuth: () => void;
  onCreatePost: (payload: {
    anonymousName: string;
    mood: BambooMood;
    title: string;
    content: string;
  }) => Promise<void>;
  onDeletePost: (postId: string) => Promise<void>;
  onEmpathizePost: (post: BambooPost) => Promise<void>;
  onCreateComment: (
    postId: string,
    anonymousName: string,
    content: string
  ) => Promise<void>;
  onDeleteComment: (commentId: string) => Promise<void>;
}

const ALIAS_PREFIXES = [
  '퇴근길 가로등',
  '작업복 주머니',
  '새벽 첫차',
  '따뜻한 자판기커피',
  '공단 밤바람',
  '기름때 손길',
  '조용한 휴게실',
  '불빛 아래 기술인',
  '지친 어깨',
  '잠시 쉬어가는 별',
];

function generateAlias(): string {
  const prefix = ALIAS_PREFIXES[Math.floor(Math.random() * ALIAS_PREFIXES.length)];
  const num = Math.floor(100 + Math.random() * 900);
  return `${prefix} #${num}`;
}

function formatDate(ts: unknown): string {
  if (!ts) return '방금 전';
  if (typeof ts === 'string') {
    const d = new Date(ts);
    if (!Number.isNaN(d.getTime())) {
      return `${d.getMonth() + 1}월 ${d.getDate()}일`;
    }
  }
  if (typeof ts === 'object' && ts !== null) {
    const maybe = ts as { toDate?: () => Date; seconds?: number };
    const d =
      typeof maybe.toDate === 'function'
        ? maybe.toDate()
        : typeof maybe.seconds === 'number'
        ? new Date(maybe.seconds * 1000)
        : null;
    if (d) {
      return `${d.getMonth() + 1}월 ${d.getDate()}일 ${d.toLocaleTimeString('ko-KR', {
        hour: '2-digit',
        minute: '2-digit',
      })}`;
    }
  }
  return '방금 전';
}

export const BambooForestSection: React.FC<BambooForestSectionProps> = ({
  posts,
  comments,
  currentUser,
  isAdmin,
  onRequireAuth,
  onCreatePost,
  onDeletePost,
  onEmpathizePost,
  onCreateComment,
  onDeleteComment,
}) => {
  const [selectedMood, setSelectedMood] = useState<BambooMood | '전체'>('전체');
  const [searchText, setSearchText] = useState('');
  const [showWriteForm, setShowWriteForm] = useState(false);

  const [mood, setMood] = useState<BambooMood>('오늘 하루 하소연');
  const [anonymousName, setAnonymousName] = useState<string>(() => generateAlias());
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [expandedPostId, setExpandedPostId] = useState<string | null>(null);
  const [commentAlias, setCommentAlias] = useState<string>(() => generateAlias());
  const [commentText, setCommentText] = useState('');
  const [commentSaving, setCommentSaving] = useState(false);
  const [empathizedIds, setEmpathizedIds] = useState<Record<string, boolean>>({});

  const mergedPosts = useMemo(() => {
    return posts.filter((p) => p.status === 'active' && !p.isSample);
  }, [posts]);

  const filteredPosts = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return mergedPosts.filter((p) => {
      if (selectedMood !== '전체' && p.mood !== selectedMood) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.content.toLowerCase().includes(q) ||
        p.anonymousName.toLowerCase().includes(q)
      );
    });
  }, [mergedPosts, selectedMood, searchText]);

  const commentsByPost = useMemo(() => {
    const map: Record<string, BambooComment[]> = {};
    for (const c of comments) {
      if (!map[c.postId]) map[c.postId] = [];
      map[c.postId].push(c);
    }
    return map;
  }, [comments]);

  const handleSubmitPost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) {
      onRequireAuth();
      return;
    }
    if (!title.trim() || !content.trim()) {
      setErrorMsg('제목과 사연 내용을 입력해 주세요.');
      return;
    }
    setErrorMsg('');
    setSubmitting(true);
    try {
      await onCreatePost({
        anonymousName: anonymousName.trim() || generateAlias(),
        mood,
        title: title.trim(),
        content: content.trim(),
      });
      setTitle('');
      setContent('');
      setAnonymousName(generateAlias());
      setShowWriteForm(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '사연 등록에 실패했습니다.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleEmpathy = async (post: BambooPost) => {
    if (empathizedIds[post.id]) return;
    if (post.isSample) {
      setEmpathizedIds((prev) => ({ ...prev, [post.id]: true }));
      return;
    }
    if (!currentUser) {
      onRequireAuth();
      return;
    }
    try {
      await onEmpathizePost(post);
      setEmpathizedIds((prev) => ({ ...prev, [post.id]: true }));
    } catch {
      // ignore duplicate error
    }
  };

  const handleAddComment = async (postId: string) => {
    if (!currentUser) {
      onRequireAuth();
      return;
    }
    const trimmed = commentText.trim();
    if (!trimmed || commentSaving) return;
    setCommentSaving(true);
    try {
      await onCreateComment(postId, commentAlias.trim() || generateAlias(), trimmed);
      setCommentText('');
      setCommentAlias(generateAlias());
    } finally {
      setCommentSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div className="rounded-2xl border border-slate-200 bg-slate-900 p-6 text-white">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-emerald-400">
              <Trees className="h-5 w-5" />
              <span className="text-xs font-semibold tracking-wide">
                완전 익명 보장 · 속마음 쉼터
              </span>
            </div>
            <h2 className="text-xl font-bold tracking-tight sm:text-2xl">
              퇴근길 대나무숲
            </h2>
            <p className="max-w-2xl text-sm text-slate-300">
              작업복 벗고, 말 못 할 고민과 오늘 하루의 힘든 사연을 익명으로 털어놓는 공간입니다.
              실명·업체명·연락처는 절대 표시되지 않습니다.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              if (!currentUser) {
                onRequireAuth();
                return;
              }
              setShowWriteForm((v) => !v);
            }}
            className="shrink-0 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-500"
          >
            {showWriteForm ? '작성 닫기' : '익명 사연 남기기'}
          </button>
        </div>

        <div className="mt-4 flex items-center gap-2 border-t border-slate-800 pt-3 text-xs text-slate-400">
          <ShieldCheck className="h-4 w-4 text-emerald-400 shrink-0" />
          <span>
            화면에 작성자 실명과 회사명은 일절 노출되지 않으며, 랜덤 익명 별명만 표시됩니다.
          </span>
        </div>
      </div>

      {/* Write Form */}
      {showWriteForm && (
        <form
          onSubmit={handleSubmitPost}
          className="rounded-2xl border border-emerald-200 bg-white p-5 shadow-xs space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <h3 className="text-base font-bold text-slate-900">익명으로 사연 털어놓기</h3>
            <span className="text-xs text-emerald-700 font-medium">
              실명·업체명 비공개
            </span>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                마음 분류
              </label>
              <select
                value={mood}
                onChange={(e) => setMood(e.target.value as BambooMood)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
              >
                {BAMBOO_MOODS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                익명 별명 (직접 수정 가능)
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={anonymousName}
                  onChange={(e) => setAnonymousName(e.target.value.slice(0, 50))}
                  placeholder="예: 퇴근길 가로등 #204"
                  className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setAnonymousName(generateAlias())}
                  className="flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  title="새 익명 별명 뽑기"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  변경
                </button>
              </div>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              제목
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value.slice(0, 120))}
              placeholder="오늘 마음을 한 줄로 적어보세요"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
              required
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              사연 내용
            </label>
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value.slice(0, 2000))}
              rows={5}
              placeholder="살면서 힘들었던 일, 일터에서 겪은 속상한 마음, 누구에게도 말 못 했던 이야기를 편하게 적어주세요."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm leading-relaxed text-slate-900 focus:border-emerald-600 focus:outline-none"
              required
            />
            <div className="mt-1 text-right font-mono-num text-[11px] text-slate-400">
              {content.length} / 2000
            </div>
          </div>

          {errorMsg && (
            <p className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">{errorMsg}</p>
          )}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowWriteForm(false)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              취소
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-emerald-600 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              {submitting ? '등록 중...' : '익명으로 등록하기'}
            </button>
          </div>
        </form>
      )}

      {/* Filter & Search Bar */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {(['전체', ...BAMBOO_MOODS] as const).map((m) => {
            const active = selectedMood === m;
            return (
              <button
                key={m}
                type="button"
                onClick={() => setSelectedMood(m)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  active
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {m}
              </button>
            );
          })}
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder="사연 키워드 검색"
            className="w-full rounded-lg border border-slate-300 py-1.5 pl-9 pr-3 text-sm text-slate-900 focus:border-slate-600 focus:outline-none"
          />
        </div>
      </div>

      {/* Story Feed */}
      <div className="space-y-3">
        {filteredPosts.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white py-6 px-5 text-center space-y-3">
            <p className="text-[15px] font-bold text-slate-950">
              아직 등록된 익명 사연이 없습니다
            </p>
            <p className="text-[13px] text-slate-600">
              실명과 업체명이 전혀 노출되지 않는 첫 익명 이야기를 편하게 남겨보세요.
            </p>
            <button
              type="button"
              onClick={() => {
                if (!currentUser) {
                  onRequireAuth();
                  return;
                }
                setShowWriteForm(true);
              }}
              className="min-h-[44px] px-5 py-2.5 text-sm font-bold bg-emerald-700 text-white rounded-xl hover:bg-emerald-800 inline-flex items-center gap-1.5"
            >
              첫 글 쓰기
            </button>
          </div>
        ) : (
          filteredPosts.map((post) => {
            const postComments = commentsByPost[post.id] || [];
            const isExpanded = expandedPostId === post.id;
            const canDelete =
              !post.isSample &&
              currentUser &&
              (post.ownerId === currentUser.uid || isAdmin);
            const displayEmpathy =
              post.empathyCount + (post.isSample && empathizedIds[post.id] ? 1 : 0);

            return (
              <article
                key={post.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 transition hover:border-slate-300"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                  <div className="flex flex-wrap items-center gap-2 text-[13px]">
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 font-bold text-emerald-900">
                      {post.mood}
                    </span>
                    <span className="font-bold text-slate-800">{post.anonymousName}</span>
                  </div>
                  <div className="flex items-center gap-3 text-[13px] text-slate-600">
                    <span className="font-mono-num">{formatDate(post.createdAt)}</span>
                    {canDelete && (
                      <button
                        type="button"
                        onClick={() => void onDeletePost(post.id)}
                        className="flex items-center gap-1 text-slate-600 hover:text-red-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        삭제
                      </button>
                    )}
                  </div>
                </div>

                <h3 className="mt-3 text-base sm:text-[17px] font-bold text-slate-950">{post.title}</h3>
                <p className="mt-2 whitespace-pre-wrap text-[15px] leading-relaxed text-slate-700">
                  {post.content}
                </p>

                <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-slate-100 pt-3">
                  <button
                    type="button"
                    onClick={() => void handleEmpathy(post)}
                    className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                      empathizedIds[post.id]
                        ? 'border-rose-200 bg-rose-50 text-rose-700'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700'
                    }`}
                  >
                    <Heart
                      className={`h-3.5 w-3.5 ${
                        empathizedIds[post.id] ? 'fill-rose-600 text-rose-600' : ''
                      }`}
                    />
                    토닥토닥 공감{' '}
                    <span className="font-mono-num">{displayEmpathy}</span>
                  </button>

                  {!post.isSample && (
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedPostId(isExpanded ? null : post.id)
                      }
                      className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      익명 위로 댓글{' '}
                      <span className="font-mono-num">{postComments.length}</span>
                    </button>
                  )}
                </div>

                {/* Anonymous Comments */}
                {!post.isSample && isExpanded && (
                  <div className="mt-4 space-y-3 rounded-xl bg-slate-50 p-4">
                    {postComments.length === 0 ? (
                      <p className="text-xs text-slate-500">
                        아직 댓글이 없습니다. 따뜻한 위로 한마디를 익명으로 남겨보세요.
                      </p>
                    ) : (
                      <ul className="space-y-2.5">
                        {postComments.map((c) => {
                          const canDelComment =
                            currentUser && (c.ownerId === currentUser.uid || isAdmin);
                          return (
                            <li
                              key={c.id}
                              className="rounded-lg border border-slate-200 bg-white px-3.5 py-2.5"
                            >
                              <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                                <span className="font-semibold text-emerald-800">
                                  {c.anonymousName}
                                </span>
                                <div className="flex items-center gap-2">
                                  <span className="font-mono-num">
                                    {formatDate(c.createdAt)}
                                  </span>
                                  {canDelComment && (
                                    <button
                                      type="button"
                                      onClick={() => void onDeleteComment(c.id)}
                                      className="text-slate-400 hover:text-red-600"
                                      aria-label="댓글 삭제"
                                    >
                                      <Trash2 className="h-3 w-3" />
                                    </button>
                                  )}
                                </div>
                              </div>
                              <p className="mt-1 whitespace-pre-wrap text-sm text-slate-700">
                                {c.content}
                              </p>
                            </li>
                          );
                        })}
                      </ul>
                    )}

                    <div className="space-y-2 pt-1">
                      <div className="flex items-center gap-2 text-xs text-slate-500">
                        <span>댓글 별명:</span>
                        <input
                          type="text"
                          value={commentAlias}
                          onChange={(e) => setCommentAlias(e.target.value.slice(0, 50))}
                          className="w-48 rounded-md border border-slate-300 bg-white px-2 py-1 text-xs text-slate-800"
                        />
                        <button
                          type="button"
                          onClick={() => setCommentAlias(generateAlias())}
                          className="text-xs text-emerald-700 hover:underline"
                        >
                          새 별명
                        </button>
                      </div>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={commentText}
                          onChange={(e) => setCommentText(e.target.value.slice(0, 500))}
                          placeholder="따뜻한 위로와 응원을 익명으로 남겨주세요"
                          className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                              e.preventDefault();
                              void handleAddComment(post.id);
                            }
                          }}
                        />
                        <button
                          type="button"
                          disabled={commentSaving || !commentText.trim()}
                          onClick={() => void handleAddComment(post.id)}
                          className="flex items-center gap-1 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                        >
                          <Send className="h-3.5 w-3.5" />
                          등록
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </article>
            );
          })
        )}
      </div>
    </div>
  );
};
