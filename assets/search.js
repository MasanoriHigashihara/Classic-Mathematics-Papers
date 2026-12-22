'use strict';

{{ $searchDataFile := printf "%s.search-data.json" .Language.Lang }}
{{ $searchData := resources.Get "search-data.json" | resources.ExecuteAsTemplate $searchDataFile . | resources.Minify | resources.Fingerprint }}
{{ $searchConfig := i18n "bookSearchConfig" | default "{}" }}

(function () {
  const searchDataURL = '{{ partial "docs/links/resource-precache" $searchData }}';
  const indexConfig = Object.assign({{ $searchConfig }}, {
    includeScore: true,
    useExtendedSearch: true,
    fieldNormWeight: 1.5,
    threshold: 0.25,
    ignoreLocation: true,
    keys: [
      { name: 'title', weight: 0.7 },
      { name: 'content', weight: 0.3 }
    ]
  });

  const input = document.querySelector('#book-search-input');
  const results = document.querySelector('#book-search-results');
  if (!input) return;

  let rawPages = [];

  input.addEventListener('focus', init);
  input.addEventListener('input', search);
  input.addEventListener('keyup', search);
  document.addEventListener('keypress', focusSearchFieldOnKeyPress);

  function focusSearchFieldOnKeyPress(event) {
    if (event.target.value !== undefined) return;
    if (input === document.activeElement) return;
    const ch = String.fromCharCode(event.charCode);
    const hotkeys = input.getAttribute('data-hotkeys') || '';
    if (hotkeys.indexOf(ch) < 0) return;
    input.focus();
    event.preventDefault();
  }

  function init() {
    input.removeEventListener('focus', init);
    input.required = true;

    fetch(searchDataURL)
      .then(res => res.json())
      .then(pages => {
        rawPages = pages;
        window.bookSearchIndex = new Fuse(pages, indexConfig);
      })
      .then(() => { input.required = false; })
      .then(search);
  }

  function search() {
    while (results.firstChild) {
      results.removeChild(results.firstChild);
    }

    const q = input.value.trim();
    if (!q || !window.bookSearchIndex) return;

    // Prioritize exact substring matches in titles (works reliably for Japanese), then Fuse results
    const qLower = q.toLowerCase();
    const seenHref = new Set();
    const hits = [];

    for (const item of rawPages) {
      if (item.title && item.title.toLowerCase().includes(qLower)) {
        seenHref.add(item.href);
        hits.push(item);
        if (hits.length >= 12) break;
      }
    }

    if (hits.length < 12) {
      for (const res of window.bookSearchIndex.search(q)) {
        if (!seenHref.has(res.item.href)) {
          seenHref.add(res.item.href);
          hits.push(res.item);
          if (hits.length >= 12) break;
        }
      }
    }

    const header = document.createElement('li');
    header.className = 'book-search-heading';
    header.textContent = hits.length > 0 ? `検索結果 / Search Results（${hits.length}件）` : '検索結果 / Search Results';
    results.appendChild(header);

    if (hits.length === 0) {
      const empty = document.createElement('li');
      empty.className = 'book-search-empty';
      empty.textContent = '該当する項目が見つかりませんでした / No results found';
      results.appendChild(empty);
      return;
    }

    hits.forEach(function (item) {
      const li = document.createElement('li');
      const a = document.createElement('a');
      const small = document.createElement('small');

      a.href = item.href;
      a.textContent = item.title;
      if (item.external) {
        a.target = '_blank';
        a.rel = 'noopener';
      }
      small.textContent = item.section || '';

      li.appendChild(a);
      li.appendChild(small);
      results.appendChild(li);
    });
  }
})();
