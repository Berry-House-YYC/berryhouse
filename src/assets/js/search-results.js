// Search results page functionality
(function() {
  let searchIndex = null;
  let flexSearch = null;

  // Get query parameter from URL
  function getQueryParam(param) {
    const urlParams = new URLSearchParams(window.location.search);
    return urlParams.get(param);
  }

  // Initialize search on page load
  async function initSearchPage() {
    try {
      // Load search index
      const response = await fetch('/search.json');
      if (!response.ok) throw new Error(`Failed to load search index: ${response.status}`);
      searchIndex = await response.json();

      // Initialize FlexSearch
      if (typeof FlexSearch !== 'undefined') {
        flexSearch = new FlexSearch.Index({
          tokenize: 'forward',
          cache: true,
          resolution: 9
        });

        // Add documents to search index
        searchIndex.forEach((item, index) => {
          if (item && item.title) {
            const searchText = `${item.title} ${item.description || ''} ${item.content || ''} ${(item.tags || []).join(' ')}`;
            flexSearch.add(index, searchText);
          }
        });
      }

      // Check for query parameter and perform search
      const query = getQueryParam('q');
      if (query) {
        document.getElementById('search-query').value = query;
        performSearch(query);
      }

      // Set up form submission
      const form = document.getElementById('search-page-form');
      form?.addEventListener('submit', (e) => {
        e.preventDefault();
        const query = document.getElementById('search-query').value.trim();
        if (query) {
          // Update URL
          const newUrl = new URL(window.location);
          newUrl.searchParams.set('q', query);
          window.history.pushState({}, '', newUrl);

          performSearch(query);
        }
      });

    } catch (error) {
      console.error('Search initialization failed:', error);
    }
  }

  function performSearch(query) {
    if (!flexSearch || !searchIndex) return;

    // Show loading
    showElement('search-loading');
    hideElement('default-content');
    hideElement('search-results-container');
    hideElement('no-results');

    setTimeout(() => {
      try {
        const results = flexSearch.search(query, { limit: 20 });
        const items = results.map(index => searchIndex[index]).filter(Boolean);

        displayResults(items, query);
      } catch (error) {
        console.error('Search failed:', error);
        showNoResults();
      }
    }, 300); // Small delay for better UX
  }

  function displayResults(items, query) {
    hideElement('search-loading');
    hideElement('default-content');

    if (items.length === 0) {
      showNoResults();
      return;
    }

    // Show results container
    showElement('search-results-container');

    // Update results count
    const count = document.getElementById('results-count');
    count.textContent = `Found ${items.length} result${items.length === 1 ? '' : 's'} for "${query}"`;

    // Display results
    const container = document.getElementById('search-results-list');
    container.replaceChildren();
    items.forEach(item => container.appendChild(renderResult(item, query)));
  }

  function renderResult(item, query) {
    const article = document.createElement('article');
    article.className = 'border-b border-gray-200 dark:border-gray-700 pb-6 last:border-b-0';

    const heading = document.createElement('h2');
    heading.className = 'text-xl font-semibold mb-2';
    const link = document.createElement('a');
    link.href = safeInternalPath(item.url || item.id);
    link.className = 'hover:text-red-600 dark:hover:text-red-400 transition-colors';
    appendHighlightedText(link, item.title || 'Untitled', query, 'bg-yellow-200 dark:bg-yellow-800 px-1 rounded');
    heading.appendChild(link);

    const snippet = document.createElement('p');
    snippet.className = 'text-gray-600 dark:text-gray-400 mb-3 leading-relaxed';
    appendHighlightedText(snippet, makeSnippet(item.description || item.content || '', query, 240), query, 'bg-yellow-200 dark:bg-yellow-800 px-1 rounded');

    article.append(heading, snippet);

    const tags = Array.isArray(item.tags) ? item.tags : [];
    if (tags.length > 0) {
      const tagRow = document.createElement('div');
      tagRow.className = 'flex flex-wrap gap-2';
      tags.forEach(tag => {
        const tagLink = document.createElement('a');
        tagLink.href = `/tags/${slugify(tag)}/`;
        tagLink.className = 'px-2 py-1 bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 rounded text-xs hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors';
        tagLink.textContent = `#${tag}`;
        tagRow.appendChild(tagLink);
      });
      article.appendChild(tagRow);
    }

    return article;
  }

  function safeInternalPath(value) {
    return (typeof value === 'string' && value.startsWith('/') && !value.startsWith('//')) ? value : '#';
  }

  function slugify(value) {
    return String(value || '')
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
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

  function showNoResults() {
    hideElement('search-loading');
    hideElement('default-content');
    hideElement('search-results-container');
    showElement('no-results');
  }

  function showElement(id) {
    document.getElementById(id).classList.remove('hidden');
  }

  function hideElement(id) {
    document.getElementById(id).classList.add('hidden');
  }

  // Initialize when DOM is ready
  document.addEventListener('DOMContentLoaded', initSearchPage);
})();
