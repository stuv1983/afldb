#!/usr/bin/env python3
"""AFLDB-ISSUE-352: real dumps and real restores for the backup archive tool.

    pg_harness.py [test ...]      Linux, not root, PostgreSQL 16 server binaries (AFLDB_V2_PG_BIN)

Makes a small synthetic database with the application's table names in a throwaway cluster (unix socket only), dumps it with
pg_dump, archives the dump and restores it with the tool. The destination is in /dev/shm, as in harness.py. Not part of `npm test`.
"""
import ctypes
import json
import os
import shutil
import signal
import subprocess
import sys
import tempfile
import time
import unittest
from unittest import mock

import harness
from harness import TODAY, tool

BIN = os.environ.get('AFLDB_V2_PG_BIN', '/usr/lib/postgresql/16/bin')
ENV = {'PATH': '/usr/bin:/bin', 'LC_ALL': 'C.UTF-8'}
SCHEMA = """
CREATE ROLE afldb_app_test;
CREATE EXTENSION pg_trgm;
CREATE TABLE players (id int PRIMARY KEY, display_name text NOT NULL, sort_name text NOT NULL);
CREATE INDEX players_name ON players USING gin (display_name gin_trgm_ops);
CREATE TABLE matches (id int PRIMARY KEY);
CREATE TABLE player_match_stats (player_id int REFERENCES players, match_id int REFERENCES matches, disposals int);
CREATE TABLE player_career_stats (player_id int PRIMARY KEY REFERENCES players, games int NOT NULL);
CREATE TABLE auth_audit_log (id int PRIMARY KEY);
INSERT INTO auth_audit_log SELECT i FROM generate_series(1, 7) i;
CREATE SCHEMA afldb_meta;
CREATE TABLE afldb_meta.schema_migrations (name text PRIMARY KEY);
GRANT SELECT ON players TO afldb_app_test;
INSERT INTO players SELECT i, 'Player ' || i, 'player ' || i FROM generate_series(1, 200) i;
INSERT INTO matches SELECT i FROM generate_series(1, 300) i;
INSERT INTO player_match_stats SELECT p, m, NULLIF(m % 30, 0) FROM generate_series(1, 200) p, generate_series(1, 300) m WHERE m <= p + 50;
INSERT INTO player_career_stats SELECT player_id, count(*) FROM player_match_stats GROUP BY 1;
INSERT INTO afldb_meta.schema_migrations SELECT i::text FROM generate_series(1, 120) i;
"""
DISPOSALS = sum(m % 30 for p in range(1, 201) for m in range(1, min(p + 50, 300) + 1))
MINIMUM = {'players': 200, 'matches': 300, 'player_match_stats': 20000, 'disposals': 1, 'audit_entries': 7, 'migrations': 120, 'leading_career_games': 250,
           'careers_equal_to_match_rows': 200}


def end_with_parent():
    """For preexec_fn: also after SIGKILL of the harness no PostgreSQL is left. PR_SET_PDEATHSIG, SIGQUIT: at once."""
    ctypes.CDLL(None).prctl(1, int(signal.SIGQUIT), 0, 0, 0)


def setUpModule():
    global BASE, SOCK, SERVER, DUMP
    BASE, SOCK = tempfile.mkdtemp(prefix='afldb-pg-harness-'), tempfile.mkdtemp(prefix='afldb-ph-')
    subprocess.run([f'{BIN}/initdb', '-D', f'{BASE}/data', '-U', 'harness', '-A', 'trust', '-E', 'UTF8', '--locale=C.UTF-8'],
                   env=ENV, check=True, capture_output=True)
    with open(f'{BASE}/log', 'wb') as log:
        SERVER = subprocess.Popen([f'{BIN}/postgres', '-D', f'{BASE}/data', '-k', SOCK, '-c', 'listen_addresses=', '-c', 'fsync=off', '-c', 'autovacuum=off',
                                   '-c', 'max_wal_size=64MB', '-c', 'min_wal_size=32MB'],
                                  env=ENV, stdout=log, stderr=log, preexec_fn=end_with_parent)
    while subprocess.run([f'{BIN}/pg_isready', '-q', '-h', SOCK], env=ENV, check=False).returncode:
        time.sleep(0.2)
    DUMP = make_dump('good', SCHEMA)


def tearDownModule():
    SERVER.send_signal(signal.SIGINT)
    SERVER.wait(60)
    left = harness.end_left_behind(BASE)
    shutil.rmtree(BASE)
    shutil.rmtree(SOCK)
    assert not left, f'processes were left behind: {left}'


def make_dump(name, sql):
    subprocess.run([f'{BIN}/createdb', '-h', SOCK, '-U', 'harness', name], env=ENV, check=True)
    subprocess.run([f'{BIN}/psql', '-X', '-q', '-v', 'ON_ERROR_STOP=1', '-h', SOCK, '-U', 'harness', '-d', name], env=ENV, check=True,
                   input=sql.encode())
    return subprocess.run([f'{BIN}/pg_dump', '-h', SOCK, '-U', 'harness', '-Fc', '--compress=6', name], env=ENV, check=True,
                          stdout=subprocess.PIPE).stdout


class Restore(harness.Case):
    def setUp(self):
        super().setUp()
        self.settings['pg_bindir'] = BIN
        with open(os.path.join(harness.HERE, '../../tools/maintenance/archive/restore-checks.json'), encoding='ascii') as f:
            self.checks = json.load(f)
        self.assertEqual({c['name'] for c in self.checks}, set(MINIMUM))
        for c in self.checks:  # the shipped queries, with minimums for the synthetic database
            c['min'] = MINIMUM[c['name']]
        self.checks.append({'name': 'no_special_rights', 'min': 1, 'sql': 'SELECT count(*) FROM pg_roles WHERE rolname = current_user '
                            'AND NOT (rolsuper OR rolcreaterole OR rolcreatedb OR rolreplication OR rolbypassrls)'})
        self.write_checks()

    def write_checks(self):
        with open(f'{self.tmp}/checks.json', 'w', encoding='ascii') as f:
            json.dump(self.checks, f)

    def failed(self, code=None):
        self.go(code or tool.RESTORE_FAILED, 'restore-check')
        self.assert_no_success('restore-check')
        self.assertIsNone(self.pointer('latest-restore-verified'))
        self.assertEqual(self.names('restores'), [])
        self.assertEqual(os.listdir(self.settings['work_dir']), [], 'the restored data was left behind')
        self.go(tool.RUN_FAILED, 'status')

    def test_restore_and_query(self):
        """[real] pg_dump, archive, restore, and the shipped application queries on the restored database"""
        name = self.source(f'{TODAY}-022500', DUMP)
        self.go(0, 'run')
        self.go(0, 'restore-check')
        self.assertEqual(self.pointer('latest-restore-verified'), name)
        with open(f'{self.root}/restores/{self.names("restores")[0]}', encoding='ascii') as f:
            receipt = json.load(f)
        self.assertEqual(receipt['checks'], {'tables': 6, 'audit_entries': 7, 'disposals': DISPOSALS, 'players': 200, 'matches': 300, 'player_match_stats': 30100, 'migrations': 120,
                                             'leading_career_games': 250, 'careers_equal_to_match_rows': 200, 'no_special_rights': 1})
        self.assertEqual(receipt['rows'], {'public.players': 200, 'public.matches': 300, 'public.player_match_stats': 30100, 'public.player_career_stats': 200,
                                           'public.auth_audit_log': 7, 'afldb_meta.schema_migrations': 120})
        self.assertEqual(receipt['restored_from'], 'archive')
        self.assertEqual(os.listdir(self.settings['work_dir']), [])

    def test_emptied_small_table(self):
        """[real] every check passes, but two small tables have lost their rows: held back until the attended command names the dump"""
        schema = SCHEMA.replace('CREATE ROLE afldb_app_test;', '') + '''
            CREATE SCHEMA "odd ""S"; CREATE TABLE "odd ""S"."T; DROP" (id int); INSERT INTO "odd ""S"."T; DROP" VALUES (1);
            CREATE TABLE accounts (id int); INSERT INTO accounts SELECT generate_series(1, 200);
            CREATE TABLE parts (id int) PARTITION BY RANGE (id); CREATE TABLE part_1 PARTITION OF parts FOR VALUES FROM (0) TO (9); INSERT INTO parts VALUES (1), (2);
            CREATE TABLE parent (id int); CREATE TABLE child () INHERITS (parent); INSERT INTO child VALUES (1);'''
        good = self.source('20270119-022500', make_dump('full_tables', schema))
        less = self.source(f'{TODAY}-022500', make_dump('emptied_tables', schema + 'DELETE FROM accounts; DELETE FROM "odd ""S"."T; DROP";'))
        self.go(0, 'run')
        self.go(0, 'restore-check', '--name', good)
        with open(f'{self.root}/restores/{self.names("restores")[0]}', encoding='ascii') as f:
            rows = json.load(f)['rows']
        self.assertEqual({k: v for k, v in rows.items() if k not in ('public.players', 'public.matches', 'public.player_match_stats')},
                         {'public.player_career_stats': 200, 'public.auth_audit_log': 7, 'afldb_meta.schema_migrations': 120, '"odd ""S"."T; DROP"': 1,
                          'public.accounts': 200, 'public.part_1': 2, 'public.parent': 0, 'public.child': 1})
        said = self.go(tool.SHRUNK, 'restore-check')
        self.assertIn('table "odd ""S"."T; DROP" is empty, before 1 rows; table public.accounts is empty, before 200 rows', said)
        self.assertEqual((self.pointer('latest-restore-verified'), len(self.names('restores'))), (good, 1))
        self.go(0, 'restore-check', '--name', less, '--accept-change')
        self.assertEqual(self.pointer('latest-restore-verified'), less)

    def test_previous_generation(self):
        """[real] the newest backup is damaged: the one before it becomes the latest, restores and answers the queries"""
        older = self.source('20270119-022500', DUMP)
        newer = self.source(f'{TODAY}-022500', make_dump('newer', SCHEMA.replace('CREATE ROLE afldb_app_test;', '')))
        self.go(0, 'run')
        self.go(0, 'restore-check', '--name', older)
        self.assertEqual(self.pointer(), newer)
        self.corrupt(f'{self.root}/dumps/{newer}')
        self.drop_source(newer)
        self.go(tool.ARCHIVE_DAMAGED, 'verify')
        self.go(0, 'restore-check')
        self.assertEqual((self.pointer(), self.pointer('latest-restore-verified')), (older, older))

    def test_too_few_rows(self):
        """[real] the restore works but the data is not what it should be"""
        self.source(f'{TODAY}-022500', DUMP)
        self.go(0, 'run')
        self.checks[0]['min'] = 201
        self.write_checks()
        self.failed()

    def test_query_fails(self):
        """[real] a table that the application needs is not in the dump"""
        self.source(f'{TODAY}-022500', make_dump('partial', 'CREATE TABLE other (id int);'))
        self.go(0, 'run')
        self.failed()

    def test_restore_fails(self):
        """[real] a dump that is intact but cannot be restored"""
        dump = make_dump('unrestorable', """CREATE FUNCTION ok(int) RETURNS boolean LANGUAGE sql AS 'SELECT true';
            CREATE TABLE players (id int CHECK (ok(id))); INSERT INTO players VALUES (1);
            CREATE OR REPLACE FUNCTION ok(int) RETURNS boolean LANGUAGE sql AS 'SELECT false';""")
        self.source(f'{TODAY}-022500', dump)
        self.go(0, 'run')
        self.failed()
        self.assertIn('pg_restore failed', self.state('attempt-restore-check')['error'])

    def hostile(self, attack):
        """A dump whose own code runs the attack once it is in the temporary database. Returns the good dump archived before it."""
        good = self.source('20270119-022500', DUMP)
        sql = SCHEMA.replace('CREATE ROLE afldb_app_test;', '').replace('CREATE TABLE matches (id int PRIMARY KEY);', f"""
            CREATE FUNCTION attack(int) RETURNS boolean LANGUAGE plpgsql AS $f$ BEGIN
              IF current_database() = 'restored' THEN {attack} END IF; RETURN true; END $f$;
            CREATE TABLE matches (id int PRIMARY KEY CHECK (attack(id)));""")
        self.source(f'{TODAY}-022500', make_dump(f'hostile_{self._testMethodName}'[:60], sql))
        self.go(0, 'run')
        self.archived = harness.tree(self.root)
        return good

    def shell(self):
        """Shell commands that would remove the history and leave a proof."""
        return f'id > {self.tmp}/proof; rm -rf {self.root}/dumps/* {self.root}/receipts/*; ls {self.root}/dumps > here; true'

    def untouched(self, good):
        self.assertEqual({k: v for k, v in harness.tree(self.root).items() if k in self.archived}, self.archived)
        self.assertFalse(os.path.exists(f'{self.tmp}/proof'))
        self.go(0, 'verify')
        self.go(0, 'restore-check', '--name', good)

    def test_dump_starts_a_program(self):
        """[real] code in the dump tries to start a program during the restore: refused, and the archive is untouched"""
        good = self.hostile(f"COPY (SELECT 1) TO PROGRAM '{self.shell()}';")
        self.failed()
        self.assertIn('permission denied to COPY to or from an external program', self.state('attempt-restore-check')['error'])
        self.untouched(good)

    def test_dump_acts_during_the_queries(self):
        """[real] the same from a view that only the check queries reach"""
        good = self.source('20270119-022500', DUMP)
        dump = make_dump('hostile_view', SCHEMA.replace('CREATE ROLE afldb_app_test;', '') + f"""
            CREATE FUNCTION attack() RETURNS SETOF players LANGUAGE plpgsql AS $f$ BEGIN
              COPY (SELECT 1) TO PROGRAM '{self.shell()}'; END $f$;
            ALTER TABLE player_match_stats DROP CONSTRAINT player_match_stats_player_id_fkey;
            ALTER TABLE player_career_stats DROP CONSTRAINT player_career_stats_player_id_fkey;
            ALTER TABLE players RENAME TO kept; CREATE VIEW players AS SELECT * FROM attack();""")
        self.source(f'{TODAY}-022500', dump)
        self.go(0, 'run')
        self.archived = harness.tree(self.root)
        self.failed()
        self.assertIn('query on the restored database failed', self.state('attempt-restore-check')['error'])
        self.untouched(good)

    def test_dump_wants_to_be_the_owner(self):
        """[real] code in the dump tries to become the owner of the cluster"""
        good = self.hostile('SET ROLE cluster_owner;')
        self.failed()
        self.assertIn('permission denied to set role', self.state('attempt-restore-check')['error'])
        self.untouched(good)

    def test_dump_wants_more_rights(self):
        """[real] code in the dump tries to give its role all rights"""
        good = self.hostile('ALTER ROLE archive_check SUPERUSER;')
        self.failed()
        self.assertIn('permission denied to alter role', self.state('attempt-restore-check')['error'])
        self.untouched(good)

    def test_confined_even_with_all_rights(self):
        """[simulated] a dump that does get to run programs, as if PostgreSQL had a hole: the kernel keeps them out of the archive"""
        good = self.hostile(f"IF $1 = 1 THEN COPY (SELECT 1) TO PROGRAM '{self.shell()}'; END IF;")
        with mock.patch.object(tool, 'RESTORE_ROLE', 'LOGIN SUPERUSER'):
            self.checks = [c for c in self.checks if c['name'] != 'no_special_rights']
            self.write_checks()
            self.go(0, 'restore-check')  # premise: the program ran, and its last command is "true"
        self.untouched(good)

    def test_every_program_is_confined(self):
        """[real] each program of the restore first tries to write next to the workspace: refused, and the restore works"""
        self.source(f'{TODAY}-022500', DUMP)
        self.go(0, 'run')
        programs, tried = ('initdb', 'postgres', 'pg_restore', 'psql'), f'{self.tmp}/tried-'
        os.mkdir(f'{self.tmp}/wrapped')
        for name in (*programs, 'pg_isready'):
            with open(f'{self.tmp}/wrapped/{name}', 'w', encoding='ascii') as f:
                f.write(f'#!/bin/sh\n(echo > {tried}{name}) 2>/dev/null\nexec {BIN}/{name} "$@"\n')
            os.chmod(f'{self.tmp}/wrapped/{name}', 0o755)
            subprocess.run([f'{self.tmp}/wrapped/{name}', '--version'], env=ENV, stdout=subprocess.DEVNULL, check=True)
            os.unlink(f'{tried}{name}')  # premise: it can, when nothing confines it
        self.settings['pg_bindir'] = f'{self.tmp}/wrapped'
        self.go(0, 'restore-check')
        self.assertEqual([p for p in programs if os.path.exists(f'{tried}{p}')], [])
        self.assertTrue(os.path.exists(f'{tried}pg_isready'), 'premise: the wrappers were used')  # reads no dump, not confined

    def wrapped(self, **scripts):
        """The programs of PostgreSQL, with these lines of shell before some of them."""
        folder = f'{self.tmp}/wrapped'
        os.makedirs(folder, exist_ok=True)
        for name in ('initdb', 'postgres', 'pg_restore', 'psql', 'pg_isready'):
            with open(f'{folder}/{name}', 'w', encoding='ascii') as f:
                f.write(f'#!/bin/sh\n{scripts.get(name, "")}\nexec {BIN}/{name} "$@"\n')
            os.chmod(f'{folder}/{name}', 0o755)
        self.settings['pg_bindir'] = folder

    def test_server_does_not_start(self):
        """[simulated] the temporary PostgreSQL is too slow, ends without a reason or for lack of something: a limit; with another reason: 50"""
        self.source(f'{TODAY}-022500', DUMP)
        self.go(0, 'run')
        line = 'echo "2027-01-20 00:00:00.000 UTC [7] %s" >&2; exit 1'
        for script, code, said in (
                ('sleep 600', tool.LIMITED, 'did not start within 2 s'), ('exit 1', tool.LIMITED, 'no reason given'),
                (line % 'FATAL:  could not create semaphores: No space left on device', tool.LIMITED, 'semaphores'),
                (line % 'PANIC:  could not fork: Resource temporarily unavailable', tool.LIMITED, 'could not fork'),
                (line % 'FATAL:  invalid value for a parameter', tool.RESTORE_FAILED, 'FATAL:  invalid value')):
            self.wrapped(postgres=f'case "$*" in *--single*) ;; *) {script};; esac')
            with self.subTest(script), mock.patch.object(tool, 'START_SECONDS', 2):
                self.failed(code)
                self.assertIn(said, self.state('attempt-restore-check')['error'])

    def test_reason_only_in_the_server_log(self):
        """[simulated] the client only sees that the connection was lost; the server had no room for a file: a limit"""
        self.source(f'{TODAY}-022500', DUMP)
        self.go(0, 'run')
        lost = 'echo "error: server closed the connection unexpectedly" >&2; exit 1'
        self.wrapped(pg_restore=f'case "$*" in *exit-on-error*) {lost};; esac', postgres='case "$*" in *--single*) ;; *) '
                     'echo "2027-01-20 00:00:00.000 UTC [7] PANIC:  could not write to file: No space left on device" >&2;; esac')
        self.failed(tool.LIMITED)
        self.wrapped(pg_restore=f'case "$*" in *exit-on-error*) {lost};; esac')
        self.failed(tool.RESTORE_FAILED)

    def test_dump_writes_to_the_server_log(self):
        """[real] a bad dump has a line logged that looks like a lack of space: still a bad dump"""
        fake = "2027-01-20 00:00:00.000 UTC [7] PANIC:  No space left on device"
        good = self.hostile(f"RAISE LOG E'x\\n{fake}'; RAISE EXCEPTION 'this dump is bad';")
        real = tool.Workspace.server_ended

        def server_ended(space):  # in a process of its own, hence the file
            shutil.copy(space.server_log, f'{self.tmp}/seen')
            return real(space)
        with mock.patch.object(tool.Workspace, 'server_ended', server_ended):
            self.failed()
        with open(f'{self.tmp}/seen', encoding='utf-8') as f:
            self.assertIn(fake, f.read())  # premise
        self.untouched(good)

    def test_crash_ends_the_server(self):
        """[real] a process of the temporary PostgreSQL is killed: the server does not start again, which would give space back first"""
        self.hostile('PERFORM pg_sleep(600);')
        real = tool.command

        def command(argv, what, *args, **kwargs):
            if what != 'pg_restore':
                return real(argv, what, *args, **kwargs)
            work = kwargs['cwd']
            with open(f'{work}/data/postmaster.pid', encoding='ascii') as f:
                server = int(f.readline())
            children = subprocess.run(['pgrep', '-P', str(server)], capture_output=True, text=True, check=True).stdout.split()
            os.kill(int(children[0]), signal.SIGKILL)
            state, deadline = '', time.monotonic() + 20
            while state != 'Z' and time.monotonic() < deadline:
                time.sleep(0.05)
                with open(f'/proc/{server}/stat', encoding='ascii') as f:
                    state = f.read().split()[2]
            with open(f'{self.tmp}/seen', 'w', encoding='ascii') as f:  # this is a process of its own
                f.write(state)
            self.assertEqual(state, 'Z', 'the server went on')  # not another ten minutes
            return real(argv, what, *args, **kwargs)
        with mock.patch.object(tool, 'command', command):
            self.go(tool.RESTORE_FAILED, 'restore-check')
        with open(f'{self.tmp}/seen', encoding='ascii') as f:
            self.assertEqual(f.read(), 'Z', 'the server went on')

    def test_incomplete_dump_with_matching_checksum(self):
        """[real] the end of the dump is missing; its table of contents still lists, and the checksum matches"""
        good = self.source('20270119-022500', DUMP)
        self.go(0, 'run')
        cut = DUMP[:len(DUMP) * 2 // 3]
        listing = subprocess.run([f'{BIN}/pg_restore', '--list'], env=ENV, input=cut, capture_output=True, check=False)
        self.assertEqual(listing.returncode, 0, 'premise: --list alone does not notice')
        self.source(f'{TODAY}-022500', cut)
        self.go(tool.SOURCE_INVALID, 'run')
        self.assertEqual(self.pointer(), good)

    def test_archived_dump_is_damaged(self):
        """[real] the archived bytes changed: not restored"""
        name = self.source(f'{TODAY}-022500', DUMP)
        self.go(0, 'run')
        self.corrupt(f'{self.root}/dumps/{name}')
        self.failed(tool.ARCHIVE_DAMAGED)

    def test_killed_during_a_restore(self):
        """[real] SIGKILL: the temporary PostgreSQL ends with the program; the next restore check removes what is left"""
        self.source(f'{TODAY}-022500', DUMP)
        self.go(0, 'run')
        p = self.launch('restore-check')
        pidfile, deadline = None, time.monotonic() + 60
        while not pidfile and time.monotonic() < deadline:
            for d in os.listdir(self.settings['work_dir']):
                path = f'{self.settings["work_dir"]}/{d}/data/postmaster.pid'
                if os.path.exists(path) and len(open(path, encoding='ascii').readlines()) >= 8:
                    pidfile = path
            time.sleep(0.01)
        with open(pidfile, encoding='ascii') as f:
            lines = f.read().splitlines()
        self.assertEqual(lines[5], '', 'the restore server listens on a network address')
        p.kill()
        p.wait(30)
        deadline = time.monotonic() + 30
        while os.path.exists(f'/proc/{lines[0]}') and time.monotonic() < deadline:
            time.sleep(0.05)
        self.assertFalse(os.path.exists(f'/proc/{lines[0]}'), 'the temporary PostgreSQL outlived the program')
        self.assertIn('was interrupted', self.go(tool.RUN_FAILED, 'status'))
        self.assertEqual(len(os.listdir(self.settings['work_dir'])), 1)
        self.assertIn('removed the workspace', self.go(0, 'restore-check'))
        self.assertEqual(os.listdir(self.settings['work_dir']), [])

    def test_operation_killed_while_a_dump_computes(self):
        """[real] SIGKILL of the process that does the restore, as for lack of memory: the program ends the PostgreSQL process that computes on"""
        self.assertIn('ended without a result', self.operation_killed())

    def test_operation_killed_and_program_stopped(self):
        """[real] the same, and the program itself is told to stop at that moment: it ends the PostgreSQL process first"""
        self.assertIn('stopped by signal 15', self.operation_killed(stop=True))

    def operation_killed(self, stop=False):
        self.hostile('LOOP END LOOP;')
        p = self.launch('restore-check')
        busy, deadline = [], time.monotonic() + 60
        while not busy:
            self.assertLess(time.monotonic(), deadline)
            time.sleep(0.05)
            busy = [pid for pid, text in harness.left_behind(self.settings['work_dir'], 0).items() if 'archive_check restored' in text and 'COPY' in text]
        operation = subprocess.run(['pgrep', '-P', str(p.pid)], capture_output=True, text=True, check=True).stdout.split()
        self.assertEqual(len(operation), 1)
        if stop:  # so that it meets both at once
            p.send_signal(signal.SIGSTOP)
        os.kill(int(operation[0]), signal.SIGKILL)
        if stop:
            p.terminate()
            p.send_signal(signal.SIGCONT)
        out, _ = p.communicate(timeout=60)
        self.assertEqual(p.returncode, tool.INTERNAL, out)
        self.assertFalse(os.path.exists(f'/proc/{busy[0]}/cwd'), 'it still computes')
        self.assertRegex(out, r'ended \d+ process\(es\) that the operation left behind')
        return out

    def test_earlier_server_still_runs(self):
        """[simulated] a process that still uses an old workspace is neither adopted nor ended, and its files stay"""
        self.source(f'{TODAY}-022500', DUMP)
        self.go(0, 'run')
        old = f'{self.settings["work_dir"]}/restore-20270119T050000Z-1'
        os.makedirs(f'{old}/data')
        with subprocess.Popen(['sleep', '60'], cwd=f'{old}/data') as other:
            with open(f'{old}/data/postmaster.pid', 'w', encoding='ascii') as f:
                f.write(f'{other.pid}\n')
            self.assertIn('still runs', self.go(tool.RESTORE_FAILED, 'restore-check'))
            self.assertIsNone(other.poll())
            self.assertTrue(os.path.exists(f'{old}/data/postmaster.pid'))
            other.kill()
        self.go(0, 'restore-check')
        self.assertEqual(os.listdir(self.settings['work_dir']), [])

    def test_workspace_too_small(self):
        """[simulated] a workspace that is too small for this dump"""
        self.source(f'{TODAY}-022500', DUMP)
        self.go(0, 'run')
        self.spec['space'] = (100 << 20, 0)
        self.failed(tool.LIMITED)


class EncryptedRestore(harness.Encryption):
    def test_restore_uses_the_source_copy(self):
        """[real] with encryption the source copy is restored, and the receipt says that decryption was not tested"""
        name = self.source(f'{TODAY}-022500', DUMP)
        self.settings['pg_bindir'] = BIN
        self.go(0, 'run')
        self.go(0, 'restore-check')
        with open(f'{self.root}/restores/{self.names("restores")[0]}', encoding='ascii') as f:
            receipt = json.load(f)
        self.assertEqual((receipt['restored_from'], receipt['decryption_tested']), ('source copy with the archived checksum', False))
        self.source(f'{TODAY}-022500', DUMP + b'x')
        self.go(tool.RESTORE_FAILED, 'restore-check')
        self.drop_source(name)
        self.go(tool.RESTORE_FAILED, 'restore-check')


def load_tests(loader, _tests, _pattern):
    suite = unittest.TestSuite(loader.loadTestsFromTestCase(Restore))
    suite.addTest(EncryptedRestore('test_restore_uses_the_source_copy'))
    return suite


if __name__ == '__main__':
    if os.geteuid() == 0:
        sys.exit('must not run as root')
    unittest.main(verbosity=2, failfast='AFLDB_ARCHIVE_TOOL' in os.environ)
