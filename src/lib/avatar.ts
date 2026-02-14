import * as fs from 'fs';
import * as path from 'path';

export function generateAvatarPrompt(workspacePath: string): string {
  const identityPath = path.join(workspacePath, 'IDENTITY.md');
  const soulPath = path.join(workspacePath, 'SOUL.md');
  
  let identityContent = '';
  let soulContent = '';
  
  if (fs.existsSync(identityPath)) {
    identityContent = fs.readFileSync(identityPath, 'utf-8');
  }
  
  if (fs.existsSync(soulPath)) {
    soulContent = fs.readFileSync(soulPath, 'utf-8');
  }
  
  if (!identityContent && !soulContent) {
    return 'No IDENTITY.md or SOUL.md found in workspace. Create these files first.';
  }
  
  // Extract key details
  const promptParts: string[] = [];
  
  // From IDENTITY.md
  const nameMatch = identityContent.match(/^\*\*Name:\*\*\s*(.+)$/m);
  const creatureMatch = identityContent.match(/^\*\*Creature:\*\*\s*(.+)$/m);
  const vibeMatch = identityContent.match(/^\*\*Vibe:\*\*\s*(.+)$/m);
  const emojiMatch = identityContent.match(/^\*\*Emoji:\*\*\s*(.+)$/m);
  
  if (nameMatch) {
    promptParts.push(`**${nameMatch[1].trim()}** - ${creatureMatch?.[1]?.trim() || 'a being'}`);
  }
  
  if (vibeMatch) {
    promptParts.push(`Vibe: ${vibeMatch[1].trim()}`);
  }
  
  // Extract visual description section
  const visualMatch = identityContent.match(/##\s*Visual Identity\s*\n([\s\S]*?)(?:\n##|\n---)/i);
  if (visualMatch) {
    promptParts.push(`\nVisual: ${visualMatch[1].trim()}`);
  }
  
  // Extract mood indicators
  const moodMatch = identityContent.match(/##\s*Mood indicators\s*\n([\s\S]*?)(?:\n##|\n---)/i);
  if (moodMatch) {
    promptParts.push(`\nMood indicators:\n${moodMatch[1].trim()}`);
  }
  
  // From SOUL.md - extract key personality traits
  const essenceMatch = soulContent.match(/##\s*Essence\s*\n([\s\S]*?)(?:\n##|\n#)/i);
  if (essenceMatch) {
    promptParts.push(`\nEssence: ${essenceMatch[1].trim().substring(0, 300)}`);
  }
  
  // Voice rules section - key personality
  const voiceMatch = soulContent.match(/##\s*Voice Rules\s*\n([\s\S]*?)(?:\n##|\n#)/i);
  if (voiceMatch) {
    const rules = voiceMatch[1].split('\n').filter(l => l.trim().startsWith('-') || l.trim().startsWith('1.'));
    if (rules.length > 0) {
      promptParts.push(`\nPersonality traits: ${rules.slice(0, 3).join(' ').substring(0, 200)}`);
    }
  }
  
  // Glossary/key terms
  const glossaryMatch = soulContent.match(/##\s*\w*\s*Glossary\s*\n([\s\S]*?)(?:\n##|\n#)/i);
  if (glossaryMatch) {
    promptParts.push(`\nKey terms: ${glossaryMatch[1].trim().substring(0, 200)}`);
  }
  
  return `Generate an avatar for an OpenClaw persona based on:\n\n${promptParts.join('\n\n')}`;
}
