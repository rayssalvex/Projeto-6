// Minimal AI Assistant Application

// Utility functions inline
function debounce(func, wait, immediate) {
  let timeout;
  return function executedFunction(...args) {
    const later = () => {
      timeout = null;
      if (!immediate) func(...args);
    };
    const callNow = immediate && !timeout;
    clearTimeout(timeout);
    timeout = setTimeout(later, wait);
    if (callNow) func(...args);
  };
}

function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).substr(2);
}

function formatTime(date) {
  return date.toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function sanitizeHtml(str) {
  const temp = document.createElement("div");
  temp.textContent = str;
  return temp.innerHTML;
}

function parseMarkdown(text) {
  if (!text) return "";

  text = sanitizeHtml(text);
  text = text.replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>");
  text = text.replace(/\*(.*?)\*/g, "<em>$1</em>");
  text = text.replace(/```([\s\S]*?)```/g, "<pre><code>$1</code></pre>");
  text = text.replace(/`(.*?)`/g, "<code>$1</code>");
  text = text.replace(/\n/g, "<br>");

  return text;
}

async function copyToClipboard(text) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    } else {
      const textArea = document.createElement("textarea");
      textArea.value = text;
      textArea.style.position = "fixed";
      textArea.style.left = "-999999px";
      textArea.style.top = "-999999px";
      document.body.appendChild(textArea);
      textArea.focus();
      textArea.select();

      const success = document.execCommand("copy");
      document.body.removeChild(textArea);
      return success;
    }
  } catch (error) {
    console.error("Failed to copy text:", error);
    return false;
  }
}

function showToast(message, type = "info", duration = 3000) {
  const container = document.getElementById("toast-container");
  if (!container) return;

  const toast = document.createElement("div");
  toast.className = `toast ${type}`;

  toast.innerHTML = `
        <div class="toast-message">${sanitizeHtml(message)}</div>
        <button class="toast-close" onclick="removeToast(this.parentElement)">×</button>
    `;

  container.appendChild(toast);

  setTimeout(() => toast.classList.add("show"), 10);
  setTimeout(() => removeToast(toast), duration);
}

function removeToast(toast) {
  if (!toast) return;

  toast.classList.add("removing");
  setTimeout(() => {
    if (toast.parentElement) {
      toast.parentElement.removeChild(toast);
    }
  }, 300);
}

function autoResizeTextarea(textarea) {
  if (!textarea) return;

  textarea.style.height = "auto";
  textarea.style.height = Math.min(textarea.scrollHeight, 120) + "px";
}

function applyTheme(theme) {
  const body = document.body;

  if (theme === "auto") {
    const prefersDark = window.matchMedia(
      "(prefers-color-scheme: dark)"
    ).matches;
    theme = prefersDark ? "dark" : "light";
  }

  body.className = body.className.replace(/\b(light|dark)-theme\b/g, "");
  body.classList.add(`${theme}-theme`);

  localStorage.setItem("ai_assistant_theme", theme);
}

function isMobile() {
  return window.innerWidth <= 768;
}

// Simple storage
const storage = {
  getItem: (key) => {
    try {
      const item = localStorage.getItem("ai_assistant_" + key);
      return item ? JSON.parse(item) : null;
    } catch {
      return null;
    }
  },
  setItem: (key, value) => {
    try {
      localStorage.setItem("ai_assistant_" + key, JSON.stringify(value));
      return true;
    } catch {
      return false;
    }
  },
};

// Simple API manager
const apiManager = {
  apiKey: null,
  provider: "openai",
  isConnected: false,

  setApiKey(key) {
    this.apiKey = key;
    storage.setItem("api_key", key);
    this.updateStatus();
  },

  setProvider(provider) {
    this.provider = provider;
    storage.setItem("api_provider", provider);
    this.updateStatus();
  },

  updateStatus() {
    this.isConnected = !!(this.apiKey && this.provider);
    const statusIndicator = document.querySelector(".status-indicator");
    const statusText = document.querySelector(".status-text");

    if (statusIndicator && statusText) {
      if (this.isConnected) {
        statusIndicator.classList.add("connected");
        statusText.textContent = `Conectado - ${
          this.provider === "openai" ? "OpenAI" : "Gemini"
        }`;
      } else {
        statusIndicator.classList.remove("connected");
        statusText.textContent = "Não configurado";
      }
    }
  },

  async sendMessage(message) {
    if (!this.isConnected) {
      throw new Error(
        "API não configurada. Configure sua chave de API primeiro."
      );
    }

    const url =
      this.provider === "openai"
        ? "https://api.openai.com/v1/chat/completions"
        : "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions";

    const headers = {
      "Content-Type": "application/json",
      Authorization: `Bearer ${this.apiKey}`,
    };

    const response = await fetch(url, {
      method: "POST",
      headers: headers,
      body: JSON.stringify({
        model: "gpt-3.5-turbo",
        messages: [
          {
            role: "system",
            content:
              "Você é um assistente de IA útil e amigável. Responda de forma clara e concisa em português brasileiro.",
          },
          {
            role: "user",
            content: message,
          },
        ],
        max_tokens: 1000,
        temperature: 0.7,
      }),
    });

    if (!response.ok) {
      throw new Error(`Erro na API: ${response.status}`);
    }

    const data = await response.json();
    return data.choices[0].message.content;
  },
};

// Main application
class AIAssistantApp {
  constructor() {
    this.currentConversation = null;
    this.isLoading = false;
    this.elements = {};
    this.init();
  }

  async init() {
    try {
      this.initializeElements();
      this.setupEventListeners();
      this.loadSettings();
      this.hideLoadingScreen();
      showToast("Assistente de IA carregado com sucesso!", "success");
    } catch (error) {
      console.error("Error initializing app:", error);
      showToast("Erro ao carregar a aplicação", "error");
      // Força esconder a tela de carregamento mesmo em caso de erro
      document.getElementById("loading-screen")?.classList.add("hidden");
    }
  }

  hideLoadingScreen() {
    const loadingScreen = document.getElementById("loading-screen");
    if (loadingScreen) {
      loadingScreen.classList.add("hidden");
    }
  }

  initializeElements() {
    this.elements = {
      loadingScreen: document.getElementById("loading-screen"),
      themeToggle: document.getElementById("theme-toggle"),
      apiProvider: document.getElementById("api-provider"),
      apiKey: document.getElementById("api-key"),
      toggleApiKey: document.getElementById("toggle-api-key"),
      saveConfig: document.getElementById("save-config"),
      chatMessages: document.getElementById("chat-messages"),
      userInput: document.getElementById("user-input"),
      charCount: document.getElementById("char-count"),
      clearChat: document.getElementById("clear-chat"),
      sendBtn: document.getElementById("send-btn"),
    };
  }

  setupEventListeners() {
    // Theme toggle
    if (this.elements.themeToggle) {
      this.elements.themeToggle.addEventListener("click", () =>
        this.toggleTheme()
      );
    }

    // API Configuration
    if (this.elements.toggleApiKey) {
      this.elements.toggleApiKey.addEventListener("click", () =>
        this.toggleApiKeyVisibility()
      );
    }

    if (this.elements.saveConfig) {
      this.elements.saveConfig.addEventListener("click", () =>
        this.saveApiConfiguration()
      );
    }

    // Chat input
    if (this.elements.userInput) {
      this.elements.userInput.addEventListener("input", (e) => {
        this.updateCharCount();
        autoResizeTextarea(e.target);
      });

      this.elements.userInput.addEventListener("keydown", (e) => {
        if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
          e.preventDefault();
          this.sendMessage();
        }
      });
    }

    // Send button
    if (this.elements.sendBtn) {
      this.elements.sendBtn.addEventListener("click", () => this.sendMessage());
    }

    // Clear chat
    if (this.elements.clearChat) {
      this.elements.clearChat.addEventListener("click", () =>
        this.clearCurrentChat()
      );
    }
  }

  loadSettings() {
    // Load theme
    const theme = storage.getItem("theme") || "light";
    applyTheme(theme);

    // Load API configuration
    const apiProvider = storage.getItem("api_provider") || "openai";
    const apiKey = storage.getItem("api_key");

    if (this.elements.apiProvider) {
      this.elements.apiProvider.value = apiProvider;
    }

    if (this.elements.apiKey && apiKey) {
      this.elements.apiKey.value = apiKey;
    }

    apiManager.provider = apiProvider;
    apiManager.apiKey = apiKey;
    apiManager.updateStatus();
  }

  hideLoadingScreen() {
    if (this.elements.loadingScreen) {
      this.elements.loadingScreen.classList.add("hidden");
    }
  }

  toggleTheme() {
    const currentTheme = storage.getItem("theme") || "light";
    const newTheme = currentTheme === "light" ? "dark" : "light";

    storage.setItem("theme", newTheme);
    applyTheme(newTheme);

    showToast(
      `Tema alterado para ${newTheme === "light" ? "claro" : "escuro"}`,
      "success"
    );
  }

  toggleApiKeyVisibility() {
    if (this.elements.apiKey && this.elements.toggleApiKey) {
      const isPassword = this.elements.apiKey.type === "password";
      this.elements.apiKey.type = isPassword ? "text" : "password";
      this.elements.toggleApiKey.classList.toggle("active", !isPassword);
    }
  }

  saveApiConfiguration() {
    const provider = this.elements.apiProvider?.value;
    const apiKey = this.elements.apiKey?.value?.trim();

    if (!apiKey) {
      showToast("Por favor, insira uma chave de API", "warning");
      return;
    }

    apiManager.setProvider(provider);
    apiManager.setApiKey(apiKey);

    showToast("Configuração salva com sucesso!", "success");
  }

  updateCharCount() {
    if (this.elements.userInput && this.elements.charCount) {
      const length = this.elements.userInput.value.length;
      const maxLength = 2000;

      this.elements.charCount.textContent = length;

      const isEmpty = length === 0;
      const isOverLimit = length > maxLength;

      if (this.elements.sendBtn) {
        this.elements.sendBtn.disabled =
          isEmpty || isOverLimit || this.isLoading;
      }

      this.elements.charCount.parentElement.classList.remove(
        "warning",
        "error"
      );

      if (length > maxLength * 0.9) {
        this.elements.charCount.parentElement.classList.add("warning");
      }

      if (isOverLimit) {
        this.elements.charCount.parentElement.classList.add("error");
      }
    }
  }

  async sendMessage() {
    const message = this.elements.userInput?.value?.trim();

    if (!message || this.isLoading) {
      return;
    }

    if (!apiManager.isConnected) {
      showToast("Configure sua chave de API primeiro", "warning");
      return;
    }

    try {
      this.setLoadingState(true);

      // Add user message
      this.addMessage("user", message);

      // Clear input
      this.elements.userInput.value = "";
      this.updateCharCount();
      autoResizeTextarea(this.elements.userInput);

      // Show loading message
      const loadingMessage = this.addLoadingMessage();

      // Send to API
      const response = await apiManager.sendMessage(message);

      // Remove loading message and add AI response
      this.removeMessage(loadingMessage);
      this.addMessage("ai", response);

      // Auto scroll
      this.scrollToBottom();
    } catch (error) {
      console.error("Error sending message:", error);
      showToast(error.message || "Erro ao enviar mensagem", "error");

      // Remove loading message if it exists
      const loadingMessages =
        this.elements.chatMessages.querySelectorAll(".loading-message");
      loadingMessages.forEach((msg) => msg.remove());
    } finally {
      this.setLoadingState(false);
    }
  }

  setLoadingState(loading) {
    this.isLoading = loading;

    if (this.elements.sendBtn) {
      this.elements.sendBtn.disabled = loading;
      this.elements.sendBtn.classList.toggle("loading", loading);
    }

    if (this.elements.userInput) {
      this.elements.userInput.disabled = loading;
    }

    this.updateCharCount();
  }

  addMessage(role, content) {
    const message = {
      id: generateId(),
      role,
      content,
      timestamp: new Date().toISOString(),
    };

    const messageElement = this.createMessageElement(message);
    this.elements.chatMessages.appendChild(messageElement);

    // Hide welcome message
    const welcomeMessage =
      this.elements.chatMessages.querySelector(".welcome-message");
    if (welcomeMessage) {
      welcomeMessage.style.display = "none";
    }

    return message;
  }

  addLoadingMessage() {
    const loadingMessage = {
      id: generateId(),
      role: "ai",
      content: "",
      timestamp: new Date().toISOString(),
      isLoading: true,
    };

    const messageElement = this.createLoadingMessageElement();
    messageElement.setAttribute("data-message-id", loadingMessage.id);
    this.elements.chatMessages.appendChild(messageElement);

    return loadingMessage;
  }

  removeMessage(message) {
    const messageElement = document.querySelector(
      `[data-message-id="${message.id}"]`
    );
    if (messageElement) {
      messageElement.remove();
    }
  }

  createMessageElement(message) {
    const messageDiv = document.createElement("div");
    messageDiv.className = `message ${message.role}`;
    messageDiv.setAttribute("data-message-id", message.id);

    const avatar = document.createElement("div");
    avatar.className = "message-avatar";
    avatar.textContent = message.role === "user" ? "U" : "AI";

    const content = document.createElement("div");
    content.className = "message-content";

    const text = document.createElement("div");
    text.className = "message-text";
    text.innerHTML = parseMarkdown(message.content);

    const actions = document.createElement("div");
    actions.className = "message-actions";

    const copyBtn = document.createElement("button");
    copyBtn.className = "icon-btn";
    copyBtn.title = "Copiar";
    copyBtn.innerHTML = "📋";
    copyBtn.addEventListener("click", () => this.copyMessage(message.content));

    actions.appendChild(copyBtn);

    const time = document.createElement("div");
    time.className = "message-time";
    time.textContent = formatTime(new Date(message.timestamp));

    content.appendChild(text);
    content.appendChild(actions);
    content.appendChild(time);

    messageDiv.appendChild(avatar);
    messageDiv.appendChild(content);

    return messageDiv;
  }

  createLoadingMessageElement() {
    const messageDiv = document.createElement("div");
    messageDiv.className = "loading-message";

    const avatar = document.createElement("div");
    avatar.className = "message-avatar";
    avatar.textContent = "AI";

    const content = document.createElement("div");
    content.className = "message-content";

    const typingIndicator = document.createElement("div");
    typingIndicator.className = "typing-indicator";

    for (let i = 0; i < 3; i++) {
      const dot = document.createElement("span");
      typingIndicator.appendChild(dot);
    }

    const text = document.createElement("span");
    text.textContent = "Pensando...";

    content.appendChild(typingIndicator);
    content.appendChild(text);

    messageDiv.appendChild(avatar);
    messageDiv.appendChild(content);

    return messageDiv;
  }

  async copyMessage(content) {
    const success = await copyToClipboard(content);
    if (success) {
      showToast("Mensagem copiada!", "success");
    } else {
      showToast("Erro ao copiar mensagem", "error");
    }
  }

  clearCurrentChat() {
    if (this.elements.chatMessages) {
      const messages = this.elements.chatMessages.querySelectorAll(
        ".message, .loading-message"
      );
      messages.forEach((msg) => msg.remove());

      const welcomeMessage =
        this.elements.chatMessages.querySelector(".welcome-message");
      if (welcomeMessage) {
        welcomeMessage.style.display = "block";
      }
    }

    this.currentConversation = null;
    showToast("Chat limpo", "success");
  }

  scrollToBottom() {
    if (this.elements.chatMessages) {
      this.elements.chatMessages.scrollTop =
        this.elements.chatMessages.scrollHeight;
    }
  }
}

// Initialize application when DOM is loaded
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", () => {
    window.aiApp = new AIAssistantApp();
  });
} else {
  window.aiApp = new AIAssistantApp();
}

console.log("AI Assistant loaded successfully");
