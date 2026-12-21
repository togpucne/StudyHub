import { BeeknoeeClient } from '../../aiAdvisor/beeknoeeClient.js';

/**
 * Dedicated Admin AI Client with Fallback Resilience
 * Uses AI_ADMIN_MODEL (default: bee/claude-sonnet-5)
 * If 402 insufficient balance occurs on the per-turn tier model,
 * it automatically falls back to token-based Claude (bee-tok/claude-haiku-5-5).
 */
export class AdminAiClient {
  constructor() {
    this.primaryModel = process.env.AI_ADMIN_MODEL || 'bee/claude-sonnet-5';
    this.fallbackModel = 'bee-tok/claude-haiku-5-5';
    this.apiKey = process.env.BEEKNOEE_API_KEY;
    this.baseUrl = process.env.BEEKNOEE_BASE_URL || 'https://platform.beeknoee.com/api/v1';

    this.primaryClient = new BeeknoeeClient({
      apiKey: this.apiKey,
      baseUrl: this.baseUrl,
      model: this.primaryModel,
    });

    this.fallbackClient = new BeeknoeeClient({
      apiKey: this.apiKey,
      baseUrl: this.baseUrl,
      model: this.fallbackModel,
    });
    this.useFallback = false;
  }

  async chatCompletion(options) {
    // Dynamically pick up AI_ADMIN_MODEL if changed in process.env
    const currentModel = process.env.AI_ADMIN_MODEL || 'bee/claude-sonnet-5';
    if (this.primaryModel !== currentModel) {
      this.primaryModel = currentModel;
      this.primaryClient = new BeeknoeeClient({
        apiKey: this.apiKey,
        baseUrl: this.baseUrl,
        model: this.primaryModel,
      });
      this.useFallback = false;
    }

    if (this.useFallback) {
      return await this.fallbackClient.chatCompletion(options);
    }

    try {
      return await this.primaryClient.chatCompletion(options);
    } catch (err) {
      if (err.message && (err.message.includes('402') || err.message.includes('400') || err.message.includes('DECISION') || err.message.includes('insufficient_balance') || err.message.includes('Số dư tài khoản'))) {
        console.warn(`[AdminAiClient] Primary model (${this.primaryModel}) hit error (${err.message.slice(0, 80)}). Gracefully switching to token-based Claude model (${this.fallbackModel})...`);
        this.useFallback = true;
        return await this.fallbackClient.chatCompletion(options);
      }
      throw err;
    }
  }
}

export const adminAiClient = new AdminAiClient();
export default adminAiClient;
