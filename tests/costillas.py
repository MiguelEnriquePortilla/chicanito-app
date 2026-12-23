from playwright.sync_api import sync_playwright
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from threading import Thread
import sys
from urllib.parse import urlsplit
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args): pass
server=ThreadingHTTPServer(('127.0.0.1',0),Quiet)
Thread(target=server.serve_forever,daemon=True).start()
base=sys.argv[1] if len(sys.argv)>1 else 'http://127.0.0.1:'+str(server.server_port)
with sync_playwright() as pw:
 b=pw.chromium.launch(channel='chrome',headless=True)
 for width in [390,1280]:
  p=b.new_page(viewport={'width':width,'height':850},reduced_motion='reduce')
  p.set_default_timeout(4800)
  p.route('**/*',lambda r:r.continue_() if r.request.method=='GET' and r.request.url.startswith(base+'/') and '/api/' not in r.request.url else r.abort())
  p.on('pageerror',lambda e: print('JS error',e))
  for name,price,old in [('cuarto',249,129),('medio',349,249),('kilo',549,459)]:
   p.goto(base+'/',wait_until='domcontentloaded')
   print(base,width,name,p.title(),flush=True)
   id='paquete-8-'+name
   card=p.locator('#feed-'+id)
   assert card.locator('.catalog-price').inner_text()=='$'+str(price)
   card.locator('button.heart-btn').click()
   assert card.locator('img').evaluate("async e=>{e.loading='eager';await e.decode();return e.naturalWidth}")==480
   assert p.locator('.variant-group').count()==1
   p.locator('[data-group=adobo] [data-value=BBQ]').click()
   p.locator('#modal-add-btn').click()
   assert p.locator('#order-subtotal').inner_text()=='$'+str(price)
   p.locator('[data-id=comp-arroz] .add-btn').click()
   p.locator('#review-order-btn').click()
   p.locator('.qty-btn[data-delta="1"]').first.click()
   total=price*2+20
   assert p.locator('#cart-subtotal').inner_text()=='$'+str(total)
   p.goto(base+'/checkout.html',wait_until='domcontentloaded')
   assert p.locator('#summary-subtotal').inner_text()=='$'+str(total)
   assert p.locator('#summary-total').inner_text().startswith('$'+str(total))
   detail='Espagueti y nopales · Adobo: BBQ'
   assert detail in p.locator('#order-summary').inner_text()
   msg=p.evaluate("()=>buildOrderMessage({cart,cliente:{},metodoEntrega:'recoger',subtotal,envio:0,total})")
   assert detail in msg and '*Total:* $'+str(total) in msg and 'Arroz' in msg and '$20 c/u' in msg
   p.evaluate("""old=>{const items=getCart();items[0].precioUnitario=old;items[0].detalleVariantes='Complemento 1: Arroz';saveCart(items)}""",old)
   p.reload(wait_until='domcontentloaded')
   p.wait_for_url(base+'/index.html')
   assert p.evaluate('getCart().map(i=>i.refId)')==['comp-arroz']
   p.evaluate('localStorage.clear()')
   print('PASS',total,flush=True)
  p.close()
 b.close()
