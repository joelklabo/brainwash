import * as fs from 'fs';
import * as path from 'path';

export function readContextFile(workspacePath: string, filename: string): string | null {
  const filePath = path.join(workspacePath, filename);
  if (!fs.existsSync(filePath)) {
    return null;
  }
  return fs.readFileSync(filePath, 'utf-8');
}

export function writeContextFile(workspacePath: string, filename: string, content: string): void {
  const filePath = path.join(workspacePath, filename);
  fs.writeFileSync(filePath, content, 'utf-8');
}

export function openInEditor(filePath: string): void {
  const editor = process.env.EDITOR || process.env.VISUAL || 'nano';
  const { execSync } = require('child_process');
  
  try {
    execSync(`${editor} "${filePath}"`, { stdio: 'inherit' });
  } catch (error) {
    throw new Error(`Failed to open editor: ${editor}`);
  }
}

export function initContextFiles(workspacePath: string, templatesDir?: string): string[] {
  const created: string[] = [];
  const tmplDir = templatesDir || path.join(process.cwd(), 'templates');
  
  const files = [
    { src: 'SOUL.md', name: 'SOUL.md' },
    { src: 'IDENTITY.md', name: 'IDENTITY.md' },
    { src: 'USER.md', name: 'USER.md' },
    { src: 'AGENTS.md', name: 'AGENTS.md' },
    { src: 'TOOLS.md', name: 'TOOLS.md' },
    { src: 'HEARTBEAT.md', name: 'HEARTBEAT.md' }
  ];
  
  for (const file of files) {
    const destPath = path.join(workspacePath, file.name);
    
    if (fs.existsSync(destPath)) {
      continue;
    }
    
    const srcPath = path.join(tmplDir, file.src);
    if (fs.existsSync(srcPath)) {
      const content = fs.readFileSync(srcPath, 'utf-8');
      fs.writeFileSync(destPath, content, 'utf-8');
      created.push(file.name);
    }
  }
  
  return created;
}
