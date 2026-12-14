// Umgebungsvariablen der Prüfskripte: ECHOFALL_<NAME>, der alte Name GIG_<NAME> gilt weiter (mit Hinweis).
const warned=new Set()
module.exports=name=>{
 const v=process.env['ECHOFALL_'+name];if(v!==undefined)return v
 const old=process.env['GIG_'+name]
 if(old!==undefined&&!warned.has(name)){warned.add(name);console.warn('Hinweis: GIG_'+name+' heißt jetzt ECHOFALL_'+name+'.')}
 return old
}
