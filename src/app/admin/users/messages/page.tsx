'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  getUsersListWithUnread,
  getMessagesForAdminWithUser,
  sendAdminToUserMessage,
  markUserMessagesAsRead,
} from '@/app/actions/user-message-actions';
import { playSoftNotificationTone } from '@/lib/soft-sound';
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  Search,
  Send,
  Paperclip,
  Loader2,
  Check,
  CheckCheck,
  Volume2,
  VolumeX,
  MessageSquare,
  Sparkles,
  FileText,
  X,
  RefreshCw,
  ArrowLeft,
  User as UserIcon,
  Palette,
} from 'lucide-react';
import { format, isToday, isYesterday } from 'date-fns';

interface UserListItem {
  id: string;
  name: string;
  email: string;
  role: 'user' | 'freelancer';
  unreadCount: number;
  latestMessageText: string | null;
  latestMessageTime: Date | string | null;
}

interface Message {
  id: number;
  senderId: string;
  senderType: 'user' | 'admin';
  receiverId: string;
  receiverType: 'user' | 'admin';
  message: string;
  attachmentUrl: string | null;
  isRead: boolean;
  createdAt: Date | string;
  updatedAt: Date | string;
}

type RoleFilter = 'all' | 'unread' | 'user' | 'freelancer';

function formatDayDivider(dateInput: Date | string): string {
  const date = new Date(dateInput);
  if (isToday(date)) return 'Today';
  if (isYesterday(date)) return 'Yesterday';
  return format(date, 'MMM d, yyyy');
}

function formatShortTime(dateInput: Date | string | null): string {
  if (!dateInput) return '';
  const date = new Date(dateInput);
  if (isToday(date)) return format(date, 'hh:mm a');
  if (isYesterday(date)) return 'Yesterday';
  return format(date, 'MMM d');
}

export default function AdminUsersMessagesPage() {
  const { toast } = useToast();

  const [users, setUsers] = useState<UserListItem[]>([]);
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<RoleFilter>('all');

  const [newMessage, setNewMessage] = useState('');
  const [attachmentUrl, setAttachmentUrl] = useState('');
  const [showLinkInput, setShowLinkInput] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [sending, setSending] = useState(false);

  const [muted, setMuted] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const selectedUserIdRef = useRef<string | null>(null);
  const prevTotalUnreadRef = useRef<number | null>(null);
  const prevMessageIdsRef = useRef<Set<number>>(new Set());
  const isInitialMessagesLoadRef = useRef(true);

  useEffect(() => {
    selectedUserIdRef.current = selectedUserId;
  }, [selectedUserId]);

  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, []);

  const fetchUsers = useCallback(
    async (silent = false) => {
      if (!silent) setLoadingUsers(true);
      try {
        const list = await getUsersListWithUnread();
        setUsers(list);

        const totalUnread = list.reduce((sum, u) => sum + (u.unreadCount || 0), 0);
        if (
          prevTotalUnreadRef.current !== null &&
          totalUnread > prevTotalUnreadRef.current
        ) {
          if (!muted) playSoftNotificationTone();
          const latestUnreadUser = list.find((u) => u.unreadCount > 0);
          toast({
            title: latestUnreadUser
              ? `New message from ${latestUnreadUser.name}`
              : 'New user message',
            description:
              latestUnreadUser?.latestMessageText?.slice(0, 80) ||
              'A user sent a new support message.',
          });
        }
        prevTotalUnreadRef.current = totalUnread;
      } catch (err) {
        console.error('Error fetching users:', err);
      } finally {
        if (!silent) setLoadingUsers(false);
      }
    },
    [muted, toast]
  );

  const fetchMessages = useCallback(
    async (userId: string, silent = false) => {
      if (!silent) setLoadingMessages(true);
      try {
        const data = await getMessagesForAdminWithUser(userId);
        const incomingUserMsgs = data.filter(
          (m) => m.senderType === 'user' && !prevMessageIdsRef.current.has(m.id)
        );

        if (!isInitialMessagesLoadRef.current && incomingUserMsgs.length > 0) {
          if (!muted) playSoftNotificationTone();
          setTimeout(scrollToBottom, 80);
        }

        prevMessageIdsRef.current = new Set(data.map((m) => m.id));
        isInitialMessagesLoadRef.current = false;
        setMessages(data);

        const hasUnreadFromUser = data.some(
          (m) => m.senderType === 'user' && !m.isRead
        );
        if (hasUnreadFromUser) {
          await markUserMessagesAsRead(userId, 'user');
          setUsers((prev) =>
            prev.map((u) => (u.id === userId ? { ...u, unreadCount: 0 } : u))
          );
        }
      } catch (err) {
        console.error('Error fetching messages:', err);
      } finally {
        if (!silent) setLoadingMessages(false);
      }
    },
    [muted, scrollToBottom]
  );

  useEffect(() => {
    fetchUsers(false);

    const interval = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      fetchUsers(true);
      if (selectedUserIdRef.current) {
        fetchMessages(selectedUserIdRef.current, true);
      }
    }, 15000);

    const handleVisibility = () => {
      if (!document.hidden) {
        fetchUsers(true);
        if (selectedUserIdRef.current) {
          fetchMessages(selectedUserIdRef.current, true);
        }
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [fetchUsers, fetchMessages]);

  const handleSelectUser = (userId: string) => {
    setSelectedUserId(userId);
    isInitialMessagesLoadRef.current = true;
    prevMessageIdsRef.current = new Set();
    fetchMessages(userId, false).then(() => {
      setTimeout(scrollToBottom, 120);
    });
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await fetch('/api/upload', { method: 'POST', body: formData });
      const data = await res.json();
      if (!res.ok || !data?.url) {
        throw new Error(data?.error || 'Upload failed');
      }
      setAttachmentUrl(data.url);
      toast({ title: 'Attachment ready', description: file.name });
    } catch (err) {
      toast({
        variant: 'destructive',
        title: 'Upload failed',
        description:
          err instanceof Error ? err.message : 'Could not upload file.',
      });
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSend = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!selectedUserId) return;
    const text = newMessage.trim();
    const link = attachmentUrl.trim();
    if (!text && !link) return;

    setSending(true);
    try {
      const res = await sendAdminToUserMessage(
        selectedUserId,
        text || 'Sent an attachment',
        link || undefined
      );
      if (res?.id) {
        setNewMessage('');
        setAttachmentUrl('');
        setShowLinkInput(false);
        await fetchMessages(selectedUserId, true);
        await fetchUsers(true);
        setTimeout(scrollToBottom, 80);
      } else {
        toast({
          variant: 'destructive',
          title: 'Failed to send',
          description: 'Could not deliver message.',
        });
      }
    } catch {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'Unexpected error while sending message.',
      });
    } finally {
      setSending(false);
    }
  };

  const selectedUser = useMemo(
    () => users.find((u) => u.id === selectedUserId) || null,
    [users, selectedUserId]
  );

  const totalUnreadCount = useMemo(
    () => users.reduce((sum, u) => sum + (u.unreadCount || 0), 0),
    [users]
  );

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter === 'unread' && u.unreadCount <= 0) return false;
      if (roleFilter === 'user' && u.role !== 'user') return false;
      if (roleFilter === 'freelancer' && u.role !== 'freelancer') return false;
      if (!q) return true;
      return (
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.latestMessageText || '').toLowerCase().includes(q)
      );
    });
  }, [users, roleFilter, searchQuery]);

  const groupedMessages = useMemo(() => {
    const groups: { label: string; items: Message[] }[] = [];
    for (const msg of messages) {
      const label = formatDayDivider(msg.createdAt);
      const last = groups[groups.length - 1];
      if (!last || last.label !== label) {
        groups.push({ label, items: [msg] });
      } else {
        last.items.push(msg);
      }
    }
    return groups;
  }, [messages]);

  return (
    <div className="h-[calc(100vh-110px)] min-h-[620px] flex flex-col gap-4">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-1">
        <div className="flex items-center gap-3">
          <div className="h-11 w-11 rounded-2xl bg-gradient-to-br from-violet-600 to-indigo-600 text-white flex items-center justify-center shadow-lg shadow-violet-200">
            <MessageSquare className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold tracking-tight text-slate-900">
                User Messages Inbox
              </h1>
              {totalUnreadCount > 0 && (
                <Badge className="rounded-full bg-rose-500 text-white border-0 px-2.5 py-0.5 text-xs">
                  {totalUnreadCount} unread
                </Badge>
              )}
            </div>
            <p className="text-xs text-slate-500">
              Client &amp; Designer conversations · Soft alerts · 15s smart sync
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              const next = !muted;
              setMuted(next);
              if (!next) playSoftNotificationTone(true);
            }}
            className="rounded-full border-slate-200 text-slate-600 hover:bg-slate-100"
          >
            {muted ? (
              <>
                <VolumeX className="h-4 w-4 mr-1.5 text-slate-400" />
                Muted
              </>
            ) : (
              <>
                <Volume2 className="h-4 w-4 mr-1.5 text-violet-600" />
                Soft Tone On
              </>
            )}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              fetchUsers(false);
              if (selectedUserId) fetchMessages(selectedUserId, false);
            }}
            className="rounded-full border-slate-200 text-slate-600 hover:bg-slate-100"
          >
            <RefreshCw className="h-4 w-4 mr-1.5" />
            Refresh
          </Button>
        </div>
      </div>

      {/* Main 2-Column Curved Container */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left: Conversation List */}
        <div
          className={`lg:col-span-4 xl:col-span-4 bg-white rounded-[2.25rem] border border-slate-200/80 shadow-xl shadow-slate-200/40 flex flex-col overflow-hidden ${
            selectedUser ? 'hidden lg:flex' : 'flex'
          }`}
        >
          <div className="p-4 border-b border-slate-100 space-y-3 bg-gradient-to-b from-slate-50/80 to-white">
            <div className="relative">
              <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by name, email or message..."
                className="pl-10 rounded-full bg-slate-100/80 border-0 focus-visible:ring-2 focus-visible:ring-violet-500/30 h-10 text-sm"
              />
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'unread', label: 'Unread' },
                  { id: 'user', label: 'Clients' },
                  { id: 'freelancer', label: 'Designers' },
                ] as { id: RoleFilter; label: string }[]
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setRoleFilter(tab.id)}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium transition-all whitespace-nowrap ${
                    roleFilter === tab.id
                      ? 'bg-slate-900 text-white shadow-sm'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-2.5 space-y-1.5">
            {loadingUsers ? (
              <div className="h-48 flex items-center justify-center text-slate-400 text-sm gap-2">
                <Loader2 className="h-4 w-4 animate-spin" />
                Loading conversations...
              </div>
            ) : filteredUsers.length === 0 ? (
              <div className="h-48 flex flex-col items-center justify-center text-center px-6 text-slate-400">
                <MessageSquare className="h-8 w-8 mb-2 opacity-40" />
                <p className="text-sm font-medium text-slate-600">
                  No conversations found
                </p>
                <p className="text-xs mt-1">
                  Try clearing your search or filter.
                </p>
              </div>
            ) : (
              filteredUsers.map((u) => {
                const active = u.id === selectedUserId;
                const isDesigner = u.role === 'freelancer';
                return (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => handleSelectUser(u.id)}
                    className={`w-full text-left p-3 rounded-2xl transition-all flex items-start gap-3 ${
                      active
                        ? 'bg-gradient-to-r from-violet-50 to-indigo-50/70 ring-1 ring-violet-200 shadow-sm'
                        : 'hover:bg-slate-50'
                    }`}
                  >
                    <div
                      className={`h-10 w-10 rounded-2xl shrink-0 flex items-center justify-center font-semibold text-sm ${
                        isDesigner
                          ? 'bg-violet-100 text-violet-700'
                          : 'bg-sky-100 text-sky-700'
                      }`}
                    >
                      {u.name?.charAt(0)?.toUpperCase() || 'U'}
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-sm text-slate-900 truncate">
                          {u.name}
                        </span>
                        <span className="text-[11px] text-slate-400 shrink-0">
                          {formatShortTime(u.latestMessageTime)}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5 mt-0.5">
                        <span
                          className={`inline-flex items-center gap-1 text-[10px] font-medium px-2 py-0.5 rounded-full ${
                            isDesigner
                              ? 'bg-violet-100/80 text-violet-700'
                              : 'bg-sky-100/80 text-sky-700'
                          }`}
                        >
                          {isDesigner ? (
                            <Palette className="h-2.5 w-2.5" />
                          ) : (
                            <UserIcon className="h-2.5 w-2.5" />
                          )}
                          {isDesigner ? 'Designer' : 'Client'}
                        </span>
                        <span className="text-[11px] text-slate-400 truncate">
                          {u.email}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-2 mt-1.5">
                        <p className="text-xs text-slate-500 truncate">
                          {u.latestMessageText || 'No messages yet'}
                        </p>
                        {u.unreadCount > 0 && (
                          <span className="shrink-0 min-w-[20px] h-5 px-1.5 rounded-full bg-rose-500 text-white text-[11px] font-semibold flex items-center justify-center shadow-sm">
                            {u.unreadCount}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right: Active Chat Panel */}
        <div
          className={`lg:col-span-8 xl:col-span-8 bg-white rounded-[2.25rem] border border-slate-200/80 shadow-xl shadow-slate-200/40 flex flex-col overflow-hidden ${
            selectedUser ? 'flex' : 'hidden lg:flex'
          }`}
        >
          {!selectedUser ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center p-8 bg-gradient-to-b from-slate-50/50 to-white">
              <div className="h-16 w-16 rounded-3xl bg-gradient-to-br from-violet-100 to-indigo-100 text-violet-600 flex items-center justify-center mb-4 shadow-inner">
                <Sparkles className="h-7 w-7" />
              </div>
              <h2 className="text-lg font-semibold text-slate-800">
                Select a conversation
              </h2>
              <p className="text-sm text-slate-500 max-w-sm mt-1">
                Pick a client or designer from the left to view their message
                history, share files, and reply in real time.
              </p>
            </div>
          ) : (
            <>
              {/* Chat Header */}
              <div className="px-5 py-4 border-b border-slate-100 bg-gradient-to-r from-slate-900 via-indigo-950 to-violet-950 text-white flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => setSelectedUserId(null)}
                    className="lg:hidden rounded-full text-white/80 hover:text-white hover:bg-white/10"
                  >
                    <ArrowLeft className="h-5 w-5" />
                  </Button>
                  <div className="h-10 w-10 rounded-2xl bg-white/15 backdrop-blur flex items-center justify-center font-semibold text-sm shrink-0">
                    {selectedUser.name?.charAt(0)?.toUpperCase() || 'U'}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h2 className="font-semibold text-sm sm:text-base truncate">
                        {selectedUser.name}
                      </h2>
                      <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-white/15 text-white/90">
                        {selectedUser.role === 'freelancer'
                          ? 'Designer'
                          : 'Client'}
                      </span>
                    </div>
                    <p className="text-xs text-white/70 truncate">
                      {selectedUser.email}
                    </p>
                  </div>
                </div>

                <div className="hidden sm:flex items-center gap-1.5 text-[11px] text-emerald-300 bg-white/10 px-3 py-1 rounded-full">
                  <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                  Live Support
                </div>
              </div>

              {/* Messages Feed */}
              <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 space-y-5 bg-gradient-to-b from-slate-50/70 to-white">
                {loadingMessages ? (
                  <div className="h-full flex items-center justify-center text-slate-400 gap-2 text-sm">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Loading messages...
                  </div>
                ) : messages.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-center text-slate-400">
                    <MessageSquare className="h-9 w-9 mb-2 opacity-35" />
                    <p className="text-sm font-medium text-slate-600">
                      No messages yet with {selectedUser.name}
                    </p>
                    <p className="text-xs mt-1">
                      Send a friendly hello below to start the conversation.
                    </p>
                  </div>
                ) : (
                  groupedMessages.map((group) => (
                    <div key={group.label} className="space-y-3">
                      <div className="flex items-center justify-center">
                        <span className="text-[11px] font-medium text-slate-500 bg-slate-100/90 px-3 py-1 rounded-full">
                          {group.label}
                        </span>
                      </div>

                      {group.items.map((msg) => {
                        const isAdmin = msg.senderType === 'admin';
                        return (
                          <div
                            key={msg.id}
                            className={`flex ${
                              isAdmin ? 'justify-end' : 'justify-start'
                            }`}
                          >
                            <div
                              className={`max-w-[82%] sm:max-w-[70%] rounded-3xl px-4 py-3 shadow-sm ${
                                isAdmin
                                  ? 'bg-gradient-to-br from-violet-600 to-indigo-600 text-white rounded-br-md shadow-violet-200/60'
                                  : 'bg-white border border-slate-200/80 text-slate-800 rounded-bl-md'
                              }`}
                            >
                              <p className="text-sm whitespace-pre-wrap leading-relaxed break-words">
                                {msg.message}
                              </p>

                              {msg.attachmentUrl && (
                                <a
                                  href={msg.attachmentUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className={`mt-2 inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-full transition-colors ${
                                    isAdmin
                                      ? 'bg-white/15 text-white hover:bg-white/25'
                                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                                  }`}
                                >
                                  <FileText className="h-3.5 w-3.5" />
                                  View Attachment
                                </a>
                              )}

                              <div
                                className={`mt-1.5 flex items-center justify-end gap-1 text-[10px] ${
                                  isAdmin ? 'text-white/75' : 'text-slate-400'
                                }`}
                              >
                                <span>
                                  {format(new Date(msg.createdAt), 'hh:mm a')}
                                </span>
                                {isAdmin &&
                                  (msg.isRead ? (
                                    <CheckCheck className="h-3.5 w-3.5 text-emerald-200" />
                                  ) : (
                                    <Check className="h-3.5 w-3.5" />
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
                onSubmit={handleSend}
                className="p-4 border-t border-slate-100 bg-white space-y-2.5"
              >
                {attachmentUrl && (
                  <div className="flex items-center justify-between gap-2 px-3.5 py-2 rounded-2xl bg-violet-50 border border-violet-200 text-xs text-violet-800">
                    <span className="truncate flex items-center gap-1.5">
                      <FileText className="h-3.5 w-3.5 shrink-0" />
                      {attachmentUrl}
                    </span>
                    <button
                      type="button"
                      onClick={() => setAttachmentUrl('')}
                      className="p-1 rounded-full hover:bg-violet-100"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}

                {showLinkInput && !attachmentUrl && (
                  <div className="flex items-center gap-2">
                    <Input
                      value={attachmentUrl}
                      onChange={(e) => setAttachmentUrl(e.target.value)}
                      placeholder="Paste attachment URL (https://...)"
                      className="rounded-full text-xs h-9 bg-slate-50 border-slate-200"
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setShowLinkInput(false)}
                      className="rounded-full text-xs"
                    >
                      Cancel
                    </Button>
                  </div>
                )}

                <div className="flex items-center gap-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    disabled={uploading}
                    onClick={() => fileInputRef.current?.click()}
                    title="Upload file"
                    className="rounded-full h-11 w-11 shrink-0 border-slate-200 text-slate-600 hover:bg-slate-100"
                  >
                    {uploading ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Paperclip className="h-4 w-4" />
                    )}
                  </Button>

                  <Input
                    value={newMessage}
                    onChange={(e) => setNewMessage(e.target.value)}
                    placeholder={`Reply to ${selectedUser.name}...`}
                    className="flex-1 rounded-full h-11 px-4 bg-slate-100/80 border-0 focus-visible:ring-2 focus-visible:ring-violet-500/30 text-sm"
                  />

                  <Button
                    type="submit"
                    disabled={
                      sending || (!newMessage.trim() && !attachmentUrl.trim())
                    }
                    className="rounded-full h-11 px-5 bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-700 hover:to-indigo-700 text-white shadow-md shadow-violet-200 shrink-0"
                  >
                    {sending ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <>
                        <Send className="h-4 w-4 mr-1.5" />
                        Send
                      </>
                    )}
                  </Button>
                </div>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
