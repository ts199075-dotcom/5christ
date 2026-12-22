import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Send, Trash2, MessageSquareText, Users, User, Loader2 } from 'lucide-react';
import { formatMessageTime } from '../utils/dates';
import {
  LIMITS,
  TOPIC_LABELS,
  type ChatMessage,
  type MessageTopic,
  type Servant,
} from '../types';

interface ChatViewProps {
  groupMessages: ChatMessage[];
  privateMessages: ChatMessage[];
  servants: Servant[];
  currentUserUid: string;
  isAdmin: boolean;
  onSendMessage: (
    text: string,
    topic: MessageTopic,
    recipient: { uid: string; name: string },
  ) => Promise<void>;
  onDeleteMessage: (messageId: string) => Promise<void>;
}

export function ChatView({
  groupMessages,
  privateMessages,
  servants,
  currentUserUid,
  isAdmin,
  onSendMessage,
  onDeleteMessage,
}: ChatViewProps) {
  // 'all' = group broadcast; otherwise the other servant's linkedUid
  const [selectedRecipientUid, setSelectedRecipientUid] = useState<string>('all');
  const [text, setText] = useState('');
  const [topic, setTopic] = useState<MessageTopic>('general');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const otherServants = useMemo(
    () =>
      servants
        .filter((s) => s.active && s.linkedUid !== currentUserUid)
        .sort((a, b) => a.name.localeCompare(b.name, 'ar')),
    [servants, currentUserUid],
  );

  const selectedServant = useMemo(
    () =>
      selectedRecipientUid === 'all'
        ? null
        : otherServants.find((s) => s.linkedUid === selectedRecipientUid) ?? null,
    [otherServants, selectedRecipientUid],
  );

  const activeMessages = useMemo(() => {
    if (selectedRecipientUid === 'all') {
      return groupMessages;
    }
    return privateMessages.filter(
      (m) =>
        (m.senderUid === currentUserUid && m.recipientUid === selectedRecipientUid) ||
        (m.senderUid === selectedRecipientUid && m.recipientUid === currentUserUid),
    );
  }, [selectedRecipientUid, groupMessages, privateMessages, currentUserUid]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [activeMessages.length, selectedRecipientUid]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const clean = text.trim();
    if (!clean) return;
    if (selectedRecipientUid !== 'all' && !selectedServant) return;

    setSending(true);
    setError('');
    try {
      await onSendMessage(
        clean.slice(0, LIMITS.MESSAGE_TEXT),
        topic,
        selectedRecipientUid === 'all'
          ? { uid: 'all', name: 'الكل' }
          : { uid: selectedServant!.linkedUid, name: selectedServant!.name },
      );
      setText('');
    } catch {
      setError('تعذر إرسال الرسالة. حاول مرة أخرى.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-5 space-y-4">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#84c1e4]">
          رسائل الخدام
        </h1>
        <p className="mt-0.5 text-sm text-[#9cb0be]">
          تقدر تبعت للكل مع بعض أو تختار خادم واحد وتبعتله رسالة خاصة
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-[240px_1fr] gap-4 min-w-0">
        {/* Channel & Private Servant Picker */}
        <aside className="min-w-0 bg-[#15212b] border border-[#273846] rounded-2xl p-3 space-y-1.5">
          <button
            type="button"
            onClick={() => setSelectedRecipientUid('all')}
            className={`w-full min-h-[46px] px-3 rounded-xl flex items-center gap-2.5 text-right transition-colors cursor-pointer ${
              selectedRecipientUid === 'all'
                ? 'bg-[#203747] text-[#84c1e4] font-bold'
                : 'text-[#f0f5f9] hover:bg-[#1c2a35]'
            }`}
          >
            <span className="w-8 h-8 rounded-lg bg-[#4c3718] text-[#eab85b] flex items-center justify-center shrink-0">
              <Users className="w-4 h-4" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm truncate">للكل (المجموعة)</span>
              <span className="block text-[11px] text-[#738998] tabular-nums">
                {groupMessages.length} رسالة
              </span>
            </span>
          </button>

          <p className="px-2 pt-2 pb-1 text-[11px] font-semibold text-[#738998]">
            رسالة خاصة لخادم
          </p>

          <div className="flex md:flex-col gap-1.5 overflow-x-auto md:overflow-visible pb-1 md:pb-0">
            {otherServants.length === 0 ? (
              <p className="px-2 py-2 text-xs text-[#738998]">
                لا يوجد خدام آخرون حالياً.
              </p>
            ) : (
              otherServants.map((srv) => {
                const canDirect = Boolean(srv.linkedUid);
                const isSelected = canDirect && selectedRecipientUid === srv.linkedUid;
                const count = canDirect
                  ? privateMessages.filter(
                      (m) =>
                        (m.senderUid === currentUserUid && m.recipientUid === srv.linkedUid) ||
                        (m.senderUid === srv.linkedUid && m.recipientUid === currentUserUid),
                    ).length
                  : 0;
                return (
                  <button
                    key={srv.id}
                    type="button"
                    disabled={!canDirect}
                    onClick={() => canDirect && setSelectedRecipientUid(srv.linkedUid)}
                    className={`shrink-0 md:w-full min-h-[44px] px-3 rounded-xl flex items-center gap-2.5 text-right transition-colors ${
                      !canDirect
                        ? 'opacity-50 cursor-not-allowed text-[#738998]'
                        : isSelected
                          ? 'bg-[#203747] text-[#84c1e4] font-bold cursor-pointer'
                          : 'text-[#f0f5f9] hover:bg-[#1c2a35] cursor-pointer'
                    }`}
                  >
                    <span className="w-7 h-7 rounded-lg bg-[#1c2a35] text-[#9cb0be] flex items-center justify-center shrink-0">
                      <User className="w-3.5 h-3.5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm truncate whitespace-nowrap">{srv.name}</span>
                      <span className="block text-[10px] text-[#738998] whitespace-nowrap">
                        {canDirect ? `${count} رسالة` : 'لم يسجل دخول بعد'}
                      </span>
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* Active Conversation Pane */}
        <div className="min-w-0 bg-[#15212b] border border-[#273846] rounded-2xl p-4 sm:p-5 flex flex-col min-h-[420px]">
          <div className="pb-3 mb-3 border-b border-[#273846] flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-bold text-[#f0f5f9]">
                {selectedRecipientUid === 'all'
                  ? 'المحادثة العامة لكل الخدام'
                  : `محادثة خاصة مع ${selectedServant?.name ?? ''}`}
              </h2>
              <p className="text-xs text-[#9cb0be]">
                {selectedRecipientUid === 'all'
                  ? 'تصل الرسالة لكل خدام الفصل'
                  : 'تظهر الرسائل بينكما فقط'}
              </p>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto space-y-3 max-h-[50vh] pl-1">
            {activeMessages.length === 0 ? (
              <div className="h-48 flex flex-col items-center justify-center text-center px-4">
                <div className="w-11 h-11 rounded-2xl bg-[#4c3718] flex items-center justify-center text-[#eab85b] mb-2.5">
                  <MessageSquareText className="w-5 h-5" />
                </div>
                <p className="text-sm text-[#9cb0be]">
                  لا توجد رسائل هنا بعد — اكتب أول رسالة الآن.
                </p>
              </div>
            ) : (
              activeMessages.map((msg) => {
                const isMine = msg.senderUid === currentUserUid;
                const canDelete = isMine || isAdmin;
                return (
                  <div
                    key={msg.id}
                    className={`flex ${isMine ? 'justify-start' : 'justify-end'}`}
                  >
                    <div
                      className={`max-w-[85%] sm:max-w-[78%] rounded-2xl px-4 py-2.5 border ${
                        isMine
                          ? 'bg-[#203747] border-[#84c1e4]/30 text-[#f0f5f9]'
                          : 'bg-[#1c2a35] border-[#273846] text-[#f0f5f9]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-4 mb-1">
                        <span
                          className={`text-xs font-bold ${
                            isMine ? 'text-[#84c1e4]' : 'text-[#eab85b]'
                          }`}
                        >
                          {isMine ? 'أنت' : msg.senderName}
                        </span>
                        <div className="flex items-center gap-2 text-[11px] text-[#738998] tabular-nums">
                          <span>{TOPIC_LABELS[msg.topic]}</span>
                          <span aria-hidden="true">·</span>
                          <span>{formatMessageTime(msg.createdAt)}</span>
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => void onDeleteMessage(msg.id)}
                              aria-label="حذف الرسالة"
                              className="opacity-70 hover:opacity-100 hover:text-[#f87171] cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                      <p className="text-sm leading-relaxed whitespace-pre-wrap break-words">
                        {msg.text}
                      </p>
                    </div>
                  </div>
                );
              })
            )}
            <div ref={bottomRef} />
          </div>

          {/* Composer */}
          <form onSubmit={(e) => void handleSubmit(e)} className="mt-4 pt-3 border-t border-[#273846] space-y-2">
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
              {(['general', 'visitation', 'friday', 'prep'] as MessageTopic[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTopic(t)}
                  className={`shrink-0 min-h-[30px] px-2.5 rounded-lg text-xs font-semibold cursor-pointer ${
                    topic === t
                      ? 'bg-[#4c3718] text-[#eab85b]'
                      : 'bg-[#1c2a35] text-[#9cb0be] hover:text-[#f0f5f9]'
                  }`}
                >
                  {TOPIC_LABELS[t]}
                </button>
              ))}
            </div>

            <div className="flex items-end gap-2">
              <textarea
                rows={1}
                maxLength={LIMITS.MESSAGE_TEXT}
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    void handleSubmit(e);
                  }
                }}
                placeholder={
                  selectedRecipientUid === 'all'
                    ? 'اكتب رسالة لكل الخدام...'
                    : `اكتب رسالة خاصة لـ ${selectedServant?.name ?? ''}...`
                }
                className="flex-1 min-h-[46px] max-h-28 px-4 py-3 rounded-2xl bg-[#0e171f] border border-[#273846] text-sm text-[#f0f5f9] placeholder:text-[#738998] focus:outline-none focus:border-[#84c1e4] resize-none"
              />
              <button
                type="submit"
                disabled={sending || !text.trim()}
                aria-label="إرسال"
                className="min-h-[46px] min-w-[46px] px-4 rounded-2xl bg-[#84c1e4] hover:bg-[#9ad0ee] text-[#0e171f] font-display font-bold text-sm inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-50"
              >
                {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                <span className="hidden sm:inline">إرسال</span>
              </button>
            </div>
            {error && <p role="alert" className="text-xs text-[#f87171]">{error}</p>}
          </form>
        </div>
      </div>
    </div>
  );
}
