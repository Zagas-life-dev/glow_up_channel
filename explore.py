import json, sys, os

data = sys.argv[1] if len(sys.argv) > 1 else '.'
os.chdir(data)
cat = json.load(open('catalog.json', encoding='utf-8'))
pl = json.load(open('playlists.json', encoding='utf-8'))
listings = cat['listings']
print('catalog listings:', len(listings))
print('listing keys:', sorted(listings[0].keys()))
print(json.dumps(listings[0], indent=1, ensure_ascii=False))
print('pl top keys:', list(pl.keys()))
mine = pl['mine']
print('mine type:', type(mine), 'len', len(mine) if hasattr(mine,'__len__') else '')
if isinstance(mine, dict):
    print('mine keys:', list(mine.keys()))
    L = mine.get('lists', mine)
else:
    L = mine
print('list count:', len(L))
for l in L[:3]:
    print(json.dumps(l, indent=1, ensure_ascii=False)[:2500])
