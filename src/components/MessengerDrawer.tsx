import React, { useEffect, useMemo, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import {
  ArrowLeft,
  Bell,
  BellOff,
  Building2,
  Check,
  MessageSquare,
  Pencil,
  Search,
  Send,
  Star,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  Volume1,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  BuddyContact,
  BuddyGroup,
  BuddyPublicProfile,
  DirectMessage,
  DirectThread,
  UserProfile,
} from '../types/sihwa';

interface MessengerDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: User | null;
  userProfile: UserProfile | null;
  onRequireAuth: () => void;
  threads: DirectThread[];
  messages: DirectMessage[];
  activeThreadId: string | null;
  onSelectThread: (threadId: string | null) => void;
  onSendMessage: (thread: DirectThread, body: string) => Promise<void>;
  onDeleteMessage?: (messageId: string) => Promise<void>;
  onMarkThreadRead: (thread: DirectThread) => Promise<void>;
  unreadByThread: Record<string, number>;
  totalUnreadCount: number;
  buddies: BuddyContact[];
  buddyProfiles: BuddyPublicProfile[];
  onAddBuddy: (target: {
    friendUid: string;
    friendName: string;
    companyName?: string;
    region?: string;
    group?: BuddyGroup;
    memo?: string;
  }) => Promise<void>;
  onUpdateBuddy: (
    contactId: string,
    patch: { group?: BuddyGroup; memo?: string }
  ) => Promise<void>;
  onRemoveBuddy: (contactId: string) => Promise<void>;
  onStartBuddyChat: (buddy: BuddyContact) => Promise<void>;
  soundEnabled: boolean;
  soundVolume: number;
  onToggleSound: () => void;
  onChangeSoundVolume: (volume: number) => void;
  onTestSound: (volume?: number) => void;
}

export function toMillis(ts: unknown): number {
  if (!ts) return 0;
  if (typeof ts === 'number') return ts;
  if (typeof ts === 'string') {
    const parsed = Date.parse(ts);
    return Number.isNaN(parsed) ? 0 : parsed;
  }
  if (typeof ts === 'object' && ts !== null) {
    const maybe = ts as { toMillis?: () => number; seconds?: number };
    if (typeof maybe.toMillis === 'function') return maybe.toMillis();
    if (typeof maybe.seconds === 'number') return maybe.seconds * 1000;
  }
  return 0;
}

function formatTimeShort(ts: unknown): string {
  const ms = toMillis(ts);
  if (!ms) return '방금';
  const d = new Date(ms);
  const now = new Date();
  const isToday =
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate();
  if (isToday) {
    return d.toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' });
  }
  return `${d.getMonth() + 1}/${d.getDate()} ${d.toLocaleTimeString('ko-KR', {
    hour: '2-digit',
    minute: '2-digit',
  })}`;
}

export const MessengerDrawer: React.FC<MessengerDrawerProps> = ({
  isOpen,
  onClose,
  currentUser,
  userProfile,
  onRequireAuth,
  threads,
  messages,
  activeThreadId,
  onSelectThread,
  onSendMessage,
  onDeleteMessage,
  onMarkThreadRead,
  unreadByThread,
  totalUnreadCount,
  buddies,
  buddyProfiles,
  onAddBuddy,
  onUpdateBuddy,
  onRemoveBuddy,
  onStartBuddyChat,
  soundEnabled,
  soundVolume,
  onToggleSound,
  onChangeSoundVolume,
  onTestSound,
}) => {
  const [railTab, setRailTab] = useState<'buddies' | 'threads'>('threads');
  const [volumePanelOpen, setVolumePanelOpen] = useState(false);
  const [buddyQuery, setBuddyQuery] = useState('');
  const [editingMemoId, setEditingMemoId] = useState<string | null>(null);
  const [memoDraft, setMemoDraft] = useState('');
  const [buddyBusyUid, setBuddyBusyUid] = useState<string | null>(null);

  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const sortedThreads = useMemo(() => {
    return [...threads].sort((a, b) => toMillis(b.updatedAt) - toMillis(a.updatedAt));
  }, [threads]);

  const activeThread = useMemo(() => {
    if (!activeThreadId) return null;
    return sortedThreads.find((t) => t.id === activeThreadId) || null;
  }, [sortedThreads, activeThreadId]);

  const activeMessages = useMemo(() => {
    if (!activeThread) return [];
    return messages
      .filter((m) => m.threadId === activeThread.id)
      .sort((a, b) => toMillis(a.createdAt) - toMillis(b.createdAt));
  }, [messages, activeThread]);

  const buddyUidSet = useMemo(() => new Set(buddies.map((b) => b.friendUid)), [buddies]);

  const myBuddyProfile = useMemo(
    () => (currentUser ? buddyProfiles.find((p) => p.uid === currentUser.uid) || null : null),
    [buddyProfiles, currentUser]
  );

  const filteredBuddies = useMemo(() => {
    const q = buddyQuery.trim().toLowerCase();
    const list = q
      ? buddies.filter(
          (b) =>
            b.friendName.toLowerCase().includes(q) ||
            (b.companyName || '').toLowerCase().includes(q) ||
            (b.region || '').toLowerCase().includes(q) ||
            (b.memo || '').toLowerCase().includes(q)
        )
      : buddies;
    const favorites = list
      .filter((b) => b.group === '자주 찾는 친구')
      .sort((a, b) => a.friendName.localeCompare(b.friendName, 'ko'));
    const regulars = list
      .filter((b) => b.group !== '자주 찾는 친구')
      .sort((a, b) => a.friendName.localeCompare(b.friendName, 'ko'));
    return { favorites, regulars };
  }, [buddies, buddyQuery]);

  const discoverableProfiles = useMemo(() => {
    if (!currentUser) return [];
    const q = buddyQuery.trim().toLowerCase();
    return buddyProfiles
      .filter((p) => p.uid !== currentUser.uid)
      .filter((p) => {
        if (!q) return !buddyUidSet.has(p.uid);
        return (
          p.displayName.toLowerCase().includes(q) ||
          (p.companyName || '').toLowerCase().includes(q) ||
          (p.buddyId || '').toLowerCase().includes(q) ||
          (p.region || '').toLowerCase().includes(q)
        );
      })
      .slice(0, 12);
  }, [buddyProfiles, buddyQuery, buddyUidSet, currentUser]);

  useEffect(() => {
    if (isOpen && activeThread && bottomRef.current) {
      bottomRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [isOpen, activeThread?.id, activeMessages.length]);

  useEffect(() => {
    if (!isOpen || !activeThread || !currentUser) return;
    const unread = unreadByThread[activeThread.id] || 0;
    if (unread > 0) {
      void onMarkThreadRead(activeThread);
    }
  }, [isOpen, activeThread, currentUser, unreadByThread, onMarkThreadRead]);

  useEffect(() => {
    if (!isOpen) {
      setErrorMsg('');
      setEditingMemoId(null);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const getCounterpartyInfo = (thread: DirectThread) => {
    if (!currentUser) {
      return { uid: thread.receiverId, name: thread.businessName };
    }
    if (thread.initiatorId === currentUser.uid) {
      return { uid: thread.receiverId, name: thread.receiverName };
    }
    return { uid: thread.initiatorId, name: thread.initiatorName };
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) {
      onRequireAuth();
      return;
    }
    if (!activeThread) return;
    const trimmed = draft.trim();
    if (!trimmed || sending) return;
    setErrorMsg('');
    setSending(true);
    try {
      await onSendMessage(activeThread, trimmed);
      setDraft('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '쪽지 전송에 실패했습니다.');
    } finally {
      setSending(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      if (draft.trim() && !sending) {
        void handleSubmit(e as unknown as React.FormEvent);
      }
    }
  };

  const handleQuickAddProfile = async (profile: BuddyPublicProfile) => {
    setBuddyBusyUid(profile.uid);
    try {
      await onAddBuddy({
        friendUid: profile.uid,
        friendName: profile.displayName,
        companyName: profile.companyName || '',
        region: profile.region || '',
        group: '일반 친구',
      });
    } finally {
      setBuddyBusyUid(null);
    }
  };

  const handleSaveMemo = async (contact: BuddyContact) => {
    await onUpdateBuddy(contact.id, { memo: memoDraft.trim().slice(0, 120) });
    setEditingMemoId(null);
    setMemoDraft('');
  };

  const renderBuddyCard = (buddy: BuddyContact) => {
    const isFav = buddy.group === '자주 찾는 친구';
    const isEditing = editingMemoId === buddy.id;
    return (
      <li key={buddy.id} className="px-3.5 py-2.5 hover:bg-slate-50/90 transition-colors">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() =>
                  void onUpdateBuddy(buddy.id, {
                    group: isFav ? '일반 친구' : '자주 찾는 친구',
                  })
                }
                title={isFav ? '자주 찾는 친구 해제' : '자주 찾는 친구로 고정'}
                className="shrink-0 text-amber-500 hover:scale-110 transition-transform"
              >
                <Star
                  className={`h-3.5 w-3.5 ${
                    isFav ? 'fill-amber-400 text-amber-500' : 'text-slate-300'
                  }`}
                />
              </button>
              <span className="truncate text-sm font-bold text-slate-900">
                {buddy.friendName}
              </span>
            </div>
            {(buddy.companyName || buddy.region) && (
              <div className="mt-0.5 truncate pl-5 text-[11px] font-medium text-slate-500">
                {[buddy.companyName, buddy.region].filter(Boolean).join(' · ')}
              </div>
            )}
            {isEditing ? (
              <div className="mt-1.5 flex items-center gap-1 pl-5">
                <input
                  type="text"
                  value={memoDraft}
                  onChange={(e) => setMemoDraft(e.target.value.slice(0, 120))}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      void handleSaveMemo(buddy);
                    }
                  }}
                  placeholder="메모 (예: CNC 급건 거래처)"
                  className="min-w-0 flex-1 rounded-md border border-blue-300 bg-white px-2 py-1 text-xs text-slate-800 focus:outline-none"
                  autoFocus
                />
                <button
                  type="button"
                  onClick={() => void handleSaveMemo(buddy)}
                  className="rounded-md bg-blue-600 p-1 text-white hover:bg-blue-700"
                  aria-label="메모 저장"
                >
                  <Check className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setEditingMemoId(null)}
                  className="rounded-md bg-slate-100 p-1 text-slate-600 hover:bg-slate-200"
                  aria-label="취소"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              buddy.memo && (
                <p className="mt-1 truncate pl-5 text-[11px] text-blue-700">{buddy.memo}</p>
              )
            )}
          </div>

          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={() => {
                setEditingMemoId(buddy.id);
                setMemoDraft(buddy.memo || '');
              }}
              title="친구 메모 편집"
              className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            >
              <Pencil className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                void onStartBuddyChat(buddy);
                setRailTab('threads');
              }}
              className="rounded-lg bg-blue-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-blue-700 whitespace-nowrap"
            >
              쪽지
            </button>
            <button
              type="button"
              onClick={() => void onRemoveBuddy(buddy.id)}
              title="친구 삭제"
              className="rounded-md p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </li>
    );
  };

  const activeCounterparty = activeThread ? getCounterpartyInfo(activeThread) : null;
  const activeCounterpartyIsBuddy = activeCounterparty
    ? buddyUidSet.has(activeCounterparty.uid)
    : false;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/50 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="쪽지 보내기 및 버디 메신저"
      onClick={onClose}
    >
      <div
        className="flex h-full w-full max-w-4xl flex-col bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Drawer Bar */}
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-900 px-4 py-3 text-white">
          <div className="flex items-center gap-2.5 min-w-0">
            <MessageSquare className="h-5 w-5 text-blue-400 shrink-0" />
            <div className="min-w-0">
              <h2 className="text-sm font-bold tracking-tight truncate">
                쪽지 보내기 · 버디 메신저
              </h2>
              <p className="text-[11px] text-slate-300 truncate">
                {currentUser
                  ? `${userProfile?.companyName || userProfile?.displayName || currentUser.displayName || '회원'} · 친구 ${buddies.length}명 · 안 읽은 쪽지 ${totalUnreadCount}건`
                  : '로그인 후 친구추가와 실시간 1:1 쪽지 보내기를 이용하세요'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setVolumePanelOpen((prev) => !prev)}
              title="쪽지 알림음 음량 조절"
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                soundEnabled && soundVolume > 0
                  ? 'bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500/30'
                  : 'bg-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              {!soundEnabled || soundVolume <= 0 ? (
                <VolumeX className="h-4 w-4" />
              ) : soundVolume <= 40 ? (
                <Volume1 className="h-4 w-4" />
              ) : (
                <Volume2 className="h-4 w-4" />
              )}
              <span className="font-mono-num">
                {!soundEnabled || soundVolume <= 0 ? '음소거' : `음량 ${soundVolume}%`}
              </span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-300 transition hover:bg-slate-800 hover:text-white"
              aria-label="메신저 닫기"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Fine-Grained Notification Sound Volume Control Bar (최소음량 ↔ 최대음량) */}
        {volumePanelOpen && (
          <div className="border-b border-slate-200 bg-slate-50 px-4 py-3 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onToggleSound}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-bold transition ${
                    soundEnabled && soundVolume > 0
                      ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                      : 'border-slate-300 bg-white text-slate-700'
                  }`}
                >
                  {soundEnabled && soundVolume > 0 ? (
                    <Bell className="h-3.5 w-3.5" />
                  ) : (
                    <BellOff className="h-3.5 w-3.5" />
                  )}
                  {soundEnabled && soundVolume > 0 ? '알림음 켜짐' : '음소거'}
                </button>
                <span className="text-xs font-bold text-slate-800">
                  현재 음량:{' '}
                  <strong className="font-mono-num text-blue-700">
                    {!soundEnabled || soundVolume <= 0
                      ? '0% (무음)'
                      : soundVolume <= 20
                      ? `${soundVolume}% (최소)`
                      : soundVolume <= 45
                      ? `${soundVolume}% (작게)`
                      : soundVolume <= 70
                      ? `${soundVolume}% (보통)`
                      : soundVolume < 95
                      ? `${soundVolume}% (크게)`
                      : `${soundVolume}% (최대)`}
                  </strong>
                </span>
              </div>
              <button
                type="button"
                onClick={() => onTestSound(soundEnabled ? soundVolume : 60)}
                className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-bold text-white hover:bg-slate-800"
              >
                <Volume2 className="h-3.5 w-3.5" />
                미리듣기
              </button>
            </div>

            <div className="flex items-center gap-2.5">
              <span className="text-[11px] font-bold text-slate-600 whitespace-nowrap">
                최소음량
              </span>
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={soundEnabled ? soundVolume : 0}
                onChange={(e) => onChangeSoundVolume(Number(e.target.value))}
                aria-label="쪽지 알림음 음량 조절"
                className="w-full h-2 accent-blue-700 cursor-pointer"
              />
              <span className="text-[11px] font-bold text-slate-600 whitespace-nowrap">
                최대음량
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { label: '무음', val: 0 },
                { label: '최소 15%', val: 15 },
                { label: '작게 35%', val: 35 },
                { label: '보통 60%', val: 60 },
                { label: '크게 80%', val: 80 },
                { label: '최대 100%', val: 100 },
              ].map((preset) => {
                const effectiveVol = soundEnabled ? soundVolume : 0;
                const active = effectiveVol === preset.val;
                return (
                  <button
                    key={preset.val}
                    type="button"
                    onClick={() => {
                      onChangeSoundVolume(preset.val);
                      if (preset.val > 0) onTestSound(preset.val);
                    }}
                    className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                      active
                        ? 'border-blue-700 bg-blue-700 text-white'
                        : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {!currentUser ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
              <MessageSquare className="h-7 w-7" />
            </div>
            <div className="max-w-sm space-y-1.5">
              <h3 className="text-base font-bold text-slate-900">
                로그인하고 친구추가·쪽지 보내기 시작하기
              </h3>
              <p className="text-sm text-slate-600 break-keep">
                버디버디처럼 자주 거래하는 사장님·기술인을 친구로 등록하고, 새 쪽지가 오면 즉시 알림으로 확인할 수 있습니다.
              </p>
            </div>
            <button
              type="button"
              onClick={onRequireAuth}
              className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700"
            >
              Google 계정으로 로그인
            </button>
          </div>
        ) : (
          <div className="flex min-h-0 flex-1 overflow-hidden">
            {/* Left Rail: Buddy List + Threads */}
            <aside
              className={`${
                activeThread ? 'hidden sm:flex' : 'flex'
              } w-full flex-col border-r border-slate-200 bg-white sm:w-80 shrink-0`}
            >
              {/* 2-Tab Rail Switcher */}
              <div className="grid grid-cols-2 border-b border-slate-200 bg-slate-50 p-1.5 gap-1">
                <button
                  type="button"
                  onClick={() => setRailTab('buddies')}
                  className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition ${
                    railTab === 'buddies'
                      ? 'bg-slate-900 text-white shadow-xs'
                      : 'text-slate-600 hover:bg-slate-200/70'
                  }`}
                >
                  <Users className="h-3.5 w-3.5" />
                  <span>친구 ({buddies.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setRailTab('threads')}
                  className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition ${
                    railTab === 'threads'
                      ? 'bg-slate-900 text-white shadow-xs'
                      : 'text-slate-600 hover:bg-slate-200/70'
                  }`}
                >
                  <MessageSquare className="h-3.5 w-3.5" />
                  <span>대화방 ({sortedThreads.length})</span>
                  {totalUnreadCount > 0 && (
                    <span className="ml-0.5 rounded-full bg-red-600 px-1.5 py-0.5 font-mono-num text-[10px] font-extrabold text-white leading-none">
                      {totalUnreadCount > 99 ? '99+' : totalUnreadCount}
                    </span>
                  )}
                </button>
              </div>

              {railTab === 'buddies' ? (
                <div className="flex min-h-0 flex-1 flex-col">
                  {/* Buddy Search & My Buddy ID */}
                  <div className="border-b border-slate-100 p-3 space-y-2">
                    <div className="relative">
                      <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                      <input
                        type="text"
                        value={buddyQuery}
                        onChange={(e) => setBuddyQuery(e.target.value)}
                        placeholder="버디ID · 이름 · 상호 검색 (친구추가)"
                        className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-7 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none"
                      />
                      {buddyQuery && (
                        <button
                          type="button"
                          onClick={() => setBuddyQuery('')}
                          className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                          aria-label="검색 지우기"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                    {myBuddyProfile && (
                      <div className="flex items-center justify-between text-[11px] text-slate-500 px-0.5">
                        <span>내 버디ID</span>
                        <span className="font-mono-num font-bold text-slate-800">
                          @{myBuddyProfile.buddyId}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
                    {/* Favorite Buddies */}
                    {filteredBuddies.favorites.length > 0 && (
                      <div>
                        <div className="bg-amber-50/70 px-3.5 py-1.5 text-[11px] font-bold text-amber-800">
                          자주 찾는 친구 ({filteredBuddies.favorites.length})
                        </div>
                        <ul className="divide-y divide-slate-100">
                          {filteredBuddies.favorites.map(renderBuddyCard)}
                        </ul>
                      </div>
                    )}

                    {/* Regular Buddies */}
                    <div>
                      <div className="bg-slate-50 px-3.5 py-1.5 text-[11px] font-bold text-slate-600">
                        내 친구 목록 ({filteredBuddies.regulars.length})
                      </div>
                      {filteredBuddies.regulars.length === 0 &&
                      filteredBuddies.favorites.length === 0 ? (
                        <div className="px-4 py-6 text-center text-xs text-slate-500 space-y-1">
                          <p className="font-semibold text-slate-700">
                            {buddyQuery
                              ? '검색된 친구가 없습니다'
                              : '아직 추가된 친구가 없습니다'}
                          </p>
                          <p className="break-keep leading-relaxed">
                            아래 회원 목록이나 사업장·구인구직 카드에서 <strong className="text-slate-800">친구추가</strong>를 눌러보세요.
                          </p>
                        </div>
                      ) : (
                        <ul className="divide-y divide-slate-100">
                          {filteredBuddies.regulars.map(renderBuddyCard)}
                        </ul>
                      )}
                    </div>

                    {/* Discover & Add New Buddies */}
                    <div>
                      <div className="bg-blue-50/60 px-3.5 py-1.5 text-[11px] font-bold text-blue-800">
                        {buddyQuery ? '회원 검색 결과 (친구추가)' : '친구로 추가할 수 있는 회원'}
                      </div>
                      {discoverableProfiles.length === 0 ? (
                        <div className="px-4 py-4 text-center text-[11px] text-slate-400">
                          {buddyQuery
                            ? '일치하는 가입 회원이 없습니다.'
                            : '새로운 가입 회원이 표시되면 이곳에서 바로 친구추가할 수 있습니다.'}
                        </div>
                      ) : (
                        <ul className="divide-y divide-slate-100">
                          {discoverableProfiles.map((profile) => {
                            const alreadyBuddy = buddyUidSet.has(profile.uid);
                            return (
                              <li
                                key={profile.uid}
                                className="flex items-center justify-between gap-2 px-3.5 py-2.5 hover:bg-slate-50"
                              >
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5">
                                    <span className="truncate text-xs font-bold text-slate-900">
                                      {profile.displayName}
                                    </span>
                                    <span className="font-mono-num text-[10px] text-slate-400 truncate">
                                      @{profile.buddyId}
                                    </span>
                                  </div>
                                  {(profile.companyName || profile.region) && (
                                    <div className="truncate text-[11px] text-slate-500">
                                      {[profile.companyName, profile.region]
                                        .filter(Boolean)
                                        .join(' · ')}
                                    </div>
                                  )}
                                </div>
                                {alreadyBuddy ? (
                                  <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-emerald-50 px-2 py-1 text-[11px] font-semibold text-emerald-700">
                                    <UserCheck className="h-3 w-3" />
                                    친구
                                  </span>
                                ) : (
                                  <button
                                    type="button"
                                    disabled={buddyBusyUid === profile.uid}
                                    onClick={() => void handleQuickAddProfile(profile)}
                                    className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-[11px] font-bold text-blue-700 hover:bg-blue-100 disabled:opacity-50 whitespace-nowrap"
                                  >
                                    <UserPlus className="h-3 w-3" />
                                    친구추가
                                  </button>
                                )}
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </div>
                  </div>
                </div>
              ) : sortedThreads.length === 0 ? (
                <div className="flex flex-1 flex-col items-center justify-center gap-2 p-6 text-center">
                  <Building2 className="h-8 w-8 text-slate-300" />
                  <p className="text-sm font-semibold text-slate-700">
                    진행 중인 쪽지가 없습니다
                  </p>
                  <p className="text-xs leading-relaxed text-slate-500 break-keep">
                    친구 탭에서 친구에게 바로 쪽지를 보내거나, 사업장·구인구직 카드에서{' '}
                    <strong className="text-slate-700">쪽지 보내기</strong>를 눌러 대화를 시작하세요.
                  </p>
                </div>
              ) : (
                <ul className="flex-1 divide-y divide-slate-100 overflow-y-auto">
                  {sortedThreads.map((thread) => {
                    const isSelected = thread.id === activeThread?.id;
                    const other = getCounterpartyInfo(thread);
                    const unread = unreadByThread[thread.id] || 0;
                    return (
                      <li key={thread.id}>
                        <button
                          type="button"
                          onClick={() => {
                            onSelectThread(thread.id);
                            if (unread > 0) {
                              void onMarkThreadRead(thread);
                            }
                          }}
                          className={`w-full px-4 py-3 text-left transition ${
                            isSelected ? 'bg-blue-50/80' : 'hover:bg-slate-50'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="truncate text-sm font-bold text-slate-900">
                              {thread.businessName}
                            </span>
                            <span className="shrink-0 font-mono-num text-[11px] text-slate-400">
                              {formatTimeShort(thread.updatedAt)}
                            </span>
                          </div>
                          <div className="mt-0.5 flex items-center justify-between gap-2">
                            <span className="truncate text-xs font-medium text-slate-500">
                              상대방: {other.name}
                            </span>
                            {unread > 0 && (
                              <span className="shrink-0 rounded-full bg-red-600 px-1.5 py-0.5 font-mono-num text-[10px] font-extrabold text-white leading-none">
                                {unread > 99 ? '99+' : unread}
                              </span>
                            )}
                          </div>
                          <p className="mt-1 truncate text-xs text-slate-600">
                            {thread.lastMessage || '대화를 시작해보세요'}
                          </p>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </aside>

            {/* Right Active Conversation */}
            <section
              className={`${
                activeThread ? 'flex' : 'hidden sm:flex'
              } min-w-0 flex-1 flex-col bg-slate-50`}
            >
              {!activeThread ? (
                <div className="flex flex-1 flex-col items-center justify-center gap-2 p-8 text-center text-slate-500">
                  <MessageSquare className="h-10 w-10 text-slate-300" />
                  <p className="text-sm font-semibold text-slate-700">
                    대화할 친구나 대화방을 선택해 주세요
                  </p>
                  <p className="text-xs text-slate-500 break-keep">
                    왼쪽 친구 목록에서 <strong className="text-slate-700">쪽지</strong>를 누르거나 진행 중인 대화방을 선택하면 실시간 대화가 열립니다.
                  </p>
                </div>
              ) : (
                <>
                  {/* Chat Header */}
                  <div className="flex items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-3">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => onSelectThread(null)}
                        className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 sm:hidden"
                        aria-label="대화 목록으로"
                      >
                        <ArrowLeft className="h-4 w-4" />
                      </button>
                      <div className="min-w-0">
                        <div className="truncate text-sm font-bold text-slate-900">
                          {activeThread.businessName}
                        </div>
                        <div className="truncate text-xs text-slate-500">
                          대화 상대: {activeCounterparty?.name || '담당자'} · 실시간 동기화
                        </div>
                      </div>
                    </div>

                    {activeCounterparty &&
                      activeCounterparty.uid &&
                      activeCounterparty.uid !== currentUser.uid &&
                      (activeCounterpartyIsBuddy ? (
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-xs font-bold text-emerald-700">
                          <UserCheck className="h-3.5 w-3.5" />
                          등록된 친구
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            void onAddBuddy({
                              friendUid: activeCounterparty.uid,
                              friendName: activeCounterparty.name,
                              companyName: activeThread.businessName,
                              group: '일반 친구',
                            })
                          }
                          className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-bold text-blue-700 hover:bg-blue-100 whitespace-nowrap"
                        >
                          <UserPlus className="h-3.5 w-3.5" />
                          친구추가
                        </button>
                      ))}
                  </div>

                  {/* Message Stream */}
                  <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
                    {activeMessages.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-slate-300 bg-white p-5 text-center text-xs text-slate-500">
                        첫 쪽지를 남겨보세요. 가공 문의, 납기 협의, 구인구직 연락 등 바로 대화가 가능합니다.
                      </div>
                    ) : (
                      activeMessages.map((msg) => {
                        const isMine = msg.senderId === currentUser.uid;
                        return (
                          <div
                            key={msg.id}
                            className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                          >
                            <div className="mb-1 flex items-center gap-1.5 px-1 text-[11px] text-slate-500">
                              <span className="font-semibold text-slate-700">
                                {msg.senderName}
                              </span>
                              <span className="font-mono-num">
                                {formatTimeShort(msg.createdAt)}
                              </span>
                              {isMine && onDeleteMessage && (
                                <button
                                  type="button"
                                  onClick={() => void onDeleteMessage(msg.id)}
                                  className="text-slate-400 hover:text-red-600"
                                  title="쪽지 삭제"
                                >
                                  <Trash2 className="h-3 w-3" />
                                </button>
                              )}
                            </div>
                            <div
                              className={`max-w-[82%] whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed shadow-xs ${
                                isMine
                                  ? 'rounded-tr-sm bg-blue-600 text-white'
                                  : 'rounded-tl-sm border border-slate-200 bg-white text-slate-800'
                              }`}
                            >
                              {msg.body}
                            </div>
                          </div>
                        );
                      })
                    )}
                    <div ref={bottomRef} />
                  </div>

                  {/* Error banner */}
                  {errorMsg && (
                    <div className="border-t border-red-200 bg-red-50 px-4 py-2 text-xs text-red-700">
                      {errorMsg}
                    </div>
                  )}

                  {/* Composer */}
                  <form
                    onSubmit={handleSubmit}
                    className="border-t border-slate-200 bg-white p-3"
                  >
                    <div className="flex items-end gap-2">
                      <textarea
                        value={draft}
                        onChange={(e) => setDraft(e.target.value.slice(0, 1000))}
                        onKeyDown={handleKeyDown}
                        rows={2}
                        placeholder="쪽지 내용을 입력하세요 (Enter 전송 / Shift+Enter 줄바꿈)"
                        className="flex-1 resize-none rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={sending || !draft.trim()}
                        className="flex h-11 shrink-0 items-center gap-1.5 rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-300"
                      >
                        <Send className="h-4 w-4" />
                        보내기
                      </button>
                    </div>
                    <div className="mt-1 flex justify-between px-1 text-[11px] text-slate-400">
                      <span>실시간 1:1 쪽지 (상대방 접속 시 알림 팝업)</span>
                      <span className="font-mono-num">{draft.length} / 1000</span>
                    </div>
                  </form>
                </>
              )}
            </section>
          </div>
        )}
      </div>
    </div>
  );
};
