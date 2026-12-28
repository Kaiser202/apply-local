import test from 'node:test';
import assert from 'node:assert/strict';
import {summarizeApplications,renderAnalytics} from '../public/analytics.js';
const today='2026-11-12';
const job=(id,status,extra={})=>({id,status,appliedDate:'2026-10-01',history:[],...extra});
test('analytics counts each submitted job once and conserves both sides of the flow',()=>{
 const jobs=[job('s','Saved'),job('a','Applied'),job('r','Rejected',{history:[{status:'Applied'},{status:'Interviewing'},{status:'Interviewing'}]}),job('i','Interviewing'),job('o','Offer'),job('w','Withdrawn')];
 const d=summarizeApplications(jobs,{today});
 assert.equal(d.total,5);assert.equal(d.saved,1);assert.equal(d.interviews,2);assert.equal(d.offers,1);
 assert.equal(d.routes.reduce((s,r)=>s+r.count,0),d.total);
 for(const r of d.routes)assert.equal(r.outcomes.reduce((s,o)=>s+o.count,0),r.count);
 for(const [status,n] of Object.entries(d.counts))assert.equal(d.routes.reduce((s,r)=>s+r.outcomes.find(o=>o.status===status).count,0),n);
 assert.equal(d.routes.find(r=>r.id==='direct').outcomes.find(o=>o.status==='Offer').count,1,'an offer must not invent an interview');
});
test('cohort dates use inclusive calendar boundaries and separate undated and future jobs',()=>{
 const jobs=[job('first','Applied',{appliedDate:'2026-10-14'}),job('old','Applied',{appliedDate:'2026-10-13'}),job('today','Rejected',{appliedDate:today}),job('future','Applied',{appliedDate:'2026-11-13'}),job('missing','Applied',{appliedDate:'2026-02-30'}),job('history','Applied',{appliedDate:'',history:[{status:'Applied',at:'2026-10-20T12:00:00Z'}]}),job('fallback','Applied',{appliedDate:'',createdAt:'2026-11-01T10:00:00Z'})];
 const d=summarizeApplications(jobs,{today,range:'30'});assert.equal(d.total,4);assert.equal(d.estimated,1);assert.equal(d.undated,1);assert.equal(d.future,1);assert.equal(d.timeline.reduce((s,w)=>s+w.count,0),4);assert.equal(summarizeApplications(jobs,{today}).total,7);
});
test('waiting counts only old Applied jobs without recorded interviews, and history survives terminal stages',()=>{
 const d=summarizeApplications([job('old','Applied',{appliedDate:'2026-10-13'}),job('recent','Applied',{appliedDate:'2026-10-14'}),job('interview','Applied',{history:[{status:'Interviewing'}]}),job('offer','Withdrawn',{history:[{status:'Offer'}]}),job('rejected','Rejected')],{today});
 assert.equal(d.waiting,1);assert.equal(d.interviews,1);assert.equal(d.offers,1);
});
test('empty analytics is usable and sparse SVG output has no invalid geometry',()=>{
 const empty=renderAnalytics([]);assert.match(empty,/No applications in this period/);assert.doesNotMatch(empty,/NaN|Infinity/);
 const sparse=renderAnalytics([job('a','Rejected')]);assert.match(sparse,/Application flow chart/);assert.doesNotMatch(sparse,/NaN|Infinity/);
 const data=summarizeApplications([],{today});assert.equal(data.timeline.length,12);assert.ok(data.timeline.every(w=>w.count===0));
});
