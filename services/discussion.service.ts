import { apiClient } from './api';
import { ApiResponse, TaskNote, WorkspaceLog } from '../types';
import { systemLabel, translate as tr } from '../i18n';

const isNonCommentLog = (l: WorkspaceLog): boolean => {
  if (!l) return false;
  if (l.actionType?.toUpperCase() === 'COMMENT') return false;
  const msg = (l.logMessage || '').toLowerCase();
  if (msg.includes('thảo luận') || msg.includes('ghi chú')) return false;
  return true;
};

export const discussionService = {
  getNotesByTaskId: async (taskId: number): Promise<TaskNote[]> => {
    try {
      const response = await apiClient.get<ApiResponse<TaskNote[]>>(
        `/tasks/${taskId}/notes`
      );
      return response.data?.data || [];
    } catch (err) {
      console.warn('Failed to fetch task notes:', err);
      return [];
    }
  },

  createNote: async (
    taskId: number,
    data: { authorId: number; noteContent: string }
  ): Promise<TaskNote> => {
    const response = await apiClient.post<ApiResponse<TaskNote>>(
      `/tasks/${taskId}/notes`,
      {
        authorId: data.authorId,
        noteContent: data.noteContent,
      }
    );
    return response.data.data;
  },

  deleteNote: async (noteId: number, userId?: number): Promise<void> => {
    await apiClient.delete(`/tasks/notes/${noteId}?userId=${userId || 1}`);
  },

  getNotesBySpaceId: async (spaceId: number): Promise<TaskNote[]> => {
    try {
      const response = await apiClient.get<ApiResponse<TaskNote[]>>(
        `/spaces/${spaceId}/notes`
      );
      return response.data?.data || [];
    } catch (err) {
      console.warn('Failed to fetch space notes:', err);
      return [];
    }
  },

  getLogsByTaskId: async (taskId: number): Promise<WorkspaceLog[]> => {
    try {
      const response = await apiClient.get<ApiResponse<WorkspaceLog[]>>(
        `/tasks/${taskId}/logs`
      );
      return (response.data?.data || []).filter(isNonCommentLog);
    } catch (err) {
      console.warn('Failed to fetch task logs:', err);
      return [];
    }
  },

  getLogsBySpaceId: async (spaceId: number): Promise<WorkspaceLog[]> => {
    try {
      const response = await apiClient.get<ApiResponse<WorkspaceLog[]>>(
        `/spaces/${spaceId}/logs`
      );
      return (response.data?.data || []).filter(isNonCommentLog);
    } catch (err) {
      console.warn('Failed to fetch space logs:', err);
      return [];
    }
  },
};

export const formatLogActionType = (actionType?: string | null): string => {
  if (!actionType) return tr('Hoạt động');
  const a = actionType.trim().toUpperCase();
  switch (a) {
    case 'CREATE_TASK':
      return tr('Tạo công việc');
    case 'STATUS_CHANGE':
    case 'UPDATE_STATUS':
      return tr('Đổi trạng thái');
    case 'UPDATE_TASK':
      return tr('Cập nhật công việc');
    case 'DELETE_TASK':
      return tr('Chuyển vào thùng rác');
    case 'RESTORE_TASK':
      return tr('Khôi phục công việc');
    default:
      return actionType;
  }
};

export const formatLogValueLabel = (val?: string | null): string => {
  if (!val) return '';
  const upper = val.trim().toUpperCase();
  if (
    ['TODO', 'IN_PROGRESS', 'IN_REVIEW', 'REVIEW', 'DONE', 'LOW', 'MEDIUM', 'HIGH', 'URGENT'].includes(
      upper
    )
  ) {
    return systemLabel(upper);
  }
  return val;
};

export const formatLogMessageLocalized = (msg?: string | null): string => {
  if (!msg) return '';
  return msg
    .replace(/\bTODO\b/gi, systemLabel('TODO'))
    .replace(/\bIN_PROGRESS\b/gi, systemLabel('IN_PROGRESS'))
    .replace(/\bIN_REVIEW\b/gi, systemLabel('IN_REVIEW'))
    .replace(/\bREVIEW\b/gi, systemLabel('IN_REVIEW'))
    .replace(/\bDONE\b/gi, systemLabel('DONE'))
    .replace(/\bLOW\b/gi, systemLabel('LOW'))
    .replace(/\bMEDIUM\b/gi, systemLabel('MEDIUM'))
    .replace(/\bHIGH\b/gi, systemLabel('HIGH'))
    .replace(/\bURGENT\b/gi, systemLabel('URGENT'));
};
