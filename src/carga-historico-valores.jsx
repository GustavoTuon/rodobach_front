import React,{useEffect,useRef,useState} from 'react';

const money=value=>Number(value).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const date=value=>value?new Date(value).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'}):'Data não disponível';

export default function CargaHistoricoValores({id}) {
  const [result,setResult]=useState(null),[error,setError]=useState(''),[loading,setLoading]=useState(false);
  const [attempt,setAttempt]=useState(0);
  const version=useRef(0),busy=useRef(false);
  useEffect(()=>{
    const request=++version.current;
    setResult(null);setError('');setLoading(true);busy.current=true;
    Promise.resolve().then(()=>window.RB_API.getCargaHistoricoValores(id)).then(data=>{
      if(request===version.current)setResult(data);
    }).catch(()=>{if(request===version.current)setError('Não foi possível consultar o histórico.');})
      .finally(()=>{if(request===version.current){setLoading(false);busy.current=false;}});
    return()=>{version.current++;};
  },[id,attempt]);
  async function more(){
    if(busy.current || !result?.next)return;
    const request=version.current;
    busy.current=true;setLoading(true);setError('');
    try{
      const data=await window.RB_API.getCargaHistoricoValores(id,result.next);
      if(request===version.current)setResult(current=>({...data,items:[...current.items,...data.items]}));
    }catch{if(request===version.current)setError('Não foi possível carregar os registros anteriores.');}
    finally{if(request===version.current){busy.current=false;setLoading(false);}}
  }
  return <section aria-label="Histórico de valores da carga">
    <p>Alterações do valor lançado na Norte, com autor, data e valores anterior e novo. Alterações feitas diretamente no ERP não aparecem aqui.</p>
    <p className="cv2-muted">O histórico detalhado começa com a ativação deste recurso. Alterações anteriores não podem ser reconstruídas por esta tela.</p>
    {result && <>
      <div className="cv2-detail-grid">
        <div><span>Valor atual na Norte</span><b>{money(result.carga.valor)}</b></div>
        <div><span>Cadastro da carga</span><b>{result.carga.criadoPor || 'Autor não registrado'}</b><small>{date(result.carga.criadoEm)}</small></div>
        <div><span>Última atualização da carga</span><b>{result.carga.atualizadoPor || 'Autor não registrado'}</b><small>{date(result.carga.atualizadoEm)}</small></div>
      </div>
      <p className="cv2-muted">A última atualização pode se referir a outros dados da carga; ela não comprova alteração de valor.</p>
      {!result.items.length ? <p>Nenhuma alteração de valor registrada neste histórico.</p> : <div style={{overflowX:'auto'}}><table className="cv2-table">
        <thead><tr><th>Data (Brasília)</th><th>Usuário</th><th>Valor anterior</th><th>Valor novo</th></tr></thead>
        <tbody>{result.items.map(item=><tr key={item.id}><td>{date(item.data)}</td><td>{item.usuario || 'Autor não registrado'}</td><td>{item.valorAnterior===null?'Cadastro inicial':money(item.valorAnterior)}</td><td>{money(item.valorNovo)}</td></tr>)}</tbody>
      </table></div>}
      {result.next && <button className="btn" disabled={loading} onClick={more}>Carregar anteriores</button>}
    </>}
    {loading && <p role="status">Consultando histórico…</p>}
    {error && <p role="alert">{error} {!result && <button className="btn" onClick={()=>setAttempt(n=>n+1)}>Tentar novamente</button>}</p>}
  </section>;
}
