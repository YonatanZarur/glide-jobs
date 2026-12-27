export function usageText(ai={}){
 const {calls=0,input=0,output=0,cost=0,unknown=0,unpriced=0}=ai
 const estimate=unknown||unpriced?'estimate incomplete':'est. $'+(cost?cost.toFixed(6):'0.00')
 return calls+' AI call'+(calls===1?'':'s')+' · '+(input+output)+' reported tokens ('+input+' in, '+output+' out) · '+estimate+(unknown?' · '+unknown+' missing usage':'')
}
