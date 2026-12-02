import test from 'node:test'
import assert from 'node:assert/strict'
import { BUZZ_QUESTION_TYPES } from '../questions/index.ts'
import { formatQuestionOptionsQuery, resolveQuestionOptions, validateQuestionTypes, type BuzzQuestionType } from './questionTypes.ts'

const stub = (id: string, presets = 1): BuzzQuestionType => ({
  id,
  title: id,
  description: '',
  presets: Array.from({ length: presets }, () => ({ label: 'x', items: [{ type: 'C' as const, text: 'q' }] })),
  build: () => ({ student: Buffer.alloc(0), teacher: Buffer.alloc(0) }),
})

void test('validateQuestionTypes decision table', () => {
  const cases: Array<[BuzzQuestionType[], RegExp | null]> = [
    [[], null],
    [[stub('screenshot'), stub('code-trace-2')], null],
    [[stub('Screenshot')], /Invalid/],
    [[stub('a/b')], /Invalid/],
    [[stub('-a')], /Invalid/],
    [[stub('a'), stub('a')], /Duplicate/],
    [[stub('a', 0)], /preset/],
  ]
  for (const [types, error] of cases) {
    if (error) assert.throws(() => validateQuestionTypes(types), error, types.map((t) => t.id).join(','))
    else assert.doesNotThrow(() => validateQuestionTypes(types))
  }
})

void test('the registered question types are valid', () => {
  validateQuestionTypes(BUZZ_QUESTION_TYPES)
})

const withMax = (overrides: Partial<{ name: string; default: number; min: number; max: number }> = {}): BuzzQuestionType => ({
  ...stub('shot'),
  options: [{ name: 'max', label: 'Max', default: 3, min: 1, max: 6, ...overrides }],
})

void test('resolveQuestionOptions decision table: missing, valid, boundary, invalid and conflicting values', () => {
  const type = withMax()
  const cases: Array<[string, number, string[]]> = [
    ['', 3, []],
    ['max=1', 1, []],
    ['max=6', 6, []],
    ['max=4', 4, []],
    ['max=%204%20', 4, []],
    ['max=0', 3, ['max']],
    ['max=7', 3, ['max']],
    ['max=-1', 3, ['max']],
    ['max=2.5', 3, ['max']],
    ['max=abc', 3, ['max']],
    ['max=', 3, ['max']],
    ['max=1e1', 3, ['max']],
    ['max=2&max=5', 2, []],
    ['other=9', 3, []],
  ]
  for (const [query, value, invalid] of cases) {
    assert.deepEqual(resolveQuestionOptions(type, new URLSearchParams(query)), { values: { max: value }, invalid }, query)
  }
  assert.deepEqual(resolveQuestionOptions(stub('plain'), new URLSearchParams('max=2')), { values: {}, invalid: [] })
})

void test('formatQuestionOptionsQuery omits defaults', () => {
  const type = withMax()
  assert.equal(formatQuestionOptionsQuery(type, { max: 3 }), '')
  assert.equal(formatQuestionOptionsQuery(type, { max: 1 }), '?max=1')
  assert.equal(formatQuestionOptionsQuery(stub('plain'), {}), '')
})

void test('validateQuestionTypes rejects malformed options', () => {
  const cases: Array<[BuzzQuestionType, RegExp]> = [
    [withMax({ name: 'Max' }), /Invalid option name/],
    [withMax({ name: 'max-images' }), /Invalid option name/],
    [withMax({ default: 9 }), /min <= default <= max/],
    [withMax({ min: 4, max: 2, default: 3 }), /min <= default <= max/],
    [withMax({ default: 2.5 }), /min <= default <= max/],
    [{ ...stub('dup'), options: [{ name: 'a', label: 'a', default: 1, min: 0, max: 2 }, { name: 'a', label: 'a', default: 1, min: 0, max: 2 }] }, /Duplicate option/],
  ]
  for (const [type, error] of cases) assert.throws(() => validateQuestionTypes([type]), error)
  assert.doesNotThrow(() => validateQuestionTypes([withMax()]))
})

void test('validateQuestionTypes checks preset items', () => {
  const withItems = (items: BuzzQuestionType['presets'][number]['items']): BuzzQuestionType => ({ ...stub('p'), presets: [{ label: 'L', items }] })
  assert.throws(() => validateQuestionTypes([withItems([{ type: 'P', text: 'only a passage' }])]), /no custom question/)
  assert.throws(() => validateQuestionTypes([withItems([{ type: 'C', text: '  ' }])]), /empty item/)
  assert.throws(() => validateQuestionTypes([withItems([{ type: 'C', text: 'q', options: ['Bad Option'] }])]), /invalid Options/)
  assert.doesNotThrow(() => validateQuestionTypes([withItems([{ type: 'P', text: 'intro', options: ['MaintainQuestionOrder'] }, { type: 'C', text: 'q' }])]))
  assert.doesNotThrow(() => validateQuestionTypes([withItems([{ type: 'F', text: 'Name: ____\na.' }, { type: 'C', text: 'q' }])]))
})

void test('validateQuestionTypes checks preset templates', () => {
  const withTemplate = (id: string, fileName: string, html = '<a:question />'): BuzzQuestionType => ({
    ...stub(id),
    presets: [{ label: 'L', items: [{ type: 'C', text: 'q' }], template: { fileName, html } }],
  })
  assert.doesNotThrow(() => validateQuestionTypes([withTemplate('a', 'ppr-template.html')]))
  for (const bad of ['../x.html', 'X.html', 'x.htm', 'x y.html', '.html', '-x.html']) {
    assert.throws(() => validateQuestionTypes([withTemplate('a', bad)]), /Invalid template file name/, bad)
  }
  assert.throws(() => validateQuestionTypes([withTemplate('a', 't.html'), withTemplate('b', 't.html')]), /Duplicate template file name/)
  assert.throws(() => validateQuestionTypes([withTemplate('a', 't.html', '<p>no slots</p>')]), /no <a:question \/> slot/)
})
