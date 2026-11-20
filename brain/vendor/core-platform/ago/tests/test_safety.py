import tempfile
import unittest
from pathlib import Path

from ago.safety import scan_python_tree


class SafetyTests(unittest.TestCase):
    def test_flags_shell_true_and_os_system(self):
        with tempfile.TemporaryDirectory() as td:
            p=Path(td)/'bad.py'; p.write_text('import os\nos.system("x")\n')
            findings=scan_python_tree(Path(td))
            self.assertTrue(any('os.system' in f['pattern'] for f in findings))

    def test_clean_tree_has_no_findings(self):
        with tempfile.TemporaryDirectory() as td:
            Path(td,'ok.py').write_text('print("ok")\n')
            self.assertEqual(scan_python_tree(Path(td)),[])

if __name__=='__main__': unittest.main()

class RunIdSafetyTests(unittest.TestCase):
    def test_artifact_store_rejects_path_traversal_run_id(self):
        from tempfile import TemporaryDirectory
        from ago.artifacts import ArtifactStore
        with TemporaryDirectory() as td:
            store = ArtifactStore(td)
            with self.assertRaises(ValueError):
                store.put_text('../escape', 'x.txt', 'nope', producer_node='n')

class SchedulerRunIdSafetyTests(unittest.TestCase):
    def test_scheduler_rejects_path_traversal_before_workspace_creation(self):
        import json
        from tempfile import TemporaryDirectory
        from pathlib import Path
        from ago.graph import GraphSpec
        from ago.provider import DeterministicFakeProvider
        from ago.repository import Repository
        from ago.scheduler import Scheduler
        graph = GraphSpec.from_dict({
            'id':'safe','policy':{'max_steps':2},
            'nodes':[{'id':'m','kind':'model','transitions':{'success':'END_SUCCESS'}}]
        })
        with TemporaryDirectory() as td:
            repo = Repository(Path(td)/'db.sqlite3')
            try:
                with self.assertRaises(ValueError):
                    Scheduler(graph, repo, DeterministicFakeProvider([{'text':'x'}]), state_dir=td).run('../escape','g')
                self.assertFalse((Path(td).parent/'escape').exists())
            finally:
                repo.close()
