/* ==========================================================================
   WORKZONE Website — Navigation, Search, Insights Filters & 3-Category Consent
   ========================================================================== */

(function () {
  'use strict';

  var BASE_PATH = (window.__WZ_BASE_PATH__ || '').replace(/\/+$/, '');
  var IS_STATIC_PREVIEW = Boolean(window.__WZ_STATIC_PREVIEW__);
  var CONSENT_KEY = 'wz_cookie_consent_v2';
  var gaLoaded = false;

  function withBase(path) {
    if (
      !path ||
      path.indexOf('http://') === 0 ||
      path.indexOf('https://') === 0 ||
      path.indexOf('tel:') === 0 ||
      path.indexOf('mailto:') === 0 ||
      path.charAt(0) === '#'
    ) {
      return path;
    }
    if (BASE_PATH && path.indexOf(BASE_PATH + '/') === 0) return path;
    return BASE_PATH + (path.charAt(0) === '/' ? path : '/' + path);
  }

  function getStoredConsent() {
    try {
      var raw = window.localStorage.getItem(CONSENT_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (_e) {
      return null;
    }
  }

  function saveConsent(analyticsAllowed, marketingAllowed) {
    var record = {
      necessary: true,
      analytics: Boolean(analyticsAllowed),
      marketing: Boolean(marketingAllowed),
      updatedAt: new Date().toISOString()
    };
    try {
      window.localStorage.setItem(CONSENT_KEY, JSON.stringify(record));
    } catch (_e) {
      /* storage unavailable */
    }
    return record;
  }

  function loadGa4IfConsented() {
    var gaId = window.__WZ_GA4_ID__;
    if (!gaId || gaLoaded) return;
    var consent = getStoredConsent();
    if (!consent || !consent.analytics) return;

    gaLoaded = true;
    var s = document.createElement('script');
    s.async = true;
    s.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(gaId);
    document.head.appendChild(s);

    window.dataLayer = window.dataLayer || [];
    window.gtag = function () {
      window.dataLayer.push(arguments);
    };
    window.gtag('js', new Date());
    window.gtag('config', gaId, { anonymize_ip: true });
  }

  function trackEvent(eventName, params) {
    if (typeof window.gtag === 'function') {
      window.gtag('event', eventName, params || {});
    }
  }

  /* 1. 3-Category Cookie Preferences (Necessary, Analytics, Marketing)
        Always accessible via Footer "Cookie Preferences".
        Never blocks first-screen content unless optional tracking is configured. */
  function initCookieConsent() {
    var bar = document.getElementById('cookie-consent-bar');
    var reopenBtn = document.getElementById('cookie-prefs-reopen');
    if (!bar) return;

    var prefsPanel = document.getElementById('cookie-prefs-panel');
    var analyticsCheckbox = document.getElementById('cookie-analytics-toggle');
    var marketingCheckbox = document.getElementById('cookie-marketing-toggle');
    var statusEl = document.getElementById('cookie-status-msg');
    var existing = getStoredConsent();
    var hasOptionalTracking = Boolean(window.__WZ_GA4_ID__ || window.__WZ_MARKETING_TAG__);

    if (existing) {
      if (analyticsCheckbox) analyticsCheckbox.checked = Boolean(existing.analytics);
      if (marketingCheckbox) marketingCheckbox.checked = Boolean(existing.marketing);
      loadGa4IfConsented();
    } else if (hasOptionalTracking) {
      bar.classList.add('is-open');
    }

    bar.addEventListener('click', function (e) {
      if (e.target.closest('[data-cookie-accept]')) {
        saveConsent(true, true);
        if (analyticsCheckbox) analyticsCheckbox.checked = true;
        if (marketingCheckbox) marketingCheckbox.checked = true;
        bar.classList.remove('is-open');
        loadGa4IfConsented();
      } else if (e.target.closest('[data-cookie-reject]')) {
        saveConsent(false, false);
        if (analyticsCheckbox) analyticsCheckbox.checked = false;
        if (marketingCheckbox) marketingCheckbox.checked = false;
        bar.classList.remove('is-open');
      } else if (e.target.closest('[data-cookie-manage]')) {
        if (prefsPanel) prefsPanel.classList.toggle('is-open');
      } else if (e.target.closest('[data-cookie-save]')) {
        var allowAnalytics = analyticsCheckbox ? analyticsCheckbox.checked : false;
        var allowMarketing = marketingCheckbox ? marketingCheckbox.checked : false;
        saveConsent(allowAnalytics, allowMarketing);
        if (statusEl) statusEl.textContent = 'Preferences saved.';
        setTimeout(function () {
          bar.classList.remove('is-open');
          if (statusEl) statusEl.textContent = '';
        }, 500);
        if (allowAnalytics) loadGa4IfConsented();
      } else if (e.target.closest('[data-cookie-close]')) {
        bar.classList.remove('is-open');
      }
    });

    if (reopenBtn) {
      reopenBtn.addEventListener('click', function () {
        var curr = getStoredConsent();
        if (analyticsCheckbox) analyticsCheckbox.checked = Boolean(curr && curr.analytics);
        if (marketingCheckbox) marketingCheckbox.checked = Boolean(curr && curr.marketing);
        bar.classList.add('is-open');
        if (prefsPanel) prefsPanel.classList.add('is-open');
      });
    }
  }

  initCookieConsent();

  /* 2. Mobile Jurisdiction Comparison Tabs & Insights Category Filters */
  document.querySelectorAll('[data-compare-tabs]').forEach(function (wrap) {
    wrap.addEventListener('click', function (e) {
      var tab = e.target.closest('[data-compare-tab]');
      if (!tab) return;
      var target = tab.getAttribute('data-compare-tab');
      wrap.querySelectorAll('[data-compare-tab]').forEach(function (b) {
        b.setAttribute('aria-selected', String(b === tab));
      });
      var container = wrap.parentElement;
      container.querySelectorAll('[data-compare-panel]').forEach(function (panel) {
        panel.classList.toggle('is-active', panel.getAttribute('data-compare-panel') === target);
      });
    });
  });

  document.querySelectorAll('[data-insights-filters]').forEach(function (bar) {
    bar.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-category-filter]');
      if (!btn) return;
      var cat = btn.getAttribute('data-category-filter');
      bar.querySelectorAll('[data-category-filter]').forEach(function (b) {
        b.setAttribute('aria-pressed', String(b === btn));
      });
      document.querySelectorAll('[data-article-category]').forEach(function (card) {
        card.hidden = cat !== 'all' && card.getAttribute('data-article-category') !== cat;
      });
    });
  });

  /* 3. Contact & Social Link Analytics Hook */
  document.addEventListener('click', function (e) {
    var link = e.target.closest('a[data-track]');
    if (!link) return;
    trackEvent(link.getAttribute('data-track'), {
      event_category: 'engagement',
      link_location: link.getAttribute('data-location') || 'page'
    });
  });

  /* 4. Accessible Grouped Desktop Dropdowns & Mobile Drawer */
  function closeAllDropdowns() {
    document.querySelectorAll('.site-nav__item.is-open').forEach(function (item) {
      item.classList.remove('is-open');
      var btn = item.querySelector('.site-nav__caret');
      if (btn) btn.setAttribute('aria-expanded', 'false');
    });
  }

  document.querySelectorAll('.site-nav__caret').forEach(function (btn) {
    var item = btn.closest('.site-nav__item');
    btn.addEventListener('click', function (e) {
      e.stopPropagation();
      var wasOpen = item.classList.contains('is-open');
      closeAllDropdowns();
      if (!wasOpen) {
        item.classList.add('is-open');
        btn.setAttribute('aria-expanded', 'true');
      }
    });
  });

  document.querySelectorAll('.site-nav__dropdown a').forEach(function (link) {
    link.addEventListener('click', function () {
      closeAllDropdowns();
    });
  });

  document.addEventListener('click', function (e) {
    if (!e.target.closest('.site-nav__item')) {
      closeAllDropdowns();
    }
  });

  var menuBtn = document.getElementById('mobile-menu-toggle');
  var mobileDrawer = document.getElementById('mobile-drawer');
  if (menuBtn && mobileDrawer) {
    menuBtn.addEventListener('click', function () {
      var expanded = menuBtn.getAttribute('aria-expanded') === 'true';
      menuBtn.setAttribute('aria-expanded', String(!expanded));
      mobileDrawer.classList.toggle('is-open', !expanded);
    });

    mobileDrawer.querySelectorAll('a').forEach(function (link) {
      link.addEventListener('click', function () {
        menuBtn.setAttribute('aria-expanded', 'false');
        mobileDrawer.classList.remove('is-open');
      });
    });
  }

  /* 5. Synonym-Aware Service & Insights Search Modal */
  var searchModal = document.getElementById('search-modal');
  var searchInput = document.getElementById('site-search-input');
  var searchResultsEl = document.getElementById('site-search-results');
  var searchLiveEl = document.getElementById('site-search-live');
  var searchIndex = null;
  var searchTimer = null;
  var lastFocusedEl = null;
  var activeIdx = -1;

  var SYNONYMS = {
    pro: ['government', 'representative', 'liaison', 'transactions', 'approvals'],
    renewal: ['renew', 'renewals', 'licence', 'license', 'amendment'],
    cancellation: ['cancel', 'cancellations', 'close', 'liquidation'],
    visa: ['immigration', 'residency', 'employee', 'investor', 'dependent', 'establishment'],
    attestation: ['mofa', 'legalization', 'notarization', 'notary', 'poa', 'power of attorney'],
    poa: ['power of attorney', 'notarization', 'attestation'],
    freezone: ['free zone', 'channel partner'],
    mainland: ['ded', 'det', 'added', 'local market', 'economic department', 'trade licence'],
    bank: ['banking', 'account', 'corporate bank', 'kyc'],
    customs: ['import', 'export', 'customs code', 'trading'],
    vehicle: ['rta', 'transport', 'fleet', 'registration'],
    courier: ['postal', 'delivery', 'collection', 'p.o. box'],
    translation: ['arabic', 'english', 'legal translation', 'certified'],
    blog: ['insights', 'articles', 'guides']
  };

  function expandTerms(rawQuery) {
    var base = rawQuery.toLowerCase().trim().split(/\s+/).filter(Boolean);
    return base.map(function (term) {
      return [term].concat(SYNONYMS[term] || []);
    });
  }

  function loadSearchIndex() {
    if (searchIndex) return Promise.resolve(searchIndex);
    return fetch(withBase('/search-index.json'))
      .then(function (res) {
        if (!res.ok) throw new Error('Search index unavailable');
        return res.json();
      })
      .then(function (data) {
        searchIndex = Array.isArray(data) ? data : [];
        return searchIndex;
      })
      .catch(function () {
        searchIndex = [];
        return searchIndex;
      });
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function updateActiveResult(newIdx) {
    if (!searchResultsEl) return;
    var items = searchResultsEl.querySelectorAll('.search-result');
    if (!items.length) {
      activeIdx = -1;
      return;
    }
    activeIdx = (newIdx + items.length) % items.length;
    items.forEach(function (el, i) {
      var active = i === activeIdx;
      el.classList.toggle('is-active', active);
      el.setAttribute('aria-selected', String(active));
      if (active) el.scrollIntoView({ block: 'nearest' });
    });
  }

  function renderSearchResults(query) {
    if (!searchResultsEl) return;
    var trimmed = (query || '').trim();
    activeIdx = -1;

    if (!trimmed) {
      var featured = (searchIndex || []).slice(0, 6);
      searchResultsEl.innerHTML = featured
        .map(function (item) {
          return (
            '<a class="search-result" role="option" aria-selected="false" href="' +
            escapeHtml(withBase(item.url)) +
            '">' +
            '<span class="search-result__meta">' +
            escapeHtml(item.category) +
            '</span>' +
            '<span class="search-result__title">' +
            escapeHtml(item.title) +
            '</span>' +
            '<span class="search-result__excerpt">' +
            escapeHtml(item.excerpt) +
            '</span></a>'
          );
        })
        .join('');
      if (searchLiveEl) searchLiveEl.textContent = 'Showing ' + featured.length + ' core pages.';
      return;
    }

    var groups = expandTerms(trimmed);
    var scored = (searchIndex || [])
      .map(function (item) {
        var titleLower = item.title.toLowerCase();
        var haystack = (
          item.title +
          ' ' +
          item.category +
          ' ' +
          item.excerpt +
          ' ' +
          (item.keywords || '')
        ).toLowerCase();

        var score = 0;
        var matchedGroups = 0;
        for (var i = 0; i < groups.length; i++) {
          var group = groups[i];
          for (var j = 0; j < group.length; j++) {
            if (haystack.indexOf(group[j]) !== -1) {
              matchedGroups++;
              score += titleLower.indexOf(group[j]) !== -1 ? 4 : j === 0 ? 2 : 1;
              break;
            }
          }
        }
        return { item: item, score: matchedGroups === groups.length ? score + 3 : matchedGroups > 0 ? score : 0 };
      })
      .filter(function (entry) {
        return entry.score > 0;
      })
      .sort(function (a, b) {
        return b.score - a.score;
      })
      .slice(0, 8);

    if (scored.length === 0) {
      searchResultsEl.innerHTML =
        '<div style="padding:18px 14px;color:#294056;font-size:0.92rem;">' +
        'No matching service or article found for "<strong>' +
        escapeHtml(trimmed) +
        '</strong>". Try <em>mainland</em>, <em>free zone</em>, <em>renewal</em>, <em>visa</em>, or <em>translation</em>, or ' +
        '<a href="' +
        escapeHtml(withBase('/contact/')) +
        '">contact WORKZONE directly</a>.' +
        '</div>';
      if (searchLiveEl) searchLiveEl.textContent = 'No results found for ' + trimmed;
      return;
    }

    searchResultsEl.innerHTML = scored
      .map(function (entry) {
        var item = entry.item;
        return (
          '<a class="search-result" role="option" aria-selected="false" href="' +
          escapeHtml(withBase(item.url)) +
          '">' +
          '<span class="search-result__meta">' +
          escapeHtml(item.category) +
          '</span>' +
          '<span class="search-result__title">' +
          escapeHtml(item.title) +
          '</span>' +
          '<span class="search-result__excerpt">' +
          escapeHtml(item.excerpt) +
          '</span></a>'
        );
      })
      .join('');
    if (searchLiveEl) searchLiveEl.textContent = scored.length + ' result(s) found for ' + trimmed;
  }

  function openSearch() {
    if (!searchModal) return;
    lastFocusedEl = document.activeElement;
    searchModal.classList.add('is-open');
    searchModal.setAttribute('aria-hidden', 'false');
    loadSearchIndex().then(function () {
      renderSearchResults(searchInput ? searchInput.value : '');
    });
    if (searchInput) {
      setTimeout(function () {
        searchInput.focus();
      }, 20);
    }
  }

  function closeSearch() {
    if (!searchModal || !searchModal.classList.contains('is-open')) return;
    searchModal.classList.remove('is-open');
    searchModal.setAttribute('aria-hidden', 'true');
    if (lastFocusedEl && typeof lastFocusedEl.focus === 'function') {
      lastFocusedEl.focus();
    }
  }

  document.querySelectorAll('[data-open-search]').forEach(function (btn) {
    btn.addEventListener('click', openSearch);
  });

  document.querySelectorAll('[data-close-search]').forEach(function (btn) {
    btn.addEventListener('click', closeSearch);
  });

  if (searchModal) {
    searchModal.addEventListener('click', function (e) {
      if (e.target === searchModal || e.target.closest('.search-result')) {
        closeSearch();
      }
    });
  }

  if (searchInput) {
    searchInput.addEventListener('input', function () {
      var val = searchInput.value;
      renderSearchResults(val);
      clearTimeout(searchTimer);
      if (val.trim().length >= 3) {
        searchTimer = setTimeout(function () {
          trackEvent('site_search', { search_term: val.trim().slice(0, 60) });
        }, 700);
      }
    });

    searchInput.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        updateActiveResult(activeIdx + 1);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        updateActiveResult(activeIdx - 1);
      } else if (e.key === 'Enter' && activeIdx >= 0) {
        var activeEl = searchResultsEl.querySelectorAll('.search-result')[activeIdx];
        if (activeEl) {
          e.preventDefault();
          closeSearch();
          window.location.href = activeEl.getAttribute('href');
        }
      }
    });
  }

  document.addEventListener('keydown', function (e) {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      openSearch();
    } else if (e.key === 'Escape') {
      closeSearch();
      closeAllDropdowns();
      var cookieBar = document.getElementById('cookie-consent-bar');
      if (cookieBar && cookieBar.classList.contains('is-open')) {
        cookieBar.classList.remove('is-open');
      }
    }
  });

  /* 6. Consultation & Enquiry Form Validation + Honest Delivery */
  var forms = document.querySelectorAll('form[data-inquiry-form]');
  if (forms.length > 0) {
    var params = new URLSearchParams(window.location.search);
    var preselectedService = params.get('service');

    forms.forEach(function (form) {
      var loadedAt = Date.now();
      var serviceSelect = form.querySelector('select[name="service"]');
      if (serviceSelect && preselectedService) {
        var option = serviceSelect.querySelector('option[value="' + preselectedService + '"]');
        if (option) serviceSelect.value = preselectedService;
      }

      form.addEventListener('submit', function (e) {
        e.preventDefault();
        var statusEl = form.querySelector('[data-form-status]');
        var submitBtn = form.querySelector('button[type="submit"]');
        var nameInput = form.querySelector('[name="name"]');
        var phoneInput = form.querySelector('[name="phone"]');
        var emailInput = form.querySelector('[name="email"]');

        var payload = {
          name: (nameInput || {}).value || '',
          phone: (phoneInput || {}).value || '',
          email: (emailInput || {}).value || '',
          service: (form.querySelector('[name="service"]') || {}).value || '',
          message: (form.querySelector('[name="message"]') || {}).value || '',
          website: (form.querySelector('[name="website"]') || {}).value || '',
          formLoadedAt: loadedAt,
          sourcePage: window.location.pathname
        };

        if (payload.name.trim().length < 2) {
          if (statusEl) {
            statusEl.className = 'form-status is-error';
            statusEl.textContent = 'Please enter your full name.';
          }
          if (nameInput) nameInput.focus();
          return;
        }

        if (!/^[+\d\s().-]{7,30}$/.test(payload.phone.trim())) {
          if (statusEl) {
            statusEl.className = 'form-status is-error';
            statusEl.textContent = 'Please enter a valid phone or WhatsApp number (for example, +971 50 000 0000).';
          }
          if (phoneInput) phoneInput.focus();
          return;
        }

        if (payload.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payload.email.trim())) {
          if (statusEl) {
            statusEl.className = 'form-status is-error';
            statusEl.textContent = 'Please enter a valid email address or leave the email field blank.';
          }
          if (emailInput) emailInput.focus();
          return;
        }

        if (IS_STATIC_PREVIEW) {
          if (statusEl) {
            statusEl.className = 'form-status is-preview';
            statusEl.textContent =
              'Preview Notice: Form validation passed. Because this static GitHub Pages preview has no backend mail server, live email delivery is paused. Please call or WhatsApp +971 50 390 4187 or email info@workzone.ae directly.';
          }
          return;
        }

        if (submitBtn) {
          submitBtn.disabled = true;
          submitBtn.dataset.originalText = submitBtn.textContent;
          submitBtn.textContent = 'Sending enquiry...';
        }
        if (statusEl) {
          statusEl.className = 'form-status';
          statusEl.textContent = '';
        }

        fetch(withBase('/api/inquiry'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        })
          .then(function (res) {
            return res.json().then(function (data) {
              return { ok: res.ok, data: data };
            });
          })
          .then(function (result) {
            if (result.ok && result.data.ok) {
              form.reset();
              loadedAt = Date.now();
              if (statusEl) {
                statusEl.className = 'form-status is-success';
                statusEl.textContent = result.data.message;
              }
              trackEvent('inquiry_submit', {
                service_category: payload.service || 'general',
                source_page: payload.sourcePage
              });
            } else {
              if (statusEl) {
                statusEl.className = 'form-status is-error';
                statusEl.textContent =
                  (result.data && result.data.error) ||
                  'Your enquiry could not be delivered right now. Please call or WhatsApp +971 50 390 4187 or email info@workzone.ae.';
              }
            }
          })
          .catch(function () {
            if (statusEl) {
              statusEl.className = 'form-status is-error';
              statusEl.textContent =
                'Connection error while submitting your enquiry. Please call or WhatsApp +971 50 390 4187 or email info@workzone.ae.';
            }
          })
          .finally(function () {
            if (submitBtn) {
              submitBtn.disabled = false;
              submitBtn.textContent = submitBtn.dataset.originalText || 'Send Enquiry';
            }
          });
      });
    });
  }
})();
