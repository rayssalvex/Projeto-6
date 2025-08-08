// Storage Management for AI Assistant

/**
 * Storage Manager Class
 * Handles localStorage operations and data persistence
 */
class StorageManager {
  constructor() {
    this.prefix = "ai_assistant_";
    this.keys = {
      apiKey: "api_key",
      apiProvider: "api_provider",
      theme: "theme",
      conversations: "conversations",
      settings: "settings",
      lastConversation: "last_conversation",
    };

    this.initializeStorage();
  }

  /**
   * Initialize storage with default values
   */
  initializeStorage() {
    // Set default settings if not exists
    if (!this.getSettings()) {
      this.setSettings({
        autoScroll: true,
        saveHistory: true,
        theme: "auto",
        maxHistoryItems: 100,
        autoSave: true,
      });
    }
  }

  /**
   * Get prefixed key
   * @param {string} key - Key name
   * @returns {string} Prefixed key
   */
  getKey(key) {
    return this.prefix + key;
  }

  /**
   * Set item in localStorage
   * @param {string} key - Key name
   * @param {*} value - Value to store
   * @returns {boolean} Success status
   */
  setItem(key, value) {
    try {
      const serializedValue = JSON.stringify(value);
      localStorage.setItem(this.getKey(key), serializedValue);
      return true;
    } catch (error) {
      console.error("Error saving to localStorage:", error);
      return false;
    }
  }

  /**
   * Get item from localStorage
   * @param {string} key - Key name
   * @param {*} defaultValue - Default value if not found
   * @returns {*} Stored value or default
   */
  getItem(key, defaultValue = null) {
    try {
      const item = localStorage.getItem(this.getKey(key));
      return item ? JSON.parse(item) : defaultValue;
    } catch (error) {
      console.error("Error reading from localStorage:", error);
      return defaultValue;
    }
  }

  /**
   * Remove item from localStorage
   * @param {string} key - Key name
   * @returns {boolean} Success status
   */
  removeItem(key) {
    try {
      localStorage.removeItem(this.getKey(key));
      return true;
    } catch (error) {
      console.error("Error removing from localStorage:", error);
      return false;
    }
  }

  /**
   * Clear all app data from localStorage
   * @returns {boolean} Success status
   */
  clearAll() {
    try {
      const keys = Object.keys(localStorage);
      keys.forEach((key) => {
        if (key.startsWith(this.prefix)) {
          localStorage.removeItem(key);
        }
      });
      return true;
    } catch (error) {
      console.error("Error clearing localStorage:", error);
      return false;
    }
  }

  // API Key Management
  /**
   * Save API key
   * @param {string} apiKey - API key to save
   * @returns {boolean} Success status
   */
  setApiKey(apiKey) {
    return this.setItem(this.keys.apiKey, apiKey);
  }

  /**
   * Get saved API key
   * @returns {string|null} API key or null
   */
  getApiKey() {
    return this.getItem(this.keys.apiKey);
  }

  /**
   * Remove API key
   * @returns {boolean} Success status
   */
  removeApiKey() {
    return this.removeItem(this.keys.apiKey);
  }

  // API Provider Management
  /**
   * Save API provider
   * @param {string} provider - API provider (openai, gemini)
   * @returns {boolean} Success status
   */
  setApiProvider(provider) {
    return this.setItem(this.keys.apiProvider, provider);
  }

  /**
   * Get saved API provider
   * @returns {string} API provider
   */
  getApiProvider() {
    return this.getItem(this.keys.apiProvider, "openai");
  }

  // Theme Management
  /**
   * Save theme preference
   * @param {string} theme - Theme (light, dark, auto)
   * @returns {boolean} Success status
   */
  setTheme(theme) {
    return this.setItem(this.keys.theme, theme);
  }

  /**
   * Get saved theme
   * @returns {string} Theme preference
   */
  getTheme() {
    return this.getItem(this.keys.theme, "auto");
  }

  // Settings Management
  /**
   * Save app settings
   * @param {Object} settings - Settings object
   * @returns {boolean} Success status
   */
  setSettings(settings) {
    const currentSettings = this.getSettings() || {};
    const updatedSettings = { ...currentSettings, ...settings };
    return this.setItem(this.keys.settings, updatedSettings);
  }

  /**
   * Get app settings
   * @returns {Object} Settings object
   */
  getSettings() {
    return this.getItem(this.keys.settings, {
      autoScroll: true,
      saveHistory: true,
      theme: "auto",
      maxHistoryItems: 100,
      autoSave: true,
    });
  }

  /**
   * Get specific setting
   * @param {string} key - Setting key
   * @param {*} defaultValue - Default value
   * @returns {*} Setting value
   */
  getSetting(key, defaultValue = null) {
    const settings = this.getSettings();
    return settings[key] !== undefined ? settings[key] : defaultValue;
  }

  // Conversation Management
  /**
   * Save conversation
   * @param {Object} conversation - Conversation object
   * @returns {boolean} Success status
   */
  saveConversation(conversation) {
    if (!this.getSetting("saveHistory", true)) {
      return false;
    }

    const conversations = this.getConversations();
    const existingIndex = conversations.findIndex(
      (c) => c.id === conversation.id
    );

    if (existingIndex >= 0) {
      conversations[existingIndex] = conversation;
    } else {
      conversations.unshift(conversation);
    }

    // Limit history size
    const maxItems = this.getSetting("maxHistoryItems", 100);
    if (conversations.length > maxItems) {
      conversations.splice(maxItems);
    }

    return this.setItem(this.keys.conversations, conversations);
  }

  /**
   * Get all conversations
   * @returns {Array} Array of conversations
   */
  getConversations() {
    return this.getItem(this.keys.conversations, []);
  }

  /**
   * Get conversation by ID
   * @param {string} id - Conversation ID
   * @returns {Object|null} Conversation object or null
   */
  getConversation(id) {
    const conversations = this.getConversations();
    return conversations.find((c) => c.id === id) || null;
  }

  /**
   * Delete conversation
   * @param {string} id - Conversation ID
   * @returns {boolean} Success status
   */
  deleteConversation(id) {
    const conversations = this.getConversations();
    const filteredConversations = conversations.filter((c) => c.id !== id);
    return this.setItem(this.keys.conversations, filteredConversations);
  }

  /**
   * Clear all conversations
   * @returns {boolean} Success status
   */
  clearConversations() {
    return this.setItem(this.keys.conversations, []);
  }

  /**
   * Search conversations
   * @param {string} query - Search query
   * @returns {Array} Filtered conversations
   */
  searchConversations(query) {
    if (!query) return this.getConversations();

    const conversations = this.getConversations();
    const lowerQuery = query.toLowerCase();

    return conversations.filter((conversation) => {
      const titleMatch = conversation.title?.toLowerCase().includes(lowerQuery);
      const messageMatch = conversation.messages?.some((message) =>
        message.content?.toLowerCase().includes(lowerQuery)
      );
      return titleMatch || messageMatch;
    });
  }

  // Last Conversation Management
  /**
   * Save last conversation ID
   * @param {string} id - Conversation ID
   * @returns {boolean} Success status
   */
  setLastConversation(id) {
    return this.setItem(this.keys.lastConversation, id);
  }

  /**
   * Get last conversation ID
   * @returns {string|null} Last conversation ID
   */
  getLastConversation() {
    return this.getItem(this.keys.lastConversation);
  }

  // Data Export/Import
  /**
   * Export all data
   * @returns {Object} Exported data
   */
  exportData() {
    const data = {};

    Object.values(this.keys).forEach((key) => {
      const value = this.getItem(key);
      if (value !== null) {
        data[key] = value;
      }
    });

    return {
      version: "1.0",
      timestamp: new Date().toISOString(),
      data,
    };
  }

  /**
   * Import data
   * @param {Object} importData - Data to import
   * @returns {boolean} Success status
   */
  importData(importData) {
    try {
      if (!importData.data) {
        throw new Error("Invalid import data format");
      }

      Object.entries(importData.data).forEach(([key, value]) => {
        if (Object.values(this.keys).includes(key)) {
          this.setItem(key, value);
        }
      });

      return true;
    } catch (error) {
      console.error("Error importing data:", error);
      return false;
    }
  }

  // Storage Info
  /**
   * Get storage usage info
   * @returns {Object} Storage usage information
   */
  getStorageInfo() {
    try {
      let totalSize = 0;
      const itemSizes = {};

      Object.values(this.keys).forEach((key) => {
        const item = localStorage.getItem(this.getKey(key));
        if (item) {
          const size = new Blob([item]).size;
          itemSizes[key] = size;
          totalSize += size;
        }
      });

      // Estimate total localStorage usage
      let totalLocalStorageSize = 0;
      for (let key in localStorage) {
        if (localStorage.hasOwnProperty(key)) {
          totalLocalStorageSize += localStorage[key].length + key.length;
        }
      }

      return {
        appSize: totalSize,
        totalSize: totalLocalStorageSize,
        itemSizes,
        itemCount: Object.keys(itemSizes).length,
        maxSize: 5 * 1024 * 1024, // 5MB typical limit
        usagePercentage: (totalLocalStorageSize / (5 * 1024 * 1024)) * 100,
      };
    } catch (error) {
      console.error("Error getting storage info:", error);
      return null;
    }
  }

  /**
   * Check if storage is available
   * @returns {boolean} Storage availability
   */
  isStorageAvailable() {
    try {
      const test = "__storage_test__";
      localStorage.setItem(test, test);
      localStorage.removeItem(test);
      return true;
    } catch (error) {
      return false;
    }
  }

  /**
   * Clean up old data
   * @param {number} daysOld - Days old to consider for cleanup
   * @returns {number} Number of items cleaned
   */
  cleanupOldData(daysOld = 30) {
    const conversations = this.getConversations();
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - daysOld);

    const filteredConversations = conversations.filter((conversation) => {
      const conversationDate = new Date(conversation.timestamp);
      return conversationDate > cutoffDate;
    });

    const removedCount = conversations.length - filteredConversations.length;

    if (removedCount > 0) {
      this.setItem(this.keys.conversations, filteredConversations);
    }

    return removedCount;
  }
}

// Create global storage manager instance
const storage = new StorageManager();

// Make available globally
window.StorageManager = StorageManager;
window.storage = storage;
