"""Prepare separate web assets and build the browser release."""
import shutil, subprocess, sys, os
from pathlib import Path
import json, re, unicodedata

root = Path(__file__).resolve().parent
stage = root / '.web'
public = stage / 'public'
if stage.exists():
    if stage.resolve() != root / '.web':
        raise ValueError('Unexpected build location')
    shutil.rmtree(stage)
public.mkdir(parents=True)

def write(path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(value, encoding='utf-8')

png_sources = set()

def asset(p):
    rel = p.relative_to(root)
    if p.suffix.lower() == '.png':
        png_sources.add(rel.as_posix())
        return './' + rel.with_suffix('.webp').as_posix()
    out = public / rel
    out.parent.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(p, out)
    return './' + rel.as_posix()


def read(p):
    return (root / p).read_text(encoding='utf-8-sig')

def js(x):
    return json.dumps(x, ensure_ascii=False, separators=(',', ':')).replace('</', r'<\/')

def slugify(s):
    s = (s or '').lower().replace('đ', 'd')
    s = unicodedata.normalize('NFD', s)
    s = ''.join(c for c in s if unicodedata.category(c) != 'Mn')
    return re.sub(r'[^a-z0-9]+', '_', s).strip('_')

balance = json.loads(read('balance.json'))

def compile_real_data():
    data_dir = root / 'data'
    raw_ings = json.loads((data_dir / 'ingredients.json').read_text(encoding='utf-8-sig'))['data']
    raw_dishes = json.loads((data_dir / 'dishes.json').read_text(encoding='utf-8-sig'))['data']
    raw_di = json.loads((data_dir / 'dish_ingredients.json').read_text(encoding='utf-8-sig'))['data']
    old_ings = json.loads(read('ingredients.json'))

    # Canonical slug overrides preserving core gameplay & save compatibility
    canonical_slugs = {
        611: ('ca_tuoi', 'Cá tươi (Cá lóc)', 85, 6),
        25:  ('rau_cu', 'Bông cải xanh', 35, 12),
        2661: ('rau_cai', 'Rau cải ngọt', 30, None),
        71:  ('dau_phu', 'Đậu phụ (Đậu hũ)', 35, 11),
    }
    cat_icons = {
        'Thịt': '🥩', 'Hải sản': '🐟', 'Sữa & Trứng': '🥚', 'Đã chế biến': '🥫',
        'Ngũ cốc & Tinh bột': '🌾', 'Dầu & Mỡ': '🫒', 'Rau củ': '🥬',
        'Trái cây': '🍎', 'Đậu & Hạt': '🥜', 'Gia vị': '🧂', 'Đồ uống': '🧃'
    }
    free_slugs = {'nuoc_loc', 'nuoc_so_i', 'nuoc', 'da_vien'}

    items_out = {}
    id_to_slug = {}
    used_slugs = set()

    for x in raw_ings:
        nid = x['id']
        cat = x.get('category') or 'Rau củ'
        if nid in canonical_slugs:
            slug, name, fixed_price, fixed_art = canonical_slugs[nid]
        else:
            base = slugify(x['name']) or f'nl_{nid}'
            slug = base
            suffix = 2
            while slug in used_slugs:
                slug = f'{base}_{suffix}'
                suffix += 1
            raw_name = (x['name'] or '').strip()
            name = raw_name[:1].upper() + raw_name[1:] if raw_name else slug
            fixed_art = old_ings.get(slug, {}).get('art')

        used_slugs.add(slug)
        id_to_slug[nid] = slug

        vnd_kg = x['price_per_kg']
        price = vnd_kg / (2 * balance['vndPerFish'])

        pack_g = 200 if cat in ('Gia vị', 'Dầu & Mỡ') else (250 if cat in ('Đậu & Hạt', 'Đồ uống') else 500)
        name_low = name.lower()
        slice_white = ('đậu hũ', 'đậu phụ', 'tempeh', 'bacon', 'bánh mì', 'chả', 'xúc xích', 'giò', 'kim chi', 'phô mai', 'bơ', 'đậu que', 'đậu đũa', 'đậu bắp')
        non_slice_kw = ('bột', 'nước', 'dầu', 'mỡ', 'sữa', 'trứng', 'hộp', 'lon', 'sốt', 'dấm', 'giấm', 'mắm', 'miso', 'ketchup', 'mayo', 'men', 'baking', 'mật', 'đường', 'muối', 'tiêu', 'nghêu', 'sò', 'hàu', 'tép', 'cá cơm', 'ốc', 'rượu', 'bia', 'trà', 'cơm', 'gạo', 'bún', 'miến', 'mì', 'phở', 'nui', 'hủ tiếu', 'yến mạch', 'quinoa', 'hạt', 'mè', 'vừng', 'kê', 'giá đỗ', 'bánh tráng', 'bánh phồng', 'vỏ hoành thánh', 'chà là', 'nho khô', 'ô liu', 'kem')
        if 'dầu bơ' in name_low or 'sữa' in name_low:
            prep_mode = 'direct'
        elif any(k in name_low for k in slice_white):
            prep_mode = 'slice'
        elif cat in ('Gia vị', 'Dầu & Mỡ', 'Đồ uống', 'Ngũ cốc & Tinh bột', 'Đậu & Hạt', 'Sữa & Trứng', 'Đã chế biến') or any(k in name_low for k in non_slice_kw):
            prep_mode = 'direct'
        else:
            prep_mode = 'slice'
        old_match = old_ings.get(slug, {})
        icon = old_match.get('icon') or cat_icons.get(cat, '🥗')
        entry = {
            'id': nid,
            'name': name,
            'category': cat,
            'icon': icon,
            'price': price, 'vndKg': vnd_kg,
            'pack': pack_g,
            'prep': prep_mode,
            **{k: x[k] for k in ('warming_score', 'cooling_score', 'hydration_score', 'thermogenic_score')},
            'gi': round(x.get('glycemic_index') or 0),
            'kcal': round(x.get('energy_density') or 0)
        }
        if fixed_art is not None:
            entry['art'] = fixed_art
        items_out[slug] = entry

    # Group dish ingredients by dish ID
    by_dish = {}
    for row in raw_di:
        by_dish.setdefault(str(row['recipe_id']), []).append(row)

    raw_steps_path = data_dir / 'dish_cooking_steps.json'
    steps_by_dish = {}
    if raw_steps_path.exists():
        raw_steps = json.loads(raw_steps_path.read_text(encoding='utf-8-sig'))['data']
        for st in raw_steps:
            did_st = str(st.get('dish_id') or '')
            if did_st:
                steps_by_dish.setdefault(did_st, []).append((int(st.get('step_no') or 0), st.get('instruction') or '', st.get('actionType') or ''))
        for did_st, arr in steps_by_dish.items():
            arr.sort(key=lambda z: z[0])
            steps_by_dish[did_st] = [[ins, act] for _, ins, act in arr if ins]

    # Compact 2,347 dishes tuple:
    # [id, title, stars, baseFish, [salty,sweet,sour,spicy], [[slug,qtyG],...], glSafe, naSafe, coolScore, kcal, famCode, regionCode, cookMin, purine, sodium, satFat, fiber, allSlugs]
    dishes_out = []
    for x in raw_dishes:
        did = str(x['id'])
        title = (x.get('title') or '').strip()
        cost_lv = int(x.get('cost_level') or 1)
        fam = x.get('familiarity_level') or 'daily_comfort'
        if fam == 'regional_delicacy' or (fam == 'popular_specialty' and cost_lv >= 3):
            stars = 5
        elif fam == 'popular_specialty':
            stars = 4
        elif cost_lv >= 3:
            stars = 3
        elif cost_lv == 2:
            stars = 2
        else:
            stars = 1

        tp_raw = x.get('taste_profile')
        try:
            tp = json.loads(tp_raw) if isinstance(tp_raw, str) else (tp_raw or {})
        except ValueError:
            tp = {}
        taste4 = [
            min(5, round((tp.get('salty', 0) or 0) * 5, 1)),
            min(5, round((tp.get('sweet', 0) or 0) * 5, 1)),
            min(5, round((tp.get('sour', 0) or 0) * 5, 1)),
            min(5, round((tp.get('spicy', 0) or 0) * 5, 1)),
        ]
        if sum(taste4) < 0.5:
            taste4 = [2, 1, 0.5, 0]

        rows = [r for r in by_dish.get(did, []) if r['ingredient_id'] in id_to_slug]
        norm_title = slugify(title).replace('_', ' ')

        def title_hits(sl):
            nm = slugify(items_out[sl]['name']).replace('_', ' ')
            # Match full name or significant 2-word core (e.g., 'bong cai', 'ca chua', 'thit bo')
            if nm and len(nm) >= 3 and nm in norm_title:
                return 2
            toks = [w for w in nm.split() if len(w) >= 2 and w not in ('thit', 'rau', 'cu', 'qua', 'trai', 'loai', 'tuoi', 'non')]
            if toks and any(t in norm_title.split() for t in toks):
                return 1
            return 0

        # Prioritize solid sliceable foods (meat, seafood, veg, fruit, tofu) matching the dish title first!
        solid_rows = [r for r in rows if items_out[id_to_slug[r['ingredient_id']]]['prep'] == 'slice' and id_to_slug[r['ingredient_id']] not in free_slugs]
        other_rows = [r for r in rows if r not in solid_rows and id_to_slug[r['ingredient_id']] not in free_slugs]
        solid_sorted = sorted(solid_rows, key=lambda z: (-title_hits(id_to_slug[z['ingredient_id']]), -(z.get('is_main') or 0), -(z.get('quantity_g') or 0)))
        other_sorted = sorted(other_rows, key=lambda z: (-title_hits(id_to_slug[z['ingredient_id']]), -(z.get('is_main') or 0), -(z.get('quantity_g') or 0)))

        seen_m = set()
        req_pairs = []
        max_req = 4 if stars >= 4 else 3
        for r in solid_sorted:
            sl = id_to_slug[r['ingredient_id']]
            if sl in seen_m:
                continue
            seen_m.add(sl)
            qty = int(round((r.get('quantity_g') or 150) / 10.0)) * 10
            qty = max(60, min(300, qty))
            req_pairs.append([sl, qty])
            if len(req_pairs) >= max_req:
                break
        # Only pull non-sliceable (direct) ingredients if the dish has fewer than 2 solid ingredients
        if len(req_pairs) < 2:
            for r in other_sorted:
                sl = id_to_slug[r['ingredient_id']]
                if sl in seen_m:
                    continue
                seen_m.add(sl)
                qty = int(round((r.get('quantity_g') or 100) / 10.0)) * 10
                qty = max(40, min(250, qty))
                req_pairs.append([sl, qty])
                if len(req_pairs) >= 2:
                    break
        if not req_pairs:
            req_pairs = [['rau_cu', 150]]

        # Classify real cooking station from title + dish_cooking_steps actionTypes
        d_steps = steps_by_dish.get(did, [])
        d_acts = [s[0] for s in d_steps]
        tl = title.lower()
        if any(k in tl for k in ('nướng', 'quay', 'đút lò', 'áp lò')) or any(a in ('GRILL', 'BAKE', 'ROAST_TOAST') for a in d_acts):
            station_code = 'G'
        elif any(k in tl for k in ('hấp', 'chưng')) or ('STEAM' in d_acts and not any(k in tl for k in ('canh', 'súp', 'lẩu', 'kho', 'xào', 'chiên'))):
            station_code = 'S'
        elif any(k in tl for k in ('salad', 'xà lách', 'gỏi', 'nộm', 'trộn', 'cuốn', 'sinh tố', 'nước ép', 'chè lạnh')) or ('MIX_TOSS' in d_acts and not any(a in ('BOIL', 'SIMMER', 'BRAISE_REDUCE', 'STIR_FRY', 'FRY', 'PAN_FRY', 'STEAM') for a in d_acts)):
            station_code = 'B'
        elif (any(k in tl for k in ('canh', 'súp', 'lẩu', 'cháo', 'phở', 'bún ', 'hủ tiếu', 'miến nước', 'hầm', 'ninh', 'kho', 'om', 'luộc', 'rim', 'sốt cà')) or any(a in ('BOIL', 'SIMMER', 'BRAISE_REDUCE', 'STEW_SLOW') for a in d_acts)) and not any(k in tl for k in ('xào', 'chiên', 'rán', 'áp chảo', 'rang')):
            station_code = 'P'
        elif any(k in tl for k in ('xào', 'chiên', 'rán', 'áp chảo', 'rang', 'ốp la')) or any(a in ('STIR_FRY', 'FRY', 'PAN_FRY') for a in d_acts):
            station_code = 'F'
        else:
            station_code = 'P'

        cogs_val = sum((items_out[sl]['price'] * (qty / 500.0)) for sl, qty in req_pairs if sl in items_out)
        base_fish = int(cogs_val * balance['markup'] + balance['labor'] + 0.5)
        cogs_int = max(1, int(round(cogs_val)))

        reg_map = {'northern': 'B', 'central': 'T', 'southern': 'N', 'northwestern': 'TB', 'highland': 'TN'}
        reg_code = reg_map.get(x.get('cuisine_region') or '', 'Q')
        fam_code = 'R' if fam == 'regional_delicacy' else ('P' if fam == 'popular_specialty' else 'D')

        all_slugs = []
        seen_all = set()
        for r in rows:
            sl = id_to_slug[r['ingredient_id']]
            if sl not in seen_all:
                seen_all.add(sl)
                all_slugs.append(sl)
        if not all_slugs:
            all_slugs = [p[0] for p in req_pairs]

        dishes_out.append([
            did,
            title,
            stars,
            base_fish,
            taste4,
            req_pairs,
            round(float(x.get('gl_safety_score') or 0), 2),
            round(float(x.get('sodium_safety_score') or 0), 2),
            round(float(x.get('dish_cooling_score') or 0), 2),
            round(float(x.get('energy_per_serving') or 0)),
            fam_code,
            reg_code,
            int(x.get('cook_time_minutes') or 20),
            *[x.get(k + '_per_serving') for k in ('purine','sodium','saturated_fat','fiber')],
            all_slugs,
            cogs_int,
            station_code,
        ])

    return items_out, dishes_out, id_to_slug, steps_by_dish

cats = {p.stem: json.loads(p.read_text(encoding='utf-8-sig')) for p in sorted((root / 'customer').glob('*.json'))}
cats_back = {p.stem: json.loads(p.read_text(encoding='utf-8-sig')) for p in sorted((root / 'customer/back').glob('*.json'))}
weathers = {p.stem.removeprefix('sky_'): asset(p) for p in sorted((root / 'assets/weathers').glob('sky_*.webp'))}

kitchen = read('files/dailymate_m_o_lineless_2d_studio.html')
kitchen = re.sub('<link .*?>', '', kitchen).replace('dailymate.kitchen.v2', 'hotember.kitchen.v1')
kitchen = kitchen.replace('<!-- 5. BACK COUNTER & SINK -->', '<g id="waitingGuests"></g>')
kitchen = re.sub(
    r'<g clip-path="url\(#windowClip\)">.*?</g>\s*(?=<g id="windowSash")',
    '<g clip-path="url(#windowClip)"><rect x="85" y="110" width="220" height="340" fill="url(#skyGrad)"/><image id="windowSkyImg" x="86" y="112" width="218" height="332" preserveAspectRatio="xMidYMax slice" href="' + weathers['sunny'] + '"/><g id="weatherArt" pointer-events="none"></g></g>\n',
    kitchen, flags=re.S
)
kitchen = kitchen.replace('</head>', '''<style>
body,body>div.studio-shell,#phoneFrame{display:block!important;width:100%!important;height:100%!important;max-height:none!important;padding:0!important;border:0!important;border-radius:0!important;overflow:hidden!important}
.controls-card,nav,.top-hud{display:none!important} #phoneFrame{position:relative!important;top:0!important}
#chefQuip{position:absolute;z-index:5;pointer-events:none;translate:-50% 0;transform-origin:50% 100%;width:max-content;max-width:86%;border-radius:20px;background:#fff9e9;color:#643215;border:2px solid #ad632e;box-shadow:0 4px #82452144;padding:9px 14px;font:800 14px/1.3 "Segoe UI",sans-serif;text-align:center}
#chefQuip:empty{display:none}
#chefQuip:after{content:'';position:absolute;bottom:-8px;left:calc(50% - 6px);width:12px;height:12px;border:solid #ad632e;border-width:0 2px 2px 0;background:#fff9e9;transform:rotate(45deg)}
</style></head>''').replace('</body>', '<script>const weatherSkies=' + js(weathers) + ';</script><script src="./assets/lottie.min.js"></script><script src="./kitchen.js"></script></body>')

# Keep the collection apron identical in the studio, shop and hall.
wardrobe_match = re.search(r'const wardrobe = (.*);', kitchen)
wardrobe_data = json.loads(wardrobe_match[1])
wardrobe_data['outfits']['harvest'] = (
    '<g style="filter:hue-rotate(155deg)">' + wardrobe_data['outfits']['fish_apron'] +
    '</g><path d="M160 202l5 10 11 1-8 8 2 11-10-5-10 5 2-11-8-8 11-1Z" fill="#ffce48" stroke="#704625" stroke-width="2"/>'
)
kitchen = kitchen[:wardrobe_match.start(1)] + js(wardrobe_data) + kitchen[wardrobe_match.end(1):]
items, dish_catalog, id_to_slug, dish_steps = compile_real_data()
from starter import starter_kits
kits = starter_kits(items, dish_catalog, {k: v['vndKg']/1000 for k, v in items.items()}, slugify)


# Keep SVG markup where the UI edits paths and masks. Binary images remain files.
studio = 'files/studio/'
art = read(studio + 'cat/cat.svg')
defs = read(studio + 'kitchen/scene.svg').split('<defs>')[1].split('</defs>')[0]
art = art.replace('<defs>', '<defs>' + defs).replace('98 398 144 192', '98 410 144 177')
write(public / 'mascot.js', 'window.mascot = (()=>{\n' + read(studio + 'primitives.js') + '\n' + read(studio + 'state.js') +
               '\n' + read(studio + 'cat/face.js') + '\nconst base=' + js(art) + ';\n' + read('mascot.js') + '\n})();')

slices = {p.stem: p.read_text(encoding='utf-8-sig') for p in sorted((root / 'assets/slicing').glob('*.svg'))}
# Fix canonical ID 25 ('rau_cu' = Bông cải xanh): use real broccoli SVG instead of legacy carrot rau_cu.svg!
if 'bong_cai' in slices:
    slices['rau_cu'] = slices['bong_cai']
ing_icon_only = {}
ing_svg_dir = root / 'assets/ingredients-by-id'
if ing_svg_dir.exists():
    for p in sorted(ing_svg_dir.glob('ingredient_*.svg')):
        try:
            nid = int(p.stem.split('_')[1])
        except ValueError:
            continue
        slug = id_to_slug.get(nid)
        if not slug:
            continue
        svg_txt = p.read_text(encoding='utf-8-sig')
        if 'data-mass' in svg_txt:
            if slug not in slices:
                slices[slug] = svg_txt
        else:
            ing_icon_only[slug] = svg_txt


seasoning = {p.stem: p.read_text(encoding='utf-8-sig') for p in sorted((root / 'assets/seasoning').glob('*.svg'))}
for p in sorted((root / 'assets/seasoning').glob('*.png')):
    seasoning[p.stem] = asset(p)

icons = {p.stem: p.read_text(encoding='utf-8-sig') for p in sorted((root / 'assets/icons').glob('*.svg'))}
for p in sorted((root / 'assets/icons').glob('*.png')):
    icons[p.stem] = asset(p)

ui_svg = {p.stem: p.read_text(encoding='utf-8-sig') for p in sorted((root / 'assets/ui').glob('*.svg'))}

doc_png = {p.stem: asset(p) for p in sorted((root / 'assets/doctor').glob('*.png')) if p.stem != 'portion_plate'}

fridge_bins = {p.stem: asset(p) for p in sorted((root / 'assets/fridge').glob('bin_*.png'))}


market_art = {}
mkt_dir = root / 'assets/market'
if mkt_dir.exists():
    for p in sorted(mkt_dir.glob('*.svg')):
        market_art[p.stem] = p.read_text(encoding='utf-8-sig')
    for p in sorted(mkt_dir.glob('*.png')):
        market_art[p.stem] = asset(p)


comic_frames = [asset(root / 'assets/intro-comic' / f'{i}.webp') for i in range(1, 19)]
table_art = {item['id']: asset(root / 'assets/table' / (item['id'] + '.svg'))
             for item in json.loads(read('assets/table/catalog.json'))}
for name in ['assets/food.png', 'assets/fridge/shell.jpg', 'assets/drawer.jpg',
             'assets/seasoning/cook_bench_bg.jpg', 'assets/market/market_bg.jpg',
             'assets/lottie.min.js', 'assets/ui/pwa_icon.svg', 'manifest.json',
             'daily_feed.json', 'kitchen.js']:
    asset(root / name)
for folder in ['audio', 'market3d']:
    for path in (root / 'assets' / folder).rglob('*'):
        if not path.is_file() or {'preview','models'}.intersection(path.parts):
            continue
        # The river player reads mobile.js and Ogg. The editor alone uses
        # the GLB viewer's icon set and WAV source tracks.
        if folder == 'market3d' and ('ui' in path.parts or path.suffix == '.wav'):
            continue
        if path.name in {'models.js','test_routes.js'}:
            continue
        if path.suffix.lower() in {'.mp3','.wav','.ogg','.m4a','.js','.webp','.svg','.png','.woff2'} or path.name == 'play.html':
            asset(path)

catalog = dict(BALANCE=balance, starterKits=kits, diningRoom=read('counter.svg'),
               cats=cats, catsBack=cats_back, items=items, dishCatalog=dish_catalog,
               dishSteps= dish_steps, sliceArt=slices, ingArt=ing_icon_only,
               seasonArt=seasoning, iconArt=icons, uiArt=ui_svg, docArt=doc_png,
               fridgeBins=fridge_bins, weatherSkies=weathers, marketArt=market_art,
               comicFrames=comic_frames, tableArt=table_art,
               munArt=read(studio+'characters/dai-ca-mun.svg'),
               banhArt=read(studio+'characters/cau-banh.svg'))
paths = {'kitchen':'./kitchen.html'}
write(public / 'kitchen.html', kitchen)
for name, content in catalog.items():
    paths[name] = './data/' + name + '.json'
    write(public / paths[name], js(content))
write(public / 'catalog.json', js(paths))
css = '\n'.join(read(name+'.css') for name in ('app','service','wash'))
css = css.replace('assets/food.png','assets/food.webp').replace('assets/fridge.jpg','assets/fridge/shell.jpg').replace(
    'assets/cook_bench_bg.jpg','assets/seasoning/cook_bench_bg.jpg').replace(
    'assets/market_bg.jpg','assets/market/market_bg.jpg')
write(public / 'game.css', css)
write(stage / 'index.html', read('shell.html'))
write(stage / 'main.ts', "import '../src/main.ts'")
def run(*args):
    subprocess.run(args, cwd=root, check=True)

write(stage / 'images.json', js(sorted(png_sources)))
run('node','scripts/webp.mjs')
run('node','scripts/modules.mjs')
# Only publish IDs referenced by this build. Never silently publish a partial set.
dish_files = [root/'assets/dishes'/f'dish_{row[0]}.webp' for row in dish_catalog]
missing = [p for p in dish_files if not p.is_file()]
if missing:
    raise SystemExit(f'{len(missing)} missing images. Run npm run dishes before building.')
for path in dish_files:
    asset(path)
print('Dish WebP:', len(dish_files), sum(p.stat().st_size for p in dish_files), 'bytes')
print(len(cats), 'characters', len(items), 'ingredients', len(dish_catalog), 'dishes')
if '--prepare' not in sys.argv:
    run('node', 'node_modules/typescript/bin/tsc', '--noEmit')
    run('node', 'node_modules/vite/bin/vite.js','build')
    run('node','scripts/offline.mjs')
