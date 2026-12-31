import json, sys, os

base = '/c/Users/kachi/up-playlists/2026-12-28'
cat = json.load(open(os.path.join(base, 'catalog.json'), encoding='utf-8'))
pl = json.load(open(os.path.join(base, 'playlists.json'), encoding='utf-8'))
print('cat type', type(cat))
if isinstance(cat, dict):
    print('cat keys', list(cat.keys())[:10])
    items = cat.get('items') or cat.get('list') or []
else:
    items = cat
print('catalog items', len(items))
if items:
    print(json.dumps(items[0], indent=1, ensure_ascii=False))
print('playlists type', type(pl))
if isinstance(pl, dict):
    print('pl keys', list(pl.keys()))
    mine = pl.get('mine')
else:
    mine = pl
print('mine', type(mine))
if isinstance(mine, dict):
    print('mine keys', list(mine.keys()))
    lists = mine.get('lists') or mine.get('mine')
else:
    lists = mine
print('lists count', len(lists) if hasattr(lists,'__len__') else '?')
if lists and isinstance(lists, list):
    print(json.dumps(lists[0], indent=1, ensure_ascii=False)[:3000])
