from __future__ import annotations

import json
import os
import time
import urllib.error
import urllib.request
from typing import Any

from .provider import ModelRequest, ModelResponse, ProviderError


class OpenAIResponsesProvider:
    def __init__(self, *, api_key: str | None = None, model: str | None = None,
                 endpoint: str = 'https://api.openai.com/v1/responses', timeout_seconds: float = 60.0,
                 input_usd_per_million: float | None = None, output_usd_per_million: float | None = None):
        self.api_key = api_key or os.environ.get('OPENAI_API_KEY')
        if not self.api_key:
            raise ProviderError('missing_api_key', 'OPENAI_API_KEY is required')
        self.model = model or os.environ.get('OPENAI_MODEL') or 'gpt-5.6-sol'
        self.endpoint = endpoint
        self.timeout_seconds = timeout_seconds
        self.input_usd_per_million = float(input_usd_per_million if input_usd_per_million is not None else os.environ.get('AGO_INPUT_USD_PER_MILLION', 0) or 0)
        self.output_usd_per_million = float(output_usd_per_million if output_usd_per_million is not None else os.environ.get('AGO_OUTPUT_USD_PER_MILLION', 0) or 0)

    def complete(self, request: ModelRequest) -> ModelResponse:
        model = request.model or self.model
        payload: dict[str, Any] = {'model': model, 'input': request.prompt, 'store': False}
        if request.json_schema:
            payload['text'] = {'format': {
                'type': 'json_schema', 'name': 'ago_response', 'schema': request.json_schema,
                'strict': bool(request.metadata.get('json_schema_strict', True))
            }}
        body = json.dumps(payload, separators=(',', ':')).encode('utf-8')
        req = urllib.request.Request(
            self.endpoint, data=body, method='POST',
            headers={'Authorization': f'Bearer {self.api_key}', 'Content-Type': 'application/json'},
        )
        started = time.monotonic()
        try:
            with urllib.request.urlopen(req, timeout=self.timeout_seconds) as response:
                data = json.loads(response.read().decode('utf-8'))
        except urllib.error.HTTPError as exc:
            detail = exc.read().decode('utf-8', errors='replace')[:2000]
            raise ProviderError('http_error', f'OpenAI HTTP {exc.code}: {detail}', retryable=exc.code >= 500) from exc
        except (urllib.error.URLError, TimeoutError) as exc:
            raise ProviderError('network_error', str(exc), retryable=True) from exc
        except Exception as exc:
            raise ProviderError('invalid_response', str(exc)) from exc
        latency_ms = int((time.monotonic() - started) * 1000)
        text = self._extract_text(data)
        parsed = None
        if request.json_schema and text:
            try:
                parsed = json.loads(text)
            except json.JSONDecodeError as exc:
                raise ProviderError('invalid_structured_output', f'response was not valid JSON: {exc}') from exc
        usage = data.get('usage') or {}
        input_tokens = int(usage.get('input_tokens') or 0)
        output_tokens = int(usage.get('output_tokens') or 0)
        estimated_cost = (input_tokens * self.input_usd_per_million + output_tokens * self.output_usd_per_million) / 1_000_000
        return ModelResponse(
            text=text,
            parsed_json=parsed,
            model=str(data.get('model') or model),
            input_tokens=input_tokens,
            output_tokens=output_tokens,
            estimated_cost_usd=estimated_cost,
            latency_ms=latency_ms,
            metadata={'response_id': data.get('id')} if data.get('id') else {},
        )

    @staticmethod
    def _extract_text(data: dict[str, Any]) -> str:
        if isinstance(data.get('output_text'), str):
            return data['output_text']
        chunks: list[str] = []
        for item in data.get('output') or []:
            for content in item.get('content') or []:
                if content.get('type') in {'output_text', 'text'} and isinstance(content.get('text'), str):
                    chunks.append(content['text'])
        return ''.join(chunks)


class OpenAICompatibleProvider(OpenAIResponsesProvider):
    def __init__(self, *, endpoint: str, api_key: str | None = None, model: str | None = None, timeout_seconds: float = 60.0):
        key = api_key or os.environ.get('OPENAI_COMPATIBLE_API_KEY') or os.environ.get('OPENAI_API_KEY') or 'local-no-key'
        super().__init__(api_key=key, model=model, endpoint=endpoint, timeout_seconds=timeout_seconds)
