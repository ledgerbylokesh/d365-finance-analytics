import { readFile } from 'node:fs/promises'
import { analyzeDaybook, reconcileSnapshots, ageVendorItems, trialBalanceCsv, mockCollection } from '../dist/index.js'
const load=name=>readFile(new URL(`../sample-data/${name}.json`,import.meta.url),'utf8').then(JSON.parse)
console.log(analyzeDaybook(mockCollection(await load('odata'),row=>row),await load('accounts')))
console.log(trialBalanceCsv(reconcileSnapshots(await load('snapshots'),'2026-10-01')))
console.log(ageVendorItems(await load('vendors'),'2026-10-01'))
