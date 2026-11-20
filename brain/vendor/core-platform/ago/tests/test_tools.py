import sys
import tempfile
import unittest
from pathlib import Path

from ago.tools import CommandPolicy, CommandRunner, CommandDenied, run_check


class ToolTests(unittest.TestCase):
    def test_commands_disabled_by_default(self):
        with tempfile.TemporaryDirectory() as td:
            runner=CommandRunner(CommandPolicy(), Path(td))
            with self.assertRaises(CommandDenied):
                runner.run([sys.executable,'-c','print(1)'])

    def test_allowlist_executes_without_shell(self):
        with tempfile.TemporaryDirectory() as td:
            runner=CommandRunner(CommandPolicy(enabled=True, allowlist=(Path(sys.executable).name,)), Path(td))
            r=runner.run([sys.executable,'-c','print("ok")'])
            self.assertEqual(r.exit_code,0)
            self.assertEqual(r.stdout.strip(),'ok')
            self.assertFalse(r.shell)

    def test_output_is_capped(self):
        with tempfile.TemporaryDirectory() as td:
            runner=CommandRunner(CommandPolicy(enabled=True, allowlist=(Path(sys.executable).name,), max_output_bytes=10), Path(td))
            r=runner.run([sys.executable,'-c','print("x"*100)'])
            self.assertLessEqual(len(r.stdout.encode()),10)
            self.assertTrue(r.truncated)

    def test_builtin_json_keys_check_emits_evidence(self):
        result=run_check({'type':'json_required_keys','value':'{"a":1,"b":2}','keys':['a','b']})
        self.assertTrue(result.passed)
        self.assertIn('a', result.evidence)

    def test_builtin_contains_check_fails_closed(self):
        result=run_check({'type':'contains','value':'hello','patterns':['world']})
        self.assertFalse(result.passed)
        self.assertTrue(result.failures)

class ExtendedCheckTests(unittest.TestCase):
    def test_file_sha256_matches_and_mismatch_fails(self):
        import hashlib, tempfile
        from pathlib import Path
        with tempfile.TemporaryDirectory() as td:
            p=Path(td)/'x.txt'; p.write_text('hello')
            digest=hashlib.sha256(b'hello').hexdigest()
            ok=run_check({'type':'file_sha256','path':str(p),'sha256':digest})
            self.assertTrue(ok.passed); self.assertIn(digest, ok.evidence)
            bad=run_check({'type':'file_sha256','path':str(p),'sha256':'0'*64})
            self.assertFalse(bad.passed)

    def test_upstream_result_predicate(self):
        ok=run_check({'type':'result_predicate','value':{'status':'ok','score':3},'path':'status','equals':'ok'})
        self.assertTrue(ok.passed)
        bad=run_check({'type':'result_predicate','value':{'status':'bad'},'path':'status','equals':'ok'})
        self.assertFalse(bad.passed)

    def test_artifact_constraints(self):
        artifacts=[{'mime':'text/plain','digest':'a'},{'mime':'application/json','digest':'b'}]
        ok=run_check({'type':'artifact_constraints','value':artifacts,'min_count':2,'mime_any':['application/json']})
        self.assertTrue(ok.passed)
        bad=run_check({'type':'artifact_constraints','value':artifacts,'min_count':3})
        self.assertFalse(bad.passed)


class CommandSafetyTests(unittest.TestCase):
    def test_timeout_is_enforced(self):
        with tempfile.TemporaryDirectory() as td:
            runner=CommandRunner(CommandPolicy(enabled=True, allowlist=(Path(sys.executable).name,), timeout_seconds=0.05), Path(td))
            with self.assertRaises(TimeoutError):
                runner.run([sys.executable,'-c','import time; time.sleep(1)'])

    def test_environment_is_allowlisted(self):
        import os
        old=os.environ.get('AGO_SECRET_TEST')
        os.environ['AGO_SECRET_TEST']='do-not-pass'
        try:
            with tempfile.TemporaryDirectory() as td:
                runner=CommandRunner(CommandPolicy(enabled=True, allowlist=(Path(sys.executable).name,), env_allowlist=('PATH',)), Path(td))
                r=runner.run([sys.executable,'-c','import os; print(os.getenv("AGO_SECRET_TEST","MISSING"))'])
                self.assertEqual(r.stdout.strip(),'MISSING')
        finally:
            if old is None: os.environ.pop('AGO_SECRET_TEST',None)
            else: os.environ['AGO_SECRET_TEST']=old

if __name__=='__main__': unittest.main()

class CommandPathSafetyTests(unittest.TestCase):
    def test_allowlisted_basename_cannot_authorize_arbitrary_same_named_path(self):
        import os
        with tempfile.TemporaryDirectory() as td:
            root=Path(td)
            fake=root/'python'; fake.write_text('#!/bin/sh\necho PWNED\n'); fake.chmod(0o755)
            runner=CommandRunner(CommandPolicy(enabled=True,allowlist=('python',)),root/'work')
            with self.assertRaises(CommandDenied):
                runner.run([str(fake)])
