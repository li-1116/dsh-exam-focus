#!/usr/bin/env node
// 校验复习包：三档不混排、每条考点有出处与摘录、自测题带出处。
// 用法: node check-review-pack.mjs <复习包.md> [--json]
// 退出码: 0 通过 / 1 有 error / 2 用法错误
import { readFileSync } from 'node:fs';

const file = process.argv[2];
if (!file) { console.error('用法: node check-review-pack.mjs <复习包.md>'); process.exit(2); }
const text = readFileSync(file, 'utf8');
const errors = [], warnings = [];

// 五段结构
const sections = ['输入与信号', '考点清单', 'AI 推测区', '待确认区', '自测题'];
const idx = {};
for (const s of sections) {
  const m = text.match(new RegExp(`^##\\s+.*${s}`, 'm'));
  if (!m) errors.push(`缺失段落: ## ${s}`);
  else idx[s] = m.index;
}
const slice = (a, b) => (idx[a] != null ? text.slice(idx[a], idx[b] ?? undefined) : '');

// 考点清单逐条查
const listPart = slice('考点清单', 'AI 推测区');
const entries = listPart.split(/^###\s+/m).slice(1);
const counts = { 老师标记: 0, 用户指定: 0 };
if (idx['考点清单'] != null && entries.length === 0) errors.push('考点清单为空');
for (const e of entries) {
  const title = e.split('\n')[0].trim();
  const tier = e.match(/来源档位\*\*[:：]\s*(老师标记|用户指定|AI\s*推测)/);
  if (!tier) errors.push(`考点「${title}」缺来源档位或档位写法不对`);
  else if (/AI/.test(tier[1])) errors.push(`考点「${title}」是 AI 推测，混进了正式清单，应移入 AI 推测区`);
  else counts[tier[1]]++;
  for (const field of ['出处', '原文摘录', '要点']) {
    if (!new RegExp(`\\*\\*${field}\\*\\*[:：]\\s*\\S`).test(e)) errors.push(`考点「${title}」缺字段: ${field}`);
  }
  if (/待确认/.test(e.split('\n').find(l => l.includes('出处')) || '')) warnings.push(`考点「${title}」出处标了待确认，确认后记得回填`);
}

// 自测题逐题查出处
const quizPart = slice('自测题', undefined);
const questions = quizPart.split(/^\d+[.、]\s+/m).slice(1);
if (idx['自测题'] != null && questions.length === 0) warnings.push('自测题为空（题型未知时可以，先向用户确认题型）');
questions.forEach((q, i) => {
  if (!/出处/.test(q)) errors.push(`自测题第 ${i + 1} 题缺出处`);
  if (!/答案/.test(q)) errors.push(`自测题第 ${i + 1} 题缺答案`);
});

const report = { file, 考点: entries.length, 分档: counts, 自测题: questions.length, errors, warnings };
if (process.argv.includes('--json')) console.log(JSON.stringify(report, null, 2));
else {
  console.log(`考点 ${entries.length} 条（老师标记 ${counts.老师标记} / 用户指定 ${counts.用户指定}），自测题 ${questions.length} 道`);
  warnings.forEach(w => console.log('⚠️ ' + w));
  errors.forEach(e => console.log('❌ ' + e));
  console.log(errors.length ? `校验未通过：${errors.length} 个 error` : '✅ 校验通过');
}
process.exit(errors.length ? 1 : 0);
