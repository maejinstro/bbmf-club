import { AppDataSource } from '../dist/database/data-source.js';

const sourcePrefix = 'club-data:game-list-2026-2027:';
const fixtures = [
  ['2026-09-12', '20:00:00', 'BMF BRUXELLES', 'SUNSET TUBIZE', 'UCL2'],
  ['2026-09-25', '21:00:00', 'TOURIST UNITED BRUXELLES KRAAINEM', 'BMF BRUXELLES', 'KRAA'],
  ['2026-10-10', '20:00:00', 'BMF BRUXELLES', 'SP OLYMPIQUE BRAINE', 'UCL2'],
  ['2026-10-13', '21:00:00', 'NAKAMA FUTSAL BRUXELLES 1', 'BMF BRUXELLES', 'RUIS'],
  ['2026-10-24', '20:00:00', 'BMF BRUXELLES', 'COSMOS TUBIZE', 'UCL2'],
  ['2026-11-02', '21:00:00', 'AMIS REUNIS TUBIZE', 'BMF BRUXELLES', 'TUBI'],
  ['2026-11-07', '19:00:00', 'SOCRATES BRUXELLES CLUB', 'BMF BRUXELLES', 'UCL2'],
  ['2026-11-21', '20:00:00', 'BMF BRUXELLES', 'FOOTBALL CLUB DUTCH BRUSSELS', 'UCL2'],
  ['2026-12-05', '20:00:00', 'BMF BRUXELLES', 'EVOLUTION JETTE', 'UCL2'],
  ['2026-12-11', '22:00:00', 'FUTSAL TEAM TUBIZE', 'BMF BRUXELLES', 'REBE'],
  ['2026-12-19', '20:00:00', 'BMF BRUXELLES', 'UNION 97 SAINT-GILLES', 'UCL2'],
  ['2027-01-09', '20:00:00', 'BMF BRUXELLES', 'AMIS REUNIS TUBIZE', 'UCL2'],
  ['2027-01-22', '22:00:00', 'COSMOS TUBIZE', 'BMF BRUXELLES', 'TUBI'],
  ['2027-02-06', '20:00:00', 'BMF BRUXELLES', 'TOURIST UNITED BRUXELLES KRAAINEM', 'UCL2'],
  ['2027-02-11', '21:00:00', 'SP OLYMPIQUE BRAINE', 'BMF BRUXELLES', 'REI2'],
  ['2027-02-20', '20:00:00', 'BMF BRUXELLES', 'FUTSAL TEAM TUBIZE', 'UCL2'],
  ['2027-02-26', '21:00:00', 'FOOTBALL CLUB DUTCH BRUSSELS', 'BMF BRUXELLES', 'WEMM'],
  ['2027-03-01', '21:00:00', 'SUNSET TUBIZE', 'BMF BRUXELLES', 'TUBI'],
  ['2027-03-06', '20:00:00', 'BMF BRUXELLES', 'BLUE STAR UNITED BRUXELLES', 'UCL2'],
  ['2027-03-20', '20:00:00', 'BMF BRUXELLES', 'SOCRATES BRUXELLES CLUB', 'UCL2'],
  ['2027-04-01', '22:00:00', 'EVOLUTION JETTE', 'BMF BRUXELLES', 'DROG'],
  ['2027-04-07', '21:00:00', 'UNION 97 SAINT-GILLES', 'BMF BRUXELLES', 'DROG'],
  ['2027-04-17', '20:00:00', 'BMF BRUXELLES', 'NAKAMA FUTSAL BRUXELLES 1', 'UCL2'],
  ['2027-05-03', '22:00:00', 'BLUE STAR UNITED BRUXELLES', 'BMF BRUXELLES', 'SOI3'],
];
// Scores verified against the official LFFS 2026-2027 calendar on 2026-11-05.
// Values are always stored from BMF's point of view, even when BMF is away.
const officialResults = new Map([
  ['2026-09-12:SUNSET TUBIZE', { club: 0, opponent: 4, game: 'BWP4B1104' }],
  ['2026-09-25:TOURIST UNITED BRUXELLES KRAAINEM', { club: 4, opponent: 2, game: 'BWP4B1303' }],
  ['2026-10-10:SP OLYMPIQUE BRAINE', { club: 4, opponent: 10, game: 'BWP4B1505' }],
  ['2026-10-13:NAKAMA FUTSAL BRUXELLES 1', { club: 6, opponent: 8, game: 'BWP4B1602' }],
  ['2026-10-24:COSMOS TUBIZE', { club: 2, opponent: 6, game: 'BWP4B1706' }],
  ['2026-11-02:AMIS REUNIS TUBIZE', { club: 3, opponent: 9, game: 'BWP4B1901' }],
]);

const normalizeName = value => value.replace(/\s+/g, ' ').trim();
const slug = value => normalizeName(value).replace(/[^A-Za-z0-9]+/g, '_').replace(/^_|_$/g, '');
const queryRunner = AppDataSource.createQueryRunner();
let added = 0;
let skipped = 0;
let resultsUpdated = 0;
let opponentsAdded = 0;
let venuesAdded = 0;

try {
  await AppDataSource.initialize();
  await queryRunner.connect();
  await queryRunner.startTransaction();

  if (process.argv.includes('--rollback')) {
    const imported = await queryRunner.query(
      'SELECT id_match, match_status, score_club, score_opp FROM matchs WHERE source_key LIKE $1 FOR UPDATE',
      [`${sourcePrefix}%`],
    );
    for (const match of imported) {
      if (match.match_status !== 'scheduled' || match.score_club !== null || match.score_opp !== null) {
        throw new Error('Annulation refusée : une rencontre importée a été modifiée depuis le chargement.');
      }
      const sheets = await queryRunner.query('SELECT 1 FROM match_sheets WHERE id_match = $1 LIMIT 1', [match.id_match]);
      if (sheets.length) throw new Error('Annulation refusée : une rencontre importée contient une feuille de match.');
    }
    for (const match of imported) await queryRunner.query('DELETE FROM matchs WHERE id_match = $1', [match.id_match]);
    await queryRunner.commitTransaction();
    console.log(JSON.stringify({ rollback: true, removed: imported.length }));
  } else {

  const seasons = await queryRunner.query(
    'SELECT id_saison FROM saisons WHERE year_ = $1 AND is_current = true',
    ['2026-2027'],
  );
  if (seasons.length !== 1) throw new Error('La saison courante 2026-2027 doit exister une seule fois.');
  const seasonId = seasons[0].id_saison;
  const opponentIds = new Map();
  const venueIds = new Map();

  for (const [date, time, homeTeam, awayTeam, venueCode] of fixtures) {
    const normalizedHome = normalizeName(homeTeam);
    const normalizedAway = normalizeName(awayTeam);
    const opponentName = normalizedHome === 'BMF BRUXELLES' ? normalizedAway : normalizedHome;
    const homeAway = normalizedHome === 'BMF BRUXELLES' ? 'home' : 'away';
    const sourceKey = `${sourcePrefix}${date}:${slug(opponentName)}`;
    const officialResult = officialResults.get(`${date}:${opponentName}`);
    const existingSource = await queryRunner.query('SELECT id_match FROM matchs WHERE source_key = $1', [sourceKey]);
    if (existingSource.length) {
      if (officialResult) {
        const [current] = await queryRunner.query(
          'SELECT match_status, score_club, score_opp FROM matchs WHERE id_match = $1 FOR UPDATE',
          [existingSource[0].id_match],
        );
        if (current.match_status === 'scheduled' && current.score_club === null && current.score_opp === null) {
          await queryRunner.query(
            "UPDATE matchs SET match_status = 'played', score_club = $1, score_opp = $2 WHERE id_match = $3",
            [officialResult.club, officialResult.opponent, existingSource[0].id_match],
          );
          resultsUpdated++;
        } else if (current.match_status === 'played' && current.score_club === officialResult.club && current.score_opp === officialResult.opponent) {
          skipped++;
        } else {
          throw new Error(`Conflit avec le résultat officiel ${officialResult.game} pour ${date} contre ${opponentName}.`);
        }
      } else {
        skipped++;
      }
      continue;
    }

    let opponentId = opponentIds.get(opponentName);
    if (!opponentId) {
      const existingOpponent = await queryRunner.query(
        'SELECT id_opp FROM opponents WHERE lower(trim(name)) = lower($1) ORDER BY id_opp LIMIT 1',
        [opponentName],
      );
      if (existingOpponent.length) opponentId = existingOpponent[0].id_opp;
      else {
        const inserted = await queryRunner.query('INSERT INTO opponents(name) VALUES($1) RETURNING id_opp', [opponentName]);
        opponentId = inserted[0].id_opp;
        opponentsAdded++;
      }
      opponentIds.set(opponentName, opponentId);
    }

    const duplicate = await queryRunner.query(
      'SELECT id_match FROM matchs WHERE date_m = $1::timestamp AND id_saison = $2 AND id_opp = $3',
      [`${date} ${time}`, seasonId, opponentId],
    );
    if (duplicate.length) { skipped++; continue; }

    let stadiumId = venueIds.get(venueCode);
    if (!stadiumId) {
      const existingVenue = await queryRunner.query(
        'SELECT id_stadium FROM stadium WHERE lower(trim(name)) = lower($1) ORDER BY id_stadium LIMIT 1',
        [venueCode],
      );
      if (existingVenue.length) stadiumId = existingVenue[0].id_stadium;
      else {
        const inserted = await queryRunner.query(
          'INSERT INTO stadium(name, street, town, parking) VALUES($1, $2, $3, NULL) RETURNING id_stadium',
          [venueCode, '', ''],
        );
        stadiumId = inserted[0].id_stadium;
        venuesAdded++;
      }
      venueIds.set(venueCode, stadiumId);
    }

    await queryRunner.query(
      `INSERT INTO matchs(date_m, match_status, home_away, score_club, score_opp, id_opp, id_saison, id_stadium, source_key)
       VALUES($1::timestamp, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [
        `${date} ${time}`,
        officialResult ? 'played' : 'scheduled',
        homeAway,
        officialResult?.club ?? null,
        officialResult?.opponent ?? null,
        opponentId,
        seasonId,
        stadiumId,
        sourceKey,
      ],
    );
    added++;
  }

  await queryRunner.commitTransaction();
  console.log(JSON.stringify({ source: 'game_list-24-08-2026-18-35.xlsx', officialResults: 'LFFS 2026-2027 calendar', fixtures: fixtures.length, added, resultsUpdated, skipped, opponentsAdded, venuesAdded }));
  }
} catch (error) {
  if (queryRunner.isTransactionActive) await queryRunner.rollbackTransaction();
  console.error(error instanceof Error ? error.message : 'Import des rencontres échoué.');
  process.exitCode = 1;
} finally {
  if (queryRunner.isReleased === false) await queryRunner.release();
  if (AppDataSource.isInitialized) await AppDataSource.destroy();
}
