// Popup Vue.js application
const { createApp } = Vue;

createApp({
  data() {
    return {
      snippets: [],
      recentSnippets: [],
      snippetCount: 0
    }
  },
  
  async mounted() {
    await this.loadSnippets();
  },
  
  methods: {
    async loadSnippets() {
      try {
        const response = await browser.runtime.sendMessage({
          type: 'GET_SNIPPETS'
        });
        
        if (response.snippets) {
          this.snippets = response.snippets;
          this.snippetCount = this.snippets.length;
          
          // Get 5 most recent snippets
          this.recentSnippets = this.snippets
            .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
            .slice(0, 5);
        }
      } catch (error) {
        console.error('Failed to load snippets:', error);
      }
    },
    
    async refreshSnippets() {
      await this.loadSnippets();
    },
    
    openCollection() {
      browser.runtime.sendMessage({
        type: 'OPEN_COLLECTION'
      });
      window.close();
    },
    
    viewSnippet(snippet) {
      // Open collection page and navigate to specific snippet
      const url = browser.runtime.getURL(`collection.html?snippet=${snippet.id}`);
      browser.tabs.create({ url });
      window.close();
    },
    
    openSettings() {
      // TODO: Implement settings page
      console.log('Settings not implemented yet');
    },
    
    getPreview(code) {
      return code.split('\n')[0].substring(0, 50) + (code.length > 50 ? '...' : '');
    }
  }
}).mount('#app');