'use strict'
const $ = (id) => document.getElementById(id)
const val = (id) => Number($(id).value)
let cn = navigator.language.toLowerCase().startsWith('zh')
const tr = (en, zh) => (cn ? zh : en)
function update() {
  document.documentElement.lang = tr('en', 'zh')
  $('lang').textContent = tr('中文', 'EN')
  document
    .querySelectorAll('input[type=range]')
    .forEach((el) => ($(el.id + 'Value').textContent = el.value))
  render()
}
function init() {
  $('lang').onclick = () => {
    cn = !cn
    update()
  }
  document.querySelector('main').addEventListener('input', (event) => {
    if (event.target.type !== 'file') update()
  })
  update()
}
function download(name, data, type) {
  const url = URL.createObjectURL(
    data instanceof Blob ? data : new Blob([data], { type }),
  )
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 30000)
}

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
const names = [
  '伦敦',
  '里斯本',
  '柏林',
  '纽约',
  '多伦多',
  '芝加哥',
  '洛杉矶',
  '迪拜',
  '孟买',
  '上海',
  '新加坡',
  '首尔',
  '东京',
  '悉尼',
  '奥克兰',
  '圣保罗',
]

let selected = 14,
  zones = ['New York', 'London', 'Berlin'],
  start
const hour = 3600000

function render() {
  const t = $('table')
  t.replaceChildren()
  const date = $('date')
  $('save').disabled = true
  $('suggest').textContent = ''
  if (!date.value || !date.validity.valid || val('lo') >= val('hi')) {
    $('status').textContent = tr(
      'Choose a date and a start before the end.',
      '请选择日期，开始时间须早于结束时间。',
    )
    return
  }
  const utc = Date.parse(date.value + 'T00:00:00Z')
  start = utc + selected * hour
  const score = Array(24).fill(0)
  for (const [i, name] of ['UTC', ...zones].entries()) {
    const row = document.createElement('div')
    row.className = 'band'
    const data = slots(utc, i === 0 ? 'UTC' : cities[name])
    const head = document.createElement(i ? 'select' : 'b')
    if (!i) head.textContent = 'UTC'
    else {
      head.setAttribute('aria-label', tr('City ', '城市 ') + i)
      Object.keys(cities).forEach((n, j) =>
        head.add(new Option(tr(n, names[j]), n, false, name === n)),
      )
      head.oninput = (e) => {
        e.stopPropagation()
        zones[i - 1] = head.value
        render()
      }
    }
    const bar = document.createElement('div')
    bar.className = 'scale'
    data.forEach(({ time, h, date }, j) => {
      const yes = i && available(h, val('lo'), val('hi'))
      if (yes) score[j]++
      const b = document.createElement('button')
      b.className =
        'slot' + (yes ? ' yes' : '') + (selected === j ? ' chosen' : '')
      b.title = name + ' ' + date + ' ' + time
      b.setAttribute('aria-label', b.title)
      b.textContent = time.slice(0, 2)
      b.onclick = () => {
        selected = j
        render()
        $('table')
          .children[i].querySelector('.chosen')
          .focus({ preventScroll: true })
      }
      bar.append(b)
    })
    const clock = document.createElement('b')
    clock.textContent = data[selected].date + ' ' + data[selected].time
    row.append(head, bar, clock)
    t.append(row)
  }
  const good = score.flatMap((s, i) => (s === 3 ? [pad(i) + ':00'] : []))
  $('suggest').textContent = good.length
    ? tr('All three are free at ', '三个城市的共同工作时间为 ') +
      good.join(' · ') +
      ' UTC'
    : tr(
        'No shared hour. Widen the workday or try other cities.',
        '没有共同的一小时。请扩大时间范围或调整城市。',
      )
  $('status').textContent =
    pad(selected) +
    ':00 UTC   /   ' +
    score[selected] +
    tr(' of 3 in work hours', ' 个城市处于工作时间')
  $('save').disabled = false
}

$('save').onclick = () =>
  download(
    'hourweave.ics',
    [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//lttlin//HourWeave//EN',
      'BEGIN:VEVENT',
      'UID:' + iso(start) + '-hourweave@lttlin.github.io',
      'DTSTAMP:' + iso(Date.now()),
      'DTSTART:' + iso(start),
      'DTEND:' + iso(start + hour),
      'SUMMARY:Team meeting',
      'DESCRIPTION:' + zones.join(' / '),
      'END:VEVENT',
      'END:VCALENDAR',
      '',
    ].join('\r\n'),
    'text/calendar',
  )
$('date').value = new Date().toISOString().slice(0, 10)
for (let i = 0; i < 24; i++) {
  $('lo').add(new Option(pad(i) + ':00', i, false, i === 9))
  $('hi').add(new Option(pad(i + 1) + ':00', i + 1, false, i === 17))
}

init()
