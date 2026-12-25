'use strict'

const $ = (id) => document.getElementById(id)
const cities = {
  London: 'Europe/London',
  Lisbon: 'Europe/Lisbon',
  Berlin: 'Europe/Berlin',
  'New York': 'America/New_York',
  Toronto: 'America/Toronto',
  Chicago: 'America/Chicago',
  'Los Angeles': 'America/Los_Angeles',
  Dubai: 'Asia/Dubai',
  Mumbai: 'Asia/Kolkata',
  Shanghai: 'Asia/Shanghai',
  Singapore: 'Asia/Singapore',
  Seoul: 'Asia/Seoul',
  Tokyo: 'Asia/Tokyo',
  Sydney: 'Australia/Sydney',
  Auckland: 'Pacific/Auckland',
  'São Paulo': 'America/Sao_Paulo',
}

let words
let meetings = []
let activeRow = 0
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
  return { picker, state, times, label, slots }
}

const rows = [null, 'New York', 'London', 'Berlin'].map(createRow)
const pickers = rows.slice(1).map((row) => row.picker)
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
    row.state.title = fits ? words.fits : words.outside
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
  $('save').disabled = !meeting.shared
  revealSuggestion(suggestions[suggested])
  revealColumn(index)
}

function refresh() {
  const utc = utcDay($('date').value)
  const lo = Number($('lo').value) * 60
  const hi = Number($('hi').value) * 60
  const zones = pickers.map((picker) => cities[picker.value])
  const invalidDate = utc === null || !$('date').validity.valid
  const invalidHours = !workdayValid(lo, hi)
  const invalid = invalidDate || invalidHours
  meetings = invalid ? [] : schedule(utc, Number($('duration').value), lo, hi, zones, minutesFor)
  for (const id of ['date', 'lo', 'hi']) {
    const error = id === 'date' ? invalidDate : invalidHours
    $(id).setAttribute('aria-invalid', error)
    if (error && (id === 'date' || !invalidDate)) $(id).setAttribute('aria-describedby', 'notice')
    else $(id).removeAttribute('aria-describedby')
  }
  const visible = suggestions.filter((button, i) => meetings[i]?.shared)
  const group = $('suggest')
  group.hidden = !visible.length
  const notice = $('notice')
  notice.hidden = !group.hidden
  if (invalidDate) notice.textContent = words.invalidDate
  else if (invalidHours) notice.textContent = words.invalidHours
  else notice.textContent = group.hidden ? words.none : ''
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
    for (const row of rows) {
      row.times.textContent = '—'
      row.state.hidden = true
    }
    return
  }
  rows.forEach((row, i) => {
    const name = i ? words.names[row.picker.selectedIndex] : 'UTC'
    row.label.textContent = name
    row.state.hidden = !i
    row.slots.forEach((slot, j) => {
      const range = meetings[j].local[i]
      const yes = i ? range.fits : meetings[j].shared
      slot.classList.toggle('yes', yes)
      slot.textContent = range.start.time
      slot.title = name + ' · ' + describe(range) + ' · ' +
        (i ? (yes ? words.fits : words.outside) : words.count.replace('{n}', meetings[j].count))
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
  $('lo').add(new Option(clock(minute), minute / 60))
  $('hi').add(new Option(clock(minute + step), (minute + step) / 60))
}
for (const duration of durations) $('duration').add(new Option('', duration))
$('start').value = '14:00'
$('duration').value = '60'
$('lo').value = '9'
$('hi').value = '17'
$('date').oninput = $('date').onchange = refresh
for (const id of ['duration', 'lo', 'hi']) $(id).onchange = refresh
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
