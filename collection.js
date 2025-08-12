// Collection page Vue.js application
const { createApp } = Vue;

createApp({
  data() {
    return {
      loading: true,
      snippets: [],
      filteredSnippets: [],
      searchQuery: '',
      filterLanguage: '',
      filterPlatform: '',
      viewMode: 'grid',
      runningSnippets: new Set(),
      snippetOutputs: {},
      pyodide: null,
      pyodideStatus: null,
      availableLanguages: [],
      availablePlatforms: []
    }
  },
  
  async mounted() {
    await this.loadSnippets();
    await this.initializePyodide();
    this.checkUrlParams();
  },
  
  methods: {
    async loadSnippets() {
      try {
        const response = await browser.runtime.sendMessage({
          type: 'GET_SNIPPETS'
        });
        
        if (response.snippets) {
          this.snippets = response.snippets.sort((a, b) => 
            new Date(b.createdAt) - new Date(a.createdAt)
          );
          
          this.updateFilters();
          this.filterSnippets();
        }
      } catch (error) {
        console.error('Failed to load snippets:', error);
      } finally {
        this.loading = false;
      }
    },
    
    updateFilters() {
      // Get unique languages and platforms
      this.availableLanguages = [...new Set(this.snippets.map(s => s.language))]
        .filter(Boolean)
        .sort();
      
      this.availablePlatforms = [...new Set(this.snippets.map(s => s.platform))]
        .filter(Boolean)
        .sort();
    },
    
    filterSnippets() {
      this.filteredSnippets = this.snippets.filter(snippet => {
        const matchesSearch = !this.searchQuery || 
          snippet.title.toLowerCase().includes(this.searchQuery.toLowerCase()) ||
          snippet.code.toLowerCase().includes(this.searchQuery.toLowerCase()) ||
          (snippet.context && snippet.context.toLowerCase().includes(this.searchQuery.toLowerCase()));
          
        const matchesLanguage = !this.filterLanguage || 
          snippet.language === this.filterLanguage;
          
        const matchesPlatform = !this.filterPlatform || 
          snippet.platform === this.filterPlatform;
          
        return matchesSearch && matchesLanguage && matchesPlatform;
      });
    },
    
    async initializePyodide() {
      try {
        this.pyodideStatus = { type: 'info', message: 'Loading Python runtime...' };
        
        this.pyodide = await loadPyodide({
          indexURL: "https://cdn.jsdelivr.net/npm/pyodide@0.24.1/"
        });
        
        // Set up custom output capture
        this.pyodide.runPython(`
import sys
from io import StringIO

class OutputCapture:
    def __init__(self):
        self.buffer = StringIO()
        
    def write(self, text):
        self.buffer.write(text)
        
    def flush(self):
        pass
        
    def get_output(self):
        return self.buffer.getvalue()
        
    def clear(self):
        self.buffer = StringIO()

output_capture = OutputCapture()
        `);
        
        this.pyodideStatus = { type: 'success', message: 'Python runtime ready!' };
        
        setTimeout(() => {
          this.pyodideStatus = null;
        }, 3000);
        
      } catch (error) {
        console.error('Failed to initialize Pyodide:', error);
        this.pyodideStatus = { 
          type: 'error', 
          message: 'Failed to load Python runtime. Code execution will be disabled.' 
        };
      }
    },
    
    canRun(snippet) {
      return snippet.language === 'python' && this.pyodide;
    },
    
    async runSnippet(snippet) {
      if (!this.canRun(snippet)) {
        return;
      }
      
      this.runningSnippets.add(snippet.id);
      
      try {
        // Clear previous output
        this.pyodide.runPython('output_capture.clear()');
        
        // Redirect stdout to our capture
        this.pyodide.runPython('sys.stdout = output_capture');
        
        // Run the code
        await this.pyodide.runPythonAsync(snippet.code);
        
        // Get the output
        const output = this.pyodide.runPython('output_capture.get_output()');
        
        this.snippetOutputs[snippet.id] = {
          content: output || 'Code executed successfully (no output)',
          error: false
        };
        
      } catch (error) {
        this.snippetOutputs[snippet.id] = {
          content: `Error: ${error.message}`,
          error: true
        };
      } finally {
        // Restore stdout
        this.pyodide.runPython('sys.stdout = sys.__stdout__');
        this.runningSnippets.delete(snippet.id);
      }
    },
    
    async copySnippet(snippet) {
      try {
        await navigator.clipboard.writeText(snippet.code);
        this.showNotification('Code copied to clipboard!');
      } catch (error) {
        console.error('Failed to copy:', error);
        this.showNotification('Failed to copy code', 'error');
      }
    },
    
    async deleteSnippet(id) {
      if (!confirm('Are you sure you want to delete this snippet?')) {
        return;
      }
      
      try {
        await browser.runtime.sendMessage({
          type: 'DELETE_SNIPPET',
          id
        });
        
        this.snippets = this.snippets.filter(s => s.id !== id);
        this.filterSnippets();
        this.updateFilters();
        
        // Clear output if exists
        if (this.snippetOutputs[id]) {
          delete this.snippetOutputs[id];
        }
        
        this.showNotification('Snippet deleted successfully');
      } catch (error) {
        console.error('Failed to delete snippet:', error);
        this.showNotification('Failed to delete snippet', 'error');
      }
    },
    
    clearOutput(id) {
      delete this.snippetOutputs[id];
    },
    
    formatDate(dateString) {
      const date = new Date(dateString);
      const now = new Date();
      const diffTime = Math.abs(now - date);
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
      
      if (diffDays === 1) {
        return 'Today';
      } else if (diffDays === 2) {
        return 'Yesterday';
      } else if (diffDays <= 7) {
        return `${diffDays - 1} days ago`;
      } else {
        return date.toLocaleDateString();
      }
    },
    
    showNotification(message, type = 'success') {
      const notification = document.createElement('div');
      notification.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        background: ${type === 'success' ? '#28a745' : '#dc3545'};
        color: white;
        padding: 12px 20px;
        border-radius: 4px;
        z-index: 10001;
        font-family: -apple-system, BlinkMacSystemFont, sans-serif;
        box-shadow: 0 2px 10px rgba(0,0,0,0.2);
      `;
      notification.textContent = message;
      
      document.body.appendChild(notification);
      
      setTimeout(() => {
        notification.remove();
      }, 3000);
    },
    
    checkUrlParams() {
      // Check if we need to highlight a specific snippet
      const urlParams = new URLSearchParams(window.location.search);
      const snippetId = urlParams.get('snippet');
      
      if (snippetId) {
        setTimeout(() => {
          const element = document.querySelector(`[data-snippet-id="${snippetId}"]`);
          if (element) {
            element.scrollIntoView({ behavior: 'smooth' });
            element.style.border = '2px solid #007bff';
          }
        }, 500);
      }
    }
  },
  
  watch: {
    searchQuery() {
      this.filterSnippets();
    },
    
    filterLanguage() {
      this.filterSnippets();
    },
    
    filterPlatform() {
      this.filterSnippets();
    }
  }
}).mount('#app');