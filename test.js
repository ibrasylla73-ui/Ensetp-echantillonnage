const E=require('./public/engine.js');const S=require('./projet1_strates.json');
const s=E.sampleSize({N:480,z:1.96,p:.5,e:.05});console.log(s);
const vars=[
 {name:'Sexe',levels:[{label:'Homme',count:338},{label:'Femme',count:142}]},
 {name:'Diplôme',levels:[{label:'CAEMTP',count:108},{label:'CAESTP',count:184},{label:'Autres',count:188}]},
 {name:'Département',levels:[{label:'TI',count:265},{label:'TEG',count:90},{label:'EF',count:71},{label:'IS',count:13},{label:'PC',count:41}]},
 {name:'Statut',levels:[{label:'Etudiant',count:445},{label:'Professionnel',count:35}]}];
vars.forEach(v=>console.log(v.name,E.marginalTable(v,480,214).map(r=>r.label+':'+r.theo.toFixed(2)+'→'+r.kept).join(' | ')));
const st=E.strataFromCounts(S.map(r=>({id:r.id,levels:[r.sexe,r.dip,r.dept,r.statut],N:r.N})));
for(const m of['hamilton','marges']){const a=E.allocate(st,vars,214,m);
 const diff=st.map((x,i)=>[x.id,S[i].n,a.kept[i]]).filter(x=>x[1]!==x[2]);
 console.log(m,'balanced',a.balanced,'sum',a.kept.reduce((x,y)=>x+y),'diffs vs doc',JSON.stringify(diff));
 console.log(E.sumMarginals(st,vars,a.kept).map(t=>t.map(x=>x.label+'='+x.n).join(' ')).join(' / '));}
const ind=E.strataFromIndependence(vars,480);console.log(ind.length,ind.reduce((a,x)=>a+x.N,0).toFixed(2));
const a=E.allocate(ind,vars,214,'marges');console.log('indep marges',a.balanced,a.kept.reduce((x,y)=>x+y));
