"""Verify the document reading-order chooser; no media playback."""
import re, subprocess, shutil
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
before=subprocess.check_output(["git","show","bcdb70f5c8bf8850fa6ba8268b1d45c94567c5b6:index.html"]).decode()
after=Path("index.html").read_bytes().decode()
for name in ("end","ip"):
    pattern=r'<template[^>]*id="tpl-'+name+r'"[^>]*>.*?</template>'
    a=re.search(pattern,before,re.S); b=re.search(pattern,after,re.S)
    assert a and b and a.group()==b.group(),name
print("Both document templates byte-identical",flush=True)
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=shutil.which("google-chrome") or shutil.which("chromium"),args=["--no-sandbox"])
    for width in (1366,390,320):
        ctx=browser.new_context(viewport={"width":width,"height":844},reduced_motion="reduce")
        page=ctx.new_page()
        page.route("**/*",lambda route:route.continue_() if route.request.url.startswith("http://127.0.0.1:8765/") and route.request.resource_type!="media" else route.abort())
        page.goto("http://127.0.0.1:8765/#full-inplace",wait_until="domcontentloaded")
        page.evaluate("document.querySelector('#document-tour-auto[open] .document-tour-auto-skip')?.click()")
        trigger=page.locator(".vw-order-trigger")
        modal=page.locator("#vw-order-dialog")
        expect(trigger).to_be_visible()
        assert trigger.evaluate("e=>!!e.closest('.vw-bar .vw-row2')")
        assert trigger.evaluate("e=>{let b=e.getBoundingClientRect(),n=document.querySelector('.vw-tabs').getBoundingClientRect();return b.top>=n.bottom-1&&b.right<=innerWidth&&b.left>=0}")
        expect(modal.locator('.vw-order-art')).to_have_count(2)
        expect(page.locator(".vw-meta")).to_be_hidden()
        expect(modal).not_to_be_visible()
        expect(page.locator("#pages")).to_have_attribute("data-order","ip")
        trigger.click()
        expect(modal).to_be_visible()
        expect(trigger).to_have_attribute("aria-expanded","true")
        expect(modal.locator('[data-o="ip"]')).to_have_attribute("aria-pressed","true")
        boxes=modal.locator(".vw-order-choice").evaluate_all("els=>els.map(e=>{let b=e.getBoundingClientRect();return {x:b.x,y:b.y,w:b.width,r:b.right}})")
        assert len(boxes)==2 and abs(boxes[0]["w"]-boxes[1]["w"])<2 and boxes[0]["y"]==boxes[1]["y"],boxes
        assert all(x["x"]>=0 and x["r"]<=width for x in boxes),boxes
        Path("reading-mode-evidence").mkdir(exist_ok=True)
        page.screenshot(path=f"reading-mode-evidence/open-{width}.png")
        modal.locator('[data-o="end"]').click()
        expect(modal).not_to_be_visible()
        expect(page.locator("#pages")).to_have_attribute("data-order","end")
        assert page.evaluate("localStorage.getItem('vw-order')")=="end"
        trigger.click()
        expect(modal.locator('[data-o="end"]')).to_have_attribute("aria-pressed","true")
        modal.locator('[data-o="ip"]').click()
        expect(page.locator("#pages")).to_have_attribute("data-order","ip")
        expect(modal).not_to_be_visible()
        trigger.click()
        page.keyboard.press("Escape")
        expect(modal).not_to_be_visible()
        expect(trigger).to_have_attribute("aria-expanded","false")
        page.reload(wait_until="domcontentloaded")
        expect(page.locator("#pages")).to_have_attribute("data-order","ip")
        page.screenshot(path=f"reading-mode-evidence/closed-{width}.png")
        print(f"PASS {width}: two equal choices, selected order, switches, persisted preference, Escape, old summary hidden",flush=True)
        ctx.close()
    browser.close()
