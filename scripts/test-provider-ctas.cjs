const assert=require('node:assert/strict');
const c=require('../assets/js/monetize-slots.js');
const cfg=require('../data/tools/monetize-slots.json');
const copy=()=>JSON.parse(JSON.stringify(cfg));

assert.equal(cfg.partners.length,21);
for(const p of cfg.partners){
 const result=c.link(p,{technologies:p.technologies,needs:p.needs});
 assert.ok(result,p.id);
 if(p.approved&&p.tracking_url){
  assert.equal(result.url,new URL(p.tracking_url).href);
  assert.equal(result.rel,'sponsored nofollow');
  assert.equal(result.label,'Affiliate link');
 }else{
  assert.equal(result.url,new URL(p.official_url).href);
  assert.equal(result.rel,'nofollow noopener');
  assert.equal(result.label,'');
 }
}
const technologies=[...new Set(cfg.partners.flatMap(p=>p.technologies))];
const needs=[...new Set(cfg.partners.flatMap(p=>p.needs))];
const excluded=copy();
for(const [id,name] of [['mosaic','Mosaic Solar Loans'],['sunpower','SunPower']]){
 excluded.partners.unshift({...excluded.partners[0],id,name});
 assert.equal(c.link({...cfg.partners[0],cta:name},{technologies:['general'],needs:['quotes']}),null);
 assert.equal(c.link({...cfg.partners[0],official_url:'https://'+id+'.com/'},{technologies:['general'],needs:['quotes']}),null);
}
for(const t of technologies)for(const n of needs){
 const results=c.select(excluded,{technologies:[t],needs:[n],prefer:['mosaic','sunpower','energysage'],state:'FL'});
 assert.ok(results.length<=2);
 assert.ok(!results.some(r=>['mosaic','sunpower'].includes(r.id)));
 if(!['solar','battery'].includes(t))assert.ok(!results.some(r=>r.id==='energysage'),t+' '+n);
}
const es=cfg.partners.find(p=>p.id==='energysage');
for(const t of ['solar','battery'])assert.ok(c.link(es,{technologies:[t],needs:['quotes']}));
assert.equal(c.link(es,{technologies:['solar','heat-pump'],needs:['quotes']}),null);
assert.equal(c.link(es,{technologies:['solar'],needs:['quotes'],text:'Florida heat pump rebates'}),null);

const local=copy();
for(const p of local.partners){p.approved=false;p.tracking_url='';}
const context={technologies:['solar'],needs:['quotes']};
const before=c.select(local,context);
const target=local.partners.find(p=>p.id===before[0].id);
target.approved=true;
assert.deepEqual(c.select(local,context),before);
target.tracking_url='https://example.com/local-approval-test';
const approved=c.select(local,context)[0];
assert.equal(approved.url,target.tracking_url);
assert.equal(approved.rel,'sponsored nofollow');
assert.equal(approved.label,'Affiliate link');
target.approved=false;target.tracking_url='';
assert.deepEqual(c.select(local,context),before);
console.log('PASS: provider configuration, exclusions, and local approval/revert.');
