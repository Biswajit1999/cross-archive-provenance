// Post-hoc absolute epoch endpoint audit (2026-12-04). AI-assisted implementation.
// Pinned input revision: 9206191d2c1fe684554828d1cbb5e7f7901d93ce
// Input files and blob IDs:
// results/default/crossmatch_results.csv 45b732c8f0ccfaa4ea1517a91425dc61b0809fc4
// results/gaia-proper-motion/proper_motion_validation.csv 78fc656f0f1b21ac31fe2d7c7c763387d808d11c
// data/gaia_dr3_discrepancy_candidates.csv 569f8eb56889d5b0cfc5fbd9e19d0403385a24ad
// Gaia EDR3/DR3 reference epoch J2016.0: https://arxiv.org/abs/2012.03380
// SIMBAD coordinate documentation: https://simbad.u-strasbg.fr/Pages/guide/ch15.htx
// NEA column definitions: https://exoplanetarchive.ipac.caltech.edu/docs/API_PS_columns.html
// Tests the individual coordinate endpoints of the existing differential-offset result.
// Linear proper-motion approximation only; no parallax/perspective/covariance propagation.
// Archive positions may share Gaia inputs. Epoch matches are not independent confirmation,
// nor evidence of the actual catalogue release or per-row coordinate provenance.
// All residuals in arcseconds. Excluded candidate retained explicitly. No significance claim.
// Run from any directory: node scripts/gaia_absolute_epoch_audit.mjs
import {readFileSync} from 'node:fs';
function parse(s){return s.trim().split(/\r?\n/).map(l=>{let a=[],v="",q=false;for(let i=0;i<l.length;i++){let c=l[i];if(c==='"'){if(q&&l[i+1]==='"'){v+='"';i++;}else q=!q;}else if(c===","&&!q){a.push(v);v="";}else v+=c;}if(q)throw Error("Unclosed CSV quote");a.push(v);return a;}).reduce((a,r,i)=>{if(i===0){a.header=r;return a;}if(r.length!==a.header.length)throw Error("CSV width mismatch");a.push(Object.fromEntries(a.header.map((k,j)=>[k,r[j]])));return a;},[]);}
function num(x){if(x===undefined||String(x).trim()===""||!Number.isFinite(Number(x)))throw Error("invalid number");return Number(x)}
function sep(a,b){const r=Math.PI/180,d=(b[1]-a[1])*r,ra=(b[0]-a[0])*r;const h=Math.sin(d/2)**2+Math.cos(a[1]*r)*Math.cos(b[1]*r)*Math.sin(ra/2)**2;return 2*Math.asin(Math.sqrt(Math.max(0,Math.min(1,h))))/r*3600}
function propagate(g,epoch){const a=num(g.ra),d=num(g.dec),c=Math.cos(d*Math.PI/180),dt=epoch-num(g.ref_epoch);if(Math.abs(c)<1e-5||Math.abs(d)>90)throw Error("pole/invalid coordinate");const dec=d+num(g.pmdec)*dt/3600000;if(Math.abs(dec)>90)throw Error("invalid propagated coordinate");return [((a+num(g.pmra)*dt/3600000/c)%360+360)%360,dec]}
function audit(cross,valid,candidates){const rows=[];for(const v of valid){if(v.status!=="validated"){rows.push({hostname:v.hostname,status:v.status});continue}const a=cross.filter(x=>x.hostname===v.hostname),b=candidates.filter(x=>x.hostname===v.hostname&&x.source_id===v.source_id);if(a.length!==1||b.length!==1)throw Error("ambiguous/missing join: "+v.hostname);const x=a[0],g=b[0];const nea=[num(x.ra),num(x.dec)],sim=[num(x.simbad_ra),num(x.simbad_dec)];const rr={hostname:v.hostname,source_id:v.source_id,status:v.status};for(const t of [2000,2015.5,2016]){const p=propagate(g,t);rr["nea_"+t]=sep(p,nea);rr["simbad_"+t]=sep(p,sim)}rows.push(rr)}const ok=rows.filter(x=>x.status==="validated");const summary={};for(const k of Object.keys(ok[0]).filter(k=>/^(nea|simbad)_/.test(k))){const z=ok.map(x=>x[k]).sort((a,b)=>a-b);summary[k]={median_arcsec:(z[Math.floor((z.length-1)/2)]+z[Math.floor(z.length/2)])/2,max_arcsec:z[z.length-1]}}return {n:rows.length,n_validated:ok.length,summary,rows}}
function test(){const eq=(a,b,t=1e-7)=>{if(Math.abs(a-b)>t)throw Error(a+" != "+b)};eq(sep([359.999,0],[0.001,0]),7.2);eq(sep([15,55],[15,55]),0);const g={ra:1,dec:60,pmra:1000,pmdec:0,ref_epoch:2016};eq(sep(propagate(g,2015),[1,60]),1,1e-5);eq(propagate(g,2016)[0],1);eq(propagate(g,2015)[0],1-2/3600);}
test();
const paths=["results/default/crossmatch_results.csv","results/gaia-proper-motion/proper_motion_validation.csv","data/gaia_dr3_discrepancy_candidates.csv"];
const out=audit(...paths.map(p=>parse(readFileSync(new URL('../'+p,import.meta.url),'utf8'))));
if(out.n!==13||out.n_validated!==12)throw Error('Unexpected sample size');
console.log(JSON.stringify(out,null,2));
