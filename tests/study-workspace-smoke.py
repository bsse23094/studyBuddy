"""Browser smoke test. Requires Python playwright, Chromium and a built dev app.
All non-local requests are blocked except synthetic API responses intercepted in-browser.
Run: python tests/study-workspace-smoke.py
"""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import json
import threading
import os
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1] / 'dist/study-buddy/browser'
OUT = Path(os.environ.get('STUDYBUDDY_TEST_OUTPUT', '/tmp/studybuddy-smoke'))
OUT.mkdir(parents=True, exist_ok=True)
NOTE = 'Synthetic course note: HTTP GET is safe and idempotent. POST does not imply idempotency.'
class SPA(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)
    def do_GET(self):
        path = urlsplit(self.path).path
        if not (ROOT / path.lstrip('/')).is_file():
            self.path = '/index.html'
        super().do_GET()
    def log_message(self, fmt, *args):
        pass

server = ThreadingHTTPServer(('127.0.0.1', 0), SPA)
threading.Thread(target=server.serve_forever, daemon=True).start()
origin = f'http://127.0.0.1:{server.server_port}'
requests = []
errors = []
state = {'quiz': 'unsupported', 'chat': 'error'}
def route_handler(route):
    req = route.request
    if req.url.startswith(origin + '/'):
        return route.continue_()
    if req.url.endswith('/api/quiz/generate') or req.url.endswith('/api/chat'):
        if req.method == 'OPTIONS':
            return route.fulfill(status=204, headers={'access-control-allow-origin':'*','access-control-allow-headers':'content-type','access-control-allow-methods':'POST, OPTIONS'})
        body = req.post_data_json
        requests.append((req.url.rsplit('/',1)[-1], body))
        headers = {'access-control-allow-origin':'*'}
        if req.url.endswith('/generate'):
            questions = [{'question': f'Synthetic question {i+1}', 'options': ['GET','POST','PATCH','Other'], 'correctAnswer': 0, 'explanation':'Fixture explanation'} for i in range(body['count'])]
            data = {'questions': questions}
            if state['quiz'] == 'supported':
                data['sourceUsed'] = True
            return route.fulfill(status=200, headers=headers, json={'success':True,'data':data})
        if state['chat']=='error':
            return route.fulfill(status=503, headers=headers, json={'success':False,'error':'Synthetic outage'})
        return route.fulfill(status=200, headers=headers, json={'success':True,'data':{'message':{'id':'fixture-response','role':'assistant','content':'Synthetic reply: GET is idempotent.','timestamp':'2026-12-28T00:00:00Z','meta':{}},'sources':[]}})
    return route.abort()

def measure(page, selector):
    box = page.locator(selector).bounding_box()
    assert box, selector
    print(selector, {key:round(val) for key,val in box.items()})
    assert box['y']+box['height'] <= page.viewport_size['height']+2, f'{selector} below fold: {box}'

def no_overflow(page):
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth + 2'), 'horizontal overflow'

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.environ.get('CHROME_BIN','/usr/bin/chromium'), args=['--no-sandbox','--disable-dev-shm-usage','--disable-background-networking'])
    ctx = browser.new_context(viewport={'width':1280,'height':713}, reduced_motion='reduce')
    ctx.route('**/*', route_handler)
    page = ctx.new_page()
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.goto(origin, wait_until='networkidle')
    # Synthetic onboarding; no real profile information.
    page.locator('#userName').fill('Study Fixture')
    page.get_by_role('button', name='Get Started').click()
    page.wait_for_timeout(900)
    expect(page.get_by_role('heading',name='Make today count.')).to_be_visible()
    measure(page,'.hero-actions')
    measure(page,'.priority-card')
    no_overflow(page)
    page.wait_for_timeout(1000)
    page.screenshot(path=str(OUT/'desktop-today.png'))
    page.get_by_role('link',name='Add study material').click()
    expect(page.get_by_role('heading',name='Document Library')).to_be_visible()
    page.locator('input[type=file]').set_input_files({'name':'http-notes.txt','mimeType':'text/plain','buffer':NOTE.encode()})
    expect(page.get_by_role('button',name='http-notes.txt',exact=True)).to_be_visible()
    page.wait_for_timeout(1000)
    page.screenshot(path=str(OUT/'desktop-library.png'))
    page.reload(wait_until='networkidle')
    expect(page.get_by_role('button',name='http-notes.txt',exact=True)).to_be_visible()
    page.get_by_role('link',name='Quiz',exact=True).last.click()
    expect(page.locator('#study-source')).not_to_have_value('')
    expect(page.locator('#topic')).to_have_value('http-notes')
    page.wait_for_timeout(900)
    measure(page,'.generate-btn')
    page.screenshot(path=str(OUT/'desktop-quiz.png'))
    page.get_by_role('button',name='Generate Quiz').click()
    expect(page.get_by_role('alert')).to_contain_text('does not support source-based generation')
    assert requests[-1][1]['context']==NOTE, requests[-1]
    state['quiz']='supported'
    page.get_by_role('button',name='Generate Quiz').click()
    expect(page.get_by_text('Source supplied: http-notes.txt')).to_be_visible()
    for i in range(5):
        expect(page.get_by_text(f'Synthetic question {i+1}',exact=True)).to_be_visible()
        page.get_by_role('button',name='A GET').click()
        page.get_by_role('button',name='Next Question' if i<4 else 'Finish Quiz').click()
    expect(page.get_by_text('100%',exact=True)).to_be_visible()
    assert page.evaluate("JSON.parse(localStorage.getItem('studybuddy_quiz_history'))[0].sourceName")=='http-notes.txt'
    page.goto(origin+'/home', wait_until='networkidle')
    expect(page.get_by_text('1',exact=True).first).to_be_visible()
    page.goto(origin+'/documents', wait_until='networkidle')
    page.get_by_role('link',name='Ask',exact=True).click()
    expect(page.locator('#study-source')).not_to_have_value('')
    measure(page,'.chat-input')
    measure(page,'.send-btn')
    page.wait_for_timeout(1000)
    page.screenshot(path=str(OUT/'desktop-tutor.png'))
    page.get_by_role('textbox',name='Your question').fill('Explain GET')
    page.get_by_role('button',name='Send question').click()
    expect(page.get_by_role('alert')).to_contain_text('ready to retry')
    expect(page.get_by_role('textbox',name='Your question')).to_have_value('Explain GET')
    assert requests[-1][1]['context']==NOTE
    state['chat']='success'
    page.wait_for_timeout(2200)
    page.get_by_role('button',name='Send question').click()
    expect(page.get_by_text('Synthetic reply: GET is idempotent.')).to_be_visible()
    page.goto(origin+'/home', wait_until='networkidle')
    expect(page.get_by_text('Explain GET',exact=True)).to_be_visible(timeout=5000)
    page.get_by_text('Explain GET',exact=True).click()
    expect(page.get_by_text('Synthetic reply: GET is idempotent.')).to_be_visible()
    page.set_viewport_size({'width':390,'height':844})
    page.goto(origin+'/home', wait_until='networkidle')
    no_overflow(page)
    page.wait_for_timeout(1000)
    page.screenshot(path=str(OUT/'mobile-today.png'))
    menu=page.get_by_role('button',name='Toggle mobile menu')
    menu.focus()
    page.keyboard.press('Enter')
    expect(menu).to_have_attribute('aria-expanded','true')
    page.keyboard.press('Escape')
    expect(menu).to_have_attribute('aria-expanded','false')
    expect(menu).to_be_focused()
    page.get_by_role('navigation',name='Study tools',exact=True).get_by_role('link',name='Tutor',exact=True).click()
    expect(page.get_by_role('textbox',name='Your question')).to_be_visible()
    measure(page,'.chat-input')
    no_overflow(page)
    page.wait_for_timeout(1000)
    page.screenshot(path=str(OUT/'mobile-tutor.png'))
    page.get_by_role('navigation',name='Study tools',exact=True).get_by_role('link',name='Library',exact=True).click()
    expect(page.get_by_role('button',name='http-notes.txt',exact=True)).to_be_visible()
    no_overflow(page)
    page.wait_for_timeout(1000)
    page.screenshot(path=str(OUT/'mobile-library.png'))
    assert not errors, errors
    print('PASS: dashboard first viewport, local text upload/reload, source-to-quiz, unsupported server failure, quiz grading/history, tutor context/error retry/history, mobile nav and viewport widths; intercepted API requests:', len(requests))
    ctx.close()
    browser.close()
server.shutdown()
