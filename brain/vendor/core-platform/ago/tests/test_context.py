import json
import tempfile
import unittest
from pathlib import Path

from ago.context import compile_context
from ago.contract import TaskContract
from ago.graph import GraphSpec
from ago.provider import ModelResponse
from ago.repository import Repository
from ago.scheduler import Scheduler


class RecordingProvider:
    def __init__(self): self.requests=[]
    def complete(self, request):
        self.requests.append(request)
        return ModelResponse(text='ok', model='rec')


class ContextCompilerTests(unittest.TestCase):
    def test_default_context_contains_only_dependencies_and_named_nodes(self):
        contract=TaskContract.from_dict({'objective':'ship','constraints':['safe']})
        node=GraphSpec.from_dict({'id':'g','nodes':[
            {'id':'a','kind':'merge','transitions':{}},
            {'id':'b','kind':'merge','transitions':{}},
            {'id':'v','kind':'model','depends_on':['a'],'config':{'context_nodes':['b']},'transitions':{'success':'END_SUCCESS'}}
        ]}).nodes[2]
        ctx=compile_context(contract,node,{'a':{'text':'A'},'b':{'text':'B'},'secret':{'text':'S'}})
        self.assertEqual(sorted(ctx['upstream']), ['a','b'])
        self.assertNotIn('secret', ctx['upstream'])
        self.assertEqual(ctx['contract']['objective'],'ship')

    def test_independent_context_strips_model_prose(self):
        contract=TaskContract.for_goal('verify')
        graph=GraphSpec.from_dict({'id':'g','nodes':[
            {'id':'writer','kind':'model','transitions':{}},
            {'id':'verify','kind':'model','depends_on':['writer'],'config':{'context_mode':'independent'},'transitions':{'success':'END_SUCCESS'}}
        ]})
        ctx=compile_context(contract,graph.nodes[1],{'writer':{'text':'persuasive prose','artifact_digest':'abc','json':{'score':1}}})
        self.assertNotIn('text', ctx['upstream']['writer'])
        self.assertEqual(ctx['upstream']['writer']['artifact_digest'],'abc')
        self.assertEqual(ctx['upstream']['writer']['json'],{'score':1})

    def test_scheduler_embeds_compiled_context_in_model_prompt(self):
        with tempfile.TemporaryDirectory() as td:
            graph=GraphSpec.from_dict({'id':'g','nodes':[
                {'id':'a','kind':'merge','transitions':{}},
                {'id':'m','kind':'model','depends_on':['a'],'input':{'prompt':'Do ${goal}'},'transitions':{'success':'END_SUCCESS'}}
            ]})
            repo=Repository(Path(td)/'db.sqlite3'); provider=RecordingProvider()
            try:
                Scheduler(graph,repo,provider,state_dir=td).run('r','goal')
                prompt=provider.requests[0].prompt
                self.assertIn('AGO_CONTEXT_JSON', prompt)
                self.assertIn('"objective": "goal"', prompt)
                self.assertIn('"a"', prompt)
            finally: repo.close()


if __name__=='__main__': unittest.main()
