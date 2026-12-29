import React,{useEffect,useRef,useState} from 'react';
import './audit-history.css';

const labels={
  doc_placas:'Documento da placa conferido',doc_antt:'ANTT conferida',doc_conta_deposito:'Conta de depósito conferida',doc_chave_pix:'Chave Pix conferida',doc_cnh_motorista:'CNH conferida',doc_consulta_motorista:'Consulta do motorista conferida',doc_comprovante_residencia:'Comprovante de residência conferido',doc_numero_motorista:'Telefone do motorista conferido',
  description:'Descrição',quantity:'Quantidade',extras:'Itens extras',reviewed:'Conferido',catalogId:'Item do catálogo',local_despesa:'Local da despesa',cliente_nota:'Cliente da nota',perfil_autor:'Perfil do autor',origem:'Origem',portal_devolucao:'Devolução para correção',
  anexos_alterados:'Anexos alterados',excluido_por:'Excluído por',
  placa:'Placa',placa_veiculo:'Placa',motorista:'Motorista',valor:'Valor',valor_cliente:'Valor do cliente',valor_motorista:'Valor do motorista',
  data:'Data',data_despesa:'Data da despesa',hora_despesa:'Hora da despesa',data_pagamento:'Data do pagamento',servico:'Tipo de despesa',subtipo:'Subtipo',
  fornecedor:'Fornecedor',fornecedor_codigo:'Código do fornecedor',fornecedor_empresa:'Empresa do fornecedor',documento:'Documento fiscal',documento_erp:'Documento ERP',documentos_erp:'Documentos ERP',
  observacao:'Observação',observacoes:'Observações',reembolso:'Reembolso',pago:'Pago',lancado:'Lançado no ERP',status:'Situação',situacao:'Situação',
  customer:'Cliente',document:'Documento',receivedDate:'Data do recebimento',note:'Observação',erpDocument:'Vínculo ERP',company:'Empresa',series:'Série',code:'Código',number:'Número',
  forma_pagamento_nome:'Forma de pagamento',forma_pagamento_codigo:'Código da forma de pagamento',forma_pagamento_empresa:'Empresa da forma de pagamento',
  conferido_login:'Conferido por',conferido_em:'Data da conferência',conferido_por:'Usuário da conferência',justificativa_sem_nota:'Justificativa sem nota',justificativa_correcao:'Justificativa da correção',
  excluido_em:'Data da exclusão',excluido_login:'Excluído por',motivo_exclusao:'Motivo da exclusão',
  comprovante_foto:'Nota anexada',painel_foto:'Foto do painel',bomba_foto:'Foto da bomba',
  litros:'Litros',hodometro:'Hodômetro',valor_combustivel:'Valor do combustível',combustivel_tipo:'Combustível',arla_litros:'Litros de Arla',arla_valor:'Valor de Arla',
  descarga:'Descarga',trip:'Viagem',cte:'CT-e / orçamento',reimbursement:'Reembolso previsto',customerName:'Cliente',type:'Tipo',
  pendencia_devolucao:'Devolução',amount:'Valor',reason:'Motivo',settledDate:'Data da baixa',
  itinerario:'Itinerário',cargas:'Cargas vinculadas',carga_id:'Carga',paradas:'Paradas',documentos:'Documentos',
  codigo_carga:'Código da carga',numero_viagem:'Número da viagem',tipo_propriedade:'Tipo de veículo',km_viagem:'Quilometragem',numero_motorista:'Telefone do motorista',
  cnh_motorista:'CNH do motorista',antt_veiculo:'ANTT',conta_deposito:'Conta de depósito',chave_pix:'Chave Pix',rota_maps_url:'Rota',
  acompanhamento:'Acompanhamento',previsao:'Previsão de entrega',previsaoCarregamento:'Previsão de carregamento',historico:'Registros de acompanhamento',
  cliente:'Cliente',cliente_final:'Cliente final',tomador_servico:'Tomador',vendedor:'Vendedor',cidade_origem:'Origem',uf_origem:'UF de origem',cidade_destino:'Destino',uf_destino:'UF de destino',
  peso_kg:'Peso (kg)',material:'Material',volumes:'Volumes',condicao_pagamento:'Condição de pagamento',responsavel_erp:'Responsável',nome:'Nome',
  motorista_usuario_id:'Conta do motorista',viagem_portal_id:'Viagem do portal',viagem_despesa:'Viagem da despesa',numero_fogo:'Número de fogo do pneu',pneu_vinculado:'Pneu vinculado',
  tipo_documento:'Tipo de documento',numero_documento:'Número do documento',serie_documento:'Série do documento',empresa_documento:'Empresa do documento',
  ordem:'Ordem',cidade:'Cidade',uf:'UF',endereco:'Endereço',nf:'Nota fiscal',bonificacao:'Bonificação',dados_pagamento:'Dados para pagamento',holderName:'Titular',pixKey:'Chave Pix',
};
const ignored=new Set(['id','signature','criado_em','criado_por_id','criado_por_login','atualizado_em','atualizado_por_id','atualizado_por_login','revisao','usuario_id','usuario_login']);
const moneyFields=new Set(['valor','valor_cliente','valor_motorista','valor_combustivel','arla_valor','amount']);
const enums={recebido:'Recebido',cobrado:'Cobrado / aguardando recebimento',a_cobrar:'A cobrar',nao_aplicavel:'Sem reembolso',aguardando_cte:'Aguardando CT-e',aguardando_viagem:'Aguardando viagem',em_transito:'Em trânsito',entregue:'Entregue',cancelado:'Cancelado',sem_documento:'Sem documento',nf_produto:'Nota de produto',nf_servico:'Nota de serviço'};
const stable=value=>JSON.stringify(value && typeof value==='object' && !Array.isArray(value)?Object.fromEntries(Object.keys(value).sort().map(key=>[key,JSON.parse(stable(value[key]))])):value ?? null);
const label=key=>labels[key] || key.replaceAll('_',' ');
function flatten(value,path='',result={}){
  if(value && typeof value==='object' && !Array.isArray(value)){
    for(const [key,item] of Object.entries(value))if(!ignored.has(key))flatten(item,path?`${path}.${key}`:key,result);
  }else if(path)result[path]=value;
  return result;
}
export function auditChanges(before,after){
  const old=flatten(before),current=flatten(after);
  return [...new Set([...Object.keys(old),...Object.keys(current)])].filter(key=>stable(old[key])!==stable(current[key])).map(key=>({key,label:key.split('.').map(label).join(' › '),before:old[key],after:current[key]}));
}
function display(value,key){
  if(value===null || value===undefined || value==='')return 'Não informado';
  if(typeof value==='boolean')return value?'Sim':'Não';
  if(moneyFields.has(key.split('.').at(-1)) && Number.isFinite(Number(value)))return Number(value).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
  if(Array.isArray(value))return value.length?value.map(item=>typeof item==='object'?Object.entries(item).filter(([k])=>!ignored.has(k)).map(([k,v])=>`${label(k)}: ${display(v,k)}`).join(' · '):String(item)).join('\n'):'Nenhum';
  if(/^\d{4}-\d{2}-\d{2}$/.test(String(value)))return String(value).split('-').reverse().join('/');
  return enums[value] || String(value);
}
const events={create:'Cadastro',edit:'Alteração',delete:'Exclusão',document:'Documentos atualizados',itinerary:'Itinerário atualizado',status:'Controle atualizado',check:'Conferência',uncheck:'Conferência desfeita',correct_amount:'Correção de valor',open_repayment:'Devolução registrada',settle_repayment:'Devolução baixada',not_loaded:'Não carregada',reopen:'Reabertura'};
export function AuditEntries({items}){
  return <div className="audit-entries">{items.map((item,index)=>{
    const changes=auditChanges(item.antes,item.depois);
    return <article className="audit-entry" key={item.id || index}>
      <header><strong>{events[item.evento] || item.evento}</strong><span>{item.usuario_login || 'Autor não registrado'}</span><time>{new Date(item.ocorrido_em).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'})} (Brasília)</time></header>
      {item.registro_id && <p>{item.entidade==='despesa'?`Despesa · ${(item.depois || item.antes)?.placa || 'Sem placa'} · ${display((item.depois || item.antes)?.data_despesa,'data_despesa')}`:(item.depois || item.antes)?.numero_viagem || (item.depois || item.antes)?.codigo_carga || `${item.entidade} ${item.registro_id}`}</p>}
      {changes.length?<div className="audit-table-scroll"><table><thead><tr><th>Campo alterado</th><th>Antes</th><th>Depois</th></tr></thead><tbody>{changes.map(change=><tr key={change.key}><th scope="row">{change.label}</th><td>{display(change.before,change.key)}</td><td>{display(change.after,change.key)}</td></tr>)}</tbody></table></div>:<p>Evento registrado sem mudança nos campos exibidos.</p>}
    </article>;
  })}</div>;
}
export default function OperationHistory({entity,id}){
  const [data,setData]=useState(null),[error,setError]=useState(''),[loading,setLoading]=useState(false),[attempt,setAttempt]=useState(0);
  const version=useRef(0),busy=useRef(false);
  useEffect(()=>{
    const request=++version.current;setData(null);setError('');setLoading(true);busy.current=true;
    Promise.resolve().then(()=>window.RB_API.operationHistory(entity,id)).then(result=>{if(request===version.current)setData(result);})
      .catch(()=>{if(request===version.current)setError('Não foi possível carregar a auditoria.');})
      .finally(()=>{if(request===version.current){setLoading(false);busy.current=false;}});
    return()=>{version.current++;};
  },[entity,id,attempt]);
  async function more(){
    if(busy.current || !data.next)return;
    const request=version.current;busy.current=true;setLoading(true);setError('');
    try{const result=await window.RB_API.operationHistory(entity,id,data.next);if(request===version.current)setData(current=>({...result,history:[...current.history,...result.history]}));}
    catch{if(request===version.current)setError('Não foi possível carregar os registros anteriores.');}
    finally{if(request===version.current){busy.current=false;setLoading(false);}}
  }
  return <section aria-label="Auditoria de alterações"><p>Usuário, data e alterações registradas automaticamente. {entity==='despesa'?'Inclui os históricos de despesas já registrados.':'O histórico começa com a ativação do recurso.'} Alterações feitas diretamente no ERP não aparecem aqui.</p>
    {data && (data.history.length?<AuditEntries items={data.history}/>:<p>Nenhuma alteração registrada neste histórico.</p>)}
    {loading && <p role="status">Carregando auditoria…</p>}
    {error && <p role="alert">{error} {!data && <button className="btn" onClick={()=>setAttempt(n=>n+1)}>Tentar novamente</button>}</p>}
    {data?.next && <button className="btn" disabled={loading} onClick={more}>Carregar anteriores</button>}
  </section>;
}
