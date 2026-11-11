import { MigrationInterface, QueryRunner } from "typeorm";

export class InitialClubSchema1709999999999 implements MigrationInterface {
    name = 'InitialClubSchema1709999999999'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "membership" ("id_membership" SERIAL NOT NULL, "amount" numeric(10,2), "status" character varying(50) NOT NULL DEFAULT 'unpaid', "payment_date" date, "id_saison" integer NOT NULL, "id_user" integer NOT NULL, CONSTRAINT "PK_cb7ba868f032a395f8fe6446d46" PRIMARY KEY ("id_membership"))`);
        await queryRunner.query(`CREATE UNIQUE INDEX "uq_membership_user_saison" ON "membership"  ("id_saison", "id_user") `);
        await queryRunner.query(`CREATE UNIQUE INDEX "pk_membership" ON "membership"  ("id_membership") `);
        await queryRunner.query(`CREATE TABLE "trainings" ("id_training" SERIAL NOT NULL, "name" character varying(100) NOT NULL, "date_" TIMESTAMP, "training_status" character varying(50) NOT NULL DEFAULT 'scheduled', "id_saison" integer, CONSTRAINT "PK_2c3521470134ac0d718d2dd4de6" PRIMARY KEY ("id_training"))`);
        await queryRunner.query(`CREATE UNIQUE INDEX "pk_trainings" ON "trainings"  ("id_training") `);
        await queryRunner.query(`CREATE TABLE "training_attendance" ("id_user" integer NOT NULL, "id_training" integer NOT NULL, "user_training_status" character varying(50) NOT NULL, CONSTRAINT "PK_1c848bc83cb881d88c4f759b5b7" PRIMARY KEY ("id_user", "id_training"))`);
        await queryRunner.query(`CREATE UNIQUE INDEX "pk_training_attendance" ON "training_attendance"  ("id_training", "id_user") `);
        await queryRunner.query(`CREATE TABLE "users" ("id_user" SERIAL NOT NULL, "email" character varying(255) NOT NULL, "password_hash" character varying NOT NULL, "username" character varying(50) NOT NULL, "last_name" character varying(50), "first_name" character varying(50), "birthdate" date, "phone" character varying(30), "position_" character varying(50), "role" character varying(50) NOT NULL, CONSTRAINT "UQ_97672ac88f789774dd47f7c8be3" UNIQUE ("email"), CONSTRAINT "UQ_fe0bb3f6520ee0469504521e710" UNIQUE ("username"), CONSTRAINT "PK_fbb07fa6fbd1d74bee9782fb945" PRIMARY KEY ("id_user"))`);
        await queryRunner.query(`CREATE UNIQUE INDEX "pk_users" ON "users"  ("id_user") `);
        await queryRunner.query(`CREATE TABLE "match_sheets" ("id_user" integer NOT NULL, "id_match" integer NOT NULL, "player_note" numeric(4,2), "player_goals" integer NOT NULL DEFAULT 0, "player_assists" integer NOT NULL DEFAULT 0, "mvp_rank" integer, "c_yellow" integer NOT NULL DEFAULT 0, "c_red" integer NOT NULL DEFAULT 0, "injury" boolean NOT NULL DEFAULT false, "playtime" integer NOT NULL DEFAULT 0, "availability_status" character varying(50) NOT NULL, CONSTRAINT "PK_62fa0f349ae82afbd4bf3d3645a" PRIMARY KEY ("id_user", "id_match"))`);
        await queryRunner.query(`CREATE UNIQUE INDEX "pk_match_sheets" ON "match_sheets"  ("id_match", "id_user") `);
        await queryRunner.query(`CREATE TABLE "opponents" ("id_opp" SERIAL NOT NULL, "name" character varying(100) NOT NULL, CONSTRAINT "PK_dd0433fa36d7fd8598adc175fc2" PRIMARY KEY ("id_opp"))`);
        await queryRunner.query(`CREATE UNIQUE INDEX "pk_opponents" ON "opponents"  ("id_opp") `);
        await queryRunner.query(`CREATE TABLE "stadium" ("id_stadium" SERIAL NOT NULL, "name" character varying(100) NOT NULL, "street" character varying(255) NOT NULL, "town" character varying(100) NOT NULL, "parking" boolean, CONSTRAINT "PK_71688c3364defd66fe42754fec1" PRIMARY KEY ("id_stadium"))`);
        await queryRunner.query(`CREATE UNIQUE INDEX "pk_stadium" ON "stadium"  ("id_stadium") `);
        await queryRunner.query(`CREATE TABLE "matchs" ("id_match" SERIAL NOT NULL, "date_m" TIMESTAMP NOT NULL, "score_club" integer, "score_opp" integer, "match_status" character varying(50) NOT NULL DEFAULT 'scheduled', "home_away" character varying(50), "id_opp" integer, "id_saison" integer, "id_stadium" integer, CONSTRAINT "PK_a7cee7bc188771333e3b4282be8" PRIMARY KEY ("id_match"))`);
        await queryRunner.query(`CREATE UNIQUE INDEX "pk_matchs" ON "matchs"  ("id_match") `);
        await queryRunner.query(`CREATE TABLE "mainclub" ("id_club" SERIAL NOT NULL, "name" character varying(100) NOT NULL, "registration_number" character varying(50), "email_club" character varying(255), "head_office" character varying(255), "president_name" character varying(100), "vice_president_name" character varying(100), "main_color_hex" character varying(7), "second_color_hex" character varying(7), CONSTRAINT "PK_b2ae6f3426e06078d8756e24ec8" PRIMARY KEY ("id_club"))`);
        await queryRunner.query(`CREATE UNIQUE INDEX "pk_mainclub" ON "mainclub"  ("id_club") `);
        await queryRunner.query(`CREATE TABLE "standing" ("id_standing" SERIAL NOT NULL, "match_played" integer NOT NULL DEFAULT 0, "win" integer NOT NULL DEFAULT 0, "draw" integer NOT NULL DEFAULT 0, "lose" integer NOT NULL DEFAULT 0, "points" integer, "goal_scored" integer NOT NULL DEFAULT 0, "goal_conceded" integer NOT NULL DEFAULT 0, "goal_diff" integer, "ranking_position" integer, "id_club" integer NOT NULL, "id_saison" integer NOT NULL, CONSTRAINT "PK_1eb595bf31e00ec61e4e166ad2a" PRIMARY KEY ("id_standing"))`);
        await queryRunner.query(`CREATE UNIQUE INDEX "pk_standing" ON "standing"  ("id_standing") `);
        await queryRunner.query(`CREATE UNIQUE INDEX "uq_standing_club_saison" ON "standing"  ("id_club", "id_saison") `);
        await queryRunner.query(`CREATE TABLE "saisons" ("id_saison" SERIAL NOT NULL, "year_" character varying(15) NOT NULL, "is_current" boolean NOT NULL DEFAULT false, CONSTRAINT "UQ_74b7a577478b175a83d5fc06160" UNIQUE ("year_"), CONSTRAINT "PK_089e73514b1540369f092bf9682" PRIMARY KEY ("id_saison"))`);
        await queryRunner.query(`CREATE UNIQUE INDEX "uq_saisons_year" ON "saisons"  ("year_") `);
        await queryRunner.query(`CREATE UNIQUE INDEX "pk_saisons" ON "saisons"  ("id_saison") `);
        await queryRunner.query(`CREATE TABLE "affiliations" ("id_affiliation" SERIAL NOT NULL, "affiliation_number" character varying(50) NOT NULL, "status" character varying(50) NOT NULL DEFAULT 'inactive', "affiliation_date" date NOT NULL, "id_user" integer NOT NULL, "id_saison" integer NOT NULL, CONSTRAINT "PK_78a6dbcfaa7435236b0f93b6ba6" PRIMARY KEY ("id_affiliation"))`);
        await queryRunner.query(`CREATE UNIQUE INDEX "uq_affiliation_user_saison" ON "affiliations"  ("id_saison", "id_user") `);
        await queryRunner.query(`CREATE UNIQUE INDEX "pk_affiliations" ON "affiliations"  ("id_affiliation") `);
        await queryRunner.query(`ALTER TABLE "membership" ADD CONSTRAINT "FK_40bb21feb58d9f70eb56ec666d4" FOREIGN KEY ("id_saison") REFERENCES "saisons"("id_saison") ON DELETE RESTRICT ON UPDATE CASCADE`);
        await queryRunner.query(`ALTER TABLE "membership" ADD CONSTRAINT "FK_b8500fb2dd94bbb537414f956c6" FOREIGN KEY ("id_user") REFERENCES "users"("id_user") ON DELETE RESTRICT ON UPDATE CASCADE`);
        await queryRunner.query(`ALTER TABLE "trainings" ADD CONSTRAINT "FK_cfc6255d517c3c9b38f1295ed53" FOREIGN KEY ("id_saison") REFERENCES "saisons"("id_saison") ON DELETE RESTRICT ON UPDATE CASCADE`);
        await queryRunner.query(`ALTER TABLE "training_attendance" ADD CONSTRAINT "FK_1f6f5c295d1326cbb1bc6a08219" FOREIGN KEY ("id_training") REFERENCES "trainings"("id_training") ON DELETE RESTRICT ON UPDATE CASCADE`);
        await queryRunner.query(`ALTER TABLE "training_attendance" ADD CONSTRAINT "FK_d87b2b9cff736a8f2aad4e60cbd" FOREIGN KEY ("id_user") REFERENCES "users"("id_user") ON DELETE RESTRICT ON UPDATE CASCADE`);
        await queryRunner.query(`ALTER TABLE "match_sheets" ADD CONSTRAINT "FK_2e94b8a0457294c3179d31a99ca" FOREIGN KEY ("id_match") REFERENCES "matchs"("id_match") ON DELETE RESTRICT ON UPDATE CASCADE`);
        await queryRunner.query(`ALTER TABLE "match_sheets" ADD CONSTRAINT "FK_ce38c9e047cf6b4d42e57ffba05" FOREIGN KEY ("id_user") REFERENCES "users"("id_user") ON DELETE RESTRICT ON UPDATE CASCADE`);
        await queryRunner.query(`ALTER TABLE "matchs" ADD CONSTRAINT "FK_a008fe520c0f77f188b2ef6a1bf" FOREIGN KEY ("id_opp") REFERENCES "opponents"("id_opp") ON DELETE RESTRICT ON UPDATE CASCADE`);
        await queryRunner.query(`ALTER TABLE "matchs" ADD CONSTRAINT "FK_6fbfbbc1ad2454ba14d9513e645" FOREIGN KEY ("id_saison") REFERENCES "saisons"("id_saison") ON DELETE RESTRICT ON UPDATE CASCADE`);
        await queryRunner.query(`ALTER TABLE "matchs" ADD CONSTRAINT "FK_7aa593d3936c59bdc7e96cf932d" FOREIGN KEY ("id_stadium") REFERENCES "stadium"("id_stadium") ON DELETE RESTRICT ON UPDATE CASCADE`);
        await queryRunner.query(`ALTER TABLE "standing" ADD CONSTRAINT "FK_55cfc611b141ca0c56470951515" FOREIGN KEY ("id_club") REFERENCES "mainclub"("id_club") ON DELETE RESTRICT ON UPDATE CASCADE`);
        await queryRunner.query(`ALTER TABLE "standing" ADD CONSTRAINT "FK_b7ffd33800d937ba3735cfc9967" FOREIGN KEY ("id_saison") REFERENCES "saisons"("id_saison") ON DELETE RESTRICT ON UPDATE CASCADE`);
        await queryRunner.query(`ALTER TABLE "affiliations" ADD CONSTRAINT "FK_3e7b9210a15314e10ef58367b90" FOREIGN KEY ("id_saison") REFERENCES "saisons"("id_saison") ON DELETE RESTRICT ON UPDATE CASCADE`);
        await queryRunner.query(`ALTER TABLE "affiliations" ADD CONSTRAINT "FK_674669943676512960c881ca08c" FOREIGN KEY ("id_user") REFERENCES "users"("id_user") ON DELETE RESTRICT ON UPDATE CASCADE`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "affiliations" DROP CONSTRAINT "FK_674669943676512960c881ca08c"`);
        await queryRunner.query(`ALTER TABLE "affiliations" DROP CONSTRAINT "FK_3e7b9210a15314e10ef58367b90"`);
        await queryRunner.query(`ALTER TABLE "standing" DROP CONSTRAINT "FK_b7ffd33800d937ba3735cfc9967"`);
        await queryRunner.query(`ALTER TABLE "standing" DROP CONSTRAINT "FK_55cfc611b141ca0c56470951515"`);
        await queryRunner.query(`ALTER TABLE "matchs" DROP CONSTRAINT "FK_7aa593d3936c59bdc7e96cf932d"`);
        await queryRunner.query(`ALTER TABLE "matchs" DROP CONSTRAINT "FK_6fbfbbc1ad2454ba14d9513e645"`);
        await queryRunner.query(`ALTER TABLE "matchs" DROP CONSTRAINT "FK_a008fe520c0f77f188b2ef6a1bf"`);
        await queryRunner.query(`ALTER TABLE "match_sheets" DROP CONSTRAINT "FK_ce38c9e047cf6b4d42e57ffba05"`);
        await queryRunner.query(`ALTER TABLE "match_sheets" DROP CONSTRAINT "FK_2e94b8a0457294c3179d31a99ca"`);
        await queryRunner.query(`ALTER TABLE "training_attendance" DROP CONSTRAINT "FK_d87b2b9cff736a8f2aad4e60cbd"`);
        await queryRunner.query(`ALTER TABLE "training_attendance" DROP CONSTRAINT "FK_1f6f5c295d1326cbb1bc6a08219"`);
        await queryRunner.query(`ALTER TABLE "trainings" DROP CONSTRAINT "FK_cfc6255d517c3c9b38f1295ed53"`);
        await queryRunner.query(`ALTER TABLE "membership" DROP CONSTRAINT "FK_b8500fb2dd94bbb537414f956c6"`);
        await queryRunner.query(`ALTER TABLE "membership" DROP CONSTRAINT "FK_40bb21feb58d9f70eb56ec666d4"`);
        await queryRunner.query(`DROP INDEX "public"."pk_affiliations"`);
        await queryRunner.query(`DROP INDEX "public"."uq_affiliation_user_saison"`);
        await queryRunner.query(`DROP TABLE "affiliations"`);
        await queryRunner.query(`DROP INDEX "public"."pk_saisons"`);
        await queryRunner.query(`DROP INDEX "public"."uq_saisons_year"`);
        await queryRunner.query(`DROP TABLE "saisons"`);
        await queryRunner.query(`DROP INDEX "public"."uq_standing_club_saison"`);
        await queryRunner.query(`DROP INDEX "public"."pk_standing"`);
        await queryRunner.query(`DROP TABLE "standing"`);
        await queryRunner.query(`DROP INDEX "public"."pk_mainclub"`);
        await queryRunner.query(`DROP TABLE "mainclub"`);
        await queryRunner.query(`DROP INDEX "public"."pk_matchs"`);
        await queryRunner.query(`DROP TABLE "matchs"`);
        await queryRunner.query(`DROP INDEX "public"."pk_stadium"`);
        await queryRunner.query(`DROP TABLE "stadium"`);
        await queryRunner.query(`DROP INDEX "public"."pk_opponents"`);
        await queryRunner.query(`DROP TABLE "opponents"`);
        await queryRunner.query(`DROP INDEX "public"."pk_match_sheets"`);
        await queryRunner.query(`DROP TABLE "match_sheets"`);
        await queryRunner.query(`DROP INDEX "public"."pk_users"`);
        await queryRunner.query(`DROP TABLE "users"`);
        await queryRunner.query(`DROP INDEX "public"."pk_training_attendance"`);
        await queryRunner.query(`DROP TABLE "training_attendance"`);
        await queryRunner.query(`DROP INDEX "public"."pk_trainings"`);
        await queryRunner.query(`DROP TABLE "trainings"`);
        await queryRunner.query(`DROP INDEX "public"."pk_membership"`);
        await queryRunner.query(`DROP INDEX "public"."uq_membership_user_saison"`);
        await queryRunner.query(`DROP TABLE "membership"`);
    }

}

