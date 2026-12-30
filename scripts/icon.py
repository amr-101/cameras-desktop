# يرسم أيقونة البرنامج: python scripts/icon.py
import asyncio
from playwright.async_api import async_playwright
from PIL import Image
S='''<body style="margin:0;background:transparent"><svg width="512" height="512" viewBox="0 0 34 34"><rect x="1" y="1" width="32" height="32" rx="7.5" fill="#0b2239"/><circle cx="17" cy="17" r="9" fill="none" stroke="#22d3ee" stroke-width="2.6"/><circle cx="17" cy="17" r="4" fill="#22d3ee"/><circle cx="15.6" cy="15.6" r="1.2" fill="#fff"/><circle cx="26.6" cy="7.4" r="1.9" fill="#f87171"/></svg></body>'''
async def m():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox']); g=await b.new_page(viewport={'width':512,'height':512}); await g.set_content(S); await g.screenshot(path='build/icon.png',omit_background=True); await b.close()
asyncio.run(m()); Image.open('build/icon.png').save('build/icon.ico',sizes=[(s,s) for s in (16,24,32,48,64,128,256)])
