import React from 'react';
import {
  Bell,
  CheckCheck,
  CheckCircle2,
  FileLock2,
  FileSpreadsheet,
  Inbox,
  Megaphone,
  Trophy,
  X,
} from 'lucide-react';
import type { SiteNotification } from '../types/sihwa';

interface NotificationDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  notifications: SiteNotification[];
  currentUserId: string | null;
  onRequireSignIn: () => void;
  onMarkRead: (notificationId: string) => Promise<void>;
  onMarkAllRead: () => Promise<void>;
  onNavigateTab: (tab: 'drawing' | 'directory' | 'myhub') => void;
}

function formatIsoShort(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const now = Date.now();
  const diffMin = Math.floor((now - d.getTime()) / 60000);
  if (diffMin < 1) return '방금 전';
  if (diffMin < 60) return `${diffMin}분 전`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}시간 전`;
  return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(
    d.getMinutes()
  ).padStart(2, '0')}`;
}

function getNotificationMeta(type: SiteNotification['type']) {
  switch (type) {
    case 'drawing_invite':
      return {
        label: '도면 열람 초대',
        Icon: FileLock2,
        tone: 'text-blue-700 bg-blue-50 border-blue-200',
      };
    case 'rfq_received':
      return {
        label: '견적 요청 도착',
        Icon: Inbox,
        tone: 'text-indigo-700 bg-indigo-50 border-indigo-200',
      };
    case 'quote_submitted':
      return {
        label: '견적 제출',
        Icon: FileSpreadsheet,
        tone: 'text-emerald-700 bg-emerald-50 border-emerald-200',
      };
    case 'vendor_selected':
      return {
        label: '업체 선정 결과',
        Icon: Trophy,
        tone: 'text-amber-700 bg-amber-50 border-amber-200',
      };
    default:
      return {
        label: '공지·안내',
        Icon: Megaphone,
        tone: 'text-slate-700 bg-slate-100 border-slate-200',
      };
  }
}

export const NotificationDrawer: React.FC<NotificationDrawerProps> = ({
  isOpen,
  onClose,
  notifications,
  currentUserId,
  onRequireSignIn,
  onMarkRead,
  onMarkAllRead,
  onNavigateTab,
}) => {
  if (!isOpen) return null;

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="사이트 내 알림 센터"
    >
      <div className="bg-white w-full max-w-md h-full flex flex-col shadow-2xl border-l border-slate-200">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Bell className="w-5 h-5 text-blue-700" />
            <h2 className="text-base font-bold text-slate-950">사이트 내 알림</h2>
            {unreadCount > 0 && (
              <span className="font-mono-num text-xs font-extrabold text-red-600">
                미확인 {unreadCount}건
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            {currentUserId && unreadCount > 0 && (
              <button
                type="button"
                onClick={() => void onMarkAllRead()}
                className="px-2.5 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-50 rounded-lg inline-flex items-center gap-1"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                모두 읽음
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="알림 창 닫기"
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
          {!currentUserId ? (
            <div className="py-16 text-center space-y-3">
              <Bell className="w-9 h-9 text-slate-300 mx-auto" />
              <p className="text-sm font-bold text-slate-900">
                로그인 후 실시간 알림을 확인하세요
              </p>
              <p className="text-xs text-slate-500 max-w-xs mx-auto break-keep">
                견적 요청 도착, 가공도면 열람 초대, 견적 제출, 업체 선정 결과를 사이트 내 알림으로 바로 받아볼 수 있습니다.
              </p>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onRequireSignIn();
                }}
                className="px-4 py-2.5 text-xs font-bold bg-slate-950 text-white rounded-xl hover:bg-slate-800"
              >
                구글 로그인
              </button>
            </div>
          ) : notifications.length === 0 ? (
            <div className="py-16 text-center space-y-2">
              <CheckCircle2 className="w-9 h-9 text-slate-300 mx-auto" />
              <p className="text-sm font-bold text-slate-900">도착한 알림이 없습니다</p>
              <p className="text-xs text-slate-500 max-w-xs mx-auto break-keep">
                새로운 견적 요청·도면 열람 초대·견적 제출·선정 결과가 발생하면 이곳에 자동으로 기록됩니다.
              </p>
            </div>
          ) : (
            notifications.map((n) => {
              const meta = getNotificationMeta(n.type);
              const Icon = meta.Icon;
              return (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => {
                    if (!n.read) void onMarkRead(n.id);
                    if (n.linkTab) {
                      onNavigateTab(n.linkTab);
                      onClose();
                    }
                  }}
                  className={`w-full text-left p-3.5 rounded-xl border transition-colors flex items-start gap-3 ${
                    n.read
                      ? 'bg-white border-slate-200/80 hover:bg-slate-50'
                      : 'bg-blue-50/60 border-blue-200 hover:bg-blue-50'
                  }`}
                >
                  <div
                    className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${meta.tone}`}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-slate-600">{meta.label}</span>
                      <span className="text-[11px] font-mono-num text-slate-400 shrink-0">
                        {formatIsoShort(n.createdAtIso)}
                      </span>
                    </div>
                    <div className="text-xs sm:text-sm font-bold text-slate-950 leading-snug break-keep flex items-center gap-1.5">
                      {!n.read && (
                        <span
                          className="w-2 h-2 rounded-full bg-blue-600 shrink-0"
                          aria-label="읽지 않음"
                        />
                      )}
                      <span>{n.title}</span>
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed break-keep">{n.body}</p>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
