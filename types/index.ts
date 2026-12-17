// Enums
export type TaskStatus = 'TODO' | 'IN_PROGRESS' | 'IN_REVIEW' | 'REVIEW' | 'DONE';
export type TaskPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
export type SprintStatus = 'FUTURE' | 'ACTIVE' | 'CLOSED';
export type AgentType = 'REQUIREMENT' | 'PM' | 'TECHNICAL_ADVISOR';
export type RoleName = 'ADMIN' | 'PM' | 'MEMBER';
export type SpaceRoleType = 'PM' | 'ASSISTANT' | 'MEMBER';

// User & Auth
export interface User {
  id: number;
  username: string;
  email: string;
  isAdmin: boolean;
  createdAt: string;
  fullName?: string;
  displayName?: string;
  avatarUrl?: string;
  phoneNumber?: string;
  jobTitle?: string;
  bio?: string;
}

export interface SpaceMember {
  id?: {
    spaceId: number;
    userId: number;
  };
  spaceId?: number;
  userId?: number;
  roleId: number;
  joinedAt?: string;
}

export type OtpPurpose = 'LOGIN' | 'REGISTER';

export interface AuthResponse {
  accessToken?: string;
  refreshToken?: string;
  tokenType?: string;
  user?: User;
  otpRequired?: boolean;
  challengeId?: string;
  otpPurpose?: OtpPurpose;
  otpEmail?: string;
  expiresInSeconds?: number;
  resendCooldownSeconds?: number;
}

// Workspace & Space
export interface Workspace {
  id: number;
  name: string;
  description?: string;
  ownerId: number;
  createdAt: string;
}

export interface WorkspaceMember {
  workspaceId: number;
  userId: number;
  roleId: number;
  status: "ACCEPTED" | "PENDING" | "REJECTED";
  joinedAt: string;
}

export interface ClassifiedWorkspaces {
  ownedWorkspaces: Workspace[];
  joinedWorkspaces: Workspace[];
  pendingWorkspaces: Workspace[];
}

export interface Space {
  id: number;
  workspaceId: number;
  name: string;
  startDate?: string;
  endDate?: string;
  isPrivate?: boolean;
  createdAt: string;
}

export interface Sprint {
  id: number;
  spaceId: number;
  name: string;
  goal?: string;
  status: SprintStatus;
  startDate?: string;
  endDate?: string;
  createdAt: string;
}

// Task & Kanban
export interface Task {
  id: number;
  spaceId: number;
  sprintId?: number | null;
  sprintName?: string;
  title: string;
  description?: string;
  status: TaskStatus;
  priority: TaskPriority;
  ownerId?: number | null; // Assignee ID
  ownerName?: string;
  assignee?: { id?: number; fullName?: string; email?: string };
  assignedRole?: string;
  suggestedMemberName?: string;
  riskWarning?: string;
  estimatedDays?: number;
  startDate?: string;
  dueDate?: string;
  createdAt: string;
  isDeleted?: boolean;
  deletedAt?: string;
}

export interface TaskNote {
  id: number;
  taskId: number;
  taskTitle?: string;
  authorId: number;
  authorName?: string;
  noteContent: string;
  createdAt: string;
}

export interface WorkspaceLog {
  id: number;
  workspaceId: number;
  taskId?: number | null;
  taskTitle?: string;
  userId: number;
  actionType: string;
  oldValue?: string;
  newValue?: string;
  logMessage: string;
  createdAt: string;
}

// AI Chat
export interface ChatMessage {
  id: number;
  threadId: number;
  senderType: 'USER' | 'ASSISTANT' | 'SYSTEM';
  messageContent: string;
  // Local system examples can be translated; real chat content stays untouched.
  systemGenerated?: boolean;
  systemMessageValues?: Record<string, string | number>;
  jsonPayload?: string; // Task Deconstruction preview JSON
  createdAt: string;
}

export interface DeconstructedTaskItem {
  title: string;
  description?: string;
  priority?: TaskPriority;
}

export interface NotificationItem {
  id: number;
  userId: number;
  title?: string;
  message: string;
  type?: string;
  isRead: boolean;
  createdAt: string;
}

export interface AppVersionInfo {
  currentVersion?: string;
  latestVersion: string;
  releaseNotes?: string;
  downloadUrl?: string;
  forceUpdate?: boolean;
  updateAvailable?: boolean;
}

// Generic API Response Wrapper
export interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data: T;
  timestamp?: string;
}
