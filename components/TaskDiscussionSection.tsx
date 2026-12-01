import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
  Image,
  ScrollView,
} from 'react-native';
import {
  MessageSquare,
  History,
  Send,
  RefreshCw,
  Trash2,
  RotateCcw,
  Lock,
} from 'lucide-react-native';
import { TaskNote, WorkspaceLog, User } from '../types';
import { useThemeStore, ThemeColors } from '../stores/useThemeStore';
import {
  discussionService,
  formatLogActionType,
  formatLogMessageLocalized,
  formatLogValueLabel,
} from '../services/discussion.service';
import {
  translate as tr,
  useTranslation as useSystemTranslation,
} from '../i18n';

interface TaskDiscussionSectionProps {
  taskId: number;
  taskTitle: string;
  currentUserId?: number;
  members?: User[];
  taskStatus?: string;
  isDone?: boolean;
  visible?: boolean;
}

const AVATAR_COLORS = [
  '#5E4DB2',
  '#0052CC',
  '#00875A',
  '#E65100',
  '#C2185B',
  '#0284C7',
];

export const TaskDiscussionSection: React.FC<TaskDiscussionSectionProps> = ({
  taskId,
  taskTitle,
  currentUserId,
  members = [],
  taskStatus,
  isDone = false,
  visible = true,
}) => {
  const { colors, isDark } = useThemeStore();
  const { locale } = useSystemTranslation();
  const styles = useMemo(() => getStyles(colors, isDark), [colors, isDark]);

  const [activeSubTab, setActiveSubTab] = useState<'discussion' | 'logs'>(
    'discussion'
  );
  const [notes, setNotes] = useState<TaskNote[]>([]);
  const [logs, setLogs] = useState<WorkspaceLog[]>([]);
  const [newComment, setNewComment] = useState('');
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // 8-second Undo Delete state
  const [undoDelete, setUndoDelete] = useState<{
    note: TaskNote;
    countdown: number;
  } | null>(null);
  const undoTimerRef = useRef<{
    timeout: ReturnType<typeof setTimeout>;
    interval: ReturnType<typeof setInterval>;
  } | null>(null);
  const pendingDeletedIdRef = useRef<number | null>(null);

  const isTaskLocked = Boolean(
    isDone || taskStatus?.toUpperCase() === 'DONE'
  );

  const fetchDiscussionData = async (silent = false) => {
    if (!taskId) return;
    if (!silent) setLoading(true);
    try {
      const [fetchedNotes, fetchedLogs] = await Promise.all([
        discussionService.getNotesByTaskId(taskId),
        discussionService.getLogsByTaskId(taskId),
      ]);
      const hiddenId = pendingDeletedIdRef.current;
      setNotes(
        hiddenId ? fetchedNotes.filter((n) => n.id !== hiddenId) : fetchedNotes
      );
      setLogs(fetchedLogs);
    } catch (err) {
      console.warn('Error fetching task notes/logs:', err);
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    if (!visible || !taskId) return;
    fetchDiscussionData(false);

    const timer = setInterval(() => {
      fetchDiscussionData(true);
    }, 4000);

    return () => {
      clearInterval(timer);
    };
  }, [taskId, visible, taskStatus]);

  useEffect(() => {
    return () => {
      if (undoTimerRef.current) {
        clearTimeout(undoTimerRef.current.timeout);
        clearInterval(undoTimerRef.current.interval);
      }
    };
  }, []);

  const getMemberInfo = (userId: number) => {
    const member = members.find((m) => m.id === userId);
    const name =
      member?.fullName ||
      member?.displayName ||
      member?.username ||
      (userId === currentUserId
        ? tr('Bạn')
        : tr('Thành viên #{0}', { 0: userId }));
    const clean = name.trim();
    const parts = clean.split(/\s+/);
    const initials =
      parts.length >= 2
        ? (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
        : clean.substring(0, 2).toUpperCase();
    return {
      name,
      initials,
      avatar: member?.avatarUrl || null,
      color: AVATAR_COLORS[userId % AVATAR_COLORS.length],
    };
  };

  const formatTimestamp = (dateStr?: string) => {
    if (!dateStr) return '';
    try {
      const date = new Date(dateStr);
      return date.toLocaleString(locale, {
        hour: '2-digit',
        minute: '2-digit',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      });
    } catch {
      return dateStr;
    }
  };

  const handleRequestDelete = (note: TaskNote) => {
    Alert.alert(
      tr('Xác nhận xóa thảo luận'),
      tr(
        'Bạn có chắc chắn muốn xóa thảo luận này không? Bạn vẫn có thể hoàn tác trong vòng 8 giây sau khi bấm xóa.'
      ),
      [
        { text: tr('Hủy'), style: 'cancel' },
        {
          text: tr('Xóa thảo luận'),
          style: 'destructive',
          onPress: () => executeDeleteWithUndo(note),
        },
      ]
    );
  };

  const executeDeleteWithUndo = (targetNote: TaskNote) => {
    // Commit any previous pending undo immediately before starting a new one
    if (undoTimerRef.current) {
      clearTimeout(undoTimerRef.current.timeout);
      clearInterval(undoTimerRef.current.interval);
      undoTimerRef.current = null;
      if (pendingDeletedIdRef.current) {
        void discussionService
          .deleteNote(pendingDeletedIdRef.current, currentUserId)
          .catch(() => {});
      }
    }

    pendingDeletedIdRef.current = targetNote.id;
    setNotes((prev) => prev.filter((n) => n.id !== targetNote.id));

    let count = 8;
    setUndoDelete({ note: targetNote, countdown: count });

    const interval = setInterval(() => {
      count -= 1;
      if (count <= 0) {
        clearInterval(interval);
      } else {
        setUndoDelete((prev) =>
          prev && prev.note.id === targetNote.id
            ? { ...prev, countdown: count }
            : null
        );
      }
    }, 1000);

    const timeout = setTimeout(async () => {
      clearInterval(interval);
      setUndoDelete((prev) => (prev?.note.id === targetNote.id ? null : prev));
      undoTimerRef.current = null;
      pendingDeletedIdRef.current = null;
      try {
        await discussionService.deleteNote(targetNote.id, currentUserId);
      } catch (err) {
        console.warn('Failed to permanently delete note:', err);
      }
    }, 8000);

    undoTimerRef.current = { timeout, interval };
  };

  const handleUndoDelete = () => {
    if (!undoDelete) return;
    if (undoTimerRef.current) {
      clearTimeout(undoTimerRef.current.timeout);
      clearInterval(undoTimerRef.current.interval);
      undoTimerRef.current = null;
    }
    const restored = undoDelete.note;
    pendingDeletedIdRef.current = null;
    setNotes((prev) =>
      prev.some((n) => n.id === restored.id) ? prev : [...prev, restored]
    );
    setUndoDelete(null);
  };

  const handleSendComment = async () => {
    const trimmed = newComment.trim();
    if (!trimmed || submitting || isTaskLocked) return;

    try {
      setSubmitting(true);
      const authorId = currentUserId || 1;
      const created = await discussionService.createNote(taskId, {
        authorId,
        noteContent: trimmed,
      });
      setNotes((prev) =>
        prev.some((n) => n.id === created.id) ? prev : [...prev, created]
      );
      setNewComment('');
    } catch {
      Alert.alert(tr('Lỗi'), tr('Không thể gửi thảo luận. Vui lòng thử lại!'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={styles.container}>
      {/* Sub-tab Header */}
      <View style={styles.tabHeader}>
        <View style={styles.tabsLeft}>
          <TouchableOpacity
            style={[
              styles.subTabBtn,
              activeSubTab === 'discussion' && styles.subTabBtnActive,
            ]}
            onPress={() => setActiveSubTab('discussion')}
            activeOpacity={0.75}
          >
            <MessageSquare
              size={14}
              color={
                activeSubTab === 'discussion' ? colors.primary : colors.subText
              }
            />
            <Text
              style={[
                styles.subTabText,
                activeSubTab === 'discussion' && styles.subTabTextActive,
              ]}
            >
              {tr('Thảo luận')} ({notes.length})
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.subTabBtn,
              activeSubTab === 'logs' && styles.subTabBtnActive,
            ]}
            onPress={() => setActiveSubTab('logs')}
            activeOpacity={0.75}
          >
            <History
              size={14}
              color={activeSubTab === 'logs' ? colors.primary : colors.subText}
            />
            <Text
              style={[
                styles.subTabText,
                activeSubTab === 'logs' && styles.subTabTextActive,
              ]}
            >
              {tr('Nhật ký thay đổi')} ({logs.length})
            </Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          style={styles.refreshBtn}
          onPress={() => fetchDiscussionData(false)}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator size="small" color={colors.primary} />
          ) : (
            <RefreshCw size={14} color={colors.subText} />
          )}
        </TouchableOpacity>
      </View>

      {/* Body */}
      <View style={styles.body}>
        {/* Undo Delete Banner */}
        {undoDelete && (
          <View style={styles.undoBanner}>
            <Text style={styles.undoText}>
              {tr('Đã xóa thảo luận ({0}s)', { 0: undoDelete.countdown })}
            </Text>
            <TouchableOpacity
              style={styles.undoBtn}
              onPress={handleUndoDelete}
              activeOpacity={0.8}
            >
              <RotateCcw size={12} color="#FFFFFF" />
              <Text style={styles.undoBtnText}>{tr('Hoàn tác')}</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* TAB 1: DISCUSSIONS */}
        {activeSubTab === 'discussion' && (
          <View style={styles.sectionStack}>
            {notes.length === 0 ? (
              <Text style={styles.emptyHint}>
                {tr(
                  'Chưa có trao đổi nào trên công việc này. Hãy để lại thảo luận đầu tiên bên dưới.'
                )}
              </Text>
            ) : (
              <View style={styles.listStack}>
                {notes.map((note) => {
                  const author = getMemberInfo(note.authorId);
                  const isMe = Boolean(
                    currentUserId && note.authorId === currentUserId
                  );

                  return (
                    <View
                      key={note.id}
                      style={[
                        styles.noteCard,
                        isMe && styles.noteCardMine,
                      ]}
                    >
                      <View style={styles.noteTopRow}>
                        <View style={styles.authorLeft}>
                          {author.avatar ? (
                            <Image
                              source={{ uri: author.avatar }}
                              style={styles.avatarImg}
                            />
                          ) : (
                            <View
                              style={[
                                styles.avatarCircle,
                                {
                                  backgroundColor: isMe
                                    ? '#2563EB'
                                    : author.color,
                                },
                              ]}
                            >
                              <Text style={styles.avatarText}>
                                {author.initials}
                              </Text>
                            </View>
                          )}
                          <Text style={styles.authorName} numberOfLines={1}>
                            {author.name}
                          </Text>
                          {isMe && (
                            <View style={styles.meBadge}>
                              <Text style={styles.meBadgeText}>{tr('Bạn')}</Text>
                            </View>
                          )}
                        </View>

                        <View style={styles.noteMetaRight}>
                          <Text style={styles.timestampText}>
                            {formatTimestamp(note.createdAt)}
                          </Text>
                          {isMe && (
                            <TouchableOpacity
                              onPress={() => handleRequestDelete(note)}
                              style={styles.deleteBtn}
                            >
                              <Trash2 size={13} color={colors.subText} />
                            </TouchableOpacity>
                          )}
                        </View>
                      </View>

                      <Text style={styles.noteContent}>{note.noteContent}</Text>
                    </View>
                  );
                })}
              </View>
            )}

            {/* Locked or Compose Box */}
            {isTaskLocked ? (
              <View style={styles.lockedBanner}>
                <Lock size={14} color={colors.subText} />
                <Text style={styles.lockedText}>
                  {tr(
                    'Công việc này đã hoàn thành. Mục thảo luận đã được khóa để lưu trữ hồ sơ.'
                  )}
                </Text>
              </View>
            ) : (
              <View style={styles.composeArea}>
                {/* Quick Reply Chips */}
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.quickChipsScroll}
                >
                  <Text style={styles.quickLabel}>{tr('Gợi ý nhanh:')}</Text>
                  <TouchableOpacity
                    style={styles.quickChip}
                    onPress={() =>
                      setNewComment(
                        tr(
                          '⚡ Nhắc nhở: Vui lòng đẩy nhanh tiến độ công việc này nhé!'
                        )
                      )
                    }
                  >
                    <Text style={styles.quickChipText}>
                      {tr('⚡ Nhắc đẩy nhanh')}
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.quickChip}
                    onPress={() =>
                      setNewComment(
                        tr(
                          '📋 Xin cập nhật tình hình tiến độ hiện tại của task này.'
                        )
                      )
                    }
                  >
                    <Text style={styles.quickChipText}>
                      {tr('📋 Cập nhật tiến độ')}
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.quickChip}
                    onPress={() =>
                      setNewComment(
                        tr(
                          '🔍 Bạn có đang gặp vướng mắc kỹ thuật cần hỗ trợ không?'
                        )
                      )
                    }
                  >
                    <Text style={styles.quickChipText}>
                      {tr('🔍 Hỗ trợ vướng mắc')}
                    </Text>
                  </TouchableOpacity>
                </ScrollView>

                {/* Input + Send Row */}
                <View style={styles.inputRow}>
                  <TextInput
                    style={styles.commentInput}
                    value={newComment}
                    onChangeText={setNewComment}
                    placeholder={tr('Nhập nội dung thảo luận...')}
                    placeholderTextColor={colors.mutedText}
                    multiline
                    maxLength={1000}
                  />
                  <TouchableOpacity
                    style={[
                      styles.sendBtn,
                      (submitting || !newComment.trim()) &&
                        styles.sendBtnDisabled,
                    ]}
                    onPress={handleSendComment}
                    disabled={submitting || !newComment.trim()}
                    activeOpacity={0.8}
                  >
                    {submitting ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <>
                        <Send size={13} color="#FFFFFF" />
                        <Text style={styles.sendBtnText}>{tr('Gửi')}</Text>
                      </>
                    )}
                  </TouchableOpacity>
                </View>
              </View>
            )}
          </View>
        )}

        {/* TAB 2: ACTIVITY LOGS */}
        {activeSubTab === 'logs' && (
          <View style={styles.sectionStack}>
            {logs.length === 0 ? (
              <Text style={styles.emptyHint}>
                {tr(
                  'Chưa có nhật ký ghi nhận hoạt động nào cho công việc này.'
                )}
              </Text>
            ) : (
              <View style={styles.listStack}>
                {logs.map((log) => {
                  const actor = getMemberInfo(log.userId);
                  return (
                    <View key={log.id} style={styles.logCard}>
                      <View style={styles.logTopRow}>
                        <View style={styles.logActorWrap}>
                          <Text style={styles.logActorName} numberOfLines={1}>
                            {actor.name}
                          </Text>
                          <View style={styles.actionBadge}>
                            <Text style={styles.actionBadgeText}>
                              {formatLogActionType(log.actionType)}
                            </Text>
                          </View>
                        </View>
                        <Text style={styles.timestampText}>
                          {formatTimestamp(log.createdAt)}
                        </Text>
                      </View>

                      <Text style={styles.logMessage}>
                        {formatLogMessageLocalized(log.logMessage)}
                      </Text>

                      {Boolean(log.oldValue && log.newValue) && (
                        <View style={styles.transitionPill}>
                          <Text style={styles.oldValText}>
                            {formatLogValueLabel(log.oldValue)}
                          </Text>
                          <Text style={styles.arrowText}>→</Text>
                          <Text style={styles.newValText}>
                            {formatLogValueLabel(log.newValue)}
                          </Text>
                        </View>
                      )}
                    </View>
                  );
                })}
              </View>
            )}
          </View>
        )}
      </View>
    </View>
  );
};

const getStyles = (colors: ThemeColors, isDark: boolean) =>
  StyleSheet.create({
    container: {
      backgroundColor: colors.cardBg,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.cardBorder,
      overflow: 'hidden',
    },
    tabHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 10,
      paddingTop: 8,
      backgroundColor: isDark ? '#161A1D' : '#F8FAFC',
      borderBottomWidth: 1,
      borderBottomColor: colors.cardBorder,
    },
    tabsLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      flex: 1,
    },
    subTabBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      paddingHorizontal: 10,
      paddingVertical: 9,
      borderBottomWidth: 2,
      borderBottomColor: 'transparent',
    },
    subTabBtnActive: {
      borderBottomColor: colors.primary,
    },
    subTabText: {
      fontSize: 12,
      fontWeight: '700',
      color: colors.subText,
    },
    subTabTextActive: {
      color: colors.primary,
      fontWeight: '800',
    },
    refreshBtn: {
      padding: 8,
    },
    body: {
      padding: 12,
      gap: 10,
    },
    sectionStack: {
      gap: 10,
    },
    listStack: {
      gap: 8,
    },
    emptyHint: {
      fontSize: 12,
      color: colors.mutedText,
      fontStyle: 'italic',
      textAlign: 'center',
      paddingVertical: 14,
      lineHeight: 18,
    },
    undoBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: '#111827',
      borderRadius: 12,
      paddingHorizontal: 12,
      paddingVertical: 9,
      gap: 8,
    },
    undoText: {
      color: '#FFFFFF',
      fontSize: 12,
      fontWeight: '700',
    },
    undoBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      backgroundColor: '#10B981',
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: 8,
    },
    undoBtnText: {
      color: '#FFFFFF',
      fontSize: 11,
      fontWeight: '800',
    },
    noteCard: {
      padding: 11,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.cardBorder,
      backgroundColor: isDark ? '#161A1D' : '#F8FAFC',
      gap: 6,
    },
    noteCardMine: {
      backgroundColor: isDark ? '#152238' : '#EFF6FF',
      borderColor: isDark ? '#234272' : '#BFDBFE',
    },
    noteTopRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
    },
    authorLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      flex: 1,
    },
    avatarImg: {
      width: 22,
      height: 22,
      borderRadius: 11,
    },
    avatarCircle: {
      width: 22,
      height: 22,
      borderRadius: 11,
      alignItems: 'center',
      justifyContent: 'center',
    },
    avatarText: {
      color: '#FFFFFF',
      fontSize: 9,
      fontWeight: '800',
    },
    authorName: {
      fontSize: 12,
      fontWeight: '800',
      color: colors.text,
      flexShrink: 1,
    },
    meBadge: {
      backgroundColor: isDark ? '#1D3B6A' : '#DBEAFE',
      paddingHorizontal: 6,
      paddingVertical: 1,
      borderRadius: 5,
    },
    meBadgeText: {
      fontSize: 9,
      fontWeight: '800',
      color: '#2563EB',
    },
    noteMetaRight: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    timestampText: {
      fontSize: 10,
      color: colors.mutedText,
    },
    deleteBtn: {
      padding: 3,
    },
    noteContent: {
      fontSize: 13,
      color: colors.text,
      lineHeight: 19,
      paddingLeft: 28,
    },
    lockedBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      padding: 11,
      borderRadius: 10,
      backgroundColor: isDark ? '#161A1D' : '#F1F5F9',
      borderWidth: 1,
      borderColor: colors.cardBorder,
    },
    lockedText: {
      flex: 1,
      fontSize: 12,
      color: colors.subText,
      lineHeight: 17,
    },
    composeArea: {
      gap: 8,
      paddingTop: 6,
      borderTopWidth: 1,
      borderTopColor: colors.divider,
    },
    quickChipsScroll: {
      alignItems: 'center',
      gap: 6,
    },
    quickLabel: {
      fontSize: 11,
      fontWeight: '700',
      color: colors.mutedText,
    },
    quickChip: {
      paddingHorizontal: 9,
      paddingVertical: 5,
      borderRadius: 8,
      backgroundColor: isDark ? '#22272B' : '#F1F5F9',
      borderWidth: 1,
      borderColor: colors.cardBorder,
    },
    quickChipText: {
      fontSize: 11,
      fontWeight: '600',
      color: colors.text,
    },
    inputRow: {
      flexDirection: 'row',
      alignItems: 'flex-end',
      gap: 8,
    },
    commentInput: {
      flex: 1,
      minHeight: 40,
      maxHeight: 96,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.inputBorder,
      backgroundColor: colors.inputBg,
      color: colors.text,
      fontSize: 13,
      paddingHorizontal: 12,
      paddingVertical: 9,
    },
    sendBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 5,
      height: 40,
      paddingHorizontal: 14,
      borderRadius: 12,
      backgroundColor: colors.primary,
    },
    sendBtnDisabled: {
      opacity: 0.45,
    },
    sendBtnText: {
      color: '#FFFFFF',
      fontSize: 12,
      fontWeight: '800',
    },
    logCard: {
      padding: 11,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.cardBorder,
      backgroundColor: isDark ? '#161A1D' : '#F8FAFC',
      gap: 6,
    },
    logTopRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 6,
      flexWrap: 'wrap',
    },
    logActorWrap: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      flexShrink: 1,
    },
    logActorName: {
      fontSize: 12,
      fontWeight: '800',
      color: colors.text,
    },
    actionBadge: {
      paddingHorizontal: 7,
      paddingVertical: 2,
      borderRadius: 6,
      backgroundColor: colors.cardBg,
      borderWidth: 1,
      borderColor: colors.cardBorder,
    },
    actionBadgeText: {
      fontSize: 10,
      fontWeight: '700',
      color: colors.subText,
    },
    logMessage: {
      fontSize: 12,
      color: colors.text,
      lineHeight: 18,
    },
    transitionPill: {
      flexDirection: 'row',
      alignItems: 'center',
      alignSelf: 'flex-start',
      gap: 6,
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 8,
      backgroundColor: colors.cardBg,
      borderWidth: 1,
      borderColor: colors.cardBorder,
    },
    oldValText: {
      fontSize: 11,
      fontWeight: '700',
      color: '#EF4444',
      textDecorationLine: 'line-through',
    },
    arrowText: {
      fontSize: 11,
      color: colors.mutedText,
    },
    newValText: {
      fontSize: 11,
      fontWeight: '800',
      color: '#10B981',
    },
  });
