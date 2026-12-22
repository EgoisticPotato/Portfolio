from pathlib import Path
from playwright.sync_api import sync_playwright
import subprocess, time, atexit

ROOT = Path(__file__).resolve().parents[1]
SERVER = subprocess.Popen(['python3','-m','http.server','8765','--bind','127.0.0.1'], cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
atexit.register(SERVER.terminate)
time.sleep(0.8)
URL = 'http://127.0.0.1:8765/'

with sync_playwright() as p:
    browser = p.chromium.launch(headless=True, executable_path='/usr/bin/chromium', args=['--no-sandbox'])
    page = browser.new_page(viewport={'width': 1440, 'height': 1000}, device_scale_factor=1)
    errors = []
    page.on('pageerror', lambda exc: errors.append(str(exc)))
    page.goto(URL, wait_until='domcontentloaded')
    assert page.title() == 'Mehul Dinesh — The Field'
    assert page.locator('.achievement-choice').count() == 7
    assert page.locator('#detail-title').inner_text() == 'Code-O-Bingo'
    page.locator('[data-id="quiz"]').click()
    assert page.locator('#detail-title').inner_text() == 'Quiz Quest'
    assert page.locator('#detail-recognition').inner_text() == '2ND PLACE'
    page.locator('#rotate-left').click()
    assert 'rotateY' in page.locator('#artefact').get_attribute('style')
    assert page.locator('#auto-rotate').get_attribute('aria-pressed') == 'true'
    page.locator('#auto-rotate').click()
    assert page.locator('#auto-rotate').get_attribute('aria-pressed') == 'false'
    page.locator('#auto-rotate').click()
    assert page.locator('#auto-rotate').get_attribute('aria-pressed') == 'true'
    page.locator('#reset-object').click()
    assert page.locator('#detail-title').inner_text() == 'Quiz Quest'
    page.locator('[data-id="axios"]').click()
    assert page.locator('#detail-recognition').inner_text() == 'PARTICIPATION'
    assert page.locator('#detail-title').inner_text() == 'AXIOS 2024'
    # Keyboard selection path
    page.locator('[data-id="code"]').focus()
    page.keyboard.press('ArrowDown')
    assert page.locator('#detail-title').inner_text() == 'Quiz Quest'
    # Mobile navigation and layout
    mobile = browser.new_page(viewport={'width': 390, 'height': 844}, device_scale_factor=1)
    mobile.goto(URL, wait_until='domcontentloaded')
    mobile.locator('.menu-toggle').click()
    assert mobile.locator('.desktop-nav').evaluate("el => getComputedStyle(el).display") == 'flex'
    mobile.locator('.desktop-nav a[href="#achievements"]').click()
    assert mobile.locator('.desktop-nav').evaluate("el => el.classList.contains('open')") is False
    mobile.locator('[data-id="hack"]').click()
    assert mobile.locator('#detail-title').inner_text() == "PSG HackSphere '25"
    assert not errors, errors
    browser.close()
print('PASS: desktop interactions, seven artefacts, keyboard selection, mobile navigation, no page errors')
