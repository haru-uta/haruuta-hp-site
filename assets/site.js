// はるうた HP 共通の動き（メニュー開閉・番号コピー・連携機関一覧の読み込み）
(function () {
  var setPhoneMessage = function (el, before, after) {
    el.textContent = '';
    el.appendChild(document.createTextNode(before));
    var a = document.createElement('a'); a.href = 'tel:0924106392'; a.textContent = '092-410-6392'; el.appendChild(a);
    el.appendChild(document.createTextNode(after));
  };
  var btn = document.querySelector('.menu-btn'), nav = document.getElementById('nav');
  if (btn && nav) {
    // 閉じる。Esc のときだけボタンへ戻す（外側を押したときは、押した先の入力欄などからフォーカスを奪わない）
    var closeMenu = function (back) {
      nav.classList.remove('open');
      btn.setAttribute('aria-expanded', 'false');
      if (back) btn.focus();
    };
    btn.addEventListener('click', function () {
      var open = nav.classList.toggle('open');
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      if (open) {
        var first = nav.querySelector('a');
        if (first) first.focus();
      } else btn.focus();
    });
    // Esc キーでメニューを閉じて、ボタンに戻る（キーボードで使う方のため）
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && nav.classList.contains('open')) closeMenu(true);
    });
    document.addEventListener('click', function (e) {
      if (nav.classList.contains('open') && !nav.contains(e.target) && !btn.contains(e.target)) closeMenu(false);
    });
    nav.addEventListener('keydown', function (e) {
      if (e.key !== 'Tab' || !nav.classList.contains('open')) return;
      var focusables = Array.prototype.slice.call(nav.querySelectorAll('a,button,input,select,textarea,[tabindex]')).filter(function (x) { return !x.disabled && x.tabIndex >= 0 && !x.hidden; });
      if (!focusables.length) return;
      if ((!e.shiftKey && e.target === focusables[focusables.length - 1]) || (e.shiftKey && e.target === focusables[0])) closeMenu(false);
    });
    nav.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('a')) { nav.classList.remove('open'); btn.setAttribute('aria-expanded', 'false'); } });
  }
  // スマホ下の固定の帯: 冒頭の案内が見えている間は隠す。帯は site.js の読み込みより後ろにあるので、ページを読み終えてから探す
  var setupCta = function () {
    var mCta = document.querySelector('.m-cta'), heroBtns = document.querySelector('.hero .btns'), pageHead = document.querySelector('.ct-hero, .page-head');
    var ctaTarget = heroBtns || pageHead;
    if (mCta && ctaTarget && window.IntersectionObserver) {
      var ctaObserver = new IntersectionObserver(function (entries) {
        var hidden = entries[0] && entries[0].isIntersecting;
        mCta.classList.toggle('is-hidden', hidden);
        mCta.setAttribute('aria-hidden', hidden ? 'true' : 'false');
        mCta.inert = hidden;
      }, { threshold: 0 });
      ctaObserver.observe(ctaTarget);
    }
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', setupCta); else setupCta();
  document.querySelectorAll('.copy[data-copy]').forEach(function (b) {
    b.addEventListener('click', function () {
      var t = b.getAttribute('data-copy'), label = b.textContent;
      var done = function () { b.textContent = 'コピーしました'; setTimeout(function () { b.textContent = label; }, 1600); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(done, function () { window.prompt('番号', t); });
      else window.prompt('番号', t);
    });
  });

  // トップの紹介動画（ある時だけ）。動きを減らす設定・データ節約モードの人には流さず、絵のまま。
  var hv = document.querySelector('.hero-video');
  if (hv) {
    var frame = hv.parentNode, playBtn = frame.querySelector('.hv-play'), soundBtn = frame.querySelector('.hv-sound');
    var still = (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) || (navigator.connection && navigator.connection.saveData);
    if (still) { frame.classList.add('hv-still'); hv.removeAttribute('autoplay'); hv.preload = 'none'; }
    else {
      var setPlay = function (playing) { playBtn.textContent = playing ? '一時停止' : (hv.ended ? 'もう一度見る' : '再生'); };
      hv.addEventListener('play', function () { setPlay(true); });
      hv.addEventListener('pause', function () { setPlay(false); });
      hv.addEventListener('ended', function () { setPlay(false); });
      hv.addEventListener('error', function () { frame.classList.add('hv-still'); }, true);
      playBtn.addEventListener('click', function () { if (hv.paused) { if (hv.ended) hv.currentTime = 0; hv.play(); } else hv.pause(); });
      soundBtn.addEventListener('click', function () {
        hv.muted = !hv.muted; soundBtn.textContent = hv.muted ? '音を出す' : '音を消す'; soundBtn.setAttribute('aria-pressed', hv.muted ? 'false' : 'true');
        if (!hv.muted && hv.paused) { if (hv.ended) hv.currentTime = 0; hv.play(); }
      });
      var p = hv.play(); if (p && p.catch) p.catch(function () { setPlay(false); });
    }
  }

  // お問い合わせ（contact.html だけ）。GAS の doPost へ送り、メールで届く。
  var cf = document.getElementById('contact-form');
  if (cf) {
    var ticket = '', SRC = cf.getAttribute('data-src');
    var newId = function () { return (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : String(Date.now()) + '-' + Math.random().toString(36).slice(2, 12); };
    var requestId = newId();
    var fetchWithTimeout = function (url, opts, ms) {
      if (typeof window.AbortController !== 'function') return fetch(url, opts);
      var controller = new window.AbortController(), timer = setTimeout(function () { controller.abort(); }, ms), next = {};
      Object.keys(opts || {}).forEach(function (k) { next[k] = opts[k]; });
      next.signal = controller.signal;
      return fetch(url, next).then(function (r) { clearTimeout(timer); return r; }, function (e) { clearTimeout(timer); throw e; });
    };
    var stopForm = function (message) {
      cf.hidden = true;
      var note = document.querySelector('.form-phone-note');
      if (!note) return;
      // 電話番号は押せるリンクのまま残す（猪八戒 12/16）
      var parts = String(message || '').split('092-410-6392');
      if (parts.length === 2) setPhoneMessage(note, parts[0], parts[1]);
      else setPhoneMessage(note, String(message || '') + ' お電話（', '）でご連絡ください。');
    };
    var getTicket = function () { return fetchWithTimeout(SRC + '?type=form', { cache: 'no-store' }, 15000).then(function (r) { return r.json(); }).then(function (x) { if (x && x.stopped) { stopForm(x.message || 'ただいまフォームでの受付を止めています。'); return; } if (x && x.ok) ticket = x.ticket; }).catch(function () {}); };
    getTicket();
    var errBox = document.getElementById('c-error'), sub = document.getElementById('c-submit');
    var msgEl = document.getElementById('c-msg'), countEl = document.getElementById('c-count'), leftEl = document.getElementById('c-left');
    var exBox = document.getElementById('c-ex'), exChips = document.getElementById('c-ex-chips');
    var picked = function (n) { var x = cf.querySelector('input[name=' + n + ']:checked'); return x ? x.value : ''; };
    var fieldError = function (el, msg, show) {
      if (!el) return;
      var key = el.id || ('c-' + el.name);
      var id = key + '-error', anchor = el;
      if (el.type === 'radio') anchor = el.closest('.who-grid, .f-chips') || el;
      else if (el.type === 'checkbox') anchor = el.closest('.f-agree') || el;
      var err = document.getElementById(id);
      if (!err) { err = document.createElement('span'); err.className = 'field-error'; err.id = id; anchor.parentNode.insertBefore(err, anchor.nextSibling); }
      err.textContent = msg || '';
      err.hidden = !show;
      var described = (el.getAttribute('aria-describedby') || '').split(/\s+/).filter(function (x) { return x && x !== id; });
      if (described.indexOf(id) < 0) described.push(id);
      el.setAttribute('aria-describedby', described.join(' '));
    };
    var clearFieldError = function (el) { if (!el) return; el.removeAttribute('aria-invalid'); fieldError(el, '', false); };
    // 書き出しの例文（どなたからのご相談かで変える）。押すと内容の欄に足される。
    var EX = {
      self: [['まず話を聞いてみたい', '訪問看護がどんなものか、まずは話を聞いてみたいです。\n今の状況：'],
             ['料金を知りたい', '利用した場合の料金の目安を知りたいです。\n自立支援医療は（使っている／使っていない／わからない）です。'],
             ['退院後の生活が不安', 'もうすぐ退院の予定ですが、家に戻ってからの生活が不安です。\n退院の予定：']],
      family: [['家族のことで相談したい', '家族のことで相談させてください。\n本人は（通院している／通院していない）です。\n困っていること：'],
               ['本人に内緒で相談したい', 'まだ本人には話していませんが、家族として相談だけしてみたいです。'],
               ['料金を知りたい', '利用した場合の料金の目安を知りたいです。']],
      pro: [['利用者さんを紹介したい', 'ご紹介したい方がいます。一度お電話でご相談させてください。\nお住まいの地域：\n主治医（通院先）：\n入院中の方は退院の予定：\n訪問を始めたい時期：\nご本人・ご家族の同意：\nご連絡のつきやすい時間：'],
            ['空き状況を知りたい', '新しく訪問をお願いできるか、空き状況を教えてください。\n地域：']],
      work: [['見学してみたい', '働くことに興味があります。見学や面談をお願いできますか。\n職種：（看護師／准看護師／作業療法士／その他）'],
             ['働き方を知りたい', '勤務時間や働き方について教えてください。\n職種：']]
    };
    var WHO_KEY = {};
    cf.querySelectorAll('input[name=who]').forEach(function (r) { WHO_KEY[r.value] = r.getAttribute('data-who'); });
    var proBox = document.getElementById('c-pro'), orgEl = document.getElementById('c-org'), roleEl = document.getElementById('c-role');
    var isPro = function () { return WHO_KEY[picked('who')] === 'pro'; };
    var showPro = function () {
      var on = isPro();
      proBox.hidden = !on;
      if (!on) { orgEl.value = ''; roleEl.value = ''; }
    };
    var showEx = function () {
      var list = EX[WHO_KEY[picked('who')]] || [];
      exChips.textContent = '';
      list.forEach(function (x) {
        var b = document.createElement('button'); b.type = 'button'; b.textContent = x[0];
        b.addEventListener('click', function () {
          msgEl.value = msgEl.value.trim() ? msgEl.value.replace(/\s+$/, '') + '\n\n' + x[1] : x[1];
          msgEl.focus(); msgEl.setSelectionRange(msgEl.value.length, msgEl.value.length); update();
        });
        exChips.appendChild(b);
      });
      exBox.hidden = !list.length;
    };
    // 送信ボタンの横に「あと◯項目」を出す
    var update = function () {
      countEl.textContent = msgEl.value.length + ' / 4000';
      var v = function (id) { return document.getElementById(id).value.trim(); };
      var need = [picked('who'), picked('kind'), v('c-msg'), v('c-name'), v('c-kana'), v('c-email'), v('c-tel'), document.getElementById('c-agree').checked ? 'x' : ''];
      if (isPro()) need.push(v('c-org'), v('c-role'));
      var left = need.filter(function (x) { return !x; }).length;
      leftEl.textContent = left ? 'あと ' + left + ' 項目で送れます' : '送信の準備ができました';
      leftEl.className = 'f-left' + (left ? '' : ' ready');
    };
    cf.addEventListener('input', function (e) { clearFieldError(e.target); update(); });
    cf.addEventListener('change', function (e) {
      clearFieldError(e.target.type === 'radio' ? cf.querySelector('input[name=' + e.target.name + ']') : e.target);
      if (e.target.name === 'who') {
        showPro();
        showEx();
        // はたらきたい方は「採用について」を先に選んでおく（あとで変えられる）
        if (WHO_KEY[e.target.value] === 'work' && !picked('kind')) cf.querySelector('input[name=kind][value="採用について"]').checked = true;
        // 募集していない間だけ、ページに「募集はしておりませんが、お話はうかがいます」の文がある
        var wn = document.getElementById('who-work-note');
        if (wn) wn.hidden = WHO_KEY[e.target.value] !== 'work';
      }
      update();
    });
    showPro();
    update();
    // contact.html?who=work のように来たら「どなたから」を先に選んでおく（採用ページから）
    var preWho = (location.search.match(/[?&]who=(\w+)/) || [])[1];
    var preEl = preWho && cf.querySelector('input[name=who][data-who="' + preWho + '"]');
    if (preEl) { preEl.checked = true; preEl.dispatchEvent(new Event('change', { bubbles: true })); }
    // 面談の希望日は明日以降だけ選べるようにする
    // 日本時間の「明日」（端末の時計の地域に左右されないように UTC＋9時間で数える）
    var tm = new Date(Date.now() + 9 * 3600e3 + 864e5), pad = function (n) { return (n < 10 ? '0' : '') + n; };
    cf.querySelectorAll('.slot-d').forEach(function (d) { d.min = tm.getUTCFullYear() + '-' + pad(tm.getUTCMonth() + 1) + '-' + pad(tm.getUTCDate()); });
    var getSlots = function () {
      var out = [];
      cf.querySelectorAll('.slot').forEach(function (r) { var d = r.querySelector('.slot-d').value; if (d) out.push({ date: d, part: r.querySelector('.slot-p').value }); });
      return out;
    };
    cf.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var g = function (id) { return document.getElementById(id).value; };
      var data = { who: picked('who'), org: isPro() ? g('c-org') : '', role: isPro() ? g('c-role') : '', name: g('c-name'), kana: g('c-kana'), email: g('c-email'), tel: g('c-tel'), kind: picked('kind'),
        message: g('c-msg'), pref: picked('pref'), time: g('c-time'), slots: getSlots(), source: picked('source'),
        website: g('c-web'), agree: document.getElementById('c-agree').checked, ticket: ticket, requestId: requestId };
      // 足りない項目: 文をまとめて出し、その欄に aria-invalid を付けて、最初の欄へ移る（読み上げソフトでも分かるように）
      var miss = [], bad = [];
      var chk = function (ok, msg, el) { if (el) { if (ok) { el.removeAttribute('aria-invalid'); fieldError(el, '', false); } else { el.setAttribute('aria-invalid', 'true'); fieldError(el, msg, true); } } if (!ok) { miss.push(msg); if (el) bad.push(el); } };
      var first = function (n) { return cf.querySelector('input[name=' + n + ']'); };
      chk(!!data.who, 'どなたからのご相談かを選んでください', first('who'));
      if (isPro()) {
        chk(!!data.org.trim(), '病院名・事業所名を入れてください', orgEl);
        chk(!!data.role.trim(), '職種を入れてください', roleEl);
      }
      chk(!!data.name.trim(), 'お名前を入れてください', document.getElementById('c-name'));
      chk(!!data.kana.trim(), 'ふりがなを入れてください', document.getElementById('c-kana'));
      chk(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email.trim()), 'メールアドレスの形を確かめてください', document.getElementById('c-email'));
      chk(data.tel.replace(/\D/g, '').length >= 10, '電話番号を確かめてください', document.getElementById('c-tel'));
      chk(!!data.kind, 'お問い合わせの種類を選んでください', first('kind'));
      chk(!!data.message.trim(), 'お問い合わせ内容を入れてください', msgEl);
      chk(data.agree, '個人情報保護方針への同意が必要です', document.getElementById('c-agree'));
      if (miss.length) { errBox.textContent = miss.join('\n'); errBox.hidden = false; if (bad[0]) bad[0].focus(); return; }
      errBox.hidden = true; sub.disabled = true; sub.textContent = '送信しています…';
      (ticket ? Promise.resolve() : getTicket()).then(function () {
        if (!ticket) throw new Error();
        data.ticket = ticket;
        return fetchWithTimeout(SRC, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(data) }, 20000);
      })
        .then(function (r) { return r.json(); })
        .then(function (res) {
          if (res && res.ok) { cf.reset(); cf.hidden = true; var done = document.getElementById('contact-done'); done.hidden = false; document.getElementById('form').scrollIntoView(); var dh = done.querySelector('h2'); if (dh) { dh.setAttribute('tabindex', '-1'); dh.focus(); } return; }
          // 送ったときに受付を止めていたら、フォームを隠して電話の案内だけにする（猪八戒 12/16）
          if (res && res.stopped) { stopForm(res.message || (res.errors || []).join('\n')); errBox.hidden = true; return; }
          var msg = (res && res.errors || []).join('\n') || '送信できませんでした';
          if (/開き直して|もう一度/.test(msg)) getTicket();
          var known = new Error(msg); known.known = true; throw known;
        })
        .catch(function (e) {
          // 通信が切れたときは届いたか分からない。送信番号は同じままなので、押し直しても記録シートで見分けて二重にしない
          if (e && e.known) errBox.textContent = e.message;
          else setPhoneMessage(errBox, '通信が途切れ、送信できたか確かめられませんでした。もう一度「この内容で送信する」を押してください（同じ内容が二重に届かないようにしています）。\nつながらない場合は、お電話（', '）でご連絡ください。');
          errBox.hidden = false; sub.disabled = false; sub.textContent = 'この内容で送信する';
        });
    });
  }

  // よくある質問の絞り込み（qa.html だけ）
  var qbox = document.getElementById('qa-q');
  if (qbox) {
    var count = document.getElementById('qa-count');
    var empty = document.getElementById('qa-empty');
    qbox.addEventListener('input', function () {
      var w = qbox.value.trim(), shown = 0;
      document.querySelectorAll('.qa-group').forEach(function (g) {
        var any = false;
        g.querySelectorAll('details.qa').forEach(function (d) {
          var hit = !w || d.textContent.indexOf(w) >= 0;
          d.hidden = !hit; if (hit) { any = true; shown++; if (w) d.open = true; }
        });
        g.hidden = !any;
      });
      count.textContent = w ? '「' + w + '」に合う質問 ' + shown + ' 件' : shown + ' 件の質問';
      if (empty) empty.hidden = shown !== 0;
    });
  }

  // スタッフ紹介（staff.html だけ）。名前と似顔絵はスプレッドシートとドライブにあり、GAS から読む。
  var staffBox = document.getElementById('staff');
  if (staffBox) {
    var SURL = staffBox.getAttribute('data-src');
    var intro = document.getElementById('staff-intro');
    var loadingGrid = staffBox.querySelector('.staff-loading-grid');
    var loadingText = intro && intro.querySelector('.staff-loading');
    if (loadingGrid) loadingGrid.removeAttribute('hidden');
    if (loadingText) loadingText.removeAttribute('hidden');
    var clearLoading = function () { if (loadingGrid) { loadingGrid.remove(); loadingGrid = null; } };
    var mk = function (tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
    // 似顔絵の大きさ・位置をそろえる（2026-10-17 代表「統一感がない」）。元の絵は余白も縦横比もばらばらなので、
     // 白い背景から絵の描かれた範囲を探し、その範囲が 3:4 の枠の同じ割合を占めるように白地へ描き直す。失敗した写真は表示しない。
    var fitPortrait = function (data, done) {
      var src = new Image();
      src.onload = function () {
        try {
          var W = src.naturalWidth, H = src.naturalHeight, k = Math.min(1, 240 / Math.max(W, H));
          var sw = Math.max(1, Math.round(W * k)), sh = Math.max(1, Math.round(H * k));
          var c = document.createElement('canvas'); c.width = sw; c.height = sh;
          var g = c.getContext('2d'); g.drawImage(src, 0, 0, sw, sh);
          var px = g.getImageData(0, 0, sw, sh).data, x0 = sw, y0 = sh, x1 = -1, y1 = -1;
          for (var y = 0; y < sh; y++) for (var x = 0; x < sw; x++) {
            var i = (y * sw + x) * 4;
            if (px[i + 3] > 40 && (px[i] < 225 || px[i + 1] < 225 || px[i + 2] < 225)) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
          }
           if (x1 < 0) return done(null);
          var bx = x0 / k, by = y0 / k, bw = (x1 - x0 + 1) / k, bh = (y1 - y0 + 1) / k;
          var OW = 600, OH = 800, s = Math.min(OH * 0.80 / bh, OW * 0.86 / bw);
          var o = document.createElement('canvas'); o.width = OW; o.height = OH;
          var og = o.getContext('2d'); og.fillStyle = '#fff'; og.fillRect(0, 0, OW, OH);
          var dw = bw * s, dh = bh * s;
          og.drawImage(src, bx, by, bw, bh, (OW - dw) / 2, OH * 0.12, dw, dh);
          done(o.toDataURL('image/jpeg', 0.9));
         } catch (e) { done(null); }
       };
       src.onerror = function () { done(null); };
      src.src = data;
    };
    // プロフィールの窓（1つを使い回す）。閉じるボタン・Esc・外側を押すと閉じ、開く前のカードへ戻る
    var dlg = null, lastCard = null;
    var openProfile = function (p, ph) {
      if (!dlg) {
        dlg = mk('dialog', 'staff-dlg');
        dlg.setAttribute('aria-label', 'スタッフのプロフィール');
        dlg.addEventListener('click', function (e) {  // 窓の外（暗い所）を押したときだけ閉じる。窓の中の余白では閉じない
          if (e.target !== dlg) return;
          var r = dlg.getBoundingClientRect();
          if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dlg.close();
        });
        dlg.addEventListener('close', function () { if (lastCard) lastCard.focus(); });
        document.body.appendChild(dlg);
      }
      lastCard = ph.parentNode.querySelector('.more');
      dlg.textContent = '';
      var x = mk('button', 'x', '閉じる'); x.type = 'button'; x.addEventListener('click', function () { dlg.close(); }); dlg.appendChild(x);
      var top = mk('div', 'sd-top');
      var im = ph.querySelector('img');
      if (im) { var c = im.cloneNode(); c.alt = ''; var f = mk('div', 'sd-ph'); f.appendChild(c); top.appendChild(f); }
      var who = mk('div', 'sd-who');
      who.appendChild(mk('span', 'role', p.role));
      who.appendChild(mk('h2', 'nm', p.name));
      if (p.roma) who.appendChild(mk('span', 'rm', p.roma));
      top.appendChild(who);
      dlg.appendChild(top);
      if (p.quals && p.quals.length) {
        var qb = mk('div', 'sd-quals'); qb.appendChild(mk('h3', null, '資格'));
        var tg = mk('div', 'quals'); p.quals.forEach(function (q) { tg.appendChild(mk('span', null, q)); }); qb.appendChild(tg);
        dlg.appendChild(qb);
      }
      if (p.from || p.hobby || p.keep) {
        var dl = mk('dl', 'sd-facts');
        [['出身地', p.from], ['趣味', p.hobby], ['譲れないもの', p.keep]].forEach(function (r) { if (r[1]) { dl.appendChild(mk('dt', null, r[0])); dl.appendChild(mk('dd', null, r[1])); } });
        dlg.appendChild(dl);
      }
      if (p.member) {
        var given = String(p.name).split(/[\s　]+/).pop();
        var mb = mk('div', 'sd-member'); mb.appendChild(mk('h3', null, 'メンバーからみた' + given + 'さん')); mb.appendChild(mk('p', null, p.member));
        dlg.appendChild(mb);
      }
      if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
      x.focus();
     };
     var DEPT_TITLE ={ '代表': '', '看護': '看護師（准看護師を含む）', 'リハビリ': 'リハビリ（作業療法士）', '事務': '事務' };
     var MAX_ITEMS = 200, MAX_TEXT = 2000, MAX_DATA_URI = 1.5 * 1024 * 1024;
     var textValue = function (v) { return typeof v === 'string' && v.length <= MAX_TEXT ? v : ''; };
     var cleanStaffResponse = function (d) {
       if (!d || d.ok !== true || !Array.isArray(d.items)) return null;
       var items = d.items.slice(0, MAX_ITEMS).map(function (p) {
         if (!p || typeof p !== 'object' || !textValue(p.name) || !textValue(p.role) || !textValue(p.dept)) return null;
         var q = { name: p.name, role: p.role, dept: p.dept };
         ['roma', 'comment', 'from', 'hobby', 'keep', 'member', 'photo'].forEach(function (k) { if (typeof p[k] === 'string' && p[k].length <= MAX_TEXT) q[k] = p[k]; });
         q.quals = Array.isArray(p.quals) ? p.quals.filter(function (x) { return typeof x === 'string' && x.length <= MAX_TEXT; }).slice(0, 30) : [];
         return q;
       }).filter(Boolean);
       if (!items.length) return null;
       return { ok: true, items: items, intro: textValue(d.intro), featured: Array.isArray(d.featured) ? d.featured.filter(function (x) { return typeof x === 'string' && x.length <= MAX_TEXT; }).slice(0, 30) : [], depts: Array.isArray(d.depts) ? d.depts.filter(function (x) { return typeof x === 'string' && x.length <= MAX_TEXT; }).slice(0, 30) : [] };
     };
     var staffTimedOut = false;
    var staffTimer = setTimeout(function () {
      staffTimedOut = true;
      staffBox.setAttribute('aria-busy', 'false');
      clearLoading();
      var l = intro.querySelector('.staff-loading');
       if (l) setPhoneMessage(l, '紹介を読み込めないため、どんなスタッフが伺うかはお電話（', '）でお尋ねください。');
     }, 6000);
     fetch(SURL + '?type=staff', { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (d) {
       clearTimeout(staffTimer);  // 6秒を過ぎて届いても、中身があれば出す（電話の案内は中身で置き換わる）
       d = cleanStaffResponse(d);
       if (!d) throw new Error('empty');
      staffBox.setAttribute('aria-busy', 'false');
      clearLoading();
      intro.textContent = d.intro || '';
       var groups = Object.create(null);
      d.items.forEach(function (p) { (groups[p.dept] = groups[p.dept] || []).push(p); });
      // 資格ごとの人数（2026-10-18 代表。シートの「資格」の列から自動で数える。職種は数えない）
      // ページの上に出すのは「資格の一覧」でチェックした資格だけ（2026-10-18 代表。関係のない資格も書くことがあるため）
      var qn = {}, qorder = (d.featured || []).slice();
      qorder.forEach(function (q) { qn[q] = 0; });
      d.items.forEach(function (p) { (p.quals || []).forEach(function (q) { if (q in qn) qn[q]++; }); });
      qorder = qorder.filter(function (q) { return qn[q] > 0; });
      if (qorder.length) {
        var qs = mk('section', 'staff-quals');
        qs.appendChild(mk('h2', null, 'スタッフの資格'));
        var ql = mk('ul', 'qual-list');
        qorder.forEach(function (q) { var li = mk('li', null, q); li.appendChild(mk('b', null, String(qn[q]))); li.appendChild(document.createTextNode('名')); ql.appendChild(li); });
        qs.appendChild(ql);
        staffBox.appendChild(qs);
      }
      (d.depts || Object.keys(groups)).forEach(function (dep) {
        if (!groups[dep]) return;
        var sec = mk('section', 'staff-group');
        if (DEPT_TITLE[dep]) sec.appendChild(mk('h2', null, DEPT_TITLE[dep]));
        var grid = mk('div', 'staff-grid');
        groups[dep].forEach(function (p) {
          var card = mk('article', 'staff-card');
          var ph = mk('div', 'ph'); card.appendChild(ph);
          card.appendChild(mk('span', 'role', p.role));
          card.appendChild(mk('span', 'nm', p.name));
          if (p.roma) card.appendChild(mk('span', 'rm', p.roma));
          if (p.comment) card.appendChild(mk('p', 'cm', p.comment));
          // 詳しいプロフィール（資格・出身地・趣味・譲れないもの・メンバーからみた）があれば、カードを押すと開く（旧HPの ◢ と同じ役目）
          if ((p.quals && p.quals.length) || p.from || p.hobby || p.keep || p.member) {
            card.classList.add('has-more');
            var more = mk('button', 'more', 'プロフィール');
            more.type = 'button';
            more.setAttribute('aria-haspopup', 'dialog');
            more.setAttribute('aria-label', p.name + 'さんのプロフィールを開く');
            card.appendChild(more);
            card.addEventListener('click', function () { openProfile(p, ph); });
          }
          grid.appendChild(card);
           if (p.photo) fetch(SURL + '?photo=' + encodeURIComponent(p.photo), { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (x) {
             if (x && x.ok && typeof x.data === 'string' && x.data.length <= MAX_DATA_URI && /^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(x.data)) fitPortrait(x.data, function (src) { if (!src) return; var im = mk('img'); im.alt = p.name + 'さんの似顔絵'; im.loading = 'lazy'; im.decoding = 'async'; im.src = src; ph.appendChild(im); });
           }).catch(function () {});
        });
        sec.appendChild(grid);
        staffBox.appendChild(sec);
      });
   }).catch(function () { clearTimeout(staffTimer); staffBox.setAttribute('aria-busy', 'false'); clearLoading(); var l = intro.querySelector('.staff-loading'); if (l) setPhoneMessage(l, '一人ひとりの紹介は、いま読み込めませんでした。時間をおいてもう一度お試しいただくか、どんなスタッフが伺うかをお電話（', '）でお尋ねください。'); else intro.textContent = 'スタッフ紹介を読み込めませんでした。時間をおいて、もう一度お試しください。'; });
  }

  // 説明動画B: 広い画面では、再生する前に大きい版（720p）に替える（スマホは小さい版のまま）
  var iv = document.querySelector('.intro-video video');
  if (iv && iv.getAttribute('data-hd') && window.matchMedia('(min-width: 900px)').matches) {
    var srcEl = iv.querySelector('source'); if (srcEl) { srcEl.src = iv.getAttribute('data-hd'); iv.load(); }
  }

  // 新規の受け入れ状況（2026-10-18。トップ・お問い合わせ・医療機関の方へ）。シートで「HPに出さない」・読めないときは何も出さない
  var accSlots = document.querySelectorAll('.acc-slot');
  if (accSlots.length) {
    var mkA = function (tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
    var acceptText = function (v) { return typeof v === 'string' && v.length <= 300 ? v : ''; };
    var accTimedOut = false, accTimer = setTimeout(function () {
      accTimedOut = true;
      accSlots.forEach(function (slot) { slot.setAttribute('aria-busy', 'false'); });
    }, 6000);
    fetch(accSlots[0].getAttribute('data-src') + '?type=accept', { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (a) {
      clearTimeout(accTimer);
      if (a && a.ok && a.key === 'hide') { accSlots.forEach(function (slot) { slot.textContent = ''; slot.setAttribute('aria-busy', 'false'); }); return; }  // シートで「HPに出さない」
      if (!a || a.ok !== true || !/^(ok|adj|stop)$/.test(a.key) || !acceptText(a.title)) throw new Error('bad');  // おかしな値は電話での確認へ
      if (accTimedOut) accSlots.forEach(function (slot) { var n = slot.querySelector('.acc-note'); if (n) n.remove(); });  // 遅れて届いたら、電話の案内を外して中身を出す
       accSlots.forEach(function (slot) {
         slot.textContent = '';
         var box = mkA('div', 'acc acc-' + a.key);
        box.appendChild(mkA('span', 'dot'));
        var tx = mkA('div');
        tx.appendChild(mkA('b', null, a.title));
         if (typeof a.sub === 'string' && a.sub.length <= 300) tx.appendChild(document.createTextNode(a.sub));
         if (typeof a.note === 'string' && a.note.length <= 300) tx.appendChild(mkA('span', 'acc-note', a.note));
         if (typeof a.updated === 'string' && a.updated.length <= 300) tx.appendChild(mkA('small', null, a.updated + ' 更新'));
        box.appendChild(tx);
        slot.appendChild(box);
        slot.setAttribute('aria-busy', 'false');
      });
    }).catch(function () {  // 読めなかったとき（通信の不調）は空白にせず、電話での確認をすすめる
      clearTimeout(accTimer);
      if (accTimedOut) return;
      accSlots.forEach(function (slot) { slot.setAttribute('aria-busy', 'false'); });
    });
  }

  // ご利用の流れと料金（flow-price.html だけ）: 受給者証のタブと、自立支援医療の目安
  var tabs = document.querySelectorAll('.fp-tabs [role="tab"]');
  if (tabs.length) {
    var pick = function (t, focus) {
      tabs.forEach(function (x) {
        var on = x === t;
        x.setAttribute('aria-selected', on ? 'true' : 'false');
        x.tabIndex = on ? 0 : -1;
        document.getElementById(x.getAttribute('aria-controls')).hidden = !on;
      });
      if (focus) t.focus();
    };
    tabs.forEach(function (t, i) {
      t.addEventListener('click', function () { pick(t); });
      t.addEventListener('keydown', function (e) {
        var d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
        if (d) { e.preventDefault(); pick(tabs[(i + d + tabs.length) % tabs.length], true); }
      });
    });
    pick(tabs[0]);
  }
  // 上限額の計算は送信しない（Enter で画面が読み直されないように。ページ内の onsubmit は守りの指示で止まるのでここで）
  var fpForm = document.getElementById('fp-calc');
  if (fpForm) fpForm.addEventListener('submit', function (e) { e.preventDefault(); });
  var cap = document.getElementById('fp-cap'), used = document.getElementById('fp-used'), out = document.getElementById('fp-out');
  if (cap && used && out) {
    var yen = function (n) { return n.toLocaleString('ja-JP'); };
    var calc = function () {
      var c = Number(cap.value) || 0, u = Math.max(0, Number(used.value) || 0), rest = Math.max(0, c - u);
      out.innerHTML = rest === 0
        ? 'この月の訪問看護の利用料は <strong>0円</strong>'
        : 'この月の訪問看護の利用料は、多くても <strong>' + yen(rest) + '円</strong> まで';
    };
    cap.addEventListener('change', calc); used.addEventListener('input', calc); calc();
  }

  // 連携機関の掲示（renkei.html だけ）。スプレッドシート（GAS）から最新を読み、だめなら保存済みの一覧を出す。
  var list = document.getElementById('partners');
  if (!list) return;
  var GAS_URL = list.getAttribute('data-src');
  var meta = document.getElementById('partners-meta');
  var query = document.getElementById('partners-q'), cats = document.getElementById('partners-cats'), countBox = document.getElementById('partners-count'), activeCategory = '';
  function fmtDate(s) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ''); return m ? m[1] + '年' + Number(m[2]) + '月' + Number(m[3]) + '日' : ''; }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function cleanPartners(data) {
    if (!data || data.ok !== true || !Array.isArray(data.items)) return null;
    var items = data.items.slice(0, 200).map(function (p) {
      if (!p || typeof p !== 'object' || typeof p.name !== 'string' || p.name.length > 300 || typeof p.address !== 'string' || p.address.length > 300) return null;
      if (p.category != null && (typeof p.category !== 'string' || p.category.length > 300)) return null;
      var q = { name: p.name, address: p.address, category: p.category || 'その他' };
      if (typeof p.kind === 'string' && p.kind.length <= 300) q.kind = p.kind;
      if (typeof p.zip === 'string' && p.zip.length <= 300) q.zip = p.zip;
      return q;
    }).filter(Boolean);
    if (!items.length) return null;
    return { ok: true, items: items, categories: Array.isArray(data.categories) ? data.categories.filter(function (x) { return typeof x === 'string' && x.length <= 300; }).slice(0, 200) : [], updated: typeof data.updated === 'string' && data.updated.length <= 300 ? data.updated : '' };
  }
  function updatePartnerFilters() {
    var w = query ? query.value.trim().toLocaleLowerCase() : '', shown = 0;
    list.querySelectorAll('.p-group').forEach(function (g) {
      var category = g.getAttribute('data-category') || '', groupShown = 0;
      g.querySelectorAll('.partners li').forEach(function (li) {
        var name = li.querySelector('.p-name'), address = li.querySelector('.p-addr');
        var text = ((name ? name.textContent : '') + ' ' + (address ? address.textContent : '')).toLocaleLowerCase();
        var hit = (!w || text.indexOf(w) >= 0) && (!activeCategory || category === activeCategory);
        li.hidden = !hit; if (hit) { groupShown++; shown++; }
      });
      g.hidden = groupShown === 0;
    });
    if (countBox) countBox.textContent = (w || activeCategory) ? '該当する機関 ' + shown + ' 件' : '掲載 ' + shown + ' 機関';
    if (cats) cats.querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-category') === activeCategory ? 'true' : 'false'); });
  }
  function setupPartnerFilters() {
    var seen = Object.create(null);
    list.querySelectorAll('.p-group').forEach(function (g) {
      var h = g.querySelector('.p-group-head span'), category = h ? h.textContent : '';
      g.setAttribute('data-category', category);
      seen[category] = true;
    });
    if (!cats) return updatePartnerFilters();
    cats.textContent = '';
    var all = el('button', null, 'すべて'); all.type = 'button'; all.setAttribute('data-category', ''); all.setAttribute('aria-pressed', activeCategory ? 'false' : 'true'); cats.appendChild(all);
    Object.keys(seen).forEach(function (category) { var b = el('button', null, category); b.type = 'button'; b.setAttribute('data-category', category); b.setAttribute('aria-pressed', category === activeCategory ? 'true' : 'false'); cats.appendChild(b); });
    cats.querySelectorAll('button').forEach(function (b) { b.addEventListener('click', function () { activeCategory = b.getAttribute('data-category') || ''; updatePartnerFilters(); }); });
    updatePartnerFilters();
  }
  function render(data, live) {
    // 0件は「シートが途中で空になった」可能性が高いので、保存済みの一覧に任せる
    data = cleanPartners(data);
    if (!data) return false;
    list.textContent = '';
    var groups = Object.create(null), order = data.categories.slice();
    data.items.forEach(function (p) {
      var c = p.category || 'その他';
      if (!groups[c]) { groups[c] = []; if (order.indexOf(c) < 0) order.push(c); }
      groups[c].push(p);
    });
    order.forEach(function (c) {
      if (!groups[c]) return;
       var g = el('section', 'p-group');
       g.setAttribute('data-category', c);
      var h = el('h3', 'p-group-head'); h.appendChild(el('span', null, c)); h.appendChild(el('small', null, groups[c].length + ' 機関'));
      g.appendChild(h);
      var ul = el('ul', 'partners');
      groups[c].forEach(function (p) {
        var li = el('li');
        li.appendChild(el('span', 'p-name', p.name));
        if (p.kind) li.appendChild(el('span', 'p-kind', p.kind));
        li.appendChild(el('span', 'p-addr', (p.zip ? '〒' + p.zip + ' ' : '') + p.address));
        ul.appendChild(li);
      });
      g.appendChild(ul);
      list.appendChild(g);
    });
    meta.textContent = '';
    meta.appendChild(el('span', null, '掲載 ' + data.items.length + ' 機関'));
    var updated = fmtDate(data.updated);
    if (updated) meta.appendChild(el('span', null, '（' + updated + '時点）'));
     list.setAttribute('data-live', live ? '1' : '0');
     list.setAttribute('aria-busy', 'false');
     setupPartnerFilters();
     return true;
  }
  // 最新（GAS）が出たら、それ以後は保存済みの一覧やエラー表示で上書きしない。
  var liveShown = false, fallbackStarted = false;
  function fallback() {
    if (liveShown || fallbackStarted) return;
    fallbackStarted = true;
    fetch('data/partners.json', { cache: 'no-store' }).then(function (r) { return r.json(); })
      .then(function (d) { if (!liveShown && !render(d, false)) { meta.textContent = '保存版の一覧を表示しています。最新の一覧を読み込めませんでした。お手数ですがお電話でお問い合わせください。'; list.setAttribute('aria-busy', 'false'); } })
      .catch(function () { if (!liveShown) { meta.textContent = '保存版の一覧を表示しています。最新の一覧を読み込めませんでした。お手数ですがお電話でお問い合わせください。'; list.setAttribute('aria-busy', 'false'); } });
  }
  var timer = setTimeout(fallback, 6000);
  setupPartnerFilters();
  if (query) query.addEventListener('input', updatePartnerFilters);
  fetch(GAS_URL, { cache: 'no-store' }).then(function (r) { return r.json(); })
    .then(function (d) { clearTimeout(timer); if (render(d, true)) liveShown = true; else fallback(); })
    .catch(function () { clearTimeout(timer); fallback(); });

})();
