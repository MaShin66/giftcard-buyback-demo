import { useState } from 'react'
import { Activity, ArrowDownToLine, ArrowLeft, ArrowRight, ArrowUpRight, Banknote, ChartColumn, ChevronRight, CircleAlert, ClipboardList, Clock3, Eye, Gauge, LayoutDashboard, ListFilter, LockKeyhole, Plus, ShieldCheck, SlidersHorizontal, Ticket, Wallet } from 'lucide-react'
import { DEFAULT_RULES, PRODUCT_COLORS, rulesOf, STATUSES, calc, dateTime, digitsOnly, formatNumber, formatPin, localDate, log, normalizeContact, reveal, reviewAction, usedLimit, won } from './model'
import { Badge, Empty, Modal, ProductMark, Timeline } from './ui'

export const ADMIN_NAV = [
  { path: 'admin', label: '대시보드', icon: LayoutDashboard },
  { path: 'admin/orders', label: '매입 신청 관리', icon: ClipboardList },
  { path: 'admin/products', label: '상품권·시세 관리', icon: Ticket },
  { path: 'admin/reports', label: '매입 내역 집계', icon: Activity },
  { path: 'admin/logs', label: '보안·작업 기록', icon: ShieldCheck },
]

function AdminTitle({ title, detail, children }) {
  return <header className="admin-title"><div><h1>{title}</h1><p>{detail}</p></div>{children}</header>
}

export function Login({ onLogin }) {
  const [phase, setPhase] = useState(1)
  const [login, setLogin] = useState('demo-operator')
  const [password, setPassword] = useState('pinyeoul-demo')
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  async function next(event) {
    event.preventDefault()
    setError('')
    if (phase === 1) {
      if (login !== 'demo-operator' || password !== 'pinyeoul-demo') return setError('미리 입력된 데모 아이디와 비밀번호를 사용해 주세요.')
      setPhase(2)
    } else {
      if (!/^\d{6}$/.test(code)) return setError('숫자 6자리 인증번호를 입력해 주세요.')
      setBusy(true)
      try { await onLogin() }
      catch (problem) { setError(problem.message) }
      finally { setBusy(false) }
    }
  }
  return <div className="login-layout"><form className="panel auth-panel login-panel" onSubmit={next}>
    <span className="login-icon"><LockKeyhole size={25}/></span><h1>{phase === 1 ? '관리자 로그인' : '2단계 인증'}</h1>
    <p>{phase === 1 ? '매입 신청과 입금 상태를 관리하는 운영 콘솔입니다.' : '데모에서는 숫자 6자리를 입력하면 인증됩니다.'}</p>
    {phase === 1 ? <>
      <label className="field-block">아이디<input autoComplete="off" value={login} onChange={(event) => setLogin(event.target.value)}/></label>
      <label className="field-block">비밀번호<input type="password" autoComplete="off" value={password} onChange={(event) => setPassword(event.target.value)}/></label>
    </> : <label className="field-block">인증번호<input autoFocus autoComplete="off" inputMode="numeric" placeholder="숫자 6자리" value={code} onChange={(event) => setCode(digitsOnly(event.target.value).slice(0, 6))}/></label>}
    {error && <p role="alert" className="error-text">{error}</p>}
    <button className="button primary full" disabled={busy}>{phase === 1 ? '로그인' : '인증하고 계속'} <ArrowRight size={17}/></button>
    {phase === 2 && <button className="text-button" type="button" onClick={() => { setPhase(1); setError(''); setCode('') }}><ArrowLeft size={15}/> 로그인으로 돌아가기</button>}
  </form></div>
}

const holdLabel = {
  manual: '수동 검증 대기', issuer: '충전 결과 미확인', owner: '예금주 불일치', amount: '지급 금액 확인', limit: '일일 한도 초과', risk: '첫·반복·고액 신청', transfer: '이체 결과 조회 중',
}
const DAY = 86400000
function since(time) {
  const minutes = Math.max(1, Math.round((Date.now() - time) / 60000))
  return minutes < 60 ? minutes + '분 전' : minutes < 1440 ? Math.floor(minutes / 60) + '시간 전' : Math.floor(minutes / 1440) + '일 전'
}
const manWon = (amount) => amount >= 10000 ? formatNumber(Math.round(amount / 10000)) + '만' : formatNumber(amount)

export function Dashboard({ state }) {
  const today = state.items.filter((item) => localDate(item.created) === localDate())
  const paid = state.items.filter((item) => item.paid && localDate(item.history.at(-1).time) === localDate())
  const limit = usedLimit(state.items)
  const dailyLimit = rulesOf(state).dailyLimit
  const review = state.items.filter((item) => item.status === 'review')
  const ratio = Math.min(limit / dailyLimit * 100, 100)
  const reasons = Object.keys(holdLabel).map((hold) => [hold, review.filter((item) => item.hold === hold).length]).filter(([, count]) => count)
  const start = new Date().setHours(0, 0, 0, 0)
  const days = Array.from({ length: 7 }, (_, index) => {
    const day = localDate(new Date(start).setDate(new Date(start).getDate() - (6 - index)))
    const total = state.items.reduce((sum, item) => sum + (item.paid && localDate(item.history.at(-1).time) === day ? item.paid : 0), 0)
    return { day, total }
  })
  const maxDay = Math.max(1, ...days.map((entry) => entry.total))
  const verification = state.products.map((product) => {
    const checked = state.items.filter((item) => item.productId === product.id && item.created >= Date.now() - 14 * DAY && item.history.some((entry) => entry.step === 2))
    const passed = checked.filter((item) => !item.history.some((entry) => entry.step === 2 && entry.tone === 'error'))
    const cards = checked.reduce((sum, item) => sum + item.count, 0)
    const usable = checked.reduce((sum, item) => sum + item.scenarios.filter((scenario) => scenario !== 'used').length, 0)
    return { product, checked: checked.length, cards, rate: checked.length ? Math.round(passed.length / checked.length * 100) : null, cardRate: cards ? Math.round(usable / cards * 100) : null }
  })
  return <>
    <AdminTitle title="대시보드" detail="오늘 접수된 매입 신청과 입금 잔여 한도를 확인하세요."><span className="today"><Clock3 size={15}/>{localDate()}</span></AdminTitle>
    <div className="kpi-grid">
      <div className="panel kpi"><span><ClipboardList size={19}/></span><p>오늘 신청</p><strong>{formatNumber(today.length)}<small>건</small></strong></div>
      <div className="panel kpi"><span><Banknote size={19}/></span><p>오늘 입금액</p><strong>{formatNumber(paid.reduce((sum, item) => sum + item.paid, 0))}<small>원</small></strong></div>
      <a className="panel kpi review-kpi" href="#admin/orders?status=review"><span><Eye size={19}/></span><p>확인 필요 · 전체</p><strong>{review.length}<small>건</small></strong><ArrowUpRight size={17} className="kpi-arrow"/></a>
    </div>
    <div className="dashboard-grid">
      <section className="panel admin-panel"><div className="section-heading compact"><div><h2>오늘의 처리 상태</h2><p>오늘 접수 기준</p></div></div>
        <div className="status-summary">{Object.keys(STATUSES).map((status) => <a key={status} href={'#admin/orders?status=' + status + '&from=' + localDate()}><Badge status={status}/><b>{today.filter((item) => item.status === status).length}건</b><ChevronRight size={15}/></a>)}</div>
      </section>
      <section className="panel admin-panel limit"><div className="section-heading compact"><div><h2>일일 이체 한도</h2><p>입금 요청 금액 기준 · 응답 대기 포함</p></div><Wallet size={21}/></div>
        <div className="limit-amount"><strong>{won(limit)}</strong><span> / {won(dailyLimit)}</span></div>
        <progress max="100" value={ratio} aria-label="일일 이체 한도 사용량"/>
        <div className="limit-meta"><span>{ratio.toFixed(1)}% 사용</span><b>{won(Math.max(0, dailyLimit - limit))} 남음</b></div>
        <p className="limit-note">한도에 닿으면 자동 입금을 멈추고 확인 필요로 넘깁니다.</p>
      </section>
    </div>
    <div className="dashboard-grid">
      <section className="panel admin-panel review-queue"><div className="section-heading compact"><div><h2>확인 필요 {review.length}건</h2><p>자동으로 반려·재시도하지 않고 담당자 확인을 기다리는 건</p></div><CircleAlert size={21}/></div>
        {reasons.length > 0 && <div className="reason-chips">{reasons.map(([hold, count]) => <span key={hold} className="reason-chip">{holdLabel[hold]} <b>{count}</b></span>)}</div>}
        {review.length ? <ul className="review-list">{review.map((item) => <li key={item.id}><a href={'#admin/order/' + item.id}>
          <span className="review-reason">{holdLabel[item.hold] ?? '확인 필요'}</span>
          <span className="review-main"><b>{item.id}</b><small>{item.product} {item.count}장 · {since(item.history.at(-1).time)}</small></span>
          <strong>{won(calc(item.balances, item.rate, item.fee).net)}</strong><ChevronRight size={15}/>
        </a></li>)}</ul> : <Empty title="확인할 건이 없습니다"/>}
      </section>
      <section className="panel admin-panel week-chart"><div className="section-heading compact"><div><h2>최근 7일 입금액</h2><p>입금 완료·부분 지급 합계</p></div><ChartColumn size={21}/></div>
        <div className="week-bars" role="img" aria-label={'최근 7일 입금액: ' + days.map((entry) => entry.day.slice(5) + ' ' + won(entry.total)).join(', ')}>
          {days.map((entry, index) => <div key={entry.day} className={index === 6 ? 'week-bar today-bar' : 'week-bar'}>
            <span>{manWon(entry.total)}</span><div><i style={{ height: Math.max(entry.total / maxDay * 100, entry.total ? 4 : 0) + '%' }}/></div><small>{index === 6 ? '오늘' : entry.day.slice(5).replace('-', '.')}</small>
          </div>)}
        </div>
        <div className="limit-meta week-total"><span>7일 합계</span><b>{won(days.reduce((sum, entry) => sum + entry.total, 0))}</b></div>
      </section>
    </div>
    <section className="panel admin-panel verify-panel"><div className="section-heading compact"><div><h2>상품권별 자동 검증 성공률</h2><p>최근 14일 · 성공률이 갑자기 떨어지면 발행사 화면·응답 형식 변경을 먼저 의심합니다</p></div><Gauge size={21}/></div>
      <div className="table-scroll"><table>
        <thead><tr><th>상품권</th><th className="number">검증 신청</th><th className="number">검증 핀</th><th>신청 기준 성공률</th><th className="number">핀 기준</th><th>상태</th></tr></thead>
        <tbody>{verification.map(({ product, checked, cards, rate, cardRate }) => <tr key={product.id}>
          <td><span className="table-product"><ProductMark color={product.color} size={14}/>{product.name}</span></td>
          <td className="number">{checked}건</td><td className="number">{cards}장</td>
          <td><span className="rate-cell"><span className="bar" aria-hidden="true"><i style={{ width: (rate ?? 0) + '%' }}/></span><b>{rate === null ? '—' : rate + '%'}</b></span></td>
          <td className="number">{cardRate === null ? '—' : cardRate + '%'}</td>
          <td>{!product.active ? <span className="badge rejected"><i/>판매 중지</span> : product.autoVerify === false ? <span className="badge review"><i/>자동 검증 중지 · 수동 검증</span> : rate === null || rate >= 80 ? <span className="badge complete"><i/>자동 검증 정상</span> : <span className="badge review"><i/>점검 필요</span>}</td>
        </tr>)}</tbody>
      </table></div>
    </section>
    <section className="panel admin-panel recent-panel"><div className="section-heading compact"><div><h2>최근 신청</h2></div><a className="text-button" href="#admin/orders">신청 관리 <ArrowRight size={15}/></a></div><OrderTable items={state.items.slice(0, 5)}/></section>
  </>
}

function OrderTable({ items }) {
  return <div className="table-scroll"><table>
    <thead><tr><th>신청번호</th><th>접수 시각</th><th>상품권</th><th>상태</th><th className="number">입금액</th><th><span className="sr-only">자세히</span></th></tr></thead>
    <tbody>{items.map((item) => <tr key={item.id}><td><a href={'#admin/order/' + item.id} className="order-link">{item.id}</a></td><td>{dateTime(item.created)}</td>
      <td><span className="table-product"><ProductMark color={item.color} size={14}/>{item.product} <small>{item.count}장</small></span></td>
      <td><Badge status={item.status}/></td><td className="number">{item.paid ? won(item.paid) : '—'}</td>
      <td><a className="icon-button" href={'#admin/order/' + item.id} aria-label={item.id + ' 자세히'}><ChevronRight size={17}/></a></td></tr>)}</tbody>
  </table></div>
}

export function Orders({ state, query }) {
  const [status, setStatus] = useState(query.get('status') || '')
  const [product, setProduct] = useState('')
  const [from, setFrom] = useState(query.get('from') || '')
  const [to, setTo] = useState('')
  const items = state.items.filter((item) => (!status || item.status === status) && (!product || item.productId === product) && inRange(item, from, to))
  return <>
    <AdminTitle title="매입 신청 관리" detail="발행사 검증, 금액 확보, 입금 결과를 신청별로 확인하세요."/>
    <section className="panel admin-panel">
      <div className="filters"><span><ListFilter size={18}/> 필터</span>
        <label>상태<select aria-label="상태" value={status} onChange={(event) => setStatus(event.target.value)}><option value="">전체 상태</option>{Object.entries(STATUSES).map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>
        <label>상품권<select aria-label="상품권" value={product} onChange={(event) => setProduct(event.target.value)}><option value="">전체 상품권</option>{state.products.map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>)}</select></label>
        <label>시작일<input type="date" value={from} max={to || undefined} onChange={(event) => setFrom(event.target.value)}/></label>
        <label>종료일<input type="date" value={to} min={from || undefined} onChange={(event) => setTo(event.target.value)}/></label>
        <button className="button quiet" onClick={() => { setStatus(''); setProduct(''); setFrom(''); setTo('') }}>필터 초기화</button>
      </div>
      <div className="table-count">신청 <strong>{items.length}건</strong></div>
      {items.length ? <OrderTable items={items}/> : <Empty title="조건에 맞는 신청이 없습니다" body="필터를 조정해 주세요."/>}
    </section>
  </>
}

const holdText = {
  issuer: ['발행사 충전 결과 확인 필요', '발행사 거래번호로 충전 기록을 대조하세요. 금액 확보가 확인되면 재처리, 미확보가 확인되면 반려할 수 있습니다.'],
  manual: ['수동 검증 대기 · 자동 처리 중단', '자동 검증을 쓸 수 없어 넘어온 건입니다. 발행사에서 핀을 직접 확인한 뒤, 사용 가능하면 재처리(금액 확보부터 이어서), 사용할 수 없으면 반려하세요.'],
  owner: ['예금주 불일치 · 입금 보류', '신청자에게 확인한 예금주로 정정 후 재처리하세요. 조회 결과와 일치해야 재처리됩니다. 열람하면 조회된 예금주 전체 이름이 보입니다.'],
  amount: ['지급 금액 확인 필요', '확보한 잔액과 적용 수수료를 확인하세요. 이 데모에서는 지급액이 0원이면 이체가 보류됩니다.'],
  limit: ['일일 한도 초과', '잔여 한도를 확인한 후 재처리하면 기존 충전 내역을 사용해 이체합니다.'],
  risk: ['첫·반복·고액 신청 확인 필요', '처음 신청한 연락처, 반복 신청, 액면 30만원 이상 신청은 자동 입금하지 않습니다. 신청 내역과 수취 계좌를 검토하고 사유를 남긴 뒤 재처리하세요.'],
  transfer: ['이체 응답 대기 · 동일 거래 조회', '기존 거래번호로 입금 결과를 확인 중입니다. 이체 요청은 1회로 유지됩니다.'],
}

export function OrderDetail({ state, update, id }) {
  const [dialog, setDialog] = useState('')
  const [reason, setReason] = useState('')
  const [evidence, setEvidence] = useState('')
  const [secret, setSecret] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const item = state.items.find((entry) => entry.id === id)
  if (!item) return <Empty title="신청이 없습니다"/>
  const hold = holdText[item.hold]
  const estimate = calc(Array(item.count).fill(item.face), item.rate, item.fee).net
  const secured = item.charge?.result === 'confirmed' ? item.balances.reduce((sum, value) => sum + value, 0) : null
  const canRetry = item.status === 'review' && item.hold !== 'amount' && !item.transfer
  const canReject = item.status === 'review' && (item.hold === 'issuer' || item.hold === 'manual') && !item.transfer
  const source = state.products.find((entry) => entry.id === item.productId)
  function show(mode) { setReason(''); setEvidence(''); setError(''); setDialog(mode) }
  async function confirm(event) {
    event.preventDefault()
    if (!reason.trim()) return setError('사유를 입력해 주세요.')
    setBusy(true)
    setError('')
    try {
      if (dialog === '열람') {
        let values
        await update(async (latest) => {
          const current = latest.items.find((entry) => entry.id === id)
          if (!current) throw new Error('신청이 삭제되었습니다.')
          values = await reveal(current)
          return log(latest, '민감정보 열람', id, reason.trim())
        })
        setSecret(values)
      } else {
        await update((latest) => reviewAction(latest, id, dialog === '반려' ? 'reject' : 'retry', evidence, reason.trim()))
        setSecret(null)
      }
      setDialog('')
    } catch (problem) { setError(problem.message) }
    finally { setBusy(false) }
  }
  return <>
    <a href="#admin/orders" className="text-button back-link"><ArrowLeft size={16}/> 신청 목록</a>
    <AdminTitle title={item.id} detail={item.product + ' · ' + item.count + '장 · ' + dateTime(item.created)}><Badge status={item.status}/></AdminTitle>
    {hold && <section className="review-banner"><ShieldCheck size={22}/><div><h3>{hold[0]}</h3><p>{hold[1]}</p></div><div className="review-actions">
      {canReject && <button className="button quiet" onClick={() => show('반려')}>반려</button>}
      {canRetry && <button className="button primary" onClick={() => show('재처리')}>재처리 <ArrowRight size={16}/></button>}
    </div></section>}
    <div className="detail-grid">
      <section className="panel admin-panel flow-panel"><h2>처리 타임라인</h2><Timeline item={item} admin/></section>
      <div className="form-stack">
        <section className="panel admin-panel detail-panel"><div className="section-heading compact"><div><h2>신청 정보</h2></div><button className="button quiet" onClick={() => secret ? setSecret(null) : show('열람')}><Eye size={16}/> {secret ? '다시 가리기' : '열람'}</button></div>
          <dl className="detail-data">
            <div><dt>상품권 핀</dt><dd>{item.pinEnds.map((end, index) => <div key={index}>{secret ? formatPin(secret.pins[index], secret.pins[index].length) : '···· ' + end}</div>)}</dd></div>
            <div><dt>입금 계좌</dt><dd>{item.bank}<br/>{secret ? secret.account : '···· ' + item.accountEnd}</dd></div>
            <div><dt>예금주</dt><dd>{secret ? secret.name : item.nameMask}</dd></div>
            {item.ownerLookup && <div><dt>예금주 조회 결과</dt><dd>{secret ? secret.registeredOwner : item.ownerLookup}</dd></div>}
            <div><dt>휴대폰 번호</dt><dd>{secret ? (/^\d+$/.test(normalizeContact(secret.contact)) ? '···· ' + normalizeContact(secret.contact).slice(-4) : secret.contact) : '비공개'}</dd></div>
          </dl>
        </section>
        <section className="panel admin-panel detail-panel"><h2>금액 및 거래</h2><dl className="detail-data">
          <div><dt>접수 시 예정액</dt><dd>{won(estimate)}</dd></div><div><dt>확보 금액</dt><dd>{secured === null ? '—' : won(secured)}</dd></div>
          <div><dt>최종 입금액</dt><dd>{item.paid ? won(item.paid) : '—'}</dd></div>
          <div><dt>충전 요청</dt><dd>{item.charge?.requests ?? 0}회</dd></div>
          <div><dt>이체 요청</dt><dd>{item.transfer?.requests ?? 0}회 {item.transfer && <code>{item.transfer.id}</code>}</dd></div>
          <div><dt>신청 시 매입률</dt><dd>{item.rate}%</dd></div>
          {source && source.rate !== item.rate && <div><dt>현재 매입률</dt><dd>{source.rate}%</dd></div>}
        </dl></section>
      </div>
    </div>
    {dialog && <Modal title={dialog === '열람' ? '민감정보 열람' : '신청 ' + dialog} onClose={() => { if (!busy) setDialog('') }}>
      <form onSubmit={confirm}>
        {dialog === '열람' ? <p>사유를 남기면 핀번호와 계좌번호가 표시됩니다. 작업 기록에 사유와 시간이 남습니다.</p> : <p>{hold?.[1]}</p>}
        {dialog !== '열람' && item.hold === 'manual' && <label className="field-block">수동 검증 결과<select aria-label="수동 검증 결과" value={evidence} onChange={(event) => setEvidence(event.target.value)}><option value="">결과를 선택하세요</option>{dialog === '반려' ? <option value="invalid">사용 불가 확인</option> : <option value="usable">사용 가능 확인</option>}</select></label>}
        {dialog !== '열람' && item.hold === 'issuer' && <label className="field-block">발행사 확인 결과<select aria-label="발행사 확인 결과" value={evidence} onChange={(event) => setEvidence(event.target.value)}><option value="">결과를 선택하세요</option>{dialog === '반려' ? <option value="unsecured">미충전 확인</option> : <option value="secured">기존 충전 확인</option>}</select></label>}
        {dialog === '재처리' && item.hold === 'owner' && <label className="field-block">정정할 예금주<input value={evidence} onChange={(event) => setEvidence(event.target.value)}/></label>}
        {dialog === '재처리' && item.hold === 'risk' && <label className="checkbox"><input type="checkbox" checked={evidence === 'approved'} onChange={(event) => setEvidence(event.target.checked ? 'approved' : '')}/> 신청 정보 검토 완료</label>}
        <label className="field-block">사유<textarea rows="3" value={reason} maxLength={140} onChange={(event) => setReason(event.target.value)} placeholder="업무상 확인 사유를 입력하세요"/></label>
        {error && <p className="error-text" role="alert">{error}</p>}
        <div className="modal-actions"><button className="button quiet" type="button" disabled={busy} onClick={() => setDialog('')}>취소</button><button className="button primary" disabled={busy}>{dialog} 확인</button></div>
      </form>
    </Modal>}
  </>
}

const blankProduct = { name: '', digits: '16', face: '50000', rate: '90', fee: '500', active: true, autoVerify: true }

export function Products({ state, update }) {
  const [edit, setEdit] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  function change(key, value) { setEdit((existing) => ({ ...existing, [key]: value })) }
  function start(product) { setError(''); setEdit(product ? { ...product } : { ...blankProduct }) }
  async function save(event) {
    event.preventDefault()
    setError('')
    const name = edit.name.trim()
    const face = Number(edit.face), rate = Number(edit.rate), fee = Number(edit.fee)
    if (!name || [edit.face, edit.rate, edit.fee].some((value) => String(value).trim() === '') || !Number.isSafeInteger(face) || !Number.isSafeInteger(fee) || rate <= 0 || rate > 100 || fee < 0 || face < 1000 || face > 1000000 || fee >= calc([face], rate, 0).net) {
      return setError('상품권 이름과 금액을 확인해 주세요. 이체 수수료는 1장 매입 금액보다 작아야 합니다.')
    }
    setBusy(true)
    try {
      await update((latest) => {
        if (latest.products.some((item) => item.name === name && item.id !== edit.id)) throw new Error('같은 이름의 상품권이 이미 있습니다.')
        const product = { id: edit.id ?? crypto.randomUUID(), color: edit.color ?? PRODUCT_COLORS[latest.products.length % PRODUCT_COLORS.length], name, digits: Number(edit.digits), face, rate, fee, active: edit.active, autoVerify: edit.autoVerify !== false }
        const products = edit.id ? latest.products.map((item) => item.id === product.id ? product : item) : [...latest.products, product]
        return log({ ...latest, products, updated: Date.now() }, edit.id ? '시세·상품권 수정' : '상품권 등록', product.name, product.rate + '% · 이체 수수료 ' + won(product.fee) + ' · ' + (product.active ? '판매 중' : '판매 중지'))
      })
      setEdit(null)
    } catch (problem) { setError(problem.message) }
    finally { setBusy(false) }
  }
  async function toggleVerify(product) {
    setError('')
    setBusy(true)
    try {
      await update((latest) => {
        const autoVerify = latest.products.find((item) => item.id === product.id)?.autoVerify === false
        const products = latest.products.map((item) => item.id === product.id ? { ...item, autoVerify } : item)
        return log({ ...latest, products }, autoVerify ? '자동 검증 재개' : '자동 검증 중지', product.name, autoVerify ? '새 신청부터 자동 검증' : '새 신청은 수동 검증 대기로 전환')
      })
    } catch (problem) { setError(problem.message) }
    finally { setBusy(false) }
  }
  return <>
    <AdminTitle title="상품권·시세 관리" detail="저장한 시세와 판매 상태는 신규 신청 화면에 바로 반영됩니다."><button className="button primary" onClick={() => start()}><Plus size={16}/> 상품권 등록</button></AdminTitle>
    <section className="panel admin-panel"><div className="table-scroll"><table>
      <thead><tr><th>상품권</th><th>핀 형식</th><th>액면가</th><th>매입률</th><th>이체 수수료</th><th>판매 상태</th><th>자동 검증</th><th>관리</th></tr></thead>
      <tbody>{state.products.map((product) => <tr key={product.id}><td><span className="table-product"><ProductMark color={product.color}/><b>{product.name}</b></span></td><td>{product.digits}자리</td><td>{won(product.face)}</td><td>{product.rate}%</td><td>{won(product.fee)}</td><td><span className={'badge ' + (product.active ? 'complete' : 'rejected')}><i/>{product.active ? '판매 중' : '판매 중지'}</span></td>
        <td><span className="table-actions"><span className={'badge ' + (product.autoVerify === false ? 'review' : 'complete')}><i/>{product.autoVerify === false ? '중지 · 수동' : '정상'}</span><button className="text-button" disabled={busy} onClick={() => toggleVerify(product)}>{product.autoVerify === false ? '재개' : '중지'}</button></span></td>
        <td><button className="button quiet small" onClick={() => start(product)}>수정</button></td></tr>)}</tbody>
    </table></div>
      <p className="limit-note">발행사 충전 한도에 닿았거나 발행사 화면·로그인 방식이 바뀌어 자동 검증이 실패하면 자동 검증 '중지'를 누릅니다. 이후 새 신청은 금액 확보 전에 '수동 검증 대기'로 넘어가고, 담당자가 직접 확인한 뒤 처리를 이어 갑니다.</p>
    </section>
    {error && !edit && <p className="error-text" role="alert">{error}</p>}
    <RulesPanel state={state} update={update}/>
    {edit && <Modal title={edit.id ? '상품권 수정' : '상품권 등록'} onClose={() => { if (!busy) setEdit(null) }}>
      <form onSubmit={save}>
        <label className="field-block">상품권 이름<input value={edit.name} maxLength={35} onChange={(event) => change('name', event.target.value)}/></label>
        <div className="field-grid"><label>핀 형식<select aria-label="핀 형식" value={edit.digits} onChange={(event) => change('digits', event.target.value)}><option value="16">16자리 · 4-4-4-4</option><option value="18">18자리 · 6-6-6</option></select></label>
          <label>액면가 (원)<input type="number" min="1000" max="1000000" value={edit.face} onChange={(event) => change('face', event.target.value)}/></label></div>
        <div className="field-grid"><label>매입률 (%)<input type="number" min="0.01" max="100" step=".01" value={edit.rate} onChange={(event) => change('rate', event.target.value)}/></label>
          <label>이체 수수료 (원)<input type="number" min="0" value={edit.fee} onChange={(event) => change('fee', event.target.value)}/></label></div>
        <label className="checkbox"><input type="checkbox" checked={!edit.active} onChange={(event) => change('active', !event.target.checked)}/> 판매 중지</label>
        {error && <p className="error-text" role="alert">{error}</p>}
        <div className="modal-actions"><button type="button" className="button quiet" onClick={() => setEdit(null)} disabled={busy}>취소</button><button className="button primary" disabled={busy}>저장</button></div>
      </form>
    </Modal>}
  </>
}

function RulesPanel({ state, update }) {
  const current = rulesOf(state)
  const [rules, setRules] = useState(() => ({ ...current }))
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const change = (key, value) => { setMessage(''); setRules((existing) => ({ ...existing, [key]: value })) }
  async function save(event) {
    event.preventDefault()
    setError('')
    setMessage('')
    const next = { partialPolicy: rules.partialPolicy === 'reject' ? 'reject' : 'partial', perRequestLimit: Number(rules.perRequestLimit), dailyLimit: Number(rules.dailyLimit), perContactDaily: Number(rules.perContactDaily) }
    if (![next.perRequestLimit, next.dailyLimit, next.perContactDaily].every(Number.isSafeInteger) || next.perRequestLimit < 10000 || next.dailyLimit < next.perRequestLimit || next.perContactDaily < 1 || next.perContactDaily > 50) {
      return setError('한도 값을 확인해 주세요. 1일 이체 한도는 1회 신청 한도보다 커야 하고, 신청 횟수는 1~50회입니다.')
    }
    setBusy(true)
    try {
      await update((latest) => log({ ...latest, rules: next }, '운영 규칙 변경', '매입 규칙',
        '부분 잔액 ' + (next.partialPolicy === 'partial' ? '부분 입금' : '반려') + ' · 1회 ' + won(next.perRequestLimit) + ' · 1일 이체 ' + won(next.dailyLimit) + ' · 번호당 하루 ' + next.perContactDaily + '회'))
      setMessage('저장했습니다. 신규 신청과 진행 중인 처리에 바로 적용됩니다.')
    } catch (problem) { setError(problem.message) }
    finally { setBusy(false) }
  }
  return <section className="panel admin-panel rules-panel">
    <div className="section-heading compact"><div><h2>운영 규칙 · 한도</h2><p>돈이 잘못 나가지 않게 하는 기준값입니다.</p></div><SlidersHorizontal size={21}/></div>
    <form onSubmit={save}>
      <div className="rules-grid">
        <label>잔액이 일부만 확인될 때<select aria-label="부분 잔액 처리" value={rules.partialPolicy} onChange={(event) => change('partialPolicy', event.target.value)}>
          <option value="partial">확인된 금액만 부분 입금</option><option value="reject">전체 반려</option></select>
          <small>반려를 고르면 금액을 확보하기 전에 멈춥니다.</small></label>
        <label>1회 신청 한도 (액면, 원)<input type="number" min="10000" step="10000" value={rules.perRequestLimit} onChange={(event) => change('perRequestLimit', event.target.value)}/>
          <small>넘으면 신청 화면에서 나누어 신청하도록 안내합니다.</small></label>
        <label>1일 이체 한도 (원)<input type="number" min="10000" step="10000" value={rules.dailyLimit} onChange={(event) => change('dailyLimit', event.target.value)}/>
          <small>닿으면 자동 입금을 멈추고 확인 필요로 넘깁니다.</small></label>
        <label>같은 휴대폰 번호 하루 신청 횟수<input type="number" min="1" max="50" value={rules.perContactDaily} onChange={(event) => change('perContactDaily', event.target.value)}/>
          <small>데모 체험용 예시 연락처는 제외됩니다.</small></label>
      </div>
      {error && <p className="error-text" role="alert">{error}</p>}
      {message && <p className="success-text" role="status">{message}</p>}
      <div className="rules-actions">
        <button type="button" className="button quiet" disabled={busy} onClick={() => { setRules({ ...DEFAULT_RULES }); setMessage(''); setError('') }}>기본값으로</button>
        <button className="button primary" disabled={busy}>규칙 저장</button>
      </div>
    </form>
  </section>
}

function inRange(item, from, to) {
  const day = localDate(item.created)
  return (!from || day >= from) && (!to || day <= to)
}
function csvCell(value) {
  const cell = String(value)
  return '"' + (/^[=+\-@\t\r]/.test(cell) ? "'" + cell : cell).replaceAll('"', '""') + '"'
}
function download(rows) {
  const csv = [['기간 시작', '기간 종료', '상품권', '신청 건수', '지급 건수', '입금액(원)'], ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n')
  const url = URL.createObjectURL(new Blob(['\ufeff', csv], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = '핀여울-매입집계.csv'
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function Reports({ state, update }) {
  const [from, setFrom] = useState(() => { const date = new Date(); date.setDate(date.getDate() - 13); return localDate(date) })
  const [to, setTo] = useState(localDate())
  const [product, setProduct] = useState('')
  const [error, setError] = useState('')
  const rows = state.products.filter((entry) => !product || entry.id === product).map((entry) => {
    const matching = state.items.filter((item) => item.productId === entry.id && inRange(item, from, to))
    return { ...entry, requests: matching.length, paid: matching.filter((item) => item.paid > 0).length, total: matching.reduce((sum, item) => sum + item.paid, 0) }
  })
  const max = Math.max(1, ...rows.map((row) => row.total))
  async function exportCsv() {
    try {
      await update((latest) => log(latest, '집계 CSV 다운로드', '매입 내역 집계', (from || '전체') + ' ~ ' + (to || '전체')))
      download(rows.map((row) => [from, to, row.name, row.requests, row.paid, row.total]))
      setError('')
    } catch (problem) { setError(problem.message) }
  }
  return <>
    <AdminTitle title="매입 내역 집계" detail="접수일 기준으로 신청 건수와 지급 완료 금액을 집계합니다."><button className="button primary" onClick={exportCsv}><ArrowDownToLine size={17}/> CSV 내려받기</button></AdminTitle>
    {error && <p className="error-text" role="alert">{error}</p>}
    <section className="panel admin-panel report-filter"><div className="filters">
      <label>시작일<input type="date" value={from} max={to || undefined} onChange={(event) => setFrom(event.target.value)}/></label>
      <label>종료일<input type="date" value={to} min={from || undefined} onChange={(event) => setTo(event.target.value)}/></label>
      <label>상품권<select aria-label="상품권" value={product} onChange={(event) => setProduct(event.target.value)}><option value="">전체 상품권</option>{state.products.map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>)}</select></label>
    </div></section>
    <section className="panel admin-panel report-chart"><div className="section-heading compact"><div><h2>상품권별 입금액</h2><p>완료 및 부분 지급 금액의 합계</p></div></div>
      {rows.map((row) => <div className="chart-row" key={row.id}><span>{row.name}</span><div className="bar" aria-hidden="true"><i style={{ width: (row.total / max * 100) + '%' }}/></div><strong>{won(row.total)}</strong></div>)}
    </section>
    <section className="panel admin-panel report-table"><div className="table-scroll"><table>
      <thead><tr><th>상품권</th><th className="number">신청 건수</th><th className="number">지급 건수</th><th className="number">입금액</th></tr></thead>
      <tbody>{rows.map((row) => <tr key={row.id}><td>{row.name}</td><td className="number">{row.requests}건</td><td className="number">{row.paid}건</td><td className="number">{won(row.total)}</td></tr>)}</tbody>
      <tfoot><tr><th>합계</th><td className="number">{rows.reduce((sum, row) => sum + row.requests, 0)}건</td><td className="number">{rows.reduce((sum, row) => sum + row.paid, 0)}건</td><td className="number">{won(rows.reduce((sum, row) => sum + row.total, 0))}</td></tr></tfoot>
    </table></div></section>
  </>
}

export function Logs({ state }) {
  return <>
    <AdminTitle title="보안·작업 기록" detail="누가 언제 어떤 운영 작업을 했는지 확인하세요."/>
    <section className="security-note"><ShieldCheck size={23}/><div><h2>개인정보 보호</h2><p>핀번호와 개인정보·계좌 정보는 AES-GCM으로 암호화해 브라우저에 저장합니다. 데모 암호화 키도 이 브라우저에 저장됩니다. 운영 서비스에서는 서버에서 키를 분리해 관리하고 실제 2단계 인증을 적용합니다.</p></div></section>
    <section className="panel admin-panel"><div className="table-scroll"><table>
      <thead><tr><th>일시</th><th>관리자</th><th>작업</th><th>대상</th><th>사유</th></tr></thead>
      <tbody>{state.logs.map((entry) => <tr key={entry.id}><td>{dateTime(entry.time)}</td><td>{entry.actor}</td><td><b>{entry.action}</b></td><td>{entry.target}</td><td>{entry.reason || '—'}</td></tr>)}</tbody>
    </table></div></section>
  </>
}
