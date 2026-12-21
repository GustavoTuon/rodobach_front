import React,{useEffect,useId,useRef,useState} from 'react';

const paths={
  user:'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21v-2a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5v2',
  check:'m5 12 4 4L19 6',
  close:'m6 6 12 12M6 18 18 6',
  arrow:'M4 12h16m-6-6 6 6-6 6',
  search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 6 6',
  wallet:'M20 8V5a2 2 0 0 0-2-2L5 5a2 2 0 0 0 0 4h15v11H5a2 2 0 0 1-2-2V7m17 5h-4a2 2 0 0 0 0 4h4',
  back:'M9 4 4 9l5 5M4 9h10a6 6 0 0 1 0 12h-3',
};
export function Mark({icon}){
  return <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[icon]}/></svg>;
}

export default function RepaymentDriver({value,onChange,plate}){
  const id=useId(), list=useRef(null);
  const [open,setOpen]=useState(false);
  const [options,setOptions]=useState([]);
  const [active,setActive]=useState(-1);
  const [message,setMessage]=useState('');
  useEffect(()=>{
    if(!open)return;
    const q=value.trim();
    if(!q&&!plate)return;
    let current=true;
    setMessage('Buscando motoristas…');
    const timer=setTimeout(async()=>{
      try{
        const rows=await window.RB_API.searchRepaymentDrivers(q,plate);
        if(!current)return;
        setOptions(rows);
        setMessage(rows.length||!q?'':'Nenhum resultado. Você pode informar o nome completo.');
      }catch{
        if(current)setMessage('Busca indisponível. Digite o nome completo.');
      }
    },220);
    return ()=>{current=false;clearTimeout(timer);};
  },[open,value,plate]);
  function reset(){setActive(-1);setOptions([]);setMessage('');}
  function choose(row){onChange(row.name);setOpen(false);reset();}
  function keyboard(e){
    if(e.key==='Escape'&&open){
      e.preventDefault();e.stopPropagation();setOpen(false);reset();return;
    }
    if(e.key==='Enter'&&open&&options.length){
      e.preventDefault();if(active>=0)choose(options[active]);return;
    }
    if(!['ArrowDown','ArrowUp'].includes(e.key))return;
    e.preventDefault();setOpen(true);
    if(!options.length)return;
    const next=e.key==='ArrowDown'?(active+1)%options.length:active<=0?options.length-1:active-1;
    setActive(next);list.current?.children[next]?.scrollIntoView?.({block:'nearest'});
  }
  return <div className="rp-driver">
    <label htmlFor={id}>Motorista</label>
    <div className="rp-search"><Mark icon="search"/>
      <input id={id} required name="driver" role="combobox" maxLength={150} value={value} autoComplete="off"
        placeholder="Buscar por nome ou código" aria-autocomplete="list" aria-expanded={open&&options.length>0}
        aria-controls={id+'-list'} aria-activedescendant={active<0?undefined:id+'-'+active}
        onFocus={()=>setOpen(true)} onClick={()=>setOpen(true)}
        onBlur={()=>{setOpen(false);reset();}} onKeyDown={keyboard}
        onChange={e=>{reset();setOpen(true);onChange(e.target.value);}}/>
    </div>
    {open&&message&&<small role="status">{message}</small>}
    <div className="rp-options" id={id+'-list'} ref={list} role="listbox" aria-label="Motoristas" hidden={!open||!options.length}>
      {options.map((row,i)=><button key={row.code+'-'+i} id={id+'-'+i} type="button" role="option" tabIndex={-1}
        aria-selected={active===i} onMouseDown={e=>e.preventDefault()} onClick={()=>choose(row)}>
        <Mark icon="user"/><span>{row.name}<small>Cód. {row.code}{row.linked?' · Vinculado à placa '+plate:''}</small></span>
      </button>)}
    </div>
  </div>;
}
