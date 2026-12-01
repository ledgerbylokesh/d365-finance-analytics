import { csv } from './csv.js'
import { choice, code, currency, day, decimal, InputError, minor, object, rows, text, unique } from './safety.js'

const types = ['Asset','Liability','Equity','Revenue','Expense'] as const

export function readAccounts(input: unknown) {
  return unique(rows(input,'accounts').map(item => {
    const row=object(item,'account')
    return {account:code(row.account,'account'),name:text(row.name,'name'),type:choice(row.type,types,'type')}
  }), row=>row.account)
}

export function analyzeDaybook(input: unknown, chart: unknown) {
  const accounts=new Set(readAccounts(chart).map(row=>row.account))
  const lines=unique(rows(input,'daybook').map(item=>{
    const row=object(item,'daybook line')
    const unit=currency(row.currency)
    const account=code(row.account,'account')
    const debit=minor(row.debit,unit,'debit')
    const credit=minor(row.credit,unit,'credit')
    if (!accounts.has(account) || (debit>0n)===(credit>0n)) throw new InputError('line','unknown account or invalid debit/credit')
    day(row.posted,'posted')
    return {company:code(row.company,'company'),voucher:code(row.voucher,'voucher'),line:code(row.line,'line'),
      account,posted:row.posted as string,unit,debit,credit}
  }), r=>[r.company,r.voucher,r.line].join('|'))
  const totals=new Map<string,{company:string;voucher:string;unit:ReturnType<typeof currency>;debit:bigint;credit:bigint}>()
  for (const line of lines) {
    const key=[line.company,line.voucher,line.unit].join('|')
    const total=totals.get(key) ?? {company:line.company,voucher:line.voucher,unit:line.unit,debit:0n,credit:0n}
    total.debit+=line.debit
    total.credit+=line.credit
    totals.set(key,total)
  }
  return [...totals.values()].map(r=>({company:r.company,voucher:r.voucher,currency:r.unit,
    debit:decimal(r.debit,r.unit),credit:decimal(r.credit,r.unit),balanced:r.debit===r.credit}))
}

export function reconcileSnapshots(input: unknown, asOf: string, maxAgeDays = 1) {
  const checkpoint=day(asOf,'asOf')
  if (!Number.isInteger(maxAgeDays)||maxAgeDays<0) throw new InputError('maxAgeDays','expected nonnegative whole days')
  const snaps=unique(rows(input,'snapshot rows').map(item=>{
    const row=object(item,'snapshot')
    const unit=currency(row.currency)
    const refresh=day(row.refreshed,'refreshed')
    const period=day(row.periodEnd,'periodEnd')
    if (refresh>checkpoint || period>checkpoint) throw new InputError('snapshot','snapshot or period is after asOf')
    return {company:code(row.company,'company'),account:code(row.account,'account'),unit,periodEnd:row.periodEnd as string,
      opening:minor(row.opening,unit,'opening',true),debit:minor(row.debit,unit,'debit'),credit:minor(row.credit,unit,'credit'),
      closing:minor(row.closing,unit,'closing',true),stale:checkpoint-refresh>maxAgeDays}
  }), r=>[r.company,r.account,r.unit,r.periodEnd].join('|'))
  const groups=new Map<string,{company:string;unit:ReturnType<typeof currency>;periodEnd:string;opening:bigint;debit:bigint;credit:bigint;closing:bigint;rows:number;exceptions:string[];stale:boolean}>()
  for (const r of snaps) {
    const key=[r.company,r.unit,r.periodEnd].join('|')
    const s=groups.get(key) ?? {company:r.company,unit:r.unit,periodEnd:r.periodEnd,opening:0n,debit:0n,credit:0n,closing:0n,rows:0,exceptions:[],stale:false}
    s.opening+=r.opening; s.debit+=r.debit; s.credit+=r.credit; s.closing+=r.closing
    s.rows+=1
    s.stale ||= r.stale
    if (r.opening+r.debit-r.credit!==r.closing) s.exceptions.push(r.account)
    groups.set(key,s)
  }
  return [...groups.values()].map(r=>({company:r.company,currency:r.unit,periodEnd:r.periodEnd,count:r.rows,
    opening:decimal(r.opening,r.unit),debit:decimal(r.debit,r.unit),credit:decimal(r.credit,r.unit),closing:decimal(r.closing,r.unit),
    balanced:r.exceptions.length===0 && r.debit===r.credit && r.opening===0n && r.closing===0n,exceptions:r.exceptions,stale:r.stale}))
}

export function ageVendorItems(input: unknown, asOf: string) {
  const cutoff=day(asOf,'asOf')
  const parsed=unique(rows(input,'open vendor items').map(item=>{
    const r=object(item,'open item')
    const unit=currency(r.currency)
    const posted=day(r.posted,'posted')
    if (posted>cutoff) throw new InputError('posted','use an as-of extract from the requested date')
    const late=cutoff-day(r.due,'due')
    const bucket=late<=0?'Not due':late<=30?'1–30':late<=60?'31–60':late<=90?'61–90':'91+'
    return { company:code(r.company,'company'), vendor:code(r.vendor,'vendor'), id:code(r.id,'id'), unit, bucket,
      value:minor(r.outstanding,unit,'outstanding',true) }
  }), r=>[r.company,r.vendor,r.id].join('|'))
  const sums=new Map<string,{company:string;vendor:string;unit:ReturnType<typeof currency>;bucket:string;amount:bigint}>()
  for (const r of parsed) {
    const key=[r.company,r.vendor,r.unit,r.bucket].join('|')
    const group=sums.get(key) ?? {company:r.company,vendor:r.vendor,unit:r.unit,bucket:r.bucket,amount:0n}
    group.amount+=r.value
    sums.set(key,group)
  }
  return [...sums.values()].map(r=>({company:r.company,vendor:r.vendor,currency:r.unit,bucket:r.bucket,outstanding:decimal(r.amount,r.unit)}))
}

function stamp(value: unknown) {
  if (typeof value!=='string'||!/^[0-9]{4}-[0-9]{2}-[0-9]{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value)) throw new InputError('modified','expected canonical UTC timestamp')
  day(value.slice(0,10),'modified')
  if (!Number.isFinite(Date.parse(value))||new Date(value).toISOString()!==value) throw new InputError('modified','invalid timestamp')
  return value
}

export function incrementalRows(input: unknown, checkpoint?: {modified: string; id: string}) {
  const read=(value: unknown)=>{
    const row=object(value,'incremental row')
    return {modified:stamp(row.modified),id:code(row.id,'id')}
  }
  const key=(row: ReturnType<typeof read>)=>row.modified+'|'+row.id
  const after=checkpoint?key(read(checkpoint)):''
  const result=unique(rows(input,'incremental source').map(read),key)
    .filter(row=>key(row)>after).sort((a,b)=>key(a)<key(b)?-1:1)
  return { rows:result, next:result.at(-1) ?? checkpoint ?? null }
}

export function trialBalanceCsv(input: ReturnType<typeof reconcileSnapshots>) {
  return csv(['Company','Currency','Period end','Opening','Debit','Credit','Closing','Balanced','Stale'],
    input.map(r=>[r.company,r.currency,r.periodEnd,r.opening,r.debit,r.credit,r.closing,r.balanced,r.stale]))
}
