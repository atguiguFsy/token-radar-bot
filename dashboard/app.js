// Token Launch Radar dashboard: renders window.RADAR (written by main.ts as data.js).
// No fetch, no network, no framework. All state lives in this file's own variables.
(function () {
  'use strict';
  var R = window.RADAR;
  if (!R || !Array.isArray(R.rows)) {
    document.body.insertAdjacentHTML('beforeend', '<p style="padding:20px">No radar data found.</p>');
    return;
  }

  var $ = function (id) { return document.getElementById(id); };
  var rowsEl = $('rows');
  var detailEl = $('detail');
  var selectedSlug = null;

  function money(n) {
    if (n === null || n === undefined) return '—';
    if (n >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
    if (n >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M';
    if (n >= 1e3) return '$' + (n / 1e3).toFixed(1) + 'K';
    return '$' + Math.round(n);
  }
  function pct(n) {
    if (n === null || n === undefined) return '—';
    var s = (n > 0 ? '+' : '') + n.toFixed(1) + '%';
    return s;
  }
  function pctClass(n) {
    if (n === null || n === undefined) return '';
    return n > 0 ? 'up' : n < 0 ? 'down' : '';
  }
  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }
  function ageText(r) {
    if (r.age_days === null || r.age_days === undefined) return '—';
    if (r.age_days < 365) return r.age_days + 'd';
    return (r.age_days / 365).toFixed(1) + 'y';
  }

  // Header chips: snapshot date, counts, model version.
  $('chips').innerHTML =
    '<span class="chip">Snapshot <b>' + esc(R.as_of) + '</b></span>' +
    '<span class="chip">Watchlist <b>' + R.watchlist_size + '</b></span>' +
    '<span class="chip">Board <b>' + R.board_size + ' rows</b></span>' +
    '<span class="chip">Early finds <b>' + R.early_size + '</b></span>' +
    '<span class="chip">Model <b>' + esc(R.model_version) + '</b></span>';

  // Filter options, built from the data itself.
  var cats = {};
  var chains = {};
  R.rows.forEach(function (r) {
    if (r.category) cats[r.category] = true;
    r.chains.forEach(function (c) { chains[c] = true; });
  });
  Object.keys(cats).sort().forEach(function (c) {
    $('cat').insertAdjacentHTML('beforeend', '<option>' + esc(c) + '</option>');
  });
  Object.keys(chains).sort().forEach(function (c) {
    $('chain').insertAdjacentHTML('beforeend', '<option>' + esc(c) + '</option>');
  });

  var sortKey = 'rank';
  var sortDir = 1;

  function filtered() {
    var q = $('q').value.trim().toLowerCase();
    var cat = $('cat').value;
    var chain = $('chain').value;
    var list = $('list').value;
    return R.rows.filter(function (r) {
      if (q && r.name.toLowerCase().indexOf(q) < 0 && r.slug.toLowerCase().indexOf(q) < 0) return false;
      if (cat && r.category !== cat) return false;
      if (chain && r.chains.indexOf(chain) < 0) return false;
      if (list === 'watchlist' && !r.on_watchlist) return false;
      if (list === 'early' && r.on_watchlist) return false;
      return true;
    });
  }

  function compare(a, b) {
    var v = 0;
    if (sortKey === 'rank') v = a.rank - b.rank;
    else if (sortKey === 'name') v = a.name < b.name ? -1 : a.name > b.name ? 1 : 0;
    else if (sortKey === 'category') v = (a.category || '') < (b.category || '') ? -1 : 1;
    else if (sortKey === 'tvl') v = a.tvl_usd - b.tvl_usd;
    else if (sortKey === 'growth') v = (a.change_7d || 0) - (b.change_7d || 0);
    else if (sortKey === 'age') v = (a.age_days || 0) - (b.age_days || 0);
    else if (sortKey === 'value') v = a.implied_value_usd - b.implied_value_usd;
    return v * sortDir;
  }

  function render() {
    var list = filtered().sort(compare);
    $('count').textContent = list.length + ' of ' + R.rows.length + ' rows';
    var html = '';
    list.forEach(function (r) {
      html += '<tr data-slug="' + esc(r.slug) + '"' + (r.slug === selectedSlug ? ' class="selected"' : '') + '>' +
        '<td class="num">' + r.rank + '</td>' +
        '<td><strong>' + esc(r.name) + '</strong><br><span style="color:var(--muted);font-size:12px">' + esc(r.slug) + '</span></td>' +
        '<td>' + esc(r.category || '—') + '</td>' +
        '<td>' + esc(r.chains.slice(0, 2).join(', ') || '—') + '</td>' +
        '<td class="num">' + money(r.tvl_usd) + '</td>' +
        '<td class="num ' + pctClass(r.change_7d) + '">' + pct(r.change_7d) + '</td>' +
        '<td class="num">' + ageText(r) + '</td>' +
        '<td class="num"><strong>' + money(r.implied_value_usd) + '</strong></td>' +
        '<td>' + (r.on_watchlist ? '<span class="tag watch">Watchlist</span>' : '<span class="tag">Early</span>') + '</td>' +
        '</tr>';
    });
    rowsEl.innerHTML = html || '<tr><td colspan="9">No rows match these filters.</td></tr>';
  }

  function showDetail(slug) {
    var r = null;
    for (var i = 0; i < R.rows.length; i++) if (R.rows[i].slug === slug) { r = R.rows[i]; break; }
    if (!r) return;
    selectedSlug = slug;
    var base = Math.round(r.tvl_usd * R.model.base_multiple);
    var growthPct = Math.min(R.model.growth_cap, Math.max(R.model.growth_floor, r.change_7d || 0));
    $('d-name').textContent = '#' + r.rank + ' ' + r.name;
    $('d-meta').textContent = (r.category || 'Uncategorised') + ' · ' + (r.chains.join(', ') || 'no chain listed') +
      ' · listed ' + (r.listed_at || 'date unknown') + ' · ' + (r.on_watchlist ? 'on the watchlist' : 'early find below the floor');
    $('d-stats').innerHTML =
      '<div><dt>Implied value</dt><dd>' + money(r.implied_value_usd) + '</dd></div>' +
      '<div><dt>TVL</dt><dd>' + money(r.tvl_usd) + '</dd></div>' +
      '<div><dt>7-day change</dt><dd class="' + pctClass(r.change_7d) + '">' + pct(r.change_7d) + '</dd></div>' +
      '<div><dt>Age, no token</dt><dd>' + ageText(r) + '</dd></div>' +
      '<div><dt>Token recorded</dt><dd>None</dd></div>';
    $('d-model').innerHTML =
      '<li>Base: TVL ' + money(r.tvl_usd) + ' &times; ' + R.model.base_multiple + ' = <strong>' + money(base) + '</strong>.</li>' +
      '<li>Growth: 7-day change ' + pct(r.change_7d) + ' clamped to ' + growthPct.toFixed(1) + '%, multiplier <strong>' + r.growth_multiplier.toFixed(2) + '</strong>.</li>' +
      '<li>Maturity: ' + (r.age_days === null ? 'age unknown, 240 days assumed' : r.age_days + ' days listed') + ', multiplier <strong>' + r.maturity_multiplier.toFixed(2) + '</strong>.</li>' +
      '<li>Implied value: ' + money(base) + ' &times; ' + r.growth_multiplier.toFixed(2) + ' &times; ' + r.maturity_multiplier.toFixed(2) +
      ' = <strong>' + money(r.implied_value_usd) + '</strong>. Rank ' + r.rank + ' of ' + R.rows.length + '.</li>';
    var farm = '';
    (r.farm_steps || []).forEach(function (s) { farm += '<li>' + esc(s) + '</li>'; });
    $('d-farm').innerHTML = farm;
    detailEl.hidden = false;
    render();
    detailEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  rowsEl.addEventListener('click', function (e) {
    var tr = e.target.closest('tr[data-slug]');
    if (tr) showDetail(tr.getAttribute('data-slug'));
  });
  $('d-close').addEventListener('click', function () {
    detailEl.hidden = true;
    selectedSlug = null;
    render();
  });
  ['q', 'cat', 'chain', 'list'].forEach(function (id) {
    $(id).addEventListener('input', render);
    $(id).addEventListener('change', render);
  });
  $('sort').addEventListener('change', function () {
    sortKey = this.value === 'rank' ? 'rank' : this.value;
    sortDir = (sortKey === 'tvl' || sortKey === 'growth' || sortKey === 'value') ? -1 : 1;
    if (sortKey === 'rank') sortDir = 1;
    render();
  });
  document.querySelectorAll('#board th[data-sort]').forEach(function (th) {
    th.addEventListener('click', function () {
      var key = th.getAttribute('data-sort');
      if (sortKey === key) sortDir = -sortDir;
      else {
        sortKey = key;
        sortDir = (key === 'tvl' || key === 'growth' || key === 'value') ? -1 : 1;
      }
      if (sortKey === 'rank') sortDir = 1;
      $('sort').value = sortKey === 'category' ? 'rank' : sortKey;
      render();
    });
  });

  // Live view: market caps, never implied values.
  var liveHtml = '';
  R.live.forEach(function (p) {
    liveHtml += '<tr><td><strong>' + esc(p.name) + '</strong></td>' +
      '<td>' + esc(p.category || '—') + '</td>' +
      '<td>' + esc(p.chains.slice(0, 2).join(', ') || '—') + '</td>' +
      '<td class="num">' + money(p.tvl_usd) + '</td>' +
      '<td class="num">' + money(p.mcap_usd) + '</td>' +
      '<td class="num ' + pctClass(p.change_7d) + '">' + pct(p.change_7d) + '</td></tr>';
  });
  $('live-rows').innerHTML = liveHtml;

  $('source').textContent = 'Data: snapshot of ' + R.as_of + ', floor ' + money(R.floor_usd) +
    ' — ' + R.source + '.';
  render();
})();
