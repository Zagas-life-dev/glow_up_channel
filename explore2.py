import json, sys, os, collections

data = sys.argv[1]
os.chdir(data)
cat = json.load(open('catalog.json', encoding='utf-8'))
pl = json.load(open('playlists.json', encoding='utf-8'))
listings = {l['id']: l for l in cat['listings']}
lists = pl['mine']

out = []
for L in lists:
    items = L['items']
    live_items = [i for i in items if i.get('live')]
    dead = [i for i in items if not i.get('live')]
    # catalog lookup
    miss = [i['contentId'] for i in dead if i['contentId'] not in listings]
    # classify dead: not in catalog at all
    info = []
    for i in live_items:
        r = listings.get(i['contentId'])
        if r is None:
            info.append(('MISSING', i['contentId'], i['title']))
        else:
            info.append((r['kind'], r['country'], r['city'] or '-', r['org'], r['closes'][:10] if r.get('closes') else None, ','.join(r['tags'])[:60], r['title'][:50]))
    out.append((L['id'], L['name'], L['liveCount'], len(items), miss, info))

with open('analysis_out.txt', 'w') as f:
    for (lid, name, lc, ic, miss, info) in out:
        f.write('='*100 + '\n')
        f.write(f"{lid} | {name} | liveCount={lc} itemCount={ic} missing={miss}\n")
        for row in info:
            f.write('   ' + ' | '.join(str(x) for x in row) + '\n')
print('done', len(out))
