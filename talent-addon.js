(function () {
  var st = document.createElement('style');
  st.textContent = '.wrap{max-width:1620px!important}.main{grid-template-columns:200px 1fr 280px 310px!important}.r-skills{flex:0 0 auto!important}.r-tbox{display:flex;align-items:center;gap:4px;padding-left:8px;border-left:1px dashed #3f445e;margin-left:auto;overflow-x:auto}.r-tslot{width:54px;height:66px;background:#0c0b0a;border:1px solid #3f3b34;border-radius:5px;position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;overflow:hidden;cursor:pointer;flex-shrink:0;padding:2px}.r-tslot.filled{border-color:#fbbf24;background:#1a1814}.r-tslot img{width:38px;height:38px;border-radius:4px;object-fit:cover;display:block}.r-tslot .t-lbl{font-size:9px;font-weight:700;color:#e2e8f0;text-align:center;line-height:1.1;margin-top:2px;width:100%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.r-tslot .t-empty{font-size:9px;color:#475569;font-weight:700}.tbar{background:#1e202c;border:1px solid #33374d;border-radius:8px;padding:10px;min-height:438px;max-height:438px;overflow-y:auto;display:flex;flex-direction:column;gap:8px}.t-head{display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #2e3246;padding-bottom:7px}.t-title{font-size:13px;font-weight:700;color:#fbbf24}.t-clr{background:#14151f;color:#94a3b8;border:1px solid #2e3246;border-radius:4px;padding:2px 7px;font-size:11px;cursor:pointer}.t-gen{background:#14151f;border:1px solid #2e3246;border-radius:6px;padding:7px}.t-gen-lbl{font-size:11px;font-weight:700;color:#fbbf24;margin-bottom:5px}.t-list{display:flex;flex-direction:column;gap:5px}.t-chip{background:#1e202c;color:#cbd5e1;border:1px solid #3f445e;border-radius:5px;padding:5px 7px;font-size:12px;cursor:pointer;display:flex;align-items:center;gap:8px;text-align:left}.t-chip img{width:28px;height:28px;border-radius:4px;object-fit:cover;flex-shrink:0;background:#0c0b0a}.t-chip.picked{background:rgba(16,185,129,.2);border-color:#10b981;color:#34d399;font-weight:700}.t-desc{background:#12131a;border:1px solid #2e3246;border-radius:5px;padding:7px;font-size:11.5px;color:#cbd5e1;line-height:1.4;margin-top:auto}';
  document.head.appendChild(st);

  window.petTalentsState = [{}, {}, {}, {}, {}];
  try { var tl = new URL(location.href).searchParams.get('tl'); if (tl) { var p = JSON.parse(decodeURIComponent(escape(atob(tl)))); if (Array.isArray(p) && p.length === 5) window.petTalentsState = p; } } catch (e) {}
  function getNatureIcon(natureName) {
    var base = typeof CDN !== 'undefined' ? CDN : 'https://cloudfront.net';
    var im = window.READER_IMAGES || {};
    var map = window.NATURE_ICONS || im.natures || {};
    var code = map[natureName];
    if (code && typeof code === 'object' && code.src) return base + code.src;
    if (typeof code === 'string') {
      var k = code.toLowerCase();
      var entry = (im.cards && (im.cards[code] || im.cards[k] || im.cards[code.toUpperCase()])) ||
                  (im.skills && (im.skills[code] || im.skills[k])) ||
                  (im.natures && im.natures[code]);
      if (entry && entry.src) return base + entry.src;
      return base + 'assets/natures/' + k + '.png';
    }
    return '';
  }



  function getPetNatureGroups(pk) {
    if (!pk || !window.DATA || !window.DATA.pets || !Array.isArray(window.DATA.pets[pk])) return null;
    var list = window.DATA.pets[pk], groups = {};
    list.forEach(function (it) {
      if (!it || it.pos === 0 || it.pos_label === '外表' || !it.nature) return;
      var posKey = String(it.pos);
      if (!groups[posKey]) groups[posKey] = { label: it.pos_label || ('等位' + posKey), items: [] };
      if (!groups[posKey].items.some(function (x) { return x.nature === it.nature; })) {
        groups[posKey].items.push({
          nature: it.nature,
          desc: (it.desc || '').replace(/<[^>]+>/g, ''),
          icon: getNatureIcon(it.nature),
          prob: it.prob_label || ''
        });
      }
    });
    return Object.keys(groups).length ? groups : null;
  }

  function renderSlots() {
    document.querySelectorAll('#tabs .r-row').forEach(function (row, idx) {
      var pk = (typeof team !== 'undefined' && team[idx]) ? team[idx].p : '';
      var box = row.querySelector('.r-tbox') || row.appendChild(Object.assign(document.createElement('div'), { className: 'r-tbox' }));
      var groups = getPetNatureGroups(pk);
      var posKeys = groups ? Object.keys(groups).sort(function (a, b) { return Number(a) - Number(b); }) : [];
      var state = window.petTalentsState[idx] || {}, h = '';
      posKeys.forEach(function (posKey) {
        var it = state[posKey], posLbl = 'VT' + posKey;
        if (it) {
          var vn = tr(it.nature);
          h += '<div class="r-tslot filled" title="' + posLbl + ': ' + vn + ' (Bấm để gỡ)" onclick="event.stopPropagation();delete window.petTalentsState[' + idx + '][\'' + posKey + '\'];renderRightTalentPanel(true)">' +
            (it.icon ? '<img src="' + it.icon + '" onerror="this.style.display=\'none\'">' : '') +
            '<span class="t-lbl">' + vn + '</span></div>';
        } else h += '<div class="r-tslot" title="' + posLbl + '"><span class="t-empty">' + posLbl + '</span></div>';
      });
      if (box.innerHTML !== h) box.innerHTML = h;
    });
  }

  var lastPk = null, lastIdx = -1;
  window.renderRightTalentPanel = function (force) {
    renderSlots();
    var main = document.querySelector('#ws .main'); if (!main) return;
    var idx = typeof cur !== 'undefined' ? cur : 0, pk = (typeof team !== 'undefined' && team[idx]) ? team[idx].p : '';
    var tbar = main.querySelector('.tbar');
    if (!force && tbar && pk === lastPk && idx === lastIdx) return;
    lastPk = pk; lastIdx = idx;
    if (!tbar) tbar = main.appendChild(Object.assign(document.createElement('div'), { className: 'tbar' }));
    var groups = getPetNatureGroups(pk);
    if (!pk || !groups) { tbar.innerHTML = '<div class="t-head"><span class="t-title">🧬 Thiên tính (Vị trí ' + (idx + 1) + ')</span></div><div style="color:#64748b;font-size:12px;text-align:center;margin-top:40px">' + (pk ? 'Pet này chỉ có thiên tính Ngoại hình' : 'Chọn Linh Thú để xem Thiên tính') + '</div>'; return; }
    var state = window.petTalentsState[idx] || (window.petTalentsState[idx] = {}), cache = {};
    var posKeys = Object.keys(groups).sort(function (a, b) { return Number(a) - Number(b); });
    var h = '<div class="t-head"><span class="t-title">🧬 ' + tr(pk) + ' (' + Object.keys(state).length + '/' + posKeys.length + ')</span><button type="button" class="t-clr" onclick="window.petTalentsState[' + idx + ']={};renderRightTalentPanel(true)">Xóa</button></div>';
    posKeys.forEach(function (g) {
      var grp = groups[g];
      h += '<div class="t-gen"><div class="t-gen-lbl">' + tr(grp.label) + ' (Chọn 1)</div><div class="t-list">' + grp.items.map(function (it, i) {
        var kid = g + '_' + i; cache[kid] = { g: g, nature: it.nature, desc: it.desc, icon: it.icon };
        var pked = state[g] && state[g].nature === it.nature;
        return '<button type="button" class="t-chip' + (pked ? ' picked' : '') + '" data-tk="' + kid + '">' + (it.icon ? '<img src="' + it.icon + '" onerror="this.style.display=\'none\'">' : '') + '<span>' + (pked ? '✓ ' : '') + tr(it.nature) + '</span></button>';
      }).join('') + '</div></div>';
    });
    tbar.innerHTML = h + '<div class="t-desc" id="t-tip">Di chuột hoặc bấm chọn 1 thiên tính ở mỗi vị trí.</div>';
    tbar.querySelectorAll('.t-chip').forEach(function (b) {
      var inf = cache[b.getAttribute('data-tk')];
      b.onmouseenter = function () { var t = document.getElementById('t-tip'); if (t) t.innerHTML = '<b style="color:#fbbf24">' + tr(inf.nature) + '</b>' + (inf.desc ? '<div style="margin-top:4px">' + tr(inf.desc) + '</div>' : ''); };
      b.onclick = function () { var s = window.petTalentsState[idx]; if (s[inf.g] && s[inf.g].nature === inf.nature) delete s[inf.g]; else s[inf.g] = { nature: inf.nature, icon: inf.icon, desc: inf.desc }; renderRightTalentPanel(true); };
    });
  };

  var oldShare = window.share; window.share = function () { if (oldShare) oldShare(); setTimeout(function () { var u = new URL(location.href); u.searchParams.set('tl', btoa(unescape(encodeURIComponent(JSON.stringify(window.petTalentsState))))); history.replaceState({}, '', u); if (navigator.clipboard) navigator.clipboard.writeText(u.toString()); }, 50); };
  var oldReset = window.resetAll; window.resetAll = function () { window.petTalentsState = [{}, {}, {}, {}, {}]; if (oldReset) oldReset(); setTimeout(function () { renderRightTalentPanel(true); }, 50); };
  setInterval(function () { renderRightTalentPanel(false); }, 250);
})();