// Страницы портала. Все данные приходят из window.WP (stats.js), здесь только подготовка к показу.
(function () {
  const BL = '#2E6BD1', OR = '#E07A2E', AQ = '#0FA58A';
  const MON = ['січня', 'лютого', 'березня', 'квітня', 'травня', 'червня', 'липня', 'серпня', 'вересня', 'жовтня', 'листопада', 'грудня'];
  const DOW = ['Неділя', 'Понеділок', 'Вівторок', 'Середа', 'Четвер', 'П’ятниця', 'Субота'], DOW2 = ['Нд', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];
  const POS = { GK: 'Воротар', CF: 'Центральний нападник', CB: 'Центральний захисник', D: 'Польовий гравець' };
  const SER = { SF1: 'Півфінал', SF2: 'Півфінал', F: 'Фінал', B: 'Матч за 3-є місце' };
  const many = (n, a, b, c) => { const x = Math.abs(n) % 100, y = x % 10; return y === 1 && x !== 11 ? a : y >= 2 && y <= 4 && (x < 12 || x > 14) ? b : c; };
  const goalsW = (n) => n + ' ' + many(n, 'гол', 'голи', 'голів');
  const dec = (x) => (Number.isFinite(x) ? x.toFixed(1).replace('.', ',') : '—');
  const pct = (a, b) => (b ? Math.round(a / b * 100) + '%' : '—');
  // Дата читается из самой строки: показываем киевское время при любом часовом поясе зрителя.
  const parts = (iso) => { const [y, m, d] = iso.slice(0, 10).split('-').map(Number); return { y, m, d, w: new Date(Date.UTC(y, m - 1, d)).getUTCDay(), t: iso.slice(11, 16) }; };
  const dayMon = (iso) => { const p = parts(iso); return p.d + ' ' + MON[p.m - 1]; };
  const fullDate = (iso) => dayMon(iso) + ' ' + iso.slice(0, 4);
  const when = (m) => !m.kickoff ? 'Перенесено, дату не визначено' : DOW2[parts(m.kickoff).w] + ', ' + dayMon(m.kickoff) + (m.time_confirmed ? ' · ' + parts(m.kickoff).t : ' · час уточнюється');
  const pill = (on) => ({ on: on ? 'true' : 'false', bg: on ? '#FFFFFF' : 'transparent', fg: on ? '#1D1D1F' : '#6E6E73', sh: on ? '0 1px 3px rgba(0,0,0,0.08)' : 'none' });
  const dark = (hex) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * 0.62).toString(16).padStart(2, '0')).join('');
  const crest = (c) => ({ name: c.name_uk, ini: c.code, c1: c.color_primary, c2: dark(c.color_primary), gid: 'cr-' + c.id });
  const nm = (id) => { const p = WP.by.person.get(id); return p.first_name_uk + ' ' + p.last_name_uk; };
  const tn = (team) => WP.club(team).name_uk;
  const mHref = (m) => '#match-' + m.id.slice(2), pHref = (id) => '#player-' + id, cHref = (id) => '#club-' + id;
  const stageName = (m) => (m.round ? m.round + ' тур' : SER[WP.T.playoff_series.find((s) => s.id === m.series_id).code] + (m.series_id.endsWith('-b') ? '' : ', матч ' + m.game_no));
  const scoreTxt = (m) => (WP.counted(m) ? m.home_score + ':' + m.away_score + (m.home_shootout !== null ? ' (' + m.home_shootout + ':' + m.away_shootout + ' пен.)' : '') : '–:–');
  const statusTxt = (m) => ({ finished: 'Завершено', technical: 'Технічний результат', awaiting_protocol: 'Зіграно, очікуємо протокол', postponed: 'Перенесено, дату не визначено' })[m.status] || when(m);
  const seasonComp = (s) => WP.T.competitions.find((c) => c.season_id === s).id;
  const played = () => WP.once('played', () => WP.T.matches.filter((m) => m.status === 'finished').sort((a, b) => WP.time(b) - WP.time(a)));
  const upcoming = () => WP.once('next', () => WP.T.matches.filter((m) => m.status === 'scheduled').sort((a, b) => WP.time(a) - WP.time(b)));
  const card = (m) => {
    const done = WP.counted(m), so = m.home_shootout !== null, w = (t) => (m.winner_team_id === t ? 600 : 400);
    return { href: mHref(m), home: tn(m.home_team_id), away: tn(m.away_team_id), hcr: crest(WP.club(m.home_team_id)), acr: crest(WP.club(m.away_team_id)), hs: done ? m.home_score + (so ? ' (' + m.home_shootout + ')' : '') : '', aw: done ? m.away_score + (so ? ' (' + m.away_shootout + ')' : '') : '',
      status: (m.round ? '' : stageName(m) + ' · ') + (done ? statusTxt(m) + ' · ' + dayMon(m.kickoff) : statusTxt(m)), stColor: done ? '#6E6E73' : m.status === 'scheduled' ? '#0A2A5E' : '#8A6D3B', hw: w(m.home_team_id), aww: w(m.away_team_id) };
  };
  const topScorer = () => [...WP.totals('players', WP.current).values()].sort((a, b) => b.goals - a.goals)[0].person_id;
  const photo = (id) => { const x = WP.by.media.get(id) || WP.T.media[0]; return { src: x.file, alt: x.alt_uk, credit: 'Фото: ' + x.author + ' · ' + x.license + ', ' + x.source }; };

  class Home extends DCLogic {
    constructor(props) {
      super(props); this.state = { season: WP.current, round: null, slide: 0, sort: 'pts', searchOpen: props.param === 'search', q: '', tag: 'Усі', now: Date.now() };
    }
    componentDidMount() {
      this.mq = window.matchMedia('(prefers-reduced-motion: reduce)'); this.onMq = () => this.syncMotion(); this.mq.addEventListener('change', this.onMq); this.syncMotion();
    }
    componentWillUnmount() { this.stop(); this.mq.removeEventListener('change', this.onMq); }
    stop() { clearInterval(this.tick); clearInterval(this.auto); this.auto = null; }
    syncMotion() {
      this.stop(); if (this.mq.matches) return;
      this.tick = setInterval(() => this.setState({ now: Date.now() }), 1000); this.auto = setInterval(() => this.setState((s) => ({ slide: (s.slide + 1) % 3 })), 7000);
    }
    goSlide(i) { clearInterval(this.auto); this.setState({ slide: (i + 3) % 3 }); }
    renderVals() {
      const s = this.state, comp = seasonComp(s.season), reg = comp + '-reg', st = WP.standings(reg);
      // туры и плей-офф
      const all = WP.T.matches.filter((m) => m.season_id === s.season), last = Math.max(...all.filter((m) => m.round && WP.counted(m)).map((m) => m.round));
      const keys = [...Array(18)].map((_, i) => i + 1).concat(all.some((m) => m.series_id) ? ['po'] : []);
      const cur = s.round || (keys.includes('po') ? 'po' : last), at = keys.indexOf(cur), first = at === 0, end = at === keys.length - 1;
      const games = all.filter((m) => (cur === 'po' ? m.series_id : m.round === cur)).sort((a, b) => (a.kickoff ? WP.time(a) : 9e15) - (b.kickoff ? WP.time(b) : 9e15)).map(card);
      // таблица
      const F = { W: { t: 'Перемога', c: '#0A2A5E' }, D: { t: 'Нічия', c: '#A1A1A6' }, L: { t: 'Поразка', c: '#D2D2D7' } };
      const table = st.map((x) => ({ pos: x.position, club: tn(x.team_id), href: cHref(WP.clubId(x.team_id)), cr: crest(WP.club(x.team_id)), p: x.played, w: x.won, d: x.drawn, l: x.lost, gd: x.goal_diff, pts: x.points, ptsTxt: x.points + (x.adjustment ? '*' : ''),
        gdTxt: (x.goal_diff > 0 ? '+' : x.goal_diff < 0 ? '−' : '') + Math.abs(x.goal_diff), form: [...x.form].map((k) => F[k]), formLabel: 'Форма: ' + [...x.form].map((k) => F[k].t).join(', ') }));
      if (s.sort !== 'pts') table.sort((a, b) => b[s.sort] - a[s.sort] || a.pos - b.pos);
      const heads = [['w', 'В'], ['d', 'Н'], ['l', 'П'], ['gd', 'РМ'], ['pts', 'Очки']].map(([k, label]) => ({ label, arrow: s.sort === k ? ' ↓' : '', c: s.sort === k ? '#1D1D1F' : '#6E6E73', w: s.sort === k ? 600 : 500, aria: 'Сортувати за: ' + label, pick: () => this.setState({ sort: k }) }));
      const adj = WP.T.point_adjustments.filter((a) => WP.by.team.get(a.team_id).competition_id === comp).map((a) => '* ' + tn(a.team_id) + ': ' + (a.points > 0 ? '+' : '−') + Math.abs(a.points) + ' ' + many(a.points, 'очко', 'очки', 'очок') + '. ' + a.reason_uk + '.').join(' ');
      // лидеры
      const ps = WP.stats().players.filter((x) => x.stage_id === reg), gk = WP.stats().keepers.filter((x) => x.stage_id === reg && x.matches >= 5);
      const best = (k) => ps.slice().sort((a, b) => b[k] - a[k] || a.matches - b.matches)[0], g0 = gk.sort((a, b) => a.conceded / a.matches - b.conceded / b.matches)[0];
      const lead = (cat, x, v, unit) => ({ cat, v, name: nm(x.person_id), club: tn(x.team_id), unit, href: pHref(x.person_id), cr: crest(WP.club(x.team_id)) });
      const b1 = best('goals'), b2 = best('goals_power_play');
      const leaders = [lead('Бомбардир', b1, b1.goals, many(b1.goals, 'гол', 'голи', 'голів') + ' за ' + b1.matches + ' ' + many(b1.matches, 'матч', 'матчі', 'матчів')), lead('Голи в більшості', b2, b2.goals_power_play, many(b2.goals_power_play, 'гол', 'голи', 'голів')), lead('Воротар', g0, dec(g0.conceded / g0.matches), 'пропущених за матч')];
      // карусель: ближайший важный матч, свежий отчёт
      const pos = (t) => WP.standings(seasonComp(WP.current) + '-reg').find((x) => x.team_id === t).position, nextR = upcoming()[0].round;
      const nx = upcoming().filter((m) => m.round === nextR).sort((a, b) => pos(a.home_team_id) + pos(a.away_team_id) - pos(b.home_team_id) - pos(b.away_team_id))[0];
      let left = Math.max(0, Math.floor((WP.time(nx) - s.now) / 1000)); const u = (n) => { const v = Math.floor(left / n); left -= v * n; return v; }, pad = (x) => String(x).padStart(2, '0');
      const cd = [u(86400), u(3600), u(60), left], names = [['день', 'дні', 'днів'], ['година', 'години', 'годин'], ['хвилина', 'хвилини', 'хвилин'], ['секунда', 'секунди', 'секунд']];
      const news = WP.T.news.slice().sort((a, b) => Date.parse(b.published_at) - Date.parse(a.published_at));
      const linkOf = (n) => { const l = WP.T.news_links.filter((x) => x.news_id === n.id), f = (e) => l.find((x) => x.entity === e), p = f('person'), m = f('match'); return n.type === 'transfer' || n.type === 'discipline' ? (p ? pHref(p.entity_id) : m ? '#match-' + m.entity_id.slice(2) : '#') : n.type === 'round_review' ? '#results' : m ? '#match-' + m.entity_id.slice(2) : '#results'; };
      const TAG = { match_report: 'Матчі', round_review: 'Матчі', transfer: 'Переходи', discipline: 'Дисципліна', official: 'Федерація' };
      const view = (n) => ({ tag: TAG[n.type], t: n.title_uk, body: n.body_uk, date: fullDate(n.published_at), href: linkOf(n), img: photo(n.media_id) });
      const rep = view(news.find((n) => n.type === 'match_report'));
      const shown = news.filter((n) => s.tag === 'Усі' || TAG[n.type] === s.tag);
      // поиск
      const index = WP.once('search', () => {
        const now = WP.T.registrations.filter((r) => r.valid_from <= WP.asOf && WP.asOf <= r.valid_to);
        return WP.T.clubs.map((c) => ({ name: c.name_uk, type: 'Клуб · ' + c.city_uk, href: cHref(c.id) }))
          .concat(now.map((r) => ({ name: nm(r.person_id), type: 'Гравець · ' + tn(r.team_id), href: pHref(r.person_id) })))
          .concat(played().map((m) => ({ name: tn(m.home_team_id) + ' — ' + tn(m.away_team_id) + ', ' + scoreTxt(m), type: 'Матч · ' + fullDate(m.kickoff), href: mHref(m) })))
          .concat(WP.T.documents.map((d) => ({ name: d.title_uk, type: 'Документ · файлу ще немає', href: '#' }))).map((x) => ({ ...x, key: (x.name + ' ' + x.type).toLowerCase().replace(/['’]/g, '') }));
      });
      const words = s.q.trim().toLowerCase().replace(/['’]/g, '').split(/\s+/).filter(Boolean), hits = (words.length ? index.filter((x) => words.every((w) => x.key.includes(w))) : index).slice(0, 8);
      const pickSeason = (id) => () => this.setState({ season: id, round: null, sort: 'pts' });
      const a = parts(nx.kickoff);
      return {
        cats: WP.T.seasons.slice().reverse().map((x) => ({ label: 'Сезон ' + x.name, ...pill(s.season === x.id), pick: pickSeason(x.id) })), catTitle: 'Вища ліга ' + WP.by.season.get(s.season).name, adj, hasAdj: !!adj,
        games, roundTitle: cur === 'po' ? 'Плей-оф' : cur + ' тур' + (s.season === WP.current && cur === last + 1 ? ' · наступний' : ''), prevDis: first, nextDis: end, prevC: first ? '#D2D2D7' : '#1D1D1F', nextC: end ? '#D2D2D7' : '#1D1D1F',
        prevRound: () => this.setState({ round: keys[Math.max(0, at - 1)] }), nextRound: () => this.setState({ round: keys[Math.min(keys.length - 1, at + 1)] }),
        table, heads, leaders,
        next: { hcr: crest(WP.club(nx.home_team_id)), acr: crest(WP.club(nx.away_team_id)), title: tn(nx.home_team_id) + ' — ' + tn(nx.away_team_id), href: mHref(nx), tag: 'Матч туру · ' + nx.round + ' тур', text: DOW[a.w] + ', ' + dayMon(nx.kickoff) + ', ' + a.t + '. ' + WP.by.venue.get(nx.venue_id).name_uk + '. Місця в таблиці: ' + pos(nx.home_team_id) + ' і ' + pos(nx.away_team_id) + '.' },
        countdown: cd.map((v, i) => ({ v: i ? pad(v) : v, l: many(v, ...names[i]) })), rep,
        dots: [0, 1, 2].map((i) => ({ label: 'Слайд ' + (i + 1), cur: s.slide === i ? 'true' : 'false', w: s.slide === i ? '28px' : '8px', bg: s.slide === i ? '#1D1D1F' : '#D2D2D7', pick: () => this.goSlide(i) })),
        s0: s.slide === 0, s1: s.slide === 1, s2: s.slide === 2, prevSlide: () => this.goSlide(s.slide - 1), nextSlide: () => this.goSlide(s.slide + 1),
        searchOpen: s.searchOpen, searchOpenStr: String(s.searchOpen), toggleSearch: () => this.setState({ searchOpen: !s.searchOpen }), q: s.q, onQ: (e) => this.setState({ q: e.target.value }), hits, noHits: !hits.length,
        tags: ['Усі', 'Матчі', 'Переходи', 'Дисципліна', 'Федерація'].map((label) => { const on = s.tag === label; return { label, on: String(on), bg: on ? '#1D1D1F' : '#FFFFFF', fg: on ? '#FFFFFF' : '#1D1D1F', bd: on ? '#1D1D1F' : '#D2D2D7', pick: () => this.setState({ tag: label }) }; }),
        main: view(shown[0]), newsList: shown.slice(1, 5).map(view)
      };
    }
  }

  class Match extends DCLogic {
    constructor(props) {
      super(props); this.m = WP.by.match.get('m-' + props.param) || played()[0]; this.prot = this.m.status === 'finished';
      this.state = { tab: this.prot ? 'flow' : 'h2h', team: 'both', sort: 'g', shareMsg: '', hover: null }; this.title = tn(this.m.home_team_id) + ' — ' + tn(this.m.away_team_id);
    }
    renderVals() {
      const s = this.state, m = this.m, id = m.id, TT = { h: m.home_team_id, a: m.away_team_id }, N = { h: tn(TT.h), a: tn(TT.a) }, O = { h: 'a', a: 'h' }, done = WP.counted(m);
      const comp = WP.by.stage.get(m.stage_id).competition_id, st = WP.standings(comp + '-reg'), place = (t) => { const x = st.find((y) => y.team_id === t); return x.position + ' місце · ' + x.points + ' ' + many(x.points, 'очко', 'очки', 'очок'); };
      const ids = this.prot ? [['protocol', 'Протокол'], ['flow', 'Хід матчу'], ['compare', 'Порівняння'], ['h2h', 'Особисті зустрічі'], ['officials', 'Офіційні особи']] : [['h2h', 'Особисті зустрічі']];
      const side = (k) => {
        const t = TT[k], g = WP.of.goals(id).filter((x) => x.team_id === t), ex = WP.of.exclusions(id).filter((x) => x.team_id === t), n = (p, ty) => (g.find((x) => x.person_id === p && x.type === ty) || { count: 0 }).count;
        const ban = (p) => ex.find((x) => x.person_id === p && x.type === 'substitution');
        const players = WP.of.lineups(id).filter((x) => x.team_id === t).map((l) => { const p = l.person_id, f = n(p, 'field'), pp = n(p, 'power_play'), pen = n(p, 'penalty'); return { no: l.cap, name: nm(p) + (l.is_captain ? ' (к)' : '') + (l.is_goalkeeper ? ' (вр)' : ''), plain: nm(p), href: pHref(p), f, pp, pen, g: f + pp + pen, ex: ex.filter((x) => x.person_id === p).length, note: ban(p) ? 'вилучений до кінця гри' : ex.some((x) => x.person_id === p && x.is_third_foul) || WP.of.penalties(id).some((x) => x.fouled_by === p && x.is_third_foul) ? 'три фоли' : '' }; });
        const gks = WP.of.goalkeepers(id).filter((x) => x.team_id === t), pens = WP.of.penalties(id).filter((x) => x.team_id === t), sum = (ty) => g.filter((x) => x.type === ty).reduce((a, x) => a + x.count, 0), coach = WP.T.team_staff.find((x) => x.team_id === t && x.role === 'coach');
        return { id: k, name: N[k], cr: crest(WP.club(t)), score: k === 'h' ? m.home_score : m.away_score, players, gk: gks.map((x) => nm(x.person_id) + ', пропущено ' + x.conceded).join('; '), coach: nm(coach.person_id), f: sum('field'), pp: sum('power_play'), pen: sum('penalty'), ex: ex.length, given: ex.filter((x) => !x.is_simultaneous).length, taken: pens.length };
      };
      const club = (k) => ({ name: N[k], cr: crest(WP.club(TT[k])), href: cHref(WP.clubId(TT[k])), place: place(TT[k]) });
      const venue = WP.by.venue.get(m.venue_id);
      // личные встречи: все матчи двух клубов
      const A = WP.clubId(TT.h), B = WP.clubId(TT.a), hh = WP.headToHead().find((x) => (x.club_a_id === A && x.club_b_id === B) || (x.club_a_id === B && x.club_b_id === A)) || { wins_a: 0, wins_b: 0, draws: 0, club_a_id: A };
      const wh = hh.club_a_id === A ? hh.wins_a : hh.wins_b, wa = hh.club_a_id === A ? hh.wins_b : hh.wins_a, w3 = (n) => many(n, 'перемога', 'перемоги', 'перемог');
      const meet = WP.T.matches.filter((x) => WP.counted(x) && [A, B].includes(WP.clubId(x.home_team_id)) && [A, B].includes(WP.clubId(x.away_team_id))).sort((a, b) => WP.time(b) - WP.time(a));
      const team = new Set([TT.h, TT.a]), nxt = upcoming().filter((x) => x.id !== id && (team.has(x.home_team_id) || team.has(x.away_team_id))).slice(0, 4);
      const share = () => { const ok = (t) => this.setState({ shareMsg: t }); try { navigator.clipboard.writeText(location.href).then(() => ok('Посилання скопійовано'), () => ok('Скопіюйте адресу з рядка браузера')); } catch (e) { ok('Скопіюйте адресу з рядка браузера'); } };
      const out = {
        crumb: 'Вища ліга, ' + stageName(m), eyebrow: 'Чемпіонат області ' + WP.by.season.get(m.season_id).name + ' · ' + stageName(m), H: club('h'), A: club('a'), done, notDone: !done, hs: m.home_score, as: m.away_score, soon: m.kickoff && m.time_confirmed ? parts(m.kickoff).t : '—', prot: this.prot,
        place: (m.kickoff ? DOW[parts(m.kickoff).w] + ', ' + fullDate(m.kickoff) + (m.time_confirmed ? ', ' + parts(m.kickoff).t : ', час уточнюється') : 'Дату не визначено') + ' · ' + venue.name_uk + ', ' + venue.city_uk,
        status: (m.status === 'finished' ? 'Матч завершено' : m.status === 'scheduled' ? 'Матч ще не зіграно' : statusTxt(m)) + (m.home_shootout !== null ? ' · серія пенальті ' + m.home_shootout + ':' + m.away_shootout : '') + (m.attendance ? ' · глядачів: ' + m.attendance : ''), note: m.note_uk || '', hasNote: !!m.note_uk,
        tabs: ids.map(([k, label]) => ({ label, ...pill(s.tab === k), pick: () => this.setState({ tab: k }) })), share, shareMsg: s.shareMsg,
        h2hW: wh, h2hD: hh.draws, h2hL: wa, h2hWl: w3(wh) + ' ' + N.h, h2hDl: many(hh.draws, 'нічия', 'нічиї', 'нічиїх'), h2hLl: w3(wa) + ' ' + N.a, h2h: meet.map((x) => ({ href: mHref(x), vs: tn(x.home_team_id) + ' — ' + tn(x.away_team_id), score: scoreTxt(x), date: fullDate(x.kickoff), comp: stageName(x) })),
        nexts: nxt.map((x) => ({ href: mHref(x), hcr: crest(WP.club(x.home_team_id)), acr: crest(WP.club(x.away_team_id)), t: tn(x.home_team_id) + ' — ' + tn(x.away_team_id), d: x.round + ' тур · ' + when(x) })), hasNexts: !!nxt.length,
        tProtocol: s.tab === 'protocol', tFlow: s.tab === 'flow', tCompare: s.tab === 'compare', tH2h: s.tab === 'h2h', tOfficials: s.tab === 'officials', N
      };
      if (!this.prot) return out;
      const H = side('h'), V = side('a'), sorter = (a, b) => (s.sort === 'no' ? a.no - b.no : b[s.sort] - a[s.sort] || a.no - b.no), sc = (k) => (s.sort === k ? '#1D1D1F' : '#6E6E73'), sa = (k) => (s.sort === k ? (k === 'no' ? ' ↑' : ' ↓') : '');
      const per = WP.of.match_periods(id).slice().sort((a, b) => a.period - b.period).map((p) => [p.home_goals, p.away_goals]), cum = [[0, 0]]; per.forEach(([h, a]) => { const l = cum[cum.length - 1]; cum.push([l[0] + h, l[1] + a]); });
      const max = Math.max(4, Math.ceil(Math.max(H.score, V.score) / 4) * 4), rx = (i) => 40 + i * 210, ry = (v) => 230 - v / max * 210, lab = ['Старт', '1 період', '2 період', '3 період', '4 період'], leave = () => this.setState({ hover: null });
      const runPts = cum.map(([h, a], i) => ({ x: rx(i), yh: ry(h), ya: ry(a), label: lab[i], aria: lab[i] + ': ' + h + ':' + a, enter: () => this.setState({ hover: i }), leave })), path = (k) => runPts.map((p, i) => (i ? 'L' : 'M') + p.x + ' ' + p[k].toFixed(1)).join(' '), hv = s.hover;
      let yh = ry(H.score) + 5, ya = ry(V.score) + 5; if (Math.abs(yh - ya) < 18) { const mid = (yh + ya) / 2, up = H.score >= V.score; yh = mid + (up ? -9 : 9); ya = mid + (up ? 9 : -9); }
      const mp = Math.max(...per.flat(), 1), mt = Math.max(H.f, V.f, H.pp, V.pp, H.pen, V.pen, 1), top = Math.max(...H.players.concat(V.players).map((p) => p.g)), shade = { h: ['#1F4F9E', BL, '#8DB3EC'], a: ['#B85A17', OR, '#F2B98C'] }, RC = 2 * Math.PI * 58;
      const ring = (title, t, a, b, c) => ({ title, team: t, c, pct: pct(a, b), sub: b ? a + ' з ' + b : 'спроб не було', dash: (b && a ? a / b * RC : 0) + ' ' + RC, cap: a ? 'round' : 'butt', aria: title + ', ' + t + ': ' + a + ' з ' + b });
      const bar = (label, h, a, x = h, y = a) => { const k = Math.max(x, y) || 1; return { label, h, a, hw: x / k * 90 + '%', aw: y / k * 90 + '%' }; };
      const who = (r) => { const x = WP.of.match_officials(id).find((o) => o.role === r); return x ? nm(x.person_id) : '—'; };
      return Object.assign(out, {
        teamTabs: [['both', 'Обидві'], ['h', N.h], ['a', N.a]].map(([k, label]) => ({ label, ...pill(s.team === k), pick: () => this.setState({ team: k }) })),
        shownTeams: [H, V].filter((t) => s.team === 'both' || s.team === t.id).map((t) => ({ ...t, players: t.players.slice().sort(sorter), sortNo: () => this.setState({ sort: 'no' }), sortG: () => this.setState({ sort: 'g' }), sortEx: () => this.setState({ sort: 'ex' }), cNo: sc('no'), cG: sc('g'), cEx: sc('ex'), aNo: sa('no'), aG: sa('g'), aEx: sa('ex') })),
        runPts, runH: path('yh'), runA: path('ya'), runGrid: [0, 1, 2, 3, 4].map((i) => { const v = max / 4 * i; return { v, y: ry(v), ty: ry(v) + 4 }; }), runHx: hv === null ? -10 : rx(hv), runHop: hv === null ? 0 : 0.25, runAria: 'Хід рахунку: ' + cum.map((c) => c.join(':')).join(', '), runEndH: yh, runEndA: ya, endH: N.h + ' ' + H.score, endA: N.a + ' ' + V.score,
        runReadout: hv === null ? 'Наведіть на графік, щоб побачити рахунок' : !hv ? 'Старт матчу — 0:0' : 'Після ' + hv + '-го періоду: ' + N.h + ' ' + cum[hv][0] + ' — ' + cum[hv][1] + ' ' + N.a + ' (у періоді ' + per[hv - 1].join(':') + ')',
        perBars: per.map(([h, a], i) => ({ n: i + 1 + ' період', h, a, hh: h / mp * 80 + '%', ah: a / mp * 80 + '%', ht: N.h + ': ' + h, at: N.a + ': ' + a })), typeRows: [['З гри', 'f'], ['У більшості', 'pp'], ['З пенальті', 'pen']].map(([label, k]) => ({ label, h: H[k], a: V[k], hw: H[k] / mt * 75 + '%', aw: V[k] / mt * 75 + '%' })),
        contrib: H.players.map((p) => ({ ...p, t: 'h' })).concat(V.players.map((p) => ({ ...p, t: 'a' }))).filter((p) => p.g).sort((x, y) => y.g - x.g || (x.t > y.t ? 1 : -1)).map((p) => ({ name: p.plain, href: p.href, g: p.g, f: p.f, pp: p.pp, pen: p.pen, w: p.g / top * 100 + '%', tc: p.t === 'h' ? BL : OR, c1: shade[p.t][0], c2: shade[p.t][1], c3: shade[p.t][2], tip: p.plain + ': з гри ' + p.f + ', у більшості ' + p.pp + ', з пенальті ' + p.pen })),
        rings: [ring('Реалізація більшості', N.h, H.pp, V.given, BL), ring('Реалізація більшості', N.a, V.pp, H.given, OR), ring('Реалізація пенальті', N.h, H.pen, H.taken, BL), ring('Реалізація пенальті', N.a, V.pen, V.taken, OR)],
        compare: [bar('Голи', H.score, V.score), bar('Голи з гри', H.f, V.f), bar('Більшість: голи / спроби', H.pp + '/' + V.given, V.pp + '/' + H.given, H.pp, V.pp), bar('Пенальті: забито / усього', H.pen + '/' + H.taken, V.pen + '/' + V.taken, H.pen, V.pen), bar('Вилучення', H.ex, V.ex)],
        off: { refs: who('referee_1') + ', ' + who('referee_2'), sec: who('secretary'), del: who('delegate') }
      });
    }
  }

  class Player extends DCLogic {
    constructor(props) {
      super(props); const p = WP.by.person.get(props.param); this.id = p && WP.T.registrations.some((r) => r.person_id === p.id) ? p.id : topScorer();
      const has = WP.T.seasons.filter((x) => WP.totals('players', x.id).has(this.id)).map((x) => x.id).reverse(); this.seasons = has; this.state = { tab: has[0] || WP.current, hover: null }; this.title = nm(this.id);
    }
    renderVals() {
      const s = this.state, id = this.id, p = WP.by.person.get(id), regs = WP.T.registrations.filter((r) => r.person_id === id).sort((a, b) => (a.valid_from < b.valid_from ? -1 : 1)), lastR = regs[regs.length - 1], cur = WP.registration(id), club = WP.club(lastR.team_id), isGk = lastR.position === 'GK';
      const zero = { matches: 0, goals: 0, goals_field: 0, goals_power_play: 0, goals_penalty: 0, penalties_taken: 0, penalties_earned: 0, exclusions: 0, conceded: 0, starts: 0 }, season = (q) => WP.totals('players', q).get(id) || zero, d = season(s.tab), k = WP.totals('keepers', s.tab).get(id) || zero;
      const prevId = s.tab === 's2627' && this.seasons.includes('s2526') ? 's2526' : null, prev = prevId && season(prevId), prevK = prevId && WP.totals('keepers', prevId).get(id);
      const delta = (now, was, less) => { const x = now - was, good = less ? x <= 0 : x >= 0; return { delta: (x >= 0 ? '▲ ' : '▼ ') + dec(Math.abs(x)) + ' до минулого сезону', dc: good ? '#1B7F4A' : '#B3261E' }; }, grey = (t) => ({ delta: t, dc: '#6E6E73' });
      const mw = (n) => n + ' ' + many(n, 'матч', 'матчі', 'матчів'), rate = (x) => x.goals / x.matches, cr = (x) => x.conceded / x.matches;
      const tiles = isGk ? [{ label: 'Матчі у воротах', v: k.matches, ...grey('з першої хвилини: ' + k.starts) }, { label: 'Пропущено за матч', v: dec(cr(k)), ...(prevK && k.matches ? delta(cr(k), cr(prevK), true) : grey(k.conceded + ' усього')) }, { label: 'Пропущено голів', v: k.conceded, ...grey('без серій пенальті') }, { label: 'Голи', v: d.goals, ...grey(mw(d.matches) + ' у заявці') }]
        : [{ label: 'Голи', v: d.goals, ...grey(mw(d.matches)) }, { label: 'Голів за матч', v: dec(rate(d)), ...(prev && d.matches ? delta(rate(d), rate(prev)) : grey('за сезон')) }, { label: 'Реалізація пенальті', v: pct(d.goals_penalty, d.penalties_taken), ...grey(d.penalties_taken ? d.goals_penalty + ' з ' + d.penalties_taken : 'не бив') }, { label: 'Вилучення', v: d.exclusions, ...grey(dec(d.exclusions / d.matches) + ' за матч') }];
      const clear = () => this.setState({ hover: null }), hov = (type, i) => ({ enter: () => this.setState({ hover: { type, i } }), leave: clear }), hv = s.hover || {};
      const C = 2 * Math.PI * 76; let acc = 0;
      const donut = [['З гри', d.goals_field, BL], ['У більшості', d.goals_power_play, OR], ['З пенальті', d.goals_penalty, AQ]].map(([label, v, c], i) => { const len = d.goals ? v / d.goals * C : 0, on = hv.type === 'donut' && hv.i === i, o = { label, v, c, pct: d.goals ? pct(v, d.goals) : '—', dash: Math.max(len - 3, 0) + ' ' + C, off: -acc, sw: on ? 28 : 22, rowBg: on ? '#F5F5F7' : 'transparent', ...hov('donut', i) }; acc += len; return o; }), dh = hv.type === 'donut' ? donut[hv.i] : null;
      // место среди игроков своей роли: доля тех, у кого показатель хуже
      const posOf = (pid) => WP.once('pos' + pid, () => WP.T.registrations.find((r) => r.person_id === pid).position), pool = [...WP.totals(isGk ? 'keepers' : 'players', s.tab).values()].filter((x) => x.matches >= 5 && (posOf(x.person_id) === 'GK') === isGk), mine = isGk ? k : d;
      const rank = (label, f, show, less) => { const v = f(mine), o = pool.filter((x) => x.person_id !== id).map(f).filter(Number.isFinite), n = o.filter((x) => (less ? x > v : x < v)).length + o.filter((x) => x === v).length / 2, q = o.length ? Math.round(n / o.length * 100) : 0; return { label, val: show(v), p: q, w: q + '%' }; };
      const pctl = mine.matches < 5 ? [] : isGk ? [rank('Пропущено за матч (менше — краще)', cr, dec, true), rank('Матчі у воротах', (x) => x.matches, String), rank('Матчі з першої хвилини', (x) => x.starts, String)]
        : [rank('Голів за матч', rate, dec), rank('Голів у більшості за матч', (x) => x.goals_power_play / x.matches, dec), rank('Зароблених пенальті за матч', (x) => x.penalties_earned / x.matches, dec), rank('Вилучень за матч (менше — краще)', (x) => x.exclusions / x.matches, dec, true)];
      // матчи игрока
      const log = WP.once('log' + id, () => played().filter((m) => WP.of.lineups(m.id).some((l) => l.person_id === id)).map((m) => { const t = WP.of.lineups(m.id).find((l) => l.person_id === id).team_id, g = { field: 0, power_play: 0, penalty: 0 }; WP.of.goals(m.id).forEach((x) => { if (x.person_id === id) g[x.type] = x.count; }); const kk = WP.of.goalkeepers(m.id).find((x) => x.person_id === id); return { m, t, opp: WP.club(WP.other(m, t)), g, sum: g.field + g.power_play + g.penalty, ex: WP.of.exclusions(m.id).filter((x) => x.person_id === id).length, con: kk ? kk.conceded : null }; }));
      const inS = log.filter((x) => x.m.season_id === s.tab), form = inS.filter((x) => !isGk || x.con !== null).slice(0, 8).reverse(), val = (x) => (isGk ? x.con : x.sum), avg = isGk ? cr(k) : rate(d), top = Math.max(4, Math.ceil(Math.max(0, ...form.map(val)) / 4) * 4), xs = (i) => (form.length < 2 ? 314 : 36 + i * 556 / (form.length - 1)), ys = (v) => 200 - v / top * 180, w = isGk ? 'пропущено' : 'голи';
      const pts = form.map((x, i) => ({ x: xs(i), y: ys(val(x)), d: parts(x.m.kickoff).d + '.' + String(parts(x.m.kickoff).m).padStart(2, '0'), r: hv.type === 'form' && hv.i === i ? 7 : 5, aria: dayMon(x.m.kickoff) + ', проти «' + x.opp.name_uk + '», ' + w + ': ' + val(x), ...hov('form', i) })), line = pts.map((q, i) => (i ? 'L' : 'M') + q.x.toFixed(1) + ' ' + q.y.toFixed(1)).join(' '), fh = hv.type === 'form' && form[hv.i];
      // голы против каждого соперника
      const opp = new Map(); inS.forEach((x) => { const o = opp.get(x.opp.id) || { c: x.opp, f: 0, pp: 0, pen: 0, n: 0 }; o.f += x.g.field; o.pp += x.g.power_play; o.pen += x.g.penalty; o.n++; opp.set(x.opp.id, o); });
      const ob = [...opp.values()].map((o) => ({ ...o, total: o.f + o.pp + o.pen })).sort((a, b) => b.total - a.total), om = Math.max(1, ...ob.map((o) => o.total)), txt = (o) => 'Проти «' + o.c.name_uk + '»: ' + goalsW(o.total) + ' за ' + mw(o.n) + ' — з гри ' + o.f + ', у більшості ' + o.pp + ', з пенальті ' + o.pen, sh = hv.type === 'opp' && ob[hv.i];
      const rows = WP.stats().players.filter((x) => x.person_id === id).sort((a, b) => (a.stage_id < b.stage_id ? 1 : -1)), clubs = []; regs.forEach((r) => { const c = WP.clubId(r.team_id), l = clubs[clubs.length - 1]; if (l && l.c === c) l.to = r.valid_to; else clubs.push({ c, from: r.valid_from, to: r.valid_to }); });
      const awards = WP.T.playoff_series.filter((x) => x.code === 'F' && x.winner_team_id && rows.some((r) => r.team_id === x.winner_team_id)).map((x) => ({ t: 'Чемпіон області, ' + WP.club(x.winner_team_id).name_uk, y: WP.by.season.get(WP.seasonOf(x.stage_id)).name })).concat(WP.T.regional_callups.filter((x) => x.person_id === id).map((x) => ({ t: 'Збірна області', y: x.called_on.slice(0, 4) })));
      const ban = WP.banLeft(id), sName = WP.by.season.get(s.tab).name;
      return {
        name: nm(id), club: club.name_uk + ' · ' + club.city_uk, clubHref: cHref(club.id), cr: crest(club), cap: lastR.cap, c1: club.color_primary, c2: dark(club.color_primary), ban: 'Дискваліфікація: ще ' + mw(ban), hasBan: ban > 0 && !!cur, left: !cur, 
        info: [['Амплуа', POS[lastR.position]], ['Рік народження', p.birth_year], ['Зріст і вага', p.height_cm + ' см, ' + p.weight_kg + ' кг'], ['Робоча рука', p.handedness === 'left' ? 'Ліва' : 'Права']].map(([t, v]) => ({ t, v })),
        tabs: this.seasons.map((q) => ({ label: WP.by.season.get(q).name, ...pill(s.tab === q), pick: () => this.setState({ tab: q, hover: null }) })), seasonTitle: 'Сезон ' + sName, tiles, tabName: 'сезон ' + sName, field: !isGk, donut, donutCenter: dh ? dh.v : d.goals, donutCenterLabel: dh ? dh.label.toLowerCase() : many(d.goals, 'гол', 'голи', 'голів'), donutAria: 'Голи за типом: ' + donut.map((x) => x.label + ' ' + x.v).join(', '),
        pctl, hasPctl: !!pctl.length, noPctl: !pctl.length, pctlSub: isGk ? 'Місце серед воротарів ліги, від 5 матчів. Риска — середина.' : 'Місце серед польових гравців ліги, від 5 матчів. Риска — середина.',
        oppBars: ob.map((o, i) => ({ label: o.c.code, total: o.total, f: o.f, pp: o.pp, pen: o.pen, h: o.total / om * 86 + '%', op: hv.type === 'opp' && hv.i !== i ? 0.45 : 1, aria: txt(o), ...hov('opp', i) })), oppReadout: sh ? txt(sh) : 'Наведіть на стовпчик, щоб побачити розбивку',
        formTitle: isGk ? 'Форма: пропущено за матч' : 'Форма: голи за матч', formSub: 'Останні матчі сезону · пунктир — середнє (' + dec(avg) + ')', formPts: pts, lineD: line, areaD: pts.length ? line + ' L' + pts[pts.length - 1].x + ' 200 L' + pts[0].x + ' 200 Z' : '', gridY: [0, 1, 2, 3, 4].map((i) => ({ v: top / 4 * i, y: ys(top / 4 * i), ty: ys(top / 4 * i) + 4 })), avgY: Number.isFinite(avg) ? ys(avg) : 200, formAria: 'По матчах, ' + w + ': ' + form.map(val).join(', '), padL: (form.length > 1 ? 6 - 92.7 / (form.length - 1) / 2 : 0) + '%', padR: (form.length > 1 ? 1.3 - 92.7 / (form.length - 1) / 2 : 0) + '%', hx: fh ? xs(hv.i) : -10, hOp: fh ? 0.25 : 0, formReadout: fh ? pts[hv.i].aria : form.length ? 'Наведіть на графік, щоб побачити матч' : 'Матчів у цьому сезоні ще немає',
        seasonRows: rows.map((r) => ({ season: WP.by.season.get(WP.seasonOf(r.stage_id)).name, cat: WP.by.stage.get(r.stage_id).name_uk, club: tn(r.team_id), m: r.matches, g: r.goals, f: r.goals_field, pp: r.goals_power_play, pen: r.goals_penalty, ex: r.exclusions })),
        clubs: clubs.reverse().map((x) => ({ name: WP.by.club.get(x.c).name_uk, href: cHref(x.c), cr: crest(WP.by.club.get(x.c)), years: 'з ' + fullDate(x.from) + (x.to < WP.asOf ? ' до ' + fullDate(x.to) : '') })), awards, hasAwards: !!awards.length,
        recent: log.slice(0, 5).map((x) => ({ href: mHref(x.m), vs: tn(x.m.home_team_id) + ' — ' + tn(x.m.away_team_id), score: scoreTxt(x.m), date: fullDate(x.m.kickoff), cat: stageName(x.m), g: isGk ? (x.con === null ? '—' : x.con) : x.sum, ex: isGk ? (x.con === null ? 'не виходив' : 'пропущено') : many(x.sum, 'гол', 'голи', 'голів') }))
      };
    }
  }

  class Clubs extends DCLogic {
    renderVals() { const st = WP.standings(seasonComp(WP.current) + '-reg'); return { clubs: st.map((x) => { const c = WP.club(x.team_id); return { href: cHref(c.id), name: c.name_uk, city: c.city_uk + ' · з ' + c.founded + ' року', cr: crest(c), place: x.position + ' місце', pts: x.points + ' ' + many(x.points, 'очко', 'очки', 'очок') }; }) }; }
  }

  class Club extends DCLogic {
    constructor(props) { super(props); this.c = WP.by.club.get(props.param) || WP.T.clubs[0]; this.state = { sort: 'cap' }; this.title = this.c.name_uk; }
    renderVals() {
      const c = this.c, s = this.state, team = WP.T.teams.find((t) => t.club_id === c.id && t.competition_id === seasonComp(WP.current)), st = WP.standings(team.competition_id + '-reg').find((x) => x.team_id === team.id), v = WP.by.venue.get(c.home_venue_id), ts = WP.stats().teams.find((x) => x.team_id === team.id && x.stage_id.endsWith('-reg'));
      const staff = (r) => nm(WP.T.team_staff.find((x) => x.team_id === team.id && x.role === r).person_id), rows = WP.T.registrations.filter((r) => r.team_id === team.id && r.valid_from <= WP.asOf && WP.asOf <= r.valid_to).map((r) => { const x = WP.stats().players.find((y) => y.team_id === team.id && y.person_id === r.person_id) || { matches: 0, goals: 0, exclusions: 0 }, b = WP.banLeft(r.person_id); return { cap: r.cap, name: nm(r.person_id) + (r.is_captain ? ' (к)' : ''), href: pHref(r.person_id), pos: POS[r.position], year: WP.by.person.get(r.person_id).birth_year, matches: x.matches, goals: x.goals, exclusions: x.exclusions, note: b ? 'дискваліфікація: ще ' + b : '' }; });
      rows.sort((a, b) => (s.sort === 'cap' ? a.cap - b.cap : b[s.sort] - a[s.sort] || a.cap - b.cap));
      const ms = WP.T.matches.filter((m) => m.home_team_id === team.id || m.away_team_id === team.id), line = (m) => ({ href: mHref(m), t: tn(m.home_team_id) + ' — ' + tn(m.away_team_id), d: stageName(m) + ' · ' + (WP.counted(m) ? fullDate(m.kickoff) : statusTxt(m)), s: WP.counted(m) ? scoreTxt(m) : '', c: m.winner_team_id === team.id ? '#1B7F4A' : m.winner_team_id ? '#B3261E' : '#6E6E73' });
      return { name: c.name_uk, city: c.city_uk, cr: crest(c), venue: v.name_uk, venueSub: v.city_uk + ', ' + v.capacity + ' місць', founded: c.founded, coach: staff('coach'), asst: staff('assistant_coach'),
        tiles: [['Місце', st.position, st.points + ' ' + many(st.points, 'очко', 'очки', 'очок')], ['Перемоги', st.won, st.drawn + ' ' + many(st.drawn, 'нічия', 'нічиї', 'нічиїх') + ', ' + st.lost + ' ' + many(st.lost, 'поразка', 'поразки', 'поразок')], ['Голів за матч', dec(ts.goals_for / ts.matches), 'пропускає ' + dec(ts.goals_against / ts.matches)], ['Більшість', pct(ts.goals_power_play, ts.power_plays), ts.goals_power_play + ' з ' + ts.power_plays]].map(([label, val, sub]) => ({ label, v: val, sub })),
        heads: [['cap', '№'], ['matches', 'Матчі'], ['goals', 'Голи'], ['exclusions', 'Вил.']].reduce((o, [k, l]) => { o[k] = { l: l + (s.sort === k ? (k === 'cap' ? ' ↑' : ' ↓') : ''), c: s.sort === k ? '#1D1D1F' : '#6E6E73', pick: () => this.setState({ sort: k }) }; return o; }, {}), rows,
        results: ms.filter(WP.counted).sort((a, b) => WP.time(b) - WP.time(a)).slice(0, 6).map(line), nexts: ms.filter((m) => !WP.counted(m)).sort((a, b) => (a.kickoff ? WP.time(a) : 9e15) - (b.kickoff ? WP.time(b) : 9e15)).slice(0, 5).map(line) };
    }
  }

  class Players extends DCLogic {
    constructor(props) { super(props); this.state = { sort: props.param === 'stats' ? 'goals' : 'name', club: '', q: '', season: WP.current }; }
    renderVals() {
      const s = this.state, NUM = [['matches', 'М'], ['goals', 'Голи'], ['avg', 'За матч'], ['goals_field', 'З гри'], ['goals_power_play', 'Більш.'], ['goals_penalty', 'Пен.'], ['exclusions', 'Вил.']], q = s.q.trim().toLowerCase().replace(/['’]/g, '');
      const all = WP.once('list' + s.season, () => [...WP.totals('players', s.season).values()].map((x) => { const p = WP.by.person.get(x.person_id), c = WP.club(x.team_id); return { ...x, avg: x.goals / x.matches, avgTxt: dec(x.goals / x.matches), name: p.last_name_uk + ' ' + p.first_name_uk, key: (p.last_name_uk + ' ' + p.first_name_uk + ' ' + p.last_name_uk).toLowerCase().replace(/['’]/g, ''), href: pHref(p.id), club: c.name_uk, cid: c.id, cr: crest(c) }; }));
      const rows = all.filter((x) => (!s.club || x.cid === s.club) && x.key.includes(q)).sort((a, b) => (s.sort === 'name' ? 0 : b[s.sort] - a[s.sort]) || a.name.localeCompare(b.name, 'uk'));
      const h = (k, l) => ({ l: l + (s.sort === k ? (k === 'name' ? ' ↑' : ' ↓') : ''), c: s.sort === k ? '#1D1D1F' : '#6E6E73', pick: () => this.setState({ sort: k }) });
      return { isStats: this.props.param === 'stats', isList: this.props.param !== 'stats', rows: rows.map((r, i) => ({ ...r, n: i + 1 })), none: !rows.length, count: rows.length + ' ' + many(rows.length, 'гравець', 'гравці', 'гравців'), nameHead: h('name', 'Гравець'), heads: NUM.map(([k, l]) => h(k, l)), q: s.q, onQ: (e) => this.setState({ q: e.target.value }),
        seasons: WP.T.seasons.slice().reverse().map((x) => ({ label: x.name, ...pill(s.season === x.id), pick: () => this.setState({ season: x.id }) })), clubs: [{ id: '', name_uk: 'Усі клуби' }].concat(WP.T.clubs).map((c) => { const on = s.club === c.id; return { label: c.name_uk, on: String(on), bg: on ? '#1D1D1F' : '#FFFFFF', fg: on ? '#FFFFFF' : '#1D1D1F', bd: on ? '#1D1D1F' : '#D2D2D7', pick: () => this.setState({ club: c.id }) }; }) };
    }
  }
  window.PAGES = { home: Home, match: Match, player: Player, clubs: Clubs, club: Club, players: Players };
})();
