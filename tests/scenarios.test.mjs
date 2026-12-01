import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { analyzeDaybook, reconcileSnapshots, ageVendorItems, trialBalanceCsv, incrementalRows } from '../dist/index.js'
const load=name=>JSON.parse(readFileSync(new URL(`../sample-data/${name}.json`,import.meta.url)))
const snapshots=load('snapshots')
test('trial balance reconciles independent snapshots, currencies and freshness',()=>{
  const groups=reconcileSnapshots(snapshots,'2026-10-01')
  assert.deepEqual(groups.map(g=>[g.debit,g.credit,g.closing,g.balanced,g.stale]),[
    ['135.00','135.00','0.00',true,false],['85.00','85.00','0.00',true,true]
  ])
  assert.deepEqual(reconcileSnapshots([],'2026-10-01'),[])
  assert.equal(reconcileSnapshots(snapshots,'2026-10-01',2)[1].stale,false)
  const mismatch=snapshots.map((x,i)=>i?x:{...x,closing:'1'})
  assert.deepEqual(reconcileSnapshots(mismatch,'2026-10-01')[0].exceptions,['A600'])
  assert.match(trialBalanceCsv(groups), /135.00/)
  assert.throws(()=>reconcileSnapshots([...snapshots,snapshots[0]],'2026-10-01'),/duplicate/)
  assert.throws(()=>reconcileSnapshots(snapshots,'2026-09-30'),/after asOf/)
})
test('rows of different currencies never hide a trial-balance imbalance',()=>{
  const groups=reconcileSnapshots([{...snapshots[0],currency:'EUR'},snapshots[1]],'2026-10-01')
  assert.equal(groups.length,2)
  assert.ok(groups.every(x=>!x.balanced))
})
test('voucher reconciliation separates companies and requires a known account',()=>{
  const lines=load('odata').value, chart=load('accounts')
  assert.deepEqual(analyzeDaybook(lines,chart).map(x=>x.balanced),[true,false])
  assert.throws(()=>analyzeDaybook([...lines,lines[0]],chart),/duplicate/)
  assert.throws(()=>analyzeDaybook([{...lines[0],account:'NOPE'}],chart),/unknown account/)
})
test('ageing honours exact credits, bucket boundaries and unique source items',()=>{
  const items=load('vendors')
  assert.deepEqual(ageVendorItems(items,'2026-10-01').map(x=>[x.currency,x.bucket,x.outstanding]),
    [['USD','Not due','10.20'],['EUR','1–30','5.00']])
  assert.equal(ageVendorItems([{...items[0],due:'2026-09-01'}],'2026-10-02')[0].bucket,'31–60')
  assert.throws(()=>ageVendorItems(items.slice(0,1).concat(items[0]),'2026-10-01'),/duplicate/)
})
test('incremental cursor sorts deterministically and keeps same-time records',()=>{
  const modified='2026-09-01T00:00:00.000Z'
  const items=[{modified,id:'B'},{modified,id:'A'}]
  assert.deepEqual(incrementalRows(items,{modified,id:'A'}).rows,[items[0]])
  assert.equal(incrementalRows(items).next.id,'B')
  assert.throws(()=>incrementalRows([{modified:'2026-02-30T00:00:00.000Z',id:'A'}]),/modified/)
  assert.throws(()=>incrementalRows([items[0],items[0]]),/duplicate/)
})

test('12 rows reconcile three independent company snapshots without consolidation',()=>{
  const one=snapshots.filter(row=>row.company==='FIC-A')
  const extract=['FIC-A','FIC-B','FIC-C'].flatMap((company,index)=>{
    return one.flatMap(row=>[row,{...row,account:row.account+'-X',opening:'0',debit:'0',credit:'0',closing:'0'}])
      .map(row=>({...row,company,refreshed:index===2?'2026-09-29':'2026-10-01'}))
  })
  const groups=reconcileSnapshots(extract,'2026-10-01')
  assert.equal(groups.reduce((n,row)=>n+row.count,0),12)
  assert.ok(groups.every(row=>row.balanced))
  assert.deepEqual(groups.filter(row=>row.stale).map(row=>row.company), ['FIC-C'])
})
