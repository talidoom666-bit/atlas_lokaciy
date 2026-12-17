from pathlib import Path
import os
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'dist'
OUT.mkdir(exist_ok=True)
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv('ATLAS_CHROMIUM','/usr/bin/chromium'), args=['--no-sandbox','--disable-dev-shm-usage'])
    ctx=browser.new_context(viewport={'width':393,'height':786}, is_mobile=True,has_touch=True,accept_downloads=True)
    page=ctx.new_page()
    errors=[]
    page.on('pageerror',lambda e: errors.append(str(e)))
    page.on('console',lambda msg: errors.append(msg.text) if msg.type=='error' else None)
    page.goto((ROOT/'assets/index.html').as_uri())
    page.get_by_role('button',name='Тихая поляна',exact=False).last.click()
    page.wait_for_selector('#map [data-id]')
    page.screenshot(path=OUT/'01-editor.png')
    with page.expect_download() as downloaded:
        page.get_by_role('button',name='PDF',exact=True).click()
    downloaded.value.save_as(OUT/'sample-export.pdf')
    page.locator('[data-act=home]').click()
    page.locator('#new').click()
    page.locator('[name=name]').fill('Проверка редактора')
    page.get_by_role('button',name='Создать',exact=True).click()
    page.get_by_role('button',name='Объекты',exact=False).click()
    assert page.locator('[data-add]').count()==7
    page.locator('[data-add=tree]').click()
    assert page.evaluate('current.items.length')==1
    assert page.evaluate('current.items[0].s')==1
    page.locator('[data-act=bigger]').click()
    assert page.evaluate('current.items[0].s')>1
    # Drag the tree on the actual map.
    cx,cy=page.evaluate('''() => {let p=mapEl.createSVGPoint(),o=current.items[0]; p.x=o.x;p.y=o.y;const t=p.matrixTransform(mapEl.getScreenCTM());return [t.x,t.y]}''')
    page.mouse.move(cx,cy);page.mouse.down();page.mouse.move(cx+38,cy+18,steps=6);page.mouse.up()
    assert page.evaluate('current.items[0].x')>650
    page.locator('[data-act=undo]').click()
    assert page.evaluate('current.items[0].x')==600
    page.locator('[data-act=redo]').click()
    assert page.evaluate('current.items[0].x')>650
    page.locator('[data-tab=groups]').click();page.locator('[data-add=thicket]').click()
    page.locator('[data-act=split]').click()
    assert page.evaluate("current.items.filter(o=>o.k==='bush').length")==4
    page.locator('[data-tab=objects]').click();page.locator('[data-add=lake]').click()
    page.locator('[data-act=wider]').click()
    assert page.evaluate("current.items.find(o=>o.k==='lake').sy===1&&current.items.find(o=>o.k==='lake').s>1")
    page.locator('[data-tab=marks]').click();page.locator('[data-add=quest]').click()
    page.locator('[data-act=edit]').click()
    page.locator('[name=label]').fill('Найти ключ')
    page.locator('[name=note]').fill('У пруда')
    page.locator('#ok').click()
    assert page.evaluate("current.items.find(o=>o.k==='quest').note")== 'У пруда'
    page.locator('[data-tab=text]').click();page.locator('[data-act=addText]').click()
    page.locator('[name=label]').fill('Тёмный лог');page.locator('#ok').click()
    page.locator('[data-tab=brush]').click()
    page.screenshot(path=OUT/'02-brush.png')
    for kind,a,b in [('road',250,505),('river',490,205)]:
        page.locator('[data-add='+kind+']').click()
        page.evaluate('fit()')
        pts=page.evaluate('''([a,b]) => [a,b].map(y=>{let p=mapEl.createSVGPoint();p.x=300+y*.35;p.y=y;const t=p.matrixTransform(mapEl.getScreenCTM());return [t.x,t.y]})''',[a,b])
        page.mouse.move(*pts[0]);page.mouse.down();page.mouse.move(*pts[1],steps=12);page.mouse.up()
        assert page.evaluate('k=>current.items.some(o=>o.k===k&&o.pts.length>2)',kind)
    # Pinch, while brush is still selected; it must not add another stroke.
    session=ctx.new_cdp_session(page)
    initial=page.evaluate('vp.w')
    def send(action,pts):
        session.send('Input.dispatchTouchEvent',{'type':action,'touchPoints':[{'id':k,'x':x,'y':y} for k,x,y in pts]})
    send('touchStart',[(0,155,357)]);send('touchStart',[(0,155,357),(1,230,380)])
    send('touchMove',[(0,112,335),(1,275,402)]);send('touchEnd',[])
    assert page.evaluate('vp.w')<initial*.9
    assert page.evaluate('current.items.filter(brush).length')==2
    count=page.evaluate('current.items.length')
    page.reload()
    page.get_by_role('button',name='Проверка редактора',exact=False).last.click()
    assert page.evaluate('current.items.length')==count
    assert page.evaluate("current.items.find(o=>o.k==='quest').note")=='У пруда'
    legend=page.evaluate('exportPages(current)[1]')
    assert 'Агрессивное животное' not in legend and 'Мирное животное' not in legend
    assert 'Найти ключ' in legend and 'Дерево' in legend
    with page.expect_download() as downloaded:
        page.locator('[data-act=export]').click()
    downloaded.value.save_as(OUT/'test-edited-export.pdf')
    with page.expect_download() as downloaded:
        page.locator('[data-act=file]').click()
    exported=OUT/'roundtrip.atlas.json'
    downloaded.value.save_as(exported)
    source=page.evaluate('serializeMapFile(current)')
    assert exported.read_text()==source
    page.evaluate('atlasBack()')
    page.wait_for_selector('#mapList')
    original_count=page.evaluate('docs.length')
    page.locator('#mapFileInput').set_input_files({
        'name':'bad.atlas.json','mimeType':'application/json','buffer':b'{"format":"unrelated"}'})
    page.get_by_text('Не удалось открыть: это не файл карты').wait_for()
    assert page.evaluate('docs.length')==original_count
    with page.expect_file_chooser() as picker:
        page.locator('#openFile').click()
    picker.value.set_files(exported)
    page.wait_for_selector('#editor:not(.hidden)')
    assert page.evaluate('serializeMapFile(current)')==source
    assert page.evaluate('docs.length')==original_count+1
    assert page.evaluate('docs.at(-1).id!==docs.at(-2).id')
    # Exercise the same UTF-8 data transfer used by the Android bridge.
    page.evaluate('''() => {
        window.AtlasAndroid={saveMap:(name,b64)=>{window.savedByBridge={name,b64};}};
    }''')
    page.locator('[data-act=file]').click()
    page.wait_for_function('window.savedByBridge?.b64')
    assert page.evaluate('savedByBridge.name.endsWith(".atlas.json")')
    page.evaluate('atlasBack()')
    page.evaluate('atlasImportBase64(savedByBridge.b64)')
    assert page.evaluate('serializeMapFile(current)')==source
    assert page.evaluate('docs.length')==original_count+2
    assert not errors,errors
    print('PASS: template, objects, scaling, drag, undo/redo, group split, labels, two brushes, pinch, persistence, PDF, editable file roundtrip, invalid file rejection and bridge payload')
