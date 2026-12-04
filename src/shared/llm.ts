/**
 * Gọi mô hình ngôn ngữ và nhận về JSON. Có hai nơi để gọi, thử lần lượt:
 * 1. LLM_BASE_URL: máy chủ bất kỳ theo chuẩn OpenAI (Ollama, vLLM, llama.cpp...), dùng cho mô hình tự fine-tune.
 * 2. GEMINI_API_KEY: Google Gemini.
 */

import { askGemini } from './gemini.ts';

const TIMEOUT_MS = 20_000;
const MAX_TOKENS = 1024; // Model Gemini đời mới tính cả phần suy nghĩ vào giới hạn này

export interface LlmReply {
  text: string;
  model: string;
}

export const isLlmConfigured = () => Boolean(process.env.LLM_BASE_URL || process.env.GEMINI_API_KEY);

async function askCustomModel(system: string, user: string): Promise<LlmReply | null> {
  const baseUrl = process.env.LLM_BASE_URL?.replace(/\/+$/, '');
  if (!baseUrl) return null;
  const model = process.env.LLM_MODEL || 'default';
  try {
    const response = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(process.env.LLM_API_KEY ? { Authorization: `Bearer ${process.env.LLM_API_KEY}` } : {})
      },
      body: JSON.stringify({
        model,
        messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
        temperature: 0,
        max_tokens: MAX_TOKENS,
        response_format: { type: 'json_object' }
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS)
    });
    if (!response.ok) {
      console.warn(`[LLM] ${model} trả về HTTP ${response.status}`);
      return null;
    }
    const data = await response.json() as { choices?: { message?: { content?: string } }[] };
    const text = data.choices?.[0]?.message?.content;
    return text ? { text, model } : null;
  } catch (err) {
    console.warn(`[LLM] ${model} lỗi:`, (err as Error).message);
    return null;
  }
}

export async function askForJson(system: string, user: string): Promise<LlmReply | null> {
  const custom = await askCustomModel(system, user);
  if (custom || !process.env.GEMINI_API_KEY) return custom;
  return askGemini({
    apiKey: process.env.GEMINI_API_KEY,
    prompt: `${system}\n\n${user}`,
    generationConfig: { temperature: 0, maxOutputTokens: MAX_TOKENS, responseMimeType: 'application/json' },
    timeoutMs: TIMEOUT_MS
  });
}
