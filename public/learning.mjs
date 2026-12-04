// Educational progress only. The units are non-transferable and have no monetary value.
export const lessons = [
 {id:'privacy',title:'Proteção de dados',question:'Qual informação nunca deve ser publicada no seu perfil?',options:['Uma especialidade profissional','Uma senha de acesso','Uma biografia profissional'],answer:1,points:10},
 {id:'consent',title:'Consentimento de imagem',question:'Antes de publicar uma fotografia de outra pessoa, o que é necessário?',options:['Autorização da pessoa e direitos de uso','Apenas um filtro na imagem','Nenhuma autorização'],answer:0,points:10},
 {id:'fraud',title:'Prevenção de golpes',question:'O que fazer quando alguém solicita um código de confirmação?',options:['Enviar imediatamente','Publicar o código','Não compartilhar e verificar a origem'],answer:2,points:10}
];
export const score = ledger => ledger.reduce((sum,item)=>sum+(typeof item.points==='number'?item.points:0),0);
export function completeLesson(ledger,id,answer,now=new Date().toISOString()){
 const lesson=lessons.find(item=>item.id===id);
 if(!lesson||!Number.isInteger(answer)||answer!==lesson.answer)return {ok:false,reason:'incorrect',ledger};
 if(ledger.some(item=>item.id===id))return {ok:false,reason:'duplicate',ledger};
 return {ok:true,ledger:[...ledger,{id,points:lesson.points,date:now}]};
}
