import {ecCategory,ecDocumentRows} from './cost-analysis-model.js';

const money=value=>Math.round((value+Number.EPSILON)*100)/100;
const number=value=>String(value??'').trim()===''?NaN:Number(value);
export const savingsDraft=()=>({kind:'maintenance',owner:'',evidence:'',reference:'',actual:'',km:'',litersPer100:'',liters:'',price:'',rate:'',cap:'',comparable:false,complete:false,quality:false});

// These are investigation candidates, never proof of efficiency or avoided costs.
export function savingsActions(rows,previous) {
  const groups=new Map();
  for(const [items,prior] of [[rows,false],[previous,true]])for(const row of items){
    const category=ecCategory(row);
    if(!['Combustível','Manutenção','Borracharia','Pneus'].includes(category)||!Number.isFinite(row.valor))continue;
    const key=JSON.stringify([row.placa||'',category]);
    if(!groups.has(key))groups.set(key,{key,plate:row.placa||'',category,current:0,previous:0,rows:[]});
    const group=groups.get(key);group[prior?'previous':'current']+=row.valor;
    if(!prior)group.rows.push(row);
  }
  return [...groups.values()].filter(group=>group.rows.length).map(group=>{
    const documents=ecDocumentRows(group.rows.filter(row=>row.valor>0));
    const descriptions=new Map();
    for(const row of documents){
      const key=String(row.descricao||'').trim().toLocaleLowerCase('pt-BR');
      if(key)descriptions.set(key,(descriptions.get(key)||0)+1);
    }
    const repeated=group.category!=='Combustível'&&[...descriptions.values()].some(count=>count>1);
    const growth=group.previous>0&&group.current>group.previous;
    const type=!group.plate?'missing':repeated?'repeat':growth?'growth':'review';
    return {...group,current:money(group.current),previous:money(group.previous),difference:money(group.current-group.previous),type,
      title:type==='missing'?'Identificar o veículo':type==='repeat'?'Conferir serviços com descrição repetida':type==='growth'?'Investigar aumento do custo':'Revisar oportunidade',
      guidance:type==='missing'?'Confira a origem e a placa antes de comparar veículos.':type==='repeat'?'Confira os documentos: podem ser serviços diferentes, parcelas ou retrabalho. Não há falha confirmada.':group.category==='Combustível'?'Separe preço do litro e consumo. Confira distância, rota, carga e os ciclos de abastecimento.':'Confira serviço, peças, garantia, preventiva e tempo parado. Uma quebra imprevista não comprova má gestão.',
      documents:documents.length};
  }).sort((a,b)=>({missing:0,repeat:1,growth:2,review:3}[a.type]-{missing:0,repeat:1,growth:2,review:3}[b.type])||b.current-a.current);
}

export function simulateSavings(draft) {
  const errors=[];
  const rate=number(draft.rate),cap=String(draft.cap??'').trim()===''?null:number(draft.cap);
  if(!['maintenance','fuel'].includes(draft.kind))errors.push('Escolha o tipo de economia.');
  if(!Number.isFinite(rate)||rate<0||rate>100)errors.push('Informe uma participação entre 0% e 100%.');
  if(cap!==null&&(!Number.isFinite(cap)||cap<0))errors.push('O teto deve ser zero ou positivo.');
  let expected,actual,litersSaved=null;
  if(draft.kind==='fuel'){
    const km=number(draft.km),baseline=number(draft.litersPer100),liters=number(draft.liters),price=number(draft.price);
    if(![km,baseline,liters,price].every(value=>Number.isFinite(value)&&value>0))errors.push('Informe KM, consumo de referência, litros consumidos e preço de referência positivos.');
    expected=km*baseline/100*price;actual=liters*price;litersSaved=km*baseline/100-liters;
  }else{
    expected=number(draft.reference);actual=number(draft.actual);
    if(!Number.isFinite(expected)||expected<=0||!Number.isFinite(actual)||actual<=0)errors.push('Informe valores positivos para o orçamento comparável e o custo final.');
  }
  if(!Number.isFinite(expected)||!Number.isFinite(actual)||Math.max(expected,actual)>1e12)errors.push('Revise os valores informados.');
  if(errors.length)return {ready:false,errors};
  const savings=money(expected-actual),eligible=Math.max(0,savings),commission=money(Math.min(eligible*rate/100,cap??Infinity));
  const pending=[];
  if(!draft.owner?.trim())pending.push('Identificar quem realizou a economia.');
  if(!draft.evidence?.trim())pending.push('Registrar documentos e como a referência foi definida.');
  if(!draft.comparable)pending.push('Conferir a comparabilidade e a referência definida antes da ação.');
  if(!draft.complete)pending.push('Conferir custos completos e ausência de dupla contagem.');
  if(!draft.quality)pending.push(draft.kind==='fuel'?'Validar o consumo, a operação e a segurança.':'Conferir qualidade, garantia e serviços necessários não adiados.');
  return {ready:true,errors:[],expected:money(expected),actual:money(actual),savings,commission,litersSaved,pending,reviewable:pending.length===0};
}
