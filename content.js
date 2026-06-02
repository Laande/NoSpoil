const EPISODE_KEYWORDS = [
  'episode', 'épisode', 'ep', 'saison', 'season', 
  'thumbnail', 'preview', 'aperçu', 'vignette',
  'video', 'vidéo', 'watch', 'stream'
];

const EXCLUDE_KEYWORDS = [
  'logo', 'icon', 'avatar', 'profile', 'header', 'footer',
  'menu', 'nav', 'button', 'btn', 'social'
];

const URL_PATTERNS = [
  /episode/i,
  /\bep[-_\s]?\d+/i,
  /s\d+[-_\s]?e\d+/i,
  /season[-_\s]?\d+/i,
  /saison[-_\s]?\d+/i,
  /thumbnail/i,
  /preview/i,
  /screenshot/i,
  /still[-_]?path/i
];

class AntiSpoilerBlur {
  constructor() {
    this.enabled = false;
    this.blurredImages = new Set();
    this.observer = null;
    this.currentDomain = window.location.hostname;
    this.init();
  }

  async init() {
    const { enabledSites = [] } = await this.loadSettings();
    this.enabled = enabledSites.includes(this.currentDomain);
    
    if (this.enabled) {
      this.applyBlur();
      this.observeDOM();
    }
    
    chrome.storage.onChanged.addListener(({ enabledSites }) => {
      if (!enabledSites) return;
      
      const wasEnabled = this.enabled;
      this.enabled = (enabledSites.newValue || []).includes(this.currentDomain);
      
      if (this.enabled && !wasEnabled) {
        this.applyBlur();
        if (!this.observer) this.observeDOM();
      } else if (!this.enabled && wasEnabled) {
        this.removeAllBlur();
        if (this.observer) {
          this.observer.disconnect();
          this.observer = null;
        }
      }
    });
  }

  async loadSettings() {
    return new Promise((resolve) => {
      chrome.storage.sync.get(['enabledSites'], (result) => {
        resolve(result);
      });
    });
  }

  observeDOM() {
    this.observer = new MutationObserver(() => {
      if (this.enabled) {
        this.applyBlur();
      }
    });

    this.observer.observe(document.body, {
      childList: true,
      subtree: true
    });
  }

  getImageContext(img) {
    let element = img;
    let parentContext = '';
    
    for (let i = 0; i < 3 && element.parentElement; i++) {
      element = element.parentElement;
      parentContext += ` ${element.className || ''} ${element.id || ''} ${element.getAttribute('aria-label') || ''} ${element.getAttribute('role') || ''}`;
    }

    return {
      src: (img.src || '').toLowerCase(),
      srcset: (img.srcset || '').toLowerCase(),
      alt: (img.alt || '').toLowerCase(),
      title: (img.title || '').toLowerCase(),
      className: (img.className || '').toLowerCase(),
      parentContext: parentContext.toLowerCase()
    };
  }

  shouldExcludeImage(img, context) {
    const combinedText = `${context.src} ${context.alt} ${context.title} ${context.className} ${context.parentContext}`;
    
    if (EXCLUDE_KEYWORDS.some(keyword => combinedText.includes(keyword))) return true;
    if (!img.complete || !img.naturalWidth || !img.naturalHeight) return true;
    if (img.naturalWidth < 80 || img.naturalHeight < 80) return true;

    const aspectRatio = img.naturalWidth / img.naturalHeight;
    return aspectRatio > 8 || aspectRatio < 0.15;
  }

  isEpisodePreview(img, context) {
    const combinedText = `${context.src} ${context.srcset} ${context.alt} ${context.title} ${context.className} ${context.parentContext}`;
    
    if (URL_PATTERNS.some(pattern => pattern.test(combinedText))) return true;

    const keywordCount = EPISODE_KEYWORDS.filter(keyword => combinedText.includes(keyword)).length;
    if (keywordCount >= 2) return true;

    const aspectRatio = img.naturalWidth / img.naturalHeight;
    return aspectRatio >= 1.3 && aspectRatio <= 2.2 && img.naturalWidth >= 200 && img.naturalHeight >= 100;
  }

  applyBlur() {
    if (!this.enabled) return;

    document.querySelectorAll('img').forEach(img => {
      if (this.blurredImages.has(img)) return;
      
      if (!img.complete || !img.naturalWidth) {
        img.addEventListener('load', () => this.processImage(img), { once: true });
      } else {
        this.processImage(img);
      }
    });
  }

  processImage(img) {
    const context = this.getImageContext(img);
    if (this.shouldExcludeImage(img, context)) return;

    if (this.isEpisodePreview(img, context)) {
      img.classList.add('anti-spoiler-blur');
      this.blurredImages.add(img);
    }
  }

  removeAllBlur() {
    this.blurredImages.forEach(img => {
      img.classList.remove('anti-spoiler-blur');
    });
    this.blurredImages.clear();
    
    document.querySelectorAll('img.anti-spoiler-blur').forEach(img => {
      img.classList.remove('anti-spoiler-blur');
    });
  }
}

window.antiSpoilerInstance ||= new AntiSpoilerBlur();

