import json,tempfile,unittest,os
from pathlib import Path
from eie.adapters import JsonCorpusAdapter
class TestAdapters(unittest.TestCase):
    def test_collect(self):
        with tempfile.TemporaryDirectory() as d:
            p=os.path.join(d,'x.json'); Path(p).write_text(json.dumps({'sources':[{'url':'https://x?a=1&utm_source=y','title':'T','claims':[{'subject':'a','predicate':'b','object':'c'}]}]}))
            sources,claims=JsonCorpusAdapter(p).collect(); self.assertEqual(sources[0].canonical_url,'https://x/?a=1'); self.assertEqual(len(claims[sources[0].id]),1)
    def test_invalid_rejected(self):
        with tempfile.TemporaryDirectory() as d:
            p=os.path.join(d,'x.json'); Path(p).write_text('{}')
            with self.assertRaises(ValueError): JsonCorpusAdapter(p).collect()
