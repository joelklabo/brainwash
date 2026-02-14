#!/usr/bin/env node

import { Command } from 'commander';
import * as fs from 'fs';
import * as path from 'path';
import * as readline from 'readline';
import pc from 'picocolors';
import { 
  expandTilde, 
  loadConfig, 
  saveConfig, 
  discoverWorkspaces 
} from './lib/workspace.js';
import { listContextFiles, auditWorkspace } from './lib/audit.js';
import { generateAvatarPrompt } from './lib/avatar.js';
import { readContextFile, initContextFiles, openInEditor } from './lib/files.js';

const DEFAULT_CONTEXT_FILES = [
  'SOUL.md', 'IDENTITY.md', 'USER.md', 'AGENTS.md', 
  'TOOLS.md', 'HEARTBEAT.md', 'BOOTSTRAP.md', 'MEMORY.md'
];

let workspacePath: string;

function prompt(question: string): Promise<string> {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
  });
  return new Promise(resolve => rl.question(question, answer => {
    rl.close();
    resolve(answer);
  }));
}

async function getWorkspace(): Promise<string> {
  // 1. Check BRAINWASH_WORKSPACE env
  const envWorkspace = process.env.BRAINWASH_WORKSPACE;
  if (envWorkspace && fs.existsSync(expandTilde(envWorkspace))) {
    return expandTilde(envWorkspace);
  }
  
  // 2. Check config file
  const config = loadConfig();
  if (config?.workspace && fs.existsSync(expandTilde(config.workspace))) {
    return expandTilde(config.workspace);
  }
  
  // 3. Discover workspaces
  const workspaces = discoverWorkspaces();
  
  if (workspaces.length === 0) {
    console.error(pc.red('No workspace found. Use --workspace to specify one.'));
    process.exit(1);
  }
  
  if (workspaces.length === 1) {
    return workspaces[0].path;
  }
  
  // 4. Prompt selection
  console.log(pc.cyan('\n🔍 Auto-discovering workspaces...\n'));
  
  workspaces.forEach((ws, i) => {
    const marker = ws.isDefault ? pc.green(' (default)') : '';
    console.log(`  [${i + 1}] ${ws.name}${marker}`);
    console.log(pc.dim(`       ${ws.path}`));
  });
  
  const answer = await prompt('\nEnter number: ');
  const index = parseInt(answer.trim()) - 1;
  
  if (isNaN(index) || index < 0 || index >= workspaces.length) {
    console.error(pc.red('Invalid selection'));
    process.exit(1);
  }
  
  const selected = workspaces[index].path;
  
  // Save as default
  saveConfig({ workspace: selected, lastUpdated: new Date().toISOString().split('T')[0] });
  console.log(pc.green(`\n✓ Saved default workspace to ~/.config/brainwash/settings.json\n`));
  
  return selected;
}

async function resolveWorkspace(workspaceOption?: string): Promise<string> {
  if (workspaceOption) {
    const ws = expandTilde(workspaceOption);
    if (!fs.existsSync(ws)) {
      console.error(pc.red(`Workspace not found: ${ws}`));
      process.exit(1);
    }
    return ws;
  }
  return getWorkspace();
}

const program = new Command();

program
  .name('brainwash')
  .description('Manage OpenClaw persona context files')
  .version('0.1.0');

// Default command - show all workspaces
program.action(async () => {
  const workspaces = discoverWorkspaces();
  
  console.log(pc.cyan('🔍 brainwash - Persona Context Manager\n'));
  console.log(pc.bold('Available workspaces:\n'));
  
  for (const ws of workspaces) {
    const marker = ws.isDefault ? pc.green(' (default)') : '';
    console.log(`  ${ws.name}${marker}`);
    console.log(pc.dim(`    ${ws.path}`));
  }
  
  console.log(pc.dim('\nUse: brainwash --workspace <path> [command]'));
  console.log(pc.dim('Or run: brainwash list --workspace <path>'));
});

// list
program.command('list')
  .description('List all context files with status')
  .option('-w, --workspace <path>', 'Workspace path')
  .action(async (opts) => {
    const workspace = await resolveWorkspace(opts.workspace);
    console.log(pc.cyan(`📁 Workspace: ${workspace}\n`));
    
    const files = listContextFiles(workspace);
    
    for (const file of files) {
      if (file.exists) {
        const size = (file.size || 0) / 1024;
        console.log(
          `  ${pc.green('✅')} ${file.name.padEnd(14)} ${pc.dim(`${file.lines} lines (${size.toFixed(1)}KB)`)}`
        );
      } else {
        console.log(`  ${pc.yellow('⚠️')} ${file.name.padEnd(14)} ${pc.dim('missing')}`);
      }
    }
  });

// show
program.command('show <file>')
  .description('Show contents of a context file (soul, identity, user, agents, tools, heartbeat, memory)')
  .option('-w, --workspace <path>', 'Workspace path')
  .action(async (fileName: string, opts) => {
    const workspace = await resolveWorkspace(opts.workspace);
    
    const normalized = fileName.toLowerCase();
    let targetFile = DEFAULT_CONTEXT_FILES.find(f => f.toLowerCase().startsWith(normalized));
    
    if (!targetFile) {
      if (DEFAULT_CONTEXT_FILES.includes(fileName)) {
        targetFile = fileName;
      } else {
        console.error(pc.red(`Unknown file: ${fileName}`));
        console.log(pc.dim('Available: ' + DEFAULT_CONTEXT_FILES.join(', ')));
        process.exit(1);
      }
    }
    
    const content = readContextFile(workspace, targetFile);
    
    if (!content) {
      console.error(pc.red(`File not found: ${targetFile}`));
      process.exit(1);
    }
    
    console.log(content);
  });

// audit
program.command('audit')
  .description('Validate files against OpenClaw conventions')
  .option('-w, --workspace <path>', 'Workspace path')
  .option('--json', 'Output as JSON')
  .action(async (opts) => {
    const workspace = await resolveWorkspace(opts.workspace);
    
    const results = auditWorkspace(workspace);
    
    if (opts.json) {
      console.log(JSON.stringify(results, null, 2));
      return;
    }
    
    console.log(pc.cyan(`🔍 Auditing ${workspace}\n`));
    
    let hasIssues = false;
    
    for (const result of results) {
      const icon = result.status === 'pass' ? pc.green('✅') 
        : result.status === 'warn' ? pc.yellow('⚠️')
        : result.status === 'error' ? pc.red('❌')
        : pc.yellow('⚠️');
      
      console.log(`  ${icon} ${result.file.padEnd(14)}`);
      
      if (result.issues.length > 0) {
        hasIssues = true;
        for (const issue of result.issues) {
          const color = issue.type === 'error' ? pc.red : pc.yellow;
          console.log(color(`       • ${issue.message}`));
        }
      }
    }
    
    if (!hasIssues) {
      console.log(pc.green('\n✓ All checks passed!'));
    }
  });

// edit
program.command('edit <file>')
  .description('Edit a context file in $EDITOR')
  .option('-w, --workspace <path>', 'Workspace path')
  .action(async (fileName: string, opts) => {
    const workspace = await resolveWorkspace(opts.workspace);
    
    const normalized = fileName.toLowerCase();
    let targetFile = DEFAULT_CONTEXT_FILES.find(f => f.toLowerCase().startsWith(normalized));
    
    if (!targetFile) {
      if (DEFAULT_CONTEXT_FILES.includes(fileName)) {
        targetFile = fileName;
      } else {
        console.error(pc.red(`Unknown file: ${fileName}`));
        process.exit(1);
      }
    }
    
    const filePath = path.join(workspace, targetFile);
    
    if (!fs.existsSync(filePath)) {
      console.error(pc.red(`File not found: ${targetFile}`));
      console.log(pc.dim('Run "brainwash init" to create missing files'));
      process.exit(1);
    }
    
    openInEditor(filePath);
  });

// avatar
program.command('avatar')
  .description('Generate avatar prompt from IDENTITY.md and SOUL.md')
  .option('-w, --workspace <path>', 'Workspace path')
  .action(async (opts) => {
    const workspace = await resolveWorkspace(opts.workspace);
    
    const prompt = generateAvatarPrompt(workspace);
    
    console.log(pc.cyan('🎨 Avatar Prompt\n'));
    console.log(prompt);
  });

// init
program.command('init')
  .description('Create missing context files from templates')
  .option('-w, --workspace <path>', 'Workspace path')
  .action(async (opts) => {
    const workspace = await resolveWorkspace(opts.workspace);
    
    // Find templates - check multiple locations
    const searchPaths = [
      path.join(process.cwd(), 'templates'),
      path.join(path.dirname(process.execPath), 'templates'),
      path.join(__dirname, '..', 'templates'),
    ];
    
    let templatesDir: string | undefined;
    for (const p of searchPaths) {
      if (fs.existsSync(p)) {
        templatesDir = p;
        break;
      }
    }
    
    if (!templatesDir) {
      console.error(pc.red('Templates directory not found'));
      process.exit(1);
    }
    
    const created = initContextFiles(workspace, templatesDir);
    
    if (created.length === 0) {
      console.log(pc.yellow('No new files created (all exist)'));
    } else {
      console.log(pc.green(`✓ Created: ${created.join(', ')}`));
    }
  });

// status
program.command('status')
  .description('Quick summary of workspace')
  .option('-w, --workspace <path>', 'Workspace path')
  .action(async (opts) => {
    const workspace = await resolveWorkspace(opts.workspace);
    
    console.log(pc.cyan(`📁 Workspace: ${workspace}\n`));
    
    const files = listContextFiles(workspace);
    const existing = files.filter(f => f.exists).length;
    const missing = files.filter(f => !f.exists).length;
    const totalSize = files.reduce((acc, f) => acc + (f.size || 0), 0);
    
    console.log(`  Context files: ${existing} existing, ${missing} missing`);
    console.log(`  Total size:   ${(totalSize / 1024).toFixed(1)} KB\n`);
    
    // Run quick audit
    const results = auditWorkspace(workspace);
    const issues = results.flatMap(r => r.issues).length;
    const errors = results.flatMap(r => r.issues).filter(i => i.type === 'error').length;
    
    if (errors > 0) {
      console.log(`  ${pc.red('❌')} ${errors} error(s), ${issues - errors} warning(s)`);
    } else if (issues > 0) {
      console.log(`  ${pc.yellow('⚠️')} ${issues} warning(s)`);
    } else {
      console.log(pc.green('  ✅ All checks passed'));
    }
  });

program.parse();
