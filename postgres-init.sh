#!/bin/sh
set -eu
# Called only by PostgreSQL on a new volume. Never load demonstration data.
psql --username postgres --dbname club_prod --set ON_ERROR_STOP=1 <<'SQL'
\getenv app_password CLUB_APP_PASSWORD
CREATE ROLE club LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE PASSWORD :'app_password';
ALTER DATABASE club_prod OWNER TO club;
GRANT ALL ON SCHEMA public TO club;
SQL
