import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddMatchCompetition1794700000000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "matchs" ADD "competition" varchar(12) NOT NULL DEFAULT 'league'
      CHECK ("competition" IN ('league', 'cup'))`);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('ALTER TABLE "matchs" DROP COLUMN "competition"');
  }
}
