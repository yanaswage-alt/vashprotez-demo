(function () {
  'use strict';

  const page = location.pathname.split('/').pop();
  const home = page === 'index.html' || page === '';
  const query = new URLSearchParams(location.search);
  const documents = 'checklist.html#discharge';
  const smeta = 'articles/smeta-na-protez.html';
  const replacement = 'articles/zamena-gilzy-i-pereprotezirovanie.html';
  const travel = 'articles/pravila-sertifikata-1166-i-proezd-240.html';
  const steps = 'index.html#steps';
  const center = 'index.html#center';
  const guide = 'ipra-guide.html#wording';
  const common = {
    discharge: documents, no_ipra: documents,
    amount: smeta, low_sum: smeta, request: smeta + '#smeta',
    fit: replacement + '#pochemu', replacement, replace: replacement,
    repair: replacement + '#puti', renew: replacement + '#renew',
    old_ipra: guide, clarify: guide, ipra: guide, documents: 'checklist.html#documents',
    program: 'ipra-guide.html#route', has_ipra: 'ipra-guide.html#route'
  };
  const links = {
    ...common,
    scenarios: steps, 'scenarios-title': steps, start: steps, guide: steps, 'guide-title': steps,
    shorts: steps, 'shorts-title': steps, questions: steps, 'audience-title': steps,
    'answer-query': 'index.html#faq', 'phone-bottom': 'index.html#lead-form-hero',
    'note-amount': smeta, 'note-center': center, 'note-travel': travel, 'note-documents': documents,
    nearby: center, region: center, priority: center, service: center, trips: center, visits: center,
    family: travel + '#chto-izmenilos', videos: 'articles.html#videos',
    veterans: steps, veteran: steps, walk: 'index.html#help'
  };
  function destination(fragment) {
    if (page === 'veterans.html') {
      if (['contact', 'cta-title'].includes(fragment)) return 'index.html#contact';
      if (['lead-form-sub', 'phone-sub'].includes(fragment)) return 'index.html#lead-form-hero';
      if (['faq-sub', 'faq-sub-title'].includes(fragment)) return 'index.html#faq-hospital';
      return steps;
    }
    if (page === 'compare.html') {
      const row = fragment.replace(/-(?:a|b|label|note)$/, '');
      if (['extra','offer'].includes(row)) return smeta + '#raschet';
      if (row === 'travel') return travel + '#proezd';
      return center;
    }
    if (page === 'ipra-guide.html') {
      if (fragment === 'plan-docs-title') return common.documents;
      if (['navigator-title','personal-plan'].includes(fragment)) return 'ipra-guide.html#navigator';
      return Object.hasOwn(common,fragment) ? common[fragment] : '';
    }
    if (!home) return '';
    const topic = query.get('topic');
    let key = topic && ['', 'scenarios', 'shorts'].includes(fragment) ? topic : fragment;
    const chat = /^chat-(?:tab|panel)-([1-4])$/.exec(key);
    const tab = /^(?:tab|panel)-(ipra|sum|start|replace)$/.exec(key);
    if (chat) key = ['','discharge','amount','nearby','walk'][chat[1]];
    if (tab) key = {ipra:'ipra', sum:'amount', start:'discharge', replace:'replacement'}[tab[1]];
    return Object.hasOwn(links,key) ? links[key] : '';
  }
  function follow() {
    const target = destination(location.hash.slice(1));
    if (!target) return;
    const url = new URL(target,location.href);
    if (url.pathname === location.pathname || (home && url.pathname.endsWith('index.html'))) {
      history.replaceState(null,'',location.pathname + location.search + url.hash);
      const move = () => document.fonts.ready.then(() => {
        if (location.hash === url.hash) document.getElementById(url.hash.slice(1))?.scrollIntoView({block:'start',behavior:'instant'});
      });
      if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded',move,{once:true});
      else move();
      return;
    }
    if (query.get('demo') === '1') url.searchParams.set('demo','1');
    if (query.get('from') === 'youtube') url.searchParams.set('from','youtube');
    location.replace(url.href);
  }
  follow();
  window.addEventListener('hashchange',follow);
})();
