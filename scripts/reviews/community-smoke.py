"""Run against an isolated local Next server with Python Playwright and Chromium."""
import argparse
import os

from playwright.sync_api import expect, sync_playwright


def production(page):
    page.goto("/")
    links = page.get_by_role("navigation", name="首页生活场景").locator("a")
    expect(links.filter(has_text="家电清单")).to_have_attribute("href", "/life/new-home")
    expect(links).to_have_count(8)
    dock = page.get_by_role("navigation", name="手机导航")
    expect(dock.locator("a")).to_have_text(["首页", "发现", "问答", "工具", "我的"])
    expect(dock.locator("a[aria-current]")).to_have_text("首页")
    for width in [320, 375, 390, 430, 768, 921, 1440]:
        page.set_viewport_size({"width": width, "height": 844})
        assert page.evaluate("document.body.scrollWidth <= innerWidth"), width
        assert page.locator(".pwa-dock").is_visible() == (width <= 920)
    page.set_viewport_size({"width": 390, "height": 844})
    top = dock.bounding_box()["y"]
    page.locator(".on-site-footer-bottom").scroll_into_view_if_needed()
    assert dock.bounding_box()["y"] == top
    filters = page.get_by_role("group", name="筛选发现内容")
    filters.get_by_text("工具", exact=True).click()
    expect(page.locator(".lake-cards a[href='/products']")).to_be_visible()
    filters.get_by_text("推荐", exact=True).click()
    expect(page.locator(".lake-cards a[href='/life/new-home']")).to_be_visible()
    for link in links.all():
        href = link.get_attribute("href")
        assert href.startswith("/") and not href.startswith("//")
        assert page.request.get(href).status == 200, href
    for path in ["/people/sh-xiaohe", "/community/story-hospital-six-days",
                 "/questions/question-appliance-budget"]:
        assert page.request.get(path).status == 404, path
    page.goto("/community?topic=family&story=newborn")
    page.wait_for_url("**/tools/fresh-parents#faq")
    page.goto("/community?story=model-y")
    expect(page.locator("h1")).to_contain_text("Model Y")
    page.goto("/community?story=budget")
    expect(page.locator("h1")).to_contain_text("全屋家电")
    page.get_by_text("收藏到本机", exact=True).click()
    page.reload()
    expect(page.get_by_text("取消收藏", exact=True)).to_be_visible()
    page.goto("/my")
    saved = page.locator(".my-bookmarks")
    saved.locator("summary").click()
    saved.get_by_text("取消收藏", exact=True).click()
    expect(saved.locator("details")).to_have_count(0)
    page.goto("/community")
    expect(page.locator(".story-card").get_by_text("收藏到本机", exact=True)).to_have_count(2)
    expect(page.locator(".community-demo-bar")).to_have_count(0)


def rehearsal(page):
    def switch(name):
        button = page.locator(".community-demo-actors button").filter(has_text=name)
        button.click()
        expect(button).to_have_attribute("aria-pressed", "true")

    for path in ["/community", "/questions"]:
        page.goto(path)
        switch("小禾")
        opener = page.locator(".community-compose-open")
        opener.click()
        page.get_by_label("标题", exact=True).fill("仅甲可见")
        page.locator(".community-composer textarea").fill("尚未提交")
        switch("阿远")
        expect(opener).to_have_attribute("aria-expanded", "false")
        opener.click()
        expect(page.get_by_label("标题", exact=True)).to_have_value("")
        expect(page.locator(".community-composer textarea")).to_have_value("")
        page.once("dialog", lambda dialog: dialog.accept())
        page.get_by_text("恢复初始演示", exact=True).click()
        switch("阿远")
        expect(opener).to_have_attribute("aria-expanded", "false")

    for path, fields in [
        ("/questions/question-birth-documents", ["question-answer", "question-comment", "question-outcome"]),
        ("/community/story-hospital-six-days", ["story-comment", "story-update"]),
    ]:
        page.goto(path)
        switch("小禾")
        for field in fields:
            page.locator("#" + field).fill("尚未提交")
        if "question-outcome" in fields:
            page.locator(".community-owner-tools select").select_option(index=1)
        switch("阿远")
        for field in fields:
            if field not in ("question-outcome", "story-update"):
                expect(page.locator("#" + field)).to_have_value("")
        switch("小禾")
        for field in fields:
            expect(page.locator("#" + field)).to_have_value("")
        if "question-outcome" in fields:
            expect(page.locator(".community-owner-tools select")).to_have_value("")

    page.goto("/people/sh-xiaohe")
    page.locator("#demo-module").select_option(index=1)
    switch("普通访客")
    switch("小禾")
    expect(page.locator("#demo-module")).to_have_value("")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("mode", choices=["production", "demo"])
    parser.add_argument("--port", type=int, default=3000)
    args = parser.parse_args()
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
        tab = browser.new_page(base_url=f"http://127.0.0.1:{args.port}", viewport={"width": 390, "height": 844})
        tab.set_default_timeout(12000)
        (production if args.mode == "production" else rehearsal)(tab)
        browser.close()
        print(args.mode, "community smoke passed")
