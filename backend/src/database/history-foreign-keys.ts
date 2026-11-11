import type { QueryRunner } from 'typeorm';

const historyTable = 'public.__club_fk_migration_history';
const targets = [
  { table: 'matchs', column: 'id_saison', parent: 'saisons', parentColumn: 'id_saison' },
  { table: 'matchs', column: 'id_opp', parent: 'opponents', parentColumn: 'id_opp' },
  { table: 'matchs', column: 'id_stadium', parent: 'stadium', parentColumn: 'id_stadium' },
  { table: 'match_sheets', column: 'id_match', parent: 'matchs', parentColumn: 'id_match' },
  { table: 'match_sheets', column: 'id_user', parent: 'users', parentColumn: 'id_user' },
  { table: 'training_attendance', column: 'id_training', parent: 'trainings', parentColumn: 'id_training' },
  { table: 'training_attendance', column: 'id_user', parent: 'users', parentColumn: 'id_user' },
] as const;

interface SavedConstraint {
  table: string;
  name: string;
  original: string;
  replacement: string;
}

function quoteIdentifier(value: string): string {
  return `"${value.replace(/"/g, '""')}"`;
}

function relation(table: string): string {
  return `"public".${quoteIdentifier(table)}`;
}

async function inTransaction(queryRunner: QueryRunner, action: () => Promise<void>): Promise<void> {
  const ownsTransaction = !queryRunner.isTransactionActive;
  if (ownsTransaction) await queryRunner.startTransaction();
  try {
    await action();
    if (ownsTransaction) await queryRunner.commitTransaction();
  } catch (error) {
    if (ownsTransaction) await queryRunner.rollbackTransaction();
    throw error;
  }
}

async function lockRelations(queryRunner: QueryRunner): Promise<void> {
  const tables = [...new Set(targets.map(target => target.table))].sort();
  await queryRunner.query(`LOCK TABLE ${tables.map(relation).join(', ')} IN ACCESS EXCLUSIVE MODE`);
}

function withRestrict(definition: string): string {
  const action = /\bON DELETE (?:NO ACTION|RESTRICT|CASCADE|SET NULL|SET DEFAULT)(?: \([^)]*\))?/;
  if (action.test(definition)) return definition.replace(action, 'ON DELETE RESTRICT');
  const suffix = definition.search(/\s+(?:ON UPDATE|(?:NOT )?DEFERRABLE|NOT VALID)\b/);
  return suffix < 0
    ? `${definition} ON DELETE RESTRICT`
    : `${definition.slice(0, suffix)} ON DELETE RESTRICT${definition.slice(suffix)}`;
}

async function currentDefinition(queryRunner: QueryRunner, table: string, name: string): Promise<string | undefined> {
  const rows: { definition: string }[] = await queryRunner.query(`
    SELECT pg_get_constraintdef(c.oid, false) AS definition
    FROM pg_constraint c
    WHERE c.conrelid = to_regclass($1) AND c.conname = $2 AND c.contype = 'f'
  `, [`public.${table}`, name]);
  return rows[0]?.definition;
}

export async function restrictHistoryForeignKeys(queryRunner: QueryRunner, migration: string): Promise<void> {
  await inTransaction(queryRunner, async () => {
    // Même résolution des noms de tables lors de l'enregistrement et de la restauration.
    await queryRunner.query('SET LOCAL search_path TO public, pg_catalog');
    await lockRelations(queryRunner);
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS ${historyTable} (
        migration text PRIMARY KEY,
        constraints_before jsonb NOT NULL
      )
    `);
    const previous: unknown[] = await queryRunner.query(
      `SELECT migration FROM ${historyTable} WHERE migration = $1`, [migration],
    );
    if (previous.length) throw new Error(`Définitions déjà enregistrées pour ${migration}. Intervention interrompue.`);

    const saved: SavedConstraint[] = [];
    for (const target of targets) {
      const rows: { name: string; definition: string }[] = await queryRunner.query(`
        SELECT c.conname AS name, pg_get_constraintdef(c.oid, false) AS definition
        FROM pg_constraint c
        JOIN pg_attribute child ON child.attrelid = c.conrelid AND child.attname = $2
        JOIN pg_attribute parent ON parent.attrelid = c.confrelid AND parent.attname = $4
        WHERE c.contype = 'f'
          AND c.conrelid = to_regclass($1)
          AND c.confrelid = to_regclass($3)
          AND c.conkey = ARRAY[child.attnum]::smallint[]
          AND c.confkey = ARRAY[parent.attnum]::smallint[]
        ORDER BY c.conname
      `, [`public.${target.table}`, target.column, `public.${target.parent}`, target.parentColumn]);
      if (!rows.length) {
        throw new Error(`Clé étrangère absente : ${target.table}.${target.column}. Migration annulée sans inventer de relation.`);
      }
      // Inclure les éventuels doublons laissés par l'ancienne migration.
      for (const row of rows) {
        const replacement = withRestrict(row.definition);
        if (replacement !== row.definition) {
          saved.push({ table: target.table, name: row.name, original: row.definition, replacement });
        }
      }
    }

    for (const constraint of saved) {
      await queryRunner.query(`ALTER TABLE ${relation(constraint.table)} DROP CONSTRAINT ${quoteIdentifier(constraint.name)}`);
      await queryRunner.query(`ALTER TABLE ${relation(constraint.table)} ADD CONSTRAINT ${quoteIdentifier(constraint.name)} ${constraint.replacement}`);
      const definition = await currentDefinition(queryRunner, constraint.table, constraint.name);
      if (!definition) throw new Error('La clé étrangère remplacée est introuvable.');
      constraint.replacement = definition;
    }
    await queryRunner.query(
      `INSERT INTO ${historyTable} (migration, constraints_before) VALUES ($1, $2::jsonb)`,
      [migration, JSON.stringify(saved)],
    );
  });
}

export async function restoreHistoryForeignKeys(queryRunner: QueryRunner, migration: string): Promise<void> {
  await inTransaction(queryRunner, async () => {
    await queryRunner.query('SET LOCAL search_path TO public, pg_catalog');
    await lockRelations(queryRunner);
    const tables: { present: string | null }[] = await queryRunner.query(
      'SELECT to_regclass($1)::text AS present', [historyTable],
    );
    if (!tables[0]?.present) {
      throw new Error('Retour arrière refusé : anciennes définitions non enregistrées. Les clés étrangères sont conservées.');
    }
    const rows: { constraints_before: SavedConstraint[] }[] = await queryRunner.query(
      `SELECT constraints_before FROM ${historyTable} WHERE migration = $1`, [migration],
    );
    if (!rows.length) {
      throw new Error('Retour arrière refusé pour cette ancienne migration sans historique. Les clés étrangères sont conservées.');
    }
    const saved = rows[0].constraints_before;
    // Ne pas écraser une contrainte modifiée depuis par une autre intervention.
    for (const constraint of saved) {
      if (!targets.some(target => target.table === constraint.table) ||
          await currentDefinition(queryRunner, constraint.table, constraint.name) !== constraint.replacement) {
        throw new Error('Une clé étrangère a changé depuis la migration. Retour arrière annulé.');
      }
    }
    for (const constraint of saved) {
      await queryRunner.query(`ALTER TABLE ${relation(constraint.table)} DROP CONSTRAINT ${quoteIdentifier(constraint.name)}`);
      await queryRunner.query(`ALTER TABLE ${relation(constraint.table)} ADD CONSTRAINT ${quoteIdentifier(constraint.name)} ${constraint.original}`);
    }
    await queryRunner.query(`DELETE FROM ${historyTable} WHERE migration = $1`, [migration]);
  });
}
