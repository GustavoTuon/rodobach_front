import React from 'react';
import './fuel-navigation.css';
export function FuelNavigation({value,onChange,alerts}) {
  const extra=['graficos','tabela','matriz'].includes(value);
  return <nav className="fuel-nav" aria-label="Análises de abastecimento">
    <div className="fuel-nav-main">
      <button type="button" aria-pressed={value==='veiculos'} onClick={()=>onChange('veiculos')}>Consumo</button>
      <button type="button" aria-pressed={value==='km'} onClick={()=>onChange('km')}>Conferência de KM{alerts!=null && <span className={alerts>0?'has-alerts':''} aria-label={`${alerts} dias para conferir`}>{alerts}</span>}</button>
    </div>
    <label className={`fuel-nav-extra${extra?' active':''}`}><span>Outras análises</span><select aria-label="Outras análises" value={extra?value:''} onChange={e=>{if(e.target.value)onChange(e.target.value);}}><option value="" disabled>Selecionar visualização</option><option value="graficos">Gráficos</option><option value="tabela">Comparativo de postos</option><option value="matriz">Matriz de postos</option></select></label>
  </nav>;
}
