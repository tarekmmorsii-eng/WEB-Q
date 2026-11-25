import { test, expect, Page } from '@playwright/test';
import { build } from 'esbuild';
import fs from 'node:fs';import path from 'node:path';
let modalScript:string,css:string;
test.beforeAll(async()=>{
 const output=await build({define:{'import.meta.env':'{}'},stdin:{contents:`
 import React,{useState}from'react';import{createRoot}from'react-dom/client';import Modal from './components/AyahOptionsModal';
 window.events=[];function App(){const[open,set]=useState(true),[bookmarked,mark]=useState(false);return <><button onClick={()=>set(true)}>Reopen</button><Modal isOpen={open} onClose={()=>{window.events.push('close');set(false)}} surahNumber={2} ayahNumber={17} currentRating={null} onRate={()=>{}} onBookmark={()=>{window.events.push('bookmark');mark(v=>!v)}} isBookmarked={bookmarked} language="ar" tafsir={'شرح الآية للاختبار '.repeat(100)}/></>};createRoot(document.getElementById('root')).render(<App/>);`,loader:'tsx',resolveDir:process.cwd()},bundle:true,write:false,format:'iife',outdir:'out'});
 modalScript=output.outputFiles.find(f=>f.path.endsWith('.js'))!.text;
 const dir='dist',index=fs.readFileSync(path.join(dir,'index.html'),'utf8'),href=index.match(/href="([^"]+\.css)"/)![1];css=fs.readFileSync(path.join(dir,href),'utf8');
});
async function modal(page:Page,dark:boolean){
 await page.route('https://ui.test/**',route=>{const url=new URL(route.request().url());if(url.pathname==='/')return route.fulfill({contentType:'text/html',body:'<html dir="rtl"><meta charset="utf-8"><div id="root"></div></html>'});const file=path.join(process.cwd(),'public',decodeURIComponent(url.pathname));return fs.existsSync(file)?route.fulfill({path:file}):route.fulfill({status:404,body:''})});
 await page.goto('https://ui.test');await page.addStyleTag({content:css});await page.evaluate(d=>document.documentElement.classList.toggle('dark',d),dark);await page.addScriptTag({content:modalScript});
}
for(const dark of [false,true])test(`tafsir has a single unframed close that returns to ayah options ${dark?'dark':'light'}`,async({page})=>{
 await modal(page,dark);
 const tafsir = page.getByRole('button', { name: /تفسير الآية/ });
 await expect(tafsir.locator('svg.lucide-scroll-text')).toBeVisible();
 await tafsir.click();
 const panel = page.locator('[data-tafsir-panel]');
 await expect(panel).toHaveClass(/\bmodal-size-small\b/);
 await expect(panel.locator('.modal-title-icon > svg.lucide-scroll-text')).toBeVisible();
 await expect(panel.locator('.modal-title-logo')).toHaveCount(0);
 const close = panel.getByRole('button', { name: 'إغلاق', exact: true });
 await expect(panel.locator('.modal-standard-close')).toHaveCount(1);
 await expect(panel.getByRole('button', { name: 'رجوع', exact: true })).toHaveCount(0);
 await expect(close.locator('svg.lucide-x')).toBeVisible();
 await page.mouse.move(1, 1);
 await expect(close).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
 await expect(close).toHaveCSS('border-top-width', '0px');
 await expect(close).toHaveCSS('box-shadow', 'none');
 await page.screenshot({ path: `artifacts/tafsir-fixed-${dark?'dark':'light'}.png` });
 await close.click();
 await expect(panel).toHaveCount(0);
 await expect(tafsir).toBeVisible();
 expect(await page.evaluate(() => (window as any).events)).toEqual([]);
 await page.getByRole('button', { name: 'إغلاق', exact: true }).click();
 await expect(tafsir).toHaveCount(0);
 expect(await page.evaluate(() => (window as any).events)).toEqual(['close']);
});
test('the ayah options open at the Notes height and keep every action stacked with the bookmark last', async ({ page }) => {
 const phone = { width: 384, height: 832 };
 const shortPhone = { width: 320, height: 400 };
 await page.setViewportSize(phone);
 await modal(page, false);
 const panel = page.locator('.modal-size-small');
 const overlay = panel.locator('..');
 const bookmark = panel.locator('[data-ayah-bookmark]');
 const actions = panel.locator('[data-ayah-options-actions]').getByRole('button');
 const expectNotesAnchor = (bottomPadding = 16) => expect.poll(() => panel.evaluate((element, padding) => {
  const { y, height } = element.getBoundingClientRect();
  const available = innerHeight - 16 - padding;
  const referenceTop = 16 + Math.max(0, Math.min((available - 344) / 2, available - height));
  return Math.abs(y - referenceTop);
 }, bottomPadding)).toBeLessThan(1);
 const actionNames = ['تلاوة الآية', 'إضافة متشابهة', /تفسير الآية/, 'ملاحظاتي', 'مشاركة الآية', 'إضافة مرجعية'];
 await expect(overlay).toHaveClass(/\bapp-modal--notes-aligned\b/);
 await expectNotesAnchor();
 const naturalHeight = (await panel.boundingBox())!.height;
 await page.setViewportSize({ width: 384, height: 932 });
 await expectNotesAnchor();
 expect(Math.abs((await panel.boundingBox())!.height - naturalHeight)).toBeLessThan(12);
 await page.evaluate(() => document.documentElement.style.setProperty('--android-navigation-bar-height', '24px'));
 await expectNotesAnchor(40);
 await page.evaluate(() => document.documentElement.style.removeProperty('--android-navigation-bar-height'));

 for (const viewport of [phone, shortPhone, { width: 640, height: 360 }]) {
  await page.setViewportSize(viewport);
  await expectNotesAnchor();
  await expect(actions).toHaveCount(actionNames.length);
  for (const [index, name] of actionNames.entries()) {
   await expect(actions.nth(index)).toHaveAccessibleName(name);
  }
  const boxes = await actions.evaluateAll(elements => elements.map(element => {
   const { x, y, width, height } = element.getBoundingClientRect();
   return { x, y, width, height };
  }));
  for (const [index, box] of boxes.entries()) {
   expect(box.x).toBeCloseTo(boxes[0].x, 0);
   expect(box.width).toBeCloseTo(boxes[0].width, 0);
   if (index > 0) expect(box.y).toBeGreaterThanOrEqual(boxes[index - 1].y + boxes[index - 1].height - 1);
  }
  await expect.poll(() => panel.evaluate(element => {
   const content = [element, ...element.querySelectorAll('[data-ayah-options-actions]')];
   return Math.max(...content.flatMap(node => [node.scrollHeight - node.clientHeight, node.scrollWidth - node.clientWidth]));
  })).toBeLessThanOrEqual(1);
  const outerOverflow = await overlay.evaluate(element => element.scrollHeight - element.clientHeight);
  const canScroll = viewport.width > viewport.height && outerOverflow > 1;
  if (canScroll) await expect(overlay).toHaveCSS('overflow-y', 'auto');
  else expect(outerOverflow).toBeLessThanOrEqual(1);
  for (const button of await panel.getByRole('button').all()) {
   if (canScroll) await button.scrollIntoViewIfNeeded();
   await expect(button).toBeInViewport({ ratio: 1 });
  }
 }
 await page.setViewportSize(shortPhone);
 await expect(bookmark.locator('svg.lucide-bookmark')).toHaveAttribute('fill', 'none');
 await bookmark.click();
 await expect(bookmark).toHaveCount(0);
 expect(await page.evaluate(() => (window as any).events)).toEqual(['bookmark', 'close']);
 await page.getByRole('button', { name: 'Reopen' }).click();
 await expect(bookmark).toHaveAccessibleName('إزالة المرجعية');
 await expect(bookmark.locator('svg.lucide-bookmark')).toHaveAttribute('fill', 'currentColor');
 await expect(bookmark).toBeInViewport({ ratio: 1 });
 await bookmark.click();
 await expect(bookmark).toHaveCount(0);
 expect(await page.evaluate(() => (window as any).events)).toEqual(['bookmark', 'close', 'bookmark', 'close']);
});
async function application(page:Page){
 await page.addInitScript(()=>{if(sessionStorage.getItem('ui-fixes-seeded'))return;sessionStorage.setItem('ui-fixes-seeded','1');localStorage.setItem('hasSeenTour','true');localStorage.setItem('quran_language_selected','true');localStorage.setItem('quran_last_page','4');localStorage.setItem('quran_app_settings',JSON.stringify({language:'ar',prayerMode:false,theme:'classic-mushaf'}));localStorage.setItem('mushaf_measurement_choice_v1',JSON.stringify({version:1,age:'unknown',allowed:false}))});
 await page.route(/^https?:\/\//,r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());await page.goto(process.env.READING_CONTROLS_APP_URL || 'http://127.0.0.1:5190');await expect(page.locator('.swiper-slide-active [data-word-surah]').first()).toBeVisible({timeout:30000});await page.waitForTimeout(3500);
}
const appBar=(page:Page)=>page.locator('#navigation-bar[data-unified-controls="true"]');
const appAction=(page:Page,action:string)=>appBar(page).locator(`[data-reading-action="${action}"]`);
async function showAppBar(page:Page){
 const bar=appBar(page);
 if(await bar.getAttribute('data-controls-visible')!=='true')await page.locator('main').dispatchEvent('click');
 await expect(bar).toHaveAttribute('data-controls-visible','true');
}
async function openAppMore(page: Page) {
 const more = appAction(page, 'more');
 if (await more.count()) {
  await showAppBar(page);
  await more.dispatchEvent('click');
 }
}
async function openAppZoom(page: Page) {
 if (await appBar(page).getAttribute('data-reading-panel') === 'zoom') return;
 await openAppMore(page);
 await appAction(page, 'zoom').tap();
}
async function pinch(page:Page){const s=await page.context().newCDPSession(page);for(const [type,points]of [['touchStart',[{x:130,y:400,id:1},{x:230,y:400,id:2}]],['touchMove',[{x:100,y:400,id:1},{x:260,y:400,id:2}]],['touchEnd',[]]] as const)await s.send('Input.dispatchTouchEvent',{type,touchPoints:points});await s.detach();await page.waitForTimeout(850)}
test.describe('mobile gesture settings',()=>{
test.use({viewport:{width:390,height:780},hasTouch:true,isMobile:true,serviceWorkers:'block'});
test('gesture checkbox saves, disables original/enlarged pinch, keeps manual sizing and re-enables live',async({page})=>{
 test.setTimeout(90000);
 const unintendedAudio:string[]=[];page.on('request',r=>{if(/\.mp3(?:\?|$)/.test(r.url()))unintendedAudio.push(r.url())});
 await application(page);await pinch(page);await expect(page.locator('[data-enlarged-reading]')).toBeVisible();
 await showAppBar(page);await openAppZoom(page);await appAction(page,'original').tap();
 expect(unintendedAudio).toEqual([]);
 const setGesture=async(enabled:boolean)=>{
  await showAppBar(page);await appAction(page,'more').tap();await appAction(page,'settings').tap();
  const settings=page.locator('[data-settings-dialog]');await settings.locator('[data-settings-section-button="reading"]').click();
  const reading=settings.locator('[data-settings-section="reading"]');await reading.locator('summary').filter({hasText:/إيماءات اللمس/}).click();
  const box=reading.getByRole('checkbox',{name:'سحب بإصبعين لتكبير الخط',exact:true});await expect(box).toBeVisible();await box.setChecked(enabled);await settings.locator('[data-settings-actions]').getByRole('button',{name:'حفظ',exact:true}).click();await expect(settings).toHaveCount(0);
 };
 await setGesture(false);await page.reload();await expect(page.locator('.swiper-slide-active [data-word-surah]').first()).toBeVisible();await page.waitForTimeout(900);expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('quran_app_settings')!).gesturePinchZoom)).toBe(false);
 await pinch(page);await expect(page.locator('[data-enlarged-reading]')).toHaveCount(0);
 await showAppBar(page);await openAppZoom(page);
 const savedSize=()=>page.evaluate(()=>localStorage.getItem('quran_reading_font_size'));
 const before=await savedSize();await pinch(page);expect(await savedSize()).toBe(before);
 expect(unintendedAudio).toEqual([]);
 await showAppBar(page);if(!await appAction(page,'zoom-in').count())await openAppZoom(page);
 await appAction(page,'zoom-in').tap();await expect.poll(savedSize).not.toBe(before);await appAction(page,'original').tap();
 await setGesture(true);await pinch(page);await expect(page.locator('[data-enlarged-reading]')).toBeVisible();
});
});
test('theme switch retains visible glyphs frame by frame and preserves hidden words',async({page})=>{
 await application(page);
 for(let i=0;i<4;i++){
  await showAppBar(page);await openAppMore(page);await expect(appAction(page,'theme')).toBeVisible();
  const frames=await page.evaluate(async()=>{
   const root=document.querySelector('.swiper-slide-active .mushaf-page-qpc')!,word=root.querySelector('[data-word-surah]')!,start=performance.now(),frames:any[]=[];
   const numbers=(v:string)=>v.match(/[\d.]+/g)!.slice(0,3).map(Number);const lum=(a:number[])=>a.map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4}).reduce((sum,v,i)=>sum+v*[.2126,.7152,.0722][i],0);
   document.querySelector<HTMLButtonElement>('[data-reading-action="theme"]')!.click();
   await new Promise<void>(resolve=>{const frame=()=>{const a=lum(numbers(getComputedStyle(word).color)),b=lum(numbers(getComputedStyle(root).backgroundColor));frames.push({connected:word.isConnected,ratio:(Math.max(a,b)+.05)/(Math.min(a,b)+.05)});if(performance.now()-start<650)requestAnimationFrame(frame);else resolve()};requestAnimationFrame(frame)});return frames;
  });expect(frames.every(f=>f.connected&&f.ratio>7)).toBe(true);
 }
 await expect(page.locator('html')).not.toHaveClass(/mushaf-theme-switching/);
 if (!await appAction(page, 'practice').count()) await appBar(page).locator('#reading-controls-back').tap();
 await showAppBar(page);await appAction(page,'practice').tap();
 await appBar(page).locator('#tour-btn-HIDE_ALL_AYAHS').tap();
 await appBar(page).locator('#tour-dropdown-HIDE_ALL_AYAHS [data-practice-option]').first().tap();await page.waitForTimeout(500);
 const hidden=await page.locator('.swiper-slide-active [data-reveal-key]').count();expect(hidden).toBeGreaterThan(0);
 await appAction(page, 'reading-tools').tap();
 await openAppMore(page);await appAction(page,'theme').tap();await page.waitForTimeout(150);
 await expect(page.locator('.swiper-slide-active [data-reveal-key]')).toHaveCount(hidden);await expect(page.locator('.swiper-slide-active [data-reveal-key]').first()).toHaveCSS('color','rgba(0, 0, 0, 0)');
});
test('all supported locales include a nonempty pinch setting label',async()=>{
 const catalogue=JSON.parse(fs.readFileSync('i18n/readingViewMessages.json','utf8'));expect(Object.keys(catalogue)).toHaveLength(31);for(const value of Object.values(catalogue) as any[])expect(value.pinchGesture?.trim().length).toBeGreaterThan(0);
});
