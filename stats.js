// Расчёты портала. Вход: таблицы из data.json (протоколы и справочники). Таблица, статистика и личные встречи считаются здесь.
(function (root) {
  function create(raw) {
    const T = {};
    for (const t in raw.tables) { const { cols, rows } = raw.tables[t]; T[t] = rows.map((r) => { const o = {}; cols.forEach((c, i) => { o[c] = r[i]; }); return o; }); }
    const index = (rows, k = 'id') => new Map(rows.map((r) => [r[k], r]));
    const group = (rows, k) => { const m = new Map(); for (const r of rows) { if (!m.has(r[k])) m.set(r[k], []); m.get(r[k]).push(r); } return m; };
    const by = { match: index(T.matches), person: index(T.people), club: index(T.clubs), team: index(T.teams), stage: index(T.stages), competition: index(T.competitions), season: index(T.seasons), venue: index(T.venues), media: index(T.media) };
    const of = {}; for (const t of ['match_periods', 'lineups', 'goals', 'exclusions', 'penalties', 'goalkeepers', 'shootout_attempts', 'match_officials']) { const g = group(T[t], 'match_id'); of[t] = (id) => g.get(id) || []; }
    const memo = new Map(); const once = (k, f) => { if (!memo.has(k)) memo.set(k, f()); return memo.get(k); };
    const counted = (m) => m.status === 'finished' || m.status === 'technical';
    const time = (m) => Date.parse(m.kickoff);
    const other = (m, team) => (m.home_team_id === team ? m.away_team_id : m.home_team_id);

    // Таблица: очки и порядок критериев берутся из правил соревнования.
    function standings(stageId, upto = 99) {
      return once('st' + stageId + upto, () => {
        const c = by.competition.get(by.stage.get(stageId).competition_id);
        const ids = T.teams.filter((t) => t.competition_id === c.id).map((t) => t.id);
        const games = T.matches.filter((m) => m.stage_id === stageId && counted(m) && m.round <= upto).sort((a, b) => time(a) - time(b));
        const tally = (set, ms) => {
          const r = new Map(set.map((id) => [id, { stage_id: stageId, team_id: id, played: 0, won: 0, drawn: 0, lost: 0, goals_for: 0, goals_against: 0, adjustment: 0, form: '', goal_diff: 0, points: 0 }]));
          for (const m of ms) for (const [id, gf, ga] of [[m.home_team_id, m.home_score, m.away_score], [m.away_team_id, m.away_score, m.home_score]]) {
            const x = r.get(id), k = gf > ga ? 'W' : gf < ga ? 'L' : 'D';
            x.played++; x.goals_for += gf; x.goals_against += ga; x.goal_diff += gf - ga; x.form = (x.form + k).slice(-5);
            x[{ W: 'won', L: 'lost', D: 'drawn' }[k]]++; x.points += { W: c.points_win, L: c.points_loss, D: c.points_draw }[k];
          }
          return r;
        };
        const all = tally(ids, games);
        for (const a of T.point_adjustments) if (all.has(a.team_id) && a.from_round <= upto) { const x = all.get(a.team_id); x.adjustment += a.points; x.points += a.points; }
        const order = c.tiebreakers.split(','), out = [];
        const levels = [...new Set([...all.values()].map((x) => x.points))].sort((a, b) => b - a);
        for (const p of levels) {
          const tied = ids.filter((id) => all.get(id).points === p), set = new Set(tied);
          const mini = tally(tied, games.filter((m) => set.has(m.home_team_id) && set.has(m.away_team_id)));
          const crit = { h2h_points: (i) => mini.get(i).points, h2h_goal_diff: (i) => mini.get(i).goal_diff, goal_diff: (i) => all.get(i).goal_diff, goals_for: (i) => all.get(i).goals_for };
          tied.sort((a, b) => { for (const k of order) { const d = crit[k](b) - crit[k](a); if (d) return d; } return a < b ? -1 : 1; });
          out.push(...tied.map((id) => all.get(id)));
        }
        return out.map((x, i) => ({ position: i + 1, ...x }));
      });
    }

    const stats = () => once('stats', () => {
      const P = new Map(), G = new Map(), S = new Map();
      const get = (map, keys, vals, fields) => { const k = vals.join('|'); if (!map.has(k)) { const o = {}; keys.forEach((n, i) => { o[n] = vals[i]; }); fields.forEach((f) => { o[f] = 0; }); map.set(k, o); } return map.get(k); };
      const PF = ['matches', 'goals', 'goals_field', 'goals_power_play', 'goals_penalty', 'penalties_taken', 'penalties_earned', 'exclusions', 'third_fouls'];
      const TF = ['matches', 'goals_for', 'goals_against', 'goals_field', 'goals_power_play', 'goals_penalty', 'power_plays', 'penalties_taken', 'exclusions'];
      for (const m of T.matches) {
        if (m.status !== 'finished') continue;
        const pl = (t, p) => get(P, ['stage_id', 'team_id', 'person_id'], [m.stage_id, t, p], PF), tm = (t) => get(S, ['stage_id', 'team_id'], [m.stage_id, t], TF);
        for (const [t, gf, ga] of [[m.home_team_id, m.home_score, m.away_score], [m.away_team_id, m.away_score, m.home_score]]) { const x = tm(t); x.matches++; x.goals_for += gf; x.goals_against += ga; }
        for (const r of of.lineups(m.id)) pl(r.team_id, r.person_id).matches++;
        for (const g of of.goals(m.id)) { const x = pl(g.team_id, g.person_id); x.goals += g.count; x['goals_' + g.type] += g.count; tm(g.team_id)['goals_' + g.type] += g.count; }
        for (const e of of.exclusions(m.id)) { const x = pl(e.team_id, e.person_id); x.exclusions++; x.third_fouls += e.is_third_foul; tm(e.team_id).exclusions++; if (!e.is_simultaneous) tm(other(m, e.team_id)).power_plays++; }
        for (const q of of.penalties(m.id)) { pl(q.team_id, q.taken_by).penalties_taken++; pl(q.team_id, q.earned_by).penalties_earned++; pl(other(m, q.team_id), q.fouled_by).third_fouls += q.is_third_foul; tm(q.team_id).penalties_taken++; }
        for (const k of of.goalkeepers(m.id)) { const x = get(G, ['stage_id', 'team_id', 'person_id'], [m.stage_id, k.team_id, k.person_id], ['matches', 'starts', 'conceded']); x.matches++; x.starts += k.started; x.conceded += k.conceded; }
      }
      return { players: [...P.values()], keepers: [...G.values()], teams: [...S.values()] };
    });

    const clubId = (team) => by.team.get(team).club_id;
    const headToHead = () => once('h2h', () => {
      const H = new Map();
      for (const m of T.matches) {
        if (!counted(m)) continue;
        const h = clubId(m.home_team_id), a = clubId(m.away_team_id), [x, y] = [h, a].sort(), k = x + '|' + y, w = m.winner_team_id && clubId(m.winner_team_id);
        if (!H.has(k)) H.set(k, { club_a_id: x, club_b_id: y, played: 0, wins_a: 0, draws: 0, wins_b: 0, goals_a: 0, goals_b: 0 });
        const r = H.get(k); r.played++; r[w === x ? 'wins_a' : w === y ? 'wins_b' : 'draws']++;
        r.goals_a += h === x ? m.home_score : m.away_score; r.goals_b += h === x ? m.away_score : m.home_score;
      }
      return [...H.values()];
    });
    const referees = () => once('ref', () => {
      const R = new Map();
      for (const o of T.match_officials) {
        const m = by.match.get(o.match_id); if (!o.role.startsWith('referee') || m.status !== 'finished') continue;
        const k = m.season_id + '|' + o.person_id; if (!R.has(k)) R.set(k, { season_id: m.season_id, person_id: o.person_id, matches: 0, exclusions: 0, penalties: 0 });
        const r = R.get(k); r.matches++; r.exclusions += of.exclusions(m.id).length; r.penalties += of.penalties(m.id).length;
      }
      return [...R.values()];
    });

    // Сумма строк статистики игроков по человеку для сезона (все этапы и клубы).
    const seasonOf = (stageId) => by.competition.get(by.stage.get(stageId).competition_id).season_id;
    const totals = (kind, season) => once('tot' + kind + season, () => {
      const m = new Map();
      for (const r of stats()[kind]) {
        if (season && seasonOf(r.stage_id) !== season) continue;
        const x = m.get(r.person_id) || { person_id: r.person_id }; for (const k in r) if (typeof r[k] === 'number') x[k] = (x[k] || 0) + r[k];
        x.team_id = r.team_id; m.set(r.person_id, x);
      }
      return m;
    });

    // Сколько матчей дисквалификации осталось игроку.
    const banLeft = (person) => T.discipline_decisions.filter((d) => d.person_id === person && d.kind === 'ban')
      .reduce((n, d) => n + d.ban_matches - T.suspension_matches.filter((s) => s.decision_id === d.id).length, 0);
    // Заявка, действующая на дату (по умолчанию на дату среза).
    const registration = (person, on = raw.as_of) => T.registrations.find((r) => r.person_id === person && r.valid_from <= on && on <= r.valid_to);

    return { asOf: raw.as_of, T, by, of, counted, time, other, once, standings, stats, headToHead, referees, totals, banLeft, registration, clubId, seasonOf,
      club: (team) => by.club.get(clubId(team)), current: T.seasons.find((s) => s.is_current).id };
  }
  root.createPortal = create;
  if (typeof module !== 'undefined') module.exports = { create };
})(typeof window !== 'undefined' ? window : globalThis);
