import { describe, it, expect } from 'vitest'
import { lookup, validateRecord, compareDesign, sectionsFor, type Selection } from './tech'
import type { TechRecord } from './types'

const rec = (o: Partial<TechRecord> = {}): TechRecord => ({
  id: '1', manufacturer: 'SolaX', model: 'X3-TEST', generation: 'G9', phases: 3, section: 'grid', breakerPoles: 4, breakerRatedA: 16, rcd: 'as per manual', cable: 'per manual',
  sourceDoc: 'Test manual', sourcePage: '12', sourceRevision: 'V1.0', verification: 'pending', updatedAt: 1, ...o })
const sel: Selection = { manufacturer: 'SolaX', model: 'x3-test', generation: 'g9', phases: 3, eps: false, battery: false }

describe('lookup', () => {
  it('exact model + generation + phases returns the record with its source', () => {
    const r = lookup([rec()], sel, 'grid'); expect(r.status).toBe('ok')
    if (r.status === 'ok') { expect(r.record.sourcePage).toBe('12'); expect(r.missing).toEqual([]) }
  })
  it('never answers from power alone: unknown model/generation => insufficient', () => {
    expect(lookup([rec()], { ...sel, model: '' , powerKw: 10 }, 'grid')).toMatchObject({ status: 'insufficient', reason: 'noModel' })
    expect(lookup([rec()], { ...sel, generation: '' }, 'grid')).toMatchObject({ status: 'insufficient', reason: 'noGeneration' })
    expect(lookup([rec()], { ...sel, model: 'X3-OTHER' }, 'grid')).toMatchObject({ status: 'insufficient', reason: 'noRecord' })
  })
  it('does not assume two models/generations/phases are identical', () => {
    expect(lookup([rec()], { ...sel, generation: 'G8' }, 'grid').status).toBe('insufficient')
    expect(lookup([rec()], { ...sel, phases: 1 }, 'grid').status).toBe('insufficient')
  })
  it('keeps grid, EPS and battery separate', () => {
    const recs = [rec(), rec({ id: '2', section: 'eps', breakerRatedA: 25 })]
    expect(lookup(recs, sel, 'eps')).toMatchObject({ status: 'ok', record: { breakerRatedA: 25 } })
    expect(lookup(recs, sel, 'battery').status).toBe('insufficient')
    expect(sectionsFor({ ...sel, eps: true, battery: true })).toEqual(['grid', 'eps', 'battery'])
  })
  it('ambiguous records => insufficient until power is chosen', () => {
    const recs = [rec({ powerKw: 5 }), rec({ id: '2', powerKw: 10, breakerRatedA: 20 })]
    expect(lookup(recs, sel, 'grid')).toMatchObject({ status: 'insufficient', reason: 'ambiguous' })
    expect(lookup(recs, { ...sel, powerKw: 10 }, 'grid')).toMatchObject({ status: 'ok', record: { breakerRatedA: 20 } })
  })
  it('missing values are reported, not invented', () => {
    const r = lookup([rec({ cable: undefined, rcd: '' })], sel, 'grid')
    expect(r.status === 'ok' && r.missing).toEqual(['rcd', 'cable'])
  })
  it('ignores deleted records', () => expect(lookup([rec({ deletedAt: 5 })], sel, 'grid').status).toBe('insufficient'))
})
describe('validateRecord', () => {
  it('requires source doc, page and revision', () => {
    expect(validateRecord(rec({ sourcePage: '' }))).toBe('recErrSource'); expect(validateRecord(rec({ sourceRevision: ' ' }))).toBe('recErrSource'); expect(validateRecord(rec({ sourceDoc: '' }))).toBe('recErrSource')
    expect(validateRecord(rec())).toBeNull()
  })
  it('rejects unknown manufacturer, bad poles, empty values', () => {
    expect(validateRecord(rec({ manufacturer: 'Foo' }))).toBe('recErrManufacturer'); expect(validateRecord(rec({ breakerPoles: 7 }))).toBe('recErrPoles')
    expect(validateRecord(rec({ breakerPoles: undefined, breakerRatedA: undefined, rcd: undefined, cable: undefined }))).toBe('recErrNoValue')
  })
})
describe('compareDesign', () => {
  it('flags differences from the manufacturer value', () => {
    expect(compareDesign(rec(), { poles: 4, ratedA: 16 })).toEqual([]); expect(compareDesign(rec(), { poles: 2, ratedA: 20 })).toEqual(['poles', 'ratedA'])
  })
})
