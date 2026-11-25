import {test,expect,type Locator} from '@playwright/test';
import {build} from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
let script:string,css:string;
async function openSection(settings: Locator, id: string) {
 const trigger=settings.locator(`[data-settings-section-button="${id}"]`);
 if(await trigger.getAttribute('aria-expanded')!=='true')await trigger.click();
 const content=settings.locator(`[data-settings-section="${id}"]`);
 await expect(content).toBeVisible();
 return content;
}

async function expectFunctionalHeader(panel: Locator, iconName: string) {
 const icon = panel.locator('.modal-title-icon');
 await expect(icon).toHaveAttribute('aria-hidden', 'true');
 await expect(icon.locator(`:scope > svg.lucide-${iconName}`)).toBeVisible();
 await expect(panel.locator('.modal-title-logo, .library-logo')).toHaveCount(0);
 await expect(icon.locator('..').locator('img[src*="logo"]')).toHaveCount(0);
 return icon;
}

async function expectRtlHeaderOrder(panel: Locator, icon: Locator, title: string) {
 const heading = panel.getByRole('heading', { name: title, exact: true });
 const close = panel.getByRole('button', { name: 'إغلاق', exact: true });
 await expect(heading).toBeVisible();
 await expect(close).toBeVisible();
 const [iconBox, titleBox, closeBox] = await Promise.all([
  icon.boundingBox(),
  heading.evaluate(element => {
   const text = element.querySelector(':scope > span:not(.modal-title-icon)') ?? element;
   const bounds = text.getBoundingClientRect();
   return { x: bounds.x, width: bounds.width };
  }),
  close.boundingBox(),
 ]);
 expect(iconBox!.x).toBeGreaterThanOrEqual(titleBox!.x + titleBox!.width - 1);
 expect(titleBox!.x).toBeGreaterThanOrEqual(closeBox!.x + closeBox!.width - 1);
}

function notesAlignedTop(height: number, panelHeight: number) {
 const available = height - 32;
 return 16 + Math.max(0, Math.min((available - 344) / 2, available - panelHeight));
}

async function expectPresetGeometry(panel: Locator, preset: 'small' | 'large', viewport: { width: number; height: number }, top = 16, matchesNotes = false) {
 const { width, height } = viewport;
 const large = preset === 'large';
 const expectedWidth = Math.min(width - 32, large ? 672 : 352);
 const availableHeight = height - top - 16;
 const heightCap = Math.min(availableHeight, large ? height * 0.9 : matchesNotes ? availableHeight : 384);
 await expect(panel).toHaveClass(new RegExp(`\\bmodal-size-${preset}\\b`));
 await expect.poll(async () => {
  const box = await panel.boundingBox();
  if (!box) return Infinity;
  const expectedY = large ? top : matchesNotes ? notesAlignedTop(height, box.height) : top + (availableHeight - box.height) / 2;
  return Math.max(Math.abs(box.width - expectedWidth), Math.abs(box.x - (width - box.width) / 2),
   Math.abs(box.y - expectedY), large ? Math.abs(box.height - heightCap) : box.height - heightCap);
 }, { message: `${preset} dialog width, alignment and height cap` }).toBeLessThan(1);
}

async function expectUnframedHeaderClose(panel: Locator) {
 const close = panel.getByRole('button', { name: 'إغلاق', exact: true });
 await expect(close).toHaveCount(1);
 await expect(close).toHaveClass(/\bmodal-standard-close\b/);
 await expect(close.locator('svg.lucide-x')).toBeVisible();
 await expect(close).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
 await expect(close).toHaveCSS('border-top-width', '0px');
 await expect(close).toHaveCSS('box-shadow', 'none');
 const [bounds, button] = await Promise.all([panel.boundingBox(), close.boundingBox()]);
 expect(button!.width).toBeCloseTo(44, 0);
 expect(button!.height).toBeCloseTo(44, 0);
 expect(button!.x + button!.width / 2).toBeLessThan(bounds!.x + bounds!.width / 2);
 expect(button!.y - bounds!.y).toBeLessThan(24);
}

async function expectCalculatorFits(panel: Locator, height: number) {
 const overlay = panel.locator('..');
 await expect(overlay).toHaveClass(/\bapp-modal--notes-aligned\b/);
 await expect.poll(async () => {
  const box = (await panel.boundingBox())!;
  return Math.abs(box.y - notesAlignedTop(height, box.height));
 }).toBeLessThan(1);
 await expect.poll(() => panel.evaluate(element => {
  const layout = [element.parentElement!, element, ...element.querySelectorAll('[data-verse-calculator-fields], [data-verse-calculator-result], [data-verse-calculator-stats]')];
  return Math.max(...layout.flatMap(node => [node.scrollHeight - node.clientHeight, node.scrollWidth - node.clientWidth]));
 })).toBeLessThanOrEqual(1);
 const modes = panel.locator('button[aria-pressed]');
 await expect(modes).toHaveCount(2);
 const [range, structure] = await Promise.all([modes.nth(0).boundingBox(), modes.nth(1).boundingBox()]);
 expect(range!.x).toBeCloseTo(structure!.x, 0);
 expect(range!.width).toBeCloseTo(structure!.width, 0);
 expect(range!.y + range!.height).toBeLessThanOrEqual(structure!.y + 1);
 for (const control of await panel.locator('button, select, [data-verse-calculator-result], [data-verse-calculator-stats]').all()) {
  await expect(control).toBeInViewport({ ratio: 1 });
 }
}

test.beforeAll(async()=>{
 const bundle=await build({stdin:{contents:`
 import React,{useState}from'react';import{createRoot}from'react-dom/client';
 import Stats from './components/MemorizationStats';import SimilarIndex from './components/MutashabihatIndex';import Settings from './components/Settings';import Color from './components/ColorPickerModal';import Calculator from './components/VerseCalculatorModal';import Guide from './components/HowToUseGuide';import Index from './components/SurahIndex';import Translations from './components/TranslationManagerModal';import Audio from './components/AudioSettingsModal';
 import{FeedbackProvider}from'./contexts/FeedbackContext';import{DEFAULT_SETTINGS}from'./utils/settings';import{translations}from'./i18n/translations';
 function App(){const[view,setView]=useState('settings'),[covered,setCovered]=useState(false),[locale,setLocale]=useState('ar');window.setLocale=setLocale;window.calls=[];window.setView=setView;const t=translations[locale];
 return <FeedbackProvider language="ar">{view==='settings'?<Settings isOpen usesUnifiedControls covered={covered} onOpenColorPicker={()=>setCovered(true)} onOpenMemorization={()=>window.calls.push("stats")} onOpenReminders={()=>window.calls.push("reminders")} onOpenNotifications={()=>window.calls.push("notifications")} onOpenMutashabihat={()=>window.calls.push("similar")} settings={DEFAULT_SETTINGS} currentLanguage={locale} memorizationRatings={[{ayahId:'2-2',rating:'good',timestamp:1}]} onSave={()=>{}} onClose={()=>setView('none')}/>:null}
 {covered?<Color isOpen currentThemeId="nature" onApplyTheme={()=>{}} onClose={()=>setCovered(false)} t={t}/>:null}
 {view==='stats'?<Stats isOpen ratings={[]} t={t} onClose={()=>setView('none')} onNavigateToSurah={s=>window.destination=s} onRateSurah={()=>{}} onClearAll={()=>{}}/>:null}
 {view==='similar'?<SimilarIndex isOpen language="ar" t={t} mutashabihatData={[]} onClose={()=>setView('none')}/>:null}
 {view==='color'?<Color isOpen currentThemeId="nature" onApplyTheme={()=>{}} onClose={()=>setView('none')} t={t}/>:null}
 {view==='calculator'?<Calculator isOpen onClose={()=>setView('none')} currentLanguage="ar" memorizationRatings={[]}/>:null}
 {view==='guide'?<Guide isOpen onClose={()=>setView('none')} language="ar"/>:null}
 {view==='index'?<Index isOpen onClose={()=>setView('none')} onSelectSurah={()=>{}} onSelectPage={()=>{}} language="ar" t={t} bookmarks={[]}/>:null}
 {view==='translations'?<Translations isOpen onClose={()=>setView('none')} t={t} currentLanguage="ar"/>:null}
 {view==='audio'?<Audio isOpen onClose={()=>setView('none')} settings={DEFAULT_SETTINGS} onSave={()=>{}} t={t}/>:null}
 </FeedbackProvider>};createRoot(document.getElementById('root')).render(<App/>);`,loader:'tsx',resolveDir:process.cwd()},bundle:true,write:false,outdir:'out',format:'iife',define:{'import.meta.env':'{}'}});
 script=bundle.outputFiles.find(f=>f.path.endsWith('.js'))!.text;
 const index=fs.readFileSync('dist/index.html','utf8');css=fs.readFileSync(path.join('dist',index.match(/href="([^"]+\.css)"/)![1]),'utf8') + (bundle.outputFiles.find(f=>f.path.endsWith('.css'))?.text ?? '') + fs.readFileSync('components/libraryDesign.css','utf8') + fs.readFileSync('components/wordsLibrary.css','utf8');
});
for(const dark of [false,true])test(`dialogs retain margins and neutral palette ${dark?'dark':'light'}`,async({page})=>{
 await page.setViewportSize({width:390,height:844});
 await page.route('https://dialogs.test/**',route=>{const url=new URL(route.request().url());if(url.pathname==='/')return route.fulfill({contentType:'text/html',body:'<html dir="rtl"><meta charset="utf-8"><style>body{margin:0;--bg-primary:#e8f5e9;--bg-card:#f1f8f2;--bg-secondary:#c8e6c9;--text-primary:#1b5e20;--border-primary:#a5d6a7}</style><div id="root"></div></html>'});const file=path.join(process.cwd(),'public',decodeURIComponent(url.pathname));return fs.existsSync(file)?route.fulfill({path:file}):route.fulfill({status:404,body:''})});
 await page.goto('https://dialogs.test/');await page.addStyleTag({content:css});await page.evaluate(dark=>document.documentElement.classList.toggle('dark',dark),dark);await page.addScriptTag({content:script});

 const settings=page.locator('[data-settings-dialog]');
 await expect(settings.getByRole('button',{name:'المزيد من الإعدادات',exact:true})).toHaveCount(0);
 await expect(settings.getByText('القائمة الجانبية العائمة',{exact:true})).toHaveCount(0);
 const about=await openSection(settings,'about');
 await expect(about.locator('[data-app-rating] a')).toHaveAttribute('href','https://play.google.com/store/apps/details?id=com.mushafalmurajaa.app');
 await expect(about.locator('[data-app-rating]')).toContainText('قيّم التطبيق');
 await expect(about.locator('[data-app-share]')).toBeVisible();
 const reading=await openSection(settings,'reading');
 const display=reading.locator('[data-verse-display-options]');
 await expect(display).toBeVisible();
 await expect(display.getByRole('checkbox')).toHaveCount(3);
 await expect(display).toContainText('متوفرة لبعض اللغات فقط');
 await page.setViewportSize({width:320,height:740});
 expect(await display.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
 await page.screenshot({path:`artifacts/settings-display-options-${dark?'dark':'light'}-320.png`});
 await page.setViewportSize({width:390,height:844});
 await display.getByRole('checkbox').first().uncheck();
 const appearance=await openSection(settings,'appearance');
 const language=appearance.getByRole('combobox').first();
 await language.selectOption('en');
 // Open the external color window through Settings without discarding the draft.
 await appearance.getByRole('button',{name:/اختر نمط الألوان/}).click();
 await expect(settings).toHaveAttribute('data-covered','true');
 await expect(settings).not.toBeVisible();
 await expectFunctionalHeader(page.locator('.app-modal').last(), 'palette');
 await page.locator('.app-modal').last().getByRole('button').first().click();
 await expect(settings).toBeVisible();
 await expect(language).toHaveValue('en');
 await openSection(settings,'reading');
 await expect(display.getByRole('checkbox').first()).not.toBeChecked();
 const notifications=await openSection(settings,'notifications');
 await notifications.getByRole('button',{name:'التذكيرات',exact:true}).click();
 await notifications.getByRole('button',{name:'مركز الإشعارات',exact:true}).click();
 const tools=await openSection(settings,'tools');
 for(const name of ['قوة الحفظ','دليل المتشابهات']){
   await tools.getByRole('button',{name,exact:true}).click();await expect(settings).toBeVisible();
 }
 const calculatorAction = tools.getByRole('button', { name: 'حاسبة الآيات', exact: true });
 await expect(calculatorAction.locator('svg.settings-action-icon.lucide-calculator')).toBeVisible();
 await calculatorAction.click();
 const calculator = page.locator('.app-modal').last();
 const calculatorIcon = await expectFunctionalHeader(calculator, 'calculator');
 await expect(calculator.locator('svg.lucide-calculator')).toHaveCount(1);
 await expectRtlHeaderOrder(calculator, calculatorIcon, 'حاسبة الآيات');
 const calculatorPanel = calculator.locator('[data-verse-calculator]');
 const fields = calculatorPanel.locator('[data-verse-calculator-fields] select');
 const result = calculatorPanel.locator('[data-verse-calculator-result] strong');
 const statsSummary = calculatorPanel.locator('[data-verse-calculator-stats] dd');
 await page.setViewportSize({ width: 384, height: 832 });
 await expectCalculatorFits(calculatorPanel, 832);
 const naturalHeight = (await calculatorPanel.boundingBox())!.height;
 await page.setViewportSize({ width: 384, height: 932 });
 await expectCalculatorFits(calculatorPanel, 932);
 expect((await calculatorPanel.boundingBox())!.height).toBeCloseTo(naturalHeight, 0);
 await page.setViewportSize({ width: 320, height: 400 });
 await expectCalculatorFits(calculatorPanel, 400);
 await expect(fields).toHaveCount(2);
 const firstCount = await result.innerText();
 await fields.nth(1).selectOption('2');
 await expect(result).not.toHaveText(firstCount);

 await calculator.getByRole('button', { name: 'نطاق حر', exact: true }).click();
 await expect(fields).toHaveCount(4);
 await fields.nth(0).selectOption('2');
 await fields.nth(1).selectOption('2');
 await fields.nth(2).selectOption('2');
 await fields.nth(3).selectOption('5');
 await expect(result).toHaveText(/^[4٤]$/);
 await expect(statsSummary).toHaveCount(4);
 await expectCalculatorFits(calculatorPanel, 400);
 await page.setViewportSize({ width: 640, height: 360 });
 await expect(result).toHaveText(/^[4٤]$/);
 await expectCalculatorFits(calculatorPanel, 360);
 await page.setViewportSize({ width: 390, height: 844 });
 await calculator.getByRole('button', { name: 'إغلاق', exact: true }).click();
 await expect(settings).toBeVisible();
 await openSection(settings,'appearance');
 await expect(language).toHaveValue('en');
 const titleIcons = {
  settings: null, color: 'palette', calculator: 'calculator', guide: 'book-open', index: 'book-open-text',
  translations: 'globe', audio: 'sliders-horizontal', similar: 'book-open', stats: 'chart-column',
 };
 await page.mouse.move(1, 1);
 const phone = { width: 390, height: 844 };
 const desktop = { width: 1024, height: 900 };
 for(const [view, iconName] of Object.entries(titleIcons)){
  await page.evaluate(view=>(window as any).setView(view),view);
  const overlay=page.locator('.app-modal').first();await expect(overlay).toBeVisible();
  const panel=overlay.locator(':scope > div:not(.absolute):not(.fixed), :scope > section').first();await expect(panel).toBeVisible();
  const matchesNotes = view === 'color' || view === 'calculator';
  const preset = matchesNotes ? 'small' : 'large';
  if (matchesNotes) await expect(overlay).toHaveClass(/\bapp-modal--notes-aligned\b/);
  if (iconName === null) {
   await expect(panel.locator('.settings-heading-icon svg')).toBeVisible();
  } else {
   const icon = await expectFunctionalHeader(panel, iconName);
   if (view === 'similar') await expectRtlHeaderOrder(panel, icon, 'دليل المتشابهات');
  }
  await expect(overlay).toHaveCSS('background-color','rgba(0, 0, 0, 0.5)');
  await expect(overlay).toHaveCSS('backdrop-filter','blur(4px)');
  const extra=overlay.locator(':scope > .modal-backdrop-hit-target');if(await extra.count())await expect(extra).toHaveCSS('background-color','rgba(0, 0, 0, 0)');
  await expect(panel).toHaveCSS('border-radius',view==='settings'?'22px':'16px');
  if(view==='settings')await expect(panel).not.toHaveCSS('background-color','rgba(0, 0, 0, 0)');
  else await expect(panel).toHaveCSS('background-color',dark?'rgb(15, 23, 42)':'rgb(255, 255, 255)');
  const box=await panel.boundingBox();expect(box!.x).toBeGreaterThanOrEqual(15);expect(box!.y).toBeGreaterThanOrEqual(15);expect(box!.x+box!.width).toBeLessThanOrEqual(375);expect(box!.y+box!.height).toBeLessThanOrEqual(829);
  expect(await panel.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
  await expectPresetGeometry(panel, preset, phone, 16, matchesNotes);
  await expectUnframedHeaderClose(panel);
  if(view==='settings')await page.screenshot({path:`artifacts/dialog-settings-${dark?'dark':'light'}.png`});
  await page.setViewportSize(desktop);
  await expectPresetGeometry(panel, preset, desktop, 16, matchesNotes);
  await page.setViewportSize(phone);
  if (view === 'index') {
   await page.evaluate(() => document.documentElement.style.setProperty('--android-status-bar-height', '24px'));
   await expectPresetGeometry(panel, preset, phone, 40);
   await page.evaluate(() => document.documentElement.style.removeProperty('--android-status-bar-height'));
  }
 }
 await page.evaluate(()=>(window as any).setView('settings'));
 await (await openSection(settings,'tools')).getByRole('button',{name:'الكلمات',exact:true}).dispatchEvent('click');
 const words=page.locator('[data-words-library]');await expect(words).toBeVisible();
 await expectFunctionalHeader(words, 'book-open-text');
 const parent=page.locator('.app-modal').first();
 await expect(parent).toHaveCSS('background-color','rgba(0, 0, 0, 0)');
 await expect(parent).toHaveCSS('backdrop-filter','none');
 await expect(parent.locator(':scope > div:not(.fixed)').first()).toHaveCSS('visibility','hidden');
 const glass=words.locator('..');await expect(glass).toHaveCSS('background-color','rgba(0, 0, 0, 0.5)');
 await expect(glass).toHaveCSS('backdrop-filter','blur(4px)');
 await words.getByRole('button',{name:'إغلاق الكلمات',exact:true}).click();await expect(words).toHaveCount(0);
 await expect(parent.locator(':scope > div:not(.fixed)').first()).toBeVisible();
 for(const locale of ['ar','en','tr']){
  await page.evaluate(locale=>(window as any).setLocale(locale),locale);
  const help=await openSection(settings,'help');
  const copy=JSON.parse(fs.readFileSync(`src/assets/i18n/${locale}.json`,'utf8'));
  await expect(help.locator('#tour-tutorials-btn')).toHaveAccessibleName(copy.guideAction);
 }
 await page.evaluate(()=>(window as any).setLocale('ar'));
 await expect((await openSection(settings,'audio')).getByRole('heading',{name:'العمل بدون إنترنت (Offline)',exact:true})).toBeVisible();
 await expect(settings).not.toContainText('ملحوظة: التثبيت يتم على خطوتين');
});


test('foreign surah names remain complete on one line; Arabic keeps its inline layout',async({page})=>{
 await page.route('https://stats.test/**',route=>{const url=new URL(route.request().url());if(url.pathname==='/')return route.fulfill({contentType:'text/html',body:'<html><meta charset="utf-8"><div id="root"></div></html>'});const file=path.join(process.cwd(),'public',decodeURIComponent(url.pathname));return fs.existsSync(file)?route.fulfill({path:file}):route.fulfill({status:404,body:''})});
 await page.goto('https://stats.test/');await page.addStyleTag({content:css});await page.addScriptTag({content:script});
 await page.evaluate(()=>(window as any).setView('stats'));
 for(const locale of fs.readdirSync('src/assets/i18n').filter(f=>f.endsWith('.json')&&f!=='ar.json').map(f=>f.slice(0,-5)))for(const width of (['en','tr'].includes(locale)?[320,390,711]:[320])){
  await page.setViewportSize({width,height:844});await page.evaluate(locale=>(window as any).setLocale(locale),locale);await expect(page.locator('[data-stats-surah-name]')).toHaveCount(114);await page.evaluate(()=>document.fonts.ready);
  const bad=await page.locator('[data-stats-surah-name]').evaluateAll(elements=>elements.filter(el=>{return el.getBoundingClientRect().height>parseFloat(getComputedStyle(el).lineHeight)+1||el.scrollWidth>el.clientWidth+1}).map(el=>el.textContent));expect(bad).toEqual([]);
  const first=page.locator('[data-stats-navigate]').first(),number=await first.locator('[data-stats-surah-number]').boundingBox(),name=await first.locator('[data-stats-surah-name]').boundingBox(),count=await first.locator('[data-stats-ayah-count]').boundingBox();expect(number!.y+number!.height).toBeLessThanOrEqual(name!.y+1);expect(count!.y).toBeGreaterThanOrEqual(name!.y+name!.height-1);
  if(width===320&&['en','tr'].includes(locale))await page.screenshot({path:`artifacts/stats-names-${locale}-320.png`});
 }
 await page.evaluate(()=>(window as any).setLocale('ar'));await expect(page.locator('[data-stats-surah-name]')).toHaveCount(0);const arabic=page.locator('[data-stats-navigate]').first();await expect(arabic).toHaveClass(/text-right/);await expect(arabic.locator(':scope > span').first()).toHaveCSS('display','inline');await expect(arabic.locator(':scope > span').last()).toHaveCSS('display','inline');
 await page.locator('[data-stats-navigate="55"]').click();expect(await page.evaluate(()=>(window as any).destination)).toBe(55);await expect(page.locator('[data-stats-navigate]')).toHaveCount(0);
});
