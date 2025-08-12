// Content script for detecting and collecting snippets from AI chat platforms
class SnippetCollector {
  constructor() {
    this.platform = this.detectPlatform();
    this.init();
  }

  detectPlatform() {
    const hostname = window.location.hostname;
    if (hostname.includes('openai') || hostname.includes('chatgpt')) {
      return 'chatgpt';
    } else if (hostname.includes('deepseek')) {
      return 'deepseek';
    } else if (hostname.includes('qwen') || hostname.includes('alibaba')) {
      return 'qwen';
    } else if (hostname.includes('anthropic')) {
      return 'claude';
    }
    return 'unknown';
  }

  init() {
    this.injectStyles();
    this.startObserving();
  }

  injectStyles() {
    const style = document.createElement('style');
    style.textContent = `
      .snippet-collector-btn {
        position: absolute;
        top: 8px;
        right: 8px;
        background: #007bff;
        color: white;
        border: none;
        border-radius: 4px;
        padding: 4px 8px;
        font-size: 12px;
        cursor: pointer;
        opacity: 0;
        transition: opacity 0.2s;
        z-index: 1000;
      }
      
      .snippet-collector-btn:hover {
        background: #0056b3;
      }
      
      .snippet-container:hover .snippet-collector-btn {
        opacity: 1;
      }
      
      .snippet-container {
        position: relative;
      }
      
      .snippet-collected {
        background-color: #d4edda !important;
        border-left: 4px solid #28a745 !important;
      }
    `;
    document.head.appendChild(style);
  }

  startObserving() {
    // Use MutationObserver to detect new messages
    const observer = new MutationObserver((mutations) => {
      mutations.forEach((mutation) => {
        mutation.addedNodes.forEach((node) => {
          if (node.nodeType === Node.ELEMENT_NODE) {
            this.processNewContent(node);
          }
        });
      });
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true
    });

    // Process existing content
    this.processExistingContent();
  }

  processExistingContent() {
    const codeBlocks = this.findCodeBlocks();
    codeBlocks.forEach(block => this.addCollectButton(block));
  }

  processNewContent(node) {
    const codeBlocks = this.findCodeBlocks(node);
    codeBlocks.forEach(block => this.addCollectButton(block));
  }

  findCodeBlocks(container = document) {
    const selectors = this.getCodeBlockSelectors();
    const codeBlocks = [];
    
    selectors.forEach(selector => {
      const elements = container.querySelectorAll(selector);
      elements.forEach(el => {
        if (!el.querySelector('.snippet-collector-btn')) {
          codeBlocks.push(el);
        }
      });
    });
    
    return codeBlocks;
  }

  getCodeBlockSelectors() {
    switch (this.platform) {
      case 'chatgpt':
        return ['pre code', '.code-block', '[class*="code"]'];
      case 'deepseek':
        return ['pre', 'code', '.highlight'];
      case 'qwen':
        return ['pre', '.code-block', 'code'];
      case 'claude':
        return ['pre', '.code-block', 'code'];
      default:
        return ['pre', 'code', '.code-block', '.highlight'];
    }
  }

  addCollectButton(codeBlock) {
    const container = this.findCodeContainer(codeBlock);
    if (!container || container.querySelector('.snippet-collector-btn')) {
      return;
    }

    container.classList.add('snippet-container');
    
    const button = document.createElement('button');
    button.className = 'snippet-collector-btn';
    button.textContent = '📋 Collect';
    button.title = 'Collect this snippet';
    
    button.addEventListener('click', (e) => {
      e.stopPropagation();
      this.collectSnippet(codeBlock, container);
    });
    
    container.appendChild(button);
  }

  findCodeContainer(codeBlock) {
    // Find the appropriate container for the code block
    let container = codeBlock;
    while (container && container.parentElement) {
      if (container.offsetHeight > 50 || 
          container.classList.contains('message') ||
          container.getAttribute('data-message-id')) {
        break;
      }
      container = container.parentElement;
    }
    return container;
  }

  async collectSnippet(codeBlock, container) {
    const code = this.extractCode(codeBlock);
    const language = this.detectLanguage(codeBlock);
    const context = this.extractContext(container);
    
    const snippet = {
      code,
      language,
      context,
      platform: this.platform,
      url: window.location.href,
      title: this.generateTitle(code, language)
    };

    try {
      const response = await browser.runtime.sendMessage({
        type: 'SAVE_SNIPPET',
        snippet
      });
      
      if (response.success) {
        this.markAsCollected(container);
        this.showNotification('Snippet collected successfully!');
      }
    } catch (error) {
      console.error('Failed to collect snippet:', error);
      this.showNotification('Failed to collect snippet', 'error');
    }
  }

  extractCode(codeBlock) {
    // Remove any line numbers or other decorations
    const clone = codeBlock.cloneNode(true);
    const lineNumbers = clone.querySelectorAll('.line-number, .hljs-ln-numbers');
    lineNumbers.forEach(el => el.remove());
    
    return clone.textContent || clone.innerText || '';
  }

  detectLanguage(codeBlock) {
    // Try to detect language from class names
    const classList = codeBlock.className;
    const langMatches = classList.match(/language-(\w+)|hljs-(\w+)|lang-(\w+)/);
    
    if (langMatches) {
      return langMatches[1] || langMatches[2] || langMatches[3];
    }
    
    // Fallback: try to detect from parent elements
    let parent = codeBlock.parentElement;
    while (parent) {
      const parentClass = parent.className;
      const langMatch = parentClass.match(/language-(\w+)|lang-(\w+)/);
      if (langMatch) {
        return langMatch[1] || langMatch[2];
      }
      parent = parent.parentElement;
    }
    
    return this.guessLanguageFromCode(codeBlock.textContent);
  }

  guessLanguageFromCode(code) {
    if (code.includes('def ') || code.includes('import ') || code.includes('print(')) {
      return 'python';
    }
    if (code.includes('function ') || code.includes('const ') || code.includes('console.log')) {
      return 'javascript';
    }
    if (code.includes('public class') || code.includes('System.out.println')) {
      return 'java';
    }
    if (code.includes('#include') || code.includes('iostream')) {
      return 'cpp';
    }
    return 'text';
  }

  extractContext(container) {
    // Extract surrounding text context
    const textNodes = [];
    const walker = document.createTreeWalker(
      container,
      NodeFilter.SHOW_TEXT,
      null,
      false
    );
    
    let node;
    while (node = walker.nextNode()) {
      if (node.textContent.trim()) {
        textNodes.push(node.textContent.trim());
      }
    }
    
    return textNodes.join(' ').substring(0, 200);
  }

  generateTitle(code, language) {
    const firstLine = code.split('\n')[0].trim();
    if (firstLine.length > 50) {
      return firstLine.substring(0, 47) + '...';
    }
    return firstLine || `${language} snippet`;
  }

  markAsCollected(container) {
    container.classList.add('snippet-collected');
    const button = container.querySelector('.snippet-collector-btn');
    if (button) {
      button.textContent = '✓ Collected';
      button.disabled = true;
    }
  }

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
      z-index: 10000;
      font-family: -apple-system, BlinkMacSystemFont, sans-serif;
      box-shadow: 0 2px 10px rgba(0,0,0,0.2);
    `;
    notification.textContent = message;
    
    document.body.appendChild(notification);
    
    setTimeout(() => {
      notification.remove();
    }, 3000);
  }
}

// Initialize the snippet collector when the page loads
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    new SnippetCollector();
  });
} else {
  new SnippetCollector();
}