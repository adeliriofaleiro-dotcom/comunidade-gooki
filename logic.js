/* Estado, agenda, receitas e métricas do beta fechado da Comunidade Gooki. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.GookiLogic = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const AUTHORS = Object.freeze(['Ariane', 'Convidado Beta']);
  const TABS = Object.freeze(['inicio', 'encontros', 'receitas', 'mural', 'jornada']);
  const WEEKDAYS = Object.freeze(['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']);
  const MONTHS = Object.freeze(['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']);
  const BAHIA_OFFSET_MS = 3 * 60 * 60 * 1000;
  const MEETUP_GRACE_MS = 3 * 60 * 60 * 1000;
  const KEYS = Object.freeze({
    author: 'gooki.beta.author',
    rsvps: 'gooki.beta.rsvps',
    favorites: 'gooki.beta.favorites',
    posts: 'gooki.beta.posts',
    checkins: 'gooki.beta.checkins',
    metrics: 'gooki.beta.metrics'
  });

  const FILTERS = Object.freeze([
    Object.freeze({ id: 'todas', label: 'Todas' }),
    Object.freeze({ id: 'doce', label: 'Doces' }),
    Object.freeze({ id: 'paes', label: 'Pães' }),
    Object.freeze({ id: 'lanches', label: 'Lanches' })
  ]);

  const DIMENSIONS = Object.freeze([
    Object.freeze({ id: 'alimentacao', label: 'Alimentação leve', short: 'Alimentação', hint: 'Comida que fez bem', color: '#ABC743' }),
    Object.freeze({ id: 'energia', label: 'Energia', short: 'Energia', hint: 'O ânimo do dia', color: '#F2B140' }),
    Object.freeze({ id: 'descanso', label: 'Descanso', short: 'Descanso', hint: 'Sono e pausas', color: '#F58444' }),
    Object.freeze({ id: 'movimento', label: 'Movimento', short: 'Movimento', hint: 'Corpo no seu ritmo', color: '#3A2412' })
  ]);

  const ROADMAP = Object.freeze([
    Object.freeze({
      id: 'fase-1',
      fase: 'Fase 1',
      title: 'Comunidade e bem-estar',
      status: 'Agora',
      tone: 'green',
      text: 'Encontros, receitas de cozinha, mural e o check-in da semana. É o que está aberto neste beta.'
    }),
    Object.freeze({
      id: 'fase-2',
      fase: 'Fase 2',
      title: 'Nutrição clínica',
      status: 'Aguardando CRN e CFN',
      tone: 'quiet',
      text: 'Esta etapa só começa depois da revisão legal do CRN e do CFN. Ainda não há orientação clínica individual por aqui.'
    }),
    Object.freeze({
      id: 'fase-3',
      fase: 'Fase 3',
      title: 'Saúde mental e cognitiva',
      status: 'Em breve · Fase 3',
      tone: 'yellow',
      text: 'Uma próxima etapa, com o irmão da Ariane. Em breve · Fase 3.'
    })
  ]);

  function freezeRecipe(recipe) {
    Object.freeze(recipe.tags);
    Object.freeze(recipe.ingredients);
    Object.freeze(recipe.steps);
    return Object.freeze(recipe);
  }

  const RECIPE_TAGS = Object.freeze(['Sem glúten', 'Sem leite', 'Sem açúcar refinado']);

  const RECIPES = Object.freeze([
    freezeRecipe({
      id: 'brownie-funcional',
      title: 'Brownie Funcional sem açúcar refinado',
      category: 'doce',
      minutes: 35,
      yieldLabel: '8 quadrados',
      summary: 'Massa úmida de banana, cacau e amêndoa.',
      promise: 'Sem glúten, sem leite e sem açúcar refinado.',
      tags: RECIPE_TAGS.slice(),
      ingredients: [
        '2 bananas bem maduras',
        '4 tâmaras sem caroço',
        '80 g de farinha de amêndoas',
        '3 colheres (sopa) de cacau em pó',
        '2 colheres (sopa) de óleo de coco',
        '1 pitada de sal',
        '1 colher (chá) de fermento em pó sem glúten'
      ],
      steps: [
        'Aqueça o forno a 180 °C e unte uma forma pequena com óleo de coco.',
        'Amasse as bananas com as tâmaras até formar um creme.',
        'Misture o cacau, o óleo de coco e o sal.',
        'Acrescente a farinha de amêndoas e o fermento, só até incorporar.',
        'Asse por cerca de 22 minutos. O meio pode ficar levemente úmido.',
        'Espere amornar antes de cortar. O doce vem da fruta, sem açúcar refinado.'
      ]
    }),
    freezeRecipe({
      id: 'pao-multigraos',
      title: 'Pão Multigrãos sem glúten',
      category: 'paes',
      minutes: 55,
      yieldLabel: '1 pão',
      summary: 'Casca dourada, miolo macio e sementes.',
      promise: 'Sem glúten, sem leite e sem açúcar refinado.',
      tags: RECIPE_TAGS.slice(),
      ingredients: [
        '150 g de farinha de arroz',
        '80 g de farinha de grão-de-bico',
        '30 g de polvilho doce',
        '20 g de linhaça moída',
        '30 g de sementes de girassol',
        '10 g de psyllium',
        '1 colher (chá) de sal',
        '1 colher (chá) de fermento biológico seco',
        '280 ml de água morna',
        '1 colher (sopa) de azeite'
      ],
      steps: [
        'Misture as farinhas, a linhaça, as sementes, o psyllium e o sal.',
        'Dissolva o fermento na água morna.',
        'Junte a água e o azeite até formar uma massa úmida, sem açúcar refinado.',
        'Deixe descansar 15 minutos.',
        'Modele um pão e leve à forma untada com azeite.',
        'Asse a 190 °C por cerca de 40 minutos, até dourar.'
      ]
    }),
    freezeRecipe({
      id: 'bolo-banana-cacau',
      title: 'Bolo de Banana com Cacau',
      category: 'doce',
      minutes: 45,
      yieldLabel: '8 fatias',
      summary: 'Bolo de domingo, com doce só da banana.',
      promise: 'Sem glúten, sem leite e sem açúcar refinado.',
      tags: RECIPE_TAGS.slice(),
      ingredients: [
        '3 bananas maduras',
        '2 ovos',
        '3 colheres (sopa) de óleo de coco',
        '1 xícara de farinha de arroz',
        '1/2 xícara de polvilho doce',
        '3 colheres (sopa) de cacau em pó',
        '1 colher (chá) de fermento em pó sem glúten',
        '1 pitada de sal',
        'canela a gosto'
      ],
      steps: [
        'Aqueça o forno a 180 °C.',
        'Amasse as bananas e misture os ovos e o óleo de coco.',
        'Acrescente as farinhas, o cacau, a canela e o sal.',
        'Por último, o fermento.',
        'Asse em forma untada por cerca de 35 minutos.',
        'O doce é o da banana, sem açúcar refinado.'
      ]
    }),
    freezeRecipe({
      id: 'cookie-amendoas',
      title: 'Cookie de Amêndoas',
      category: 'doce',
      minutes: 25,
      yieldLabel: '16 unidades',
      summary: 'Borda crocante e centro macio.',
      promise: 'Sem glúten, sem leite e sem açúcar refinado.',
      tags: RECIPE_TAGS.slice(),
      ingredients: [
        '1 e 1/2 xícara de farinha de amêndoas',
        '6 tâmaras picadas',
        '2 colheres (sopa) de óleo de coco',
        '1 ovo',
        '1 colher (chá) de extrato de baunilha',
        '1 pitada de sal'
      ],
      steps: [
        'Aqueça o forno a 170 °C.',
        'Bata as tâmaras com o óleo de coco até quase um creme.',
        'Misture o ovo, a baunilha e o sal. O doce fica na tâmara, sem açúcar refinado.',
        'Acrescente a farinha de amêndoas.',
        'Faça bolinhas e achate com um garfo em uma assadeira.',
        'Asse por cerca de 12 minutos.'
      ]
    }),
    freezeRecipe({
      id: 'tapioca-cacau',
      title: 'Tapioca de Fruta com Cacau',
      category: 'lanches',
      minutes: 15,
      yieldLabel: '1 porção',
      summary: 'Lanche rápido para a tarde.',
      promise: 'Sem glúten, sem leite e sem açúcar refinado.',
      tags: RECIPE_TAGS.slice(),
      ingredients: [
        '4 colheres (sopa) de goma de tapioca hidratada',
        '1 banana pequena em rodelas',
        '1 colher (chá) de cacau em pó',
        '1 pitada de sal'
      ],
      steps: [
        'Aqueça uma frigideira antiaderente.',
        'Espalhe a goma até furar e firmar.',
        'Distribua a banana e o cacau e dobre ao meio.',
        'A tapioca fica pronta em poucos minutos, sem açúcar refinado.'
      ]
    })
  ]);

  const MEETUPS = Object.freeze([
    Object.freeze({
      id: 'ssa-2027-01-10',
      title: 'Café da manhã na orla',
      city: 'Salvador',
      mode: 'presencial',
      startsAt: '2027-01-10T09:30:00-03:00',
      place: 'Jardim de Alah, Salvador',
      summary: 'Roda na sombra, com fruta e conversa.',
      details: 'A gente se encontra perto do Jardim de Alah, leva uma fruta e conversa sobre a semana. Sem pressa. Se puder, confirme presença para a roda ficar no tamanho certo.'
    }),
    Object.freeze({
      id: 'online-2027-01-21',
      title: 'Roda online da semana',
      city: 'Online',
      mode: 'online',
      startsAt: '2027-01-21T19:30:00-03:00',
      place: 'Vídeo para convidados do beta',
      summary: 'Um encontro curto para quem está longe.',
      details: 'Câmera opcional e papo leve sobre a rotina. O link fica com os convidados do beta, sem pressa de aparecer. Dura cerca de 40 minutos.'
    }),
    Object.freeze({
      id: 'ssa-2027-02-07',
      title: 'Domingo na Barra',
      city: 'Salvador',
      mode: 'presencial',
      startsAt: '2027-02-07T10:00:00-03:00',
      place: 'Farol da Barra, Salvador',
      summary: 'Caminhada curta e uma pausa juntos.',
      details: 'A caminhada é no passo de quem chegou. No final, quem quiser partilha uma receita que fez em casa. Leve água e um chapéu.'
    })
  ]);

  function escapeHtml(value) {
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function bahiaParts(date) {
    const shifted = new Date(date.getTime() - BAHIA_OFFSET_MS);
    return {
      year: shifted.getUTCFullYear(),
      month: shifted.getUTCMonth() + 1,
      day: shifted.getUTCDate(),
      hour: shifted.getUTCHours(),
      minute: shifted.getUTCMinutes(),
      weekday: shifted.getUTCDay()
    };
  }

  function greeting(date) {
    const hour = bahiaParts(date).hour;
    if (hour < 12) return 'Bom dia';
    if (hour < 18) return 'Boa tarde';
    return 'Boa noite';
  }

  function isoWeek(parts) {
    const target = new Date(Date.UTC(parts.year, parts.month - 1, parts.day));
    const dayNr = (target.getUTCDay() + 6) % 7;
    target.setUTCDate(target.getUTCDate() - dayNr + 3);
    const isoYear = target.getUTCFullYear();
    const firstThursday = new Date(Date.UTC(isoYear, 0, 4));
    const firstDayNr = (firstThursday.getUTCDay() + 6) % 7;
    firstThursday.setUTCDate(firstThursday.getUTCDate() - firstDayNr + 3);
    const week = 1 + Math.round((target.getTime() - firstThursday.getTime()) / 604800000);
    return { year: isoYear, week };
  }

  function formatRange(start, end) {
    const startDay = start.getUTCDate();
    const endDay = end.getUTCDate();
    const startMonth = MONTHS[start.getUTCMonth()];
    const endMonth = MONTHS[end.getUTCMonth()];
    const startYear = start.getUTCFullYear();
    const endYear = end.getUTCFullYear();
    if (startYear === endYear && start.getUTCMonth() === end.getUTCMonth()) {
      return startDay + ' a ' + endDay + ' de ' + startMonth;
    }
    if (startYear === endYear) {
      return startDay + ' de ' + startMonth + ' a ' + endDay + ' de ' + endMonth;
    }
    return startDay + ' de ' + startMonth + ' de ' + startYear + ' a ' + endDay + ' de ' + endMonth + ' de ' + endYear;
  }

  function weekRangeLabel(parts) {
    const cursor = new Date(Date.UTC(parts.year, parts.month - 1, parts.day));
    const dayNr = (cursor.getUTCDay() + 6) % 7;
    const monday = new Date(cursor);
    monday.setUTCDate(cursor.getUTCDate() - dayNr);
    const sunday = new Date(monday);
    sunday.setUTCDate(monday.getUTCDate() + 6);
    return formatRange(monday, sunday);
  }

  function weekInfo(date) {
    const parts = bahiaParts(date);
    const iso = isoWeek(parts);
    return {
      id: iso.year + '-W' + String(iso.week).padStart(2, '0'),
      label: weekRangeLabel(parts)
    };
  }

  function formatWhen(iso) {
    const parts = bahiaParts(new Date(iso));
    const weekday = WEEKDAYS[parts.weekday];
    const month = MONTHS[parts.month - 1];
    const minute = parts.minute === 0 ? '' : String(parts.minute).padStart(2, '0');
    const time = minute ? parts.hour + 'h' + minute : parts.hour + 'h';
    return weekday + ', ' + parts.day + ' de ' + month + ' · ' + time;
  }

  function formatStamp(iso, nowDate) {
    const then = Date.parse(iso);
    if (Number.isNaN(then)) return '';
    const minutes = Math.round((nowDate.getTime() - then) / 60000);
    if (minutes < 1) return 'agora mesmo';
    if (minutes < 60) return 'há ' + minutes + ' min';
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return 'há ' + hours + ' h';
    const parts = bahiaParts(new Date(then));
    return parts.day + ' de ' + MONTHS[parts.month - 1];
  }

  function modeLabel(mode) {
    if (mode === 'online') return 'Online';
    if (mode === 'presencial') return 'Presencial';
    return '';
  }

  function nextMeetup(date) {
    const time = date.getTime();
    const sorted = MEETUPS.slice().sort(function (a, b) {
      return Date.parse(a.startsAt) - Date.parse(b.startsAt);
    });
    for (let i = 0; i < sorted.length; i += 1) {
      if (Date.parse(sorted[i].startsAt) + MEETUP_GRACE_MS >= time) return sorted[i];
    }
    return null;
  }

  function validScore(score) {
    return Number.isInteger(score) && score >= 1 && score <= 5;
  }

  function isCheckinComplete(checkin) {
    if (!checkin || checkin.completed !== true || !checkin.scores) return false;
    return DIMENSIONS.every(function (dim) { return validScore(checkin.scores[dim.id]); });
  }

  function priorities(input) {
    const date = input.date;
    const rsvps = input.rsvps || {};
    const items = [];
    const meetup = nextMeetup(date);
    if (meetup && rsvps[meetup.id] !== true) items.push({ type: 'meetup', meetupId: meetup.id });
    if (!isCheckinComplete(input.checkin)) items.push({ type: 'checkin' });
    return items.slice(0, 2);
  }

  function shouldPulse(screen, kind, priorityItems) {
    const wanted = priorityItems.some(function (item) { return item.type === kind; });
    if (!wanted) return false;
    if (screen === 'inicio' && (kind === 'meetup' || kind === 'checkin')) return true;
    if (screen === 'encontros' && kind === 'meetup') return true;
    return false;
  }

  function filterRecipes(filterId) {
    if (!filterId || filterId === 'todas') return RECIPES.slice();
    if (!FILTERS.some(function (filter) { return filter.id === filterId; })) return RECIPES.slice();
    return RECIPES.filter(function (recipe) { return recipe.category === filterId; });
  }

  function memoryStorage() {
    const data = new Map();
    return {
      getItem: function (key) { return data.has(key) ? data.get(key) : null; },
      setItem: function (key, value) { data.set(String(key), String(value)); },
      removeItem: function (key) { data.delete(key); }
    };
  }

  function readJson(storage, key, fallback) {
    try {
      const raw = storage.getItem(key);
      if (!raw) return fallback;
      return JSON.parse(raw);
    } catch (err) {
      return fallback;
    }
  }

  function persist(storage, key, value) {
    try {
      storage.setItem(key, JSON.stringify(value));
      return true;
    } catch (err) {
      return false;
    }
  }

  function defaultCreateId(prefix) {
    return prefix + '-' + Date.now().toString(36) + '-' + Math.floor(Math.random() * 1e9).toString(36);
  }

  function cleanStoredText(value) {
    return String(value).replace(/\u0000/g, '').replace(/\r\n/g, '\n').trim().slice(0, 500);
  }

  function prepareText(value, emptyError) {
    const text = String(value == null ? '' : value).replace(/\u0000/g, '').replace(/\r\n/g, '\n').trim();
    if (!text) return { ok: false, error: emptyError };
    if (text.length > 500) return { ok: false, error: 'O texto pode ter até 500 caracteres.' };
    return { ok: true, text: text };
  }

  function positiveInt(value) {
    const number = Number(value);
    if (!Number.isFinite(number) || number <= 0) return 0;
    return Math.floor(number);
  }

  function blankMetrics() {
    return {
      tabs: { inicio: 0, encontros: 0, receitas: 0, mural: 0, jornada: 0 },
      recipeOpens: {},
      rsvpConfirms: 0,
      rsvpCancels: 0,
      posts: 0,
      installClicks: 0,
      events: []
    };
  }

  function blankCheckin() {
    return {
      scores: { alimentacao: null, energia: null, descanso: null, movimento: null },
      completed: false,
      savedAt: null
    };
  }

  function validWeekId(id) {
    return typeof id === 'string' && /^\d{4}-W\d{2}$/.test(id);
  }

  function uniqueAuthors(value) {
    if (!Array.isArray(value)) return [];
    const names = [];
    value.forEach(function (name) {
      if (AUTHORS.indexOf(name) !== -1 && names.indexOf(name) === -1) names.push(name);
    });
    return names;
  }

  function createStore(storage, options) {
    const settings = options || {};
    const now = settings.now || function () { return new Date(); };
    const createId = settings.createId || defaultCreateId;
    const saveError = { ok: false, error: 'Não deu para guardar neste aparelho.' };

    function readMetrics() {
      const value = readJson(storage, KEYS.metrics, null);
      const base = blankMetrics();
      if (!value || typeof value !== 'object') return base;
      TABS.forEach(function (tab) {
        base.tabs[tab] = positiveInt(value.tabs && value.tabs[tab]);
      });
      if (value.recipeOpens && typeof value.recipeOpens === 'object') {
        RECIPES.forEach(function (recipe) {
          const count = positiveInt(value.recipeOpens[recipe.id]);
          if (count > 0) base.recipeOpens[recipe.id] = count;
        });
      }
      base.rsvpConfirms = positiveInt(value.rsvpConfirms);
      base.rsvpCancels = positiveInt(value.rsvpCancels);
      base.posts = positiveInt(value.posts);
      base.installClicks = positiveInt(value.installClicks);
      if (Array.isArray(value.events)) {
        base.events = value.events.filter(function (event) {
          return event && typeof event.type === 'string' && typeof event.at === 'string';
        }).slice(-200);
      }
      return base;
    }

    function track(type, detail) {
      const metrics = readMetrics();
      if (type === 'tab') metrics.tabs[detail] += 1;
      else if (type === 'recipe_open') metrics.recipeOpens[detail] = (metrics.recipeOpens[detail] || 0) + 1;
      else if (type === 'rsvp_confirm') metrics.rsvpConfirms += 1;
      else if (type === 'rsvp_cancel') metrics.rsvpCancels += 1;
      else if (type === 'post') metrics.posts += 1;
      else if (type === 'install_click') metrics.installClicks += 1;
      else return { ok: false, error: 'Métrica inválida.' };
      metrics.events.push({
        type: type,
        detail: detail == null ? null : String(detail),
        at: now().toISOString()
      });
      if (metrics.events.length > 200) metrics.events.splice(0, metrics.events.length - 200);
      if (!persist(storage, KEYS.metrics, metrics)) return saveError;
      return { ok: true, metrics: clone(metrics) };
    }

    function readRsvps() {
      const value = readJson(storage, KEYS.rsvps, {});
      const rsvps = {};
      if (!value || typeof value !== 'object') return rsvps;
      MEETUPS.forEach(function (meetup) {
        if (value[meetup.id] === true) rsvps[meetup.id] = true;
      });
      return rsvps;
    }

    function readFavorites() {
      const value = readJson(storage, KEYS.favorites, {});
      const favorites = {};
      if (!value || typeof value !== 'object') return favorites;
      RECIPES.forEach(function (recipe) {
        if (value[recipe.id] === true) favorites[recipe.id] = true;
      });
      return favorites;
    }

    function normalizeComments(value) {
      if (!Array.isArray(value)) return [];
      const comments = [];
      value.forEach(function (item) {
        if (!item || typeof item.id !== 'string' || !item.id) return;
        if (AUTHORS.indexOf(item.author) === -1) return;
        if (typeof item.text !== 'string' || typeof item.createdAt !== 'string') return;
        if (Number.isNaN(Date.parse(item.createdAt))) return;
        const text = cleanStoredText(item.text);
        if (!text) return;
        comments.push({ id: item.id, author: item.author, text: text, createdAt: item.createdAt });
      });
      return comments.slice(0, 50);
    }

    function normalizePost(item) {
      if (!item || typeof item !== 'object') return null;
      if (typeof item.id !== 'string' || !item.id) return null;
      if (AUTHORS.indexOf(item.author) === -1) return null;
      if (typeof item.text !== 'string' || typeof item.createdAt !== 'string') return null;
      if (Number.isNaN(Date.parse(item.createdAt))) return null;
      const text = cleanStoredText(item.text);
      if (!text) return null;
      const reactions = item.reactions || {};
      return {
        id: item.id,
        author: item.author,
        text: text,
        createdAt: item.createdAt,
        reactions: {
          amei: uniqueAuthors(reactions.amei),
          forca: uniqueAuthors(reactions.forca)
        },
        comments: normalizeComments(item.comments)
      };
    }

    function readPosts() {
      const value = readJson(storage, KEYS.posts, []);
      if (!Array.isArray(value)) return [];
      const posts = [];
      value.forEach(function (item) {
        const post = normalizePost(item);
        if (post) posts.push(post);
      });
      posts.sort(function (a, b) { return Date.parse(b.createdAt) - Date.parse(a.createdAt); });
      return posts.slice(0, 100);
    }

    function normalizeCheckin(value) {
      const checkin = blankCheckin();
      if (!value || typeof value !== 'object' || !value.scores) return checkin;
      DIMENSIONS.forEach(function (dim) {
        checkin.scores[dim.id] = validScore(value.scores[dim.id]) ? value.scores[dim.id] : null;
      });
      const complete = value.completed === true && DIMENSIONS.every(function (dim) {
        return validScore(checkin.scores[dim.id]);
      });
      checkin.completed = complete;
      checkin.savedAt = complete && typeof value.savedAt === 'string' ? value.savedAt : null;
      return checkin;
    }

    function readCheckins() {
      const value = readJson(storage, KEYS.checkins, {});
      const all = {};
      if (!value || typeof value !== 'object' || Array.isArray(value)) return all;
      Object.keys(value).forEach(function (weekId) {
        if (!validWeekId(weekId)) return;
        all[weekId] = normalizeCheckin(value[weekId]);
      });
      return all;
    }

    return {
      getAuthor: function () {
        return AUTHORS.indexOf(readJson(storage, KEYS.author, AUTHORS[0])) !== -1
          ? readJson(storage, KEYS.author, AUTHORS[0])
          : AUTHORS[0];
      },
      setAuthor: function (author) {
        if (AUTHORS.indexOf(author) === -1) {
          return { ok: false, error: 'Escolha Ariane ou Convidado Beta.' };
        }
        if (!persist(storage, KEYS.author, author)) return saveError;
        return { ok: true, author: author };
      },
      getRsvps: function () { return clone(readRsvps()); },
      setRsvp: function (id, going) {
        if (!MEETUPS.some(function (meetup) { return meetup.id === id; })) {
          return { ok: false, error: 'Esse encontro não está na agenda.' };
        }
        if (typeof going !== 'boolean') return { ok: false, error: 'Não deu para registrar a presença.' };
        const rsvps = readRsvps();
        const had = rsvps[id] === true;
        if (going) rsvps[id] = true;
        else delete rsvps[id];
        if (!persist(storage, KEYS.rsvps, rsvps)) return saveError;
        if (had !== going) track(going ? 'rsvp_confirm' : 'rsvp_cancel', id);
        return { ok: true, rsvps: clone(readRsvps()) };
      },
      getFavorites: function () { return clone(readFavorites()); },
      toggleFavorite: function (id) {
        if (!RECIPES.some(function (recipe) { return recipe.id === id; })) {
          return { ok: false, error: 'Essa receita não está na seleção.' };
        }
        const favorites = readFavorites();
        const active = favorites[id] !== true;
        if (active) favorites[id] = true;
        else delete favorites[id];
        if (!persist(storage, KEYS.favorites, favorites)) return saveError;
        return { ok: true, active: active, favorites: clone(favorites) };
      },
      getPosts: function () { return clone(readPosts()); },
      addPost: function (input) {
        const author = input && input.author;
        if (AUTHORS.indexOf(author) === -1) return { ok: false, error: 'Escolha Ariane ou Convidado Beta.' };
        const prepared = prepareText(input.text, 'Escreva um recado antes de publicar.');
        if (!prepared.ok) return prepared;
        const posts = readPosts();
        const post = {
          id: createId('post'),
          author: author,
          text: prepared.text,
          createdAt: now().toISOString(),
          reactions: { amei: [], forca: [] },
          comments: []
        };
        posts.unshift(post);
        if (!persist(storage, KEYS.posts, posts.slice(0, 100))) return saveError;
        track('post', post.id);
        return { ok: true, post: clone(post) };
      },
      toggleReaction: function (postId, author, type) {
        if (AUTHORS.indexOf(author) === -1) return { ok: false, error: 'Escolha Ariane ou Convidado Beta.' };
        if (type !== 'amei' && type !== 'forca') return { ok: false, error: 'Reação inválida.' };
        const posts = readPosts();
        const post = posts.find(function (item) { return item.id === postId; });
        if (!post) return { ok: false, error: 'Esse recado não está mais aqui.' };
        const list = post.reactions[type];
        const index = list.indexOf(author);
        const active = index === -1;
        if (active) list.push(author);
        else list.splice(index, 1);
        if (!persist(storage, KEYS.posts, posts)) return saveError;
        return { ok: true, active: active, posts: clone(readPosts()) };
      },
      addComment: function (postId, input) {
        const author = input && input.author;
        if (AUTHORS.indexOf(author) === -1) return { ok: false, error: 'Escolha Ariane ou Convidado Beta.' };
        const prepared = prepareText(input.text, 'Escreva um comentário antes de publicar.');
        if (!prepared.ok) return prepared;
        const posts = readPosts();
        const post = posts.find(function (item) { return item.id === postId; });
        if (!post) return { ok: false, error: 'Esse recado não está mais aqui.' };
        const comment = {
          id: createId('coment'),
          author: author,
          text: prepared.text,
          createdAt: now().toISOString()
        };
        post.comments.push(comment);
        post.comments = post.comments.slice(0, 50);
        if (!persist(storage, KEYS.posts, posts)) return saveError;
        return { ok: true, comment: clone(comment), posts: clone(readPosts()) };
      },
      getCheckin: function (weekId) {
        if (!validWeekId(weekId)) return blankCheckin();
        const all = readCheckins();
        return clone(all[weekId] || blankCheckin());
      },
      setScore: function (weekId, dimension, score) {
        if (!validWeekId(weekId)) return { ok: false, error: 'Semana inválida.' };
        if (!DIMENSIONS.some(function (dim) { return dim.id === dimension; })) {
          return { ok: false, error: 'Esse ponto não faz parte da jornada.' };
        }
        if (!validScore(score)) return { ok: false, error: 'Escolha um ponto de 1 a 5.' };
        const all = readCheckins();
        const current = all[weekId] || blankCheckin();
        current.scores[dimension] = score;
        if (!DIMENSIONS.every(function (dim) { return validScore(current.scores[dim.id]); })) {
          current.completed = false;
          current.savedAt = null;
        }
        all[weekId] = current;
        if (!persist(storage, KEYS.checkins, all)) return saveError;
        return { ok: true, checkin: clone(current) };
      },
      completeCheckin: function (weekId) {
        if (!validWeekId(weekId)) return { ok: false, error: 'Semana inválida.' };
        const all = readCheckins();
        const current = all[weekId] || blankCheckin();
        if (!DIMENSIONS.every(function (dim) { return validScore(current.scores[dim.id]); })) {
          return { ok: false, error: 'Escolha um ponto em cada linha antes de guardar.' };
        }
        current.completed = true;
        current.savedAt = now().toISOString();
        all[weekId] = current;
        if (!persist(storage, KEYS.checkins, all)) return saveError;
        return { ok: true, checkin: clone(current) };
      },
      trackTab: function (tab) {
        if (TABS.indexOf(tab) === -1) return { ok: false, error: 'Aba inválida.' };
        return track('tab', tab);
      },
      trackRecipeOpen: function (id) {
        if (!RECIPES.some(function (recipe) { return recipe.id === id; })) {
          return { ok: false, error: 'Essa receita não está na seleção.' };
        }
        return track('recipe_open', id);
      },
      trackInstall: function (detail) {
        const safe = detail === 'prompt' || detail === 'ajuda' ? detail : 'ajuda';
        return track('install_click', safe);
      },
      getMetrics: function () { return clone(readMetrics()); },
      exportMetrics: function () {
        return {
          app: 'Comunidade Gooki',
          beta: 'fechado',
          exportedAt: now().toISOString(),
          metrics: clone(readMetrics())
        };
      }
    };
  }

  return {
    AUTHORS: AUTHORS,
    TABS: TABS,
    KEYS: KEYS,
    FILTERS: FILTERS,
    DIMENSIONS: DIMENSIONS,
    ROADMAP: ROADMAP,
    RECIPES: RECIPES,
    MEETUPS: MEETUPS,
    escapeHtml: escapeHtml,
    bahiaParts: bahiaParts,
    greeting: greeting,
    weekInfo: weekInfo,
    formatWhen: formatWhen,
    formatStamp: formatStamp,
    modeLabel: modeLabel,
    nextMeetup: nextMeetup,
    priorities: priorities,
    shouldPulse: shouldPulse,
    filterRecipes: filterRecipes,
    memoryStorage: memoryStorage,
    createStore: createStore,
    isCheckinComplete: isCheckinComplete
  };
});
