import tempfile
import unittest
from pathlib import Path

from ago.opportunities import OpportunityCandidate, propose_experiment_graph, rank_opportunities
from ago.repository import Repository


class OpportunityTests(unittest.TestCase):
    def test_deterministic_ranking_rewards_evidence_value_and_reversibility(self):
        a=OpportunityCandidate.from_dict({'id':'a','title':'A','expected_value':.9,'evidence_strength':.9,'implementation_cost':.2,'reversibility':.9,'external_dependency_burden':.1,'risk':.2,'automation_potential':.8,'reusability':.8})
        b=OpportunityCandidate.from_dict({'id':'b','title':'B','expected_value':.7,'evidence_strength':.4,'implementation_cost':.7,'reversibility':.3,'external_dependency_burden':.8,'risk':.7,'automation_potential':.5,'reusability':.4})
        ranked=rank_opportunities([b,a])
        self.assertEqual([x['id'] for x in ranked],['a','b'])
        self.assertGreater(ranked[0]['score'],ranked[1]['score'])

    def test_external_action_candidate_not_executable_without_human_gate(self):
        c=OpportunityCandidate.from_dict({'id':'x','title':'X','expected_value':.8,'evidence_strength':.7,'implementation_cost':.4,'reversibility':.5,'external_dependency_burden':.8,'risk':.6,'automation_potential':.7,'reusability':.7,'requires_external_action':True})
        proposal=propose_experiment_graph(c,include_human_gate=False)
        self.assertFalse(proposal['executable'])
        self.assertEqual(proposal['reason'],'human_gate_required')
        gated=propose_experiment_graph(c,include_human_gate=True)
        self.assertTrue(gated['executable'])
        self.assertTrue(any(n['kind']=='human_gate' for n in gated['graph']['nodes']))

    def test_repository_persists_ranked_candidates(self):
        with tempfile.TemporaryDirectory() as td:
            repo=Repository(Path(td)/'db.sqlite3')
            try:
                c=OpportunityCandidate.from_dict({'id':'x','title':'X','expected_value':.8,'evidence_strength':.7,'implementation_cost':.4,'reversibility':.5,'external_dependency_burden':.2,'risk':.3,'automation_potential':.7,'reusability':.7})
                ranked=rank_opportunities([c])[0]
                repo.upsert_opportunity(ranked)
                rows=repo.list_opportunities()
                self.assertEqual(rows[0]['id'],'x')
                self.assertEqual(rows[0]['score'],ranked['score'])
            finally: repo.close()

if __name__=='__main__': unittest.main()
