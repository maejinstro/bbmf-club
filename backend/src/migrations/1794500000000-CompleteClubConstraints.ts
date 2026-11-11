import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CompleteClubConstraints1794500000000 implements MigrationInterface {
  async up(q:QueryRunner):Promise<void> {
    await q.query(`ALTER TABLE trainings ADD CONSTRAINT ck_training_status CHECK(training_status IN ('scheduled','completed','cancelled'))`);
    await q.query(`ALTER TABLE training_attendance ADD CONSTRAINT ck_training_attendance CHECK(user_training_status IN ('available','absent','present'))`);
    await q.query(`ALTER TABLE membership ADD CONSTRAINT ck_membership_amount CHECK(amount>=0), ADD CONSTRAINT ck_membership_status CHECK(status IN ('paid','unpaid')), ADD CONSTRAINT ck_membership_date CHECK(status<>'paid' OR payment_date IS NOT NULL)`);
    await q.query(`ALTER TABLE affiliations ADD CONSTRAINT ck_affiliation_status CHECK(status IN ('active','inactive'))`);
    await q.query(`ALTER TABLE users ADD CONSTRAINT ck_user_role CHECK(role IN ('admin','coach','staff','coach_player','player'))`);
    await q.query(`ALTER TABLE matchs ADD CONSTRAINT ck_match_scores CHECK((score_club IS NULL OR score_club>=0) AND (score_opp IS NULL OR score_opp>=0)), ADD CONSTRAINT ck_match_status CHECK(match_status IN ('scheduled','played','in_progress','postponed','cancelled')), ADD CONSTRAINT ck_match_location CHECK(home_away IN ('home','away')), ADD CONSTRAINT ck_match_result CHECK((match_status='played' AND score_club IS NOT NULL AND score_opp IS NOT NULL) OR (match_status IN ('scheduled','postponed','cancelled') AND score_club IS NULL AND score_opp IS NULL) OR (match_status='in_progress' AND ((score_club IS NULL AND score_opp IS NULL) OR (score_club IS NOT NULL AND score_opp IS NOT NULL))))`);
  }
  async down(q:QueryRunner):Promise<void> {
    for(const [table,names] of Object.entries({trainings:['ck_training_status'],training_attendance:['ck_training_attendance'],membership:['ck_membership_amount','ck_membership_status','ck_membership_date'],affiliations:['ck_affiliation_status'],users:['ck_user_role'],matchs:['ck_match_scores','ck_match_status','ck_match_location','ck_match_result']}))
      for(const name of names) await q.query(`ALTER TABLE "${table}" DROP CONSTRAINT "${name}"`);
  }
}
