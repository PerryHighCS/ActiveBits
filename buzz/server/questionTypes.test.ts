import test from 'node:test'
import assert from 'node:assert/strict'
import { BUZZ_QUESTION_TYPES } from '../questions/index.ts'
import { validateQuestionTypes, type BuzzQuestionType } from './questionTypes.ts'

const stub = (id: string, presets = 1): BuzzQuestionType => ({
  id,
  title: id,
  description: '',
  presets: Array.from({ length: presets }, () => ({ label: 'x', questions: ['q'] })),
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

void test('the registered question types are valid and do not shadow the probe names', () => {
  validateQuestionTypes(BUZZ_QUESTION_TYPES)
  for (const type of BUZZ_QUESTION_TYPES) assert.ok(!/^probe-/.test(type.id), type.id)
})
