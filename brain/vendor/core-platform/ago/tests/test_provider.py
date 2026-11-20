import unittest

from ago.provider import DeterministicFakeProvider, ModelRequest, ProviderError


class ProviderTests(unittest.TestCase):
    def test_fake_returns_scripted_response_and_accounting(self):
        p=DeterministicFakeProvider([
            {"text":"hello","json":{"ok":True},"model":"fake-1","input_tokens":7,"output_tokens":3,"estimated_cost_usd":0.12}
        ])
        r=p.complete(ModelRequest(prompt='x', json_schema={'type':'object'}))
        self.assertEqual(r.text,'hello')
        self.assertEqual(r.parsed_json, {'ok':True})
        self.assertEqual((r.input_tokens,r.output_tokens),(7,3))
        self.assertEqual(p.calls,1)

    def test_fake_is_deterministic_and_exhaustion_is_typed_error(self):
        p=DeterministicFakeProvider([{"text":"a"}])
        self.assertEqual(p.complete(ModelRequest(prompt='x')).text,'a')
        with self.assertRaises(ProviderError) as ctx:
            p.complete(ModelRequest(prompt='y'))
        self.assertEqual(ctx.exception.code,'script_exhausted')

    def test_fake_can_script_typed_error(self):
        p=DeterministicFakeProvider([{"error":{"code":"timeout","message":"late"}}])
        with self.assertRaises(ProviderError) as ctx:
            p.complete(ModelRequest(prompt='x'))
        self.assertEqual(ctx.exception.code,'timeout')

if __name__=='__main__': unittest.main()
