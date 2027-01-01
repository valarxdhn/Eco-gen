"use client";
import {findPlaces} from "@/lib/citizenPlaces";
import {useId,useState,useSyncExternalStore,useMemo,useImperativeHandle} from "react";
import {Search} from "lucide-react";
import {hasSavedPlace,savePlace,comparePage} from "@/lib/selectedPlace";

const subscribe=()=>()=>{};
const browserReady=()=>true;
const serverReady=()=>false;

export function PlaceSearch({ref,places,district="",onChange,onChoose,kn,placeholder,empty,compact=false}) {
  // Only notify the surrounding dashboard whether a search is in progress.
  const [value,setValue]=useState("");
  const options=useMemo(()=>findPlaces(places,value,district),[places,value,district]);
  const id=useId();
  const ready=useSyncExternalStore(subscribe,browserReady,serverReady);
  const [index,setIndex]=useState(-1);
  const open=Boolean(value.trim() && options.length);
  const active=open && options[index] ? id+"-"+index : undefined;
  useImperativeHandle(ref,()=>({clear(){setValue("");setIndex(-1);}}),[]);
  function change(text){
    setIndex(-1);
    setValue(text);
    onChange(Boolean(text.trim()));
  }
  function choose(place){setIndex(-1);onChoose(place)}
  return <>
    <label className={compact?"eco-field home-search":"eco-field"}><span className={compact?"sr-only":undefined}>{kn?"ಜಿಲ್ಲೆ, ತಾಲ್ಲೂಕು ಅಥವಾ ಗ್ರಾಮದ ಹೆಸರಿನಿಂದ ಹುಡುಕಿ":"Search by district, taluk or village"}</span>
      {compact && <Search size={20} aria-hidden="true"/>}
      <input className="eco-select w-full" role="combobox" aria-autocomplete="list" type="search"
        autoComplete="off" aria-expanded={open} aria-controls={id} aria-activedescendant={active}
        disabled={!ready} placeholder={ready?placeholder:(kn?"ಹುಡುಕಾಟ ಸಿದ್ಧವಾಗುತ್ತಿದೆ…":"Preparing search…")} value={value} onChange={e=>change(e.target.value)}
        onKeyDown={e=>{
          if(e.nativeEvent.isComposing) return;
          if(e.key==="Escape"){e.preventDefault(); change("");return}
          if(!open) return;
          if(e.key==="Enter"){e.preventDefault();choose(options[index] || options[0]);return}
          if(!["ArrowUp","ArrowDown"].includes(e.key)) return;
          e.preventDefault();
          const next=e.key==="ArrowDown"?(index+1)%options.length:index<=0?options.length-1:index-1;
          setIndex(next);
          document.getElementById(id+"-"+next)?.scrollIntoView({block:"nearest"});
        }}/>
    </label>
    <div role="listbox" id={id} aria-label={kn?"ಹೊಂದುವ ಸ್ಥಳಗಳು":"Matching places"} hidden={!open}>
      {open && options.map((p,i)=><button className="eco-page-action" key={p.id} id={id+"-"+i}
        type="button" tabIndex={-1} role="option" aria-selected={i===index} onClick={()=>choose(p)}>
        {kn && p.native ? p.native+" · ":""}{p.label}
      </button>)}
    </div>
    {value.trim() && <p role="status">{open?options.length+(kn?" ಸ್ಥಳಗಳು":" matches"):empty}</p>}
  </>;
}

export function PlaceMemory({place,kn,onForget,samples}) {
  const saved=useSyncExternalStore(subscribe,hasSavedPlace,serverReady);
  const [message,setMessage]=useState("");
  function compare(){
    const result=comparePage(place,samples,true);
    setMessage(!result?(kn?"ಮೊದಲು ಈ ಸ್ಥಳವನ್ನು ಉಳಿಸಿ":"Remember this place first"):
      result.first?(kn?"ಮುಂದಿನ ಹೋಲಿಕೆಗಾಗಿ ಈ ಪಟ್ಟಿಯನ್ನು ಉಳಿಸಲಾಗಿದೆ":"List saved for comparison next visit"):
      (kn?"ಪಟ್ಟಿಗೆ ಸೇರಿದವು":"New to list")+" "+result.added+" · "+(kn?"ಬದಲಾದವು":"Changed")+" "+result.changed+" · "+(kn?"ಪಟ್ಟಿಯಿಂದ ಹೊರಹೋದವು":"Left list")+" "+result.left);
  }
  function update(value){
    if(!savePlace(value)){setMessage(kn?"ಉಳಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ":"Browser storage unavailable");return}
    setMessage(value?(kn?"ಈ ಸಾಧನದಲ್ಲಿ ಉಳಿಸಲಾಗಿದೆ":"Saved on this device"):(kn?"ಉಳಿಸಿದ ಸ್ಥಳ ತೆರವುಗೊಂಡಿದೆ":"Saved place removed"));
    if(!value) onForget();
  }
  if(!place.district && !saved && !message) return null;
  return <div className="flex flex-wrap gap-2 items-center">
    {place.district && <button className="eco-page-action" type="button" onClick={()=>update(place)}>{kn?"ಈ ಸಾಧನದಲ್ಲಿ ಸ್ಥಳ ಉಳಿಸಿ":"Remember this place on this device"}</button>}
    {saved && <button type="button" className="eco-page-action" onClick={()=>update(null)}>{kn?"ಉಳಿಸಿದ ಸ್ಥಳ ಮರೆತುಬಿಡಿ":"Forget saved place"}</button>}
    {samples?.length>0 && <details>
      <summary>{kn?"ಹಿಂದಿನ ಪಟ್ಟಿಗೆ ಹೋಲಿಸಿ":"Changes since last comparison"}</summary>
      <p>{kn?"ಕಾಣುವ ಐದು ಮಾದರಿಗಳವರೆಗೆ ಮಾತ್ರ. ಹೊಸ ಪ್ರಕಟಣೆ, ತಿದ್ದುಪಡಿ ಅಥವಾ ಮರು ಆಮದು ಖಚಿತಪಡಿಸಲು ಸಾಧ್ಯವಿಲ್ಲ.":"Up to five displayed samples only. Changes in this list cannot establish new publication, correction or re-import."}</p>
      <button type="button" onClick={compare}>{kn?"ಹೋಲಿಸಿ ಈ ಪಟ್ಟಿಯನ್ನು ಸಾಧನದಲ್ಲಿ ಉಳಿಸಿ":"Compare and save this list on device"}</button>
    </details>}
    {message && <span role="status">{message}</span>}
  </div>;
}
