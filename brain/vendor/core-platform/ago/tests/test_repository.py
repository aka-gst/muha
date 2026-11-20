import tempfile
import unittest
from pathlib import Path

from ago.repository import Repository


class RepositoryTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.db = Path(self.tmp.name) / 'state.sqlite3'
        self.repo = Repository(self.db)

    def tearDown(self):
        self.repo.close()
        self.tmp.cleanup()

    def test_create_run_and_append_events_in_order(self):
        self.repo.create_run('r1', 'g1', {'id':'g1'}, 'hello')
        self.repo.append_event('r1', 'run.created', {'x':1})
        self.repo.append_event('r1', 'run.started', {'x':2})
        events = self.repo.list_events('r1')
        self.assertEqual([e['seq'] for e in events], [1,2])
        self.assertEqual(events[1]['payload']['x'], 2)

    def test_finalize_attempt_updates_attempt_and_emits_event_atomically(self):
        self.repo.create_run('r1', 'g1', {'id':'g1'}, '')
        attempt_id = self.repo.start_attempt('r1', 'n1', 1)
        self.repo.finalize_attempt(attempt_id, 'succeeded', {'answer':42}, event_type='node.succeeded')
        attempt = self.repo.get_attempt(attempt_id)
        self.assertEqual(attempt['status'], 'succeeded')
        self.assertEqual(attempt['result']['answer'], 42)
        self.assertEqual(self.repo.list_events('r1')[-1]['type'], 'node.succeeded')

    def test_key_value_upsert_is_idempotent(self):
        self.repo.create_run('r1', 'g1', {'id':'g1'}, '')
        self.repo.set_kv('r1','cursor', {'n':1})
        self.repo.set_kv('r1','cursor', {'n':2})
        self.assertEqual(self.repo.get_kv('r1','cursor'), {'n':2})

    def test_recover_running_attempts_marks_interrupted(self):
        self.repo.create_run('r1', 'g1', {'id':'g1'}, '')
        aid = self.repo.start_attempt('r1','n1',1)
        count = self.repo.recover_interrupted('r1')
        self.assertEqual(count, 1)
        self.assertEqual(self.repo.get_attempt(aid)['status'], 'failed')
        self.assertEqual(self.repo.get_attempt(aid)['result']['reason'], 'interrupted')

if __name__ == '__main__': unittest.main()
