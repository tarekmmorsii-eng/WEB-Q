import React,{useEffect,useId,useRef} from 'react';
import { FileX, X } from 'lucide-react';
import ModalTitleIcon from './ModalTitleIcon';
export default function LibraryDeleteAllDialog({title,message,confirmLabel,cancelLabel,closeLabel,busy,onConfirm,onCancel,error}:{title:string;message:string;confirmLabel:string;cancelLabel:string;closeLabel:string;busy:boolean;error?:string;onConfirm:()=>void;onCancel:()=>void}) {
 const titleId=useId(),messageId=useId(),panel=useRef<HTMLDivElement>(null),cancel=useRef<HTMLButtonElement>(null);
 useEffect(()=>{const previous=document.activeElement as HTMLElement;cancel.current?.focus();return()=>{if(previous?.isConnected)previous.focus()}},[]);
 return <div className="app-modal dialog-harmonized fixed inset-0 z-[1200] flex" onPointerDown={e=>e.stopPropagation()}>
  <div ref={panel} role="alertdialog" aria-modal="true" aria-labelledby={titleId} aria-describedby={messageId} className="library-bulk-confirm modal-size-small" onKeyDown={e=>{
   if(e.key==='Escape'&&!busy){e.stopPropagation();onCancel()}
   if(e.key==='Tab'){const buttons=[...panel.current!.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')];if(!buttons.length){e.preventDefault();return}const first=buttons[0],last=buttons.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus()}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}}
  }}>
   <header className="flex items-center justify-between gap-2 mb-3"><h3 id={titleId} className="modal-branded-title"><ModalTitleIcon icon={FileX}/>{title}</h3><button type="button" className="modal-standard-close" aria-label={closeLabel} onClick={onCancel} disabled={busy}><X aria-hidden="true"/></button></header><p id={messageId}>{message}</p>{error&&<p role="alert">{error}</p>}
   <div><button type="button" className="library-danger" disabled={busy} onClick={onConfirm}>{confirmLabel}</button><button ref={cancel} type="button" disabled={busy} onClick={onCancel}>{cancelLabel}</button></div>
  </div>
 </div>;
}
