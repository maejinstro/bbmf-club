import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddCurrentSeason1710000000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    // 1. Ajouter la colonne is_current si elle n'existe pas encore
    await queryRunner.query(`
      ALTER TABLE "saisons" 
      ADD COLUMN IF NOT EXISTS "is_current" boolean NOT NULL DEFAULT false;
    `);

    // 2. Identifier et activer la saison courante par sa valeur métier (ex: '2026-2027')
    await queryRunner.query(`
      UPDATE "saisons" 
      SET "is_current" = true 
      WHERE "year_" = '2026-2027'
        AND NOT EXISTS (SELECT 1 FROM "saisons" WHERE "is_current" = true);
    `);

    // 3. Créer l'index unique partiel pour n'autoriser qu'une seule saison active à la fois
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "UQ_saisons_is_current_true" 
      ON "saisons" ("is_current") 
      WHERE "is_current" = true;
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Retour arrière (rollback)
    await queryRunner.query(`DROP INDEX IF EXISTS "UQ_saisons_is_current_true";`);
    await queryRunner.query(`ALTER TABLE "saisons" DROP COLUMN IF EXISTS "is_current";`);
  }
}
