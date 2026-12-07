"""Upsert content/out/*.json into Supabase through the one-time seed RPC.
Usage: SUPABASE_URL=... SUPABASE_KEY=... SEED_SECRET=... python3 content/seed.py"""
import json, os, urllib.request
URL, KEY, SECRET = os.environ["SUPABASE_URL"], os.environ["SUPABASE_KEY"], os.environ["SEED_SECRET"]
HERE = os.path.dirname(os.path.abspath(__file__))
def call(kind, rows):
    body = json.dumps({"secret": SECRET, "kind": kind, "rows": rows}).encode()
    req = urllib.request.Request(URL + "/rest/v1/rpc/tmp_seed_content", data=body, method="POST",
        headers={"apikey": KEY, "Authorization": "Bearer " + KEY, "Content-Type": "application/json"})
    return json.loads(urllib.request.urlopen(req, timeout=60).read())
for kind, path in [("components", "out/components.json"), ("characters", "out/characters.json"), ("words", "out/words.json"), ("cosmetics", "seed_cosmetics.json")]:
    rows = json.load(open(os.path.join(HERE, path)))
    total = 0
    for i in range(0, len(rows), 200):
        total += call(kind, rows[i:i + 200])
    print(kind, total)
