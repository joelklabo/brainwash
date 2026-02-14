export interface WorkspaceInfo {
  path: string;
  name: string;
  isDefault: boolean;
}

export interface ContextFile {
  name: string;
  path: string;
  exists: boolean;
  size?: number;
  lines?: number;
  lastModified?: Date;
}

export interface AuditResult {
  file: string;
  path: string;
  status: 'pass' | 'warn' | 'error' | 'missing';
  issues: AuditIssue[];
}

export interface AuditIssue {
  type: 'warn' | 'error';
  message: string;
}

export interface Config {
  workspace?: string;
  lastUpdated?: string;
}

export interface AuditOptions {
  requirePurpose?: boolean;
  requireSnippets?: boolean;
  maxFileSize?: number;
}

export const DEFAULT_CONTEXT_FILES = [
  'SOUL.md',
  'IDENTITY.md',
  'USER.md',
  'AGENTS.md',
  'TOOLS.md',
  'HEARTBEAT.md',
  'BOOTSTRAP.md',
  'MEMORY.md'
];

export const IDENTITY_REQUIRED_FIELDS = [
  'Name',
  'Creature', 
  'Vibe',
  'Emoji',
  'Avatar'
];
