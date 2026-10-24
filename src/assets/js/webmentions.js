(function() {
  // Webmentions functionality
  async function loadWebmentions() {
    const webmentionsContainer = document.getElementById('webmentions-list');
    if (!webmentionsContainer) return;

    const canonical = document.querySelector('link[rel="canonical"]');
    const currentUrl = canonical?.href || (window.location.origin + window.location.pathname);
    document.getElementById('webmentions-loading')?.classList.remove('hidden');

    try {
      // Fetch webmentions from webmention.io
      const response = await fetch(`https://webmention.io/api/mentions.jf2?target=${encodeURIComponent(currentUrl)}&per-page=50`);
      if (!response.ok) throw new Error(`webmention.io returned ${response.status}`);
      const data = await response.json();

      if (Array.isArray(data.children) && data.children.length > 0) {
        displayWebmentions(data.children, webmentionsContainer);
      } else {
        showEmptyState(webmentionsContainer);
      }
    } catch (error) {
      console.warn('Failed to load webmentions:', error);
      showEmptyState(webmentionsContainer);
    }
  }

  function displayWebmentions(mentions, container) {
    const likes = mentions.filter(m => m['wm-property'] === 'like-of');
    const reposts = mentions.filter(m => m['wm-property'] === 'repost-of');
    const replies = mentions.filter(m => m['wm-property'] === 'in-reply-to');
    const bookmarks = mentions.filter(m => m['wm-property'] === 'bookmark-of');
    const general = mentions.filter(m => m['wm-property'] === 'mention-of');

    const fragment = document.createDocumentFragment();

    // Show counts
    if (likes.length > 0 || reposts.length > 0 || bookmarks.length > 0) {
      const counts = document.createElement('div');
      counts.className = 'flex items-center space-x-4 mb-6 text-sm text-gray-600 dark:text-gray-400';
      if (likes.length > 0) counts.appendChild(textSpan(`❤️ ${likes.length} like${likes.length !== 1 ? 's' : ''}`));
      if (reposts.length > 0) counts.appendChild(textSpan(`🔄 ${reposts.length} repost${reposts.length !== 1 ? 's' : ''}`));
      if (bookmarks.length > 0) counts.appendChild(textSpan(`🔖 ${bookmarks.length} bookmark${bookmarks.length !== 1 ? 's' : ''}`));
      fragment.appendChild(counts);
    }

    // Show replies and mentions
    const conversationMentions = [...replies, ...general].sort((a, b) => new Date(a.published) - new Date(b.published));

    if (conversationMentions.length > 0) {
      const list = document.createElement('div');
      list.className = 'space-y-4';
      conversationMentions.forEach(mention => {
        list.appendChild(renderMention(mention));
      });
      fragment.appendChild(list);
    }

    container.replaceChildren(fragment);
  }

  function textSpan(text) {
    const span = document.createElement('span');
    span.textContent = text;
    return span;
  }

  function safeHttpUrl(value) {
    if (!value || typeof value !== 'string') return null;
    try {
      const url = new URL(value, window.location.origin);
      return (url.protocol === 'https:' || url.protocol === 'http:') ? url.href : null;
    } catch {
      return null;
    }
  }

  function htmlToText(html) {
    if (!html || typeof html !== 'string') return '';
    const doc = new DOMParser().parseFromString(html, 'text/html');
    return doc.body.textContent || '';
  }

  function truncate(text, length) {
    const normalized = String(text || '').replace(/\s+/g, ' ').trim();
    return normalized.length > length ? `${normalized.substring(0, length).trimEnd()}…` : normalized;
  }

  function renderMention(mention) {
    const author = mention.author || {};
    const content = mention.content || {};
    const publishedDate = mention.published ? new Date(mention.published) : null;
    const authorName = author.name || 'Anonymous';
    const authorUrl = safeHttpUrl(author.url);
    const authorPhoto = safeHttpUrl(author.photo);
    const mentionUrl = safeHttpUrl(mention.url);

    const article = document.createElement('article');
    article.className = 'border border-gray-200 dark:border-gray-700 rounded-lg p-4';

    const row = document.createElement('div');
    row.className = 'flex items-start space-x-3';

    if (authorPhoto) {
      const img = document.createElement('img');
      img.src = authorPhoto;
      img.alt = '';
      img.className = 'w-10 h-10 rounded-full';
      img.width = 40;
      img.height = 40;
      img.loading = 'lazy';
      img.decoding = 'async';
      row.appendChild(img);
    } else {
      const fallback = document.createElement('div');
      fallback.className = 'w-10 h-10 rounded-full bg-gray-300 dark:bg-gray-600 flex items-center justify-center';
      const initial = document.createElement('span');
      initial.className = 'text-sm font-medium';
      initial.textContent = (authorName[0] || 'A').toUpperCase();
      fallback.appendChild(initial);
      row.appendChild(fallback);
    }

    const body = document.createElement('div');
    body.className = 'flex-1 min-w-0';

    const meta = document.createElement('div');
    meta.className = 'flex flex-wrap items-center gap-x-2 text-sm';

    if (authorUrl) {
      const authorLink = document.createElement('a');
      authorLink.href = authorUrl;
      authorLink.className = 'font-medium hover:text-blue-600';
      authorLink.target = '_blank';
      authorLink.rel = 'noopener';
      authorLink.textContent = authorName;
      meta.appendChild(authorLink);
    } else {
      const authorText = document.createElement('span');
      authorText.className = 'font-medium';
      authorText.textContent = authorName;
      meta.appendChild(authorText);
    }

    const action = document.createElement('span');
    action.className = 'text-gray-500';
    action.textContent = mention['wm-property'] === 'in-reply-to' ? 'replied' : 'mentioned this';
    meta.appendChild(action);

    if (publishedDate && !Number.isNaN(publishedDate.getTime())) {
      const time = document.createElement('time');
      time.className = 'text-gray-500';
      time.dateTime = publishedDate.toISOString();
      time.textContent = publishedDate.toLocaleDateString();
      meta.appendChild(time);
    }

    body.appendChild(meta);

    const text = truncate(content.text || htmlToText(content.html), 280);
    if (text) {
      const contentEl = document.createElement('div');
      contentEl.className = 'mt-2 text-gray-700 dark:text-gray-300';
      contentEl.textContent = text;
      body.appendChild(contentEl);
    }

    if (mentionUrl) {
      const originalWrapper = document.createElement('div');
      originalWrapper.className = 'mt-2';
      const original = document.createElement('a');
      original.href = mentionUrl;
      original.className = 'text-sm text-blue-600 hover:text-blue-800';
      original.target = '_blank';
      original.rel = 'noopener';
      original.textContent = 'View original';
      originalWrapper.appendChild(original);
      body.appendChild(originalWrapper);
    }

    row.appendChild(body);
    article.appendChild(row);
    return article;
  }

  function showEmptyState(container) {
    const wrapper = document.createElement('div');
    wrapper.className = 'text-center py-8 text-gray-500';

    const empty = document.createElement('p');
    empty.textContent = 'No webmentions yet. Be the first to respond!';

    const learnMore = document.createElement('p');
    learnMore.className = 'text-sm mt-2';
    const link = document.createElement('a');
    link.href = 'https://indieweb.org/Webmention';
    link.target = '_blank';
    link.rel = 'noopener';
    link.className = 'text-blue-600 hover:text-blue-800';
    link.textContent = 'Learn about webmentions';
    learnMore.appendChild(link);

    wrapper.append(empty, learnMore);
    container.replaceChildren(wrapper);
  }

  // Initialize webmentions when DOM is ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', loadWebmentions);
  } else {
    loadWebmentions();
  }
})();
