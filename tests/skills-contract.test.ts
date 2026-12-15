import fs from 'node:fs';
import path from 'node:path';
import { expect, it } from 'vitest';

const claudeSkillsDir = path.join(process.cwd(), '.claude', 'skills');
const agentsSkillsDir = path.join(process.cwd(), '.agents', 'skills');

function skillNames(baseDir: string): string[] {
  return fs.readdirSync(baseDir, { withFileTypes: true }).filter(entry => entry.isDirectory()).map(entry => entry.name).sort();
}

function relativeFiles(baseDir: string, currentDir = baseDir): string[] {
  return fs.readdirSync(currentDir, { withFileTypes: true }).flatMap(entry => {
    const full = path.join(currentDir, entry.name);
    if (entry.isSymbolicLink()) throw new Error(`不應使用符號連結（會影響 Windows checkout）：${full}`);
    return entry.isDirectory() ? relativeFiles(baseDir, full) : [path.relative(baseDir, full).replace(/\\/g, '/')];
  }).sort();
}

function parseSkill(name: string) {
  const content = fs.readFileSync(path.join(agentsSkillsDir, name, 'SKILL.md'), 'utf8').replace(/\r\n/g, '\n');
  const match = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(content);
  if (!match) throw new Error(`${name}/SKILL.md 缺少 YAML frontmatter`);
  const fields: Record<string, string> = {};
  for (const line of match[1].split('\n').filter(value => value.trim())) {
    const colon = line.indexOf(':');
    const value = line.slice(colon + 1).trim();
    if (colon <= 0 || value.includes(': ')) throw new Error(`${name}/SKILL.md frontmatter 格式異常：${line}`);
    fields[line.slice(0, colon).trim()] = value;
  }
  return { fields, body: match[2] };
}

it('.claude/skills 與 .agents/skills 含完全一致的 16 個 skill（21 檔）', () => {
  expect(skillNames(claudeSkillsDir)).toHaveLength(16);
  expect(skillNames(agentsSkillsDir)).toEqual(skillNames(claudeSkillsDir));

  const files = relativeFiles(claudeSkillsDir);
  expect(files).toHaveLength(21);
  expect(relativeFiles(agentsSkillsDir)).toEqual(files);
  for (const file of files) {
    const same = fs.readFileSync(path.join(claudeSkillsDir, file)).equals(fs.readFileSync(path.join(agentsSkillsDir, file)));
    expect(same, `檔案內容不一致：${file}`).toBe(true);
  }
});

it('所有 SKILL.md 的 frontmatter 與相對連結有效', () => {
  for (const name of skillNames(agentsSkillsDir)) {
    const { fields, body } = parseSkill(name);
    expect(name).toMatch(/^[a-z0-9-]+$/);
    expect(fields.name).toBe(name);
    expect((fields.description ?? '').length, `${name} 的 description 過短或遺漏`).toBeGreaterThan(20);
    expect(body, `${name} 不應寫死 .claude/skills 路徑`).not.toContain('.claude/skills');
    for (const [, target] of body.matchAll(/\[[^\]]+\]\(([^)]+)\)/g)) {
      if (/^https?:\/\/|^#/.test(target)) continue;
      expect(fs.existsSync(path.join(agentsSkillsDir, name, target)), `${name} 的相對連結不存在：${target}`).toBe(true);
    }
  }
});

it.skipIf(process.platform === 'win32')('publish-gh-pages.sh 保留可執行權限', () => {
  for (const base of [claudeSkillsDir, agentsSkillsDir]) {
    const { mode } = fs.statSync(path.join(base, 'github-pages-static-publish', 'publish-gh-pages.sh'));
    expect(mode & 0o111).not.toBe(0);
  }
});
