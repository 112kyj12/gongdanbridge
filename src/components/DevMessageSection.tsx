import React, { useState } from 'react';
import { MessageSquare, Send } from 'lucide-react';
import type { DevMessage } from '../types/sihwa';

interface DevMessageSectionProps {
  messages: DevMessage[];
  currentUserId: string | null;
  currentUserName: string;
  currentUserEmail: string;
  isDeveloperAdmin: boolean;
  onSendMessage: (
    payload: Omit<DevMessage, 'id' | 'ownerId' | 'createdAt' | 'updatedAt' | 'status' | 'adminReply'>
  ) => Promise<void>;
  onReplyMessage: (messageId: string, reply: string) => Promise<void>;
  onRequireSignIn: () => void;
}

export const DevMessageSection: React.FC<DevMessageSectionProps> = ({
  messages,
  currentUserId,
  currentUserName,
  currentUserEmail,
  isDeveloperAdmin,
  onSendMessage,
  onReplyMessage,
  onRequireSignIn,
}) => {
  const [senderName, setSenderName] = useState('아이큐테크');
  const [category, setCategory] = useState<DevMessage['category']>('기능 제안');
  const [title, setTitle] = useState('');
  const [replyContact, setReplyContact] = useState('iqtech@daum.net');
  const [body, setBody] = useState('');
  const [sending, setSending] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUserId) {
      onRequireSignIn();
      return;
    }
    if (!senderName.trim() || !title.trim() || !body.trim()) {
      setFeedback('보내는 분, 제목, 메시지 내용을 모두 입력해 주세요.');
      return;
    }

    setSending(true);
    setFeedback(null);
    try {
      await onSendMessage({
        senderName: senderName.trim().slice(0, 80),
        category,
        title: title.trim().slice(0, 100),
        replyContact: replyContact.trim().slice(0, 100),
        body: body.trim().slice(0, 1000),
      });
      setTitle('');
      setBody('');
      setFeedback('개발자(아이큐테크 · iqtech@daum.net)에게 메시지가 안전하게 전달되었습니다.');
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : '메시지 전송 중 오류가 발생했습니다.');
    } finally {
      setSending(false);
    }
  };

  return (
    <section className="grid grid-cols-1 xl:grid-cols-12 gap-5 sm:gap-6 items-start">
      <form
        onSubmit={handleSubmit}
        className="xl:col-span-6 bg-white border border-slate-200 rounded-2xl sm:rounded-xl p-4 sm:p-6 space-y-4"
      >
        <div className="border-b border-slate-200/80 pb-3.5 sm:pb-4 space-y-1.5">
          <h3 className="text-lg font-bold text-slate-950 flex items-center gap-2">
            <MessageSquare className="w-5 h-5 text-blue-700" />
            개발자 요청 · 문의
          </h3>
          <p className="text-[13px] text-slate-600">
            현장에서 필요한 추가 기능, 사업장 정보 수정, 창립 파트너·제휴 문의, 개선 의견을 직접 보내주세요.
          </p>
          <div className="text-xs font-semibold text-slate-800 pt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span>담당: 아이큐테크</span>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <a
              href="mailto:iqtech@daum.net"
              className="text-blue-700 hover:underline underline-offset-2 font-mono-num"
            >
              iqtech@daum.net
            </a>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              보내는 분 / 업체명 *
            </label>
            <input
              type="text"
              required
              maxLength={80}
              value={senderName}
              onChange={(e) => setSenderName(e.target.value)}
              placeholder="아이큐테크"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">문의 유형</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as DevMessage['category'])}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
            >
              <option value="기능 제안">기능 제안</option>
              <option value="정보 수정요청">정보 수정요청</option>
              <option value="광고·제휴 문의">창립 파트너·제휴 문의</option>
              <option value="오류 신고">오류 신고</option>
              <option value="기타">기타</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">제목 *</label>
            <input
              type="text"
              required
              maxLength={100}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="메시지 제목을 입력해 주세요"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              이메일 / 연락처
            </label>
            <input
              type="text"
              maxLength={100}
              value={replyContact}
              onChange={(e) => setReplyContact(e.target.value)}
              placeholder="iqtech@daum.net"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">메시지 내용 *</label>
          <textarea
            rows={5}
            required
            maxLength={1000}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="필요한 공단 기능이나 불편 사항을 자유롭게 작성해 주세요."
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
          />
        </div>

        {feedback && (
          <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg text-xs text-blue-900">
            {feedback}
          </div>
        )}

        <button
          type="submit"
          disabled={sending}
          className="w-full min-h-[46px] sm:min-h-0 py-3 sm:py-2.5 text-sm sm:text-xs font-bold bg-blue-700 text-white rounded-xl sm:rounded-lg hover:bg-blue-800 disabled:opacity-50 flex items-center justify-center gap-1.5"
        >
          <Send className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
          {sending ? '전송 중...' : '개발자에게 메시지 전송'}
        </button>
      </form>

      {/* Sent Message Log / Developer Inbox */}
      <div className="xl:col-span-6 bg-white border border-slate-200 rounded-2xl sm:rounded-xl p-4 sm:p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <h3 className="text-base font-bold text-slate-900">
            {isDeveloperAdmin ? '개발자 메시지 수신함 (전체)' : '내가 보낸 메시지 내역'}
          </h3>
          <span className="text-xs text-slate-500 font-mono-num">{messages.length}건</span>
        </div>

        {!currentUserId ? (
          <div className="py-10 text-center space-y-3">
            <p className="text-sm text-slate-600">
              로그인하면 개발자에게 보낸 메시지와 답변 진행 상태를 확인할 수 있습니다.
            </p>
            <button
              type="button"
              onClick={onRequireSignIn}
              className="px-4 py-2 bg-slate-900 text-white text-xs font-semibold rounded-lg hover:bg-slate-800"
            >
              로그인하고 확인하기
            </button>
          </div>
        ) : messages.length === 0 ? (
          <div className="py-10 text-center text-sm text-slate-500">
            아직 전송된 메시지가 없습니다.
          </div>
        ) : (
          <div className="space-y-3 max-h-[540px] overflow-y-auto pr-1">
            {messages.map((msg) => (
              <div key={msg.id} className="border border-slate-200 rounded-lg p-4 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-xs text-slate-500">
                      {msg.category} · {msg.senderName}
                      {msg.replyContact ? ` (${msg.replyContact})` : ''}
                    </div>
                    <h4 className="text-sm font-bold text-slate-900 mt-0.5">{msg.title}</h4>
                  </div>
                  <span
                    className={`text-xs font-semibold shrink-0 ${
                      msg.status === 'replied'
                        ? 'text-emerald-700'
                        : msg.status === 'reviewing'
                        ? 'text-amber-700'
                        : 'text-blue-700'
                    }`}
                  >
                    {msg.status === 'replied'
                      ? '답변완료'
                      : msg.status === 'reviewing'
                      ? '검토중'
                      : '접수완료'}
                  </span>
                </div>

                <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-wrap">
                  {msg.body}
                </p>

                {msg.adminReply && (
                  <div className="bg-slate-50 border border-slate-200 rounded-md p-3 text-xs text-slate-800">
                    <span className="font-bold text-blue-700 mr-1.5">개발자 답변:</span>
                    {msg.adminReply}
                  </div>
                )}

                {isDeveloperAdmin && (
                  <div className="flex gap-2 pt-2 border-t border-slate-100">
                    <input
                      type="text"
                      maxLength={500}
                      value={replyDrafts[msg.id] ?? msg.adminReply ?? ''}
                      onChange={(e) =>
                        setReplyDrafts((prev) => ({ ...prev, [msg.id]: e.target.value }))
                      }
                      placeholder="개발자 답변 입력..."
                      className="flex-1 px-2.5 py-1.5 text-xs border border-slate-200 rounded-md"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        void onReplyMessage(msg.id, replyDrafts[msg.id] ?? msg.adminReply ?? '')
                      }
                      className="px-3 py-1.5 text-xs font-semibold bg-slate-900 text-white rounded-md hover:bg-slate-800"
                    >
                      답변 등록
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
};
