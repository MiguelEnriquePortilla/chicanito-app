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
                  constructor(...a) { super(...(a.length ? a : ['2027-01-01T18:00:00Z'])); }
                  static now() { return D.parse('2027-01-01T18:00:00Z'); }
                };}""")
                page.set_default_timeout(6500)
                page.goto(f'http://127.0.0.1:{server.server_port}')
                page.locator('#splash').wait_for(state='detached')
                featured = page.locator('#featured-cruji-biscuit')
                regular = page.locator('#menu-crujientes #feed-cruji-biscuit')
                expect(page.locator('#christmas-banner')).to_have_count(0)
                expect(page.locator('[data-id="relleno-navideno"]')).to_have_count(0)
                expect(featured).to_be_in_viewport(timeout=2500)
                expect(featured).to_contain_text('Cruji Biscuit')
                expect(featured).to_contain_text('$69')
                expect(regular).to_contain_text('$69')
                page.wait_for_function("document.querySelector('#featured-cruji-biscuit img').naturalWidth > 0")
                featured.get_by_role('button', name='Agregar Cruji Biscuit').click()
                expect(regular.locator('.heart-count')).to_have_text('1')
                regular.get_by_role('button', name='Quitar una unidad de Cruji Biscuit').click()
                expect(featured.locator('.heart-count')).to_have_text('0')
                featured.get_by_role('button', name='Agregar Cruji Biscuit').click()
                page.reload()
                expect(featured.locator('.heart-count')).to_have_text('1')
                page.locator('#open-cart-btn').click()
                expect(page.locator('#cart-subtotal')).to_have_text('$69')
                page.locator('#checkout-btn').click()
                page.wait_for_url('**/checkout.html')
                expect(page.locator('#order-summary')).to_contain_text('Cruji Biscuit')
                page.locator('#nombre').fill('Prueba local Biscuit')
                page.locator('#telefono').fill('5555555555')
                page.locator('#opt-recoger').click()
                page.locator('#confirm-btn').click()
                page.wait_for_url('**/confirmacion.html')
                expect(page.locator('#summary-total')).to_have_text('$69')
                message = parse_qs(urlparse(page.locator('#send-whatsapp-btn').get_attribute('href')).query)['text'][0]
                assert '1x Cruji Biscuit ($69 c/u)' in message
                assert saved and saved[0]['total'] == 69
                assert len(saved[0]['cart']) == 1 and saved[0]['cart'][0]['refId'] == 'cruji-biscuit'
                assert not errors, errors
                assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
                page.context.close()
                print(f'PASS {width}px: inicio, catálogo, carrito, checkout y mensaje; no se envió el pedido.')
    finally:
        server.shutdown()
