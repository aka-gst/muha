FORBIDDEN_EXTERNAL_ACTIONS=frozenset({
    'spend_money','financial_trade','publish','production_deploy','send_message','create_account','purchase','delete_remote','modify_remote'
})
READ_ONLY_ACTIONS=frozenset({'read_web','read_github','read_document','import_corpus','export_evidence_pack'})

def action_allowed(action: str) -> bool:
    return action in READ_ONLY_ACTIONS
