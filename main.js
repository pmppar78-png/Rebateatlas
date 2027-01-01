// Register service worker
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js').catch(() => {});
}

document.addEventListener('DOMContentLoaded', () => {
  const yearEl = document.getElementById('year');
  if (yearEl) {
    const writtenYear = parseInt(yearEl.textContent.trim(), 10) || 0;
    yearEl.textContent = String(Math.max(writtenYear, new Date().getFullYear()));
  }

  // ── Mobile Quick Links (replaces hamburger drawer on mobile) ──
  const isMobile = window.matchMedia('(max-width: 640px)').matches;

  if (isMobile) {
    // Inject Quick Links bar after the header
    const header = document.querySelector('.site-header');
    if (header && !document.querySelector('.mobile-quick-links')) {
      const quickLinks = document.createElement('nav');
      quickLinks.className = 'mobile-quick-links';
      quickLinks.setAttribute('aria-label', 'Quick links');
      quickLinks.innerHTML =
        '<a href="/states/">States</a>' +
        '<a href="/categories/">Categories</a>' +
        '<a href="/about">About</a>' +
        '<a href="/faq">FAQ</a>' +
        '<a href="/contact">Contact</a>';
      header.insertAdjacentElement('afterend', quickLinks);
    }

    // Ensure drawer and backdrop stay closed and hidden
    const drawer = document.getElementById('mobileMenuDrawer');
    const backdrop = document.getElementById('mobileMenuBackdrop');
    if (drawer) { drawer.classList.remove('open'); drawer.setAttribute('aria-hidden', 'true'); }
    if (backdrop) { backdrop.classList.remove('open'); backdrop.setAttribute('aria-hidden', 'true'); }
    document.body.classList.remove('menu-open');
  } else {
    // Desktop: keep drawer toggle behavior (unchanged)
    const drawer = document.getElementById('mobileMenuDrawer');
    const backdrop = document.getElementById('mobileMenuBackdrop');
    const drawerCloseBtn = document.getElementById('mobileMenuClose');
    const navToggle = document.getElementById('nav-toggle');

    function openMenu() {
      if (!drawer || !backdrop) return;
      drawer.classList.add('open');
      backdrop.classList.add('open');
      document.body.classList.add('menu-open');
      drawer.setAttribute('aria-hidden', 'false');
      backdrop.setAttribute('aria-hidden', 'false');
      if (navToggle) navToggle.setAttribute('aria-expanded', 'true');
    }

    function closeMenu() {
      if (!drawer || !backdrop) return;
      drawer.classList.remove('open');
      backdrop.classList.remove('open');
      document.body.classList.remove('menu-open');
      drawer.setAttribute('aria-hidden', 'true');
      backdrop.setAttribute('aria-hidden', 'true');
      if (navToggle) navToggle.setAttribute('aria-expanded', 'false');
    }

    if (navToggle) {
      navToggle.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopImmediatePropagation();
        openMenu();
      });
    }
    if (backdrop) backdrop.addEventListener('click', closeMenu);
    if (drawerCloseBtn) drawerCloseBtn.addEventListener('click', closeMenu);
    if (drawer) {
      drawer.querySelectorAll('a').forEach(a => a.addEventListener('click', closeMenu));
    }
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeMenu();
    });
  }

  const form = document.getElementById('chat-form');
  const input = document.getElementById('chat-input');
  const log = document.getElementById('chat-log');

  if (!form || !input || !log) return;

  const conversationHistory = [];
  let activeZip = '';

  // Check for URL parameters from homepage form
  const urlParams = new URLSearchParams(window.location.search);
  const zipCode = urlParams.get('zip');
  const homeType = urlParams.get('home');
  const stateCode = urlParams.get('state');

  if (zipCode && /^\d{5}$/.test(zipCode)) {
    activeZip = zipCode;
  }

  // State code to full name mapping
  const stateNames = {
    AL:'Alabama',AK:'Alaska',AZ:'Arizona',AR:'Arkansas',CA:'California',
    CO:'Colorado',CT:'Connecticut',DE:'Delaware',FL:'Florida',GA:'Georgia',
    HI:'Hawaii',ID:'Idaho',IL:'Illinois',IN:'Indiana',IA:'Iowa',
    KS:'Kansas',KY:'Kentucky',LA:'Louisiana',ME:'Maine',MD:'Maryland',
    MA:'Massachusetts',MI:'Michigan',MN:'Minnesota',MS:'Mississippi',MO:'Missouri',
    MT:'Montana',NE:'Nebraska',NV:'Nevada',NH:'New Hampshire',NJ:'New Jersey',
    NM:'New Mexico',NY:'New York',NC:'North Carolina',ND:'North Dakota',OH:'Ohio',
    OK:'Oklahoma',OR:'Oregon',PA:'Pennsylvania',RI:'Rhode Island',SC:'South Carolina',
    SD:'South Dakota',TN:'Tennessee',TX:'Texas',UT:'Utah',VT:'Vermont',
    VA:'Virginia',WA:'Washington',WV:'West Virginia',WI:'Wisconsin',WY:'Wyoming',
    DC:'Washington, D.C.'
  };

  // Build initial context message if we have parameters
  if (zipCode) {
    const homeTypeLabels = {
      'single_family': 'a single-family home',
      'multi_unit': 'a multi-unit building or condo',
      'manufactured': 'a manufactured or mobile home',
      'rental': 'a rental property'
    };
    const homeTypeText = homeType && homeTypeLabels[homeType] ? homeTypeLabels[homeType] : 'a home';
    const contextMessage = `I'm looking for energy rebates. My ZIP code is ${zipCode} and I live in ${homeTypeText}. What rebates and credits might I qualify for?`;
    input.value = contextMessage;
    input.focus();
    input.setSelectionRange(0, 0);
  } else if (stateCode && stateNames[stateCode.toUpperCase()]) {
    const stateName = stateNames[stateCode.toUpperCase()];
    const contextMessage = `I live in ${stateName}. What energy rebates, tax credits, and incentives are available in my state?`;
    input.value = contextMessage;
    input.focus();
    input.setSelectionRange(0, 0);
  }

  // Extract a 5-digit ZIP code from a message string
  const extractZip = (text) => {
    const match = text.match(/\b(\d{5})\b/);
    return match ? match[1] : '';
  };

  // HTML escape helper
  const escapeHtml = (str) => str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');


  // Safe chat formatting: escape all text and rebuild only supported links and Markdown.
  const decodeChatEntities = value => {
    let text = String(value == null ? '' : value);
    const map = { amp: '&', quot: '"', lt: '<', gt: '>', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”', hellip: '…', middot: '·', sect: '§', copy: '©', reg: '®', trade: '™' };
    for (let i = 0; i < 3; i++) {
      const next = text.replace(/&(#x[0-9a-f]+|#\d+|[a-z][a-z0-9]*);/gi, (all, key) => {
        if (key[0] === '#') {
          const n = key[1].toLowerCase() === 'x' ? parseInt(key.slice(2), 16) : parseInt(key.slice(1), 10);
          return n > 0 && n <= 0x10ffff && !(n >= 0xd800 && n <= 0xdfff) ? String.fromCodePoint(n) : all;
        }
        const k = key.toLowerCase();
        return Object.prototype.hasOwnProperty.call(map, k) ? map[k] : all;
      });
      if (next === text) break;
      text = next;
    }
    return text;
  };

  const sanitizeAIContent = (text, options = {}) => {
    const source = String(text == null ? '' : text);
    const decode = value => decodeChatEntities(value);
    const makeLink = (href, label, rel = 'noopener noreferrer') => {
      let url;
      try {
        const value = decode(href).trim();
        if (/^\/(?!\/)/.test(value)) url = new URL(value, 'https://rebateatlas.org');
        else if (/^https:\/\//i.test(value)) url = new URL(value);
        else return escapeHtml(decode(label));
      } catch (e) { return escapeHtml(decode(label)); }
      if (url.protocol !== 'https:' || url.username || url.password) return escapeHtml(decode(label));
      if (/mosaic|sunpower|gumroad|weedmaps|leafly|dutchie/i.test(url.href)) return escapeHtml(decode(label));
      const tokens = rel.toLowerCase().trim().split(/\s+/).filter(Boolean);
      const whitelist = new Set(['noopener', 'noreferrer', 'nofollow', 'sponsored']);
      if (tokens.some(token => !whitelist.has(token))) return escapeHtml(decode(label));
      // Sponsored links are rendered only by the shared provider helper.
      if (tokens.includes('sponsored')) return escapeHtml(decode(label));
      if (options.allowedLinks) {
        const candidates = [url.href, url.pathname + url.search + url.hash];
        if (!candidates.some(c => options.allowedLinks.has(c))) return escapeHtml(decode(label));
      }
      const internal = url.hostname === 'rebateatlas.org' || url.hostname === 'www.rebateatlas.org';
      const target = internal ? url.pathname + url.search + url.hash : url.href;
      const attrs = internal ? '' : ' target="_blank" rel="' + [...new Set([...tokens, 'noopener'])].join(' ') + '"';
      return '<a href="' + escapeHtml(target) + '"' + attrs + '>' + inline(decode(label)) + '</a>';
    };
    const inline = value => escapeHtml(value)
      .replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>')
      .replace(/__([^_\n]+)__/g, '<strong>$1</strong>');

    const links = [];
    const hold = html => '\uE000' + (links.push(html) - 1) + '\uE001';
    let cleanText = source.replace(/[\uE000-\uE001]/g, '');
    cleanText = cleanText.replace(/<a\b([^>]*)>([\s\S]*?)<\/a\s*>/gi, (full, attrs, label) => {
      const values = {};
      let valid = true;
      const rest = attrs.replace(/\s+([a-zA-Z-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g, (_, key, a, b) => {
        key = key.toLowerCase();
        if (Object.prototype.hasOwnProperty.call(values, key)) valid = false;
        values[key] = a !== undefined ? a : b;
        return '';
      });
      if (rest.trim() || Object.keys(values).some(k => !['href','rel','target'].includes(k))) valid = false;
      const plain = label.replace(/<[^>]*>/g, '');
      if (!valid || !values.href) return hold(escapeHtml(decode(plain)));
      return hold(makeLink(values.href, plain, values.rel === undefined ? 'noopener noreferrer' : values.rel));
    });
    cleanText = cleanText.replace(/\[([^\]\n]+)\]\(([^\s)]+)\)/g, (_, label, href) => hold(makeLink(href, label)));
    cleanText = cleanText.replace(/https:\/\/[^\s<>\uE000-\uE001"']+/g, raw => {
      const trailing = (raw.match(/[.,;!?]+$/) || [''])[0];
      const href = trailing ? raw.slice(0, -trailing.length) : raw;
      return hold(makeLink(href, href)) + trailing;
    });
    return inline(cleanText).replace(/\uE000(\d+)\uE001/g, (_, i) => links[Number(i)]);
  };

  const loadProviderHelper = () => new Promise(resolve => {
    if (window.RebateAtlasCTA) { resolve(window.RebateAtlasCTA); return; }
    let script = document.querySelector('script[src="/assets/js/monetize-slots.js"]');
    if (!script) {
      script = document.createElement('script');
      script.src = '/assets/js/monetize-slots.js';
      document.head.appendChild(script);
    }
    script.addEventListener('load', () => resolve(window.RebateAtlasCTA || null), { once: true });
    script.addEventListener('error', () => resolve(null), { once: true });
    setTimeout(() => resolve(window.RebateAtlasCTA || null), 3000);
  });

  const appendChatExtras = async (messageEl, data, question) => {
    if (!messageEl) return;
    if (Array.isArray(data.links)) {
      const existing = new Set([...messageEl.querySelectorAll('a[href]')].map(a => new URL(a.getAttribute('href'), location.href).href));
      const links = data.links.filter(link => {
        try {
          const u = new URL(link.url);
          return u.origin === 'https://rebateatlas.org' && typeof link.title === 'string' &&
            !existing.has(new URL(u.pathname, location.href).href);
        } catch (e) { return false; }
      }).slice(0, 3);
      if (links.length) {
        const related = document.createElement('p');
        related.className = 'chat-related';
        related.appendChild(document.createTextNode('Related pages: '));
        links.forEach((link, i) => {
          if (i) related.appendChild(document.createTextNode(' · '));
          const a = document.createElement('a');
          a.href = new URL(link.url).pathname;
          a.textContent = decodeChatEntities(link.title);
          related.appendChild(a);
        });
        messageEl.appendChild(related);
      }
    }
    if (!Array.isArray(data.ctas) || !data.ctas.length || !data.ctaContext) return;
    try {
      const helper = await loadProviderHelper();
      if (!helper) return;
      const config = await helper.load(true);
      if (!config || !messageEl.isConnected) return;
      const current = helper.select(config, { ...data.ctaContext, limit: 2 });
      const ids = data.ctas.filter(c => current.some(x => x.id === c.id && x.url === c.url)).map(c => c.id);
      if (!ids.length) return;
      const filtered = { partners: config.partners.filter(p => ids.includes(p.id)) };
      const wrap = document.createElement('div');
      wrap.className = 'chat-provider-options';
      helper.render(wrap, filtered, { ...data.ctaContext, heading: 'Options for your next step' });
      messageEl.appendChild(wrap);
      log.scrollTop = log.scrollHeight;
    } catch (e) {
      // Keep the factual answer if external options cannot be loaded.
    }
  };


  const formatAIResponse = (text, options = {}) => {
    const lines = String(text == null ? '' : text).replace(/\r\n?/g, '\n').split('\n');
    const blocks = [];
    let paragraph = [];
    let list = null;
    const flush = () => {
      if (paragraph.length) {
        blocks.push('<p>' + paragraph.map(line => sanitizeAIContent(line, options)).join('<br>') + '</p>');
        paragraph = [];
      }
      if (list) {
        blocks.push('<' + list.type + '>' + list.items.map(item => '<li>' + sanitizeAIContent(item, options) + '</li>').join('') + '</' + list.type + '>');
        list = null;
      }
    };
    for (const line of lines) {
      if (!line.trim()) { flush(); continue; }
      const bullet = line.match(/^\s*(?:[-*+•])\s+(.+)$/);
      const numbered = line.match(/^\s*\d+[.)]\s+(.+)$/);
      const heading = line.match(/^\s*#{1,6}\s+(.+)$/);
      if (bullet || numbered) {
        const type = numbered ? 'ol' : 'ul';
        if (paragraph.length || (list && list.type !== type)) flush();
        if (!list) list = { type, items: [] };
        list.items.push((numbered || bullet)[1]);
      } else if (heading) {
        flush();
        blocks.push('<p><strong>' + sanitizeAIContent(heading[1], options) + '</strong></p>');
      } else {
        if (list) flush();
        paragraph.push(line);
      }
    }
    flush();
    return blocks.join('');
  };

  const appendMessage = (text, who = 'ai', rawAI = false) => {
    const div = document.createElement('div');
    div.className = 'msg ' + (who === 'user' ? 'msg-user' : 'msg-ai');
    if (who === 'ai' && rawAI) {
      // AI response from server - sanitize before rendering
      const label = document.createElement('strong');
      label.textContent = 'Rebate Atlas AI:';
      div.appendChild(label);
      div.appendChild(document.createTextNode(' '));
      const contentSpan = document.createElement('span');
      contentSpan.innerHTML = formatAIResponse(text);
      div.appendChild(contentSpan);
    } else if (who === 'ai') {
      // Pre-built safe HTML for system messages
      const labelMatch = text.match(/^(<strong>.*?<\/strong>)\s*/);
      if (labelMatch) {
        const label = labelMatch[1];
        const content = text.slice(labelMatch[0].length);
        div.innerHTML = label + ' ' + content;
      } else {
        div.innerHTML = text;
      }
    } else {
      div.innerHTML = text;
    }
    log.appendChild(div);
    log.scrollTop = log.scrollHeight;
    return div;
  };

  const renderTypingIndicator = () => {
    const div = document.createElement('div');
    div.className = 'msg msg-ai typing-indicator';
    div.innerHTML = '<strong>Rebate Atlas AI:</strong> <span class="typing-dots">Thinking<span>.</span><span>.</span><span>.</span></span>';
    log.appendChild(div);
    log.scrollTop = log.scrollHeight;
    return div;
  };

  // Clear chat button
  const clearBtn = document.getElementById('clear-chat');
  if (clearBtn) {
    clearBtn.addEventListener('click', () => {
      conversationHistory.length = 0;
      activeZip = '';
      log.innerHTML = '<div class="msg msg-ai"><p><strong>Rebate Atlas AI:</strong> Chat cleared. Share your ZIP code, home type, and an upgrade you\'re considering to get started.</p></div>';
      input.focus();
    });
  }

  // Export/copy chat button
  const exportBtn = document.getElementById('export-chat');
  if (exportBtn) {
    exportBtn.addEventListener('click', () => {
      const lines = conversationHistory.map(m => {
        const label = m.role === 'user' ? 'You' : 'Rebate Atlas AI';
        // Strip HTML tags for plain text export
        const text = m.content.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
        return `${label}: ${text}`;
      });
      if (lines.length === 0) {
        exportBtn.textContent = 'No messages to copy';
        setTimeout(() => { exportBtn.textContent = 'Copy chat'; }, 2000);
        return;
      }
      const text = 'Rebate Atlas Chat Export\n' + new Date().toLocaleDateString() + '\n\n' + lines.join('\n\n');
      navigator.clipboard.writeText(text).then(() => {
        exportBtn.textContent = 'Copied!';
        setTimeout(() => { exportBtn.textContent = 'Copy chat'; }, 2000);
      }).catch(() => {
        exportBtn.textContent = 'Copy failed';
        setTimeout(() => { exportBtn.textContent = 'Copy chat'; }, 2000);
      });
    });
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const content = input.value.trim();
    if (!content) return;

    const safeContent = content.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    appendMessage(`<strong>You:</strong> ${safeContent}`, 'user');
    conversationHistory.push({ role: 'user', content });

    // Update active ZIP if the user mentions one
    const mentionedZip = extractZip(content);
    if (mentionedZip) {
      activeZip = mentionedZip;
    }

    input.value = '';
    input.disabled = true;

    const typingIndicator = renderTypingIndicator();

    const MAX_RETRIES = 2;
    let attempt = 0;
    let success = false;

    while (attempt <= MAX_RETRIES && !success) {
      try {
        const payload = { messages: conversationHistory };
        if (activeZip) {
          payload.zip = activeZip;
        }
        if (stateCode) {
          payload.state = stateCode.toUpperCase();
        }

        const res = await fetch('/.netlify/functions/ai-chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });

        if (res.status === 429) {
          attempt++;
          if (attempt <= MAX_RETRIES) {
            if (typingIndicator) {
              typingIndicator.querySelector('.typing-dots').textContent = 'Rate limited, retrying...';
            }
            await new Promise(r => setTimeout(r, 2000 * attempt));
            continue;
          }
          if (typingIndicator && typingIndicator.parentNode) {
            log.removeChild(typingIndicator);
          }
          appendMessage(
            '<strong>Rebate Atlas AI:</strong> The AI is receiving a lot of requests right now. Please wait a moment and try again.',
            'ai'
          );
          success = true;
          break;
        }

        const data = await res.json();

        if (typingIndicator && typingIndicator.parentNode) {
          log.removeChild(typingIndicator);
        }

        if (res.ok && data.reply) {
          // Use rawAI=true to sanitize server response before rendering
          const messageEl = appendMessage(data.reply, 'ai', true);
          await appendChatExtras(messageEl, data, content);
          conversationHistory.push({ role: 'assistant', content: data.reply });
        } else if (res.status === 400 && data.error) {
          appendMessage(
            '<strong>Rebate Atlas AI:</strong> ' + escapeHtml(data.error),
            'ai'
          );
        } else {
          appendMessage(
            '<strong>Rebate Atlas AI:</strong> Sorry \u2014 I encountered an error. Please try again.',
            'ai'
          );
        }
        success = true;
      } catch (err) {
        attempt++;
        if (attempt <= MAX_RETRIES) {
          await new Promise(r => setTimeout(r, 1500 * attempt));
          continue;
        }
        console.error('Chat error:', err);
        if (typingIndicator && typingIndicator.parentNode) {
          log.removeChild(typingIndicator);
        }
        appendMessage(
          '<strong>Rebate Atlas AI:</strong> Sorry \u2014 I couldn\u2019t reach the AI engine. Please check your connection and try again.',
          'ai'
        );
        success = true;
      }
    }

    input.disabled = false;
    input.focus();
  });
});
