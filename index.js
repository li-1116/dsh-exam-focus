/**
 * Host half of the `dsh-exam-focus` bundle.
 *
 * Registers one skill provider into `ctx.skills`. Registration shape aligned
 * with GamecialX/dsh-study-notes (MIT): `ctx.skills.registerProvider(() =>
 * provider)`, provider exposes `list()` summaries and `get(candidate)`.
 * SKILL.md must carry YAML frontmatter with a `description`.
 * Imports nothing outside `node:` builtins: no dependencies, offline install.
 */
import { readFileSync, statSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const name = 'exam-focus';
export const inject = ['skills'];

const PROVIDER = 'dsh-exam-focus';
const BUNDLED_SKILL_RANK = 600;
const FRONTMATTER = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/u;

function parseSkill(raw, path) {
  const match = FRONTMATTER.exec(raw);
  if (match?.[1] === undefined) throw new Error(`${PROVIDER}: ${path} has no YAML frontmatter`);
  const fields = new Map();
  for (const line of match[1].split(/\r?\n/u)) {
    const sep = line.indexOf(':');
    if (sep < 1) continue;
    fields.set(line.slice(0, sep).trim(), line.slice(sep + 1).trim().replace(/^['"]|['"]$/g, ''));
  }
  const description = fields.get('description');
  if (!description) throw new Error(`${PROVIDER}: ${path} has no description`);
  return {
    name: fields.get('name') || 'exam-focus',
    description,
    whenToUse: fields.get('whenToUse') || undefined,
    content: raw.slice(match[0].length).trim(),
  };
}

export function apply(ctx) {
  const skillDirectory = fileURLToPath(new URL('./assets/exam-focus/', import.meta.url));
  const skillPath = join(skillDirectory, 'SKILL.md');
  if (!statSync(skillPath, { throwIfNoEntry: false })?.isFile()) {
    console.error('[exam-focus] 找不到 SKILL.md，请检查路径:', skillPath);
    return;
  }
  const parsed = parseSkill(readFileSync(skillPath, 'utf8'), skillPath);
  const summary = {
    name: parsed.name,
    description: parsed.description,
    ...(parsed.whenToUse ? { whenToUse: parsed.whenToUse } : {}),
    invocation: { modelInvocable: true, userInvocable: true },
    provider: PROVIDER,
    source: 'bundled',
    rank: BUNDLED_SKILL_RANK,
    resourceBase: { kind: 'directory', path: skillDirectory },
    locator: skillPath,
  };
  const provider = {
    name: PROVIDER,
    list: () => Promise.resolve([summary]),
    async get(candidate, options) {
      if (candidate.name !== summary.name) return undefined;
      const raw = await readFile(candidate.locator, { encoding: 'utf8', signal: options?.signal });
      const { locator: _locator, ...rest } = summary;
      return { ...rest, content: parseSkill(raw, candidate.locator).content };
    },
  };
  if (typeof ctx?.skills?.registerProvider !== 'function') {
    console.error('[exam-focus] ctx.skills.registerProvider 不可用，ctx.skills 方法:',
      ctx?.skills ? Object.keys(ctx.skills) : 'ctx.skills 为空');
    return;
  }
  ctx.skills.registerProvider(() => provider);
  console.log('[exam-focus] 已注册技能 provider:', PROVIDER);
}
