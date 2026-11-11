import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddAuthRefreshSessions1794000000000 implements MigrationInterface {
  name = 'AddAuthRefreshSessions1794000000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "auth_refresh_sessions" (
        "id_session" SERIAL NOT NULL,
        "user_id" integer NOT NULL,
        "token_hash" character varying(64) NOT NULL,
        "expires_at" TIMESTAMP WITH TIME ZONE NOT NULL,
        "revoked_at" TIMESTAMP WITH TIME ZONE,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_auth_refresh_sessions" PRIMARY KEY ("id_session"),
        CONSTRAINT "FK_auth_refresh_sessions_user" FOREIGN KEY ("user_id") REFERENCES "users"("id_user") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(`CREATE UNIQUE INDEX "uq_auth_refresh_sessions_token_hash" ON "auth_refresh_sessions" ("token_hash")`);
    await queryRunner.query(`CREATE INDEX "ix_auth_refresh_sessions_user_id" ON "auth_refresh_sessions" ("user_id")`);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "public"."ix_auth_refresh_sessions_user_id"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "public"."uq_auth_refresh_sessions_token_hash"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "auth_refresh_sessions"`);
  }
}
