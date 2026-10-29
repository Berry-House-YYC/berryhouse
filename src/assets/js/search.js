(function() {
  let searchIndex = null;
  let flexSearch = null;
  let initializePromise = null;
  let flexSearchPromise = null;

  document.addEventListener('DOMContentLoaded', initializeSearch);

  function initializeSearch() {
    const searchInput = document.getElementById('q');
    let searchResults = document.getElementById('search-results');

    if (!searchInput) return;
    if (!searchResults) searchResults = createSearchResultsContainer();

    setupSearchListeners(searchInput, searchResults);
  }

  function loadFlexSearch() {
    if (typeof FlexSearch !== 'undefined') return Promise.resolve();
    if (flexSearchPromise) return flexSearchPromise;

    flexSearchPromise = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = '/assets/vendor/flexsearch/flexsearch.compact.min.js';
      script.async = true;
      script.onload = () => resolve();
      script.onerror = () => reject(new Error('FlexSearch library failed to load'));
      document.head.appendChild(script);
    });

    return flexSearchPromise;
  }

  function ensureSearchInitialized() {
    if (initializePromise) return initializePromise;

    initializePromise = (async () => {
      try {
        await loadFlexSearch();

        const response = await fetch('/search.json');
        if (!response.ok) {
          throw new Error(`Failed to load search index: ${response.status}`);
        }

        searchIndex = await response.json();

        if (!Array.isArray(searchIndex) || searchIndex.length === 0) {
          console.warn('Search index is empty or invalid');
          return false;
        }

        flexSearch = new FlexSearch.Index({
          tokenize: 'forward',
          cache: true,
          resolution: 9
        });

        searchIndex.forEach((item, index) => {
          if (item && item.title) {
            const searchText = `${item.title} ${item.description || ''} ${item.content || ''} ${(item.tags || []).join(' ')}`;
            flexSearch.add(index, searchText);
          }
        });

        console.log(`Search initialized with ${searchIndex.length} items`);
        return true;
      } catch (error) {
        console.error('Search initialization failed:', error);
        return false;
      }
    })();

    return initializePromise;
  }

  function setupSearchListeners(searchInput, searchResults) {
    let searchTimeout;

    searchInput.addEventListener('input', (e) => {
      clearTimeout(searchTimeout);
      const query = e.target.value.trim();

      if (query.length < 2) {
        hideSearchResults(searchResults);
        return;
      }

      searchTimeout = setTimeout(() => {
        performSearch(query, searchResults);
      }, 300);
    });

    searchInput.addEventListener('focus', (e) => {
      if (e.target.value.trim().length >= 2) {
        performSearch(e.target.value.trim(), searchResults);
      } else {
        ensureSearchInitialized();
      }
    });

    document.addEventListener('click', (e) => {
      if (!searchInput.contains(e.target) && !searchResults?.contains(e.target)) {
        hideSearchResults(searchResults);
      }
    });

    document.addEventListener('keydown', (e) => {
      const results = document.getElementById('search-results');
      if (!results || results.classList.contains('hidden')) return;
      if (!(e.target === searchInput || results.contains(e.target))) return;

      const items = results.querySelectorAll('a');
      if (!items.length) {
        if (e.key === 'Escape') {
          hideSearchResults(results);
          searchInput.focus();
        }
        return;
      }

      const currentFocus = document.activeElement;
      let currentIndex = Array.from(items).indexOf(currentFocus);

      if (e.key === 'ArrowDown') {
        e.preventDefault();
        currentIndex = currentIndex < items.length - 1 ? currentIndex + 1 : 0;
        items[currentIndex]?.focus();
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (currentIndex <= 0) {
          searchInput.focus();
        } else {
          items[currentIndex - 1]?.focus();
        }
      } else if (e.key === 'Escape') {
        hideSearchResults(results);
        searchInput.focus();
      }
    });
  }

  async function performSearch(query, searchResults) {
    const initialized = await ensureSearchInitialized();
    if (!initialized || !flexSearch || !searchIndex) return;

    try {
      const results = flexSearch.search(query, { limit: 8 });
      const items = results.map(index => searchIndex[index]).filter(Boolean);

      displaySearchResults(items, query, searchResults);
    } catch (error) {
      console.warn('Search failed:', error);
    }
  }

  function displaySearchResults(items, query, searchResults) {
    if (!searchResults) {
      // Create search results container if it doesn't exist
      searchResults = createSearchResultsContainer();
    }
    if (!searchResults) return;

    searchResults.replaceChildren();

    if (items.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'p-4 text-gray-500';
      empty.textContent = `No results found for "${query}"`;
      searchResults.appendChild(empty);
    } else {
      items.forEach(item => {
        searchResults.appendChild(renderResult(item, query));
      });
    }

    searchResults.classList.remove('hidden');
  }

  function renderResult(item, query) {
    const link = document.createElement('a');
    link.href = safeInternalPath(item.url || item.id);
    link.className = 'block p-3 hover:bg-gray-50 dark:hover:bg-gray-800 border-b border-gray-100 dark:border-gray-700 last:border-b-0';

    const title = document.createElement('div');
    title.className = 'font-medium text-gray-900 dark:text-gray-100';
    appendHighlightedText(title, item.title || 'Untitled', query, 'bg-yellow-200 dark:bg-yellow-800');

    const snippet = document.createElement('div');
    snippet.className = 'text-sm text-gray-600 dark:text-gray-400 mt-1';
    appendHighlightedText(snippet, makeSnippet(item.description || item.content || '', query, 150), query, 'bg-yellow-200 dark:bg-yellow-800');

    link.append(title, snippet);

    const tags = Array.isArray(item.tags) ? item.tags.slice(0, 3) : [];
    if (tags.length > 0) {
      const tagRow = document.createElement('div');
      tagRow.className = 'flex flex-wrap gap-1 mt-2';
      tags.forEach(tag => {
        const badge = document.createElement('span');
        badge.className = 'text-xs px-2 py-0.5 bg-blue-100 dark:bg-blue-900 text-blue-800 dark:text-blue-200 rounded';
        badge.textContent = `#${tag}`;
        tagRow.appendChild(badge);
      });
      link.appendChild(tagRow);
    }

    return link;
  }

  function safeInternalPath(value) {
    return (typeof value === 'string' && value.startsWith('/') && !value.startsWith('//')) ? value : '#';
  }

  function escapeRegExp(value) {
    return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function appendHighlightedText(parent, text, query, markClass) {
    const source = String(text || '');
    if (!source) return;
    if (!query) {
      parent.textContent = source;
      return;
    }

    const regex = new RegExp(escapeRegExp(query), 'gi');
    let lastIndex = 0;
    let match;
    let found = false;

    while ((match = regex.exec(source)) !== null) {
      found = true;
      if (match.index > lastIndex) {
        parent.appendChild(document.createTextNode(source.slice(lastIndex, match.index)));
      }
      const mark = document.createElement('mark');
      mark.className = markClass;
      mark.textContent = match[0];
      parent.appendChild(mark);
      lastIndex = match.index + match[0].length;
      if (match[0].length === 0) regex.lastIndex += 1;
    }

    if (!found) {
      parent.textContent = source;
      return;
    }

    if (lastIndex < source.length) {
      parent.appendChild(document.createTextNode(source.slice(lastIndex)));
    }
  }

  function makeSnippet(text, query, maxLength) {
    const normalized = String(text || '').replace(/\s+/g, ' ').trim();
    if (normalized.length <= maxLength) return normalized;

    const queryIndex = query ? normalized.toLowerCase().indexOf(query.toLowerCase()) : -1;
    if (queryIndex === -1) return `${normalized.slice(0, maxLength).trimEnd()}…`;

    const start = Math.max(0, queryIndex - Math.floor(maxLength / 3));
    const end = Math.min(normalized.length, start + maxLength);
    const prefix = start > 0 ? '…' : '';
    const suffix = end < normalized.length ? '…' : '';
    return `${prefix}${normalized.slice(start, end).trim()}${suffix}`;
  }

  function createSearchResultsContainer() {
    const searchForm = document.querySelector('form[role="search"]');
    if (!searchForm) return null;

    const existing = document.getElementById('search-results');
    if (existing) return existing;

    const container = document.createElement('div');
    container.id = 'search-results';
    container.className = 'absolute top-full left-0 right-0 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-b-md shadow-lg z-50 max-h-96 overflow-y-auto hidden';
    container.setAttribute('role', 'region');
    container.setAttribute('aria-label', 'Search results');
    container.setAttribute('aria-live', 'polite');

    searchForm.style.position = 'relative';
    searchForm.appendChild(container);

    return container;
  }

  function hideSearchResults(searchResults) {
    if (searchResults) {
      searchResults.classList.add('hidden');
    }
  }
})();
