/* Interface do beta fechado. A lógica de estado mora em logic.js. */
(function () {
  if (typeof document === 'undefined' || !window.GookiLogic) return;

  const logic = window.GookiLogic;
  const escapeHtml = logic.escapeHtml;
  const state = {
    tab: 'inicio',
    filter: 'todas',
    draft: '',
    commentDraft: '',
    modal: null,
    focusModal: false,
    notice: '',
    noticeTone: ''
  };

  const store = logic.createStore(openStorage());
  let deferredPrompt = null;

  function openStorage() {
    try {
      const probe = '__gooki_probe__';
      window.localStorage.setItem(probe, '1');
      window.localStorage.removeItem(probe);
      return window.localStorage;
    } catch (err) {
      return logic.memoryStorage();
    }
  }

  function safeColor(color) {
    return /^#[0-9A-F]{6}$/i.test(color) ? color : '#3A2412';
  }

  function artClass(recipe, index) {
    if (recipe.category === 'paes') return 'art-green';
    if (recipe.category === 'lanches') return 'art-yellow';
    return index % 2 === 0 ? 'art-orange' : 'art-yellow';
  }

  function artSvg() {
    return '<svg viewBox="0 0 120 72" aria-hidden="true" focusable="false">' +
      '<circle cx="60" cy="40" r="22" fill="#FFFBF6"></circle>' +
      '<circle cx="48" cy="42" r="7" fill="#F58444"></circle>' +
      '<circle cx="60" cy="46" r="7" fill="#F2B140"></circle>' +
      '<circle cx="72" cy="42" r="7" fill="#ABC743"></circle>' +
      '</svg>';
  }

  function heartIcon(on) {
    const fill = on ? 'currentColor' : 'none';
    return '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">' +
      '<path d="M12 19s-7-4.4-7-8.2C5 8.2 6.7 6.5 8.8 6.5c1.2 0 2.2.6 3.2 1.7 1-1.1 2-1.7 3.2-1.7 2.1 0 3.8 1.7 3.8 4.3C19 14.6 12 19 12 19z" fill="' + fill + '" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"></path>' +
      '</svg>';
  }

  function pulseClass(on) {
    return on ? ' is-priority' : '';
  }

  function ringSvg(score, color) {
    const radius = 15.5;
    const circ = 2 * Math.PI * radius;
    const pct = Math.max(0, Math.min(5, score)) / 5;
    const dash = (pct * circ).toFixed(2);
    const gap = circ.toFixed(2);
    return '<svg class="ring" viewBox="0 0 42 42" aria-hidden="true" focusable="false">' +
      '<circle cx="21" cy="21" r="15.5" fill="none" stroke="#3A2412" stroke-opacity="0.15" stroke-width="3.5"></circle>' +
      '<circle cx="21" cy="21" r="15.5" fill="none" stroke="' + safeColor(color) + '" stroke-width="3.5" stroke-linecap="round" stroke-dasharray="' + dash + ' ' + gap + '" transform="rotate(-90 21 21)"></circle>' +
      '</svg>';
  }

  function rings(checkin) {
    return logic.DIMENSIONS.map(function (dim) {
      const score = checkin.scores[dim.id];
      const caption = score ? score + ' de 5' : 'ainda não';
      return '<span class="ring-wrap">' +
        ringSvg(score || 0, dim.color) +
        '<span class="ring-label">' + escapeHtml(dim.short) + '</span>' +
        '<span class="ring-caption">' + escapeHtml(caption) + '</span>' +
        '</span>';
    }).join('');
  }

  function chartLabel(checkin) {
    const parts = logic.DIMENSIONS.map(function (dim) {
      const score = checkin.scores[dim.id];
      return dim.label + ': ' + (score ? score + ' de 5' : 'ainda não');
    });
    return 'Retrato da semana. ' + parts.join('. ') + '.';
  }

  function favoriteButton(recipe, on) {
    const label = (on ? 'Remover dos guardados: ' : 'Guardar receita: ') + recipe.title;
    return '<button type="button" class="icon-btn" data-action="favorite" data-id="' + escapeHtml(recipe.id) + '" aria-pressed="' + (on ? 'true' : 'false') + '" aria-label="' + escapeHtml(label) + '">' + heartIcon(on) + '</button>';
  }

  function reactionButton(post, type, label, author) {
    const names = post.reactions[type];
    const on = names.indexOf(author) !== -1;
    const count = names.length ? ' · ' + names.length : '';
    return '<button type="button" class="react" data-action="react" data-id="' + escapeHtml(post.id) + '" data-reaction="' + type + '" aria-pressed="' + (on ? 'true' : 'false') + '">' + escapeHtml(label) + count + '</button>';
  }

  function noticeHtml() {
    if (!state.notice || !state.modal) return '';
    const cls = state.noticeTone === 'alert' ? 'status-alert' : 'status-line';
    return '<p class="' + cls + '" role="status">' + escapeHtml(state.notice) + '</p>';
  }

  function modalShell(kicker, title, bodyHtml) {
    return '<div class="overlay" data-action="close">' +
      '<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="modal-title" data-action="noop">' +
        '<div class="sheet-top">' +
          '<div><p class="kicker">' + escapeHtml(kicker) + '</p><h2 id="modal-title">' + escapeHtml(title) + '</h2></div>' +
          '<button type="button" class="icon-btn close-btn" data-action="close" aria-label="Fechar"><span aria-hidden="true">×</span></button>' +
        '</div>' +
        noticeHtml() +
        bodyHtml +
      '</div></div>';
  }

  function renderHomeMeetup(model) {
    if (!model.next) {
      return '<article class="priority-card plain-card"><p class="kicker">Encontros</p><span class="card-title">Agenda em pausa</span><span class="card-text">Quando surgir uma roda em Salvador ou online, ela aparece aqui.</span></article>';
    }
    const meetup = model.next;
    const confirmed = model.rsvps[meetup.id] === true;
    const pulse = state.tab === 'inicio' && logic.shouldPulse('inicio', 'meetup', model.priorities);
    const surface = pulse ? 'card-orange' : 'plain-card';
    return '<button type="button" class="priority-card ' + surface + pulseClass(pulse) + '" data-action="open-meetup" data-id="' + escapeHtml(meetup.id) + '">' +
      '<span class="kicker">Próximo encontro · ' + escapeHtml(meetup.city) + '</span>' +
      '<span class="card-title">' + escapeHtml(meetup.title) + '</span>' +
      '<span class="card-text">' + escapeHtml(logic.formatWhen(meetup.startsAt)) + '</span>' +
      '<span class="card-text">' + (confirmed ? 'Presença confirmada' : 'Toque para ver e confirmar') + '</span>' +
      '</button>';
  }

  function renderHomeCheckin(model) {
    const pulse = state.tab === 'inicio' && logic.shouldPulse('inicio', 'checkin', model.priorities);
    const surface = pulse ? 'card-green' : 'plain-card';
    const text = model.checkin.completed
      ? 'Semana guardada. Toque se quiser ajustar.'
      : 'Alimentação leve, energia, descanso e movimento.';
    return '<button type="button" class="priority-card ' + surface + pulseClass(pulse) + '" data-action="go" data-target="jornada">' +
      '<span class="kicker">Check-in da semana</span>' +
      '<span class="card-title">' + escapeHtml(model.week.label) + '</span>' +
      '<span class="card-text">' + escapeHtml(text) + '</span>' +
      '</button>';
  }

  function renderInicio(model) {
    const calm = model.priorities.length === 0;
    const lede = calm
      ? 'Você já cuidou do que era prioridade nesta semana.'
      : 'A comunidade está aqui, no seu ritmo.';
    return '<h1>' + escapeHtml(model.greeting) + '</h1>' +
      '<p class="lede">' + escapeHtml(lede) + '</p>' +
      '<div class="home-cards">' + renderHomeMeetup(model) + renderHomeCheckin(model) + '</div>' +
      '<button type="button" class="chart-btn" data-action="go" data-target="jornada" aria-label="' + escapeHtml(chartLabel(model.checkin)) + '">' +
        '<span class="kicker">Retrato da semana</span>' +
        '<span class="rings">' + rings(model.checkin) + '</span>' +
      '</button>';
  }

  function renderEncontros(model) {
    const cards = model.meetups.map(function (meetup) {
      const confirmed = model.rsvps[meetup.id] === true;
      const isNext = model.next && model.next.id === meetup.id;
      const pulse = isNext && state.tab === 'encontros' && logic.shouldPulse('encontros', 'meetup', model.priorities);
      const surface = pulse ? ' card-orange' : '';
      const mode = logic.modeLabel(meetup.mode);
      const kicker = mode.toLowerCase() === String(meetup.city).toLowerCase()
        ? meetup.city
        : meetup.city + ' · ' + mode;
      return '<button type="button" class="meetup-card' + surface + pulseClass(pulse) + '" data-action="open-meetup" data-id="' + escapeHtml(meetup.id) + '">' +
        '<span class="kicker">' + escapeHtml(kicker) + '</span>' +
        '<span class="card-title">' + escapeHtml(meetup.title) + '</span>' +
        '<span class="card-text">' + escapeHtml(logic.formatWhen(meetup.startsAt)) + '</span>' +
        '<span class="card-text">' + escapeHtml(meetup.summary) + '</span>' +
        '<span class="card-text">' + (confirmed ? 'Presença confirmada' : 'Confirme sua presença') + '</span>' +
        '</button>';
    }).join('');
    return '<h1>Encontros</h1><p class="lede">Rodas em Salvador e online, no tamanho de uma conversa.</p><div class="stack">' + cards + '</div>';
  }

  function renderReceitas(model) {
    const filters = logic.FILTERS.map(function (filter) {
      const on = state.filter === filter.id;
      return '<button type="button" class="filter" data-action="filter" data-filter="' + escapeHtml(filter.id) + '" aria-pressed="' + (on ? 'true' : 'false') + '">' + escapeHtml(filter.label) + '</button>';
    }).join('');
    const cards = model.recipes.map(function (recipe, index) {
      const fav = model.favorites[recipe.id] === true;
      return '<article class="recipe">' +
        '<button type="button" class="recipe-open" data-action="open-recipe" data-id="' + escapeHtml(recipe.id) + '">' +
          '<span class="art ' + artClass(recipe, index) + '">' + artSvg() + '</span>' +
          '<span class="recipe-copy"><span class="card-title">' + escapeHtml(recipe.title) + '</span><span class="card-text">' + escapeHtml(recipe.summary) + '</span></span>' +
        '</button>' +
        favoriteButton(recipe, fav) +
        '</article>';
    }).join('');
    const empty = model.recipes.length ? '' : '<p class="empty">Nenhuma receita nesta seleção.</p>';
    return '<h1>Receitas</h1>' +
      '<p class="lede">Cozinha caseira, sem glúten, sem leite e sem açúcar refinado.</p>' +
      '<div class="filters" role="group" aria-label="Filtrar receitas">' + filters + '</div>' +
      '<div class="stack">' + cards + '</div>' + empty;
  }

  function renderPostCard(post, model) {
    const comments = post.comments.length ? ' · ' + post.comments.length : '';
    return '<article class="post">' +
      '<button type="button" class="post-open" data-action="open-post" data-id="' + escapeHtml(post.id) + '">' +
        '<span class="kicker">' + escapeHtml(post.author) + ' · ' + escapeHtml(logic.formatStamp(post.createdAt, model.date)) + '</span>' +
        '<span class="card-text user-text">' + escapeHtml(post.text) + '</span>' +
      '</button>' +
      '<div class="reactions">' +
        reactionButton(post, 'amei', 'Amei', model.author) +
        reactionButton(post, 'forca', 'Força', model.author) +
        '<button type="button" class="text-link" data-action="open-post" data-id="' + escapeHtml(post.id) + '">Conversar' + comments + '</button>' +
      '</div></article>';
  }

  function renderMural(model) {
    const authors = logic.AUTHORS.map(function (name) {
      const on = name === model.author;
      return '<button type="button" class="filter" data-action="author" data-author="' + escapeHtml(name) + '" aria-pressed="' + (on ? 'true' : 'false') + '">' + escapeHtml(name) + '</button>';
    }).join('');
    const list = model.posts.length
      ? '<div class="stack">' + model.posts.map(function (post) { return renderPostCard(post, model); }).join('') + '</div>'
      : '<div class="empty"><div class="seeds" aria-hidden="true"><span class="seed seed-a"></span><span class="seed seed-b"></span><span class="seed seed-c"></span></div><p>O mural ainda está em silêncio. O primeiro recado pode ser seu.</p></div>';
    return '<h1>Mural</h1>' +
      '<p class="lede">Um recado curto já aquece o beta.</p>' +
      '<div class="composer">' +
        '<p class="field-label">Quem está falando</p>' +
        '<div class="filters" role="group" aria-label="Autor do recado">' + authors + '</div>' +
        '<label class="field-label" for="composer">Seu recado</label>' +
        '<textarea id="composer" maxlength="500">' + escapeHtml(state.draft) + '</textarea>' +
        '<button type="button" class="btn" data-action="publish">Publicar</button>' +
      '</div>' + list;
  }

  function renderJornada(model) {
    const dots = logic.DIMENSIONS.map(function (dim) {
      const current = model.checkin.scores[dim.id];
      const buttons = [1, 2, 3, 4, 5].map(function (value) {
        const on = current === value;
        return '<button type="button" class="dot" data-action="score" data-dim="' + dim.id + '" data-value="' + value + '" aria-pressed="' + (on ? 'true' : 'false') + '" aria-label="' + escapeHtml(dim.label) + ' ' + value + ' de 5">' + value + '</button>';
      }).join('');
      return '<fieldset class="dim"><legend>' + escapeHtml(dim.label) + '</legend><p class="hint">' + escapeHtml(dim.hint) + '</p><div class="dots">' + buttons + '</div></fieldset>';
    }).join('');
    const note = model.checkin.completed ? '<p class="done-note">Semana guardada. Você pode ajustar quando quiser.</p>' : '';
    return '<h1>Jornada</h1>' +
      '<p class="lede">Um retrato simples da semana, sem cobrança.</p>' +
      '<p class="kicker">' + escapeHtml(model.week.label) + '</p>' +
      '<div class="rings" role="img" aria-label="' + escapeHtml(chartLabel(model.checkin)) + '">' + rings(model.checkin) + '</div>' +
      note +
      '<div class="stack">' + dots + '</div>' +
      '<div class="actions">' +
        '<button type="button" class="btn" data-action="save-checkin">Guardar semana</button>' +
        '<button type="button" class="btn btn-quiet" data-action="roadmap">O que vem depois</button>' +
      '</div>';
  }

  function renderMeetupModal(model, id) {
    const meetup = model.meetups.find(function (item) { return item.id === id; });
    if (!meetup) return '';
    const confirmed = model.rsvps[meetup.id] === true;
    const label = confirmed ? 'Presença confirmada' : 'Confirmar presença';
    const body = '<p>' + escapeHtml(logic.formatWhen(meetup.startsAt)) + '</p>' +
      '<p>' + escapeHtml(meetup.place) + '</p>' +
      '<p class="pill">' + escapeHtml(logic.modeLabel(meetup.mode)) + '</p>' +
      '<p>' + escapeHtml(meetup.details) + '</p>' +
      '<button type="button" class="btn" data-action="rsvp" data-id="' + escapeHtml(meetup.id) + '" aria-pressed="' + (confirmed ? 'true' : 'false') + '">' + label + '</button>';
    return modalShell('Encontro', meetup.title, body);
  }

  function renderRecipeModal(model, id) {
    const recipe = logic.RECIPES.find(function (item) { return item.id === id; });
    if (!recipe) return '';
    const fav = model.favorites[recipe.id] === true;
    const tags = recipe.tags.map(function (tag) { return '<li class="pill">' + escapeHtml(tag) + '</li>'; }).join('');
    const ingredients = recipe.ingredients.map(function (item) { return '<li>' + escapeHtml(item) + '</li>'; }).join('');
    const steps = recipe.steps.map(function (item) { return '<li>' + escapeHtml(item) + '</li>'; }).join('');
    const body = '<p>' + escapeHtml(recipe.minutes) + ' min · ' + escapeHtml(recipe.yieldLabel) + '</p>' +
      '<ul class="taglist">' + tags + '</ul>' +
      '<p>' + escapeHtml(recipe.promise) + '</p>' +
      favoriteButton(recipe, fav) +
      '<h3>Ingredientes</h3><ul class="ing">' + ingredients + '</ul>' +
      '<h3>Preparo</h3><ol class="steps">' + steps + '</ol>' +
      '<p class="note">Receita de cozinha caseira para a comunidade. Confira os rótulos: sem glúten, sem leite e sem açúcar refinado.</p>';
    return modalShell('Receita', recipe.title, body);
  }

  function renderPostModal(model, id) {
    const post = model.posts.find(function (item) { return item.id === id; });
    if (!post) return '';
    const comments = post.comments.length
      ? post.comments.map(function (comment) {
        return '<li class="comment"><p class="kicker">' + escapeHtml(comment.author) + ' · ' + escapeHtml(logic.formatStamp(comment.createdAt, model.date)) + '</p><p class="user-text">' + escapeHtml(comment.text) + '</p></li>';
      }).join('')
      : '<li class="comment"><p>Ainda sem comentários. Pode ser o primeiro.</p></li>';
    const body = '<p class="kicker">' + escapeHtml(post.author) + ' · ' + escapeHtml(logic.formatStamp(post.createdAt, model.date)) + '</p>' +
      '<p class="user-text">' + escapeHtml(post.text) + '</p>' +
      '<div class="reactions">' + reactionButton(post, 'amei', 'Amei', model.author) + reactionButton(post, 'forca', 'Força', model.author) + '</div>' +
      '<h3>Comentários</h3><ul class="comments">' + comments + '</ul>' +
      '<label class="field-label" for="comment-draft">Seu comentário como ' + escapeHtml(model.author) + '</label>' +
      '<textarea id="comment-draft" maxlength="500">' + escapeHtml(state.commentDraft) + '</textarea>' +
      '<button type="button" class="btn" data-action="comment" data-id="' + escapeHtml(post.id) + '">Comentar</button>';
    return modalShell('Mural', 'Recado de ' + post.author, body);
  }

  function renderRoadmapModal() {
    const cards = logic.ROADMAP.map(function (item) {
      const tone = item.tone === 'green' || item.tone === 'yellow' || item.tone === 'quiet' ? item.tone : 'quiet';
      return '<article class="fase"><p class="pill pill-' + tone + '">' + escapeHtml(item.status) + '</p><h3>' + escapeHtml(item.fase) + ' · ' + escapeHtml(item.title) + '</h3><p>' + escapeHtml(item.text) + '</p></article>';
    }).join('');
    return modalShell('Caminho', 'O que vem depois', '<div class="stack">' + cards + '</div>');
  }

  function renderMetricsModal() {
    const metrics = store.getMetrics();
    const tabVisits = logic.TABS.reduce(function (sum, tab) { return sum + metrics.tabs[tab]; }, 0);
    const recipeOpens = Object.keys(metrics.recipeOpens).reduce(function (sum, id) { return sum + metrics.recipeOpens[id]; }, 0);
    const tiles = [
      [tabVisits, 'Visitas às abas'],
      [recipeOpens, 'Receitas abertas'],
      [metrics.rsvpConfirms, 'Presenças'],
      [metrics.posts, 'Publicações'],
      [metrics.installClicks, 'Toques em instalar']
    ].map(function (tile) {
      return '<article class="metric"><strong>' + tile[0] + '</strong><span>' + escapeHtml(tile[1]) + '</span></article>';
    }).join('');
    const json = escapeHtml(JSON.stringify(store.exportMetrics(), null, 2));
    const body = '<p>Nada disso sai do aparelho. É um registro local, para o teste.</p>' +
      '<div class="metric-grid">' + tiles + '</div>' +
      '<div class="actions"><button type="button" class="btn" data-action="download-metrics">Baixar JSON</button>' +
      '<button type="button" class="btn btn-quiet" data-action="copy-metrics">Copiar JSON</button></div>' +
      '<pre class="metrics-json">' + json + '</pre>';
    return modalShell('Beta', 'Métricas do Beta', body);
  }

  function renderInstallModal() {
    const installed = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
    const lead = installed
      ? 'Este aparelho já está com o Gooki na tela inicial.'
      : 'O beta cabe na tela inicial, como um aplicativo.';
    const body = '<p>' + escapeHtml(lead) + '</p>' +
      '<h3>Android</h3><ol class="steps"><li>Toque em Instalar no celular.</li><li>Se o navegador não oferecer a instalação, abra o menu dos três pontinhos.</li><li>Escolha Instalar app ou Adicionar à tela inicial.</li></ol>' +
      '<h3>iPhone</h3><ol class="steps"><li>Abra este endereço no Safari.</li><li>Toque em Compartilhar.</li><li>Escolha Adicionar à Tela de Início e confirme.</li></ol>' +
      '<p>Quando o beta estiver no ar, o endereço é app.gooki.com.br.</p>';
    return modalShell('App', 'Instalar no celular', body);
  }

  function renderModal(model) {
    if (!state.modal) return '';
    if (state.modal.type === 'meetup') return renderMeetupModal(model, state.modal.id);
    if (state.modal.type === 'recipe') return renderRecipeModal(model, state.modal.id);
    if (state.modal.type === 'post') return renderPostModal(model, state.modal.id);
    if (state.modal.type === 'roadmap') return renderRoadmapModal();
    if (state.modal.type === 'metrics') return renderMetricsModal();
    if (state.modal.type === 'install') return renderInstallModal();
    return '';
  }

  function snapshot() {
    const date = new Date();
    const week = logic.weekInfo(date);
    const rsvps = store.getRsvps();
    const checkin = store.getCheckin(week.id);
    return {
      date: date,
      greeting: logic.greeting(date),
      week: week,
      rsvps: rsvps,
      favorites: store.getFavorites(),
      posts: store.getPosts(),
      checkin: checkin,
      author: store.getAuthor(),
      priorities: logic.priorities({ date: date, rsvps: rsvps, checkin: checkin }),
      next: logic.nextMeetup(date),
      meetups: logic.MEETUPS,
      recipes: logic.filterRecipes(state.filter)
    };
  }

  function paintStatus() {
    const el = document.getElementById('status');
    if (!el) return;
    const show = state.modal ? '' : state.notice;
    el.textContent = show;
    el.classList.toggle('status-alert', !state.modal && state.noticeTone === 'alert' && Boolean(state.notice));
  }

  function focusIn(selector) {
    if (!selector) return;
    const scoped = document.querySelector('#modal-root ' + selector);
    const el = scoped || document.querySelector(selector);
    if (el && typeof el.focus === 'function') el.focus();
  }

  function render(focusSelector) {
    const model = snapshot();
    document.getElementById('panel-inicio').innerHTML = renderInicio(model);
    document.getElementById('panel-encontros').innerHTML = renderEncontros(model);
    document.getElementById('panel-receitas').innerHTML = renderReceitas(model);
    document.getElementById('panel-mural').innerHTML = renderMural(model);
    document.getElementById('panel-jornada').innerHTML = renderJornada(model);
    document.getElementById('modal-root').innerHTML = renderModal(model);
    document.querySelectorAll('nav [data-tab]').forEach(function (btn) {
      if (btn.dataset.tab === state.tab) btn.setAttribute('aria-current', 'page');
      else btn.removeAttribute('aria-current');
    });
    document.querySelectorAll('[data-panel]').forEach(function (panel) {
      panel.hidden = panel.dataset.panel !== state.tab;
    });
    document.body.classList.toggle('is-locked', Boolean(state.modal));
    const locked = Boolean(state.modal);
    const app = document.querySelector('.app');
    const tabs = document.querySelector('.tabbar');
    if (app) {
      app.inert = locked;
      app.setAttribute('aria-hidden', locked ? 'true' : 'false');
    }
    if (tabs) {
      tabs.inert = locked;
      tabs.setAttribute('aria-hidden', locked ? 'true' : 'false');
    }
    const titles = { inicio: 'Início', encontros: 'Encontros', receitas: 'Receitas', mural: 'Mural', jornada: 'Jornada' };
    document.title = titles[state.tab] + ' · Comunidade e Bem-Estar Gooki';
    paintStatus();
    if (state.focusModal) {
      const closeBtn = document.querySelector('#modal-root [data-action="close"]');
      if (closeBtn) closeBtn.focus();
      state.focusModal = false;
    }
    if (focusSelector) focusIn(focusSelector);
  }

  function setStatus(message, tone, focusSelector) {
    state.notice = message || '';
    state.noticeTone = tone === 'alert' ? 'alert' : '';
    render(focusSelector);
  }

  function setTab(tab) {
    if (logic.TABS.indexOf(tab) === -1) return;
    const changed = state.tab !== tab;
    if (changed) {
      const result = store.trackTab(tab);
      if (!result.ok) {
        setStatus(result.error, 'alert');
        return;
      }
      state.tab = tab;
    }
    state.modal = null;
    state.notice = '';
    state.noticeTone = '';
    render();
    if (changed) window.scrollTo(0, 0);
  }

  function openModal(modal) {
    state.modal = modal;
    state.focusModal = true;
    state.notice = '';
    state.noticeTone = '';
    render();
  }

  function closeModal() {
    state.modal = null;
    render();
    const tab = document.getElementById('tab-' + state.tab);
    if (tab) tab.focus();
  }

  function publishPost() {
    const field = document.getElementById('composer');
    const text = field ? field.value : state.draft;
    const result = store.addPost({ author: store.getAuthor(), text: text });
    if (!result.ok) {
      state.draft = text;
      setStatus(result.error, 'alert', '#composer');
      return;
    }
    state.draft = '';
    setStatus('Recado publicado.', '', '#composer');
  }

  function publishComment(postId) {
    const field = document.getElementById('comment-draft');
    const text = field ? field.value : state.commentDraft;
    const result = store.addComment(postId, { author: store.getAuthor(), text: text });
    if (!result.ok) {
      state.commentDraft = text;
      setStatus(result.error, 'alert', '#comment-draft');
      return;
    }
    state.commentDraft = '';
    setStatus('Comentário publicado.', '', '#comment-draft');
  }

  function onInstall() {
    if (!deferredPrompt) {
      store.trackInstall('ajuda');
      openModal({ type: 'install' });
      return;
    }
    const promptEvent = deferredPrompt;
    deferredPrompt = null;
    store.trackInstall('prompt');
    let choice;
    try {
      choice = promptEvent.prompt();
    } catch (err) {
      openModal({ type: 'install' });
      return;
    }
    Promise.resolve(choice).then(function () {
      return promptEvent.userChoice;
    }).catch(function () {
      openModal({ type: 'install' });
    });
  }

  function downloadMetrics() {
    const text = JSON.stringify(store.exportMetrics(), null, 2);
    const blob = new Blob([text], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'gooki-beta-metricas.json';
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1200);
    setStatus('Arquivo de métricas pronto.');
  }

  function copyMetrics() {
    const text = JSON.stringify(store.exportMetrics(), null, 2);
    if (!navigator.clipboard || !navigator.clipboard.writeText) {
      setStatus('Não deu para copiar. Baixe o arquivo.', 'alert');
      return;
    }
    navigator.clipboard.writeText(text).then(function () {
      setStatus('JSON copiado.');
    }).catch(function () {
      setStatus('Não deu para copiar. Baixe o arquivo.', 'alert');
    });
  }

  function onClick(event) {
    const tabBtn = event.target.closest('[data-tab]');
    if (tabBtn && tabBtn.dataset.tab) {
      setTab(tabBtn.dataset.tab);
      return;
    }
    const el = event.target.closest('[data-action]');
    if (!el) return;
    const action = el.dataset.action;
    if (action === 'noop') return;
    if (action === 'close') { closeModal(); return; }
    if (action === 'install') { onInstall(); return; }
    if (action === 'metrics') { openModal({ type: 'metrics' }); return; }
    if (action === 'download-metrics') { downloadMetrics(); return; }
    if (action === 'copy-metrics') { copyMetrics(); return; }
    if (action === 'go') { setTab(el.dataset.target); return; }
    if (action === 'open-meetup') { openModal({ type: 'meetup', id: el.dataset.id }); return; }
    if (action === 'open-recipe') {
      const tracked = store.trackRecipeOpen(el.dataset.id);
      if (!tracked.ok) { setStatus(tracked.error, 'alert'); return; }
      openModal({ type: 'recipe', id: el.dataset.id });
      return;
    }
    if (action === 'open-post') {
      state.commentDraft = '';
      openModal({ type: 'post', id: el.dataset.id });
      return;
    }
    if (action === 'filter') {
      state.filter = el.dataset.filter;
      state.notice = '';
      render();
      return;
    }
    if (action === 'author') {
      const result = store.setAuthor(el.dataset.author);
      if (!result.ok) { setStatus(result.error, 'alert'); return; }
      state.notice = '';
      render();
      return;
    }
    if (action === 'publish') { publishPost(); return; }
    if (action === 'comment') { publishComment(el.dataset.id); return; }
    if (action === 'react') {
      const result = store.toggleReaction(el.dataset.id, store.getAuthor(), el.dataset.reaction);
      if (!result.ok) { setStatus(result.error, 'alert'); return; }
      state.notice = '';
      render('[data-action="react"][data-id="' + el.dataset.id + '"][data-reaction="' + el.dataset.reaction + '"]');
      return;
    }
    if (action === 'favorite') {
      const result = store.toggleFavorite(el.dataset.id);
      if (!result.ok) { setStatus(result.error, 'alert'); return; }
      setStatus(result.active ? 'Receita guardada neste aparelho.' : 'Receita retirada dos guardados.');
      return;
    }
    if (action === 'rsvp') {
      const current = store.getRsvps()[el.dataset.id] === true;
      const result = store.setRsvp(el.dataset.id, !current);
      if (!result.ok) { setStatus(result.error, 'alert'); return; }
      setStatus(current ? 'Presença retirada.' : 'Presença confirmada.');
      return;
    }
    if (action === 'score') {
      const weekId = logic.weekInfo(new Date()).id;
      const result = store.setScore(weekId, el.dataset.dim, Number(el.dataset.value));
      if (!result.ok) { setStatus(result.error, 'alert'); return; }
      state.notice = '';
      render('[data-action="score"][data-dim="' + el.dataset.dim + '"][data-value="' + el.dataset.value + '"]');
      return;
    }
    if (action === 'save-checkin') {
      const weekId = logic.weekInfo(new Date()).id;
      const result = store.completeCheckin(weekId);
      if (!result.ok) { setStatus(result.error, 'alert'); return; }
      setStatus('Semana guardada.');
      return;
    }
    if (action === 'roadmap') { openModal({ type: 'roadmap' }); }
  }

  function onKey(event) {
    if (!state.modal) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      closeModal();
      return;
    }
    if (event.key !== 'Tab') return;
    const root = document.getElementById('modal-root');
    if (!root) return;
    const items = Array.prototype.slice.call(root.querySelectorAll('button, textarea, a[href]')).filter(function (el) {
      return !el.disabled && el.offsetParent !== null;
    });
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  function syncOffline() {
    const el = document.getElementById('offline');
    if (el) el.hidden = navigator.onLine;
  }

  function init() {
    document.body.addEventListener('click', onClick);
    document.body.addEventListener('input', function (event) {
      if (event.target.id === 'composer') state.draft = event.target.value;
      if (event.target.id === 'comment-draft') state.commentDraft = event.target.value;
    });
    document.addEventListener('keydown', onKey);
    window.addEventListener('online', syncOffline);
    window.addEventListener('offline', syncOffline);
    window.addEventListener('beforeinstallprompt', function (event) {
      event.preventDefault();
      deferredPrompt = event;
    });
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('./sw.js').catch(function () {
        console.warn('Não foi possível preparar o modo offline.');
      });
    }
    store.trackTab('inicio');
    syncOffline();
    render();
    try {
      window.localStorage.getItem(logic.KEYS.author);
    } catch (err) {
      setStatus('Neste navegador o teste fica só até fechar a aba.', 'alert');
    }
  }

  init();
})();
