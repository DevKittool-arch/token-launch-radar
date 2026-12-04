// Token Radar dashboard. Reads window.RADAR (written beside dashboard/ by main.ts) and renders the
// ranked board, KPIs, a category mix, a filterable and sortable table, a detail dialog with the
// model's decomposition and the eight-step farm plan, a methodology panel, and a CSV export.
// No network: every byte shown is in data.js.
(function () {
  'use strict';

  var DATA = window.RADAR;
  if (!DATA) return;
  var app = document.getElementById('board');
  var state = { q: '', category: 'all', tab: 'pre-token', sort: 'implied', dir: -1, selected: null };

  var usd0 = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
  function fmtUsd(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    var a = Math.abs(n);
    if (a >= 1e12) return '$' + (n / 1e12).toFixed(2) + 'T';
    if (a >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
    if (a >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M';
    if (a >= 1e3) return '$' + Math.round(n / 1e3) + 'K';
    return usd0.format(n);
  }
  function fmtUsdFull(n) { return n === null || n === undefined || !isFinite(n) ? 'n/a' : usd0.format(Math.round(n)); }
  function fmtPct(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    return (n > 0 ? '+' : '') + n.toFixed(1) + '%';
  }
  function fmtAge(d) {
    if (d === null || d === undefined) return 'unknown';
    if (d >= 365) return (d / 365).toFixed(1) + 'y';
    return Math.max(0, Math.round(d)) + 'd';
  }
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }

  function el(tag, attrs) {
    var node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        if (k === 'class') node.className = attrs[k];
        else if (k === 'text') node.textContent = attrs[k];
        else if (k === 'html') node.innerHTML = attrs[k];
        else if (k.slice(0, 2) === 'on') node.addEventListener(k.slice(2), attrs[k]);
        else if (attrs[k] !== null && attrs[k] !== undefined) node.setAttribute(k, attrs[k]);
      });
    }
    for (var i = 2; i < arguments.length; i++) {
      var child = arguments[i];
      if (child === null || child === undefined) continue;
      if (Array.isArray(child)) child.forEach(function (c) { if (c) node.appendChild(c); });
      else if (typeof child === 'string') node.appendChild(document.createTextNode(child));
      else node.appendChild(child);
    }
    return node;
  }

  function readHash() {
    var hash = window.location.hash.replace(/^#/, '');
    if (!hash) return;
    var params = new URLSearchParams(hash);
    if (params.get('q')) state.q = params.get('q');
    if (params.get('category')) state.category = params.get('category');
    if (params.get('p')) state.selected = params.get('p');
    if (params.get('tab')) state.tab = params.get('tab');
  }
  function writeHash() {
    var params = new URLSearchParams();
    if (state.q) params.set('q', state.q);
    if (state.category !== 'all') params.set('category', state.category);
    if (state.tab !== 'pre-token') params.set('tab', state.tab);
    if (state.selected) params.set('p', state.selected);
    var next = params.toString();
    if (next) window.history.replaceState(null, '', '#' + next);
    else window.history.replaceState(null, '', window.location.pathname + window.location.search);
  }

  function filtered() {
    var q = state.q.trim().toLowerCase();
    return DATA.rows.filter(function (r) {
      if (state.category !== 'all' && (r.category || 'Other') !== state.category) return false;
      if (!q) return true;
      var hay = [r.name, r.slug, r.category || '', (r.chains || []).join(' ')].join(' ').toLowerCase();
      return hay.indexOf(q) >= 0;
    });
  }
  function sortVal(r, key) {
    if (key === 'name') return r.name.toLowerCase();
    if (key === 'tvl') return r.tvl_usd;
    if (key === 'growth') return r.change_7d === null ? -Infinity : r.change_7d;
    if (key === 'age') return r.age_days === null ? Infinity : r.age_days;
    if (key === 'prob') return r.launch_probability;
    if (key === 'implied') return r.implied_value_usd;
    return r.rank;
  }
  function sorted(list) {
    var key = state.sort;
    return list.slice().sort(function (a, b) {
      var av = sortVal(a, key), bv = sortVal(b, key);
      if (av < bv) return -state.dir;
      if (av > bv) return state.dir;
      return a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0;
    });
  }

  function header() {
    return el('header', { class: 'top' },
      el('div', { class: 'brand' }, el('span', { class: 'dot' }), el('span', { class: 'brand-name', text: 'Token Radar' })),
      el('div', { class: 'top-meta' },
        el('span', null, 'Snapshot ', el('b', { text: DATA.as_of })),
        el('span', null, 'Model ', el('b', { text: DATA.model_version })),
        el('span', null, 'Source: ', el('b', { text: 'DefiLlama protocol index' }))
      )
    );
  }

  function kpis() {
    var implieds = DATA.rows.map(function (r) { return r.implied_value_usd; }).sort(function (a, b) { return b - a; });
    var median = implieds.length ? implieds[Math.floor(implieds.length / 2)] : 0;
    var totalTvl = DATA.rows.reduce(function (s, r) { return s + r.tvl_usd; }, 0);
    var top = DATA.rows[0];
    return el('section', { class: 'kpis', 'aria-label': 'Key figures' },
      el('div', { class: 'kpi' }, el('div', { class: 'k-label', text: 'Protocols ranked' }), el('div', { class: 'k-value', text: String(DATA.board_size) }), el('div', { class: 'k-sub', text: 'pre-token, no token on record' })),
      el('div', { class: 'kpi' }, el('div', { class: 'k-label', text: 'Watchlist covered' }), el('div', { class: 'k-value', text: DATA.watchlist_size + ' / ' + DATA.watchlist_size }), el('div', { class: 'k-sub', text: 'every watchlist slug' })),
      el('div', { class: 'kpi' }, el('div', { class: 'k-label', text: 'Early finds below floor' }), el('div', { class: 'k-value', text: String(DATA.early_size) }), el('div', { class: 'k-sub', text: 'under $' + Math.round(DATA.floor_usd / 1e6) + 'M TVL' })),
      el('div', { class: 'kpi' }, el('div', { class: 'k-label', text: 'Top implied value' }), el('div', { class: 'k-value', text: top ? fmtUsd(top.implied_value_usd) : 'n/a' }), el('div', { class: 'k-sub', text: top ? top.name : '' })),
      el('div', { class: 'kpi' }, el('div', { class: 'k-label', text: 'Median implied' }), el('div', { class: 'k-value', text: fmtUsd(median) }), el('div', { class: 'k-sub', text: 'board TVL ' + fmtUsd(totalTvl) })),
      el('div', { class: 'kpi' }, el('div', { class: 'k-label', text: 'Live tokens set aside' }), el('div', { class: 'k-value', text: String(DATA.live_size) }), el('div', { class: 'k-sub', text: 'already trading' }))
    );
  }

  function categoryMix() {
    var counts = {};
    DATA.rows.forEach(function (r) { var c = r.category || 'Other'; counts[c] = (counts[c] || 0) + 1; });
    var entries = Object.keys(counts).map(function (c) { return [c, counts[c]]; }).sort(function (a, b) { return b[1] - a[1] || (a[0] < b[0] ? -1 : 1); }).slice(0, 9);
    var max = entries.length ? entries[0][1] : 1;
    return el('section', { class: 'panel panel-pad' },
      el('h2', { text: 'Category mix' }),
      el('div', { class: 'sub-note', text: 'Board rows per category, top nine. Priors in the methodology panel set each category\'s launch odds and FDV multiple.' }),
      el('div', { style: 'margin-top:8px' }, entries.map(function (e) {
        return el('div', { class: 'mix-row' },
          el('span', { class: 'mix-name', text: e[0], title: e[0] }),
          el('span', { class: 'mix-track', 'aria-hidden': 'true' }, el('i', { style: 'width:' + Math.round((e[1] / max) * 100) + '%' })),
          el('span', { class: 'mix-n', text: e[1] + ' rows' })
        );
      }))
    );
  }

  function controls() {
    var categories = Array.from(new Set(DATA.rows.map(function (r) { return r.category || 'Other'; }))).sort();
    var search = el('input', { type: 'search', placeholder: 'Search name, slug, category, chain', value: state.q, 'aria-label': 'Search the board' });
    search.addEventListener('input', function () { state.q = search.value; writeHash(); render(); });
    var select = el('select', { 'aria-label': 'Filter by category' },
      el('option', { value: 'all', text: 'All categories' }),
      categories.map(function (c) { return el('option', { value: c, text: c, selected: c === state.category ? 'selected' : null }); })
    );
    select.addEventListener('change', function () { state.category = select.value; writeHash(); render(); });
    var pre = el('button', { type: 'button', 'aria-pressed': state.tab === 'pre-token' ? 'true' : 'false', text: 'Pre-token radar', onclick: function () { state.tab = 'pre-token'; writeHash(); render(); } });
    var live = el('button', { type: 'button', 'aria-pressed': state.tab === 'live' ? 'true' : 'false', text: 'Live tokens', onclick: function () { state.tab = 'live'; writeHash(); render(); } });
    var csv = el('button', { type: 'button', class: 'btn', text: 'Export CSV', onclick: exportCsv });
    return el('div', { class: 'panel panel-pad controls' },
      el('div', { class: 'field' }, el('label', { for: 'q', text: 'Search' }), search),
      el('div', { class: 'field' }, el('label', { for: 'category', text: 'Category' }), select),
      el('div', { class: 'field' }, el('span', { class: 'field-label', text: 'View' }), el('div', { class: 'tabs' }, pre, live)),
      csv,
      el('span', { class: 'count', text: state.tab === 'pre-token' ? filtered().length + ' of ' + DATA.rows.length + ' rows shown' : DATA.live.length + ' live-token protocols' })
    );
  }

  function sortHeader(key, label) {
    return el('th', { scope: 'col' },
      el('button', { type: 'button', onclick: function () { if (state.sort === key) state.dir = -state.dir; else { state.sort = key; state.dir = key === 'name' ? 1 : -1; } render(); } },
        label,
        state.sort === key ? el('span', { class: 'arrow', 'aria-hidden': 'true', text: state.dir < 0 ? ' \u25BC' : ' \u25B2' }) : null
      )
    );
  }

  function boardTable() {
    var list = sorted(filtered());
    if (list.length === 0) {
      return el('div', { class: 'panel' }, el('div', { class: 'empty' },
        el('h2', { text: 'No protocol matches that filter' }),
        el('p', { text: 'Clear the search or pick another category to see the board again.' }),
        el('button', { class: 'btn', type: 'button', text: 'Clear filters', onclick: function () { state.q = ''; state.category = 'all'; writeHash(); render(); } })
      ));
    }
    var max = list.reduce(function (m, r) { return Math.max(m, r.implied_value_usd); }, 1);
    var tbody = el('tbody');
    list.forEach(function (r) {
      var growth = r.change_7d === null ? 'n/a' : fmtPct(r.change_7d);
      var gcls = r.change_7d === null ? '' : r.change_7d >= 0 ? 'pos' : 'neg';
      tbody.appendChild(el('tr', {
        'data-sel': state.selected === r.slug ? 'true' : 'false',
        tabindex: '0',
        onclick: function () { openDetail(r.slug); },
        onkeydown: function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openDetail(r.slug); } }
      },
        el('td', { class: 'num', text: String(r.rank) }),
        el('td', { class: 'proto' },
          el('div', { class: 'p-name', text: r.name }),
          el('div', { class: 'p-sub' }, (r.category || 'Other') + ' \u00B7 ' + (r.chains && r.chains.length ? r.chains.slice(0, 2).join(', ') : 'unnamed chain'), ' ',
            el('span', { class: 'pill' + (r.on_watchlist ? ' watch' : ''), text: r.on_watchlist ? 'watchlist' : 'early' }))
        ),
        el('td', { class: 'num', text: fmtUsd(r.tvl_usd) }),
        el('td', { class: 'num ' + gcls, text: growth }),
        el('td', { class: 'num', text: fmtAge(r.age_days) }),
        el('td', { class: 'num', text: (r.launch_probability * 100).toFixed(0) + '%' }),
        el('td', null, el('div', { class: 'barcell' },
          el('span', { class: 'track', 'aria-hidden': 'true' }, el('i', { style: 'width:' + Math.max(3, Math.round((r.implied_value_usd / max) * 100)) + '%' })),
          el('span', { class: 'num', text: fmtUsd(r.implied_value_usd) })
        ))
      ));
    });
    return el('div', { class: 'panel' },
      el('div', { class: 'table-wrap' },
        el('table', null,
          el('caption', { class: 'sub-note', text: 'Pre-token protocols ranked by implied value. Select a row for the model decomposition and farm plan. Click a header to re-sort.' }),
          el('thead', null, el('tr', null,
            sortHeader('implied', '#'),
            sortHeader('name', 'Protocol'),
            sortHeader('tvl', 'TVL'),
            sortHeader('growth', '7d'),
            sortHeader('age', 'Age'),
            sortHeader('prob', 'Launch odds'),
            sortHeader('implied', 'Implied value')
          )),
          tbody
        )
      )
    );
  }

  function liveTable() {
    var tbody = el('tbody');
    DATA.live.forEach(function (r) {
      tbody.appendChild(el('tr', null,
        el('td', { class: 'num', text: 'live' }),
        el('td', { class: 'proto' }, el('div', { class: 'p-name', text: r.name }), el('div', { class: 'p-sub', text: (r.category || 'Other') + ' \u00B7 ' + (r.chains && r.chains.length ? r.chains.slice(0, 2).join(', ') : 'unnamed chain') })),
        el('td', { class: 'num', text: fmtUsd(r.tvl_usd) }),
        el('td', { class: 'num ' + (r.change_7d !== null && r.change_7d >= 0 ? 'pos' : 'neg'), text: fmtPct(r.change_7d) }),
        el('td', { class: 'num', text: fmtUsd(r.mcap_usd) }),
        el('td', null, el('span', { class: 'pill', text: 'already trades' }))
      ));
    });
    return el('div', { class: 'panel' },
      el('div', { class: 'table-wrap' },
        el('table', null,
          el('caption', { class: 'sub-note', text: 'Live tokens: these protocols already trade, so market cap is a fact, not a model. Set aside from the pre-token ranking.' }),
          el('thead', null, el('tr', null,
            el('th', { scope: 'col', text: 'Status' }), el('th', { scope: 'col', text: 'Protocol' }),
            el('th', { scope: 'col', text: 'TVL' }), el('th', { scope: 'col', text: '7d' }),
            el('th', { scope: 'col', text: 'Market cap' }), el('th', { scope: 'col', text: 'Token' })
          )),
          tbody
        )
      )
    );
  }

  function methodPanel() {
    return el('section', { class: 'panel panel-pad method' },
      el('h2', { text: 'Methodology' }),
      el('p', { class: 'sub-note', text: 'What the board is, how implied value is computed, and where the model is weakest.' }),
      el('div', { class: 'formula' },
        'implied = round( tvl_usd \u00D7 fdv_multiple(category) \u00D7 launch_probability(category) \u00D7 growth_factor \u00D7 age_factor \u00D7 chain_factor )'
      ),
      el('ul', null,
        el('li', { text: 'Candidate board: every watchlist slug in the snapshot, plus pre-token protocols below the floor that are not bridges, liquid staking/restaking, wrapped or staked products, versioned pools, exchange products, or exchange-prefixed names.' }),
        el('li', { text: 'growth_factor = 1 + clamp(change_7d, -50, 200) / 100 \u00D7 0.35; a null 7d change gives 1.' }),
        el('li', { text: 'age_factor = 1.12 under 180 days, 1.0 under 730 days, 0.88 after; unknown age gives 1.0.' }),
        el('li', { text: 'chain_factor = 1 + min(chains, 6) \u00D7 0.01; multi-chain presence earns a small bonus.' }),
        el('li', { text: 'Launch odds and FDV multiples are category priors: trading venues, lending and CDPs score highest; curators, RWA and wrappers lower but nonzero; the table ships in lib/model.ts as PRIORS.' }),
        el('li', { text: 'Limits: implied value is a model claim, not a forecast of issuance or price; TVL can be mercenary and concentrated; points programs change; a pre-token protocol may already have a token the index does not record.' })
      )
    );
  }

  function exportCsv() {
    var rows = sorted(filtered());
    var head = ['rank', 'slug', 'name', 'category', 'chains', 'tvl_usd', 'change_7d', 'age_days', 'launch_probability', 'fdv_multiple', 'implied_value_usd', 'on_watchlist'];
    var lines = [head.join(',')];
    rows.forEach(function (r) {
      lines.push([r.rank, r.slug, '"' + String(r.name).replace(/"/g, '""') + '"', r.category || '', '"' + (r.chains || []).join(';') + '"',
        r.tvl_usd, r.change_7d === null ? '' : r.change_7d, r.age_days === null ? '' : r.age_days,
        r.launch_probability, r.fdv_multiple, r.implied_value_usd, r.on_watchlist ? 1 : 0].join(','));
    });
    var blob = new Blob([lines.join('\n') + '\n'], { type: 'text/csv' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'token-radar-' + DATA.as_of + '.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000);
  }

  /* detail dialog */
  var dialog = el('dialog', { class: 'detail', 'aria-labelledby': 'd-title' });
  dialog.addEventListener('close', function () { state.selected = null; writeHash(); render(); });

  function splitStep(s) {
    var ci = s.indexOf(' Cost: ');
    var ti = s.indexOf('. Time: ');
    if (ci < 0 || ti < 0 || ti < ci) return { text: s, cost: '', time: '' };
    return { text: s.slice(0, ci), cost: s.slice(ci + 7, ti), time: s.slice(ti + 7).replace(/\.$/, '') };
  }

  function evidenceFor(r) {
    var out = [];
    out.push('TVL of ' + fmtUsdFull(r.tvl_usd) + ' is the traction base the FDV multiple multiplies.');
    if (r.change_7d !== null) out.push('TVL moved ' + fmtPct(r.change_7d) + ' over seven days, setting growth_factor to ' + r.growth_factor + '.');
    else out.push('No 7-day change is reported, so growth_factor stays at 1.');
    if (r.age_days !== null) out.push('Listed ' + fmtAge(r.age_days) + ' ago with no token on record; age_factor is ' + r.age_factor + '.');
    else out.push('No listing date is recorded, so the age factor defaults to 1.');
    out.push((r.chains && r.chains.length ? r.chains.length + ' chain' + (r.chains.length > 1 ? 's' : '') + ' (' + r.chains.slice(0, 3).join(', ') + ')' : 'No chains recorded') + ' gives chain_factor ' + r.chain_factor + '.');
    out.push('Category "' + (r.category || 'Other') + '" carries launch odds of ' + (r.launch_probability * 100).toFixed(0) + '% and an FDV multiple of ' + r.fdv_multiple + 'x.');
    out.push(r.on_watchlist ? 'The protocol is on the snapshot watchlist: TVL at or above the floor with no token recorded.' : 'The protocol is an early find below the watchlist floor, admitted by the candidate filter.');
    return out;
  }

  function risksFor(r) {
    var out = [];
    if (r.launch_probability < 0.3) out.push('Low launch odds for this category: most peers never issue a token, so the implied value is a tail case.');
    if (r.age_days !== null && r.age_days < 180) out.push('Very young protocol: little track record, and points programs can change or be cancelled.');
    if (r.change_7d !== null && r.change_7d < 0) out.push('TVL is shrinking week over week; mercenary capital may leave before any launch.');
    if (r.tvl_usd < DATA.floor_usd) out.push('Below the watchlist floor: thinner liquidity and less certain data than the covered set.');
    if (!r.chains || r.chains.length <= 1) out.push('Single-chain exposure concentrates the launch outcome on one ecosystem.');
    if (out.length === 0) out.push('Main risks are the model\'s own: implied value is not a price forecast, and issuance timing is unknown.');
    return out;
  }

  function openDetail(slug) {
    var r = DATA.rows.filter(function (x) { return x.slug === slug; })[0];
    if (!r) return;
    state.selected = slug;
    writeHash();
    dialog.textContent = '';
    var implied = fmtUsdFull(r.implied_value_usd);
    var base = fmtUsdFull(r.base_value_usd);
    dialog.appendChild(el('div', { class: 'detail-head' },
      el('div', null,
        el('span', { class: 'brand-name', text: 'Rank ' + r.rank + ' of ' + DATA.board_size + (r.on_watchlist ? ' \u00B7 watchlist' : ' \u00B7 early') }),
        el('h2', { id: 'd-title', text: r.name }),
        el('p', { class: 'sub', text: (r.category || 'Other') + ' \u00B7 ' + (r.chains && r.chains.length ? r.chains.join(', ') : 'unnamed chain') + ' \u00B7 listed ' + (r.listed_at || 'unknown') })
      ),
      el('button', { class: 'close', type: 'button', 'aria-label': 'Close details', text: '\u00D7', onclick: function () { dialog.close(); } })
    ));
    dialog.appendChild(el('div', null,
      el('div', { class: 'big-implied' }, el('span', { class: 'lbl', text: 'Implied value if the token launched today' }), implied),
      el('p', { class: 'sub-note', text: 'A model claim from the snapshot\'s own figures, not a price forecast and not a promise of issuance.' })
    ));
    dialog.appendChild(el('section', { class: 'dsec' },
      el('h3', { text: 'Value decomposition' }),
      el('div', { class: 'eq' },
        el('div', { class: 'row' }, el('span', { text: 'Value if launch (TVL \u00D7 FDV mult \u00D7 odds)' }), el('b', { text: base })),
        el('div', { class: 'row' }, el('span', { text: '  \u00D7 growth factor' }), el('b', { text: String(r.growth_factor) })),
        el('div', { class: 'row' }, el('span', { text: '  \u00D7 age factor' }), el('b', { text: String(r.age_factor) })),
        el('div', { class: 'row' }, el('span', { text: '  \u00D7 chain factor' }), el('b', { text: String(r.chain_factor) })),
        el('div', { class: 'row total' }, el('span', { text: 'Implied value' }), el('b', { text: implied }))
      ),
      el('div', { class: 'factor-grid', style: 'margin-top:10px' },
        el('div', { class: 'factor' }, el('div', { class: 'f-label', text: 'Launch probability' }), el('div', { class: 'f-value', text: (r.launch_probability * 100).toFixed(0) + '%' })),
        el('div', { class: 'factor' }, el('div', { class: 'f-label', text: 'FDV multiple' }), el('div', { class: 'f-value', text: r.fdv_multiple + 'x' })),
        el('div', { class: 'factor' }, el('div', { class: 'f-label', text: 'Confidence' }), el('div', { class: 'f-value', text: Math.round(r.confidence * 100) + '%' }), el('div', { class: 'confbar', 'aria-hidden': 'true' }, el('i', { style: 'width:' + Math.round(r.confidence * 100) + '%' })))
      )
    ));
    dialog.appendChild(el('section', { class: 'dsec' },
      el('h3', { text: 'Evidence' }),
      el('ul', { class: 'bullets' }, evidenceFor(r).map(function (t) { return el('li', { text: t }); }))
    ));
    dialog.appendChild(el('section', { class: 'dsec' },
      el('h3', { text: 'Risks' }),
      el('ul', { class: 'risks' }, risksFor(r).map(function (t) { return el('li', { text: t }); }))
    ));
    dialog.appendChild(el('section', { class: 'dsec' },
      el('h3', { text: 'Farm plan \u2014 eight steps' }),
      el('ol', { class: 'steps' }, (r.farm_steps || []).map(function (s) {
        var p = splitStep(s);
        return el('li', null, el('span', null, p.text, p.cost ? el('span', { class: 'cost', text: 'Cost: ' + p.cost + (p.time ? ' \u00B7 Time: ' + p.time : '') }) : null));
      }))
    ));
    if (typeof dialog.showModal === 'function') { if (!dialog.open) dialog.showModal(); }
    else dialog.setAttribute('open', '');
  }

  function render() {
    app.textContent = '';
    var shell = el('div', { class: 'shell' });
    shell.appendChild(header());
    shell.appendChild(kpis());
    var grid = el('div', { class: 'grid2' },
      el('div', null, controls(), state.tab === 'pre-token' ? boardTable() : liveTable()),
      categoryMix()
    );
    shell.appendChild(grid);
    shell.appendChild(methodPanel());
    shell.appendChild(el('footer', { text: 'Token Radar \u00B7 model ' + DATA.model_version + ' \u00B7 data from ' + (DATA.source || 'the sealed snapshot') + ' \u00B7 implied value is a model claim, not a forecast' }));
    app.appendChild(shell);
    app.setAttribute('aria-busy', 'false');
    if (!dialog.isConnected) app.appendChild(dialog);
    if (state.selected) openDetail(state.selected);
  }

  readHash();
  render();
  window.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && dialog.open) dialog.close();
  });
})();
