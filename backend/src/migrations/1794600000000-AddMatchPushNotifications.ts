import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddMatchPushNotifications1794600000000 implements MigrationInterface {
  name = 'AddMatchPushNotifications1794600000000';
  async up(q: QueryRunner): Promise<void> {
    await q.query(`
      CREATE TABLE push_settings (
        user_id integer PRIMARY KEY REFERENCES users(id_user) ON DELETE CASCADE,
        enabled boolean NOT NULL DEFAULT false,
        changes boolean NOT NULL DEFAULT true,
        reminders boolean NOT NULL DEFAULT true
      );
      CREATE TABLE push_devices (
        id bigserial PRIMARY KEY,
        user_id integer NOT NULL REFERENCES users(id_user) ON DELETE CASCADE,
        session_id integer NOT NULL REFERENCES auth_refresh_sessions(id_session) ON DELETE CASCADE,
        platform varchar(7) NOT NULL CHECK (platform IN ('android','ios')),
        token text NOT NULL,
        token_hash varchar(64) NOT NULL UNIQUE,
        enabled boolean NOT NULL DEFAULT true,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE TABLE push_events (
        id bigserial PRIMARY KEY,
        match_id integer NOT NULL REFERENCES matchs(id_match) ON DELETE CASCADE,
        kind varchar(15) NOT NULL CHECK (kind IN ('created','updated','postponed','cancelled','reminder','assigned')),
        match_date timestamp NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now(),
        dedupe_key text UNIQUE
      );
      CREATE TABLE push_recipients (
        event_id bigint NOT NULL REFERENCES push_events(id) ON DELETE CASCADE,
        user_id integer NOT NULL REFERENCES users(id_user) ON DELETE CASCADE,
        PRIMARY KEY(event_id,user_id)
      );
      CREATE TABLE push_deliveries (
        event_id bigint NOT NULL REFERENCES push_events(id) ON DELETE CASCADE,
        device_id bigint NOT NULL REFERENCES push_devices(id) ON DELETE CASCADE,
        user_id integer NOT NULL REFERENCES users(id_user) ON DELETE CASCADE,
        session_id integer NOT NULL REFERENCES auth_refresh_sessions(id_session) ON DELETE CASCADE,
        token_hash varchar(64) NOT NULL,
        state varchar(10) NOT NULL DEFAULT 'pending' CHECK (state IN ('pending','sent','skipped','failed')),
        attempts integer NOT NULL DEFAULT 0,
        next_attempt timestamptz NOT NULL DEFAULT now(),
        PRIMARY KEY(event_id,device_id)
      );
      CREATE INDEX ix_push_deliveries_due ON push_deliveries(next_attempt) WHERE state='pending';
      CREATE INDEX ix_push_events_created ON push_events(created_at);

      CREATE FUNCTION club_push_recipients(event bigint, match integer, only_user integer DEFAULT NULL)
      RETURNS void LANGUAGE SQL AS $fn$
        INSERT INTO push_recipients(event_id,user_id)
        SELECT event,u.id_user FROM users u
        JOIN matchs m ON m.id_match=match JOIN saisons s ON s.id_saison=m.id_saison
        WHERE NOT u.must_change_password AND (
          (only_user IS NULL AND u.role IN ('admin','coach','staff','coach_player')) OR
          (u.role IN ('player','coach_player') AND s.is_current AND
            (only_user IS NULL OR only_user=u.id_user) AND EXISTS (
              SELECT 1 FROM match_sheets ms WHERE ms.id_match=m.id_match AND ms.id_user=u.id_user
            ))
        ) ON CONFLICT DO NOTHING
      $fn$;

      CREATE FUNCTION club_push_match_event() RETURNS trigger LANGUAGE plpgsql AS $fn$
      DECLARE event_id bigint; event_kind text;
      BEGIN
        IF NEW.date_m AT TIME ZONE 'Europe/Brussels' <= now() THEN RETURN NEW; END IF;
        IF TG_OP='INSERT' THEN
          IF NEW.match_status <> 'scheduled' THEN RETURN NEW; END IF;
          event_kind := 'created';
        ELSE
          IF ROW(OLD.date_m,OLD.id_opp,OLD.id_stadium,OLD.home_away,OLD.match_status,OLD.id_saison)
            IS NOT DISTINCT FROM ROW(NEW.date_m,NEW.id_opp,NEW.id_stadium,NEW.home_away,NEW.match_status,NEW.id_saison)
            OR NEW.match_status IN ('played','in_progress') THEN RETURN NEW; END IF;
          event_kind := CASE WHEN NEW.match_status IN ('cancelled','postponed') THEN NEW.match_status ELSE 'updated' END;
        END IF;
        INSERT INTO push_events(match_id,kind,match_date) VALUES(NEW.id_match,event_kind,NEW.date_m) RETURNING id INTO event_id;
        PERFORM club_push_recipients(event_id,NEW.id_match);
        RETURN NEW;
      END $fn$;
      CREATE TRIGGER club_push_match AFTER INSERT OR UPDATE ON matchs FOR EACH ROW EXECUTE FUNCTION club_push_match_event();

      CREATE FUNCTION club_push_assignment() RETURNS trigger LANGUAGE plpgsql AS $fn$
      DECLARE event_id bigint; match_date timestamp;
      BEGIN
        SELECT date_m INTO match_date FROM matchs WHERE id_match=NEW.id_match AND match_status='scheduled'
          AND date_m AT TIME ZONE 'Europe/Brussels'>now();
        IF match_date IS NULL THEN RETURN NEW; END IF;
        INSERT INTO push_events(match_id,kind,match_date,dedupe_key)
          VALUES(NEW.id_match,'assigned',match_date,'assigned:'||NEW.id_match||':'||NEW.id_user)
          ON CONFLICT DO NOTHING RETURNING id INTO event_id;
        IF event_id IS NOT NULL THEN PERFORM club_push_recipients(event_id,NEW.id_match,NEW.id_user); END IF;
        RETURN NEW;
      END $fn$;
      CREATE TRIGGER club_push_sheet AFTER INSERT ON match_sheets FOR EACH ROW EXECUTE FUNCTION club_push_assignment();
    `);
  }
  async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP TRIGGER club_push_sheet ON match_sheets; DROP FUNCTION club_push_assignment();
      DROP TRIGGER club_push_match ON matchs; DROP FUNCTION club_push_match_event();
      DROP FUNCTION club_push_recipients(bigint,integer,integer);
      DROP TABLE push_deliveries,push_recipients,push_events,push_devices,push_settings;`);
  }
}
