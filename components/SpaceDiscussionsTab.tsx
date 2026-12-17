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
  Modal,
  ScrollView,
} from 'react-native';
import {
  MessageSquare,
  History,
  Send,
  RefreshCw,
  Trash2,
  RotateCcw,
  Layers,
  Filter,
  ChevronDown,
  Info,
  Search,
  X,
} from 'lucide-react-native';
import { Task, Sprint, User, TaskNote, WorkspaceLog } from '../types';
import { useThemeStore, ThemeColors } from '../stores/useThemeStore';
import {
  discussionService,
  formatLogActionType,
  formatLogMessageLocalized,
  formatLogValueLabel,
} from '../services/discussion.service';
import {
  systemLabel,
  translate as tr,
  useTranslation as useSystemTranslation,
} from '../i18n';
import { normalizeTaskStatus } from '../utils/taskRules';

interface SpaceDiscussionsTabProps {
  spaceId: number;
  tasks?: Task[];
  sprints?: Sprint[];
  members?: User[];
  currentUserId?: number;
  onSelectTask?: (task: Task) => void;
}

const AVATAR_COLORS = [
  '#5E4DB2',
  '#0052CC',
  '#00875A',
  '#E65100',
  '#C2185B',
  '#0284C7',
];

export const SpaceDiscussionsTab: React.FC<SpaceDiscussionsTabProps> = ({
  spaceId,
  tasks = [],
  sprints = [],
  members = [],
  currentUserId,
  onSelectTask,
}) => {
  const { colors, isDark } = useThemeStore();
  const { locale } = useSystemTranslation();
  const styles = useMemo(() => getStyles(colors, isDark), [colors, isDark]);

  // Sort sprints naturally: Sprint 1 -> Sprint 2 -> ...
  const orderedSprints = useMemo(() => {
    const extractOrder = (name: string, fallbackId: number) => {
      const m = name.match(/(\d+)/);
      return m ? parseInt(m[1], 10) : fallbackId;
    };
    return [...sprints].sort(
      (a, b) =>
        extractOrder(a.name, a.id) - extractOrder(b.name, b.id) || a.id - b.id
    );
  }, [sprints]);

  const [activeSubTab, setActiveSubTab] = useState<'discussions' | 'logs'>(
    'discussions'
  );
  const [notes, setNotes] = useState<TaskNote[]>([]);
  const [logs, setLogs] = useState<WorkspaceLog[]>([]);
  const [loading, setLoading] = useState(false);

  // Filters (default to active Sprint)
  const [selectedSprintId, setSelectedSprintId] = useState<
    number | 'backlog' | 'all'
  >(() => {
    const active = orderedSprints.find((s) => s.status === 'ACTIVE');
    return active ? active.id : 'all';
  });
  const [selectedTaskId, setSelectedTaskId] = useState<number | 'all'>('all');
  const [visibleNotesCount, setVisibleNotesCount] = useState(10);
  const [visibleLogsCount, setVisibleLogsCount] = useState(15);

  // Bottom sheet pickers
  const [sprintSheetOpen, setSprintSheetOpen] = useState(false);
  const [sprintSearchQuery, setSprintSearchQuery] = useState('');
  const [taskFilterSheetOpen, setTaskFilterSheetOpen] = useState(false);
  const [taskFilterSearchQuery, setTaskFilterSearchQuery] = useState('');
  const [myTaskPickerOpen, setMyTaskPickerOpen] = useState(false);
  const [myTaskSearchQuery, setMyTaskSearchQuery] = useState('');

  // Quick post state
  const [targetTaskId, setTargetTaskId] = useState<number | null>(null);
  const [newComment, setNewComment] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // 8-second Undo delete state
  const [undoDelete, setUndoDelete] = useState<{
    note: TaskNote;
    countdown: number;
  } | null>(null);
  const undoTimerRef = useRef<{
    timeout: ReturnType<typeof setTimeout>;
    interval: ReturnType<typeof setInterval>;
  } | null>(null);
  const pendingDeletedIdRef = useRef<number | null>(null);
  const hasInitializedSprintRef = useRef(false);

  useEffect(() => {
    if (!hasInitializedSprintRef.current && orderedSprints.length > 0) {
      const active = orderedSprints.find((s) => s.status === 'ACTIVE');
      if (active) {
        setSelectedSprintId(active.id);
      }
      hasInitializedSprintRef.current = true;
    }
  }, [orderedSprints]);

  // Active (non-DONE) tasks assigned to current user
  const myActiveTasks = useMemo(() => {
    return tasks
      .filter((t) => {
        if (t.isDeleted || normalizeTaskStatus(t.status) === 'DONE') return false;
        const oid = t.ownerId || t.assignee?.id;
        return Boolean(currentUserId && oid === currentUserId);
      })
      .sort((a, b) => a.id - b.id);
  }, [tasks, currentUserId]);

  useEffect(() => {
    if (myActiveTasks.length > 0) {
      setTargetTaskId((prev) =>
        prev && myActiveTasks.some((t) => t.id === prev)
          ? prev
          : myActiveTasks[0].id
      );
    } else {
      setTargetTaskId(null);
    }
  }, [myActiveTasks]);

  const fetchSpaceData = async (silent = false) => {
    if (!spaceId) return;
    if (!silent) setLoading(true);
    try {
      const [fetchedNotes, fetchedLogs] = await Promise.all([
        discussionService.getNotesBySpaceId(spaceId),
        discussionService.getLogsBySpaceId(spaceId),
      ]);
      const hiddenId = pendingDeletedIdRef.current;
      setNotes(
        hiddenId ? fetchedNotes.filter((n) => n.id !== hiddenId) : fetchedNotes
      );
      setLogs(fetchedLogs);
    } catch (err) {
      console.warn('Failed to load space discussions/logs:', err);
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    fetchSpaceData(false);
    const timer = setInterval(() => {
      fetchSpaceData(true);
    }, 4000);
    return () => {
      clearInterval(timer);
    };
  }, [spaceId]);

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
      prev.some((n) => n.id === restored.id) ? prev : [restored, ...prev]
    );
    setUndoDelete(null);
  };

  const handlePostDiscussion = async () => {
    const trimmed = newComment.trim();
    if (!trimmed || !targetTaskId || submitting) return;

    const targetTask = tasks.find((t) => t.id === targetTaskId);
    if (targetTask && normalizeTaskStatus(targetTask.status) === 'DONE') {
      Alert.alert(
        tr('Lỗi'),
        tr('Công việc này đã hoàn thành. Không thể gửi thêm thảo luận mới!')
      );
      return;
    }

    try {
      setSubmitting(true);
      const authorId = currentUserId || 1;
      const created = await discussionService.createNote(targetTaskId, {
        authorId,
        noteContent: trimmed,
      });
      setNotes((prev) =>
        prev.some((n) => n.id === created.id) ? prev : [created, ...prev]
      );
      setNewComment('');
    } catch {
      Alert.alert(tr('Lỗi'), tr('Không thể gửi thảo luận. Vui lòng thử lại!'));
    } finally {
      setSubmitting(false);
    }
  };

  // Tasks belonging to the selected Sprint / Backlog
  const sprintFilteredTasks = useMemo(() => {
    const activeList = tasks.filter((t) => !t.isDeleted);
    if (selectedSprintId === 'all') return activeList;
    if (selectedSprintId === 'backlog') {
      const sprintIds = new Set(orderedSprints.map((s) => s.id));
      return activeList.filter((t) => !t.sprintId || !sprintIds.has(t.sprintId));
    }
    return activeList.filter((t) => t.sprintId === selectedSprintId);
  }, [tasks, orderedSprints, selectedSprintId]);

  const sprintTaskIds = useMemo(
    () => new Set(sprintFilteredTasks.map((t) => t.id)),
    [sprintFilteredTasks]
  );

  const filteredNotes = useMemo(() => {
    return notes.filter((n) => {
      if (selectedSprintId !== 'all' && !sprintTaskIds.has(n.taskId)) {
        return false;
      }
      if (selectedTaskId !== 'all' && n.taskId !== selectedTaskId) {
        return false;
      }
      return true;
    });
  }, [notes, selectedSprintId, sprintTaskIds, selectedTaskId]);

  const filteredLogs = useMemo(() => {
    return logs.filter((l) => {
      if (
        selectedSprintId !== 'all' &&
        (!l.taskId || !sprintTaskIds.has(l.taskId))
      ) {
        return false;
      }
      if (selectedTaskId !== 'all' && l.taskId !== selectedTaskId) {
        return false;
      }
      return true;
    });
  }, [logs, selectedSprintId, sprintTaskIds, selectedTaskId]);

  const displayedNotes = useMemo(
    () => filteredNotes.slice(0, visibleNotesCount),
    [filteredNotes, visibleNotesCount]
  );

  const displayedLogs = useMemo(
    () => filteredLogs.slice(0, visibleLogsCount),
    [filteredLogs, visibleLogsCount]
  );

  const sprintPillLabel = useMemo(() => {
    if (selectedSprintId === 'all') return tr('Tất cả Sprint & Backlog');
    if (selectedSprintId === 'backlog') return tr('Backlog');
    const found = orderedSprints.find((s) => s.id === selectedSprintId);
    return found ? found.name : tr('Sprint');
  }, [selectedSprintId, orderedSprints]);

  const taskFilterPillLabel = useMemo(() => {
    if (selectedTaskId === 'all') return tr('Tất cả công việc');
    const found = tasks.find((t) => t.id === selectedTaskId);
    return found ? `TASK-${found.id}: ${found.title}` : `TASK-${selectedTaskId}`;
  }, [selectedTaskId, tasks]);

  const selectedTargetTask = useMemo(
    () => myActiveTasks.find((t) => t.id === targetTaskId) || null,
    [myActiveTasks, targetTaskId]
  );

  const searchedSprints = useMemo(() => {
    const q = sprintSearchQuery.trim().toLowerCase();
    if (!q) return orderedSprints;
    return orderedSprints.filter((s) => s.name.toLowerCase().includes(q));
  }, [orderedSprints, sprintSearchQuery]);

  const searchedFilterTasks = useMemo(() => {
    const q = taskFilterSearchQuery.trim().toLowerCase();
    const sorted = [...sprintFilteredTasks].sort((a, b) => a.id - b.id);
    if (!q) return sorted;
    return sorted.filter(
      (t) =>
        t.title.toLowerCase().includes(q) || `task-${t.id}`.includes(q)
    );
  }, [sprintFilteredTasks, taskFilterSearchQuery]);

  const searchedMyActiveTasks = useMemo(() => {
    const q = myTaskSearchQuery.trim().toLowerCase();
    if (!q) return myActiveTasks;
    return myActiveTasks.filter(
      (t) =>
        t.title.toLowerCase().includes(q) || `task-${t.id}`.includes(q)
    );
  }, [myActiveTasks, myTaskSearchQuery]);

  return (
    <View style={styles.container}>
      {/* Top Card: Sub-tab Switcher + Refresh + Filters */}
      <View style={styles.topCard}>
        <View style={styles.subTabsRow}>
          <View style={styles.segmentedWrap}>
            <TouchableOpacity
              style={[
                styles.segmentBtn,
                activeSubTab === 'discussions' && styles.segmentBtnActive,
              ]}
              onPress={() => setActiveSubTab('discussions')}
              activeOpacity={0.8}
            >
              <MessageSquare
                size={14}
                color={
                  activeSubTab === 'discussions'
                    ? colors.primary
                    : colors.subText
                }
              />
              <Text
                style={[
                  styles.segmentText,
                  activeSubTab === 'discussions' && styles.segmentTextActive,
                ]}
              >
                {tr('Thảo luận')} ({filteredNotes.length})
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.segmentBtn,
                activeSubTab === 'logs' && styles.segmentBtnActive,
              ]}
              onPress={() => setActiveSubTab('logs')}
              activeOpacity={0.8}
            >
              <History
                size={14}
                color={
                  activeSubTab === 'logs' ? colors.primary : colors.subText
                }
              />
              <Text
                style={[
                  styles.segmentText,
                  activeSubTab === 'logs' && styles.segmentTextActive,
                ]}
              >
                {tr('Nhật ký hoạt động')} ({filteredLogs.length})
              </Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            style={styles.refreshCircleBtn}
            onPress={() => fetchSpaceData(false)}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator size="small" color={colors.primary} />
            ) : (
              <RefreshCw size={15} color={colors.subText} />
            )}
          </TouchableOpacity>
        </View>

        {/* Filter Pills Strip: Sprint & Task */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterPillsRow}
        >
          <TouchableOpacity
            style={[
              styles.filterPill,
              selectedSprintId !== 'all' && styles.filterPillActive,
            ]}
            onPress={() => {
              setSprintSearchQuery('');
              setSprintSheetOpen(true);
            }}
            activeOpacity={0.8}
          >
            <Layers
              size={13}
              color={
                selectedSprintId !== 'all' ? colors.primary : colors.subText
              }
            />
            <Text
              style={[
                styles.filterPillText,
                selectedSprintId !== 'all' && styles.filterPillTextActive,
              ]}
              numberOfLines={1}
            >
              {sprintPillLabel}
            </Text>
            <ChevronDown
              size={13}
              color={
                selectedSprintId !== 'all' ? colors.primary : colors.subText
              }
            />
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.filterPill,
              selectedTaskId !== 'all' && styles.filterPillActive,
            ]}
            onPress={() => {
              setTaskFilterSearchQuery('');
              setTaskFilterSheetOpen(true);
            }}
            activeOpacity={0.8}
          >
            <Filter
              size={13}
              color={selectedTaskId !== 'all' ? colors.primary : colors.subText}
            />
            <Text
              style={[
                styles.filterPillText,
                selectedTaskId !== 'all' && styles.filterPillTextActive,
                { maxWidth: 190 },
              ]}
              numberOfLines={1}
            >
              {taskFilterPillLabel}
            </Text>
            <ChevronDown
              size={13}
              color={selectedTaskId !== 'all' ? colors.primary : colors.subText}
            />
          </TouchableOpacity>
        </ScrollView>
      </View>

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

      {/* ================================================================= */}
      {/* VIEW 1: DISCUSSIONS                                               */}
      {/* ================================================================= */}
      {activeSubTab === 'discussions' ? (
        <View style={styles.contentStack}>
          {/* Quick Post Discussion Card */}
          <View style={styles.cardBox}>
            <View style={styles.cardHeaderRow}>
              <MessageSquare size={15} color={colors.primary} />
              <Text style={styles.cardHeaderTitle}>
                {tr('Gửi thảo luận mới')}
              </Text>
            </View>

            {myActiveTasks.length === 0 ? (
              <View style={styles.infoBox}>
                <View style={styles.infoTitleRow}>
                  <Info size={14} color={colors.primary} />
                  <Text style={styles.infoTitle}>
                    {tr('Chỉ thảo luận nhanh việc của bạn')}
                  </Text>
                </View>
                <Text style={styles.infoDesc}>
                  {tr(
                    'Bạn hiện không có công việc nào đang nhận hoặc các công việc đã hoàn thành.'
                  )}
                </Text>
                <Text style={styles.infoTip}>
                  💡{' '}
                  {tr(
                    'Để trao đổi về công việc của thành viên khác, vui lòng nhấn vào chi tiết công việc đó từ danh sách hoặc bảng Kanban.'
                  )}
                </Text>
              </View>
            ) : (
              <View style={styles.formStack}>
                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>
                    {tr('Công việc của bạn ({0})', {
                      0: myActiveTasks.length,
                    })}
                  </Text>
                  <TouchableOpacity
                    style={styles.taskPickerBtn}
                    onPress={() => {
                      setMyTaskSearchQuery('');
                      setMyTaskPickerOpen(true);
                    }}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.taskPickerText} numberOfLines={1}>
                      {selectedTargetTask
                        ? `TASK-${selectedTargetTask.id}: ${selectedTargetTask.title}`
                        : tr('Chọn công việc của bạn')}
                    </Text>
                    <ChevronDown size={15} color={colors.subText} />
                  </TouchableOpacity>
                </View>

                <TextInput
                  style={styles.composeInput}
                  value={newComment}
                  onChangeText={setNewComment}
                  placeholder={tr(
                    'Ghi chú giải pháp, báo cáo tiến độ hoặc đặt câu hỏi...'
                  )}
                  placeholderTextColor={colors.mutedText}
                  multiline
                  numberOfLines={3}
                  textAlignVertical="top"
                />

                <TouchableOpacity
                  style={[
                    styles.postBtn,
                    (submitting || !newComment.trim() || !targetTaskId) &&
                      styles.postBtnDisabled,
                  ]}
                  onPress={handlePostDiscussion}
                  disabled={submitting || !newComment.trim() || !targetTaskId}
                  activeOpacity={0.8}
                >
                  {submitting ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <>
                      <Send size={14} color="#FFFFFF" />
                      <Text style={styles.postBtnText}>
                        {tr('Đăng thảo luận')}
                      </Text>
                    </>
                  )}
                </TouchableOpacity>
              </View>
            )}
          </View>

          {/* Discussion List */}
          {filteredNotes.length === 0 ? (
            <View style={styles.emptyBox}>
              <Text style={styles.emptyText}>
                {tr('Chưa có trao đổi nào trong phạm vi đã chọn.')}
              </Text>
            </View>
          ) : (
            <View style={styles.listStack}>
              {displayedNotes.map((note) => {
                const author = getMemberInfo(note.authorId);
                const isMe = Boolean(
                  currentUserId && note.authorId === currentUserId
                );
                const linkedTask = tasks.find((t) => t.id === note.taskId);

                return (
                  <View
                    key={note.id}
                    style={[styles.noteCard, isMe && styles.noteCardMine]}
                  >
                    <View style={styles.noteTopRow}>
                      <View style={styles.authorWrap}>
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
                        <View style={{ flex: 1 }}>
                          <View style={styles.authorNameRow}>
                            <Text style={styles.authorName} numberOfLines={1}>
                              {author.name}
                            </Text>
                            {isMe && (
                              <View style={styles.meBadge}>
                                <Text style={styles.meBadgeText}>
                                  {tr('Bạn')}
                                </Text>
                              </View>
                            )}
                          </View>
                          <Text style={styles.timestampText}>
                            {formatTimestamp(note.createdAt)}
                          </Text>
                        </View>
                      </View>

                      <View style={styles.noteActionsRight}>
                        {isMe && (
                          <TouchableOpacity
                            onPress={() => handleRequestDelete(note)}
                            style={styles.iconActionBtn}
                          >
                            <Trash2 size={14} color={colors.subText} />
                          </TouchableOpacity>
                        )}
                        <TouchableOpacity
                          style={styles.taskCodePill}
                          onPress={() => {
                            if (linkedTask && onSelectTask) {
                              onSelectTask(linkedTask);
                            }
                          }}
                          disabled={!linkedTask || !onSelectTask}
                          activeOpacity={0.75}
                        >
                          <Text style={styles.taskCodePillText}>
                            TASK-{note.taskId}
                          </Text>
                        </TouchableOpacity>
                      </View>
                    </View>

                    {Boolean(note.taskTitle || linkedTask?.title) && (
                      <TouchableOpacity
                        onPress={() => {
                          if (linkedTask && onSelectTask) {
                            onSelectTask(linkedTask);
                          }
                        }}
                        disabled={!linkedTask || !onSelectTask}
                      >
                        <Text style={styles.noteTaskTitle} numberOfLines={1}>
                          {note.taskTitle || linkedTask?.title}
                        </Text>
                      </TouchableOpacity>
                    )}

                    <Text style={styles.noteContent}>{note.noteContent}</Text>
                  </View>
                );
              })}

              {filteredNotes.length > visibleNotesCount && (
                <TouchableOpacity
                  style={styles.loadMoreBtn}
                  onPress={() => setVisibleNotesCount((prev) => prev + 10)}
                  activeOpacity={0.8}
                >
                  <ChevronDown size={14} color={colors.text} />
                  <Text style={styles.loadMoreText}>
                    {tr('Xem thêm thảo luận cũ (còn {0})', {
                      0: filteredNotes.length - visibleNotesCount,
                    })}
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          )}
        </View>
      ) : (
        /* ================================================================= */
        /* VIEW 2: ACTIVITY LOGS TIMELINE                                    */
        /* ================================================================= */
        <View style={styles.cardBox}>
          <View style={styles.cardHeaderRow}>
            <History size={15} color="#10B981" />
            <Text style={styles.cardHeaderTitle}>
              {tr('Lịch sử hoạt động & Kiểm vết công việc')}
            </Text>
          </View>

          {filteredLogs.length === 0 ? (
            <Text style={styles.emptyText}>
              {tr('Chưa có nhật ký hoạt động nào được ghi nhận.')}
            </Text>
          ) : (
            <View style={styles.timelineWrap}>
              {displayedLogs.map((log, idx) => {
                const actor = getMemberInfo(log.userId);
                const linkedTask = log.taskId
                  ? tasks.find((t) => t.id === log.taskId)
                  : null;
                const isLast = idx === displayedLogs.length - 1;

                return (
                  <View key={log.id} style={styles.timelineRow}>
                    {/* Timeline Left Rail */}
                    <View style={styles.timelineRail}>
                      <View style={styles.timelineDot} />
                      {!isLast && <View style={styles.timelineLine} />}
                    </View>

                    {/* Log Content Card */}
                    <View style={styles.logCard}>
                      <View style={styles.logHeaderRow}>
                        <View style={styles.logActorLeft}>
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

                      {Boolean(log.taskId) && (
                        <TouchableOpacity
                          style={styles.logTaskLink}
                          onPress={() => {
                            if (linkedTask && onSelectTask) {
                              onSelectTask(linkedTask);
                            }
                          }}
                          disabled={!linkedTask || !onSelectTask}
                          activeOpacity={0.75}
                        >
                          <Text
                            style={styles.logTaskLinkText}
                            numberOfLines={1}
                          >
                            TASK-{log.taskId}
                            {log.taskTitle || linkedTask?.title
                              ? `: ${log.taskTitle || linkedTask?.title}`
                              : ''}
                          </Text>
                        </TouchableOpacity>
                      )}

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
                  </View>
                );
              })}

              {filteredLogs.length > visibleLogsCount && (
                <TouchableOpacity
                  style={styles.loadMoreBtn}
                  onPress={() => setVisibleLogsCount((prev) => prev + 10)}
                  activeOpacity={0.8}
                >
                  <ChevronDown size={14} color={colors.text} />
                  <Text style={styles.loadMoreText}>
                    {tr('Xem thêm nhật ký cũ (còn {0})', {
                      0: filteredLogs.length - visibleLogsCount,
                    })}
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          )}
        </View>
      )}

      {/* ================================================================= */}
      {/* BOTTOM SHEET 1: LỌC THEO SPRINT                                   */}
      {/* ================================================================= */}
      <Modal
        visible={sprintSheetOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setSprintSheetOpen(false)}
      >
        <TouchableOpacity
          style={styles.sheetOverlay}
          activeOpacity={1}
          onPress={() => setSprintSheetOpen(false)}
        >
          <View style={styles.bottomSheet}>
            <View style={styles.sheetHeader}>
              <TouchableOpacity
                style={styles.sheetCloseCircle}
                onPress={() => setSprintSheetOpen(false)}
              >
                <X size={18} color={colors.text} />
              </TouchableOpacity>
              <Text style={styles.sheetTitle}>{tr('Lọc theo sprint')}</Text>
              <TouchableOpacity
                onPress={() => {
                  setSelectedSprintId('all');
                  setSelectedTaskId('all');
                  setVisibleNotesCount(10);
                  setSprintSheetOpen(false);
                }}
              >
                <Text style={styles.sheetClearText}>{tr('Bỏ chọn')}</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.sheetSearchRow}>
              <Search size={15} color={colors.subText} />
              <TextInput
                style={styles.sheetSearchInput}
                placeholder={tr('Tìm kiếm Sprint...')}
                placeholderTextColor={colors.mutedText}
                value={sprintSearchQuery}
                onChangeText={setSprintSearchQuery}
              />
            </View>

            <ScrollView style={styles.sheetListScroll}>
              <TouchableOpacity
                style={styles.sheetRadioRow}
                onPress={() => {
                  setSelectedSprintId('all');
                  setSelectedTaskId('all');
                  setVisibleNotesCount(10);
                  setSprintSheetOpen(false);
                }}
              >
                <Text style={styles.sheetRadioLabel}>
                  {tr('Tất cả Sprint & Backlog')}
                </Text>
                <View
                  style={[
                    styles.radioCircle,
                    selectedSprintId === 'all' && {
                      borderColor: colors.primary,
                    },
                  ]}
                >
                  {selectedSprintId === 'all' && <View style={styles.radioDot} />}
                </View>
              </TouchableOpacity>

              {searchedSprints.map((sp) => {
                const isSelected = selectedSprintId === sp.id;
                return (
                  <TouchableOpacity
                    key={sp.id}
                    style={styles.sheetRadioRow}
                    onPress={() => {
                      setSelectedSprintId(sp.id);
                      setSelectedTaskId('all');
                      setVisibleNotesCount(10);
                      setSprintSheetOpen(false);
                    }}
                  >
                    <View style={styles.sheetRadioLeft}>
                      <Text style={styles.sheetRadioLabel} numberOfLines={1}>
                        {sp.name}
                      </Text>
                      {sp.status === 'ACTIVE' && (
                        <View style={styles.activeSprintPill}>
                          <Text style={styles.activeSprintPillText}>
                            {systemLabel('ACTIVE')}
                          </Text>
                        </View>
                      )}
                    </View>
                    <View
                      style={[
                        styles.radioCircle,
                        isSelected && { borderColor: colors.primary },
                      ]}
                    >
                      {isSelected && <View style={styles.radioDot} />}
                    </View>
                  </TouchableOpacity>
                );
              })}

              <TouchableOpacity
                style={[styles.sheetRadioRow, { borderBottomWidth: 0 }]}
                onPress={() => {
                  setSelectedSprintId('backlog');
                  setSelectedTaskId('all');
                  setVisibleNotesCount(10);
                  setSprintSheetOpen(false);
                }}
              >
                <Text style={styles.sheetRadioLabel}>{tr('Backlog')}</Text>
                <View
                  style={[
                    styles.radioCircle,
                    selectedSprintId === 'backlog' && {
                      borderColor: colors.primary,
                    },
                  ]}
                >
                  {selectedSprintId === 'backlog' && (
                    <View style={styles.radioDot} />
                  )}
                </View>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </TouchableOpacity>
      </Modal>

      {/* ================================================================= */}
      {/* BOTTOM SHEET 2: LỌC THEO CÔNG VIỆC                                */}
      {/* ================================================================= */}
      <Modal
        visible={taskFilterSheetOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setTaskFilterSheetOpen(false)}
      >
        <TouchableOpacity
          style={styles.sheetOverlay}
          activeOpacity={1}
          onPress={() => setTaskFilterSheetOpen(false)}
        >
          <View style={styles.bottomSheet}>
            <View style={styles.sheetHeader}>
              <TouchableOpacity
                style={styles.sheetCloseCircle}
                onPress={() => setTaskFilterSheetOpen(false)}
              >
                <X size={18} color={colors.text} />
              </TouchableOpacity>
              <Text style={styles.sheetTitle}>{tr('Lọc theo công việc')}</Text>
              <TouchableOpacity
                onPress={() => {
                  setSelectedTaskId('all');
                  setVisibleNotesCount(10);
                  setTaskFilterSheetOpen(false);
                }}
              >
                <Text style={styles.sheetClearText}>{tr('Bỏ chọn')}</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.sheetSearchRow}>
              <Search size={15} color={colors.subText} />
              <TextInput
                style={styles.sheetSearchInput}
                placeholder={tr('Tìm kiếm công việc...')}
                placeholderTextColor={colors.mutedText}
                value={taskFilterSearchQuery}
                onChangeText={setTaskFilterSearchQuery}
              />
            </View>

            <ScrollView style={styles.sheetListScroll}>
              <TouchableOpacity
                style={styles.sheetRadioRow}
                onPress={() => {
                  setSelectedTaskId('all');
                  setVisibleNotesCount(10);
                  setTaskFilterSheetOpen(false);
                }}
              >
                <Text style={styles.sheetRadioLabel}>
                  {tr('Tất cả công việc')}
                </Text>
                <View
                  style={[
                    styles.radioCircle,
                    selectedTaskId === 'all' && { borderColor: colors.primary },
                  ]}
                >
                  {selectedTaskId === 'all' && <View style={styles.radioDot} />}
                </View>
              </TouchableOpacity>

              {searchedFilterTasks.map((t, idx) => {
                const isSelected = selectedTaskId === t.id;
                return (
                  <TouchableOpacity
                    key={t.id}
                    style={[
                      styles.sheetRadioRow,
                      idx === searchedFilterTasks.length - 1 && {
                        borderBottomWidth: 0,
                      },
                    ]}
                    onPress={() => {
                      setSelectedTaskId(t.id);
                      setVisibleNotesCount(10);
                      setTaskFilterSheetOpen(false);
                    }}
                  >
                    <View style={styles.sheetTaskLeft}>
                      <Text style={styles.sheetTaskCode}>TASK-{t.id}</Text>
                      <Text style={styles.sheetRadioLabel} numberOfLines={1}>
                        {t.title}
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.radioCircle,
                        isSelected && { borderColor: colors.primary },
                      ]}
                    >
                      {isSelected && <View style={styles.radioDot} />}
                    </View>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        </TouchableOpacity>
      </Modal>

      {/* ================================================================= */}
      {/* BOTTOM SHEET 3: CHỌN CÔNG VIỆC CỦA BẠN ĐỂ ĐĂNG THẢO LUẬN          */}
      {/* ================================================================= */}
      <Modal
        visible={myTaskPickerOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setMyTaskPickerOpen(false)}
      >
        <TouchableOpacity
          style={styles.sheetOverlay}
          activeOpacity={1}
          onPress={() => setMyTaskPickerOpen(false)}
        >
          <View style={styles.bottomSheet}>
            <View style={styles.sheetHeader}>
              <TouchableOpacity
                style={styles.sheetCloseCircle}
                onPress={() => setMyTaskPickerOpen(false)}
              >
                <X size={18} color={colors.text} />
              </TouchableOpacity>
              <Text style={styles.sheetTitle}>
                {tr('Chọn công việc của bạn')}
              </Text>
              <View style={{ width: 34 }} />
            </View>

            <View style={styles.sheetSearchRow}>
              <Search size={15} color={colors.subText} />
              <TextInput
                style={styles.sheetSearchInput}
                placeholder={tr('Tìm kiếm công việc...')}
                placeholderTextColor={colors.mutedText}
                value={myTaskSearchQuery}
                onChangeText={setMyTaskSearchQuery}
              />
            </View>

            <ScrollView style={styles.sheetListScroll}>
              {searchedMyActiveTasks.map((t, idx) => {
                const isSelected = targetTaskId === t.id;
                return (
                  <TouchableOpacity
                    key={t.id}
                    style={[
                      styles.sheetRadioRow,
                      idx === searchedMyActiveTasks.length - 1 && {
                        borderBottomWidth: 0,
                      },
                    ]}
                    onPress={() => {
                      setTargetTaskId(t.id);
                      setMyTaskPickerOpen(false);
                    }}
                  >
                    <View style={styles.sheetTaskLeft}>
                      <Text style={styles.sheetTaskCode}>TASK-{t.id}</Text>
                      <Text style={styles.sheetRadioLabel} numberOfLines={1}>
                        {t.title}
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.radioCircle,
                        isSelected && { borderColor: colors.primary },
                      ]}
                    >
                      {isSelected && <View style={styles.radioDot} />}
                    </View>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        </TouchableOpacity>
      </Modal>
    </View>
  );
};

const getStyles = (colors: ThemeColors, isDark: boolean) =>
  StyleSheet.create({
    container: {
      gap: 12,
    },
    topCard: {
      backgroundColor: colors.cardBg,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.cardBorder,
      padding: 12,
      gap: 10,
    },
    subTabsRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    segmentedWrap: {
      flex: 1,
      flexDirection: 'row',
      backgroundColor: isDark ? '#161A1D' : '#F1F5F9',
      borderRadius: 12,
      padding: 3,
      gap: 3,
    },
    segmentBtn: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 5,
      paddingVertical: 8,
      paddingHorizontal: 8,
      borderRadius: 10,
    },
    segmentBtnActive: {
      backgroundColor: colors.cardBg,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: isDark ? 0.3 : 0.08,
      shadowRadius: 2,
      elevation: 1,
    },
    segmentText: {
      fontSize: 12,
      fontWeight: '700',
      color: colors.subText,
    },
    segmentTextActive: {
      color: colors.primary,
      fontWeight: '800',
    },
    refreshCircleBtn: {
      width: 36,
      height: 36,
      borderRadius: 10,
      backgroundColor: isDark ? '#161A1D' : '#F8FAFC',
      borderWidth: 1,
      borderColor: colors.cardBorder,
      alignItems: 'center',
      justifyContent: 'center',
    },
    filterPillsRow: {
      gap: 8,
      alignItems: 'center',
    },
    filterPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: 11,
      paddingVertical: 7,
      borderRadius: 16,
      backgroundColor: isDark ? '#161A1D' : '#F8FAFC',
      borderWidth: 1,
      borderColor: colors.cardBorder,
    },
    filterPillActive: {
      backgroundColor: isDark ? '#1D3B6A' : '#EFF6FF',
      borderColor: colors.primary,
    },
    filterPillText: {
      fontSize: 12,
      fontWeight: '600',
      color: colors.text,
    },
    filterPillTextActive: {
      color: colors.primary,
      fontWeight: '800',
    },
    undoBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: '#111827',
      borderRadius: 12,
      paddingHorizontal: 14,
      paddingVertical: 10,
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
    contentStack: {
      gap: 12,
    },
    cardBox: {
      backgroundColor: colors.cardBg,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.cardBorder,
      padding: 14,
      gap: 12,
    },
    cardHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      paddingBottom: 10,
      borderBottomWidth: 1,
      borderBottomColor: colors.divider,
    },
    cardHeaderTitle: {
      fontSize: 14,
      fontWeight: '800',
      color: colors.text,
      flex: 1,
    },
    infoBox: {
      backgroundColor: isDark ? '#161A1D' : '#F8FAFC',
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.cardBorder,
      padding: 12,
      gap: 6,
    },
    infoTitleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    infoTitle: {
      fontSize: 12,
      fontWeight: '800',
      color: colors.text,
    },
    infoDesc: {
      fontSize: 12,
      color: colors.subText,
      lineHeight: 18,
    },
    infoTip: {
      fontSize: 11,
      color: colors.mutedText,
      lineHeight: 17,
      paddingTop: 6,
      borderTopWidth: 1,
      borderTopColor: colors.divider,
    },
    formStack: {
      gap: 10,
    },
    fieldGroup: {
      gap: 5,
    },
    fieldLabel: {
      fontSize: 11,
      fontWeight: '800',
      color: colors.subText,
      textTransform: 'uppercase',
    },
    taskPickerBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
      paddingHorizontal: 12,
      paddingVertical: 10,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.inputBorder,
      backgroundColor: colors.inputBg,
    },
    taskPickerText: {
      flex: 1,
      fontSize: 13,
      fontWeight: '700',
      color: colors.text,
    },
    composeInput: {
      minHeight: 74,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.inputBorder,
      backgroundColor: colors.inputBg,
      color: colors.text,
      fontSize: 13,
      paddingHorizontal: 12,
      paddingVertical: 10,
    },
    postBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 7,
      height: 42,
      borderRadius: 12,
      backgroundColor: colors.primary,
    },
    postBtnDisabled: {
      opacity: 0.45,
    },
    postBtnText: {
      color: '#FFFFFF',
      fontSize: 13,
      fontWeight: '800',
    },
    emptyBox: {
      backgroundColor: colors.cardBg,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.cardBorder,
      padding: 24,
      alignItems: 'center',
    },
    emptyText: {
      fontSize: 12,
      color: colors.mutedText,
      fontStyle: 'italic',
      textAlign: 'center',
      paddingVertical: 12,
    },
    listStack: {
      gap: 10,
    },
    noteCard: {
      backgroundColor: colors.cardBg,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.cardBorder,
      padding: 13,
      gap: 7,
    },
    noteCardMine: {
      borderColor: isDark ? '#234272' : '#BFDBFE',
      borderLeftWidth: 3,
      borderLeftColor: '#2563EB',
    },
    noteTopRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
    },
    authorWrap: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      flex: 1,
    },
    avatarImg: {
      width: 28,
      height: 28,
      borderRadius: 14,
    },
    avatarCircle: {
      width: 28,
      height: 28,
      borderRadius: 14,
      alignItems: 'center',
      justifyContent: 'center',
    },
    avatarText: {
      color: '#FFFFFF',
      fontSize: 10,
      fontWeight: '800',
    },
    authorNameRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
    },
    authorName: {
      fontSize: 13,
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
    timestampText: {
      fontSize: 10,
      color: colors.mutedText,
    },
    noteActionsRight: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    iconActionBtn: {
      padding: 4,
    },
    taskCodePill: {
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 8,
      backgroundColor: isDark ? '#161A1D' : '#F1F5F9',
      borderWidth: 1,
      borderColor: colors.cardBorder,
    },
    taskCodePillText: {
      fontSize: 10,
      fontWeight: '800',
      color: colors.primary,
    },
    noteTaskTitle: {
      fontSize: 11,
      fontWeight: '700',
      color: colors.subText,
      paddingLeft: 36,
    },
    noteContent: {
      fontSize: 13,
      color: colors.text,
      lineHeight: 19,
      paddingLeft: 36,
    },
    timelineWrap: {
      gap: 10,
    },
    timelineRow: {
      flexDirection: 'row',
      alignItems: 'stretch',
      gap: 10,
    },
    timelineRail: {
      width: 16,
      alignItems: 'center',
    },
    timelineDot: {
      width: 10,
      height: 10,
      borderRadius: 5,
      backgroundColor: colors.primary,
      marginTop: 6,
    },
    timelineLine: {
      width: 2,
      flex: 1,
      backgroundColor: colors.cardBorder,
      marginTop: 4,
    },
    logCard: {
      flex: 1,
      padding: 11,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.cardBorder,
      backgroundColor: isDark ? '#161A1D' : '#F8FAFC',
      gap: 6,
    },
    logHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 6,
      flexWrap: 'wrap',
    },
    logActorLeft: {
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
    logTaskLink: {
      alignSelf: 'flex-start',
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 6,
      backgroundColor: colors.cardBg,
      borderWidth: 1,
      borderColor: colors.cardBorder,
      maxWidth: '100%',
    },
    logTaskLinkText: {
      fontSize: 11,
      fontWeight: '700',
      color: colors.primary,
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
    loadMoreBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      paddingVertical: 10,
      paddingHorizontal: 14,
      borderRadius: 12,
      backgroundColor: colors.cardBg,
      borderWidth: 1,
      borderColor: colors.cardBorder,
      alignSelf: 'center',
      marginTop: 4,
    },
    loadMoreText: {
      fontSize: 12,
      fontWeight: '700',
      color: colors.text,
    },
    sheetOverlay: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.55)',
      justifyContent: 'flex-end',
    },
    bottomSheet: {
      backgroundColor: colors.cardBg,
      borderTopLeftRadius: 24,
      borderTopRightRadius: 24,
      borderWidth: 1,
      borderColor: colors.cardBorder,
      padding: 20,
      gap: 14,
      maxHeight: '78%',
    },
    sheetHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    sheetCloseCircle: {
      width: 34,
      height: 34,
      borderRadius: 17,
      backgroundColor: isDark ? '#22272B' : '#F1F5F9',
      alignItems: 'center',
      justifyContent: 'center',
    },
    sheetTitle: {
      fontSize: 16,
      fontWeight: '800',
      color: colors.text,
    },
    sheetClearText: {
      fontSize: 13,
      fontWeight: '700',
      color: colors.subText,
    },
    sheetSearchRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      borderWidth: 1,
      borderColor: colors.cardBorder,
      backgroundColor: isDark ? '#161A1D' : '#F8FAFC',
      borderRadius: 12,
      paddingHorizontal: 12,
      height: 42,
    },
    sheetSearchInput: {
      flex: 1,
      fontSize: 14,
      color: colors.text,
    },
    sheetListScroll: {
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.cardBorder,
      backgroundColor: isDark ? '#161A1D' : '#FFFFFF',
    },
    sheetRadioRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 16,
      paddingVertical: 14,
      borderBottomWidth: 1,
      borderBottomColor: colors.divider,
      gap: 10,
    },
    sheetRadioLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      flex: 1,
    },
    sheetTaskLeft: {
      flex: 1,
      gap: 2,
    },
    sheetTaskCode: {
      fontSize: 10,
      fontWeight: '800',
      color: colors.primary,
    },
    sheetRadioLabel: {
      fontSize: 14,
      fontWeight: '700',
      color: colors.text,
      flexShrink: 1,
    },
    activeSprintPill: {
      backgroundColor: '#DBEAFE',
      paddingHorizontal: 7,
      paddingVertical: 2,
      borderRadius: 6,
    },
    activeSprintPillText: {
      color: '#2563EB',
      fontSize: 10,
      fontWeight: '800',
    },
    radioCircle: {
      width: 22,
      height: 22,
      borderRadius: 11,
      borderWidth: 2,
      borderColor: colors.subText,
      alignItems: 'center',
      justifyContent: 'center',
    },
    radioDot: {
      width: 11,
      height: 11,
      borderRadius: 6,
      backgroundColor: colors.primary,
    },
  });
