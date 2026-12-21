/**
 * Beeknoee OpenAI-compatible API Client
 */

const DEFAULT_BASE_URL = 'https://platform.beeknoee.com/api/v1';
const DEFAULT_MODEL = 'glm-4.5-flash';

let requestQueue = Promise.resolve();

function enqueueRequest(fn) {
  const result = requestQueue.then(() => fn(), () => fn());
  requestQueue = result.catch(() => {});
  return result;
}

export class BeeknoeeClient {
  constructor(options = {}) {
    this.customApiKey = options.apiKey;
    this.customBaseUrl = options.baseUrl;
    this.customModel = options.model;
  }

  async chatCompletion({
    messages,
    tools = null,
    tool_choice = 'auto',
    stream = false,
    temperature = 0.3,
    max_tokens = 4096,
    retries = 3,
    backoffMs = 1500,
    timeoutMs = 60000,
  }) {
    return enqueueRequest(async () => {
      const apiKey = this.customApiKey || process.env.BEEKNOEE_API_KEY;
      const baseUrl = (this.customBaseUrl || process.env.BEEKNOEE_BASE_URL || DEFAULT_BASE_URL).replace(/\/+$/, '');
      const model = this.customModel || process.env.AI_MODEL || DEFAULT_MODEL;

      if (!apiKey) {
        throw new Error('BEEKNOEE_API_KEY is not configured in backend environment');
      }

      const payload = {
        model,
        messages,
        max_tokens,
        stream: !!stream,
      };

      if (!model.toLowerCase().includes('claude')) {
        payload.temperature = temperature;
      }

      if (tools && Array.isArray(tools) && tools.length > 0) {
        payload.tools = tools;
        payload.tool_choice = tool_choice;
      }

      let attempt = 0;
      while (attempt <= retries) {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

        try {
          console.log(`[BeeknoeeClient] Sending LLM request (attempt ${attempt + 1}, model: ${model})...`);
          const response = await fetch(`${baseUrl}/chat/completions`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${apiKey}`,
            },
            body: JSON.stringify(payload),
            signal: controller.signal,
          });
          clearTimeout(timeoutId);

          if (!response.ok) {
            const errorText = await response.text().catch(() => '');
            const status = response.status;

            // Don't retry on Insufficient Balance (402) or Bad Request (400) - fail fast so fallback model kicks in immediately
            if (status === 402 || status === 400 || errorText.includes('insufficient_balance') || errorText.includes('Số dư tài khoản') || errorText.includes('DECISION')) {
              throw new Error(`Beeknoee API Error (${status}): ${errorText || 'insufficient_balance'}`);
            }

            // Retry on Rate Limit (429) or Transient Server Errors (>= 500)
            if ((status === 429 || status >= 500) && attempt < retries) {
              const waitTime = Math.max(3000, backoffMs * Math.pow(2, attempt));
              console.warn(`[BeeknoeeClient] HTTP ${status}, retrying in ${waitTime}ms (attempt ${attempt + 1}/${retries})...`);
              await new Promise((res) => setTimeout(res, waitTime));
              attempt++;
              continue;
            }

            throw new Error(`Beeknoee API Error (${status}): ${errorText || response.statusText}`);
          }

          if (stream) {
            return response.body; // ReadableStream
          }

          const data = await response.json();
          console.log(`[BeeknoeeClient] LLM response received successfully.`);
          return data;
        } catch (err) {
          clearTimeout(timeoutId);
          const isAbort = err.name === 'AbortError' || err.message?.includes('aborted');
          const errMsg = isAbort ? 'LLM Request Timeout (30s)' : err.message;

          if (attempt < retries && !isAbort && !err.message?.includes('402') && !err.message?.includes('400') && !err.message?.includes('DECISION') && !err.message?.includes('insufficient_balance')) {
            const waitTime = Math.max(3000, backoffMs * Math.pow(2, attempt));
            console.warn(`[BeeknoeeClient] Network error: ${errMsg}, retrying in ${waitTime}ms...`);
            await new Promise((res) => setTimeout(res, waitTime));
            attempt++;
            continue;
          }
          throw new Error(errMsg);
        }
      }
    });
  }
}

export const beeknoeeClient = new BeeknoeeClient();
export default beeknoeeClient;
