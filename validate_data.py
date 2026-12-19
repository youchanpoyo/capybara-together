"""Fast structural checks for the category JSON source files."""
from pathlib import Path
import json, math
KEYS=['weapons','shields','accessories','evolutions','monsters','items','config','marks','traps','dungeons','drop_tables','npcs','guards','achievements','themes','metadata']
def load(source):
    data={k:json.loads((source/f'{k}.json').read_text(encoding='utf-8')) for k in KEYS}
    ids={}
    for k,v in data.items():
        if not isinstance(v,list):continue
        for x in v:
            i=x['id']
            assert i not in ids, f'Duplicate ID: {i}'
            ids[i]=x
    for k,n in data['metadata']['counts'].items():
        assert len(data[k])==n, f'Count mismatch in {k}: update metadata.json if row count changed'
    c=data['config']
    for k in ['weapons','shields']:
        for x in data[k]:
            assert x['rarity'] in c['rarities']
            assert len(x['marks'])<=c['rarities'][x['rarity']]['slots']
            assert len(x['marks'])==len(set(x['marks']))
            for mark in x['marks']:assert x['id'][0]+':'+mark in ids, (x['id'],mark)
    recipes=set()
    for x in data['evolutions']:
        pair=(x['source'],x['attribute'])
        assert x['source'] in ids and x['attribute'] in c['attributes'] and x['rarity'] in c['rarities'] and pair not in recipes,x['id']
        recipes.add(pair)
    for x in data['monsters']:
        if x['evolve_to']:assert x['evolve_to'] in ids,x['id']
    for x in data['dungeons']:
        if x['unlock']:assert x['unlock'] in ids,x['id']
        for item in x.get('reward_items',[]):assert item in ids,x['id']
    for k,v in data['drop_tables'].items():
        if k!='categories':assert len(v)==len(data['drop_tables']['categories']) and all(x>=0 for x in v) and math.isclose(sum(v),100),k
    for v in c['rarity_weights']:assert len(v)==len(c['rarities']) and all(x>=0 for x in v) and math.isclose(sum(v),100)
    return data
if __name__=='__main__':
    d=load(Path(__file__).resolve().parent/'data');print('PASS: category counts, global IDs, marks, recipes, references, probability totals.')
