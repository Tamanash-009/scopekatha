"""Exact requested synthetic workflow, separate local test from general browser suite."""
import os, json, threading, functools, http.server, pathlib
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path(__file__).resolve().parents[1]
BINARY=os.environ.get('CHROMIUM_BIN','/workspace/shared/mlqa-chromium-158/chromium')
count=0
def check(ok,msg):
 global count
 assert ok,msg
 count+=1; print(f'PASS {count:02d} {msg}',flush=True)
class Handler(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a): pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Handler,directory=str(ROOT/'dist')))
threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/'
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch(executable_path=BINARY,args=['--no-sandbox','--disable-dev-shm-usage','--disable-gpu','--no-zygote'])
  ctx=browser.new_context(viewport={'width':1280,'height':900},accept_downloads=True)
  p=ctx.new_page();p.goto(url,wait_until='networkidle');p.get_by_role('button',name='Done',exact=True).click()
  p.locator('#newProject').click()
  p.locator('#label').fill('Fictional exact acceptance check')
  p.locator('#dialogSubmit').click()
  for k,v in {'title':'Fictional 12k website','goal':'Synthetic brief','deliverables':'Build basic site','acceptance':'Client reviews pages','fee':'12000','advance':'70','advanceDue':'2027-01-05','finalDue':'2027-01-15'}.items():
   p.locator('#'+k).fill(v)
  p.get_by_role('button',name='Save baseline draft').click()
  p.get_by_role('button',name='Record baseline approval').click()
  p.locator('#reference').fill('Synthetic baseline approval');p.locator('input[name=confirmed]').check();p.locator('#dialogSubmit').click()
  def nav(tab):p.locator(f'nav [data-tab="{tab}"]').click()
  def active():
   return p.evaluate("()=>{let s=JSON.parse(localStorage.getItem('scopekatha.workspace.v1'));return s.projects.find(x=>x.id===s.active)}")
  nav('ledger')
  check(p.get_by_text('₹12,000',exact=True).count()==2,'baseline total and outstanding ₹12,000')
  check(p.get_by_text('Original scope · Advance',exact=True).is_visible(),'original advance allocated')
  p.get_by_role('button',name='Record verified receipt').click()
  for k,v in {'amount':'8400','received':'2027-01-05','evidence':'Synthetic checked existing receipt'}.items():p.locator('#'+k).fill(v)
  p.locator('input[name=confirmed]').check();p.locator('#dialogSubmit').click()
  original=active()
  check(original['receipts'][0]['amount']==840000 and p.get_by_text('₹3,600',exact=True).count()==1,'₹8,400 manual receipt and ₹3,600 balance')
  def add(title):
   nav('changes');p.get_by_role('button',name='New change request').first.click()
   for k,v in {'title':title,'details':'Additional info page; +2 working days (manual dates).','acceptance':'Review page','fee':'2000','advanceDue':'2027-01-18','finalDue':'2027-01-19'}.items():p.locator('#'+k).fill(v)
   p.locator('#dialogSubmit').click()
  def preserved():
   v=active()
   return v['base']==original['base'] and v['receipts']==original['receipts']
  def doc():
   nav('share');p.locator('#shareForm input[name=confirmed]').check()
   with p.expect_download() as d:p.get_by_role('button',name='Download client brief (.html)').click()
   return pathlib.Path(d.value.path()).read_text()
  add('Declined scope candidate')
  check(preserved(),'pending +₹2,000/+2 working days preserves baseline and receipt object')
  nav('ledger');check(p.get_by_text('₹3,600',exact=True).count()==1 and p.get_by_text('₹12,000',exact=True).count()==1,'pending fee excluded from ledger')
  html=doc()
  check('Declined scope candidate' not in html and '2027-01-19' not in html,'pending addition and due date excluded from exported brief')
  nav('changes');p.get_by_role('button',name='Decline',exact=True).click()
  p.locator('input[name=confirmed]').check();p.locator('#dialogSubmit').click()
  check(preserved() and active()['changes'][0]['status']=='declined','declined record retained without touching original')
  nav('ledger');check(p.get_by_text('₹3,600',exact=True).count()==1 and p.get_by_text('₹12,000',exact=True).count()==1,'declined fee excluded from ledger')
  html=doc()
  check('Declined scope candidate' not in html and '2027-01-19' not in html,'declined addition and due date excluded from exported brief')
  add('Approved replacement')
  check(preserved(),'replacement pending does not alter original records')
  p.get_by_role('button',name='Approve addition',exact=True).click()
  p.locator('#reference').fill('Synthetic approved additional dates and fee');p.locator('input[name=confirmed]').check();p.locator('#dialogSubmit').click()
  check(preserved() and active()['changes'][1]['status']=='approved','approval creates separate record, original baseline and receipt identical')
  nav('ledger')
  check(p.get_by_text('₹14,000',exact=True).count()==1 and p.get_by_text('₹5,600',exact=True).count()==1 and p.get_by_text('₹8,400',exact=True).count()==1,'approved totals ₹14,000 / ₹8,400 received / ₹5,600 outstanding')
  check(p.get_by_text('Approved replacement · Advance',exact=True).is_visible() and p.get_by_text('Approved replacement · Final',exact=True).is_visible(),'approved addition has separate advance and final')
  check('₹1,400' in p.locator('article.panel').first.inner_text() and '₹600' in p.locator('article.panel').first.inner_text(),'independent approved milestone ₹1,400 and ₹600')
  check(p.locator('article.panel').first.get_by_text('2027-01-19',exact=False).count()==1 and p.locator('article.panel').first.get_by_text('2027-01-15',exact=False).count()==1,'original final date remains and separate change due date appears')
  p.screenshot(path=str(ROOT/'docs/exact-case-ledger.png'),full_page=True)
  add('Pending candidate not exported')
  html=doc()
  check('Approved replacement' in html and '+2 working days' in html and '2027-01-19' in html,'approved addition and separate manual schedule documented')
  check('Declined scope candidate' not in html and 'Pending candidate not exported' not in html,'declined and pending additions absent from client document')
  check('Synthetic checked existing receipt' not in html and 'Synthetic approved additional dates and fee' not in html,'private verification references excluded from client document')
  check(preserved(),'original baseline and receipt byte-equivalent after every transition')
  p.screenshot(path=str(ROOT/'docs/exact-case-approved.png'),full_page=True)
  browser.close()
 print(f'PASS: {count} exact-case Chromium checks')
finally:
 server.shutdown()
