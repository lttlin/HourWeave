'use strict'

const $ = (id) => document.getElementById(id)

let words
let meetings = []
let activeRow = 0
let individualReady = false
let beforeCopy = null
let beforeExample = null
let shifts = []
let cachedDay
const cache = new Map()

function minutesFor(utc, zone) {
  if (utc !== cachedDay) {
    cache.clear()
    cachedDay = utc
  }
  if (!cache.has(zone)) cache.set(zone, localMinutes(utc, zone))
  return cache.get(zone)
}

function add(parent, tag, className, text = '') {
  const element = document.createElement(tag)
  element.className = className
  element.textContent = text
  parent.append(element)
  return element
}

function createRow(city, row) {
  const place = add($('comparison'), 'div', 'place')
  const head = add(place, 'div', 'head')
  const picker = city ? add(head, 'select', 'city') : add(head, 'b', 'utc', 'UTC')
  if (city) {
    picker.id = 'city' + row
    for (const name of Object.keys(cities)) picker.add(new Option(name, name))
    picker.value = city
    picker.onchange = refresh
  }
  const state = add(head, 'span', 'state')
  const times = add(place, 'div', 'times')
  const band = add($('table'), 'div', 'band')
  const label = add(band, 'b', 'label')
  const scale = add(band, 'div', 'scale')
  const slots = starts.map((minute, index) => {
    const slot = add(scale, 'button', 'slot')
    slot.dataset.start = clock(minute)
    slot.onclick = () => selectStart(index, row)
    slot.onkeydown = (event) => {
      const target = {
        ArrowLeft: [index - 1, row],
        ArrowRight: [index + 1, row],
        ArrowUp: [index, row - 1],
        ArrowDown: [index, row + 1],
        Home: [0, row],
        End: [starts.length - 1, row],
      }[event.key]
      if (!target) return
      event.preventDefault()
      const [next, line] = target
      if (!rows[line]?.slots[next]) return
      selectStart(next, line)
      rows[line].slots[next].focus()
    }
    return slot
  })
  return { place, picker, state, times, label, slots }
}

const rows = [null, 'New York', 'London', 'Berlin'].map(createRow)
const pickers = rows.slice(1).map((row) => row.picker)
const common = {
  panel: $('commonHours'), lo: $('lo'), hi: $('hi'), overnight: $('overnight'),
}
const individual = rows.slice(1).map((row, index) => {
  const panel = add(row.place, 'div', 'city-hours')
  const title = add(panel, 'div', 'hours-title')
  add(title, 'span', '').dataset.text = 'workHours'
  const overnight = add(title, 'span', 'next')
  overnight.id = 'overnight' + (index + 1)
  overnight.dataset.text = 'nextDay'
  const pair = add(panel, 'div', 'hour-pair')
  const lo = add(pair, 'select', '')
  lo.id = 'lo' + (index + 1)
  add(pair, 'span', '', '→').setAttribute('aria-hidden', 'true')
  const hi = add(pair, 'select', '')
  hi.id = 'hi' + (index + 1)
  return { panel, lo, hi, overnight }
})
const copyPanel = add(rows[0].place, 'div', 'city-hours')
const copyTitle = add(copyPanel, 'div', 'hours-title')
const copyHours = add(copyPanel, 'button', '')
copyHours.id = 'copyHours'
copyHours.setAttribute('aria-describedby', 'copyTitle')
copyTitle.id = 'copyTitle'
const copyStatus = add(copyPanel, 'span', 'sr-only')
copyStatus.setAttribute('role', 'status')

function readHours(pair) {
  return { lo: Number(pair.lo.value) * 60, hi: Number(pair.hi.value) * 60 }
}

function writeHours(pair, { lo, hi }) {
  pair.lo.value = lo / 60
  pair.hi.value = hi / 60
}

function hoursText({ lo, hi }) {
  return clock(lo) + ' → ' + clock(hi) + (hi < lo ? ' ' + words.nextDay : '')
}

function cityName(index) {
  const picker = pickers[index]
  const name = words.names[picker.selectedIndex]
  const duplicate = pickers.some((other) => other !== picker && other.value === picker.value)
  return duplicate ? name + ' (' + (index + 1) + ')' : name
}

function setError(control, invalid) {
  control.setAttribute('aria-invalid', invalid)
  if (invalid) control.setAttribute('aria-describedby', 'notice')
  else control.removeAttribute('aria-describedby')
}

function updateHours() {
  const separate = $('cityMode').checked
  const shared = readHours(common)
  if (separate && !individualReady) {
    for (const pair of individual) writeHours(pair, shared)
    individualReady = true
  }
  common.panel.hidden = separate
  $('hoursTip').hidden = copyPanel.hidden = !separate
  for (const [index, pair] of individual.entries()) {
    pair.panel.hidden = !separate
    pair.lo.setAttribute('aria-label', cityName(index) + ' · ' + words.lo)
    pair.hi.setAttribute('aria-label', cityName(index) + ' · ' + words.hi)
  }
  for (const pair of [common, ...individual]) {
    const { lo, hi } = readHours(pair)
    const error = !pair.panel.hidden && !workdayValid(lo, hi)
    setError(pair.lo, error)
    setError(pair.hi, error)
    pair.overnight.hidden = lo <= hi
    if (hi < lo) pair.hi.setAttribute('aria-describedby', pair.overnight.id)
  }
  copyTitle.textContent = words.sameHours + ' · ' + hoursText(shared)
  copyHours.textContent = beforeCopy ? words.undo : words.copyAll
  copyHours.disabled = !beforeCopy && (!workdayValid(shared.lo, shared.hi) ||
    individual.every(({ lo, hi }) => lo.value === common.lo.value && hi.value === common.hi.value))
  return pickers.map((picker, index) => ({
    zone: cities[picker.value],
    ...readHours(separate ? individual[index] : common),
  }))
}

copyHours.onclick = () => {
  if (beforeCopy) {
    individual.forEach((pair, i) => writeHours(pair, beforeCopy[i]))
    beforeCopy = null
  } else {
    beforeCopy = individual.map(readHours)
    for (const pair of individual) writeHours(pair, readHours(common))
  }
  refresh()
  copyStatus.textContent = beforeCopy ? words.copied : words.undone
}

function currentPlan() {
  return {
    date: $('date').value,
    start: $('start').value,
    duration: Number($('duration').value),
    separate: $('cityMode').checked,
    common: readHours(common),
    places: pickers.map((picker, i) => ({
      city: picker.value, ...readHours(individual[i]),
    })),
    individualReady, beforeCopy, activeRow,
  }
}

$('example').onclick = () => {
  const plan = beforeExample || nightExample
  beforeExample = beforeExample ? null : currentPlan()
  copyStatus.textContent = ''
  $('date').value = plan.date
  $('start').value = plan.start
  $('duration').value = plan.duration
  $(plan.separate ? 'cityMode' : 'sharedMode').checked = true
  writeHours(common, plan.common)
  plan.places.forEach((place, i) => {
    pickers[i].value = place.city
    writeHours(individual[i], place)
  })
  individualReady = plan.individualReady ?? true
  beforeCopy = plan.beforeCopy ?? null
  activeRow = plan.activeRow ?? 0
  refresh()
}

const suggestions = starts.map((minute, index) => {
  const button = document.createElement('button')
  button.className = 'suggestion'
  button.textContent = clock(minute)
  button.dataset.start = clock(minute)
  button.onclick = () => selectStart(index)
  button.onkeydown = (event) => {
    const visible = Array.from($('suggest').children)
    const pos = visible.indexOf(button)
    const columns = visible.filter((item) => item.offsetTop === visible[0].offsetTop).length
    const next = {
      ArrowUp: visible[pos - columns],
      ArrowDown: visible[pos + columns],
      ArrowLeft: visible[pos - 1],
      ArrowRight: visible[pos + 1],
      Home: visible[0],
      End: visible.at(-1),
    }[event.key]
    if (!next) return
    event.preventDefault()
    next.click()
    next.focus()
  }
  return button
})

function translate() {
  const choice = $('lang').value
  const lang = choice === 'auto'
    ? detectLanguage(navigator.languages, navigator.language)
    : choice
  document.documentElement.lang = lang
  words = languages[lang]
  copyStatus.textContent = ''
  document.querySelector('meta[name="description"]').content = words.intro
  document.querySelectorAll('[data-text]').forEach((el) => {
    el.textContent = words[el.dataset.text]
  })
  document.querySelectorAll('[data-label]').forEach((el) => {
    el.setAttribute('aria-label', words[el.dataset.label])
  })
  pickers.forEach((picker, i) => {
    picker.setAttribute('aria-label', words.city.replace('{n}', i + 1))
    words.names.forEach((name, j) => { picker.options[j].text = name })
  })
  durations.forEach((duration, i) => {
    $('duration').options[i].text = words.minutes.replace('{n}', duration)
  })
  refresh()
}

function offsetLabel(offset) {
  return (offset < 0 ? '-' : '+') + clock(Math.abs(offset))
}

function describe(range) {
  const { start, end } = range
  const describeTime = (time) => time.date + ' ' + time.time +
    (start.offset !== end.offset ? ' UTC' + offsetLabel(time.offset) : '')
  return words.from + ' ' + describeTime(start) + ' · ' +
    words.to + ' ' + describeTime(end)
}

function conflictText(meeting) {
  const conflicts = meeting.local.slice(1).flatMap((range, i) => {
    const { outside, start } = range
    if (!outside) return []
    const day = outside.date === start.date ? '' : outside.date + ' '
    const offset = start.offset === outside.offset ? '' : ' UTC' + offsetLabel(outside.offset)
    return [cityName(i) + ' ' + day + outside.time + offset]
  })
  return conflicts.length ? words.outside + ' · ' + conflicts.join(' / ') : ''
}

function showTime(parent, time, isEnd, nextDay, offsetChange) {
  const line = add(parent, 'time', isEnd ? 'end' : 'begin')
  line.dateTime = time.date + 'T' + time.time + offsetLabel(time.offset)
  add(line, 'span', 'sr-only', (isEnd ? words.to : words.from) + ' ')
  add(line, 'span', 'day', time.date)
  add(line, 'strong', 'clock', time.time)
  if (nextDay) add(line, 'small', 'next', words.nextDay)
  if (offsetChange) add(line, 'small', 'offset', 'UTC' + offsetLabel(time.offset))
}

function showRange(row, range, i) {
  row.times.replaceChildren()
  const { start, end, fits } = range
  const changed = start.offset !== end.offset
  showTime(row.times, start, false, false, changed)
  showTime(row.times, end, true, start.date !== end.date, changed)
  if (i) {
    row.state.className = fits ? 'state yes' : 'state'
    row.state.textContent = fits ? '✓' : '×'
    row.state.title = fits ? words.fits : words.outside + ' · ' + range.outside.time
    row.state.setAttribute('role', 'img')
    row.state.setAttribute('aria-label', row.state.title)
  }
}

// Fit whole columns between the sticky city label and the edge of the strip.
function sizeStrip() {
  const table = $('table')
  if (!table.clientWidth) return
  const space = table.clientWidth - rows[0].label.offsetWidth - 8
  const columns = Math.max(1, Math.floor((space + 3) / 56))
  const width = (space + 3) / columns - 3
  table.style.setProperty('--slot-width', width + 'px')
  revealColumn($('start').selectedIndex)
}

function revealColumn(index) {
  const table = $('table')
  const { slots, label } = rows[0]
  const rect = slots[index].getBoundingClientRect()
  const bounds = table.getBoundingClientRect()
  const left = bounds.left + label.offsetWidth
  if (rect.left < left + 3 || rect.right > bounds.right - 3) {
    const stride = rect.width + 3
    const visible = Math.round((bounds.right - left - 5) / stride)
    table.scrollLeft = (index - Math.floor(visible / 2)) * stride
  }
}

function updateScrollHint() {
  const group = $('suggest')
  const more = $('more')
  more.hidden = group.scrollHeight <= group.clientHeight
  more.textContent = more.hidden ? '' : words.more.replace('{n}', group.childElementCount)
}

function revealSuggestion(button) {
  if (!button) return
  const container = $('suggest')
  const bounds = container.getBoundingClientRect()
  const rect = button.getBoundingClientRect()
  if (rect.top < bounds.top + 6) container.scrollTop += rect.top - bounds.top - 6
  if (rect.bottom > bounds.bottom - 6) container.scrollTop += rect.bottom - bounds.bottom + 6
}

function offerEdit(control, text) {
  const action = $('resolve')
  action.textContent = text
  action.onclick = () => control.focus()
}

function offerRecovery(index) {
  const duration = Number($('duration').value)
  const choice = shorterMeeting(utcDay($('date').value), duration, shifts, index, minutesFor)
  if (!choice) {
    if ($('notice').textContent !== words.none) $('notice').textContent = words.none
    const ranges = meetings[index].local.slice(1)
    const conflict = ranges.findIndex((range) => !range.fits)
    const { outside, start } = ranges[conflict]
    const separate = $('cityMode').checked
    const pair = separate ? individual[conflict] : common
    const label = separate ? words.editCity.replace('{city}', cityName(conflict)) : words.editHours
    offerEdit(outside === start ? pair.lo : pair.hi, label)
    return
  }
  if ($('notice').textContent !== words.shorter) $('notice').textContent = words.shorter
  const action = $('resolve')
  action.textContent = words.minutes.replace('{n}', choice.duration) +
    ' · ' + clock(starts[choice.index]) + ' UTC'
  action.onclick = () => {
    $('duration').value = choice.duration
    $('start').selectedIndex = choice.index
    refresh()
    suggestions[choice.index].focus()
  }
}

function selectStart(index, row = activeRow) {
  $('start').selectedIndex = index
  activeRow = row
  const meeting = meetings[index]
  if (!meeting) return
  const firstShared = meetings.findIndex((item) => item.shared)
  const suggested = meeting.shared ? index : firstShared
  suggestions.forEach((button, i) => {
    button.tabIndex = i === suggested ? 0 : -1
    button.setAttribute('aria-pressed', i === index)
  })
  rows.forEach((line, i) => {
    showRange(line, meeting.local[i], i)
    line.slots.forEach((slot, j) => {
      slot.tabIndex = i === row && index === j ? 0 : -1
      slot.classList.toggle('chosen', index === j)
      slot.setAttribute('aria-pressed', index === j)
    })
  })
  const { start, end } = meeting.local[0]
  $('status').textContent = start.time + ' → ' + end.time +
    (end.date !== start.date ? ' ' + words.nextDay : '') + ' UTC · ' +
    words.count.replace('{n}', meeting.count) +
    (!meeting.shared && firstShared !== -1 ? ' · ' + words.choose : '')
  $('conflicts').hidden = meeting.shared
  $('conflicts').textContent = conflictText(meeting)
  $('save').disabled = !meeting.shared
  if (firstShared === -1) offerRecovery(index)
  revealSuggestion(suggestions[suggested])
  revealColumn(index)
}

function refresh() {
  $('example').textContent = beforeExample ? words.restore : words.example
  const utc = utcDay($('date').value)
  shifts = updateHours()
  const invalidDate = utc === null || !$('date').validity.valid
  const errors = shifts.flatMap(({ lo, hi }, i) => workdayValid(lo, hi) ? [] : [i])
  const invalid = invalidDate || errors.length > 0
  setError($('date'), invalidDate)
  meetings = invalid ? [] : scheduleByCity(utc, Number($('duration').value), shifts, minutesFor)
  const visible = suggestions.filter((button, i) => meetings[i]?.shared)
  const group = $('suggest')
  group.hidden = !visible.length
  const notice = $('notice')
  notice.hidden = notice.parentElement.hidden = !group.hidden
  if (invalid) {
    const separate = $('cityMode').checked
    const prefix = separate ? errors.map(cityName).join(' / ') + ' · ' : ''
    notice.textContent = [
      invalidDate && words.invalidDate,
      errors.length && prefix + words.invalidHours,
    ].filter(Boolean).join(' ')
    if (invalidDate) offerEdit($('date'), words.date)
    else offerEdit(separate ? individual[errors[0]].hi : common.hi, words.editHours)
  } else if (!group.hidden) {
    notice.textContent = ''
    $('resolve').textContent = ''
    $('resolve').onclick = null
  }
  $('timeline').hidden = invalid
  if (visible.length !== group.children.length || visible.some((el, i) => el !== group.children[i]))
    group.replaceChildren(...visible)
  updateScrollHint()
  meetings.forEach((item, i) => {
    if (item.shared) suggestions[i].setAttribute('aria-label', 'UTC · ' + describe(item.local[0]))
  })
  if (invalid) {
    $('save').disabled = true
    $('status').textContent = ''
    $('conflicts').textContent = ''
    $('conflicts').hidden = true
    for (const row of rows) {
      row.times.textContent = '—'
      row.state.hidden = true
    }
    return
  }
  rows.forEach((row, i) => {
    const name = i ? cityName(i - 1) : 'UTC'
    row.label.textContent = name
    row.state.hidden = !i
    row.slots.forEach((slot, j) => {
      const range = meetings[j].local[i]
      slot.classList.toggle('yes', range.fits)
      slot.textContent = range.start.time
      const availability = i
        ? hoursText(shifts[i - 1]) + ' · ' + (range.fits ? words.fits : words.outside)
        : conflictText(meetings[j]) || words.count.replace('{n}', meetings[j].count)
      slot.title = name + ' · ' + describe(range) + ' · ' + availability
      slot.setAttribute('aria-label', slot.title)
    })
  })
  selectStart($('start').selectedIndex)
}

$('save').onclick = () => {
  const meeting = meetings[$('start').selectedIndex]
  const names = pickers.map((picker) => words.names[picker.selectedIndex])
  const data = calendar(meeting, words.summary, names)
  if (!data) return
  const url = URL.createObjectURL(new Blob([data], { type: 'text/calendar;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = 'hourweave.ics'
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 30000)
}

$('date').value = new Date().toISOString().slice(0, 10)
for (const minute of starts) {
  $('start').add(new Option(clock(minute), clock(minute)))
  for (const { lo, hi } of [common, ...individual]) {
    lo.add(new Option(clock(minute), minute / 60))
    hi.add(new Option(clock(minute + step), (minute + step) / 60))
  }
}
for (const duration of durations) $('duration').add(new Option('', duration))
$('start').value = '14:00'
$('duration').value = '60'
$('lo').value = '9'
$('hi').value = '17'
$('date').oninput = $('date').onchange = refresh
for (const id of ['duration', 'sharedMode', 'cityMode']) $(id).onchange = refresh
for (const pair of [common, ...individual]) {
  pair.lo.onchange = pair.hi.onchange = () => {
    if (pair !== common) beforeCopy = null
    copyStatus.textContent = ''
    refresh()
  }
}
$('start').onchange = () => selectStart($('start').selectedIndex)
$('lang').value = readLanguage()
$('lang').onchange = () => {
  storeLanguage($('lang').value)
  translate()
}
new ResizeObserver(sizeStrip).observe($('table'))
new ResizeObserver(updateScrollHint).observe($('suggest'))
window.addEventListener('languagechange', () => {
  if ($('lang').value === 'auto') translate()
})
translate()
