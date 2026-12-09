import React from 'react';
import './fuel-km-review.css';
const km = value => value == null ? '—' : Number(value).toLocaleString('pt-BR');
const date = value => value ? value.split('-').reverse().join('/') : 'Sem referência';
function Records({title, rows=[]}) {
  return <section className="fkr-records"><h4>{title}</h4>{rows.length ? rows.map((r,i)=><div key={`${r.empresa}:${r.id}:${i}`}><strong>Abast. {r.id} · Empresa {r.empresa || '—'}</strong><span>{date(r.data)} · {r.postoNome || 'Posto não informado'}</span><span>Hodômetro: <b>{km(r.odometro)} km</b>{r.cicloHodometro != null && ` · Ciclo ${r.cicloHodometro}`}</span></div>) : <p>Nenhum registro anterior encontrado nos filtros.</p>}</section>;
}
export function FuelKmReview({data,period}) {
  const [search,setSearch]=React.useState('');
  if (!data) return <div className="fkr-panel" role="status">A conferência de KM não está disponível nesta consulta. Recarregue após atualizar o servidor.</div>;
  const alerts=data.alertas.filter(r=>r.placa.replace(/[^A-Z0-9]/g,'').includes(search.toUpperCase().replace(/[^A-Z0-9]/g,'')));
  return <section className="fkr-panel" aria-label="Conferência de hodômetros">
    <header><div><h2>Conferência de KM por dia</h2><p>{date(period?.startDate)} a {date(period?.endDate)} · Mesmos filtros da análise</p></div><label>Buscar placa<input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Ex.: ABC1D23" /></label></header>
    <div className="fkr-metrics"><div><strong>{data.veiculosComAlerta}</strong><span>veículos para conferir</span></div><div><strong>{data.regressoes}</strong><span>dias com regressão de KM</span></div><div><strong>{data.semKm}</strong><span>registros sem KM válido</span></div><div><strong>{data.diasComparaveis} / {data.dias}</strong><span>dias com referência válida</span></div></div>
    <p className="fkr-method">Comparamos o menor hodômetro de cada dia com o maior do dia anterior com leitura válida, sem usar hora ou ordem de lançamento. A referência pode ser anterior ao período. Filtros de combustível, frota, empresa e posto também restringem a comparação. Leituras ausentes, zeradas ou negativas são sinalizadas separadamente e não servem como referência de KM.</p>
    {data.semReferencia>0 && <p className="fkr-method">{data.semReferencia} dia(s) sem leitura anterior disponível. Ausência de alerta não confirma que todos os KMs estejam corretos.</p>}
    {!alerts.length ? <div className="fkr-empty" role="status">{search ? 'Nenhum alerta para a placa pesquisada.' : data.dias ? 'Nenhuma regressão entre dias ou KM ausente identificado neste recorte.' : 'Nenhum abastecimento encontrado no período e filtros selecionados.'}</div> : alerts.map(day=><article className="fkr-alert" key={`${day.placa}:${day.data}`}>
      <div className="fkr-alert-title"><h3>{day.placa}</h3><span>{day.regressao ? 'Hodômetro regrediu entre dias' : 'KM ausente, zero ou negativo'}{day.regressao && day.semKm>0 ? ' · Também há KM inválido' : ''}</span></div>
      <div className="fkr-comparison"><div><span>Dia anterior · {date(day.anterior?.data)}</span><strong>{km(day.anterior?.maiorKm)} km</strong><small>Maior hodômetro do dia</small></div><div><span>Dia em conferência · {date(day.data)}</span><strong>{km(day.menorKm)} km</strong><small>Menor hodômetro válido do dia</small></div>{day.regressao && <div><span>Diferença</span><strong className="fkr-negative">{km(day.diferenca)} km</strong><small>Conferir os dois dias</small></div>}</div>
      <details><summary>Ver abastecimentos para conferir</summary><div className="fkr-details"><Records title="Dia anterior" rows={day.anterior?.registros}/><Records title="Dia em conferência" rows={day.registros}/></div></details>
    </article>)}
    <p className="fkr-method">Confira comprovantes, data efetiva do abastecimento e eventual troca ou reinício do hodômetro. O erro pode estar em qualquer um dos dois dias. Esta conferência não altera registros no ERP.</p>
  </section>;
}
