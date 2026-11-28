import tempfile
import unittest
from pathlib import Path

from ago.artifacts import ArtifactStore


class ArtifactStoreTests(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory()
        self.store=ArtifactStore(Path(self.tmp.name))

    def tearDown(self): self.tmp.cleanup()

    def test_content_addressed_dedup_and_integrity(self):
        a=self.store.put_bytes('r1','a.txt',b'hello',producer_node='n1',source_nodes=['s1'])
        b=self.store.put_bytes('r1','b.txt',b'hello',producer_node='n2',source_nodes=['s2'])
        self.assertEqual(a.digest,b.digest)
        self.assertEqual(a.path,b.path)
        self.assertTrue(self.store.verify(a))

    def test_metadata_keeps_provenance(self):
        a=self.store.put_text('r1','report.md','body',producer_node='writer',source_nodes=['research','check'],mime='text/markdown')
        self.assertEqual(a.logical_name,'report.md')
        self.assertEqual(a.source_nodes,('research','check'))
        self.assertEqual(self.store.read_bytes(a), b'body')

if __name__=='__main__': unittest.main()
