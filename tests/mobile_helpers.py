import json, os
BASE = "https://ola-portugues-20--7urm5x6q.preview.emergentagent.com"
OUT = "/app/.screenshots"
os.makedirs(OUT, exist_ok=True)
USER = {"firstname": "Higor", "lastname": "Silva", "email": "higor@test.com", "country": "BRA", "language": "pt-BR"}

ANDROID = dict(viewport={"width": 393, "height": 851}, device_scale_factor=2.75, is_mobile=True, has_touch=True,
               user_agent="Mozilla/5.0 (Linux; Android 11; Pixel 5) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36")
IOS = dict(viewport={"width": 390, "height": 844}, device_scale_factor=3, is_mobile=True, has_touch=True,
           user_agent="Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.0 Mobile/15E148 Safari/604.1")

JS_OVERFLOW = """() => {
  const sw = document.documentElement.scrollWidth, iw = window.innerWidth;
  let culprit = null, max = 0;
  for (const el of document.querySelectorAll('body *')) {
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) continue;
    if (r.right > max) { max = r.right; culprit = el.tagName.toLowerCase() + (el.id ? '#'+el.id : '') + (el.className && typeof el.className==='string' ? '.'+el.className.trim().split(/\\s+/).slice(0,3).join('.') : ''); }
  }
  const vv = window.visualViewport;
  return {sw, iw, vvw: vv ? vv.width : null, screenW: screen.width, culprit, maxRight: Math.round(max)};
}"""
JS_IMGS = """() => {
  const out = [];
  for (const im of document.querySelectorAll('img')) {
    const r = im.getBoundingClientRect();
    const cs = getComputedStyle(im);
    const vis = r.width>0 && r.height>0 && cs.visibility!=='hidden' && cs.display!=='none';
    if (!vis) continue;
    if (im.complete && im.naturalWidth === 0) out.push((im.currentSrc || im.src || ('NOSRC alt='+im.alt)));
  }
  return out;
}"""
JS_LINKS = """() => {
  const out = [];
  for (const a of document.querySelectorAll('a[href]')) out.push([a.getAttribute('href'), (a.textContent||'').trim().slice(0,40)]);
  return out;
}"""


async def collect_links(pg):
    allL = []
    for fr in pg.frames:
        try:
            allL += await fr.evaluate(JS_LINKS)
        except Exception:
            pass
    ext = []; hashes = 0
    for h, t in allL:
        if h == '#':
            hashes += 1; continue
        if h.startswith('mailto:') or h.startswith('tel:') or h.startswith('javascript'):
            continue
        if h.startswith('http') or h.startswith('//'):
            if 'ola-portugues-20--7urm5x6q.preview.emergentagent.com' in h or 'brazil2027tickets.online' in h:
                continue
            ext.append(h)
    return sorted(set(ext)), hashes


async def vis_in_vp(pg, loc, scroll=True):
    try:
        if await loc.count() == 0:
            return "NOT_FOUND"
        el = loc.first
        if scroll:
            await el.scroll_into_view_if_needed(timeout=3000)
        bb = await el.bounding_box()
        iw = await pg.evaluate("window.innerWidth"); ih = await pg.evaluate("window.innerHeight")
        if not bb:
            return "NO_BBOX"
        ok = bb["x"] >= -1 and bb["x"] + bb["width"] <= iw + 1 and bb["y"] >= -1 and bb["y"] + bb["height"] <= ih + 1
        return {"ok": ok, "bbox": [round(bb["x"]), round(bb["y"]), round(bb["width"]), round(bb["height"])], "iw": iw, "ih": ih}
    except Exception as e:
        return "ERR " + str(e)[:80]


async def open_page(ctx, path, user=False, extra_ls=None):
    pg = await ctx.new_page()
    errs = []
    pg.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
    pg.on("pageerror", lambda e: errs.append("PAGEERROR: " + str(e)))
    bad = []
    pg.on("response", lambda r: bad.append(f"{r.status} {r.url[:110]}") if r.status >= 400 else None)
    await pg.goto(BASE + "/login", wait_until="domcontentloaded")
    await pg.evaluate("([u,x])=>{ localStorage.clear(); if(u) localStorage.setItem('fifa_user', JSON.stringify(u)); if(x) for(const k in x) localStorage.setItem(k, x[k]); }", [USER if user else None, extra_ls])
    await pg.goto(BASE + path, wait_until="domcontentloaded")
    try:
        await pg.wait_for_load_state("networkidle", timeout=15000)
    except Exception:
        pass
    await pg.wait_for_timeout(2500)
    pg._errs = errs; pg._bad = bad
    return pg


async def standard_checks(pg, name, vp, btn_checks=None, shot=None):
    res = {"page": name, "vp": vp}
    ov = await pg.evaluate(JS_OVERFLOW)
    res["overflow"] = ov
    res["C1"] = ov["sw"] <= ov["iw"] + 2 and ov["iw"] <= (ov["screenW"] + 2)
    errs = pg._errs
    real = [e for e in errs if "Content Security Policy" not in e]
    res["C2_errors"] = real[:6]; res["C2_csp_ignored"] = len(errs) - len(real)
    broken = []
    for fr in pg.frames:
        try:
            broken += await fr.evaluate(JS_IMGS)
        except Exception:
            pass
    res["C3_broken"] = broken
    ext, hashes = await collect_links(pg)
    res["C4_external"] = ext; res["C4_hash_count"] = hashes
    res["http_errors"] = pg._bad[:8]
    if btn_checks:
        res["C5"] = await btn_checks(pg)
    if shot:
        await pg.evaluate("window.scrollTo(0,0)")
        await pg.screenshot(path=f"{OUT}/{shot}.jpg", quality=40, full_page=False, type="jpeg")
    print(json.dumps(res, ensure_ascii=False))
    return res
