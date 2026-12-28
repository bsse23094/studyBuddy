"""Serve the actual built Pages artifact, including 404.html on missing paths.
No generic SPA fallback is injected. External requests are blocked.
"""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit, unquote
import os, threading, json
from playwright.sync_api import sync_playwright, expect
ROOT=Path(__file__).resolve().parents[1]/'dist/study-buddy/browser'
assert (ROOT/'404.html').read_bytes()==(ROOT/'index.html').read_bytes()
assert b'<base href="/studyBuddy/">' in (ROOT/'index.html').read_bytes()
class Pages(SimpleHTTPRequestHandler):
    def __init__(self,*args,**kwargs): super().__init__(*args,directory=str(ROOT),**kwargs)
    def do_GET(self):
        path=unquote(urlsplit(self.path).path)
        if not path.startswith('/studyBuddy/'):
            self.send_error(404);return
        relative=path.removeprefix('/studyBuddy/')
        target=(ROOT/relative).resolve()
        if not target.is_relative_to(ROOT):self.send_error(404);return
        if target.is_file() or relative=='':
            self.path='/'+relative
            super().do_GET()
        else:
            data=(ROOT/'404.html').read_bytes()
            self.send_response(404);self.send_header('Content-Type','text/html; charset=utf-8')
            self.send_header('Content-Length',str(len(data)));self.end_headers();self.wfile.write(data)
    def log_message(self,*args):pass
server=ThreadingHTTPServer(('127.0.0.1',0),Pages)
threading.Thread(target=server.serve_forever,daemon=True).start()
origin=f'http://127.0.0.1:{server.server_port}'
errors=[];foreign=[]
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.environ.get('CHROME_BIN','/usr/bin/chromium'),args=['--no-sandbox','--disable-dev-shm-usage','--disable-background-networking'])
    ctx=browser.new_context(viewport={'width':1280,'height':713},reduced_motion='reduce')
    def route(r):
        if r.request.url.startswith(origin+'/'):r.continue_()
        else:
            foreign.append(r.request.url.split('?')[0]);r.abort()
    ctx.route('**/*',route)
    page=ctx.new_page();page.on('pageerror',lambda e:errors.append(str(e)))
    fixture=[{'id':'fixture','name':'static-note.txt','type':'text/plain','size':27,'uploadDate':'2026-12-01T00:00:00Z','content':'Synthetic static study note'}]
    page.add_init_script("localStorage.setItem('studybuddy_user_name','Static fixture'); if(!localStorage.getItem('studybuddy_documents'))localStorage.setItem('studybuddy_documents',"+json.dumps(json.dumps(fixture))+");")
    response=page.goto(origin+'/studyBuddy/quiz?source=fixture',wait_until='networkidle')
    assert response.status==404
    expect(page.get_by_role('button',name='Generate Quiz')).to_be_visible()
    expect(page.locator('#study-source')).to_have_value('fixture')
    assert page.url==origin+'/studyBuddy/quiz?source=fixture'
    page.evaluate("localStorage.setItem('studybuddy_static_fixture','unchanged')")
    response=page.reload(wait_until='networkidle');assert response.status==404
    expect(page.get_by_role('button',name='Generate Quiz')).to_be_visible()
    expect(page.locator('#study-source')).to_have_value('fixture')
    assert page.url==origin+'/studyBuddy/quiz?source=fixture'
    assert page.evaluate("localStorage.getItem('studybuddy_static_fixture')")=='unchanged'
    for path,selector in [('focus','.focus-container'),('flashcards','app-flashcards')]:
        response=page.goto(origin+'/studyBuddy/'+path,wait_until='networkidle')
        assert response.status==404
        expect(page.locator(selector)).to_be_visible()
        assert page.url==origin+'/studyBuddy/'+path
    response=page.goto(origin+'/studyBuddy/privacy',wait_until='networkidle')
    assert response.status==404
    expect(page.get_by_text("Stored in Your Browser",exact=True)).to_be_visible()
    expect(page.get_by_text("Online AI and External Requests",exact=True)).to_be_visible()
    expect(page.get_by_text("Data handling for the current preview",exact=True)).to_be_visible()
    assert page.url==origin+'/studyBuddy/privacy'
    response=page.goto(origin+'/studyBuddy/not-a-route',wait_until='networkidle')
    assert response.status==404
    expect(page).to_have_url(origin+'/studyBuddy/home')
    expect(page.get_by_role('link',name='Start focus session')).to_be_visible()
    assert page.evaluate("localStorage.getItem('studybuddy_static_fixture')")=='unchanged'
    response=page.goto(origin+'/studyBuddy/',wait_until='networkidle')
    assert response.status==200
    expect(page).to_have_url(origin+'/studyBuddy/home')
    assert not errors,errors
    assert not any('/api/' in u for u in foreign),foreign
    out=Path(os.environ.get('STUDYBUDDY_TEST_OUTPUT','/tmp/studybuddy-pages'));out.mkdir(parents=True,exist_ok=True)
    page.screenshot(path=str(out/'static-pages-home.png'))
    print('PASS: actual static Pages artifact 404 fallback, direct quiz with query and refresh, direct focus/recall, unknown path canonicalizes once, root 200, localStorage preserved, zero AI requests.')
    browser.close()
server.shutdown()
