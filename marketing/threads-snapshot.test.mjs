import {test} from 'node:test';
import assert from 'node:assert/strict';
import {threadsSnapshotState} from './threads-snapshot.js';
const at=Date.parse('2026-12-13T00:00:00Z'),data={source:'d1_snapshot',liveRefreshDisabled:true,availability:'available',collectedAt:new Date(at).toISOString(),expiresAt:new Date(at+6*3600000).toISOString(),stale:false,metrics:[{name:'views',value:0}]};
test('valid zero-valued snapshot retains its real collection time',()=>{const state=threadsSnapshotState(data,at+3600000);assert.equal(state.available,true);assert.equal(state.stale,false);assert.equal(state.collectedAt,data.collectedAt);});
test('snapshot becomes stale at six hours even when the browser response was cached',()=>{assert.equal(threadsSnapshotState(data,at+6*3600000).stale,true);});
test('missing, live or unverifiable data shows Temporarily unavailable',()=>{for(const d of [{},{...data,source:'live'},{...data,collectedAt:null},{...data,metrics:[]},{...data,collectedAt:new Date(at+3600000).toISOString()}])assert.deepEqual(threadsSnapshotState(d,at),{available:false,label:'Temporarily unavailable'});});
