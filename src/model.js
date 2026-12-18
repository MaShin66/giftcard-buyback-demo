export const KEY = 'pinyeoul-demo-v4'
const LEGACY_KEYS = ['pinyeoul-demo-v1', 'pinyeoul-demo-v2', 'pinyeoul-demo-v3']
const KEYRING = 'pinyeoul-demo-key-v1'
export const DEFAULT_RULES = { partialPolicy: 'partial', perRequestLimit: 1000000, dailyLimit: 20000000, perContactDaily: 5 }
export const rulesOf = (state) => ({ ...DEFAULT_RULES, ...state?.rules })
export const SAMPLE_CONTACT = '연락처-A7'
export const BANKS = ['여울나무은행', '보랏결은행', '솔마루은행', '다온별은행', '은하숲은행']
// 모의 예금주 조회: 가상 계좌마다 등록 예금주가 있다. 예시 버튼은 이 계좌를 불러온다.
export const DEMO_ACCOUNTS = [
  { bank: '여울나무은행', account: '48379124', owner: '윤서진' },
  { bank: '보랏결은행', account: '52018834', owner: '강하루' },
]
const OWNER_NAMES = ['윤서진', '김예수', '박하린', '강하루', '이시온', '채수민', '한라온']
export function lookupOwner(bank, account) {
  const known = DEMO_ACCOUNTS.find((entry) => entry.bank === bank && entry.account === account)
  if (known) return known.owner
  const sum = [...(bank + account)].reduce((total, char) => total + char.charCodeAt(0), 0)
  return OWNER_NAMES[sum % OWNER_NAMES.length]
}
const sameName = (a, b) => a.replace(/\s/g, '') === b.replace(/\s/g, '')
export const SCENARIOS = [
  { id: 'normal', title: '정상', hint: '금액을 확보한 뒤 자동으로 입금합니다.' },
  { id: 'used', title: '이미 사용된 핀', hint: '발행사가 사용 완료를 확인하면 반려합니다.' },
  { id: 'partial', title: '잔액 일부 확인', hint: '액면가의 절반만 확보한 예시로, 확보한 금액에 매입률을 적용합니다.' },
  { id: 'issuer', title: '발행사 응답 없음', hint: '충전 응답이 끊겨 결과 미확인 상태로 관리자에게 넘깁니다.' },
  { id: 'owner', title: '예금주 불일치', hint: '계좌에 등록된 예금주와 입력값이 달라 입금을 보류합니다.' },
  { id: 'transfer', title: '이체 응답 없음', hint: '같은 거래번호로 입금 결과를 조회해 완료 여부를 확인합니다.' },
  { id: 'outage', title: '자동 검증 장애', hint: '발행사 자동 검증이 실패해 수동 검증 목록으로 넘깁니다. 담당자 확인 뒤 처리가 이어집니다.' },
]
export const STEPS = ['접수', '형식 확인', '발행사 검증', '금액 확보', '예금주 확인', '자동 이체', '완료']
export const STATUSES = {
  processing: '처리 중', complete: '완료', partial: '부분 지급', rejected: '반려', review: '확인 필요',
}
export const PRODUCT_COLORS = ['peach', 'lilac', 'mint', 'sand', 'blue']
export const PRODUCTS = [
  { id: 'maru', name: '마루별 상품권', digits: 16, rate: 92, fee: 500, face: 100000 },
  { id: 'nuri', name: '노을결 상품권', digits: 18, rate: 90, fee: 500, face: 50000 },
  { id: 'sori', name: '솔빛뜰 상품권', digits: 16, rate: 88.5, fee: 700, face: 100000 },
  { id: 'daro', name: '다로솜 상품권', digits: 18, rate: 87, fee: 500, face: 30000 },
  { id: 'seul', name: '이슬찬 상품권', digits: 16, rate: 85, fee: 800, face: 100000 },
].map((product, index) => ({ ...product, active: true, autoVerify: true, color: PRODUCT_COLORS[index] }))

export const formatNumber = (amount) => new Intl.NumberFormat('ko-KR').format(amount)
export const won = (amount) => formatNumber(amount) + '원'
export const digitsOnly = (value) => value.replace(/\D/g, '')
export const formatPin = (value, size) => (value.match(size === 18 ? /.{1,6}/g : /.{1,4}/g) ?? []).join('-')
export const maskName = (name) => name.length > 2 ? name[0] + '*'.repeat(name.length - 2) + name.at(-1) : name[0] + '*'
export const localDate = (time = Date.now()) => {
  const date = new Date(time)
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-')
}
export const shortTime = (time) => new Intl.DateTimeFormat('ko-KR', { hour: '2-digit', minute: '2-digit', hour12: false }).format(time)
export const dateTime = (time) => localDate(time).slice(5).replace('-', '.') + ' ' + shortTime(time)
export const calc = (balances, rate, fee) => {
  const gross = balances.reduce((sum, amount) => sum + Math.floor(amount * Math.round(rate * 100) / 10000), 0)
  return { gross, net: Math.max(gross - fee, 0), fee: Math.min(fee, gross) }
}

const encode = (value) => new TextEncoder().encode(value)
const base64 = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes)))
const unbase64 = (value) => Uint8Array.from(atob(value), (char) => char.charCodeAt(0))
const lock = (task) => navigator.locks ? navigator.locks.request(KEY, task) : task()

async function protect(values) {
  let keyring = localStorage.getItem(KEYRING)
  if (!keyring) {
    keyring = base64(crypto.getRandomValues(new Uint8Array(32)))
    localStorage.setItem(KEYRING, keyring)
  }
  const key = await crypto.subtle.importKey('raw', unbase64(keyring), 'AES-GCM', false, ['encrypt'])
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, encode(JSON.stringify(values)))
  return { iv: base64(iv), data: base64(data) }
}
export async function reveal(transaction) {
  const key = await crypto.subtle.importKey('raw', unbase64(localStorage.getItem(KEYRING)), 'AES-GCM', false, ['decrypt'])
  const data = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unbase64(transaction.secret.iv) }, key, unbase64(transaction.secret.data))
  return JSON.parse(new TextDecoder().decode(data))
}
async function fingerprint(value) {
  const data = await crypto.subtle.digest('SHA-256', encode(value))
  return base64(data)
}
export const contactKey = (value) => fingerprint('contact:' + normalizeContact(value))
export function normalizeContact(value) {
  const clean = value.trim().toUpperCase()
  return /^[\d\s-]+$/.test(clean) ? digitsOnly(clean) : clean
}
export const validContact = (value) => /^(?:연락처-[A-Z0-9]{2,12}|\d{10,11})$/.test(normalizeContact(value))
const pinKey = (product, pin) => fingerprint('pin:' + product + ':' + pin)

export function examplePin(size, scenario, variant = 0) {
  const suffix = String(701 + SCENARIOS.findIndex((item) => item.id === scenario))
  return (String(variant).padStart(7, '0') + '5824691835276').slice(0, size - 3) + suffix
}
function scenarioForPin(pin) {
  return SCENARIOS[Number(pin.slice(-3)) - 701]?.id || 'normal'
}

const pause = 650
function event(item, step, title, detail, tone, time, ref) {
  return { ...item, step, history: [...item.history, { step, title, detail, tone, time, ref }] }
}
function alert(item, title, body, time) {
  return { ...item, alerts: [...item.alerts, { title, body, time }] }
}
function hold(item, reason, title, detail, time, ref) {
  return alert({
    ...event(item, item.step, title, detail, reason === 'transfer' ? 'waiting' : 'warning', time, ref),
    status: reason === 'transfer' ? 'processing' : 'review',
    hold: reason,
    nextAt: reason === 'transfer' ? time + 2200 : null,
  }, title, detail, time)
}
function reject(item, reason, time, ref) {
  return alert({
    ...event(item, item.step, '검증 실패 · 반려', reason, 'error', time, ref),
    status: 'rejected', hold: null, nextAt: null,
  }, '매입 신청이 반려되었습니다', reason, time)
}
function resolveTransfer(item, time) {
  const partial = item.balances.some((balance) => balance < item.face)
  const completed = item.hold === 'transfer'
    ? event(item, 5, '같은 거래번호로 입금 확인', '기존 이체의 완료 결과를 조회했습니다. 이체 요청은 1회입니다.', 'success', time, item.transfer.id)
    : event(item, 5, '이체 결과 확인', '요청 금액과 입금 결과가 일치합니다.', 'success', time, item.transfer.id)
  return alert({
    ...event(completed, 6, partial ? '부분 지급 완료' : '입금 완료', won(item.transfer.amount) + ' 입금이 확인되었습니다.', 'success', time),
    status: partial ? 'partial' : 'complete', hold: null, nextAt: null, paid: item.transfer.amount,
    transfer: { ...item.transfer, result: 'confirmed' },
  }, partial ? '확인된 잔액만 입금됐어요' : '입금이 완료됐어요', won(item.transfer.amount) + ' 입금이 확인되었습니다.', time)
}
export function usedLimit(items, day = localDate()) {
  return items.reduce((total, item) => total + (item.transfer && localDate(item.transfer.time) === day ? item.transfer.amount : 0), 0)
}
function advance(item, items, time, rules = DEFAULT_RULES) {
  const next = { ...item, nextAt: time + pause, status: 'processing' }
  const issuerRef = 'CH-' + item.id.slice(3)
  const verifyRef = 'VR-' + item.id.slice(3)
  if (item.step === 0) {
    return event(next, 1, '핀 형식 확인', item.count + '장 자릿수 및 중복 검사 통과', 'success', time)
  }
  if (item.step === 1) {
    if (item.manual && !item.manualChecked) {
      return hold({ ...next, step: 1 }, 'manual', '수동 검증 대기', item.manual + ' 담당자가 발행사에서 직접 확인한 뒤 처리를 이어 갑니다.', time)
    }
    if (item.scenarios.every((scenario) => scenario === 'used')) {
      return reject({ ...next, step: 2 }, '발행사가 이미 사용된 핀으로 확인했습니다.', time, verifyRef)
    }
    if (rules.partialPolicy === 'reject' && item.balances.some((balance) => balance > 0 && balance < item.face)) {
      return reject({ ...next, step: 2 }, '잔액이 일부만 확인되어 운영 규칙(부분 잔액 반려)에 따라 반려했습니다. 금액을 확보하지 않았습니다.', time, verifyRef)
    }
    if (calc(item.balances, item.rate, item.fee).net <= 0) {
      return reject({ ...next, step: 2 }, '확인된 잔액에서 이체 수수료를 빼면 지급할 금액이 없어, 금액을 확보하지 않고 반려했습니다.', time, verifyRef)
    }
    const eligible = item.scenarios.filter((scenario) => scenario !== 'used').length
    return event(next, 2, item.manualChecked ? '수동 검증 결과 반영' : '발행사 검증 응답', item.count === eligible ? '사용 가능한 핀을 확인했습니다.' : '사용 가능 ' + eligible + '장 · 사용 완료 ' + (item.count - eligible) + '장', 'success', time, verifyRef)
  }
  if (item.step === 2) {
    const charge = { id: issuerRef, requests: 1, result: item.scenarios.includes('issuer') ? 'unknown' : 'confirmed' }
    if (charge.result === 'unknown') {
      return hold({ ...next, step: 3, charge }, 'issuer', '금액 확보 결과 미확인', '충전 응답이 없습니다. 관리자 확인을 기다리는 중입니다.', time, issuerRef)
    }
    const secured = item.balances.reduce((sum, value) => sum + value, 0)
    return event({ ...next, charge }, 3, '금액 확보 완료', '발행사 계정 충전 ' + won(secured), 'success', time, issuerRef)
  }
  if (item.step === 3) {
    if (!item.ownerMatch && !item.ownerConfirmed) {
      return hold({ ...next, step: 4 }, 'owner', '예금주가 달라 입금 보류', '예금주 조회 결과(' + item.ownerLookup + ')와 입력한 이름이 다릅니다. 신청 정보를 확인해 주세요.', time)
    }
    return event(next, 4, '예금주 확인 완료', '예금주 조회 결과와 입력한 이름이 일치합니다.', 'success', time)
  }
  if (item.step === 4) {
    const { net } = calc(item.balances, item.rate, item.fee)
    if (item.charge?.result !== 'confirmed' || net === 0) {
      return hold({ ...next, step: 5 }, 'amount', '지급 금액 확인 필요', '확보한 금액과 적용 수수료를 확인해 주세요.', time)
    }
    if (usedLimit(items, localDate(time)) + net > rules.dailyLimit) {
      return hold({ ...next, step: 5 }, 'limit', '일일 이체 한도 초과', '다음 영업일에 한도를 확인한 뒤 재처리할 수 있습니다.', time)
    }
    if (item.risk && !item.riskConfirmed) {
      return hold({ ...next, step: 5 }, 'risk', '관리자 확인 후 입금', item.risk, time)
    }
    const transfer = { id: 'TX-' + item.id.slice(3), amount: net, time, requests: 1, result: 'pending' }
    if (item.scenarios.includes('transfer')) {
      return hold({ ...next, step: 5, transfer }, 'transfer', '이체 응답 없음 · 결과 조회 예정', '동일한 거래번호로 기존 입금 결과를 확인합니다.', time, transfer.id)
    }
    return event({ ...next, transfer }, 5, '이체 요청 접수', won(net) + ' · 이체 요청 1회', 'waiting', time, transfer.id)
  }
  return resolveTransfer(item, time)
}

export function tick(state, now) {
  if (!state.items.some((item) => item.nextAt !== null && item.nextAt <= now)) return state
  const items = [...state.items]
  const rules = rulesOf(state)
  for (const [index, item] of items.entries()) {
    if (item.nextAt !== null && item.nextAt <= now) items[index] = advance(item, items, now, rules)
  }
  return { ...state, items }
}

async function application(product, inputs, id, created, risk = null) {
  const { pins, contact, name, account, bank } = inputs
  const scenarios = pins.map(scenarioForPin)
  const owner = inputs.registeredOwner ?? lookupOwner(bank, account)
  const manual = product.autoVerify === false ? '관리자가 이 상품권의 자동 검증을 중지해 둔 상태입니다.'
    : scenarios.includes('outage') ? '발행사 자동 검증이 응답 오류로 실패했습니다(화면·로그인 방식 변경 의심).' : null
  const item = {
    id, productId: product.id, product: product.name, color: product.color,
    rate: product.rate, face: product.face, fee: product.fee, count: pins.length,
    created, bank, nameMask: maskName(name), accountEnd: account.slice(-4),
    pinEnds: pins.map((pin) => pin.slice(-4)),
    fingerprints: await Promise.all(pins.map((pin) => pinKey(product.id, pin))),
    contactKey: await contactKey(contact), accountKey: await fingerprint(bank + ':' + account),
    ownerMatch: sameName(name, owner), ownerLookup: maskName(owner), manual,
    secret: await protect({ pins, contact, name, account, registeredOwner: owner }),
    scenarios, balances: scenarios.map((scenario) => scenario === 'used' ? 0 : scenario === 'partial' ? Math.floor(product.face / 2) : product.face),
    paid: 0, status: 'processing', step: 0, hold: null, history: [], alerts: [],
    risk, nextAt: created + pause,
  }
  return alert(event(item, 0, '신청 접수', product.name + ' ' + pins.length + '장', 'success', created), '매입 신청이 접수됐어요', product.name + ' ' + pins.length + '장의 처리 상태를 확인할 수 있어요.', created)
}

export function log(state, action, target, reason = '') {
  return { ...state, logs: [{ id: crypto.randomUUID(), actor: 'demo-operator', time: Date.now(), action, target, reason }, ...state.logs] }
}

const SEED_COUNT = 80
async function seed() {
  const now = Date.now()
  const names = ['윤서진', '김예수', '박하린', '강하루', '이시온', '채수민', '한라온']
  const distribution = ['normal', 'issuer', 'normal', 'transfer', 'partial', 'used', 'normal', 'owner', 'normal', 'partial', 'normal', 'normal']
  const counts = [9, 10, 8, 10, 7, 10, 9, 6, 10, 8, 10, 9, 5]
  const items = await Promise.all(Array.from({ length: SEED_COUNT }, async (_, index) => {
    const day = Math.floor(index * 14 / SEED_COUNT)
    const timestamp = new Date(now)
    timestamp.setDate(timestamp.getDate() - day)
    if (day) timestamp.setHours(9 + (index % 6) * 2, (index * 7) % 60, 0, 0)
    else timestamp.setTime(Math.max(new Date(now).setHours(0, 0, 0, 0), now - (index * 47 + 1) * 60000))
    const created = timestamp.getTime()
    const product = PRODUCTS[index % PRODUCTS.length]
    const scenario = distribution[index % distribution.length]
    const count = Math.min(counts[index % counts.length], Math.floor(DEFAULT_RULES.perRequestLimit / product.face))
    const pins = Array.from({ length: count }, (_, card) => examplePin(product.digits, card === 0 || scenario === 'used' ? scenario : 'normal', 100000 + index * 20 + card))
    const name = names[index % names.length]
    let item = await application(product, {
      pins, contact: index < 8 ? SAMPLE_CONTACT : '연락처-B' + index,
      account: '4837' + String(3921 + index * 37), name,
      bank: BANKS[index % BANKS.length], registeredOwner: scenario === 'owner' ? names[(index + 3) % names.length] : name,
    }, 'PN-S' + String(SEED_COUNT - index).padStart(4, '0'), created)
    while (item.nextAt && !(index === 3 && item.hold === 'transfer') && !(index === 0 && item.step === 2)) {
      item = advance(item, [], Math.min(item.nextAt, now))
    }
    if (item.nextAt) item.nextAt = now + 120000
    return item
  }))
  return {
    items, products: PRODUCTS, rules: { ...DEFAULT_RULES }, updated: now,
    logs: [{ id: 'seed', actor: 'demo-operator', time: now, action: '데모 데이터 생성', target: '최근 14일 · ' + SEED_COUNT + '건', reason: '' }],
  }
}

export function snapshot() {
  for (const legacy of LEGACY_KEYS) localStorage.removeItem(legacy)
  const value = localStorage.getItem(KEY)
  return value ? JSON.parse(value) : null
}

export function store(task = (state) => state) {
  return lock(async () => {
    const existing = snapshot()
    const next = await task(existing || await seed())
    if (next !== existing) localStorage.setItem(KEY, JSON.stringify(next))
    return next
  })
}
export function reset() {
  return store(() => seed())
}

export async function submit(state, productId, values) {
  const product = state.products.find((entry) => entry.id === productId && entry.active)
  if (!product || values.pins.some((pin) => pin.length !== product.digits)) {
    throw new Error('상품권 설정이 변경되었습니다. 종류와 핀 자릿수를 다시 확인해 주세요.')
  }
  const rules = rulesOf(state)
  if (product.face * values.pins.length > rules.perRequestLimit) {
    throw new Error('1회 신청 한도(액면 ' + won(rules.perRequestLimit) + ')를 넘었습니다. 나누어 신청해 주세요.')
  }
  const id = 'PN-' + crypto.randomUUID().slice(0, 8).toUpperCase()
  const item = await application(product, values, id, Date.now())
  const duplicate = item.fingerprints.findIndex((key) => state.items.some((other) => other.fingerprints.includes(key)))
  if (duplicate >= 0) throw new Error((duplicate + 1) + '번째 핀은 이미 접수되었습니다. 기존 신청 내역에서 확인해 주세요.')
  const sameDay = state.items.filter((entry) => localDate(entry.created) === localDate())
  const repeats = sameDay.filter((entry) => entry.contactKey === item.contactKey || entry.accountKey === item.accountKey).length
  const sample = normalizeContact(values.contact) === SAMPLE_CONTACT
  if (!sample && sameDay.filter((entry) => entry.contactKey === item.contactKey).length >= rules.perContactDaily) {
    throw new Error('같은 휴대폰 번호로는 하루 ' + rules.perContactDaily + '회까지 신청할 수 있습니다.')
  }
  const first = !state.items.some((entry) => entry.contactKey === item.contactKey)
  const risks = []
  if (first) risks.push('이 연락처의 첫 신청')
  if (repeats >= 8 && !sample) risks.push('같은 연락처 또는 계좌로 반복 신청')
  if (item.face * item.count >= 300000) risks.push('신청 액면가 30만원 이상')
  if (risks.length) item.risk = risks.join(' · ') + '이라 관리자 확인 뒤 입금합니다.'
  return { state: { ...state, items: [item, ...state.items] }, id }
}

export async function reviewAction(state, id, action, evidence, reason) {
  const item = state.items.find((entry) => entry.id === id)
  if (!item || item.status !== 'review' || item.transfer) throw new Error('현재 작업을 진행할 수 없는 상태입니다.')
  const now = Date.now()
  let changed
  if (action === 'reject' && item.hold === 'manual') {
    if (evidence !== 'invalid') throw new Error('수동 검증 결과를 선택해 주세요.')
    changed = reject(item, '담당자 수동 검증에서 사용할 수 없는 핀으로 확인했습니다. 금액을 확보하지 않았습니다. ' + reason, now)
  } else if (action === 'reject') {
    if (item.hold !== 'issuer' || evidence !== 'unsecured') throw new Error('발행사에서 미충전을 확인한 뒤 반려할 수 있습니다.')
    changed = reject({ ...item, charge: { ...item.charge, result: 'unsecured' } }, '발행사 기록에서 금액 미확보가 확인되었습니다. ' + reason, now, item.charge.id)
  } else if (item.hold === 'issuer' && evidence === 'secured') {
    changed = {
      ...event(item, 3, '발행사 충전 기록 대조 완료', '기존 거래에서 ' + won(item.balances.reduce((sum, amount) => sum + amount, 0)) + ' 확보를 확인했습니다. 충전 요청 1회.', 'success', now, item.charge.id),
      charge: { ...item.charge, result: 'confirmed' },
    }
  } else if (item.hold === 'manual' && evidence === 'usable') {
    changed = { ...event(item, 1, '수동 검증 완료', '담당자가 발행사에서 사용 가능 여부를 직접 확인했습니다.', 'success', now), manualChecked: true }
  } else if (item.hold === 'owner' && evidence.trim() && sameName(evidence.trim(), (await reveal(item)).registeredOwner)) {
    const values = await reveal(item)
    changed = {
      ...event(item, 4, '정정한 예금주 일치 확인', '예금주 조회 결과와 일치합니다.', 'success', now),
      nameMask: maskName(evidence.trim()), ownerConfirmed: true, secret: await protect({ ...values, name: evidence.trim() }),
    }
  } else if (item.hold === 'risk' && evidence === 'approved') {
    changed = { ...event(item, 4, '관리자 확인 완료', '관리자가 신청 정보와 수취 계좌를 검토했습니다.', 'success', now), riskConfirmed: true }
  } else if (item.hold === 'limit' && usedLimit(state.items) + calc(item.balances, item.rate, item.fee).net <= rulesOf(state).dailyLimit) {
    changed = event(item, 4, '이체 한도 재확인', '현재 일일 한도 안에서 지급할 수 있습니다.', 'success', now)
  } else {
    throw new Error(item.hold === 'limit' ? '일일 이체 한도가 아직 부족합니다.' : item.hold === 'owner' ? '예금주 조회 결과와 일치하지 않습니다. 신청자에게 확인한 이름을 입력해 주세요.' : '확인 결과를 다시 확인해 주세요.')
  }
  if (action !== 'reject') changed = { ...changed, status: 'processing', hold: null, nextAt: now + pause }
  return log({ ...state, items: state.items.map((entry) => entry.id === id ? changed : entry) }, action === 'reject' ? '신청 반려' : '재처리 승인', id, reason)
}
