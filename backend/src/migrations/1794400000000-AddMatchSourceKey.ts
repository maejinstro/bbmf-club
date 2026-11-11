import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddMatchSourceKey1794400000000 implements MigrationInterface {
  name = 'AddMatchSourceKey1794400000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "matchs" ADD "source_key" character varying(160)`);
    await queryRunner.query(`CREATE UNIQUE INDEX "uq_matchs_source_key" ON "matchs" ("source_key")`);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "public"."uq_matchs_source_key"`);
    await queryRunner.query(`ALTER TABLE "matchs" DROP COLUMN "source_key"`);
  }
}
