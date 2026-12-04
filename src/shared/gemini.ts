/** Gọi Google Gemini, tự chuyển sang model kế tiếp khi model hiện tại hết quota hoặc đã bị gỡ. */

const DEFAULT_MODELS = ['gemini-flash-latest', 'gemini-2.5-flash', 'gemini-2.0-flash'];
const TIMEOUT_MS = 45_000;

interface GeminiRequest {
  apiKey: string;
  prompt: string;
  generationConfig: Record<string, unknown>;
  timeoutMs?: number;
}

interface GeminiResponse {
  candidates?: { content?: { parts?: { text?: string }[] } }[];
}

export async function askGemini(
  { apiKey, prompt, generationConfig, timeoutMs = TIMEOUT_MS }: GeminiRequest
): Promise<{ text: string; model: string } | null> {
  const configured = (process.env.GEMINI_MODELS ?? '').split(',').map(m => m.trim()).filter(Boolean);
  for (const model of configured.length > 0 ? configured : DEFAULT_MODELS) {
    try {
      const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
        body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig }),
        signal: AbortSignal.timeout(timeoutMs)
      });
      if (!response.ok) {
        console.warn(`[Gemini] ${model} trả về HTTP ${response.status}`);
        continue;
      }
      const data = await response.json() as GeminiResponse;
      const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
      if (text) return { text, model };
    } catch (err) {
      console.warn(`[Gemini] ${model} lỗi:`, (err as Error).message);
    }
  }
  return null;
}
