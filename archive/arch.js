/*
 * ODS package archive — live list from GitHub Releases.
 *
 * DATA SOURCE:
 *   https://api.github.com/repos/OpenDevelopersSource/packages/releases?per_page=100
 *
 * Packages live in the Releases section of the OpenDevelopersSource/packages
 * repository. To publish a package, create a GitHub Release there with a
 * title, a tag (the version), and a description. Add files to the release if
 * you want download links on the card. The site reads that list by itself;
 * no file in this site repo needs an edit.
 *
 * Mapping:
 *   release title       -> package name
 *   tag_name            -> version
 *   body                -> description
 *   published_at        -> date
 *   prerelease / draft  -> status badge
 *   html_url            -> release link
 *   assets              -> asset file names, sizes and download links
 *
 * archive.json next to this page is only an offline fallback. It is read
 * only when the GitHub request fails, and it never replaces the live list.
 */
(function () {
  var RELEASES_API = 'https://api.github.com/repos/OpenDevelopersSource/packages/releases?per_page=100';
  var RELEASES_PAGE = 'https://github.com/OpenDevelopersSource/packages/releases';
  var FALLBACK_URL = 'archive.json';

  var searchInput = document.getElementById('search');
  var packageList = document.getElementById('package-list');
  var resultCount = document.getElementById('result-count');
  var emptyState = document.getElementById('archive-empty');
  var loadingState = document.getElementById('archive-loading');
  var errorState = document.getElementById('archive-error');
  var errorText = document.getElementById('archive-error-text');
  var retryButton = document.getElementById('archive-retry');
  var notice = document.getElementById('archive-notice');

  if (!packageList) return;

  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var revealObserver = null;
  if (!reduceMotion && typeof IntersectionObserver === 'function') {
    revealObserver = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            revealObserver.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08, rootMargin: '0px 0px -36px 0px' }
    );
  }

  function setHidden(el, hidden) {
    if (!el) return;
    el.hidden = hidden;
    el.style.display = hidden ? 'none' : '';
  }

  function clean(value) {
    if (value === null || value === undefined) return '';
    return String(value).trim();
  }

  function safeUrl(value) {
    var url = clean(value);
    if (/^https?:\/\//i.test(url)) return url;
    if (/^\.{0,2}\/[^/]/.test(url)) return url;
    return '';
  }

  function formatDate(value) {
    var raw = clean(value);
    if (!raw) return '';
    var date;
    var dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw);
    if (dateOnly) {
      date = new Date(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3]));
    } else {
      date = new Date(raw);
    }
    if (isNaN(date.getTime())) return raw;
    try {
      return date.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
    } catch (e) {
      return date.toISOString().slice(0, 10);
    }
  }

  function formatSize(bytes) {
    var n = Number(bytes);
    if (!isFinite(n) || n <= 0) return '';
    if (n < 1024) return n + ' B';
    if (n < 1024 * 1024) return Math.round(n / 1024) + ' KB';
    return (n / (1024 * 1024)).toFixed(1).replace(/\.0$/, '') + ' MB';
  }

  function formatVersion(version) {
    var v = clean(version);
    if (!v) return '';
    if (/^[vV]/.test(v)) return v;
    if (/^\d/.test(v)) return 'v' + v;
    return v;
  }

  function normalizeAsset(asset) {
    if (!asset || typeof asset !== 'object') return null;
    var url = safeUrl(asset.browser_download_url || asset.download_url || asset.url);
    if (!url) return null;
    var name = clean(asset.name || asset.label) || url.split('/').pop().split('?')[0] || 'download';
    var size = formatSize(asset.size);
    return { name: name, size: size, url: url };
  }

  function normalizeRelease(release) {
    if (!release || typeof release !== 'object') return null;
    if (!release.tag_name && !release.name && !release.html_url) return null;

    var tag = clean(release.tag_name || release.tag);
    var title = clean(release.name) || tag || 'Untitled release';
    var body = typeof release.body === 'string' ? release.body.trim() : '';
    var date = clean(release.published_at || release.created_at);
    var assets = Array.isArray(release.assets)
      ? release.assets.map(normalizeAsset).filter(Boolean)
      : [];
    var url = safeUrl(release.html_url) || (tag ? RELEASES_PAGE + '/tag/' + encodeURIComponent(tag) : RELEASES_PAGE);

    var status;
    if (release.draft) {
      status = { label: 'Draft', cls: 'badge-stopped' };
    } else if (release.prerelease) {
      status = { label: 'Pre-release', cls: 'badge-warning' };
    } else {
      status = { label: 'Release', cls: 'badge-success' };
    }

    return {
      name: title,
      version: tag,
      description: body,
      date: date,
      dateKind: release.published_at ? 'Published' : 'Created',
      status: status,
      url: url,
      assets: assets
    };
  }

  // Fallback file shape: a list of simple package objects.
  function normalizeFallback(item) {
    if (!item || typeof item !== 'object') return null;
    var name = clean(item.name || item.title);
    var url = safeUrl(item.html_url || item.url || item.download_url || item.link);
    if (!name && !url) return null;
    var status = clean(item.status || item.state);
    return {
      name: name || 'Unknown package',
      version: clean(item.version || item.tag_name || item.tag),
      description: clean(item.description || item.desc || item.body),
      date: clean(item.published_at || item.date),
      dateKind: 'Published',
      status: status ? { label: status, cls: '' } : null,
      url: url || RELEASES_PAGE,
      assets: []
    };
  }

  function renderCards(packages, options) {
    options = options || {};
    hideState(loadingState);
    hideState(errorState);

    var list = packages.slice().sort(function (a, b) {
      var ta = Date.parse(a.date) || 0;
      var tb = Date.parse(b.date) || 0;
      return tb - ta;
    });

    packageList.innerHTML = '';

    if (!list.length) {
      renderEmpty('No packages published yet.');
      if (resultCount) resultCount.textContent = '0 packages';
      if (searchInput) {
        searchInput.disabled = true;
        searchInput.value = '';
      }
      if (notice) setHidden(notice, true);
      return;
    }

    list.forEach(function (pkg, index) {
      var card = buildCard(pkg);
      if (revealObserver) {
        card.classList.add('arc-reveal');
        card.style.setProperty('--reveal-delay', Math.min(index, 6) * 70 + 'ms');
      }
      packageList.appendChild(card);
      if (revealObserver) revealObserver.observe(card);
    });

    if (notice) {
      if (options.notice) {
        notice.textContent = options.notice;
        setHidden(notice, false);
      } else {
        setHidden(notice, true);
      }
    }
    setHidden(emptyState, true);
    setHidden(packageList, false);
    if (searchInput) {
      searchInput.disabled = false;
      searchInput.value = '';
    }
    filterPackages();
  }

  // Turn plain text into text nodes plus safe links. Line breaks stay in the
  // text and are shown by CSS white-space: pre-line.
  function appendLinkedText(container, text) {
    var urlPattern = /https?:\/\/[^\s<>"']+/g;
    var last = 0;
    var match;
    while ((match = urlPattern.exec(text))) {
      if (match.index > last) {
        container.appendChild(document.createTextNode(text.slice(last, match.index)));
      }
      var raw = match[0];
      var tail = '';
      var trailing = /[.,;:!?)\]]+$/.exec(raw);
      if (trailing) {
        tail = trailing[0];
        raw = raw.slice(0, -tail.length);
      }
      if (raw) {
        var link = document.createElement('a');
        link.href = raw;
        link.textContent = raw;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        container.appendChild(link);
      }
      if (tail) container.appendChild(document.createTextNode(tail));
      last = match.index + match[0].length;
    }
    if (last < text.length) {
      container.appendChild(document.createTextNode(text.slice(last)));
    }
  }

  function buildCard(pkg) {
    var card = document.createElement('article');
    card.className = 'package-row';
    card.setAttribute('data-name', pkg.name);
    card.setAttribute('data-version', pkg.version || '');

    var top = document.createElement('div');
    top.className = 'package-top';

    var titleGroup = document.createElement('div');
    titleGroup.className = 'package-title';

    var nameEl = document.createElement('h3');
    nameEl.className = 'package-name';
    nameEl.textContent = pkg.name;
    titleGroup.appendChild(nameEl);

    if (pkg.version) {
      var versionEl = document.createElement('span');
      versionEl.className = 'package-version';
      versionEl.textContent = formatVersion(pkg.version);
      titleGroup.appendChild(versionEl);
    }

    if (pkg.status && pkg.status.label) {
      var badge = document.createElement('span');
      badge.className = 'badge' + (pkg.status.cls ? ' ' + pkg.status.cls : '');
      badge.textContent = pkg.status.label;
      titleGroup.appendChild(badge);
    }
    top.appendChild(titleGroup);

    var links = document.createElement('div');
    links.className = 'package-links';
    var releaseLink = document.createElement('a');
    releaseLink.className = 'release-link';
    releaseLink.href = safeUrl(pkg.url) || RELEASES_PAGE;
    releaseLink.target = '_blank';
    releaseLink.rel = 'noopener noreferrer';
    releaseLink.textContent = 'View release';
    links.appendChild(releaseLink);
    top.appendChild(links);

    card.appendChild(top);

    if (pkg.date) {
      var meta = document.createElement('div');
      meta.className = 'package-meta';
      var dateEl = document.createElement('span');
      dateEl.className = 'package-date';
      dateEl.textContent = (pkg.dateKind || 'Published') + ' ' + formatDate(pkg.date);
      meta.appendChild(dateEl);
      card.appendChild(meta);
    }

    if (pkg.description) {
      var descEl = document.createElement('p');
      descEl.className = 'package-desc';
      appendLinkedText(descEl, pkg.description);
      card.appendChild(descEl);
    }

    if (pkg.assets && pkg.assets.length) {
      var assetList = document.createElement('ul');
      assetList.className = 'package-assets';
      assetList.setAttribute('aria-label', 'Release files');
      pkg.assets.forEach(function (asset) {
        var li = document.createElement('li');
        li.className = 'asset-row';

        var assetName = document.createElement('span');
        assetName.className = 'asset-name';
        assetName.textContent = asset.name;
        li.appendChild(assetName);

        if (asset.size) {
          var size = document.createElement('span');
          size.className = 'asset-size';
          size.textContent = asset.size;
          li.appendChild(size);
        }

        var download = document.createElement('a');
        download.className = 'asset-download';
        download.href = asset.url;
        download.target = '_blank';
        download.rel = 'noopener noreferrer';
        download.setAttribute('aria-label', 'Download ' + asset.name);
        download.textContent = 'Download';
        li.appendChild(download);

        assetList.appendChild(li);
      });
      card.appendChild(assetList);
    }

    var assetNames = (pkg.assets || []).map(function (a) { return a.name; }).join(' ');
    var searchText = [pkg.name, pkg.version, pkg.description, pkg.status ? pkg.status.label : '', assetNames]
      .join(' ')
      .toLowerCase();
    card.setAttribute('data-search', searchText);

    return card;
  }

  function filterPackages() {
    var rows = Array.prototype.slice.call(packageList.querySelectorAll('.package-row'));
    var query = (searchInput ? searchInput.value : '').trim().toLowerCase();
    var visible = 0;

    rows.forEach(function (row) {
      var text = row.getAttribute('data-search') || '';
      var match = !query || text.indexOf(query) !== -1;
      row.style.display = match ? '' : 'none';
      if (match) {
        visible++;
        if (revealObserver && !row.classList.contains('is-visible')) {
          revealObserver.observe(row);
        }
      }
    });

    if (resultCount) {
      resultCount.textContent = visible + ' package' + (visible === 1 ? '' : 's');
    }

    if (emptyState) {
      if (visible === 0) {
        emptyState.querySelector('p').textContent = 'No packages match your search.';
        setHidden(emptyState, false);
        setHidden(packageList, true);
      } else {
        setHidden(emptyState, true);
        setHidden(packageList, false);
      }
    }
  }

  function renderEmpty(message) {
    packageList.innerHTML = '';
    setHidden(packageList, true);
    if (emptyState) {
      var text = emptyState.querySelector('p');
      if (text) text.textContent = message;
      setHidden(emptyState, false);
    }
  }

  function hideState(el) {
    if (el) setHidden(el, true);
  }

  function showLoading() {
    hideState(emptyState);
    hideState(errorState);
    hideState(notice);
    hideState(packageList);
    packageList.innerHTML = '';
    if (loadingState) setHidden(loadingState, false);
    if (resultCount) resultCount.textContent = 'Loading…';
    if (searchInput) {
      searchInput.disabled = true;
      searchInput.value = '';
    }
  }

  function showError(message) {
    packageList.innerHTML = '';
    hideState(packageList);
    hideState(emptyState);
    hideState(loadingState);
    hideState(notice);
    if (errorText) errorText.textContent = message;
    if (errorState) setHidden(errorState, false);
    if (resultCount) resultCount.textContent = '0 packages';
    if (searchInput) {
      searchInput.disabled = true;
      searchInput.value = '';
    }
  }

  function fetchReleases() {
    var url = RELEASES_API + '&cb=' + Date.now();
    return fetch(url, {
      cache: 'no-store',
      headers: { Accept: 'application/vnd.github+json' }
    }).then(function (response) {
      if (response.ok) {
        return response.json().then(function (data) {
          if (!Array.isArray(data)) throw new Error('Invalid response');
          return data;
        });
      }
      var rateLimited = response.status === 429 ||
        (response.status === 403 && response.headers.get('x-ratelimit-remaining') === '0');
      var error = new Error(rateLimited ? 'Rate limited' : 'HTTP ' + response.status);
      error.rateLimited = rateLimited;
      error.status = response.status;
      throw error;
    });
  }

  function loadFallback() {
    var url = FALLBACK_URL + '?cb=' + Date.now();
    return fetch(url, { cache: 'no-store' })
      .then(function (response) {
        if (!response.ok) throw new Error('HTTP ' + response.status);
        return response.json();
      })
      .then(function (data) {
        if (!Array.isArray(data)) return [];
        return data.map(normalizeFallback).filter(Boolean);
      });
  }

  function loadArchive() {
    showLoading();

    fetchReleases()
      .then(function (releases) {
        var packages = releases.map(normalizeRelease).filter(Boolean);
        renderCards(packages);
      })
      .catch(function (error) {
        if (window.console && console.warn) {
          console.warn('Package archive: live releases are not available.', error && error.message ? error.message : error);
        }
        loadFallback()
          .catch(function () { return []; })
          .then(function (saved) {
            if (saved.length) {
              renderCards(saved, { notice: 'Live releases are not available right now. Showing the saved list.' });
              return;
            }
            if (error && error.rateLimited) {
              showError('GitHub is limiting requests from this page right now. Please try again in a few minutes.');
            } else {
              showError('We could not load the package list right now. Check your connection and try again.');
            }
          });
      });
  }

  /* gentle pointer tilt on cards (fine pointers, motion allowed) */
  function setupTilt() {
    var fine = window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    if (reduceMotion || !fine) return;

    packageList.addEventListener('pointermove', function (event) {
      var card = event.target && event.target.closest ? event.target.closest('.package-row') : null;
      if (!card) return;
      var rect = card.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      var px = (event.clientX - rect.left) / rect.width - 0.5;
      var py = (event.clientY - rect.top) / rect.height - 0.5;
      card.style.setProperty('--tilt-x', (-py * 3).toFixed(2) + 'deg');
      card.style.setProperty('--tilt-y', (px * 3.5).toFixed(2) + 'deg');
      card.classList.add('is-tilting');
    });

    function clearTilt(card) {
      card.classList.remove('is-tilting');
      card.style.removeProperty('--tilt-x');
      card.style.removeProperty('--tilt-y');
    }

    packageList.addEventListener('pointerout', function (event) {
      var card = event.target && event.target.closest ? event.target.closest('.package-row') : null;
      if (!card) return;
      if (card.contains(event.relatedTarget)) return;
      clearTilt(card);
    });

    packageList.addEventListener('pointerleave', function () {
      Array.prototype.forEach.call(packageList.querySelectorAll('.package-row.is-tilting'), clearTilt);
    });
  }

  if (searchInput) {
    searchInput.addEventListener('input', filterPackages);
  }

  if (retryButton) {
    retryButton.addEventListener('click', loadArchive);
  }

  setupTilt();
  loadArchive();
})();
