// Background script for Snippet Collector and Runner
class SnippetManager {
  constructor() {
    this.snippets = [];
    this.init();
  }

  async init() {
    // Load existing snippets from storage
    const result = await browser.storage.local.get('snippets');
    this.snippets = result.snippets || [];
    
    // Listen for messages from content scripts
    browser.runtime.onMessage.addListener((message, sender, sendResponse) => {
      this.handleMessage(message, sender, sendResponse);
      return true; // Keep message channel open for async response
    });
  }

  async handleMessage(message, sender, sendResponse) {
    switch (message.type) {
      case 'SAVE_SNIPPET':
        await this.saveSnippet(message.snippet);
        sendResponse({ success: true });
        break;
        
      case 'GET_SNIPPETS':
        const snippets = await this.getSnippets();
        sendResponse({ snippets });
        break;
        
      case 'DELETE_SNIPPET':
        await this.deleteSnippet(message.id);
        sendResponse({ success: true });
        break;
        
      case 'UPDATE_SNIPPET':
        await this.updateSnippet(message.snippet);
        sendResponse({ success: true });
        break;
        
      case 'OPEN_COLLECTION':
        this.openCollectionPage();
        sendResponse({ success: true });
        break;
        
      default:
        sendResponse({ error: 'Unknown message type' });
    }
  }

  async saveSnippet(snippet) {
    const id = Date.now().toString();
    const newSnippet = {
      id,
      ...snippet,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    
    this.snippets.push(newSnippet);
    await browser.storage.local.set({ snippets: this.snippets });
    return newSnippet;
  }

  async getSnippets() {
    const result = await browser.storage.local.get('snippets');
    this.snippets = result.snippets || [];
    return this.snippets;
  }

  async deleteSnippet(id) {
    this.snippets = this.snippets.filter(snippet => snippet.id !== id);
    await browser.storage.local.set({ snippets: this.snippets });
  }

  async updateSnippet(updatedSnippet) {
    const index = this.snippets.findIndex(s => s.id === updatedSnippet.id);
    if (index !== -1) {
      this.snippets[index] = {
        ...updatedSnippet,
        updatedAt: new Date().toISOString()
      };
      await browser.storage.local.set({ snippets: this.snippets });
    }
  }

  openCollectionPage() {
    const url = browser.runtime.getURL('collection.html');
    browser.tabs.create({ url });
  }
}

// Initialize the snippet manager
const snippetManager = new SnippetManager();