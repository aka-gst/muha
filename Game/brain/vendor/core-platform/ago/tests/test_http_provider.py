import json,os,unittest
from unittest.mock import patch
from ago.http_provider import OpenAIResponsesProvider
from ago.provider import ModelRequest, ProviderError

class FakeResponse:
 def __init__(self,payload): self.payload=payload
 def __enter__(self): return self
 def __exit__(self,*a): pass
 def read(self): return json.dumps(self.payload).encode()

class HttpProviderTests(unittest.TestCase):
 def test_requires_key(self):
  with patch.dict(os.environ,{},clear=True):
   with self.assertRaises(ProviderError): OpenAIResponsesProvider()
 def test_parses_response_and_usage(self):
  payload={'model':'gpt-test','output_text':'hello','usage':{'input_tokens':4,'output_tokens':2}}
  with patch('urllib.request.urlopen',return_value=FakeResponse(payload)):
   p=OpenAIResponsesProvider(api_key='secret',model='gpt-test')
   r=p.complete(ModelRequest(prompt='hi'))
   self.assertEqual(r.text,'hello'); self.assertEqual(r.input_tokens,4)
if __name__=='__main__': unittest.main()

class ProviderCostTests(unittest.TestCase):
    def test_optional_token_rates_compute_estimated_cost(self):
        from unittest.mock import patch
        from io import BytesIO
        import json
        class Response:
            def __enter__(self): return self
            def __exit__(self,*a): pass
            def read(self): return json.dumps({'id':'r','model':'m','output_text':'ok','usage':{'input_tokens':1000,'output_tokens':500}}).encode()
        with patch('urllib.request.urlopen', return_value=Response()):
            p=OpenAIResponsesProvider(api_key='k', model='m', input_usd_per_million=2.0, output_usd_per_million=4.0)
            r=p.complete(ModelRequest(prompt='x'))
        self.assertAlmostEqual(r.estimated_cost_usd, 0.004)
