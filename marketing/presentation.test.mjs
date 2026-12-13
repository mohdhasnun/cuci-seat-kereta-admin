import {test} from 'node:test';
import assert from 'node:assert/strict';
import {captionCount,connectionPresentation,preferredCalendarView,brandIcon} from './presentation.js';
const now=Date.parse('2026-12-13T00:00:00Z');
const entry=token=>({state:'ready',data:{token:{isValid:true,...token}}});
test('connection summaries distinguish valid, expiring, expired and unavailable access',()=>{
 assert.deepEqual(connectionPresentation(entry({expiresAt:new Date(now+30*86400000).toISOString()}),now),{tone:'good',label:'Connected'});
 assert.equal(connectionPresentation(entry({dataAccessExpiresAt:new Date(now+7*86400000).toISOString()}),now).tone,'pending');
 assert.equal(connectionPresentation(entry({expiresAt:new Date(now-1).toISOString()}),now).tone,'bad');
 assert.equal(connectionPresentation({state:'error',error:'Sambungan platform belum dikonfigurasi.'},now).tone,'neutral');
 assert.equal(connectionPresentation({state:'error',error:'Read failed.'},now).tone,'bad');
 assert.equal(connectionPresentation(entry({isValid:false}),now).tone,'bad');
});
test('no fixed expiry is not invented and a real data access deadline still drives renewal',()=>{
 assert.equal(connectionPresentation(entry({expiresAt:null,expiresAtUnix:0}),now).tone,'good');
 assert.equal(connectionPresentation(entry({expiresAt:null,expiresAtUnix:0,dataAccessExpiresAt:new Date(now+86400000).toISOString()}),now).tone,'pending');
});
test('editor counters count Unicode code points without changing or truncating captions',()=>{assert.equal(captionCount('UAT 🚗 <b>text</b>'),17);assert.equal(captionCount(''),0);assert.equal(captionCount('🚗'),1);});
test('calendar defaults follow the viewport while preserving an explicit owner choice',()=>{assert.equal(preferredCalendarView(390,null),'list');assert.equal(preferredCalendarView(1280,null),'month');assert.equal(preferredCalendarView(390,'month'),'month');});
test('platform marks are local static SVGs with no external resource requests',()=>{for(const p of ['facebook','instagram','threads','google']){const svg=brandIcon(p);assert.ok(svg.includes('<svg'));assert.ok(svg.includes('aria-hidden="true"'));assert.ok(!/https?:|<script|<image/.test(svg));}});
