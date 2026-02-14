import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import { homedir } from 'os';
import type { WorkspaceInfo, Config } from './types.js';

const DEFAULT_CONFIG_PATH = path.join(homedir(), '.config', 'brainwash', 'settings.json');

export function expandTilde(filepath: string): string {
  if (filepath.startsWith('~/') || filepath === '~') {
    return filepath.replace(/^~/, homedir());
  }
  return filepath;
}

export function getOpenclawConfigPath(): string {
  return path.join(homedir(), '.openclaw', 'openclaw.json');
}

export function getDefaultWorkspace(): string {
  return path.join(homedir(), '.openclaw', 'workspace');
}

export function getProfileWorkspace(): string | null {
  const profile = process.env.OPENCLAW_PROFILE;
  if (profile && profile !== 'default') {
    return path.join(homedir(), '.openclaw', `workspace-${profile}`);
  }
  return null;
}

export function loadConfig(): Config | null {
  try {
    const configPath = expandTilde(DEFAULT_CONFIG_PATH);
    if (fs.existsSync(configPath)) {
      return JSON.parse(fs.readFileSync(configPath, 'utf-8'));
    }
  } catch {
    // Config doesn't exist or is invalid
  }
  return null;
}

export function saveConfig(config: Config): void {
  const configDir = path.dirname(expandTilde(DEFAULT_CONFIG_PATH));
  if (!fs.existsSync(configDir)) {
    fs.mkdirSync(configDir, { recursive: true });
  }
  fs.writeFileSync(
    expandTilde(DEFAULT_CONFIG_PATH),
    JSON.stringify(config, null, 2) + '\n'
  );
}

export function readOpenclawConfig(): any {
  try {
    const configPath = getOpenclawConfigPath();
    if (fs.existsSync(configPath)) {
      return JSON.parse(fs.readFileSync(configPath, 'utf-8'));
    }
  } catch {
    // Ignore errors
  }
  return null;
}

export function discoverWorkspaces(): WorkspaceInfo[] {
  const workspaces: WorkspaceInfo[] = [];
  const seen = new Set<string>();

  // 1. Check config file first
  const config = loadConfig();
  if (config?.workspace) {
    const wsPath = expandTilde(config.workspace);
    if (fs.existsSync(wsPath) && !seen.has(wsPath)) {
      workspaces.push({ path: wsPath, name: path.basename(wsPath), isDefault: true });
      seen.add(wsPath);
    }
  }

  // 2. Check OPENCLAW_PROFILE workspace
  const profileWorkspace = getProfileWorkspace();
  if (profileWorkspace && fs.existsSync(profileWorkspace) && !seen.has(profileWorkspace)) {
    workspaces.push({ 
      path: profileWorkspace, 
      name: path.basename(profileWorkspace), 
      isDefault: false 
    });
    seen.add(profileWorkspace);
  }

  // 3. Parse openclaw.json for agent workspaces
  const openclawConfig = readOpenclawConfig();
  if (openclawConfig?.agents?.list) {
    for (const agent of openclawConfig.agents.list) {
      if (agent.workspace && fs.existsSync(agent.workspace) && !seen.has(agent.workspace)) {
        workspaces.push({
          path: agent.workspace,
          name: agent.name || agent.id,
          isDefault: agent.default === true && workspaces.length === 0
        });
        seen.add(agent.workspace);
      }
    }
  }

  // 4. Check default workspace
  const defaultWs = getDefaultWorkspace();
  if (fs.existsSync(defaultWs) && !seen.has(defaultWs)) {
    workspaces.push({ path: defaultWs, name: 'default', isDefault: workspaces.length === 0 });
    seen.add(defaultWs);
  }

  // 5. Check ~/personas/* directories
  const personasDir = path.join(homedir(), 'personas');
  if (fs.existsSync(personasDir)) {
    const entries = fs.readdirSync(personasDir, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.isDirectory()) {
        const wsPath = path.join(personasDir, entry.name);
        if (!seen.has(wsPath)) {
          workspaces.push({ path: wsPath, name: entry.name, isDefault: false });
          seen.add(wsPath);
        }
      }
    }
  }

  return workspaces;
}

export function selectWorkspace(workspaces: WorkspaceInfo[]): string | null {
  if (workspaces.length === 0) {
    return null;
  }
  if (workspaces.length === 1) {
    return workspaces[0].path;
  }
  
  // Return default or first one
  const defaultWs = workspaces.find(w => w.isDefault);
  return defaultWs?.path || workspaces[0].path;
}
