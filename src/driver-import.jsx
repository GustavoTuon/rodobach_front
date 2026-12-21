import React,{useState} from 'react';

export default function DriverImport({onImported}) {
  const [rows,setRows]=useState(null),[selected,setSelected]=useState([]),[password,setPassword]=useState('');
  const [busy,setBusy]=useState(false),[error,setError]=useState(''),[result,setResult]=useState(null);
  async function load() {
    setBusy(true);setError('');
    try {
      const [data,users]=await Promise.all([window.RB_API.listMotoristasTelemetria(),window.RB_API.listUsuarios()]);
      const linked=new Set(users.usuarios.map(user=>user.telemetria_motorista_id));
      setRows(data.motoristas.filter(row=>!linked.has(row.id)));setSelected([]);setResult(null);
    } catch(error) {setError(error.message);} finally {setBusy(false);}
  }
  async function submit(event) {
    event.preventDefault();setBusy(true);setError('');
    try {
      const data=await window.RB_API.importDrivers({driverIds:selected,initialPassword:password});
      setResult(data);setPassword('');setRows(null);setSelected([]);onImported();
    } catch(error) {setError(error.message);} finally {setBusy(false);}
  }
  return <section className="card" style={{padding:20,marginBottom:20}}>
    <h2>Acesso dos motoristas</h2>
    <p>Importe os nomes identificados na telemetria Trucks. O login será primeiro.ultimo; nomes repetidos recebem um número. Acesso exclusivo à manutenção plantão e ao veículo vinculado.</p>
    <button className="btn" disabled={busy} onClick={load}>{busy?'Aguarde…':'Consultar motoristas para importar'}</button>
    {error && <p role="alert">{error}</p>}
    {rows && <form onSubmit={submit} style={{marginTop:16}}>
      <p>Selecione quem receberá acesso. Sem placa confirmada, o cadastro é permitido, mas os lançamentos ficam bloqueados até a identificação na telemetria.</p>
      <div style={{maxHeight:300,overflow:'auto'}}>{rows.length===0?<p>Nenhum motorista novo disponível.</p>:rows.map(row=><label key={row.id} style={{display:'block',padding:8}}>
        <input type="checkbox" disabled={busy} checked={selected.includes(row.id)} onChange={e=>setSelected(previous=>e.target.checked?[...previous,row.id]:previous.filter(id=>id!==row.id))}/>
        {' '}{row.nome} · {row.plate || 'Sem placa confirmada'} <small>· ID {row.id}</small>
      </label>)}</div>
      <label style={{display:'block',margin:'16px 0'}}>Senha inicial para os selecionados <input type="password" autoComplete="new-password" minLength={8} maxLength={72} required value={password} disabled={busy} onChange={e=>setPassword(e.target.value)}/></label>
      <p>A troca desta senha será obrigatória no primeiro acesso. Contas existentes não terão a senha alterada.</p>
      <button className="btn primary" disabled={busy || !selected.length}>Criar acesso para {selected.length} motorista(s)</button>
    </form>}
    {result && <div role="status"><p>{result.created.length} acesso(s) criado(s); {result.skipped.length} já existente(s).</p>
      <table><thead><tr><th>Motorista</th><th>Login</th></tr></thead><tbody>{result.created.map(row=><tr key={row.id}><td>{row.nome}</td><td>{row.login}</td></tr>)}</tbody></table>
    </div>}
  </section>;
}
