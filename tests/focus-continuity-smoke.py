"""Run after dev build with Python playwright and CHROME_BIN=<working Chromium>.
All external requests are blocked or fulfilled from synthetic fixtures.
"""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit
import json, os, threading, re
from datetime import datetime, timedelta, timezone
from playwright.sync_api import sync_playwright, expect

ROOT=Path(__file__).resolve().parents[1]/'dist/study-buddy/browser'
OUT=Path(os.environ.get('STUDYBUDDY_TEST_OUTPUT','/tmp/studybuddy-continuity')); OUT.mkdir(parents=True,exist_ok=True)
DRAFT='studybuddy_quiz_draft_v1'; HISTORY='studybuddy_quiz_history'; DECKS='studybuddy_flashcard_decks'
NOTE='Synthetic text note about idempotent HTTP GET.'
class SPA(SimpleHTTPRequestHandler):
    def __init__(self,*args,**kwargs):super().__init__(*args,directory=str(ROOT),**kwargs)
    def do_GET(self):
        if not (ROOT/urlsplit(self.path).path.lstrip('/')).is_file():self.path='/index.html'
        super().do_GET()
    def log_message(self,*args):pass
server=ThreadingHTTPServer(('127.0.0.1',0),SPA);threading.Thread(target=server.serve_forever,daemon=True).start()
origin=f'http://127.0.0.1:{server.server_port}'
requests=[];errors=[]
def intercept(route):
    req=route.request
    if req.url.startswith(origin+'/'):return route.continue_()
    if req.url.endswith('/api/quiz/generate'):
        headers={'access-control-allow-origin':'*','access-control-allow-headers':'content-type','access-control-allow-methods':'POST, OPTIONS'}
        if req.method=='OPTIONS':return route.fulfill(status=204,headers=headers)
        body=req.post_data_json;requests.append(body)
        qs=[{'question':f'Synthetic question {i+1}', 'options':['GET','POST','PATCH','Other'], 'correctAnswer':0,'explanation':'Fixture explanation'} for i in range(body['count'])]
        return route.fulfill(status=200,headers=headers,json={'success':True,'data':{'questions':qs,'sourceUsed':bool(body.get('context'))}})
    return route.abort()
def get(page,key):return page.evaluate('(key)=>JSON.parse(localStorage.getItem(key))',key)
def put(page,key,value):page.evaluate('([key,value])=>localStorage.setItem(key,JSON.stringify(value))',[key,value])
def raw(page,key):return page.evaluate('(key)=>localStorage.getItem(key)',key)
def go(page,path):page.goto(origin+path,wait_until='networkidle');page.wait_for_timeout(1000)
def screenshot(page,name):
    page.wait_for_timeout(750)
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+2')
    page.screenshot(path=str(OUT/(name+'.png')))
def context(browser,viewport,motion='reduce'):
    ctx=browser.new_context(viewport=viewport,reduced_motion=motion)
    ctx.route('**/*',intercept)
    ctx.add_init_script("localStorage.setItem('studybuddy_user_name','Study Fixture');")
    page=ctx.new_page();page.on('pageerror',lambda error:errors.append(str(error)))
    return ctx,page
def assert_timer_viewport(page,label):
    expect(page.get_by_role('button',name='Pause focus timer')).to_be_visible()
    page.wait_for_function("""() => {
      const nav=document.querySelector('.main-nav').getBoundingClientRect();
      const nodes=[document.querySelector('.timer-display'),document.querySelector('[aria-label="Pause focus timer"]')];
      return nodes.every(n=>{if(!n)return false;const r=n.getBoundingClientRect();return r.top>=nav.bottom-1&&r.bottom<=innerHeight+1&&r.left>=0&&r.right<=innerWidth+1;});
    }""",timeout=5000)
    bounds=page.evaluate("""() => ({scrollY,viewport:[innerWidth,innerHeight],timer:document.querySelector('.timer-display').getBoundingClientRect().toJSON(),pause:document.querySelector('[aria-label="Pause focus timer"]').getBoundingClientRect().toJSON(),focus:document.activeElement?.tagName})""")
    assert bounds['focus']=='H2',bounds
    print(label,bounds)
def start_generic(page):
    go(page,'/quiz')
    page.locator('#topic').fill('Fixture')
    for _ in range(2):page.get_by_role('button',name='Fewer questions').click()
    page.get_by_role('button',name='Generate Quiz').click()
    expect(page.get_by_text('Synthetic question 1',exact=True)).to_be_visible()
def answer(page,choice='A GET'):
    page.get_by_role('button',name=choice).click()


with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.environ.get('CHROME_BIN','/usr/bin/chromium'),args=['--no-sandbox','--disable-dev-shm-usage','--disable-background-networking'])
    key='studybuddy_focus_draft_v1';history='focusSessions'
    ctx,page=context(browser,{'width':1280,'height':713})
    go(page,'/focus')
    page.locator('#topic').fill('Synthetic networking')
    page.locator('#duration').fill('1')
    page.get_by_role('button',name='Start Focus Session').click()
    assert_timer_viewport(page,'Desktop start')
    screenshot(page,'desktop-timer')
    running=get(page,key);assert running['status']=='running'
    page.get_by_role('button',name='Pause focus timer').click()
    paused=get(page,key);assert paused['status']=='paused'
    go(page,'/home');expect(page.get_by_role('link',name='Open focus timer')).to_be_visible()
    screenshot(page,'desktop-today-focus')
    page.get_by_role('link',name='Open focus timer').click()
    expect(page.get_by_role('button',name='Resume focus timer')).to_be_visible()
    assert get(page,key)==paused
    # Mobile viewport with same persistent data.
    page.set_viewport_size({'width':390,'height':844})
    screenshot(page,'mobile-paused')
    page.get_by_role('button',name='Resume Session',exact=True).press('Enter')
    assert_timer_viewport(page,'Mobile keyboard resume')
    screenshot(page,'mobile-resumed')
    d=get(page,key);assert d['status']=='running'
    # Advance synthetic deadline, not system time; actual app reload recognizes expiry.
    d['deadline']=int(datetime.now(timezone.utc).timestamp()*1000)-200
    put(page,key,d);go(page,'/focus')
    expect(page.get_by_text('Great Work!')).to_be_visible()
    assert get(page,key)['status']=='completed' and raw(page,history) is None
    page.get_by_role('textbox',name='Studied subtopic').fill('HTTP semantics')
    page.get_by_role('button',name='Add subtopic').click()
    assert get(page,key)['selectedSubtopics']==['HTTP semantics']
    go(page,'/focus');expect(page.get_by_text('HTTP semantics',exact=True)).to_be_visible()
    screenshot(page,'mobile-completion')
    page.get_by_role('button',name='Save & Exit').click()
    expect(page).to_have_url(re.compile('/progress$'))
    record=get(page,history);assert len(record)==1 and record[0]['subtopics']==['HTTP semantics'] and record[0]['duration']==1
    assert raw(page,key) is None
    go(page,'/home');screenshot(page,'mobile-today-completed')
    # Malformed timer must block overwrite; explicit discard recovers.
    page.evaluate("(k)=>localStorage.setItem(k,'{bad')",key);go(page,'/focus')
    expect(page.get_by_role('button',name='Start Focus Session')).to_be_disabled()
    assert raw(page,key)=='{bad'
    page.once('dialog',lambda d:d.accept())
    page.get_by_role('button',name='Discard unreadable timer').click()
    assert raw(page,key) is None and get(page,history)==record
    # Recover completion with malformed history and preserve data until repair.
    put(page,key,{**d,'status':'completed','remainingMs':0,'deadline':None,'finishedAt':d['deadline'],'id':'second'})
    page.evaluate("(k)=>localStorage.setItem(k,'{bad')",history);go(page,'/focus')
    page.get_by_role('button',name='Save & Exit').click()
    expect(page.get_by_role('alert')).to_be_visible()
    assert raw(page,history)=='{bad' and get(page,key)['status']=='completed'
    put(page,history,record);page.get_by_role('button',name='Save & Exit').click()
    expect(page).to_have_url(re.compile('/progress$'));assert len(get(page,history))==2
    # Exercise the non-reduced-motion Lenis branch as well.
    ctx2,page2=context(browser,{'width':1280,'height':713},motion='no-preference')
    go(page2,'/focus');page2.locator('#topic').fill('Smooth scroll fixture')
    page2.locator('#duration').fill('1')
    page2.get_by_role('button',name='Start Focus Session').click()
    assert_timer_viewport(page2,'Desktop smooth-scroll start')
    screenshot(page2,'desktop-smooth-scroll-start')
    ctx2.close()
    assert not errors,errors;assert not requests,requests
    print('PASS: desktop timer, paused reload/Today, mobile keyboard resume, elapsed completion after reload, subtopics persistence, explicit logging once, malformed timer/history recovery; no API calls.')
    browser.close()
server.shutdown()
