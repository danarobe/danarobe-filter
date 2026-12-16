/* 다나로브 상품 필터 (색상·가격)
 * 스킨 /_idio/inc/common.html 의 작은 로더(loader.html)가 필터 버튼을 누를 때 이 파일을 불러옴.
 * 조건을 고르면 원래 목록(ul.prdList)을 숨기고, data.json으로 같은 모양의 목록을 옆에 그림.
 * 상품 li는 카페24가 내려주는 원본 모양 그대로 만들고, 꾸미기는 스킨의 infoAC()·saleprc()와 상품명 태그 코드에 맡김.
 * 건드리지 않는 것: 정렬방식 막대, 보기 방식 3종, 원래 VIEW MORE·번호 페이지(필터를 지우면 그대로 돌아옴). */
(function () {
  'use strict';
  if (window.DNF) return;
  var BASE = ((document.currentScript || {}).src || '').replace(/[^/]*$/, '');
  var PRICES = [['3만원 미만', 0, 30000], ['3~5만원', 30000, 50000], ['5~7만원', 50000, 70000], ['7~10만원', 70000, 100000], ['10만원 이상', 100000, Infinity]];
  var PAGE = 12;            // 스킨 목록과 같은 12개씩
  var STALE = 3 * 864e5;    // 자료가 3일 넘게 안 바뀌었으면 필터를 끔
  var GIF = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

  var root = document.documentElement;
  var box = document.querySelector('.xans-product-listnormal');
  var bar = document.querySelector('.xans-product-normalmenu .function');
  var ul = box && box.querySelector('.prdList');
  if (!ul || !bar) return;
  var sel = bar.querySelector('select'), openBtn = bar.querySelector('.dnf-open'), cntEl = bar.querySelector('.prdCount strong');
  var cate = (bar.innerHTML.match(/cate_no=(\d+)/) || location.search.match(/cate_no=(\d+)/) || location.pathname.match(/\/category\/[^/]+\/(\d+)/) || [])[1];
  var sort = (location.search.match(/sort_method=(\d+)/) || [])[1];
  var KEY = 'dnf:' + cate, cnt0 = cntEl ? cntEl.textContent : '';
  var st = { col: [], pr: [], n: PAGE, page: 1 };
  var data, list = [], mine, more, pager, sheet, picked;

  var pc = function () { return !matchMedia('(max-width:840px)').matches; };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var won = function (n) { return n.toLocaleString('ko-KR') + '원'; };
  var store = function (k, v) { try { v === null ? sessionStorage.removeItem(k) : sessionStorage.setItem(k, v); } catch (e) {} };
  var on = function () { return st.col.length + st.pr.length; };

  function ok(p, col, pr) {
    return (!pr.length || pr.some(function (k) { return p.p >= PRICES[k][1] && p.p < PRICES[k][2]; })) &&
           (!col.length || p.c.some(function (k) { return col.indexOf(k) >= 0; }));
  }
  function inCate() { return data.cats[cate].map(function (i) { return data.products[i]; }); }
  function compute() {
    var a = inCate().filter(function (p) { return ok(p, st.col, st.pr); });
    // 주소의 정렬방식을 그대로 따름: 5 신상품, 3 낮은가격, 4 높은가격, 7 사용후기. 없으면 분류 진열 순서
    // ponytail: 신상품순은 상품 번호가 큰 순서로 대신함(등록일과 거의 같음). 어긋나면 build.py에서 등록일을 담을 것
    var by = { 5: function (x, y) { return y.n - x.n; }, 3: function (x, y) { return x.p - y.p; }, 4: function (x, y) { return y.p - x.p; }, 7: function (x, y) { return y.r - x.r; } }[sort];
    return by ? a.sort(by) : a;
  }

  // 카페24 목록 원본과 같은 모양. 찜 버튼과 MD CHOICE·NEW 배지는 넣지 않음(2026-12-16 결정), 품절 표시는 넣음
  function li(p) {
    var href = '/product/detail.html?product_no=' + p.n + '&cate_no=' + cate + '&display_group=1', sale = p.o > p.p;
    var T = function (t) { return '<strong class="title displaynone"><span>' + t + '</span></strong>'; };
    return '<li class="prd-item xans-record-"><a href="' + href + '" class="link"></a>' +
      '<div class="thumbnail"><div class="prdImg"><a href="' + href + '">' +
      (p.s ? '<picture><source media="(hover: none)" srcset="' + GIF + '"><img src="' + esc(p.s) + '" class="tmbover mov03" loading="lazy"></picture>' : '') +
      '<img src="' + esc(p.m) + '" alt="' + esc(p.t) + '" loading="lazy"></a></div></div>' +
      '<div class="description"><div class="desc_wrapper"><div class="name"><a href="' + href + '"><span style="font-size:12px;color:#000000;">' + esc(p.t) + '</span></a></div>' +
      '<ul class="xans-element- xans-product xans-product-listitem spec">' +
      (p.d ? '<li class=" xans-record-">' + T('상품요약정보') + '<span style="font-size:12px;color:#2200fc;">' + esc(p.d) + '</span></li>' : '') +
      '<li class=" xans-record-">' + T('판매가') + '<span style="font-size:11px;color:#9e9e9e;' + (sale ? 'text-decoration:line-through;' : '') + '">' + won(p.o) + '</span></li>' +
      (sale ? '<li class=" xans-record-">' + T('할인판매가') + '<span style="font-size:11px;color:#9e9e9e;">' + won(p.p) + '</span></li>' : '') +
      '</ul>' + (p.x ? '<div class="icon"><img src="//img.echosting.cafe24.com/design/skin/admin/ko_KR/ico_product_soldout.gif" class="icon_img" alt="품절"></div>' : '') +
      '</div></div></li>';
  }
  function skin() { try { window.infoAC(); window.saleprc(); } catch (e) {} }

  function build() {
    var css = document.createElement('style');
    css.textContent =
      'html.dnf-on .xans-product-listnormal>.prdList:not(.dnf-list),html.dnf-on .view-more:not(.dnf-more),html.dnf-on .xans-product-normalpaging:not(.dnf-paging){display:none!important}' +
      'html:not(.dnf-on) .dnf-list,html:not(.dnf-on) .dnf-more,html:not(.dnf-on) .dnf-paging,.dnf-more[hidden],.dnf-paging[hidden]{display:none!important}' +
      '@media (max-width:840px){.dnf-paging{display:none!important}}' +
      '.lb-bar{scroll-margin-top:96px}' +   // 번호 페이지를 넘길 때 막대가 고정 머리글 밑으로 숨지 않게
      '.dnf-list>.dnf-empty{width:100%!important;margin:0!important;padding:56px 0!important;text-align:center;font-size:13px;color:#a39a91}' +
      '.dnf-picked{display:flex;flex-wrap:wrap;gap:6px;padding-top:12px}.dnf-picked:empty{display:none}' +
      '.dnf-picked button,.dnf-sheet button{font-family:inherit;letter-spacing:inherit;line-height:1.5;border-radius:0;cursor:pointer;-webkit-appearance:none;appearance:none}' +
      '.dnf-picked button{border:1px solid #eeeae5;background:none;color:#605043;padding:5px 9px;font-size:12px}' +
      '.dnf-picked button.dnf-clear{border:0;color:#a39a91;text-decoration:underline;padding-left:4px}' +
      // 폰: 화면 아래에서 올라오는 판
      '.dnf-sheet{margin:auto auto 0;width:100%;max-width:840px;max-height:86%;border:0;padding:0;border-radius:14px 14px 0 0;color:#1a1a1a;background:#fff;text-align:left;line-height:1.5}' +
      '.dnf-sheet:not([open]){display:none}.dnf-sheet[open]{display:flex;flex-direction:column}.dnf-sheet::backdrop{background:rgba(0,0,0,.42)}' +
      '.dnf-head{display:flex;align-items:center;justify-content:space-between;padding:18px 18px 14px;border-bottom:1px solid #eeeae5}' +
      '.dnf-head strong{font-size:15px;font-weight:500}.dnf-head button{border:0;background:none;font-size:12.5px;color:#a39a91;padding:6px}' +
      '.dnf-body{overflow-y:auto;padding:4px 18px 20px}.dnf-body h3{font-size:13px;font-weight:500;margin:20px 0 12px;color:#605043}' +
      '.dnf-opts{display:flex;flex-wrap:wrap;gap:8px}' +
      '.dnf-opt{display:flex;align-items:center;gap:7px;border:1px solid #eeeae5;background:#fff;color:#1a1a1a;padding:8px 12px;font-size:13px}' +
      '.dnf-opt i{display:inline-block;width:14px;height:14px;border-radius:50%;border:1px solid rgba(0,0,0,.14)}.dnf-opt small{font-size:11px;color:#a39a91}' +
      '.dnf-opt[aria-pressed=true]{border-color:#605043;background:#605043;color:#fff}.dnf-opt[aria-pressed=true] small{color:rgba(255,255,255,.75)}.dnf-opt[aria-pressed=true] i{border-color:#fff}' +
      '.dnf-opt.dnf-zero{opacity:.38}' +
      '.dnf-foot{display:flex;gap:8px;padding:12px 18px calc(12px + env(safe-area-inset-bottom,0px));border-top:1px solid #eeeae5}' +
      '.dnf-foot button{flex:1;padding:15px 0;border:1px solid #605043;background:#fff;color:#605043;font-size:13px}.dnf-foot .dnf-go{flex:2;background:#605043;color:#fff;font-weight:500}' +
      '@media (prefers-reduced-motion:no-preference){.dnf-sheet[open]:not(.dnf-inline){animation:dnf-up .22s ease-out}@keyframes dnf-up{from{transform:translateY(24px)}}}' +
      // PC(와 dialog가 없는 옛 브라우저): 막대 바로 아래에 펼쳐지는 판
      '.dnf-sheet.dnf-inline{position:static;max-width:none;max-height:none;margin:0;border-radius:0;border-bottom:1px solid #eeeae5}' +
      '.dnf-inline .dnf-head{display:none}.dnf-inline .dnf-body{display:grid;grid-template-columns:64px minmax(0,1fr);gap:14px 0;align-items:center;padding:22px 0 8px;overflow:visible}.dnf-inline .dnf-body h3{margin:0}' +
      '.dnf-inline .dnf-foot{border:0;justify-content:flex-end;gap:18px;padding:6px 0 18px}' +
      '.dnf-inline .dnf-foot button{flex:none;border:0;background:none;padding:6px 0;font-size:12.5px;font-weight:400;color:#a39a91;text-decoration:underline;text-underline-offset:3px}';
    document.head.appendChild(css);

    sheet = document.createElement('dialog');
    sheet.className = 'dnf-sheet';
    sheet.setAttribute('aria-label', '상품 필터');
    sheet.innerHTML = '<div class="dnf-head"><strong>필터</strong><button type="button" data-dnf="close">닫기</button></div>' +
      '<div class="dnf-body"><h3>색상</h3><div class="dnf-opts" data-g="col"></div><h3>가격</h3><div class="dnf-opts" data-g="pr"></div></div>' +
      '<div class="dnf-foot"><button type="button" data-dnf="reset">초기화</button><button type="button" class="dnf-go" data-dnf="close"></button></div>';
    picked = document.createElement('div');
    picked.className = 'dnf-picked';
    box.parentNode.insertBefore(sheet, box);
    box.parentNode.insertBefore(picked, box);

    mine = document.createElement('ul');
    mine.className = ul.className + ' dnf-list';
    ul.parentNode.insertBefore(mine, ul.nextSibling);
    more = document.createElement('button');
    more.type = 'button';
    more.className = 'view-more dnf-more';
    pager = document.createElement('div');
    pager.className = 'ec-base-paginate typeList dnf-paging';
    box.appendChild(more);
    box.appendChild(pager);

    document.addEventListener('click', function (e) {
      var t = e.target.closest ? e.target.closest('[data-dnf],.dnf-opt,.dnf-more,.dnf-paging a,.dnf-picked button') : null;
      if (!t) { if (e.target === sheet) close(); return; }   // 판 바깥(어두운 부분)을 누르면 닫힘
      if (t === more) { st.n += PAGE; draw(true); return; }
      if (pager.contains(t)) { e.preventDefault(); if (t.dataset.p) { st.page = +t.dataset.p; draw(); bar.scrollIntoView(); } return; }
      if (t.dataset.dnf === 'close') return close();
      if (t.dataset.dnf === 'reset') { st.col = []; st.pr = []; }
      else { var a = st[t.dataset.g], v = +t.dataset.v, i = a.indexOf(v); i < 0 ? a.push(v) : a.splice(i, 1); }
      st.n = PAGE; st.page = 1; draw();
    });
    // 정렬방식을 바꾸면 화면이 새로 열림 → 고른 조건을 다음 화면으로 넘김
    if (sel) sel.addEventListener('change', function () { if (on()) { st.n = PAGE; st.page = 1; save(); store('dnf:keep', cate); } }, true);
    window.addEventListener('pagehide', function () {
      if (!on()) return;
      var s = save(), l = mine.children;
      for (var i = 0; i < l.length; i++) { var r = l[i].getBoundingClientRect(); if (r.bottom > 0) { s.i = i; s.off = r.top; break; } }
      store(KEY, JSON.stringify(s));
      store('dnrbMore:' + location.pathname + location.search, null);   // 원래 목록의 위치 복원이 같이 돌지 않게 함
    });
    window.addEventListener('resize', function () { if (sheet.hasAttribute('open')) close(); if (on()) draw(); });
  }

  function save() {
    var s = { col: st.col, pr: st.pr, n: st.n, page: st.page };
    store(KEY, on() ? JSON.stringify(s) : null);
    return s;
  }

  // append=true 는 폰 VIEW MORE: 이미 그린 상품은 두고 다음 12개만 붙임
  function draw(append) {
    var n = on();
    root.classList.toggle('dnf-on', !!n);
    if (openBtn) openBtn.querySelector('span').innerHTML = n ? '필터 <b>' + n + '</b>' : '필터';
    list = n ? compute() : [];
    if (cntEl) cntEl.textContent = n ? list.length : cnt0;

    if (n) {
      var wide = pc(), view = wide ? list.slice((st.page - 1) * PAGE, st.page * PAGE) : list.slice(0, st.n);
      var have = append ? mine.children.length : 0;
      var html = view.slice(have).map(li).join('');
      if (append) mine.insertAdjacentHTML('beforeend', html);
      else mine.innerHTML = view.length ? html : '<li class="dnf-empty">조건에 맞는 상품이 없어요. 조건을 하나 빼 보세요.</li>';
      skin();
      var shown = Math.min(st.n, list.length), pages = Math.ceil(list.length / PAGE);
      more.hidden = shown >= list.length;
      more.innerHTML = 'VIEW MORE<span>(' + shown + '/' + list.length + ')</span>';
      pager.hidden = pages < 2;
      if (pages > 1) {
        var g = Math.floor((st.page - 1) / 5) * 5 + 1, A = function (p, cls, txt) { return '<a href="#none"' + (p ? ' data-p="' + p + '"' : '') + (cls ? ' class="' + cls + '"' : '') + '>' + txt + '</a>'; }, nums = '';
        for (var p = g; p < g + 5 && p <= pages; p++) nums += '<li class="xans-record-">' + A(p, p === st.page ? 'this' : 'other', p) + '</li>';
        pager.innerHTML = A(st.page > 1 ? 1 : 0, 'first', '첫 페이지') + A(st.page > 1 ? st.page - 1 : 0, '', '이전 페이지') + '<ol>' + nums + '</ol>' +
          A(st.page < pages ? st.page + 1 : 0, '', '다음 페이지') + A(st.page < pages ? pages : 0, 'last', '마지막 페이지');
      }
    } else mine.innerHTML = '';

    // 선택 판: 조건마다 "이것만 골랐을 때 남는 상품 수"
    var all = inCate();
    var chip = function (g, v, label, sw) {
      var c = all.filter(function (p) { return g === 'col' ? ok(p, [v], st.pr) : ok(p, st.col, [v]); }).length;
      return '<button type="button" class="dnf-opt' + (c ? '' : ' dnf-zero') + '" aria-pressed="' + (st[g].indexOf(v) >= 0) + '" data-g="' + g + '" data-v="' + v + '">' +
        (sw ? '<i style="background:' + sw + '"></i>' : '') + label + ' <small>' + c + '</small></button>';
    };
    sheet.querySelector('[data-g=col]').innerHTML = data.colors.map(function (c, i) { return chip('col', i, c[0], c[1]); }).join('');
    sheet.querySelector('[data-g=pr]').innerHTML = PRICES.map(function (r, i) { return chip('pr', i, r[0]); }).join('');
    sheet.querySelector('.dnf-go').textContent = sheet.classList.contains('dnf-inline') ? '닫기' : (n ? list.length : all.length) + '개 상품 보기';
    var tag = function (g, v, label) { return '<button type="button" class="dnf-opt-x" data-dnf="x" data-g="' + g + '" data-v="' + v + '">' + label + ' ×</button>'; };
    picked.innerHTML = st.col.map(function (v) { return tag('col', v, data.colors[v][0]); }).join('') + st.pr.map(function (v) { return tag('pr', v, PRICES[v][0]); }).join('') +
      (n ? '<button type="button" class="dnf-clear" data-dnf="reset">모두 지우기</button>' : '');
    save();
  }

  function close() { sheet.close && sheet.open ? sheet.close() : sheet.removeAttribute('open'); }
  function open() {
    if (sheet.hasAttribute('open')) return close();
    var inline = pc() || !sheet.showModal;   // PC와 dialog가 없는 옛 브라우저는 막대 아래에 펼침
    sheet.classList.toggle('dnf-inline', inline);
    draw();
    inline ? sheet.setAttribute('open', '') : sheet.showModal();
  }

  // 상품을 보고 뒤로 왔거나, 정렬방식을 바꿔 새로 열린 화면이면 고른 조건을 되살림. 그냥 새로 들어온 화면이면 지움
  function restore() {
    var s = null, keep = false, nav = performance.getEntriesByType && performance.getEntriesByType('navigation')[0];
    try { s = JSON.parse(sessionStorage.getItem(KEY)); keep = sessionStorage.getItem('dnf:keep') === cate; } catch (e) {}
    store('dnf:keep', null);
    var back = nav ? nav.type === 'back_forward' || nav.type === 'reload' : false;
    if (!s || !(back || keep)) return store(KEY, null);
    var len = data.colors.length;
    st.col = (s.col || []).filter(function (v) { return v >= 0 && v < len; });
    st.pr = (s.pr || []).filter(function (v) { return v >= 0 && v < PRICES.length; });
    st.n = s.n || PAGE; st.page = s.page || 1;
    if (!on()) return;
    draw();
    if (!back || s.i == null) return;
    var stop = false, place = function () { var el = mine.children[s.i]; if (!stop && el) window.scrollTo(0, window.pageYOffset + el.getBoundingClientRect().top - s.off); };
    place();
    ['touchstart', 'wheel', 'keydown', 'mousedown'].forEach(function (ev) { window.addEventListener(ev, function () { stop = true; }, { passive: true }); });
    [300, 900, 2000].forEach(function (t) { setTimeout(place, t); });
  }

  window.DNF = {
    open: function () { open(); },
    ready: fetch(BASE + 'data.json').then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (d) {
      if (!(Date.now() - Date.parse(d.built) < STALE) || !d.cats[cate]) throw 0;   // 오래된 자료거나 이 분류가 자료에 없으면 필터를 끔
      data = d; build(); restore();
    })
  };
})();
