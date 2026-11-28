import hashlib,json

def semantic_digest(store) -> str:
    payload={}
    for table in ('sources','claims','evidence','verdicts','events'):
        rows=[]
        for r in store.rows(table):
            r={k:v for k,v in r.items() if k not in {'created_at','updated_at'}}
            rows.append(r)
        payload[table]=rows
    raw=json.dumps(payload,sort_keys=True,separators=(',',':')).encode()
    return hashlib.sha256(raw).hexdigest()
