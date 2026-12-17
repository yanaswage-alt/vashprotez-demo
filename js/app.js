/* Ваш Протез — единственный файл скриптов. Без библиотек и внешних запросов,
   кроме счётчика Метрики, который грузится только после согласия на cookie. */
(function () {
  'use strict';

  var CFG = window.SITE_CONFIG || {};
  var ENDPOINT = CFG.leadEndpoint || 'api/lead.php';
  var CONSENT_VERSION = CFG.consentVersion || '';
  var YM_ID = CFG.ymCounterId || '';
  var GOAL = (CFG.ymGoals && CFG.ymGoals.leadSent) || 'lead_sent';
  var COOKIE_KEY = 'vp_cookie_consent';
  var PHONE_HREF = 'tel:' + (CFG.phone || '+79953651458');
  var PHONE_TEXT = CFG.phoneDisplay || '+7 995 365-14-58';

  var MSG = {
    phone: 'Проверьте номер. После +7 должно быть 10 цифр.',
    consent: 'Для заказа звонка подтвердите согласие на обработку данных.',
    stamp: 'Не получилось отправить заявку. Позвоните нам, поможем по телефону.',
    rate: 'Слишком много попыток. Попробуйте позже или позвоните нам.',
    uncertain: 'Ответ от сайта не пришёл. Возможно, заявка уже принята. Подождите немного или позвоните нам.',
    server: 'Не получилось отправить. Позвоните нам, поможем по телефону.'
  };

  var isDemo = true; /* временная демо-копия: заявки отключены */
  var channel = new URLSearchParams(location.search).get('from') === 'youtube' ? 'youtube' : '';

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function readStore(key) { try { return localStorage.getItem(key); } catch (e) { return null; } }
  function writeStore(key, value) { try { localStorage.setItem(key, value); } catch (e) {} }

  /* --- 1. Настройки страницы из config.js --- */
  $$('[data-cfg]').forEach(function (el) {
    var value = CFG[el.getAttribute('data-cfg')];
    if (typeof value === 'string' && value) el.textContent = value;
  });
  $$('[data-tel]').forEach(function (el) { el.setAttribute('href', PHONE_HREF); });
  $$('[data-year]').forEach(function (el) { el.textContent = String(new Date().getFullYear()); });
  if (CFG.whatsappUrl) {
    $$('[data-wa]').forEach(function (el) {
      var chat;
      try { chat = new URL(CFG.whatsappUrl); } catch (e) { return; }
      if (chat.protocol !== 'https:') return;
      chat.searchParams.delete('text');
      el.href = chat.href;
    });
  }
  if (CFG.maxUrl) {
    $$('[data-max-link]').forEach(function (el) { el.setAttribute('href', CFG.maxUrl); el.hidden = false; });
    $$('[data-max-contact]').forEach(function (el) { el.hidden = false; });
  }

  /* --- 3. Вопросы и ответы: открыт максимум один --- */
  var faqItems = $$('.faq details');
  faqItems.forEach(function (item) {
    item.addEventListener('toggle', function () {
      if (!item.open) return;
      faqItems.forEach(function (other) { if (other !== item) other.open = false; });
    });
  });

  /* --- 4. Cookie и счётчик --- */
  var banner = $('[data-cookie-banner]');
  var ymConsent = readStore(COOKIE_KEY) || '';
  var metrikaLoading = false;
  var metrikaLoaded = false;
  var metrikaActive = false;
  var consentGeneration = 0;
  var ymClientId = '';

  var analyticsPage = !!YM_ID && !isDemo && !document.querySelector('.page-guide, .page-checklist, .catalog-cover, .edition-estimate, .page-home');
  function loadMetrika() {
    if (!analyticsPage || metrikaLoading || metrikaActive || ymConsent !== 'accepted') return;
    if (metrikaLoaded) {
      var privateFlow = channel === 'youtube' || !!document.querySelector('.lead-form');
      window.ym(YM_ID, 'init', {
        clickmap: !privateFlow, trackLinks: !privateFlow, accurateTrackBounce: true, webvisor: !privateFlow
      });
      metrikaActive = true;
      requestClientId();
      return;
    }
    metrikaLoading = true;
    window.ym = window.ym || function () { (window.ym.a = window.ym.a || []).push(arguments); };
    window.ym.l = +new Date();
    var script = document.createElement('script');
    script.async = true;
    script.src = 'https://mc.yandex.ru/metrika/tag.js';
    script.onload = function () {
      metrikaLoading = false;
      metrikaLoaded = true;
      loadMetrika();
    };
    script.onerror = function () { metrikaLoading = false; };
    document.head.appendChild(script);
  }

  function requestClientId() {
    if (!metrikaActive || ymConsent !== 'accepted' || typeof window.ym !== 'function') return;
    try {
      var generation = consentGeneration;
      window.ym(YM_ID, 'getClientID', function (id) {
        if (id && ymConsent === 'accepted' && generation === consentGeneration) ymClientId = String(id).slice(0, 64);
      });
    } catch (e) {}
  }

  function reachGoal() {
    if (!metrikaActive || ymConsent !== 'accepted' || typeof window.ym !== 'function') return;
    try { window.ym(YM_ID, 'reachGoal', GOAL); } catch (e) {}
  }

  function updateBodyPadding() {
    if (window.innerWidth >= 900) { document.body.style.paddingBottom = ''; return; }
    var extra = 0;
    if (banner && !banner.hidden) extra = banner.offsetHeight + 12;
    document.body.style.paddingBottom = extra ? extra + 'px' : '';
  }
  var cookieTimer = 0;
  function showBanner() {
    if (cookieTimer) { clearTimeout(cookieTimer); cookieTimer = 0; }
    if (banner) banner.hidden = false;
    updateBodyPadding();
  }
  function hideBanner() {
    if (cookieTimer) { clearTimeout(cookieTimer); cookieTimer = 0; }
    // Кнопка в баннере сейчас в фокусе: снимаем фокус сами, иначе браузер переведёт его на первую ссылку страницы
    if (banner && banner.contains(document.activeElement)) document.activeElement.blur();
    if (banner) {
      banner.hidden = true;
      banner.classList.remove('is-requested');
    }
    updateBodyPadding();
  }
  window.addEventListener('resize', updateBodyPadding);
  function applyConsent(value) {
    ymConsent = value;
    hideBanner();
    if (value === 'accepted') {
      loadMetrika();
    } else {
      consentGeneration++;
      ymClientId = '';
      if (metrikaActive) {
        metrikaActive = false;
        try { window.ym(YM_ID, 'destruct'); } catch (error) {}
      }
    }
    campaign();
  }
  function chooseCookie(value) {
    writeStore(COOKIE_KEY, value);
    applyConsent(value);
  }
  window.addEventListener('storage', function (event) {
    if (event.key === COOKIE_KEY) applyConsent(event.newValue || 'declined');
  });
  if (banner) {
    if (ymConsent) { hideBanner(); if (ymConsent === 'accepted') loadMetrika(); }
    else if (analyticsPage) { cookieTimer = setTimeout(showBanner, 1500); }
  }
  $$('[data-cookie-accept]').forEach(function (btn) {
    btn.addEventListener('click', function () { chooseCookie('accepted'); });
  });
  $$('[data-cookie-decline]').forEach(function (btn) {
    btn.addEventListener('click', function () { chooseCookie('declined'); });
  });
  $$('[data-cookie-settings]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      if (banner) banner.classList.add('is-requested');
      showBanner();
    });
  });

  /* --- 5. Форма по docs/api-contract.md --- */
  var stamp = '';
  var stampPromise = null;
  var stampReadyAt = 0;
  var campaignKey = 'vp_campaign';
  var fields = ['source', 'medium', 'campaign', 'content', 'term'];

  function request(url, options, timeout) {
    var controller = new AbortController();
    var timer = setTimeout(function () { controller.abort(); }, timeout);
    options.signal = controller.signal;
    return fetch(url, options).then(function (res) {
      return res.json().catch(function () { return null; }).then(function (body) {
        return { status: res.status, body: body };
      });
    }).finally(function () { clearTimeout(timer); });
  }

  function loadStamp(force) {
    if (force) stampPromise = null;
    if (!stampPromise) {
      stampPromise = request(ENDPOINT + '?stamp=1', {
        headers: { 'Accept': 'application/json' },
        credentials: 'same-origin'
      }, 5000).then(function (res) {
        var data = res.body;
        if (res.status !== 200 || !data || typeof data.stamp !== 'string') return '';
        stamp = data.stamp;
        stampReadyAt = Date.now() + Math.max(0, Number(data.minFillSeconds) || 0) * 1000;
        return stamp;
      }).catch(function () { return ''; }).then(function (issued) {
        if (!issued) stampPromise = null;
        return issued;
      });
    }
    return stampPromise;
  }

  function crop(value, max) {
    return Array.from(String(value || '').slice(0, max * 2)).slice(0, max).join('');
  }

  function campaign() {
    if (channel) return {};
    var query = new URLSearchParams(location.search);
    var tags = {};
    var fresh = false;
    fields.forEach(function (name) {
      tags[name] = crop(query.get('utm_' + name), 512);
      if (tags[name]) fresh = true;
    });
    try {
      if (ymConsent !== 'accepted') {
        sessionStorage.removeItem(campaignKey);
        return {};
      }
      var saved = JSON.parse(sessionStorage.getItem(campaignKey) || 'null');
      if (!fresh && saved && saved.tags && Date.now() - saved.at < 1800000) {
        fields.forEach(function (name) { tags[name] = crop(saved.tags[name], 512); });
      }
      sessionStorage.setItem(campaignKey, JSON.stringify({ tags: tags, at: Date.now() }));
    } catch (error) {}
    return tags;
  }

  function pagePath(url) {
    if (!url) return '';
    try {
      var parsed = new URL(url);
      return (parsed.origin + parsed.pathname).slice(0, 2048);
    } catch (error) { return ''; }
  }

  function payload(data) {
    data.ymClientId = ymConsent === 'accepted' ? ymClientId : '';
    if (ymConsent !== 'accepted') data.utm = {};
    var body = JSON.stringify(data);
    var encoder = new TextEncoder();
    if (encoder.encode(body).length <= 8192) return body;
    data.referrer = '';
    data.page = data.page.slice(0, 512);
    for (var limit = 256; limit >= 32; limit = limit / 2) {
      fields.forEach(function (name) { data.utm[name] = crop(data.utm[name], limit); });
      body = JSON.stringify(data);
      if (encoder.encode(body).length <= 8192) break;
    }
    return body;
  }

  function phoneDigits(value) {
    var raw = value.trim().replace(/[\s()\-–.]/g, '');
    if (/^\d{10}$/.test(raw)) return '7' + raw;
    if (/^(?:\+?7|8)\d{10}$/.test(raw)) return '7' + raw.slice(-10);
    return '';
  }

  function setupForm(form) {
    var phone = form.querySelector('input[name="phone"]');
    var phoneBox = phone ? phone.closest('[data-phone-box]') : null;
    var consent = form.querySelector('input[name="consent"]');
    var website = form.querySelector('input[name="website"]');
    var button = form.querySelector('button[type="submit"]');
    var status = form.querySelector('.form-status');
    var phoneError = form.querySelector('#err-' + phone.id);
    var consentError = form.querySelector('#err-' + consent.id);
    var pending = null;
    function formatLocalTen(ten) {
      return ten.slice(0, 3) + ' ' + ten.slice(3, 6) + '-' + ten.slice(6, 8) + '-' + ten.slice(8, 10);
    }

    function syncPhoneValid() {
      if (!phoneBox || !phone) return;
      var number = phoneDigits(phone.value);
      var prefixed = /^\s*\+/.test(phone.value);
      if (number && (prefixed || /^\d+$/.test(phone.value.trim()) || phone.value.replace(/\D/g, '').length === 11)) {
        phone.value = formatLocalTen(number.slice(1));
      }
      phoneBox.classList.toggle('has-prefix', !number && prefixed);
      phoneBox.classList.toggle('is-valid', !!number);
      if (number) clearFieldError(phoneError);
    }
    phone.addEventListener('input', syncPhoneValid);
    phone.addEventListener('change', syncPhoneValid);
    consent.addEventListener('change', function () {
      if (consent.checked) clearFieldError(consentError);
    });

    // Ошибка живёт в постоянной области aria-live: скринридер объявляет её, как только появляется текст
    function showFieldError(el, text) {
      if (!el) return;
      (el === phoneError ? phone : consent).setAttribute('aria-invalid', 'true');
      el.textContent = text;
    }
    function clearFieldError(el) {
      if (!el) return;
      (el === phoneError ? phone : consent).removeAttribute('aria-invalid');
      el.textContent = '';
    }
    function showStatus(text, withCall) {
      if (!status) return;
      status.classList.remove('awaiting-confirmation');
      status.textContent = '';
      var span = document.createElement('span');
      span.className = 'status-text';
      span.textContent = text;
      status.appendChild(span);
      if (withCall) {
        var link = document.createElement('a');
        link.className = 'link status-call';
        link.href = PHONE_HREF;
        link.textContent = 'Позвонить ' + PHONE_TEXT;
        status.appendChild(link);
      }
      if (form.contains(document.activeElement) || document.activeElement === document.body) {
        var rect = status.getBoundingClientRect();
        if (rect.top < 78 || rect.bottom > window.innerHeight - 90) status.scrollIntoView({block: 'center', behavior: 'instant'});
      }
    }
    var idleLabel = button ? (button.getAttribute('data-idle-label') || button.textContent.trim() || 'Перезвоните мне') : 'Перезвоните мне';
    function setBusy(busy) {
      if (!button) return;
      form.setAttribute('aria-busy', String(busy));
      button.disabled = busy;
      phone.readOnly = busy;
      consent.disabled = busy;
      if (busy && status) status.textContent = '';
      button.textContent = busy ? 'Отправляем…' : idleLabel;
    }
    function validate() {
      var ok = true;
      var number = phoneDigits(phone.value);
      if (!number) {
        showFieldError(phoneError, MSG.phone);
        if (ok) phone.focus();
        ok = false;
      } else clearFieldError(phoneError);
      if (!consent.checked) {
        showFieldError(consentError, MSG.consent);
        if (ok) consent.focus();
        ok = false;
      } else clearFieldError(consentError);
      return ok;
    }
    function collect() {
      var number = phoneDigits(phone.value);
      if (!pending || pending.phone !== number) {
        var bytes = crypto.getRandomValues(new Uint8Array(16));
        var key = Array.from(bytes, function (n) { return n.toString(16).padStart(2, '0'); }).join('');
        pending = { phone: number, key: key };
      }
      return {
        phone: number,
        requestId: pending.key,
        channel: channel,
        topic: '',
        callWindow: '',
        consent: true,
        consentVersion: CONSENT_VERSION,
        form: form.getAttribute('data-form') || 'hero',
        page: pagePath(location.href),
        referrer: pagePath(document.referrer),
        utm: campaign(),
        stamp: stamp,
        website: website && website.value ? '1' : ''
      };
    }
    function showSuccess(data, withGoal, planned) {
      var box = document.createElement('div');
      form.setAttribute('aria-busy', 'false');
      box.className = 'form-success ym-hide-content';
      var title = document.createElement('h2');
      title.tabIndex = -1;
      title.textContent = isDemo ? 'Форма заполнена' : 'Заявка принята';
      box.classList.toggle('is-demo', isDemo);
      var promise = document.createElement('p');
      promise.textContent = isDemo ? 'Это демонстрация. Заявка никуда не отправлена. Звонка не будет.' :
        planned ? 'Амаль позвонит ' + planned + ' мск.' : 'Перезвоним в течение 30 минут в рабочее время.';
      var link = document.createElement('a');
      link.href = PHONE_HREF;
      link.textContent = PHONE_TEXT;
      link.setAttribute('aria-label', 'Позвонить куратору ' + PHONE_TEXT);
      var hours = document.createElement('p');
      hours.textContent = 'Ежедневно, ' + (CFG.hoursShort || '10:00–21:00') + ' мск';
      var help = document.createElement('p');
      help.textContent = 'Если хотите уточнить время, позвоните нам.';
      var home = document.createElement('a');
      home.className = 'form-return';
      home.href = channel ? 'articles.html?from=youtube' + (isDemo ? '&demo=1' : '') + '#videos' : '#main';
      home.textContent = channel ? 'Видео в журнале' : 'К началу страницы';
      box.append(title, promise);
      if (!isDemo) box.append(help, link, hours);
      box.appendChild(home);
      form.textContent = '';
      form.appendChild(box);
      try { title.focus(); } catch (e) {}
      if (title.getBoundingClientRect().top < ($('[data-site-header]')?.offsetHeight || 0) + 10) form.scrollIntoView({block: 'start', behavior: 'instant'});
      if (withGoal) reachGoal();
    }
    function send(data, attempt, stampTries) {
      var wait = stampReadyAt - Date.now();
      if (wait > 0) {
        setTimeout(function () { send(data, attempt, stampTries); }, wait + 50);
        return;
      }
      request(ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: payload(data)
      }, 20000)
        .then(function (res) { handle(res, data, attempt, stampTries); })
        .catch(function () { handle({ status: 0, body: null }, data, attempt, stampTries); });
    }
    function handle(res, data, attempt, stampTries) {
      var body = res.body || {};
      var error = body.error;
      if (res.status === 202 && body.amo === false) {
        showStatus('Заявка сохранена, но передача куратору пока не подтверждена. Повторно отправлять не нужно. Если вопрос срочный, позвоните нам.', true);
        if (status) status.classList.add('awaiting-confirmation');
        setBusy(false);
        return;
      }
      if (res.status === 200 && body.ok === true) {
        showSuccess(data, !body.duplicate, body.planned);
        return;
      }
      if (!res.status || res.status === 200 || (res.status >= 500 && error !== 'server')) {
        showStatus(MSG.uncertain, true);
        setBusy(false);
        return;
      }
      if (res.status === 422 && error === 'phone') {
        showFieldError(phoneError, MSG.phone);
        phone.focus();
        setBusy(false);
        return;
      }
      if (res.status === 422 && error === 'consent') {
        showFieldError(consentError, MSG.consent);
        setBusy(false);
        consent.focus();
        return;
      }
      if (res.status === 422 && error === 'too_fast') {
        if (attempt < 2) {
          var delay = Math.max(1000, stampReadyAt - Date.now() + 150);
          setTimeout(function () { send(data, attempt + 1, stampTries); }, Math.min(delay, 15000));
          return;
        }
        showStatus(MSG.server, true);
        setBusy(false);
        return;
      }
      if (res.status === 422 && error === 'stamp') {
        if (stampTries < 1) {
          // Метка не пришла или устарела: берём свежую. Попытку на «слишком быстро» при этом не тратим.
          loadStamp(true).then(function (fresh) {
            if (!fresh) {
              setBusy(false);
              showStatus(MSG.stamp, true);
              return;
            }
            data.stamp = fresh;
            send(data, attempt, stampTries + 1);
          });
          return;
        }
        showStatus(MSG.stamp, true);
        setBusy(false);
        return;
      }
      if (res.status === 429 && error === 'rate') {
        showStatus(MSG.rate, true);
        setBusy(false);
        return;
      }
      showStatus(MSG.server, true);
      setBusy(false);
    }

    form.addEventListener('submit', function (event) {
      event.preventDefault();
      if (button && button.disabled) return;
      if (!validate()) return;
      var data = collect();
      setBusy(true);
      if (isDemo) {
        setTimeout(function () { showSuccess(data, false); }, 600);
        return;
      }
      loadStamp(false).then(function (issued) {
        return issued || loadStamp(true);
      }).then(function (issued) {
        if (!issued) {
          setBusy(false);
          showStatus(MSG.stamp, true);
          return;
        }
        data.stamp = issued;
        send(data, 0, 0);
      });
    });
    phone.disabled = consent.disabled = button.disabled = false;
    var fallback = form.querySelector('.form-fallback');
    if (fallback) fallback.hidden = true;
    syncPhoneValid();
  }

  campaign();
  var leadForms = $$('form.lead-form');
  leadForms.forEach(setupForm);

  /* Метка времени запрашивается один раз после загрузки только на страницах с формой. */
  if (!isDemo && leadForms.length) loadStamp(false);
})();
