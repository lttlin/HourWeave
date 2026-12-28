import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import i18n from '../i18n.js'

const { languages, detectLanguage, readLanguage, storeLanguage, preferenceKey } = i18n
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8')

test('the native menu, labels, cities and dynamic copy cover the same six languages', () => {
  const expected = ['en', 'zh-Hans', 'zh-Hant', 'ja', 'ko', 'es']
  const menu = html.match(/<select id="lang"[^>]*>([\s\S]*?)<\/select>/)[1]
  const options = [...menu.matchAll(/<option value="([^"]+)"/g)].map((m) => m[1])
  assert.deepEqual(options, ['auto', ...expected])
  assert.deepEqual(Object.keys(languages), expected)
  for (const words of Object.values(languages)) {
    assert.deepEqual(Object.keys(words).sort(), Object.keys(languages.en).sort())
    for (const [, key] of html.matchAll(/data-(?:text|label)="([^"]+)"/g))
      assert.ok(words[key]?.trim(), key)
    assert.equal(new Set(words.names).size, 16)
    for (const key of ['minutes', 'city', 'count']) assert.match(words[key], /\{n\}/)
    assert.match(words.editCity, /\{city\}/)
    assert.match(words.weekFits, /\{n\}/)
    assert.match(words.weekFits, /\{total\}/)
    assert.match(words.inspect, /\{date\}/)
    assert.ok(words.clockShift.trim())
    for (const key of ['useWeekly', 'undoWeekly']) assert.match(words[key], /\{time\}/)
    for (const key of ['invalidDate', 'invalidHours', 'none', 'from', 'to', 'nextDay', 'save',
      'dstExample', 'weekLoading', 'weekLimit', 'weekNone', 'weekDelta', 'weekHelp',
      'example', 'restore', 'workHours', 'byCity', 'sameHours', 'copyAll', 'copied', 'undo', 'undone',
      'editHours', 'hoursTip', 'shorter', 'outside'])
      assert.ok(words[key].trim())
  }
})

test('browser preferences respect order, region variants and fallback', () => {
  assert.equal(detectLanguage(['fr', 'ko-KR', 'ja-JP'], 'en-GB'), 'ko')
  assert.equal(detectLanguage(['ja-JP']), 'ja')
  assert.equal(detectLanguage(['en-AU', 'zh']), 'en')
  assert.equal(detectLanguage(['es-419']), 'es')
  assert.equal(detectLanguage(null, 'ES_mx'), 'es')
  assert.equal(detectLanguage(['fr-CA'], 'zh-CN'), 'zh-Hans')
  assert.equal(detectLanguage(['fr-CA'], 'de'), 'en')
  assert.equal(detectLanguage([]), 'en')
})

test('explicit Chinese script takes precedence over region', () => {
  for (const tag of ['zh-TW', 'zh-MO', 'zh-HK', 'ZH_hant_cn', 'zh-Hant-SG', 'zh-Hant'])
    assert.equal(detectLanguage([tag]), 'zh-Hant', tag)
  for (const tag of ['zh', 'zh-CN', 'zh-SG', 'zh-Hans-TW', 'zh-hans-hk', 'zh-Hans-MO'])
    assert.equal(detectLanguage([tag]), 'zh-Hans', tag)
})

test('only HourWeave’s manual preference persists and Auto removes it', (t) => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'localStorage', original)
    else delete globalThis.localStorage
  })
  const items = new Map([['language', 'es']])
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key) => items.get(key),
      setItem: (key, value) => items.set(key, value),
      removeItem: (key) => items.delete(key),
    },
  })
  assert.equal(readLanguage(), 'auto')
  storeLanguage('ja')
  assert.equal(readLanguage(), 'ja')
  assert.equal(items.get('hourweave.language'), 'ja')
  items.set(preferenceKey, 'unsupported')
  assert.equal(readLanguage(), 'auto')
  storeLanguage('auto')
  assert.deepEqual([...items], [['language', 'es']])

  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    get() { throw new Error('Storage unavailable') },
  })
  assert.equal(readLanguage(), 'auto')
  assert.doesNotThrow(() => storeLanguage('ko'))
  assert.doesNotThrow(() => storeLanguage('auto'))
})
