// API Management for AI Assistant

/**
 * API Manager Class
 * Handles communication with AI providers (OpenAI, Gemini)
 */
class APIManager {
  constructor() {
    this.providers = {
      openai: {
        name: "OpenAI",
        baseUrl: "https://api.openai.com/v1",
        model: "gpt-3.5-turbo",
        maxTokens: 4096,
      },
      gemini: {
        name: "Google Gemini",
        baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai",
        model: "gpt-3.5-turbo", // Gemini uses OpenAI-compatible format
        maxTokens: 4096,
      },
    };

    this.currentProvider = "openai";
    this.apiKey = null;
    this.isConnected = false;

    this.loadConfiguration();
  }

  /**
   * Load configuration from storage
   */
  loadConfiguration() {
    this.currentProvider = storage.getApiProvider();
    this.apiKey = storage.getApiKey();
    this.updateConnectionStatus();
  }

  /**
   * Set API provider
   * @param {string} provider - Provider name (openai, gemini)
   */
  setProvider(provider) {
    if (this.providers[provider]) {
      this.currentProvider = provider;
      storage.setApiProvider(provider);
      this.updateConnectionStatus();
    }
  }

  /**
   * Set API key
   * @param {string} apiKey - API key
   */
  setApiKey(apiKey) {
    this.apiKey = apiKey;
    storage.setApiKey(apiKey);
    this.updateConnectionStatus();
  }

  /**
   * Get current provider info
   * @returns {Object} Provider information
   */
  getCurrentProvider() {
    return this.providers[this.currentProvider];
  }

  /**
   * Update connection status
   */
  updateConnectionStatus() {
    this.isConnected = !!(this.apiKey && this.currentProvider);
    this.updateStatusUI();
  }

  /**
   * Update status UI elements
   */
  updateStatusUI() {
    const statusIndicator = document.querySelector(".status-indicator");
    const statusText = document.querySelector(".status-text");

    if (statusIndicator && statusText) {
      if (this.isConnected) {
        statusIndicator.classList.add("connected");
        statusText.textContent = `Conectado - ${
          this.getCurrentProvider().name
        }`;
      } else {
        statusIndicator.classList.remove("connected");
        statusText.textContent = "Não configurado";
      }
    }
  }

  /**
   * Validate API key format
   * @param {string} apiKey - API key to validate
   * @param {string} provider - Provider name
   * @returns {boolean} Is valid
   */
  validateApiKey(apiKey, provider = this.currentProvider) {
    return isValidApiKey(apiKey, provider);
  }

  /**
   * Test API connection
   * @returns {Promise<boolean>} Connection test result
   */
  async testConnection() {
    if (!this.isConnected) {
      return false;
    }

    try {
      const response = await this.sendMessage("Hello", [], true);
      return !!response;
    } catch (error) {
      console.error("Connection test failed:", error);
      return false;
    }
  }

  /**
   * Send message to AI
   * @param {string} message - User message
   * @param {Array} conversationHistory - Previous messages
   * @param {boolean} isTest - Is this a test request
   * @returns {Promise<string>} AI response
   */
  async sendMessage(message, conversationHistory = [], isTest = false) {
    if (!this.isConnected) {
      throw new Error(
        "API não configurada. Configure sua chave de API primeiro."
      );
    }

    const provider = this.getCurrentProvider();
    const messages = this.formatMessages(message, conversationHistory);

    try {
      const response = await this.makeRequest(provider, messages, isTest);
      return this.extractResponse(response);
    } catch (error) {
      console.error("API request failed:", error);
      throw this.handleApiError(error);
    }
  }

  /**
   * Format messages for API request
   * @param {string} userMessage - Current user message
   * @param {Array} history - Conversation history
   * @returns {Array} Formatted messages
   */
  formatMessages(userMessage, history = []) {
    const messages = [];

    // Add system message
    messages.push({
      role: "system",
      content:
        "Você é um assistente de IA útil e amigável. Responda de forma clara e concisa em português brasileiro.",
    });

    // Add conversation history (limit to last 10 messages to avoid token limits)
    const recentHistory = history.slice(-10);
    recentHistory.forEach((msg) => {
      messages.push({
        role: msg.role,
        content: msg.content,
      });
    });

    // Add current user message
    messages.push({
      role: "user",
      content: userMessage,
    });

    return messages;
  }

  /**
   * Make HTTP request to API
   * @param {Object} provider - Provider configuration
   * @param {Array} messages - Formatted messages
   * @param {boolean} isTest - Is test request
   * @returns {Promise<Object>} API response
   */
  async makeRequest(provider, messages, isTest = false) {
    const url = `${provider.baseUrl}/chat/completions`;

    const requestBody = {
      model: provider.model,
      messages: messages,
      max_tokens: isTest ? 50 : provider.maxTokens,
      temperature: 0.7,
      stream: false,
    };

    const headers = {
      "Content-Type": "application/json",
      Authorization: `Bearer ${this.apiKey}`,
    };

    // Add specific headers for different providers
    if (this.currentProvider === "gemini") {
      // Gemini might need different headers
      headers["x-goog-api-key"] = this.apiKey;
      delete headers["Authorization"];
    }

    const response = await fetch(url, {
      method: "POST",
      headers: headers,
      body: JSON.stringify(requestBody),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new APIError(
        errorData.error?.message ||
          `HTTP ${response.status}: ${response.statusText}`,
        response.status,
        errorData
      );
    }

    return await response.json();
  }

  /**
   * Extract response text from API response
   * @param {Object} response - API response
   * @returns {string} Response text
   */
  extractResponse(response) {
    if (!response.choices || response.choices.length === 0) {
      throw new Error("Resposta inválida da API");
    }

    const choice = response.choices[0];
    if (!choice.message || !choice.message.content) {
      throw new Error("Conteúdo da resposta não encontrado");
    }

    return choice.message.content.trim();
  }

  /**
   * Handle API errors
   * @param {Error} error - Original error
   * @returns {Error} Formatted error
   */
  handleApiError(error) {
    if (error instanceof APIError) {
      return error;
    }

    if (error.name === "TypeError" && error.message.includes("fetch")) {
      return new Error(
        "Erro de conexão. Verifique sua internet e tente novamente."
      );
    }

    if (error.message.includes("401")) {
      return new Error("Chave de API inválida. Verifique sua configuração.");
    }

    if (error.message.includes("429")) {
      return new Error(
        "Muitas requisições. Aguarde um momento e tente novamente."
      );
    }

    if (error.message.includes("500")) {
      return new Error("Erro interno do servidor. Tente novamente mais tarde.");
    }

    return new Error(error.message || "Erro desconhecido na API");
  }

  /**
   * Get usage statistics
   * @returns {Object} Usage stats
   */
  getUsageStats() {
    // This would typically come from the API response
    // For now, return mock data
    return {
      tokensUsed: 0,
      requestsToday: 0,
      remainingQuota: "Unlimited",
    };
  }

  /**
   * Get available models for current provider
   * @returns {Array} Available models
   */
  getAvailableModels() {
    const models = {
      openai: [
        {
          id: "gpt-3.5-turbo",
          name: "GPT-3.5 Turbo",
          description: "Rápido e eficiente",
        },
        { id: "gpt-4", name: "GPT-4", description: "Mais avançado e preciso" },
      ],
      gemini: [
        {
          id: "gemini-pro",
          name: "Gemini Pro",
          description: "Modelo principal do Gemini",
        },
      ],
    };

    return models[this.currentProvider] || [];
  }

  /**
   * Set model for current provider
   * @param {string} modelId - Model ID
   */
  setModel(modelId) {
    if (this.providers[this.currentProvider]) {
      this.providers[this.currentProvider].model = modelId;
    }
  }

  /**
   * Get current model
   * @returns {string} Current model ID
   */
  getCurrentModel() {
    return this.providers[this.currentProvider]?.model || "gpt-3.5-turbo";
  }
}

/**
 * Custom API Error class
 */
class APIError extends Error {
  constructor(message, status, details) {
    super(message);
    this.name = "APIError";
    this.status = status;
    this.details = details;
  }
}

/**
 * Stream response handler for real-time responses
 */
class StreamHandler {
  constructor(apiManager) {
    this.apiManager = apiManager;
  }

  /**
   * Send streaming message
   * @param {string} message - User message
   * @param {Array} history - Conversation history
   * @param {Function} onChunk - Callback for each chunk
   * @param {Function} onComplete - Callback when complete
   * @param {Function} onError - Callback for errors
   */
  async sendStreamingMessage(message, history, onChunk, onComplete, onError) {
    if (!this.apiManager.isConnected) {
      onError(new Error("API não configurada"));
      return;
    }

    const provider = this.apiManager.getCurrentProvider();
    const messages = this.apiManager.formatMessages(message, history);

    try {
      const response = await fetch(`${provider.baseUrl}/chat/completions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${this.apiManager.apiKey}`,
        },
        body: JSON.stringify({
          model: provider.model,
          messages: messages,
          max_tokens: provider.maxTokens,
          temperature: 0.7,
          stream: true,
        }),
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();

        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop(); // Keep incomplete line in buffer

        for (const line of lines) {
          if (line.startsWith("data: ")) {
            const data = line.slice(6);

            if (data === "[DONE]") {
              onComplete();
              return;
            }

            try {
              const parsed = JSON.parse(data);
              const content = parsed.choices?.[0]?.delta?.content;

              if (content) {
                onChunk(content);
              }
            } catch (e) {
              // Ignore parsing errors for incomplete chunks
            }
          }
        }
      }

      onComplete();
    } catch (error) {
      onError(this.apiManager.handleApiError(error));
    }
  }
}

// Create global API manager instance
const apiManager = new APIManager();
const streamHandler = new StreamHandler(apiManager);

// Make available globally
window.APIManager = APIManager;
window.APIError = APIError;
window.StreamHandler = StreamHandler;
window.apiManager = apiManager;
window.streamHandler = streamHandler;
