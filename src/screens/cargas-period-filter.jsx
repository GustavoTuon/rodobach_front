import React from 'react';
import './cargas-period-filter.css';
export function cargasPeriodRange(kind,today=new Date().toLocaleDateString('en-CA',{timeZone:'America/Sao_Paulo'})){
  if(kind==='all')return {dateFrom:'',dateTo:''};
  const date=new Date(`${today}T12:00:00Z`);
  if(kind==='week')date.setUTCDate(date.getUTCDate()-6);
  return {dateFrom:kind==='month'?`${today.slice(0,7)}-01`:date.toISOString().slice(0,10),dateTo:today};
}
export function CargasPeriodFilter({value,onChange,kind,statusFiltered,onAllStatuses}){
  const invalid=value.dateFrom&&value.dateTo&&value.dateFrom>value.dateTo;
  return <section className="cv2-period" aria-label="Filtrar por período"><div className="cv2-period-fields"><label>Data inicial<input type="date" value={value.dateFrom} max={value.dateTo||undefined} onChange={e=>onChange({...value,dateFrom:e.target.value})}/></label><label>Data final<input type="date" value={value.dateTo} min={value.dateFrom||undefined} onChange={e=>onChange({...value,dateTo:e.target.value})}/></label><div className="cv2-period-shortcuts">{[['today','Hoje'],['week','Últimos 7 dias'],['month','Este mês'],['all','Todo o período']].map(([key,label])=><button type="button" className="btn" key={key} onClick={()=>onChange(cargasPeriodRange(key))}>{label}</button>)}</div></div><p>Data {kind==='cargas'?'da carga':'da viagem'} informada no cadastro, incluindo o dia final. Combine com a busca e os filtros abaixo. Os indicadores superiores mostram o total geral.</p>{(value.dateFrom||value.dateTo)&&statusFiltered&&<p className="cv2-period-warning">Há filtros de situação ativos que podem ocultar cargas já entregues ou em trânsito. <button type="button" className="btn" onClick={onAllStatuses}>Consultar todas as situações</button></p>}{invalid&&<p role="alert">A data inicial deve ser anterior ou igual à data final.</p>}</section>;
}
