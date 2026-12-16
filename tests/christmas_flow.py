from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from os import environ
from pathlib import Path
from threading import Thread
from urllib.parse import parse_qs, urlparse

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

with ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(ROOT))) as server:
    Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(executable_path=environ.get('CHROMIUM_EXECUTABLE') or None)
            for width in (390, 1280):
                page = browser.new_page(viewport={'width': width, 'height': 844}, reduced_motion='reduce')
                saved, errors = [], []
                page.on('pageerror', lambda error: errors.append(str(error)))
                def capture(route):
                    saved.append(route.request.post_data_json)
                    route.fulfill(json={'saved': True})
                page.route('**/*', lambda route: route.continue_() if urlparse(route.request.url).hostname == '127.0.0.1' else route.abort())
                page.route('**/api/crear-pedido', capture)
                page.add_init_script("""{const D = Date; window.Date = class extends D {
                  constructor(...a) { super(...(a.length ? a : ['2026-12-01T18:00:00Z'])); }
                  static now() { return D.parse('2026-12-01T18:00:00Z'); }
                };}""")
                page.set_default_timeout(6500)
                page.goto(f'http://127.0.0.1:{server.server_port}')
                page.locator('#splash').wait_for(state='detached')
                featured = page.locator('#featured-cruji-biscuit')
                regular = page.locator('#menu-crujientes #feed-cruji-biscuit')
                banner = page.locator('#christmas-banner')
                expect(banner).to_contain_text('Paquete Navideño')
                page.wait_for_function("document.querySelector('#christmas-banner img').naturalWidth > 0")
                banner.get_by_role('button', name='Agregar al pedido · $549').click()
                expect(page.locator('#cart-subtotal')).to_have_text('$549')
                expect(page.locator('#cart-items')).to_contain_text('½ kg de ensalada rusa')
                assert page.evaluate("applyPromotion(getCart(),new Date('2027-01-01T06:00:00Z')).length") == 0
                page.reload()
                page.locator('#open-cart-btn').click()
                expect(page.locator('#cart-subtotal')).to_have_text('$549')
                page.get_by_role('button', name='Quitar', exact=True).click()
                page.locator('#close-cart-btn').click()
                page.locator('.tab-btn[data-cat="complementos"]').click()
                extra = page.locator('[data-id="relleno-navideno"]')
                expect(extra).to_contain_text('250 g · $70')
                extra.get_by_role('button', name='Agregar', exact=True).click()
                page.locator('#open-cart-btn').click()
                expect(page.locator('#cart-subtotal')).to_have_text('$70')
                page.get_by_role('button', name='Quitar', exact=True).click()
                page.locator('#close-cart-btn').click()
                expect(featured).to_be_visible()
                expect(featured).to_contain_text('Cruji Biscuit')
                expect(featured).to_contain_text('$69')
                expect(regular).to_contain_text('$69')
                page.wait_for_function("document.querySelector('#featured-cruji-biscuit img').naturalWidth > 0")
                featured.get_by_role('button', name='Agregar Cruji Biscuit').click()
                page.locator('#modal-add-btn').click()
                expect(regular.locator('.heart-count')).to_have_text('1')
                regular.get_by_role('button', name='Quitar una unidad de Cruji Biscuit').click()
                expect(featured.locator('.heart-count')).to_have_text('0')
                featured.get_by_role('button', name='Agregar Cruji Biscuit').click()
                page.locator('#christmas-extra').check()
                expect(page.locator('#modal-item-price')).to_have_text('$139')
                page.locator('#modal-add-btn').click()
                page.reload()
                expect(featured.locator('.heart-count')).to_have_text('1')
                page.locator('#open-cart-btn').click()
                expect(page.locator('#cart-subtotal')).to_have_text('$139')
                page.locator('#checkout-btn').click()
                page.wait_for_url('**/checkout.html')
                expect(page.locator('#order-summary')).to_contain_text('Cruji Biscuit')
                page.locator('#nombre').fill('Prueba local Biscuit')
                page.locator('#telefono').fill('5555555555')
                page.locator('#opt-recoger').click()
                page.locator('#confirm-btn').click()
                page.wait_for_url('**/confirmacion.html')
                expect(page.locator('#summary-total')).to_have_text('$139')
                message = parse_qs(urlparse(page.locator('#send-whatsapp-btn').get_attribute('href')).query)['text'][0]
                assert '1x Cruji Biscuit ($69 c/u)' in message
                assert saved and saved[0]['total'] == 139
                assert '1x Relleno Navideño ($70 c/u)' in message and '250 g' in message
                assert [item['refId'] for item in saved[0]['cart']] == ['cruji-biscuit', 'relleno-navideno']
                assert page.evaluate("isChristmasSeason(new Date('2027-01-01T05:59:59Z'))")
                assert not page.evaluate("isChristmasSeason(new Date('2027-01-01T06:00:00Z'))")
                assert not errors, errors
                assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
                page.context.close()
                print(f'PASS {width}px: inicio, catálogo, carrito, checkout y mensaje; no se envió el pedido.')
    finally:
        server.shutdown()
