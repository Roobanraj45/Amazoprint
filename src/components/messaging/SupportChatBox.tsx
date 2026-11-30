'use client';

import React, { useEffect, useMemo, useRef, useState, useTransition } from 'react';
import { format, isToday, isYesterday } from 'date-fns';
import {
  Bell,
  BellOff,
  Check,
  CheckCheck,
  Download,
  FileText,
  ImagePlus,
  Loader2,
  MessageSquare,
  Paperclip,
  RefreshCw,
  Send,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  getMessagesForUser,
  markUserMessagesAsRead,
  sendUserMessage,
} from '@/app/actions/user-message-actions';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';
import { playSoftNotificationTone } from '@/lib/soft-sound';
import { cn } from '@/lib/utils';

interface Message {
  id: number;
  senderId: string;
  senderType: 'user' | 'admin';
  receiverId: string;
  receiverType: 'user' | 'admin';
  message: string;
  attachmentUrl: string | null;
  isRead: boolean;
  createdAt: Date;
  updatedAt: Date;
}

interface SupportChatBoxProps {
  title: string;
  subtitle: string;
  emptySubtitle: string;
  accent?: 'blue' | 'violet';
}

function formatDayLabel(date: Date): string {
  if (isToday(date)) return 'Today';
  if (isYesterday(date)) return 'Yesterday';
  return format(date, 'dd MMM yyyy');
}

function isImageUrl(url: string): boolean {
  return /\.(jpe?g|png|webp|gif|svg)(\?.*)?$/i.test(url);
}

export function SupportChatBox({
  title,
  subtitle,
  emptySubtitle,
  accent = 'violet',
}: SupportChatBoxProps) {
  const { toast } = useToast();
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputText, setInputText] = useState('');
  const [attachmentUrl, setAttachmentUrl] = useState('');
  const [showAttachmentInput, setShowAttachmentInput] = useState(false);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [isLoading, setIsLoading] = useState(true);
  const [isSending, startSendingTransition] = useTransition();

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const knownMaxIdRef = useRef<number>(0);
  const initializedRef = useRef(false);

  const fetchMessages = async (showLoader = false) => {
    if (showLoader) setIsLoading(true);
    try {
      const data = (await getMessagesForUser()) as Message[];
      setMessages(data);

      const latestAdminMsg = [...data]
        .reverse()
        .find((m) => m.senderType === 'admin');

      if (initializedRef.current && latestAdminMsg && latestAdminMsg.id > knownMaxIdRef.current) {
        if (soundEnabled) playSoftNotificationTone();
        toast({
          title: 'New Support Message',
          description: latestAdminMsg.message.slice(0, 80) || 'Sent an attachment',
        });
      }

      const maxId = data.reduce((max, m) => (m.id > max ? m.id : max), 0);
      knownMaxIdRef.current = maxId;
      initializedRef.current = true;

      const unreadAdmin = data.filter((m) => m.senderType === 'admin' && !m.isRead);
      if (unreadAdmin.length > 0) {
        await markUserMessagesAsRead(unreadAdmin[0].senderId, 'admin');
      }
    } catch (error) {
      console.error('Failed to load messages:', error);
    } finally {
      if (showLoader) setIsLoading(false);
    }
  };

  // Visibility-aware 15s polling (never hits frequently or in background)
  useEffect(() => {
    fetchMessages(true);
    const interval = setInterval(() => {
      if (typeof document !== 'undefined' && !document.hidden) {
        fetchMessages(false);
      }
    }, 15000);

    const onVisibility = () => {
      if (!document.hidden) fetchMessages(false);
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [soundEnabled]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const handleFileUpload = async (file?: File) => {
    if (!file) return;
    setUploadingFile(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('folder', 'chat-attachments');
      const res = await fetch('/api/upload', { method: 'POST', body: formData });
      const data = await res.json();
      if (!res.ok || !data.url) throw new Error(data.error || 'Upload failed');
      setAttachmentUrl(data.url);
      toast({ title: 'Attachment ready', description: file.name });
    } catch (err: any) {
      toast({ variant: 'destructive', title: 'Upload failed', description: err.message });
    } finally {
      setUploadingFile(false);
    }
  };

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim() && !attachmentUrl.trim()) return;

    const msg = inputText.trim();
    const att = attachmentUrl.trim();
    setInputText('');
    setAttachmentUrl('');
    setShowAttachmentInput(false);

    startSendingTransition(async () => {
      try {
        await sendUserMessage(msg || 'Sent an attachment', att || undefined);
        await fetchMessages(false);
      } catch (error: any) {
        toast({
          variant: 'destructive',
          title: 'Failed to send',
          description: error.message || 'Please try again.',
        });
      }
    });
  };

  const groupedMessages = useMemo(() => {
    const groups: Array<{ day: string; items: Message[] }> = [];
    for (const msg of messages) {
      const day = formatDayLabel(new Date(msg.createdAt));
      const last = groups[groups.length - 1];
      if (last && last.day === day) {
        last.items.push(msg);
      } else {
        groups.push({ day, items: [msg] });
      }
    }
    return groups;
  }, [messages]);

  return (
    <div className="flex flex-col h-[calc(100vh-8rem)] max-w-5xl mx-auto bg-white dark:bg-zinc-950 rounded-[2.25rem] border border-purple-100/80 dark:border-zinc-800 overflow-hidden shadow-xl shadow-purple-900/5">
      {/* Curved Gradient Header */}
      <div
        className={cn(
          'flex items-center justify-between px-6 py-4 text-white shrink-0',
          accent === 'blue'
            ? 'bg-gradient-to-r from-[#061033] via-[#091642] to-[#1e3a8a]'
            : 'bg-gradient-to-r from-[#061033] via-[#091642] to-[#4c1d95]'
        )}
      >
        <div className="flex items-center gap-3.5">
          <div className="h-11 w-11 rounded-2xl bg-white/15 border border-white/20 flex items-center justify-center shrink-0">
            <ShieldCheck className="h-5 w-5 text-emerald-300" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold tracking-tight">{title}</h2>
              <span className="inline-flex items-center gap-1 text-[10px] font-bold bg-emerald-500/20 text-emerald-200 px-2 py-0.5 rounded-full">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                Online
              </span>
            </div>
            <p className="text-xs text-purple-100/80">{subtitle}</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setSoundEnabled((s) => !s)}
            title={soundEnabled ? 'Mute notification chime' : 'Enable soft chime'}
            className="rounded-full h-9 w-9 p-0 text-white/80 hover:text-white hover:bg-white/10"
          >
            {soundEnabled ? <Bell className="h-4 w-4" /> : <BellOff className="h-4 w-4" />}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => fetchMessages(true)}
            disabled={isLoading}
            className="rounded-full bg-white/10 hover:bg-white/20 text-white text-xs font-bold gap-1.5 px-3.5 h-9"
          >
            <RefreshCw className={cn('h-3.5 w-3.5', isLoading && 'animate-spin')} />
            Refresh
          </Button>
        </div>
      </div>

      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 space-y-5 bg-gradient-to-b from-slate-50/70 to-white dark:bg-zinc-950">
        {isLoading && messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full gap-2 text-slate-400">
            <Loader2 className="h-7 w-7 animate-spin text-purple-600" />
            <p className="text-xs font-semibold">Loading conversation...</p>
          </div>
        ) : messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-center space-y-3 py-10">
            <div className="w-14 h-14 rounded-3xl bg-purple-50 text-purple-600 flex items-center justify-center">
              <MessageSquare className="h-7 w-7" />
            </div>
            <div>
              <p className="text-sm font-bold text-slate-800">No messages yet</p>
              <p className="text-xs text-slate-500 max-w-xs mt-1">{emptySubtitle}</p>
            </div>
          </div>
        ) : (
          groupedMessages.map((group) => (
            <div key={group.day} className="space-y-3">
              <div className="flex justify-center">
                <span className="px-3 py-0.5 rounded-full bg-slate-100 text-slate-500 text-[10px] font-bold">
                  {group.day}
                </span>
              </div>

              {group.items.map((msg) => {
                const isMine = msg.senderType === 'user';
                return (
                  <div
                    key={msg.id}
                    className={cn('flex items-end gap-2', isMine ? 'justify-end' : 'justify-start')}
                  >
                    {!isMine && (
                      <div className="w-7 h-7 rounded-full bg-purple-100 text-purple-700 font-bold text-[10px] flex items-center justify-center shrink-0">
                        AP
                      </div>
                    )}

                    <div
                      className={cn(
                        'max-w-[78%] sm:max-w-[68%] px-4 py-2.5 shadow-xs space-y-1.5',
                        isMine
                          ? 'bg-gradient-to-br from-purple-600 to-violet-700 text-white rounded-3xl rounded-br-md'
                          : 'bg-white border border-slate-200/80 text-slate-800 rounded-3xl rounded-bl-md'
                      )}
                    >
                      {msg.message && (
                        <p className="text-xs sm:text-sm leading-relaxed whitespace-pre-wrap">
                          {msg.message}
                        </p>
                      )}

                      {msg.attachmentUrl && (
                        <a
                          href={msg.attachmentUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={cn(
                            'flex items-center gap-2 p-2 rounded-2xl border text-xs font-semibold transition-colors',
                            isMine
                              ? 'bg-white/10 border-white/20 text-white hover:bg-white/20'
                              : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                          )}
                        >
                          {isImageUrl(msg.attachmentUrl) ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={msg.attachmentUrl}
                              alt="Attachment"
                              className="w-12 h-12 rounded-xl object-cover shrink-0"
                            />
                          ) : (
                            <FileText className="h-4 w-4 shrink-0" />
                          )}
                          <span className="truncate flex-1">View Attachment</span>
                          <Download className="h-3.5 w-3.5 shrink-0" />
                        </a>
                      )}

                      <div
                        className={cn(
                          'flex items-center justify-end gap-1 text-[10px]',
                          isMine ? 'text-purple-100/80' : 'text-slate-400'
                        )}
                      >
                        <span>{format(new Date(msg.createdAt), 'HH:mm')}</span>
                        {isMine &&
                          (msg.isRead ? (
                            <CheckCheck className="h-3 w-3 text-emerald-300" />
                          ) : (
                            <Check className="h-3 w-3" />
                          ))}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ))
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Composer */}
      <form
        onSubmit={handleSendMessage}
        className="px-4 sm:px-6 py-3.5 bg-white dark:bg-zinc-900 border-t border-slate-100 dark:border-zinc-800 space-y-2.5 shrink-0"
      >
        {(showAttachmentInput || attachmentUrl) && (
          <div className="flex items-center gap-2 bg-purple-50/70 border border-purple-100 rounded-2xl px-3 py-2">
            <Input
              value={attachmentUrl}
              onChange={(e) => setAttachmentUrl(e.target.value)}
              placeholder="Paste attachment URL or upload a file..."
              className="h-8 text-xs bg-white rounded-xl"
            />
            <button
              type="button"
              onClick={() => {
                setAttachmentUrl('');
                setShowAttachmentInput(false);
              }}
              className="p-1 text-slate-400 hover:text-rose-600"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        <input
          ref={fileInputRef}
          type="file"
          className="hidden"
          onChange={(e) => handleFileUpload(e.target.files?.[0])}
        />

        <div className="flex items-center gap-2 bg-slate-100/90 dark:bg-zinc-800 rounded-full pl-3 pr-1.5 py-1.5">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={uploadingFile}
            title="Upload file"
            className="p-2 rounded-full text-slate-500 hover:text-purple-700 hover:bg-white transition-colors"
          >
            {uploadingFile ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <ImagePlus className="h-4 w-4" />
            )}
          </button>
          <button
            type="button"
            onClick={() => setShowAttachmentInput((v) => !v)}
            title="Attach link"
            className="p-2 rounded-full text-slate-500 hover:text-purple-700 hover:bg-white transition-colors"
          >
            <Paperclip className="h-4 w-4" />
          </button>

          <Input
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder="Write a message to support..."
            className="flex-1 border-0 shadow-none focus-visible:ring-0 bg-transparent text-sm h-9"
          />

          <Button
            type="submit"
            disabled={isSending || uploadingFile || (!inputText.trim() && !attachmentUrl.trim())}
            className="rounded-full h-9 px-4 bg-gradient-to-r from-purple-600 to-violet-700 hover:from-purple-700 hover:to-violet-800 text-white font-bold text-xs gap-1.5"
          >
            {isSending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
            Send
          </Button>
        </div>
      </form>
    </div>
  );
}
