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
def context(browser,viewport):
    ctx=browser.new_context(viewport=viewport,reduced_motion='reduce')
    ctx.route('**/*',intercept)
    ctx.add_init_script("localStorage.setItem('studybuddy_user_name','Study Fixture');")
    page=ctx.new_page();page.on('pageerror',lambda error:errors.append(str(error)))
    return ctx,page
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
    ctx,page=context(browser,{'width':1280,'height':713})
    go(page,'/home')
    now=datetime.now(timezone.utc)
    past=(now-timedelta(days=1)).isoformat();future=(now+timedelta(days=10)).isoformat()
    old_deck={'id':'existing','name':'Existing deck','description':'Existing synthetic deck','createdAt':past,'custom':'do not overwrite',
              'cards':[{'id':'due','deckId':'existing','front':'Prior due card','back':'Prior answer','nextReview':past,'interval':0,'ease':2.5,'reviews':0},
                       {'id':'future','deckId':'existing','front':'Future card','back':'Not yet due','nextReview':future,'interval':10,'ease':2.5,'reviews':2}]}
    put(page,DECKS,[old_deck]);put(page,'studybuddy_documents',[{'id':'note','name':'http.txt','type':'text/plain','size':len(NOTE),'uploadDate':now.isoformat(),'content':NOTE}])
    go(page,'/quiz?source=note')
    expect(page.locator('#study-source')).to_have_value('note')
    expect(page.locator('#topic')).to_have_value('http')
    for _ in range(2):page.get_by_role('button',name='Fewer questions').click()
    page.get_by_role('button',name='Generate Quiz').click()
    expect(page.get_by_text('Synthetic question 1',exact=True)).to_be_visible()
    assert len(requests)==1 and requests[0]['context']==NOTE
    answer(page,'B POST')
    expect(page.get_by_text('Fixture explanation')).to_be_visible()
    page.get_by_role('button',name='Next Question').click()
    attempt=get(page,DRAFT);assert attempt['currentIndex']==1 and attempt['questions'][0]['userAnswer']==1 and attempt['sourceName']=='http.txt'
    screenshot(page,'desktop-active-quiz')
    go(page,'/quiz')
    expect(page.get_by_role('button',name='Resume saved quiz')).to_be_visible()
    expect(page.get_by_role('button',name='Generate Quiz')).to_be_disabled()
    screenshot(page,'desktop-resume')
    go(page,'/home')
    expect(page.get_by_role('link',name=re.compile('Resume saved quiz'))).to_be_visible()
    screenshot(page,'desktop-today-resume')
    page.get_by_role('link',name=re.compile('Resume saved quiz')).click()
    page.get_by_role('button',name='Resume saved quiz').click()
    expect(page.get_by_text('Synthetic question 2',exact=True)).to_be_visible()
    assert len(requests)==1 and get(page,DRAFT)['id']==attempt['id']
    answer(page)
    page.get_by_role('button',name='Save & exit').click()
    expect(page.get_by_role('link',name=re.compile('Resume saved quiz'))).to_be_visible()
    page.set_viewport_size({'width':390,'height':844})
    page.get_by_role('link',name=re.compile('Resume saved quiz')).click()
    expect(page.get_by_role('button',name='Resume saved quiz')).to_be_visible()
    screenshot(page,'mobile-resume')
    page.get_by_role('button',name='Resume saved quiz').click()
    expect(page.get_by_text('Fixture explanation')).to_be_visible()
    assert get(page,DRAFT)['questions'][1]['userAnswer']==0 and len(requests)==1
    page.get_by_role('button',name='Next Question').click()
    answer(page)
    page.get_by_role('button',name='Finish Quiz').click()
    expect(page.get_by_text('67%',exact=True)).to_be_visible()
    result=get(page,HISTORY);assert len(result)==1 and result[0]['correctAnswers']==2 and result[0]['id']==attempt['id']
    go(page,'/quiz')
    page.get_by_role('button',name='View saved results').click()
    expect(page.get_by_text('67%',exact=True)).to_be_visible()
    assert len(get(page,HISTORY))==1
    page.get_by_role('button',name='Save missed questions').click()
    expect(page.get_by_role('link',name='Open review deck')).to_be_visible()
    screenshot(page,'mobile-missed-review')
    decks=get(page,DECKS);assert len(decks)==2 and decks[0]==old_deck
    new=decks[1];assert len(new['cards'])==1 and new['cards'][0]['sourceName']=='http.txt' and new['cards'][0]['deckId']==new['id']
    page.get_by_role('link',name='Open review deck').click()
    expect(page.get_by_role('heading',name='Review · http')).to_be_visible()
    go(page,'/quiz')
    page.get_by_role('button',name='View saved results').click()
    page.get_by_role('button',name='Save missed questions').click()
    assert len(get(page,DECKS))==2 and len(get(page,HISTORY))==1
    go(page,'/home')
    expect(page.get_by_role('link',name=re.compile('Start due review'))).to_be_visible()
    expect(page.get_by_role('heading',name='Review 2 flashcards')).to_be_visible()
    screenshot(page,'mobile-today-due')
    page.get_by_role('link',name=re.compile('Start due review')).click()
    expect(page.get_by_text('Prior due card',exact=True)).to_be_visible()
    flip=page.get_by_role('button',name=re.compile('Reveal answer'))
    flip.focus();page.keyboard.press('Enter')
    expect(page.get_by_text('Prior answer',exact=True)).to_be_visible()
    expect(page.get_by_role('button',name=re.compile('Good'))).to_be_visible()
    screenshot(page,'mobile-recall-answer')
    page.get_by_role('button',name=re.compile('Good')).click()
    expect(page.get_by_text('Synthetic question 1',exact=True)).to_be_visible()
    page.get_by_role('button',name=re.compile('Reveal answer')).click()
    expect(page.get_by_text('GET',exact=False).first).to_be_visible()
    page.get_by_role('button',name=re.compile('Hard')).click()
    expect(page.get_by_role('heading',name='Study Session Complete!')).to_be_visible()
    reviewed=get(page,DECKS)
    assert reviewed[0]['cards'][1]==old_deck['cards'][1] and reviewed[0]['custom']=='do not overwrite'
    assert reviewed[0]['cards'][0]['reviews']==1 and reviewed[1]['cards'][0]['reviews']==1
    assert len(reviewed[0]['cards'][0]['reviewDates'])==1 and len(reviewed[1]['cards'][0]['reviewDates'])==1
    assert datetime.fromisoformat(reviewed[1]['cards'][0]['nextReview'].replace('Z','+00:00'))>now
    go(page,'/home')
    expect(page.get_by_role('heading',name='Run a focused study block')).to_be_visible()
    assert len(requests)==1
    go(page,'/progress')
    expect(page.get_by_text('Card Reviews',exact=True)).to_be_visible()
    expect(page.locator('.stat-card').filter(has_text='Card Reviews')).to_contain_text('4')
    screenshot(page,'mobile-progress')
    ctx.close()

    # Refuse a corrupt saved quiz without overwriting it; deliberate discard permits a new one.
    ctx,page=context(browser,{'width':1280,'height':713})
    go(page,'/home');page.evaluate("(key)=>localStorage.setItem(key,'{broken')",DRAFT)
    go(page,'/quiz')
    expect(page.get_by_role('alert')).to_contain_text('has not been overwritten')
    expect(page.get_by_role('button',name='Generate Quiz')).to_be_disabled()
    assert raw(page,DRAFT)=='{broken'
    page.once('dialog',lambda dialog:dialog.accept())
    page.get_by_role('button',name='Discard unreadable quiz').click()
    assert raw(page,DRAFT) is None
    page.locator('#topic').fill('Fixture')
    expect(page.get_by_role('button',name='Generate Quiz')).to_be_enabled()
    ctx.close()

    # Another tab changes the checkpoint; current tab must not overwrite it.
    ctx,page=context(browser,{'width':1280,'height':713});start_generic(page)
    other=ctx.new_page();go(other,'/home')
    changed=get(other,DRAFT);changed['elapsedMs']=123456
    put(other,DRAFT,changed);expected_raw=raw(other,DRAFT)
    page.bring_to_front();answer(page,'B POST')
    expect(page.get_by_role('alert')).to_contain_text('another tab')
    assert raw(page,DRAFT)==expected_raw
    ctx.close()

    # Completion still recoverable if existing history is malformed.
    ctx,page=context(browser,{'width':1280,'height':713});start_generic(page)
    page.evaluate("(key)=>localStorage.setItem(key,'{legacy-broken')",HISTORY)
    for i in range(3):
        answer(page);page.get_by_role('button',name='Next Question' if i<2 else 'Finish Quiz').click()
    expect(page.get_by_role('button',name='Save result again')).to_be_visible()
    assert raw(page,HISTORY)=='{legacy-broken' and get(page,DRAFT)['status']=='completed'
    expect(page.get_by_role('button',name='New Quiz')).to_be_disabled()
    go(page,'/quiz')
    page.get_by_role('button',name='View saved results').click()
    assert raw(page,HISTORY)=='{legacy-broken'
    put(page,HISTORY,[]) # Only synthetic test fixture restoration.
    page.get_by_role('button',name='Save result again').click()
    expect(page.get_by_role('button',name='New Quiz')).to_be_enabled()
    assert len(get(page,HISTORY))==1
    ctx.close()

    assert not errors,errors
    assert len(requests)==3,requests
    print('PASS: desktop/mobile quiz resume and save/exit, exact answers and source, no regeneration on reload, repeated result/deck idempotency, mixed due-only review, keyboard reveal, actual review dates, unchanged existing/future card, truthful progress, malformed draft/history recovery, cross-tab checkpoint protection. Synthetic AI requests:',len(requests))
    browser.close()
server.shutdown()
