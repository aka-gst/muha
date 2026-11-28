import unittest

from ago.contract import TaskContract
from ago.graph import GraphSpec
from ago.lint import lint_graph


class GraphLintTests(unittest.TestCase):
    def codes(self, graph_raw, contract=None):
        graph=GraphSpec.from_dict(graph_raw)
        return {f.code for f in lint_graph(graph, contract)}

    def test_flags_self_review_and_missing_evidence(self):
        raw={'id':'g','nodes':[
            {'id':'writer','kind':'model','transitions':{}},
            {'id':'review','kind':'model','depends_on':['writer'],'transitions':{'success':'END_SUCCESS'}}
        ]}
        codes=self.codes(raw)
        self.assertIn('SELF_REVIEW',codes)
        self.assertIn('MISSING_EVIDENCE_GATE',codes)

    def test_independent_verifier_avoids_self_review(self):
        raw={'id':'g','nodes':[
            {'id':'writer','kind':'model','transitions':{}},
            {'id':'review','kind':'model','depends_on':['writer'],'config':{'context_mode':'independent'},
             'transitions':{'success':{'target':'END_SUCCESS','requires':[{'type':'node_succeeded','node':'writer'}]}}}
        ]}
        codes=self.codes(raw)
        self.assertNotIn('SELF_REVIEW',codes)
        self.assertNotIn('MISSING_EVIDENCE_GATE',codes)

    def test_flags_external_authority_without_gate_and_fake_parallelism(self):
        raw={'id':'g','policy':{'max_parallel':1},'nodes':[
            {'id':'a','kind':'model','transitions':{}},
            {'id':'b','kind':'model','transitions':{'success':'END_SUCCESS'}}
        ]}
        contract=TaskContract.from_dict({'objective':'x','authority':'external_action'})
        codes=self.codes(raw,contract)
        self.assertIn('UNGATED_EXTERNAL_AUTHORITY',codes)
        self.assertIn('FAKE_PARALLELISM',codes)

    def test_flags_excess_capability_and_memory_without_gate(self):
        raw={'id':'g','nodes':[
            {'id':'m','kind':'model','config':{'capabilities':['write_file']},'transitions':{}},
            {'id':'mem','kind':'memory_write','depends_on':['m'],'input':{'key':'x','value':1},'transitions':{'success':'END_SUCCESS'}}
        ]}
        codes=self.codes(raw)
        self.assertIn('EXCESS_CAPABILITY',codes)
        self.assertIn('MEMORY_WITHOUT_GATE',codes)


if __name__=='__main__': unittest.main()
