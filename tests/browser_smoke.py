"""Exercise the payment ledger at a project subpath in Chromium."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import os
import shutil
import tempfile
import threading
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def main():
    screenshots = ROOT / "browser-checks"
    screenshots.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory() as temporary:
        shutil.copytree(ROOT / "dist", Path(temporary) / "example-tool")
        server = ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=temporary))
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            with sync_playwright() as p:
                browser = p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'))
                page = browser.new_page(viewport={"width": 1280, "height": 1000})
                errors = []
                page.on("pageerror", lambda error: errors.append(str(error)))
                base = f"http://127.0.0.1:{server.server_port}/example-tool/"
                page.set_viewport_size({"width": 320, "height": 640})
                page.goto(base)
                page.wait_for_selector("#pile-small")
                assert "57" in page.inner_text("#pile-small")
                assert "166,450" in page.inner_text("#pile-large")
                assert "Accounts payable" in page.inner_text("#pile-small")
                assert "Old Age Security" in page.inner_text("#pile-large")
                assert page.locator(".pile-total").count() == 0
                assert page.locator("#pile-next").bounding_box()["y"] < 500
                assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
                page.click("#pile-large")
                assert "other pile" in page.inner_text("#pile-verdict")
                assert page.url == base + "#piles=july&view=answer"
                page.reload()
                page.wait_for_selector(".pile-total")
                assert page.locator(".pile-total").all_text_contents() == ["$248,138,418.14", "$158,706,329.97"]
                assert page.locator(".pile-avg").all_text_contents() == ["$4,353,305.58 avg.", "$953.48 avg."]
                assert "$89,432,088.17" in page.inner_text("#pile-verdict")
                assert page.locator("#pile-months [aria-pressed=true]").inner_text().startswith("Jul")
                page.locator("#pile-months button").nth(8).click()
                assert page.input_value("#pile-month") == "2026-09"
                assert "Old Age Security" in page.inner_text("#pile-verdict")
                page.select_option("#pile-month", "2026-07")
                page.click("#pile-replay")
                assert page.url == base + "#piles=july&view=play"
                page.reload()
                page.locator("#pile-small").press("Enter")
                assert "Correct!" in page.inner_text("#pile-verdict")
                page.click("#pile-next")
                assert page.input_value("#pile-pair") == "pensions"
                assert page.input_value("#pile-month") == "2026-06"
                assert page.locator(".pile-total").count() == 0
                page.select_option("#pile-pair", "insurance")
                page.select_option("#pile-month", "2020-04")
                page.click("#pile-small")
                assert page.url == base + "#piles=2020-04&pair=insurance&view=answer"
                assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
                page.click("#pile-open")
                page.wait_for_selector("#results:visible")
                assert not page.is_visible("#piles")
                assert page.input_value("#period") == "2020-04"
                assert page.input_value("#first") == "014-4910000000"
                assert page.input_value("#second") == "122-4332300000"
                assert page.input_value("#measure") == "amount"
                page.set_viewport_size({"width": 1280, "height": 1000})
                page.goto(f"http://127.0.0.1:{server.server_port}/example-tool/?period=2026-10")
                page.wait_for_selector("#results:visible")
                assert "172,555" in page.locator(".card").first.inner_text()
                assert page.locator('#slip-value').inner_text() == '172,555'
                page.click('#earlier')
                page.wait_for_function("document.querySelector('#slip-date').dateTime === '2026-09'")
                assert page.input_value('#compare-month') == '2026-09'
                page.click('#later')
                page.wait_for_function("document.querySelector('#slip-date').dateTime === '2026-10'")
                page.click('#slip-open')
                assert page.locator('#compare').evaluate('e => e === document.activeElement')
                assert page.locator('#leaders li').count()==10
                assert '172,555' in page.locator('#leaders li').first.inner_text()
                page.select_option('#limit','20')
                assert page.locator('#leaders li').count()==20
                page.select_option('#order','low')
                assert page.locator('#leaders strong').first.inner_text()=='0'
                page.select_option('#order','high')
                page.fill('#query','pension')
                page.reload()
                page.wait_for_selector('#leaders li')
                assert page.input_value('#query')=='pension'
                assert 'Canada Pension Plan' in page.locator('#leaders li').first.inner_text()
                page.locator('.program').first.click()
                assert 'Canada Pension Plan' in page.locator('.card').first.inner_text()
                page.fill('#query','not-a-program')
                assert page.locator('#rank-download').is_disabled()
                assert not page.locator('#slip-open').is_visible()
                page.select_option('#minimum', '1000')
                page.click('#clear-filters')
                assert not page.input_value('#query')
                assert page.input_value('#minimum') == '0'
                assert page.locator('#slip-open').is_visible()
                page.locator('.program').first.click()
                page.locator('.against').nth(1).click()
                with page.expect_download() as report:
                    page.click('#rank-download')
                assert len(report.value.path().read_text().splitlines())==21
                page.select_option("#compare-measure", "share")
                assert page.input_value('#measure') == 'share'
                assert page.locator('#inspect-values strong').first.inner_text() == '2.28%'
                page.locator('#inspect').press('ArrowLeft')
                assert page.locator('#inspect-month').inner_text() == 'September 2026'
                assert page.input_value('#period') == '2026-10'
                page.locator('#chart svg').click(position={'x': 4, 'y': 40})
                assert page.input_value('#inspect') == '0'
                assert page.input_value('#compare-month') == '2026-10'
                page.wait_for_function("document.querySelector('.big').textContent === '2.28%'")
                page.select_option("#second", "")
                page.wait_for_function("document.querySelectorAll('.card').length === 1")
                page.locator("summary").click()
                assert page.locator("#rows tr").count() == 24
                with page.expect_download() as download:
                    page.click("#download")
                assert download.value.suggested_filename.endswith("2026-10.csv")
                page.screenshot(path=str(screenshots / "desktop.png"))
                page.set_viewport_size({"width": 390, "height": 844})
                assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
                page.wait_for_function("document.querySelector('#chart svg').viewBox.baseVal.width <= 390")
                page.screenshot(path=str(screenshots / "mobile.png"))
                page.select_option('#measure','amount')
                page.select_option('#minimum','1000')
                page.select_option('#limit','all')
                assert page.locator('#leaders li').count()>20
                assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
                page.select_option('#compare-month','2018-04')
                assert page.input_value('#period') == '2018-04'
                page.wait_for_function("document.querySelector('#rank-summary').textContent.includes('April 2018')")
                assert page.locator('#earlier').is_disabled()
                assert page.locator('#inspect').is_disabled()
                page.click('#latest')
                page.wait_for_function("document.querySelector('#inspect').max === '23'")
                assert page.locator('#later').is_disabled()
                assert not page.locator('#inspect').is_disabled()
                assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
                page.click('.postJump')
                page.select_option('#mail-year','2025-2026')
                page.wait_for_function("document.querySelector('#mail-totals').textContent.includes('415,496')")
                page.click('#mail-presets button[value="4332300000"]')
                assert '105,433' in page.inner_text('#mail-totals')
                page.select_option('#mail-unit','1')
                assert page.input_value('#mail-product')=='4332300000'
                page.click('#mail-presets button[value="all"]')
                assert '$2,376,317,595.35' in page.inner_text('#mail-totals')
                page.locator('#mail-months button').last.click()
                assert 'Mar 2026' in page.inner_text('#mail-month')
                assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
                page.reload()
                page.wait_for_selector('#mail-rows tr')
                assert 'Mar 2026' in page.inner_text('#mail-month')
                page.select_option('#mail-scope','foreign')
                page.wait_for_function("document.querySelector('#mail-period').textContent.startsWith('Foreign')")
                assert page.locator('#mail-months button').count()==12
                page.set_viewport_size({"width": 1280, "height": 820})
                with page.expect_download() as download:
                    page.click('#mail-save')
                assert len(download.value.path().read_text().splitlines())==1033
                plain=browser.new_page(java_script_enabled=False,viewport={'width':320,'height':720})
                plain.goto(f'http://127.0.0.1:{server.server_port}/example-tool/rankings/')
                assert plain.locator('tbody tr').count()==80
                assert plain.evaluate('document.documentElement.scrollWidth <= innerWidth')
                assert not errors, errors
                browser.close()
            print("Browser checks passed: published OAS row, comparison, share, export and mobile layout")
        finally:
            server.shutdown()


if __name__ == "__main__":
    main()
