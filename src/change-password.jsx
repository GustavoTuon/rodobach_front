import React, {useState} from 'react';

export default function ChangePassword({onComplete,onLogout}) {
  const [current,setCurrent]=useState(''), [password,setPassword]=useState(''), [confirmation,setConfirmation]=useState('');
  const [busy,setBusy]=useState(false), [error,setError]=useState('');
  async function submit(event) {
    event.preventDefault(); setError('');
    if(password!==confirmation) return setError('As senhas não conferem.');
    setBusy(true);
    try {onComplete(await window.RB_AUTH.changePassword(current,password));}
    catch(error) {setError(error.message);}
    finally {setBusy(false);}
  }
  return <main style={{maxWidth:440,margin:'8vh auto',padding:24}}>
    <h1>Crie sua senha</h1><p>Antes de acessar seu veículo, substitua a senha inicial por uma senha pessoal com pelo menos 8 caracteres.</p>
    <form onSubmit={submit} style={{display:'grid',gap:16}}>
      <label>Senha inicial<input style={{display:'block',width:'100%'}} type="password" autoComplete="current-password" required value={current} onChange={e=>setCurrent(e.target.value)}/></label>
      <label>Nova senha<input style={{display:'block',width:'100%'}} type="password" autoComplete="new-password" minLength={8} maxLength={72} required value={password} onChange={e=>setPassword(e.target.value)}/></label>
      <label>Confirme a nova senha<input style={{display:'block',width:'100%'}} type="password" autoComplete="new-password" required value={confirmation} onChange={e=>setConfirmation(e.target.value)}/></label>
      {error && <p role="alert">{error}</p>}
      <button className="btn primary" disabled={busy}>{busy?'Salvando…':'Salvar senha e continuar'}</button>
      <button className="btn" type="button" disabled={busy} onClick={onLogout}>Sair</button>
    </form>
  </main>;
}
