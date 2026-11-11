import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddPasswordResetRequests1794100000000 implements MigrationInterface {
  name = 'AddPasswordResetRequests1794100000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "password_reset_requests" (
        "id_request" SERIAL NOT NULL,
        "user_id" integer NOT NULL,
        "status" character varying(20) NOT NULL DEFAULT 'pending',
        "token_hash" character varying(64),
        "expires_at" TIMESTAMP WITH TIME ZONE,
        "processed_by_user_id" integer,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_password_reset_requests" PRIMARY KEY ("id_request"),
        CONSTRAINT "CK_password_reset_requests_status" CHECK ("status" IN ('pending', 'link_generated', 'completed')),
        CONSTRAINT "FK_password_reset_requests_user" FOREIGN KEY ("user_id") REFERENCES "users"("id_user") ON DELETE CASCADE,
        CONSTRAINT "FK_password_reset_requests_processor" FOREIGN KEY ("processed_by_user_id") REFERENCES "users"("id_user") ON DELETE SET NULL
      )
    `);
    await queryRunner.query(`CREATE UNIQUE INDEX "uq_password_reset_requests_token_hash" ON "password_reset_requests" ("token_hash")`);
    await queryRunner.query(`CREATE INDEX "ix_password_reset_requests_status_created" ON "password_reset_requests" ("status", "created_at")`);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "public"."ix_password_reset_requests_status_created"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "public"."uq_password_reset_requests_token_hash"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "password_reset_requests"`);
  }
}
