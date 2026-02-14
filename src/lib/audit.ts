import * as fs from 'fs';
import * as path from 'path';
import { expandTilde } from './workspace.js';
import type { AuditResult, AuditIssue, AuditOptions, ContextFile } from './types.js';
import { DEFAULT_CONTEXT_FILES, IDENTITY_REQUIRED_FIELDS } from './types.js';

const DEFAULT_OPTIONS: AuditOptions = {
  requirePurpose: true,
  requireSnippets: false, // Optional
  maxFileSize: 18000
};

export function listContextFiles(workspacePath: string): ContextFile[] {
  const files: ContextFile[] = [];
  
  for (const name of DEFAULT_CONTEXT_FILES) {
    const filePath = path.join(workspacePath, name);
    const exists = fs.existsSync(filePath);
    
    let size: number | undefined;
    let lines: number | undefined;
    let lastModified: Date | undefined;
    
    if (exists) {
      const stats = fs.statSync(filePath);
      size = stats.size;
      lastModified = stats.mtime;
      
      const content = fs.readFileSync(filePath, 'utf-8');
      lines = content.split('\n').length;
    }
    
    files.push({
      name,
      path: filePath,
      exists,
      size,
      lines,
      lastModified
    });
  }
  
  return files;
}

function checkPurposeComment(content: string): AuditIssue | null {
  const purposeRegex = /<!--\s*PURPOSE:\s*.+-->/i;
  if (!purposeRegex.test(content)) {
    return {
      type: 'warn',
      message: 'Missing PURPOSE comment (<!-- PURPOSE: ... -->)'
    };
  }
  return null;
}

function checkSnippets(content: string): AuditIssue | null {
  const snippetStartRegex = /<!--\s*SNIPPET:\s*\w+\s*-->/;
  const snippetEndRegex = /<!--\s*END\s*SNIPPET:\s*\w+\s*-->/;
  
  const hasStart = snippetStartRegex.test(content);
  const hasEnd = snippetEndRegex.test(content);
  
  if (hasStart !== hasEnd) {
    return {
      type: 'warn',
      message: 'Mismatched SNIPPET tags - found opening without closing or vice versa'
    };
  }
  return null;
}

function checkIdentityFields(content: string): AuditIssue[] {
  const issues: AuditIssue[] = [];
  
  for (const field of IDENTITY_REQUIRED_FIELDS) {
    // Support both "**Field:**" and "- **Field:**" formats
    const regex1 = new RegExp(`\\*\\*${field}:\\*\\*`, 'mi');
    const regex2 = new RegExp(`-\\s*\\*\\*${field}:\\*\\*`, 'mi');
    if (!regex1.test(content) && !regex2.test(content)) {
      issues.push({
        type: 'error',
        message: `Missing required field: ${field}`
      });
    }
  }
  
  return issues;
}

function checkFileSize(content: string, maxSize: number): AuditIssue | null {
  if (content.length > maxSize) {
    return {
      type: 'warn',
      message: `File size ${content.length} chars exceeds ${maxSize} (approaches 20K truncation)`
    };
  }
  return null;
}

function checkNamingConsistency(workspacePath: string): AuditIssue[] {
  const issues: AuditIssue[] = [];
  
  const identityPath = path.join(workspacePath, 'IDENTITY.md');
  const soulPath = path.join(workspacePath, 'SOUL.md');
  
  if (!fs.existsSync(identityPath) || !fs.existsSync(soulPath)) {
    return issues;
  }
  
  const identityContent = fs.readFileSync(identityPath, 'utf-8');
  const soulContent = fs.readFileSync(soulPath, 'utf-8');
  
  // Extract name from IDENTITY.md (support both formats)
  const nameMatch1 = identityContent.match(/^\*\*Name:\*\*\s*(.+)$/m);
  const nameMatch2 = identityContent.match(/^-\s*\*\*Name:\*\*\s*(.+)$/m);
  const nameMatch = nameMatch1 || nameMatch2;
  
  if (nameMatch) {
    const identityName = nameMatch[1].trim();
    
    // Check if name appears in SOUL.md
    if (!soulContent.includes(identityName)) {
      issues.push({
        type: 'warn',
        message: `Name "${identityName}" from IDENTITY.md not found in SOUL.md`
      });
    }
  }
  
  return issues;
}

export function auditWorkspace(workspacePath: string, options: AuditOptions = {}): AuditResult[] {
  const opts = { ...DEFAULT_OPTIONS, ...options };
  const results: AuditResult[] = [];
  
  const files = listContextFiles(workspacePath);
  const consistencyIssues = checkNamingConsistency(workspacePath);
  
  for (const file of files) {
    const issues: AuditIssue[] = [];
    
    if (!file.exists) {
      results.push({
        file: file.name,
        path: file.path,
        status: 'missing',
        issues: [{ type: 'warn', message: 'File does not exist' }]
      });
      continue;
    }
    
    const content = fs.readFileSync(file.path, 'utf-8');
    
    // Check PURPOSE comment for bootstrap files
    const bootstrapFiles = ['SOUL.md', 'IDENTITY.md', 'USER.md', 'AGENTS.md', 'TOOLS.md', 'HEARTBEAT.md'];
    if (opts.requirePurpose && bootstrapFiles.includes(file.name)) {
      const purposeIssue = checkPurposeComment(content);
      if (purposeIssue) issues.push(purposeIssue);
    }
    
    // Check SNIPPET tags (optional)
    if (opts.requireSnippets) {
      const snippetIssue = checkSnippets(content);
      if (snippetIssue) issues.push(snippetIssue);
    }
    
    // Check IDENTITY required fields
    if (file.name === 'IDENTITY.md') {
      issues.push(...checkIdentityFields(content));
    }
    
    // Check file size
    const sizeIssue = checkFileSize(content, opts.maxFileSize || 18000);
    if (sizeIssue) issues.push(sizeIssue);
    
    // Determine status
    let status: 'pass' | 'warn' | 'error' = 'pass';
    if (issues.some(i => i.type === 'error')) {
      status = 'error';
    } else if (issues.length > 0) {
      status = 'warn';
    }
    
    results.push({
      file: file.name,
      path: file.path,
      status,
      issues
    });
  }
  
  // Add workspace-level consistency issues to SOUL.md result
  const soulResult = results.find(r => r.file === 'SOUL.md');
  if (soulResult && consistencyIssues.length > 0) {
    soulResult.issues.push(...consistencyIssues);
    if (soulResult.status === 'pass') {
      soulResult.status = 'warn';
    }
  }
  
  return results;
}
