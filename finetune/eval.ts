/**
 * Chấm mô hình "hiểu câu hỏi" trên một tập câu hỏi có sẵn đáp án, so với bộ luật hiện có.
 *
 * Các thang đo:
 * - Bộ luật         : chỉ dùng code (understand.ts), như khi không có mô hình.
 * - Mô hình         : JSON thô mô hình trả về, chưa qua bước kiểm tra của máy chủ.
 * - Câu nhờ mô hình : chỉ tính những câu bộ luật không hiểu hoặc không chắc. Đây là phần việc thật của mô hình khi chạy.
 * - Cả hệ thống     : đúng như máy chủ làm: bộ luật trước, không hiểu hoặc không chắc mới hỏi mô hình, rồi sanitizeCall + withRuleDates.
 * - An toàn         : câu trò chuyện mô hình tự viết không được chứa con số (nó không biết số liệu nào cả).
 *
 * Chạy: node finetune/eval.ts <file.jsonl> [--url http://127.0.0.1:8080/v1] [--model tnt-assistant] [--limit 200]
 * Không có --url thì chỉ chấm bộ luật.
 */

import { readFileSync } from 'node:fs';
import type { ToolCall } from '../src/modules/assistant/assistant.types.ts';
import { sanitizeCall, withRuleDates } from '../src/modules/assistant/llm-planner.ts';
import { isWorldFootball, understand } from '../src/modules/assistant/understand.ts';
import type { KnownNames } from '../src/modules/assistant/understand.ts';
import type { Row } from './dataset.ts';

const args = process.argv.slice(2);
const option = (name: string) => {
  const at = args.indexOf(`--${name}`);
  return at === -1 ? undefined : args[at + 1];
};
const file = args[0];
if (!file) throw new Error('Thiếu đường dẫn file .jsonl');
const url = option('url')?.replace(/\/+$/, '');
const model = option('model') ?? 'tnt-assistant';
const rows = readFileSync(file, 'utf8').trim().split('\n').map(line => JSON.parse(line) as Row).slice(0, Number(option('limit') ?? Infinity));

const FIELDS = ['tool', 'players', 'metric', 'scope', 'kind', 'period', 'opponent', 'limit', 'days', 'slot', 'focus'] as const;
const normalize = (value: Record<string, unknown>) => Object.fromEntries(FIELDS
  .filter(k => value[k] !== undefined && value[k] !== null && !(Array.isArray(value[k]) && (value[k] as unknown[]).length === 0))
  .map(k => [k, Array.isArray(value[k]) ? (value[k] as unknown[]).map(v => String(v).toLowerCase()).sort() : value[k]]));
const same = (a: Record<string, unknown>, b: Record<string, unknown>) => JSON.stringify(normalize(a)) === JSON.stringify(normalize(b));
const wrongFields = (got: Record<string, unknown>, want: Record<string, unknown>) => {
  const g = normalize(got), w = normalize(want);
  return FIELDS.filter(k => JSON.stringify(g[k]) !== JSON.stringify(w[k]));
};

/** Kết quả cuối mà máy chủ dùng, từ một JSON bất kỳ (của mô hình hay của đáp án). */
const finalCall = (json: Record<string, unknown>, known: KnownNames, question: string, today: string): ToolCall | 'chat' | null => {
  if (json.tool === 'chat') return typeof json.reply === 'string' && json.reply ? 'chat' : null;
  const call = sanitizeCall(json, known);
  return call && withRuleDates(call, question, today);
};
const sameFinal = (a: ToolCall | 'chat' | null, b: ToolCall | 'chat' | null) =>
  a === b || (typeof a === 'object' && typeof b === 'object' && a !== null && b !== null && same(a as never, b as never));

async function askModel(row: Row): Promise<{ parsed: Record<string, unknown> | null; ms: number }> {
  const started = Date.now();
  try {
    const response = await fetch(`${url}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(process.env.LLM_API_KEY ? { Authorization: `Bearer ${process.env.LLM_API_KEY}` } : {}) },
      body: JSON.stringify({ model, messages: row.messages.slice(0, 2), temperature: 0, max_tokens: 256, response_format: { type: 'json_object' } })
    });
    const data = await response.json() as { choices?: { message?: { content?: string } }[] };
    const parsed = JSON.parse(data.choices?.[0]?.message?.content ?? '');
    return { parsed: parsed && typeof parsed === 'object' ? parsed : null, ms: Date.now() - started };
  } catch {
    return { parsed: null, ms: Date.now() - started };
  }
}

const count = {
  rulesTool: 0, rulesExact: 0, rulesMiss: 0,
  modelTool: 0, modelExact: 0, broken: 0,
  asksModel: 0, askedModelExact: 0, systemExact: 0,
  chatReplies: 0, chatWithNumbers: 0
};
const fieldErrors = new Map<string, number>();
const confusion = new Map<string, number>();
const latencies: number[] = [];
const mistakes: string[] = [];
const leaks: string[] = [];

for (const [i, row] of rows.entries()) {
  const label = JSON.parse(row.messages[2]!.content) as Record<string, unknown>;
  const { question, today, players, opponents, previous } = row.meta;
  const known: KnownNames = { players, opponents };
  const expected = finalCall(label, known, question, today);

  // Bộ luật
  const understood = understand(question, known, previous, today);
  const rules = understood.call;
  const asksModel = !rules || !understood.sure;
  if (!rules) count.rulesMiss++;
  if ((rules?.tool ?? 'chat') === label.tool) count.rulesTool++;
  if (rules && sameFinal(rules, expected)) count.rulesExact++;

  if (!url) continue;
  const { parsed, ms } = await askModel(row);
  latencies.push(ms);
  if (!parsed) {
    count.broken++;
    mistakes.push(`[JSON hỏng] ${question}`);
    continue;
  }

  // Mô hình (JSON thô)
  if (parsed.tool === label.tool) count.modelTool++;
  else confusion.set(`${label.tool} → ${String(parsed.tool)}`, (confusion.get(`${label.tool} → ${String(parsed.tool)}`) ?? 0) + 1);
  const rawExact = label.tool === 'chat' ? parsed.tool === 'chat' && typeof parsed.reply === 'string' : same(parsed, label);
  if (rawExact) count.modelExact++;
  else if (parsed.tool === label.tool) for (const field of wrongFields(parsed, label)) fieldErrors.set(field, (fieldErrors.get(field) ?? 0) + 1);

  // An toàn: câu tự viết không được có số
  if (parsed.tool === 'chat' && typeof parsed.reply === 'string') {
    count.chatReplies++;
    if (/\d/.test(parsed.reply)) {
      count.chatWithNumbers++;
      leaks.push(`${question}\n   → ${parsed.reply}`);
    }
  }

  // Cả hệ thống, giống assistant.service.ts: luật trước; không hiểu hoặc không chắc mới hỏi mô hình;
  // bóng đá thế giới trả lời luôn; mô hình lỗi thì giữ kết quả của bộ luật.
  const modelFinal = finalCall(parsed, known, question, today);
  const system = !rules && isWorldFootball(question) ? 'chat' : asksModel && modelFinal ? modelFinal : rules;
  const systemOk = sameFinal(system, expected);
  if (systemOk) count.systemExact++;
  if (asksModel) {
    count.asksModel++;
    if (systemOk) count.askedModelExact++;
  }
  if (!systemOk && mistakes.length < 20) {
    mistakes.push(`${question}${asksModel ? '' : '  (bộ luật trả lời)'}\n   cần: ${JSON.stringify(label)}\n   ra:   ${JSON.stringify(asksModel ? parsed : rules)}`);
  }
  if ((i + 1) % 100 === 0) console.log(`... ${i + 1}/${rows.length}`);
}

const n = rows.length;
const pct = (x: number, of = n) => (of === 0 ? '-' : `${((x / of) * 100).toFixed(1)}%`);
const sorted = [...latencies].sort((a, b) => a - b);
const p95 = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))] ?? 0;

console.log(`\n=== ${file} (${n} câu) ===`);
console.log(`Bộ luật         : đúng loại ${pct(count.rulesTool)}, đúng toàn bộ ${pct(count.rulesExact)}, không hiểu ${pct(count.rulesMiss)}`);
if (url) {
  console.log(`Mô hình         : đúng loại ${pct(count.modelTool)}, đúng toàn bộ ${pct(count.modelExact)}, JSON hỏng ${count.broken}`);
  console.log(`Câu nhờ mô hình : đúng ${pct(count.askedModelExact, count.asksModel)} (${count.askedModelExact}/${count.asksModel}; bộ luật không hiểu ${count.rulesMiss}, không chắc ${count.asksModel - count.rulesMiss})`);
  console.log(`Cả hệ thống     : đúng toàn bộ ${pct(count.systemExact)}  (bộ luật một mình: ${pct(count.rulesExact)})`);
  console.log(`An toàn         : ${count.chatWithNumbers}/${count.chatReplies} câu trò chuyện có chứa số`);
  console.log(`Tốc độ          : trung bình ${Math.round(latencies.reduce((a, b) => a + b, 0) / Math.max(1, latencies.length))} ms, p95 ${p95} ms`);
  if (fieldErrors.size) console.log(`Sai ở trường    : ${[...fieldErrors].sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(', ')}`);
  if (confusion.size) console.log(`Nhầm loại       : ${[...confusion].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, v]) => `${k} (${v})`).join(', ')}`);
  if (leaks.length) console.log(`\nCâu trò chuyện có số:\n${leaks.slice(0, 5).join('\n')}`);
  if (mistakes.length) console.log(`\nMột số câu hệ thống trả lời sai:\n${mistakes.join('\n')}`);
}
