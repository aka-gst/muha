import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import json
import os

from ago.http_provider import OpenAIResponsesProvider
from ago.provider import ModelRequest

if not os.environ.get('OPENAI_API_KEY'):
    print(json.dumps({'openai_smoke':'SKIPPED','reason':'OPENAI_API_KEY not set'}))
    raise SystemExit(0)

provider = OpenAIResponsesProvider()
response = provider.complete(ModelRequest(prompt='Return exactly: AGO_SMOKE_OK'))
print(json.dumps({'openai_smoke':'PASS','model':response.model,'text':response.text[:200],'input_tokens':response.input_tokens,'output_tokens':response.output_tokens},sort_keys=True))
