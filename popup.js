let currentDomain = '';
let enabledSites = [];

const elements = {
  toggleBtn: document.getElementById('toggleSite'),
  sitesList: document.getElementById('sitesList'),
  emptyState: document.getElementById('emptyState')
};

chrome.tabs.query({ active: true, currentWindow: true }, ([tab]) => {
  if (!tab?.url) return;
  
  try {
    currentDomain = new URL(tab.url).hostname;
    loadSettings();
  } catch {
    elements.toggleBtn.disabled = true;
  }
});

function loadSettings() {
  chrome.storage.sync.get(['enabledSites'], ({ enabledSites: sites = [] }) => {
    enabledSites = sites;
    updateUI();
  });
}

function updateUI() {
  const isEnabled = enabledSites.includes(currentDomain);
  
  elements.toggleBtn.textContent = isEnabled ? '✓ Enabled on this site' : 'Click to enable on this site';
  elements.toggleBtn.className = `toggle-btn ${isEnabled ? 'enabled' : 'disabled'}`;
  
  updateSitesList();
}

function updateSitesList() {
  elements.emptyState.style.display = enabledSites.length ? 'none' : 'block';
  
  elements.sitesList.innerHTML = enabledSites.map(site => `
    <li class="site-item">
      <div class="site-item-name">${site}</div>
      <button class="remove-btn" data-site="${site}">Remove</button>
    </li>
  `).join('');
  
  elements.sitesList.querySelectorAll('.remove-btn').forEach(btn => {
    btn.addEventListener('click', (e) => removeSite(e.target.dataset.site));
  });
}

elements.toggleBtn.addEventListener('click', () => {
  const isEnabled = enabledSites.includes(currentDomain);
  enabledSites = isEnabled 
    ? enabledSites.filter(site => site !== currentDomain)
    : [...enabledSites, currentDomain];
  
  chrome.storage.sync.set({ enabledSites }, updateUI);
});

function removeSite(site) {
  enabledSites = enabledSites.filter(s => s !== site);
  chrome.storage.sync.set({ enabledSites }, updateUI);
}
