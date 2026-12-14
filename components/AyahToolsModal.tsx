import { useDialogBack } from '../hooks/useDialogBack';
import AyahPronunciation from './AyahTransliteration';
import AyahDialogButton from './AyahDialogButton';
import DeleteIcon from './DeleteIcon';
import ModalTitleIcon from './ModalTitleIcon';
import TafsirSourceCredit from './TafsirSourceCredit';
import React,{useEffect,useRef,useState}from'react';
import{StickyNote,Share2}from'lucide-react';
import{ayahToolsText,notesDirection,notesLocale}from'../i18n/ayahToolsText';
import{translations,Language}from'../i18n/translations';
import{RECITERS_LIST}from'../services/reciterService';
import { personalRecitationText } from '../i18n/personalRecitationText';
import { isLocalReciter, listLocalReciters, OWN_RECITER_ID } from '../services/personalRecitations';
import{NOTE_MAX_LENGTH,getAyahNote,saveAyahNote}from'../services/ayahNotes';
import { formatVerseShareText, getVerseShareSections, loadVerseShareContent, prepareVerseAudio, shareVerse, type SharedVerseTranslation, type VerseShareContent } from '../services/ayahSharing';
import{Capacitor,registerPlugin}from'@capacitor/core';
import{useReadingUiScale}from'./ReadingUiScale';
import type{Mutashabiha}from'../types';

const readNotesViewport=()=>{
 const visual=Capacitor.getPlatform()==='android'?null:window.visualViewport;
 return {height:visual?.height||window.innerHeight,top:visual?.offsetTop||0,width:window.innerWidth};
};
const keyboardHeightThreshold=80;
const notesKeyboard=registerPlugin<{hideKeyboard():Promise<void>}>('MushafSystemBars');

interface Props{mode:'notes'|'share';surah:number;ayah:number;language:string;reciter:string;translation:SharedVerseTranslation|null;groups:Mutashabiha[];onBack:()=>void;onClose:()=>void;backScope?:'ayah'|'settings'}
export default function AyahToolsModal({mode,surah,ayah,language,reciter,translation,groups,onBack,onClose,backScope='ayah'}:Props){
 const scale=useReadingUiScale();
 const[viewport,setViewport]=useState(readNotesViewport);
 const restingViewport=useRef(viewport);
 const notePanel=useRef<HTMLElement>(null),noteHeader=useRef<HTMLElement>(null),noteComposer=useRef<HTMLElement>(null);
 const notePlacement=useRef<{top:number;requiredHeight:number}|null>(null);
 useEffect(()=>{
  if(mode!=='notes')return;
  const update=()=>{
   const next=readNotesViewport();
   const active=document.activeElement;
   const typing=active instanceof HTMLTextAreaElement&&notePanel.current?.contains(active);
   const widthChanged=next.width!==restingViewport.current.width;
   if(next.height>restingViewport.current.height||(widthChanged&&!typing))restingViewport.current=next;
   setViewport(next);
  };
  window.visualViewport?.addEventListener('resize',update);
  window.visualViewport?.addEventListener('scroll',update);
  window.addEventListener('resize',update);
  update();
  return()=>{
   window.visualViewport?.removeEventListener('resize',update);
   window.visualViewport?.removeEventListener('scroll',update);
   window.removeEventListener('resize',update);
  };
 },[mode]);
 const keyboardReduced=mode==='notes'&&restingViewport.current.height-viewport.height>=keyboardHeightThreshold;
 const rememberNotePlacement=()=>{
  if(keyboardReduced||!notePanel.current||!noteHeader.current||!noteComposer.current)return;
  notePlacement.current={
   top:notePanel.current.getBoundingClientRect().top,
   requiredHeight:noteHeader.current.getBoundingClientRect().height+noteComposer.current.getBoundingClientRect().height
  };
 };
 let keyboardLayer:React.CSSProperties|undefined,keyboardPanel:React.CSSProperties|undefined;
 if(keyboardReduced){
  const style=getComputedStyle(document.documentElement);
  const safeTop=16+(parseFloat(style.getPropertyValue('--android-status-bar-height'))||0);
  const safeBottom=16+(parseFloat(style.getPropertyValue('--android-navigation-bar-height'))||0);
  const placement=notePlacement.current;
  // Keep the usual top edge unless moving it is needed to expose the editor and save action.
  const topGap=placement?Math.max(safeTop,Math.min(placement.top-viewport.top,viewport.height-safeBottom-placement.requiredHeight)):safeTop;
  keyboardLayer={height:viewport.height/scale,top:viewport.top/scale,bottom:'auto',paddingTop:topGap/scale,alignItems:'flex-start'};
  keyboardPanel={maxHeight:Math.max(0,viewport.height-topGap-safeBottom)/scale,overflowY:'auto'};
 }
 const[savedNote,setSavedNote]=useState(''),[confirmDelete,setConfirmDelete]=useState(false);
 const[shared,setShared]=useState({text:false,audio:false});
 const[includeAudio,setIncludeAudio]=useState(false),[audioLoading,setAudioLoading]=useState(false),[audioError,setAudioError]=useState(''),[includeNote,setIncludeNote]=useState(false);
 const t=ayahToolsText(language),dictionary=translations[language as Language]||translations.en;
 const[note,setNote]=useState(''),[loaded,setLoaded]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[status,setStatus]=useState('');
 const [importedReader, setImportedReader] = useState<{ id: string; name: string }>();
 const[content,setContent]=useState<VerseShareContent|null>(null),[audio,setAudio]=useState<File|null>(null);
 const[include,setInclude]=useState({explanation:true,similar:true,words:true});
 const live=useRef(true),audioAbort=useRef<AbortController|null>(null);
 const noteWrites=useRef<Promise<void>>(Promise.resolve()),noteRevision=useRef(0);
 const groupsKey=JSON.stringify(groups.map(g=>[g.id,g.sourceAyah.surahNumber,g.sourceAyah.ayahNumber,...g.similarAyahs.map(a=>`${a.surahNumber}:${a.ayahNumber}`)]));
 useEffect(()=>{live.current=true;return()=>{live.current=false;audioAbort.current?.abort()}},[]);
 useEffect(() => {
  if (mode !== 'share' || !isLocalReciter(reciter) || reciter === OWN_RECITER_ID) return;
  let active = true;
  listLocalReciters().then(readers => {
   if (active) setImportedReader(readers.find(reader => reader.id === reciter));
  }).catch(() => {});
  return () => { active = false; };
 }, [mode, reciter]);
 useEffect(()=>{
  let cancelled=false;setLoaded(false);setError('');setStatus('');setAudio(null);setContent(null);
  noteRevision.current++;
  if(mode!=='notes')return;
  const task=getAyahNote(surah,ayah).then(value=>{if(!cancelled){setNote(value);setSavedNote(value);setConfirmDelete(false)}});
  task.then(()=>{if(!cancelled)setLoaded(true)}).catch(()=>{if(!cancelled)setError(mode==='notes'?t.invalid:t.unavailable)});
  return()=>{cancelled=true;audioAbort.current?.abort()};
 },[mode,surah,ayah]);
 useEffect(()=>{
  if(mode!=='share')return;
  let cancelled=false;getAyahNote(surah,ayah).then(value=>{if(!cancelled)setSavedNote(value)}).catch(()=>{});setLoaded(false);setError('');setStatus('');setContent(null);
  loadVerseShareContent(surah,ayah,language,translation,groups).then(value=>{if(!cancelled){setContent(value);setLoaded(true)}}).catch(()=>{if(!cancelled)setError(t.unavailable)});
  return()=>{cancelled=true};
 },[mode,surah,ayah,language,translation,groupsKey,reciter]);
 const writeNote=(value:string)=>{
  const revision=++noteRevision.current;
  const task=noteWrites.current.catch(()=>{}).then(()=>saveAyahNote(surah,ayah,value));noteWrites.current=task;
  task.then(()=>{if(live.current&&revision===noteRevision.current){setSavedNote(value);setStatus(t.saved)}}).catch(()=>{if(live.current&&revision===noteRevision.current)setError(t.invalid)});
  return task;
 };
 const persist=async()=>{if(!loaded)throw Error('Not loaded');await writeNote(note.trim())};
 const run=async(task:()=>Promise<void>,message=t.invalid)=>{setBusy(true);setError('');setStatus('');try{await task()}catch(e){if(live.current&&!/cancel|abort/i.test(String((e as Error)?.message)+' '+(e as Error)?.name))setError(message)}finally{if(live.current)setBusy(false)}};
 const closeAfterKeyboard=async(action:()=>void)=>{if(document.activeElement instanceof HTMLElement)document.activeElement.blur();if(Capacitor.getPlatform()==='android')await notesKeyboard.hideKeyboard();if(live.current)action()};
 const leave=(action:()=>void)=>{if(mode==='notes'&&loaded)void run(async()=>{await persist();await closeAfterKeyboard(action)});else action()};
 useEffect(()=>{
  if(mode!=='share'||!includeAudio){audioAbort.current?.abort();setAudio(null);setAudioLoading(false);setAudioError('');return}
  let cancelled=false;const controller=new AbortController();audioAbort.current=controller;setAudio(null);setAudioLoading(true);setAudioError('');
  prepareVerseAudio(surah,ayah,reciter,controller.signal).then(file=>{if(!cancelled)setAudio(file)}).catch(e=>{if(!cancelled&&!controller.signal.aborted)setAudioError(t.audioError)}).finally(()=>{if(!cancelled)setAudioLoading(false)});
  return()=>{cancelled=true;controller.abort()};
 },[mode,includeAudio,surah,ayah,reciter]);
 const sections=content ? getVerseShareSections(content,language,include) : [];
 if (content && includeNote && savedNote) sections.push({ key:'note', text:`${t.notes}\n${savedNote}` });
 const sharedText=formatVerseShareText(sections,language);
 const shareFields=language==='ar' ? ['similar','words'] as const : ['explanation','similar','words'] as const;
 const reader = reciter === OWN_RECITER_ID ? personalRecitationText(language).ownReader
  : isLocalReciter(reciter) ? (importedReader?.id === reciter ? importedReader.name : personalRecitationText(language).library)
  : dictionary.reciters?.[reciter] || RECITERS_LIST.find(r => r.id === reciter)?.name || reciter;
 const share=(kind:'text'|'audio')=>void run(async()=>{
  const result=await shareVerse(kind==='text'?sharedText:'',kind==='audio'?audio||undefined:undefined,language);
  if(!live.current)return;
  if(result==='copied'){setStatus(t.copied);return}
  const next={...shared,[kind]:true};setShared(next);if(next.text&&next.audio)onClose();
 },t.shareError);
 const button='dialog-action rounded-lg px-3 py-2 min-h-11 font-bold disabled:opacity-40';
 useDialogBack(backScope,true,()=>{
  if(busy)return;
  if(confirmDelete)setConfirmDelete(false);
  else leave(onBack);
 });
 return <div data-ayah-tools={mode} data-notes-keyboard={keyboardReduced||undefined} className="app-modal dialog-harmonized fixed inset-0 z-[1100] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4" dir={notesDirection(language)} style={keyboardLayer}>
  <section ref={notePanel} style={keyboardPanel} className={`${mode==='share'?'modal-size-large':'modal-size-small'} bg-[var(--bg-card)] text-[var(--text-primary)] border border-[var(--border-primary)] rounded-xl shadow-xl w-full min-h-0 flex flex-col overflow-hidden`}>
   <header ref={noteHeader} className="flex items-center justify-between gap-2 p-3 border-b border-[var(--border-primary)] shrink-0">
    <h2 className="dialog-heading modal-branded-title font-bold text-center text-sm min-w-0"><ModalTitleIcon icon={mode==='notes'?StickyNote:Share2} />{mode==='notes'?t.notes:t.share} · {surah}:{ayah}</h2>
    <AyahDialogButton language={language} disabled={busy&&mode==='notes'} onClick={()=>leave(onBack)}/>
   </header>
   <div className="p-4 overflow-y-auto min-h-0 flex-1 space-y-3" style={{overscrollBehavior:'contain'}}>
    {error&&<p role="alert" className="text-sm font-semibold whitespace-pre-wrap">{error}</p>}
    {status&&<p role="status" className="text-sm">{status}</p>}
    {!loaded&&!error&&<p>{t.busy}</p>}
    {mode==='notes'&&<>
     <p className="dialog-muted text-sm">{t.local}</p>
     {savedNote&&<button type="button" className={`${button} dialog-action--danger inline-flex items-center gap-1`} disabled={busy} onClick={()=>setConfirmDelete(true)}><DeleteIcon size={16}/>{t.delete}</button>}
     {confirmDelete&&<div className="dialog-surface-subtle p-2 border border-[var(--border-primary)] rounded-lg"><p>{t.deleteQuestion}</p><button type="button" className={`${button} dialog-action--danger`} disabled={busy} onClick={()=>void run(async()=>{await writeNote('');setNote('');setConfirmDelete(false);setStatus(t.deleted)})}>{t.confirmDelete}</button><button type="button" className={button} disabled={busy} onClick={()=>setConfirmDelete(false)}>{t.cancel}</button></div>}

    </>}
    {mode==='share'&&content&&<>
     <p className="dialog-muted text-sm">{t.hint}</p>
     {shareFields.map(key=>{const available=key==='similar'?content.similar.length>0:!!content[key];const label=key==='explanation'?t.translation:t[key];return <label key={key} className="flex gap-2 items-start text-sm"><input type="checkbox" disabled={!available||busy} checked={available&&include[key]} onChange={e=>setInclude(v=>({...v,[key]:e.target.checked}))}/><span>{label}{!available&&` — ${t.missing}`}</span></label>})}
     <label className="flex gap-2 items-start text-sm"><input type="checkbox" checked={includeNote&&!!savedNote} disabled={!savedNote||busy} onChange={e=>setIncludeNote(e.target.checked)}/><span>{t.noteShare}{!savedNote&&` — ${t.emptyNote}`}</span></label>
     <p className="dialog-heading font-bold text-sm">{t.preview}</p>
     <div data-share-preview className="dialog-surface-subtle space-y-5 whitespace-pre-wrap break-words rounded-lg p-3 border border-[var(--border-primary)] text-base leading-relaxed">
      {sections.map(({ key, text, sourceName }) => key === 'similar' ? (
       <div key={key} className="space-y-3">
        <p dir="auto">{t.similar}</p>
        {content.similar.map(verse => (
         <div key={`${verse.surah}:${verse.ayah}`}>
          <p dir="auto">{verse.heading}</p>
          <p dir="rtl" lang="ar">{verse.text}</p>
          <AyahPronunciation language={language} surah={verse.surah} ayah={verse.ayah} />
         </div>
        ))}
       </div>
      ) : (
       <div key={key} dir="auto">
        {text}
        {key === 'verse' && <AyahPronunciation language={language} surah={surah} ayah={ayah} />}
        {sourceName && <TafsirSourceCredit name={sourceName} language={notesLocale(language)} />}
       </div>
      ))}
     </div>
     <button type="button" className={`${button} dialog-action--primary w-full`} disabled={busy||!sharedText} onClick={()=>share('text')}><Share2 size={16} className="inline"/> {t.shareText}{shared.text?' ✓':''}</button>
     <label className="flex gap-2 items-start text-sm"><input type="checkbox" checked={includeAudio} disabled={busy} onChange={e=>setIncludeAudio(e.target.checked)}/><span>{t.audioOption} · {reader}</span></label>
     {includeAudio&&<p role="status" className="dialog-muted text-sm">{audioLoading?t.audioLoading:audio?t.ready:''}</p>}
     {audioError&&<p role="alert" className="text-sm font-semibold">{audioError}</p>}
     <button type="button" className={`${button} w-full`} disabled={busy||!audio||!includeAudio} onClick={()=>share('audio')}><Share2 size={16} className="inline"/> {t.shareAudio}{shared.audio?' ✓':''}</button>
    </>}
   </div>
   {mode==='notes'&&<footer ref={noteComposer} data-note-composer className="shrink-0 border-t border-[var(--border-primary)] p-2 space-y-2">
    <span className="sr-only">{t.editNote}</span>
    <textarea aria-label={t.notes} placeholder={t.placeholder} value={note} onFocus={rememberNotePlacement} onChange={e=>{const value=e.target.value;setNote(value);setStatus('');setError('')}} maxLength={NOTE_MAX_LENGTH} disabled={!loaded||busy} rows={3} className="w-full p-2 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] text-[var(--text-primary)] text-base" style={{resize:'none',maxHeight:keyboardReduced?viewport.height/(scale*4):undefined}}/>
    <button type="button" className={`${button} dialog-action--primary w-full`} disabled={!loaded||busy} onClick={()=>void run(async()=>{await persist();await closeAfterKeyboard(onClose)})}><StickyNote size={16} className="inline"/> {t.save}</button>
    <p role="status" aria-live="polite" className="text-sm font-bold min-h-5">{status===t.saved?`✓ ${t.saved}`:busy?t.busy:''}</p>
   </footer>}
  </section>
 </div>;
}
