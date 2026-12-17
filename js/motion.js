(function () {
  'use strict';

  var CFG = window.SITE_CONFIG || {};
  var motionPreference = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)');
  var reduced = !!(motionPreference && motionPreference.matches);
  var entry = new URLSearchParams(location.search);
  var fromYouTube = entry.get('from') === 'youtube';
  if (fromYouTube) {
    document.querySelectorAll('a[href*=".html"]').forEach(function (link) {
      if (link.origin !== location.origin) return;
      var url = new URL(link.href);
      url.searchParams.set('from', 'youtube');
      link.href = url.href;
    });
  }
  if (new URLSearchParams(location.search).get('demo') === '1') {
    Array.prototype.forEach.call(document.querySelectorAll('a[href*=".html"]'), function (link) {
      if (link.origin !== location.origin) return;
      var url = new URL(link.href);
      url.searchParams.set('demo', '1');
      link.href = url.href;
    });
  }

  var cookieBanner = document.querySelector('[data-cookie-banner]');
  function syncCookieState() {
    if (!cookieBanner) return;
    document.body.classList.toggle('cookie-open', !cookieBanner.hidden);
  }
  if (cookieBanner) {
    syncCookieState();
    if ('MutationObserver' in window) {
      new MutationObserver(syncCookieState).observe(cookieBanner, { attributes: true, attributeFilter: ['hidden'] });
    }
    window.setTimeout(syncCookieState, 60);
  }
  var leadForms = document.querySelectorAll('.lead-form');
  if (leadForms.length && 'IntersectionObserver' in window) {
    var formVisibleMap = new Map();
    var fio = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        formVisibleMap.set(entry.target, entry.intersectionRatio >= 0.1);
      });
      var anyVisible = false;
      formVisibleMap.forEach(function (v) { if (v) anyVisible = true; });
      document.body.classList.toggle('form-in-view', anyVisible);
    }, { threshold: 0.1 });
    leadForms.forEach(function (f) { fio.observe(f); });
  }

  var lesson = document.getElementById('lesson-dialog');
  var heroVideo = document.querySelector('[data-hero-video]');
  var heroToggle = document.querySelector('[data-hero-toggle]');
  var wideFilm = heroVideo && window.matchMedia('(min-width: 900px), (min-width: 540px) and (max-height: 520px)');
  var heroMode = '';
  var saveData = !!(navigator.connection && navigator.connection.saveData);
  var heroPaused = reduced || saveData;
  var heroOnScreen = true;

  function updatePlayback() {
    if (!heroVideo) return;
    if (heroPaused || !heroOnScreen || document.hidden || (lesson && lesson.open)) heroVideo.pause();
    else heroVideo.play().catch(function () {});
  }

  function mountHeroVideo() {
    if (!heroVideo) return;
    var mode = wideFilm.matches ? 'desktop' : 'mobile';
    if (mode === heroMode) return;
    heroMode = mode;
    heroVideo.preload = heroPaused ? 'none' : 'metadata';
    heroVideo.poster = heroVideo.getAttribute('data-poster-' + mode);
    heroVideo.src = heroVideo.getAttribute('data-src-' + mode);
    updatePlayback();
  }

  if (heroVideo && heroToggle) {
    var syncToggle = function () {
      heroToggle.hidden = !!heroVideo.error;
      heroToggle.classList.toggle('is-paused', heroVideo.paused);
      heroToggle.setAttribute('aria-label', heroVideo.paused ? 'Воспроизвести видео' : 'Приостановить видео');
      heroToggle.title = heroToggle.getAttribute('aria-label');
    };
    syncToggle();
    heroVideo.addEventListener('loadstart', syncToggle);
    heroVideo.addEventListener('error', syncToggle);
    heroVideo.addEventListener('play', syncToggle);
    heroVideo.addEventListener('pause', syncToggle);
    if (motionPreference && motionPreference.addEventListener) {
      motionPreference.addEventListener('change', function (event) {
        reduced = event.matches;
        if (reduced) {
          heroPaused = true;
          updatePlayback();
        }
      });
    }
    heroToggle.addEventListener('click', function () {
      heroPaused = !heroVideo.paused;
      updatePlayback();
    });
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        heroOnScreen = entries[0].isIntersecting;
        updatePlayback();
      }).observe(heroVideo);
    }
    document.addEventListener('visibilitychange', updatePlayback);
    if (wideFilm.addEventListener) wideFilm.addEventListener('change', mountHeroVideo);
    else wideFilm.addListener(mountHeroVideo);
    mountHeroVideo();
  }

  if (lesson && lesson.showModal) {
    var player = lesson.querySelector('video');
    var lessonClose = lesson.querySelector('button');
    var lessonAction = lesson.querySelector('.lesson-action');
    var lessonTitle = lesson.querySelector('h2');
    var explainer = lesson.querySelector('p');
    document.querySelectorAll('[data-lesson]').forEach(function (link) {
      link.setAttribute('aria-haspopup', 'dialog');
      link.addEventListener('click', function (event) {
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.defaultPrevented) return;
        event.preventDefault();
        var tool = link.closest('.lesson').querySelector('.lesson-tool');
        lessonAction.href = tool.href;
        lessonAction.textContent = link.dataset.go;
        lessonTitle.textContent = link.querySelector('.film-name').textContent;
        player.poster = link.querySelector('img').src;
        explainer.textContent = link.dataset.help;
        player.src = link.href;
        lesson.showModal();
        lessonClose.focus({ preventScroll: true });
        lesson.scrollTop = 0;
        updatePlayback();
        player.play().catch(function () {});
      });
    });
    lessonClose.addEventListener('click', function () { lesson.close(); });
    lesson.addEventListener('click', function (event) {
      if (event.target === lesson || event.target === lessonAction) lesson.close();
    });
    lesson.addEventListener('close', function () {
      player.pause();
      player.removeAttribute('src');
      player.removeAttribute('poster');
      player.load();
      updatePlayback();
    });
    window.addEventListener('pagehide', function () {
      if (lesson.open) lesson.close();
    });
  }

  var sections = document.querySelectorAll('.nav-index');
  function closeSections(outside) {
    sections.forEach(function (item) {
      if (item.open && !item.contains(outside)) item.open = false;
    });
  }
  document.addEventListener('focusin', function (event) { closeSections(event.target); });
  document.addEventListener('click', function (event) {
    closeSections(event.target.closest('a') ? null : event.target);
  });
  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape') {
      var open = document.querySelector('.nav-index[open]');
      if (open) {
        open.open = false;
        open.querySelector('summary').focus({ preventScroll: true });
        event.preventDefault();
      }
    }
  });
  window.addEventListener('pagehide', function () { closeSections(null); });
  var navToggle = document.querySelector('[data-nav-toggle]');
  var navDrawer = document.querySelector('[data-nav-drawer]');
  if (navToggle && navDrawer) {
    function openMenu() {
      if (!navToggle.offsetWidth) {
        var firstSection = document.querySelector('.nav-index');
        if (firstSection) {
          firstSection.open = true;
          firstSection.querySelector('summary').focus({ preventScroll: true });
        }
        return;
      }
      if (navDrawer.open) return;
      navDrawer.showModal();
      navDrawer.scrollTop = 0;
      navToggle.setAttribute('aria-expanded', 'true');
      navDrawer.querySelector('.menu-dismiss').focus({ preventScroll: true });
    }
    navToggle.addEventListener('click', function (event) {
      event.preventDefault();
      openMenu();
    });
    if (location.hash === '#menu') openMenu();
    window.addEventListener('hashchange', function () {
      if (location.hash === '#menu') openMenu();
      else if (navDrawer.open) navDrawer.close();
    });
    navDrawer.addEventListener('close', function () {
      navToggle.setAttribute('aria-expanded', 'false');
      if (location.hash === '#menu') history.replaceState(history.state, '', location.pathname + location.search);
      if (document.activeElement === document.body) navToggle.focus({ preventScroll: true });
    });
    navDrawer.addEventListener('click', function (event) {
      if (event.target.closest('.menu-dismiss')) event.preventDefault();
      if (event.target.closest('a, .menu-dismiss')) {
        navDrawer.close();
      } else if (event.target === navDrawer) {
        var rect = navDrawer.getBoundingClientRect();
        if (event.clientY < rect.top || event.clientY > rect.bottom || event.clientX < rect.left || event.clientX > rect.right) navDrawer.close();
      }
    }, true);
    window.addEventListener('pagehide', function () { if (navDrawer.open) navDrawer.close(); });
  }

  var header = document.querySelector('[data-site-header]');
  var headerInner = document.querySelector('.header-inner');
  if (headerInner && 'ResizeObserver' in window) {
    new ResizeObserver(function () {
      document.documentElement.style.setProperty('--header-h', headerInner.offsetHeight + 'px');
      if (navToggle && navToggle.offsetWidth) closeSections(null);
      else if (navDrawer && navDrawer.open) navDrawer.close();
    }).observe(headerInner);
  }
  var track = document.querySelector('.reading-track > div');
  var reading = document.querySelector('.article-body');
  function onScroll() {
    if (header) header.classList.toggle('is-scrolled', window.scrollY > 8);
    if (track && reading) {
      var end = reading.getBoundingClientRect().bottom + window.scrollY - window.innerHeight;
      var progress = Math.min(1, Math.max(0, window.scrollY / Math.max(1, end)));
      track.style.transform = 'scaleX(' + progress + ')';
    }
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  if (track) {
    window.addEventListener('resize', onScroll);
    window.addEventListener('pageshow', onScroll);
    document.addEventListener('toggle', onScroll, true);
  }
  onScroll();

  /* --- 3. Плавный переход к форме + честная связка MAX --- */
  Array.prototype.forEach.call(document.querySelectorAll('[data-max-cta]'), function (el) {
    if (CFG.maxUrl) {
      el.href = CFG.maxUrl;
      el.target = '_blank';
      el.rel = 'noopener noreferrer';
      el.hidden = false;
    }
  });

  Array.prototype.forEach.call(document.querySelectorAll('.spec-table'), function (table) {
    if (!table.tHead || !table.tBodies.length) return;
    var labels = table.tHead.rows[0].cells;
    Array.prototype.forEach.call(table.tBodies[0].rows, function (row) {
      Array.prototype.forEach.call(row.cells, function (cell, i) {
        if (cell.tagName === 'TD' && labels[i]) cell.dataset.caption = labels[i].textContent.trim();
      });
    });
    table.classList.add('with-captions');
  });

  Array.prototype.forEach.call(document.querySelectorAll('.contents a'), function (link) {
    link.addEventListener('click', function (event) {
      if (!event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) link.closest('details').open = false;
    });
  });

  var phoneField = document.querySelector('.lead-form input[type=tel]');
  if (phoneField && window.visualViewport) {
    var viewport = window.visualViewport;
    viewport.addEventListener('resize', function () {
      if (document.activeElement !== phoneField || viewport.scale !== 1 || window.innerHeight - viewport.height < 120) return;
      var top = phoneField.form.getBoundingClientRect().top - viewport.offsetTop;
      var bottom = phoneField.form.querySelector('[type=submit]').getBoundingClientRect().bottom - viewport.offsetTop;
      if (top > 0 && bottom + 24 > viewport.height && bottom - top + 24 < viewport.height) {
        phoneField.form.scrollIntoView({ block: 'center', behavior: 'instant' });
      }
    });
  }

  document.querySelectorAll('[data-scroll-form]').forEach(function (link) {
    link.addEventListener('click', function (event) {
      if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
      var form = document.getElementById(link.hash.slice(1));
      if (!form) return;
      event.preventDefault();
      var input = form.querySelector('input[name="phone"]');
      var target = input || form.querySelector('.form-success h2') || form;
      var distance = Math.abs(target.getBoundingClientRect().top - window.innerHeight / 2);
      var jump = reduced || distance > window.innerHeight * 1.5;
      var alignForm = input && window.innerWidth < 700 &&
        input.getBoundingClientRect().bottom - form.getBoundingClientRect().top < window.innerHeight * 0.55;
      (alignForm ? form : target).scrollIntoView({
        behavior: jump ? 'instant' : 'smooth',
        block: alignForm ? 'start' : 'center'
      });
      if (target !== form && !target.disabled) {
        try { target.focus({ preventScroll: true }); } catch (e) { target.focus(); }
      }
    });
  });

  function wireTabs(tablistSelector, onSelect) {
    var tablist = document.querySelector(tablistSelector);
    if (!tablist) return;
    var tabs = Array.prototype.slice.call(tablist.querySelectorAll('[role="tab"]'));
    function activate(tab, moveFocus) {
      tabs.forEach(function (t) {
        var selected = t === tab;
        t.setAttribute('aria-selected', selected ? 'true' : 'false');
        t.tabIndex = selected ? 0 : -1;
        var ctrl = t.getAttribute('aria-controls');
        var panel = ctrl ? document.getElementById(ctrl) : null;
        if (panel) panel.hidden = ctrl !== tab.getAttribute('aria-controls');
      });
      if (onSelect) onSelect(tab);
      if (moveFocus) tab.focus();
    }
    tabs.forEach(function (tab, i) {
      tab.addEventListener('click', function () { activate(tab, false); });
      tab.addEventListener('keydown', function (e) {
        var next = -1;
        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = (i + 1) % tabs.length;
        else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = (i - 1 + tabs.length) % tabs.length;
        else if (e.key === 'Home') next = 0;
        else if (e.key === 'End') next = tabs.length - 1;
        if (next >= 0) { e.preventDefault(); activate(tabs[next], true); }
      });
    });
  }

  wireTabs('[data-day-tabs]');
  if (document.getElementById('catalog')) {
    var catalogLinks = {
      daily: 'catalog', 'daily-title': 'catalog', 'own-question': 'catalog',
      walk: 'catalog', stroll: 'catalog', grip: 'hand', play: 'child', comfort: 'replace'
    };
    function followOldCatalogLink() {
      var key = location.hash.slice(1).replace(/^fit-/, '');
      if (!Object.hasOwn(catalogLinks, key)) return;
      var target = document.getElementById(catalogLinks[key]);
      history.replaceState(history.state, '', '#' + target.id);
      document.fonts.ready.then(function () {
        if (location.hash === '#' + target.id) target.scrollIntoView({ block: 'start', behavior: 'instant' });
      });
    }
    window.addEventListener('hashchange', followOldCatalogLink);
    followOldCatalogLink();
  }

  function openLinkedAnswer() {
    var target = document.getElementById(location.hash.slice(1));
    if (target && target.matches('main details[name="faq"]')) target.open = true;
  }
  window.addEventListener('hashchange', openLinkedAnswer);
  openLinkedAnswer();

  var cinema = document.querySelector('[data-cinema]');
  if (cinema) {
    var catalogLink = cinema.querySelector('.cinema-link');
    wireTabs('[data-model-tabs]', function (tab) {
      cinema.querySelector('#model-panel').setAttribute('aria-labelledby', tab.id);
      ['title', 'class', 'desc'].forEach(function (key) {
        cinema.querySelector('[data-cinema-' + key + ']').textContent = tab.getAttribute('data-' + key);
      });
      catalogLink.hash = tab.getAttribute('data-catalog');
    });
  }

  var stages = document.querySelectorAll('.tl-item');
  Array.prototype.forEach.call(stages, function (step) {
    step.addEventListener('toggle', function () {
      if (!step.open) return;
      Array.prototype.forEach.call(stages, function (other) {
        if (other !== step) other.open = false;
      });
    });
  });
  Array.prototype.forEach.call(document.querySelectorAll('details[name] > summary'), function (summary) {
    summary.addEventListener('click', function () {
      if (summary.parentElement.open || !header) return;
      requestAnimationFrame(function () {
        if (summary.parentElement.open && summary.getBoundingClientRect().top < header.offsetHeight) {
          window.scrollBy({ top: summary.getBoundingClientRect().top - header.offsetHeight - 10, behavior: 'instant' });
        }
      });
    });
  });
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape' || e.defaultPrevented) return;
    var disclosure = e.target.closest('details[open]');
    if (!disclosure) return;
    disclosure.open = false;
    disclosure.querySelector('summary').focus();
  });

  document.querySelectorAll('.article-toc a, .policy-toc a, .policy-shortcuts a, .reading-return a[href^="#"], .policy-return').forEach(function (link) {
    link.addEventListener('click', function (event) {
      if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
      var target = document.getElementById(link.hash.slice(1));
      if (!target) return;
      var disclosure = link.closest('details');
      if (disclosure) disclosure.open = false;
      if (target.matches('details')) {
        target.open = true;
        target = target.querySelector('summary');
      } else target.tabIndex = -1;
      target.focus({preventScroll:true});
    });
  });
  var tocLinks = document.querySelectorAll('.article-toc a');
  var currentChapter = -1;
  if (tocLinks.length) {
    var toc = document.querySelector('.article-toc');
    var chapterButton = toc.querySelector('.chapter-toggle');
    var closeChapters = function () {
      chapterButton.setAttribute('aria-expanded', 'false');
    };
    if (chapterButton) {
      chapterButton.hidden = false;
      chapterButton.addEventListener('click', function () {
        var opening = chapterButton.getAttribute('aria-expanded') !== 'true';
        chapterButton.setAttribute('aria-expanded', String(opening));
        if (opening) {
          var list = toc.querySelector('ol');
          var current = list.querySelector('[aria-current]');
          list.scrollTop = current ? current.offsetTop - list.clientHeight / 3 : 0;
        }
      });
      document.addEventListener('keydown', function (event) {
        if (event.key === 'Escape' && chapterButton.getAttribute('aria-expanded') === 'true') {
          closeChapters();
          chapterButton.focus({ preventScroll: true });
        }
      });
      document.addEventListener('click', function (event) {
        if (!chapterButton.contains(event.target)) closeChapters();
      });
      document.addEventListener('focusin', function (event) {
        if (!toc.contains(event.target)) closeChapters();
      });
      window.addEventListener('hashchange', closeChapters);
      var wideArticle = window.matchMedia('(min-width: 900px)');
      if (wideArticle.addEventListener) wideArticle.addEventListener('change', closeChapters);
    }
    var chapters = Array.prototype.map.call(tocLinks, function (a) {
      return document.getElementById(a.hash.slice(1));
    });
    function updateChapter() {
      var active = 0;
      chapters.forEach(function (section, i) {
        if (section && section.getBoundingClientRect().top <= header.offsetHeight + 92) active = i;
      });
      if (currentChapter === active) return;
      currentChapter = active;
      if (chapterButton) {
        var heading = tocLinks[active].textContent.trim();
        chapterButton.querySelector('span').textContent = heading;
        chapterButton.setAttribute('aria-label', 'Содержание статьи. ' + heading);
      }
      Array.prototype.forEach.call(tocLinks, function (a, i) {
        if (i === active) a.setAttribute('aria-current', 'location');
        else a.removeAttribute('aria-current');
      });
    }
    window.addEventListener('scroll', updateChapter, { passive: true });
    window.addEventListener('resize', updateChapter);
    updateChapter();
  }
})();
