import unittest
from eie.contracts import SourceRecord
from eie.sources import score_source, freshness_score, dedupe_sources

def src(i,url,text,**kw):
    return SourceRecord(i,url,url,'web',kw.get('publisher','p'),'t',text,kw.get('published_at'),kw.get('authority',.5),kw.get('primary',0),kw.get('independence',.5),kw.get('completeness',.5))

class TestSources(unittest.TestCase):
    def test_primary_higher(self):
        a=src('a','https://a','x',primary=1,authority=.9)
        b=src('b','https://b','y',primary=0,authority=.9)
        self.assertGreater(score_source(a,now='2026-09-10T00:00:00Z'),score_source(b,now='2026-09-10T00:00:00Z'))
    def test_freshness_bounded(self):
        self.assertGreaterEqual(freshness_score('2026-09-10T00:00:00Z',now='2026-09-10T00:00:00Z'),0)
        self.assertLessEqual(freshness_score('2020-01-01T00:00:00Z',now='2026-09-10T00:00:00Z'),1)
    def test_dedupe_url_and_text(self):
        rows=[src('a','https://x/a?utm_source=z','one'),src('b','https://x/a','two'),src('c','https://x/c','one')]
        self.assertEqual([x.id for x in dedupe_sources(rows)],['a'])
