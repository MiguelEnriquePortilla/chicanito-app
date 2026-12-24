"""Prueba de interfaz con respuestas locales. Sin pedidos ni tráfico reales."""
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright, expect

root = Path(__file__).resolve().parents[1]
with sync_playwright() as pw:
    browser = pw.chromium.launch(channel="chrome")
    for width in (390, 1280):
        page = browser.new_page(viewport={"width":width, "height":820})
        state = ["pendiente"]
        def respond(route):
            path = urlsplit(route.request.url).path
            if path == "/api/actualizar-pedido":
                new = route.request.post_data_json["estado"]
                if new == "pendiente":
                    return route.fulfill(json={"updated":False})
                state[0] = new
                return route.fulfill(json={"updated":True})
            if path == "/api/pedidos":
                status = state[0]
                summary = dict(ventas=249 if status=="entregado" else 0,
                               entregados=int(status=="entregado"),
                               pendientes=int(status=="pendiente"),
                               cancelados=int(status=="cancelado"))
                return route.fulfill(json={"resumen":summary,"pedidos":[dict(
                    creado_en="2026-12-23T18:00:00Z", id=1, estado=status, total=249)]})
            if path in ("/dashboard.html","/js/dashboard.js","/styles.css"):
                return route.fulfill(path=root/path[1:])
            route.abort()
        page.route("**/*",respond)
        page.goto("https://test.invalid/dashboard.html")
        def check(values):
            expect(page.locator(".dash-summary-value")).to_have_text(values)
            expect(page.locator("#dash-summary")).to_be_visible()
        sel = page.locator(".dash-estado")
        check(["0","$0","1","0"])
        sel.select_option("entregado")
        check(["1","$249","0","0"])
        sel.select_option("cancelado")
        check(["0","$0","0","1"])
        sel.select_option("pendiente")
        expect(sel).to_have_value("cancelado")
        expect(page.locator("#dash-summary")).to_be_hidden()
        print(width,"OK")
        page.close()
    browser.close()
