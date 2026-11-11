import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddAvailabilityProvenance1794300000000 implements MigrationInterface {
  name = 'AddAvailabilityProvenance1794300000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "match_sheets" ADD "commentaire" text`);
    await queryRunner.query(`ALTER TABLE "match_sheets" ADD "modified_by_user_id" integer`);
    await queryRunner.query(`ALTER TABLE "match_sheets" ADD "presence_source" character varying(20) NOT NULL DEFAULT 'historique'`);
    await queryRunner.query(`ALTER TABLE "match_sheets" ADD "locked_by_trainer" boolean NOT NULL DEFAULT false`);
    await queryRunner.query(`ALTER TABLE "match_sheets" ADD "availability_updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()`);
    await queryRunner.query(`ALTER TABLE "match_sheets" ADD CONSTRAINT "CK_match_sheets_presence_source" CHECK ("presence_source" IN ('historique', 'utilisateur', 'encadrement'))`);
    await queryRunner.query(`ALTER TABLE "match_sheets" ADD CONSTRAINT "FK_match_sheets_modified_by" FOREIGN KEY ("modified_by_user_id") REFERENCES "users"("id_user") ON DELETE SET NULL`);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "match_sheets" DROP CONSTRAINT "FK_match_sheets_modified_by"`);
    await queryRunner.query(`ALTER TABLE "match_sheets" DROP CONSTRAINT "CK_match_sheets_presence_source"`);
    await queryRunner.query(`ALTER TABLE "match_sheets" DROP COLUMN "availability_updated_at"`);
    await queryRunner.query(`ALTER TABLE "match_sheets" DROP COLUMN "locked_by_trainer"`);
    await queryRunner.query(`ALTER TABLE "match_sheets" DROP COLUMN "presence_source"`);
    await queryRunner.query(`ALTER TABLE "match_sheets" DROP COLUMN "modified_by_user_id"`);
    await queryRunner.query(`ALTER TABLE "match_sheets" DROP COLUMN "commentaire"`);
  }
}
