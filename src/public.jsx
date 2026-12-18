import { useEffect, useRef, useState } from 'react'
import { ArrowDownRight, ArrowRight, ArrowUpRight, Banknote, Check, ChevronDown, ChevronRight, CircleHelp, CirclePause, Clock3, CreditCard, Headphones, Plus, Repeat1, Search, Sparkles, Ticket, Trash2, UserCheck, Wallet } from 'lucide-react'
import { BANKS, DEMO_ACCOUNTS, SAMPLE_CONTACT, formatNumber, SCENARIOS, calc, rulesOf, contactKey, dateTime, digitsOnly, examplePin, formatPin, submit, validContact, won } from './model'
import { Alerts, Badge, Empty, Modal, ProductMark, Receipt, SafetySummary, Timeline } from './ui'

const blankCard = () => ({ id: crypto.randomUUID(), pin: '' })

function Hero({ state, onStart }) {
  const sample = state.products.find((entry) => entry.id === 'maru' && entry.active) ?? state.products.find((entry) => entry.active)
  return <section className="hero">
    <div className="hero-copy">
      <div className="hero-kicker"><span /> 모바일 상품권 자동 매입</div>
      <h1>남은 상품권을<br/><em>내 계좌로.</em></h1>
      <p>가입 없이 핀번호와 계좌만 입력하면 신청 끝.<br/>상품권을 확인하고 확보한 금액만 입금해요.</p>
      <div className="hero-actions">
        <button className="button primary" onClick={onStart}>매입 신청하기 <ArrowRight size={18}/></button>
        <a className="button ghost" href="#rates">매입 시세 <ArrowUpRight size={17}/></a>
      </div>
    </div>
    <div className="hero-art" aria-hidden="true">
      <div className="art-orbit orbit-one"/><div className="art-orbit orbit-two"/><div className="art-orbit orbit-three"/>
      <span className="art-spark one">✦</span><span className="art-spark two">✧</span><span className="art-spark three">✦</span>
      <div className="art-card art-back"><span className="art-brand"><Ticket size={18}/> 핀여울</span><span className="art-lines"/></div>
      {sample && <>
        <div className="art-card art-front"><span className="art-brand"><Ticket size={21}/> {sample.name}</span><span className="card-face">{formatNumber(sample.face)}<small>원</small></span><span className="art-lines"/></div>
        <div className="art-receipt"><span className="art-check"><Check size={23} strokeWidth={2.6}/></span><div><small>현재 시세 · 1장 입금 예시</small><strong>{formatNumber(calc([sample.face], sample.rate, sample.fee).net)}<span>원</span></strong></div><ArrowDownRight className="art-arrow" size={19}/></div>
      </>}
    </div>
  </section>
}

const SAFEGUARDS = [
  [Wallet, '금액 확보 후 입금', '발행사 계정 충전이 끝난 뒤에만 보내요'],
  [CirclePause, '애매하면 멈춤', '결과 미확인은 자동 반려·재충전하지 않아요'],
  [Repeat1, '한 번만 입금', '같은 거래번호로 결과를 다시 확인해요'],
  [UserCheck, '본인 계좌만', '예금주를 대조하고 1회·1일 한도를 둬요'],
]
function TrustStrip() {
  return <section className="trust-strip" aria-label="안전장치 4가지">
    {SAFEGUARDS.map(([Icon, title, body]) => <div key={title}><span><Icon size={19}/></span><div><b>{title}</b><small>{body}</small></div></div>)}
  </section>
}

export function Home({ state, update, currentId, setCurrentId, preset = null }) {
  const section = useRef(null)
  const active = state.items.find((item) => item.id === currentId)
  const [formVersion, setFormVersion] = useState(0)
  function scroll() { section.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }
  useEffect(() => {
    if (!preset) return
    setCurrentId(null)
    setFormVersion((version) => version + 1)
    scroll()
  }, [preset])
  function startOver() {
    setCurrentId(null)
    setFormVersion((version) => version + 1)
    scroll()
  }
  return <>
    <Hero state={state} onStart={scroll}/>
    <TrustStrip/>
    <section className="application-section" ref={section}>
      <div className="section-heading"><div><h2>{active ? '신청 처리 현황' : '매입 신청'}</h2><p>{active ? '발행사 검증부터 입금까지 진행 상황을 확인하세요.' : '상품권 핀과 입금 계좌를 입력해 주세요.'}</p></div>{active && <button className="button quiet" onClick={startOver}><Plus size={16}/> 새 신청</button>}</div>
      {active ? <div className="apply-layout"><div className="flow-main"><Receipt item={active}/><section className="panel flow-panel"><h3>처리 단계</h3><Timeline item={active}/><SafetySummary item={active}/></section></div><Alerts item={active}/></div>
        : <Application key={formVersion} state={state} update={update} preset={preset} onComplete={(id) => { setCurrentId(id); scroll() }}/>}
    </section>
    <section className="home-activity">
      <div className="section-heading"><div><h2>최근 매입 현황</h2><p>신청 정보는 가려서 표시해요.</p></div><a className="button quiet" href="#activity">전체 보기 <ArrowRight size={16}/></a></div>
      <ActivityList state={state} compact/>
    </section>
  </>
}

function Application({ state, update, onComplete, preset = null }) {
  const [productId, setProductId] = useState(state.products.find((product) => product.id === preset && product.active)?.id ?? state.products.find((product) => product.active)?.id ?? '')
  const [cards, setCards] = useState([blankCard()])
  const [scenario, setScenario] = useState('')
  const [bank, setBank] = useState('')
  const [form, setForm] = useState({ account: '', name: '', contact: '' })
  const [consent, setConsent] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const product = state.products.find((entry) => entry.id === productId && entry.active)
  const validCount = cards.filter((row) => row.pin.length === product?.digits).length
  const amounts = calc(Array(validCount).fill(product?.face), product?.rate ?? 0, product?.fee ?? 0)
  const selectedScenario = SCENARIOS.find((entry) => entry.id === scenario)
  const perRequestLimit = rulesOf(state).perRequestLimit
  const overLimit = Boolean(product) && cards.length * product.face > perRequestLimit

  function applyExample(id) {
    if (!product) return
    const variant = crypto.getRandomValues(new Uint32Array(1))[0] % 10000000
    const pin = examplePin(product.digits, id, variant)
    setScenario(id)
    setCards([{ ...blankCard(), pin }])
    // 예금주 불일치 예시는 등록 예금주와 다른 이름을, 나머지는 등록 예금주와 같은 이름을 채운다.
    const account = DEMO_ACCOUNTS[id === 'owner' ? 1 : 0]
    setBank(account.bank)
    setForm({ account: account.account, name: id === 'owner' ? '윤서진' : account.owner, contact: SAMPLE_CONTACT })
    setError('')
  }
  function chooseProduct(id) {
    setProductId(id)
    setScenario('')
    setError('')
  }
  async function send(event) {
    event.preventDefault()
    setError('')
    const pins = cards.map((row) => row.pin)
    if (!product || validCount !== cards.length) return setError('상품권 종류와 모든 핀번호 자릿수를 확인해 주세요.')
    if (new Set(pins).size !== pins.length) return setError('같은 핀번호가 두 번 입력되었습니다.')
    if (overLimit) return setError('1회 신청 한도(액면 ' + won(perRequestLimit) + ')를 넘었습니다. 나누어 신청해 주세요.')
    if (!bank || !/^\d{6,20}$/.test(form.account) || !form.name.trim() || !validContact(form.contact)) return setError('은행, 계좌번호, 예금주, 휴대폰 번호를 확인해 주세요.')
    if (!consent) return setError('개인정보 이용 동의가 필요합니다.')
    setBusy(true)
    try {
      let result
      await update(async (latest) => {
        result = await submit(latest, product.id, { ...form, name: form.name.trim(), bank, pins })
        return result.state
      })
      onComplete(result.id)
    } catch (problem) { setError(problem.message) }
    finally { setBusy(false) }
  }
  const setValue = (field, value) => setForm((previous) => ({ ...previous, [field]: value }))
  return <form className="apply-layout" onSubmit={send} noValidate>
    <div className="form-stack">
      <section className="panel form-panel">
        <h3><span className="form-icon"><Ticket size={18}/></span> 상품권 정보</h3>
        <label className="field-label" htmlFor="product">상품권 종류</label>
        <div className="select-wrap"><select id="product" value={product?.id ?? ''} onChange={(event) => chooseProduct(event.target.value)}>
          {!product && <option value="">상품권을 선택해 주세요</option>}
          {state.products.filter((entry) => entry.active).map((entry) => <option key={entry.id} value={entry.id}>{entry.name} · {won(entry.face)} · {entry.rate}%</option>)}
        </select><ChevronDown size={17}/></div>
        <p className="form-note">시연용 가상 상품권 5종입니다 · 제안 견적은 연동 방식이 확인된 3종 기준이에요.</p>
        {product?.autoVerify === false && <p className="form-note">이 상품권은 지금 담당자가 직접 검증한 뒤 처리돼요(자동 검증 일시 중지).</p>}
        <div className="pin-heading"><span className="field-label">핀번호</span><span>{product ? '숫자 ' + product.digits + '자리' : '상품권을 먼저 선택해 주세요'}</span></div>
        <div className="pin-list">{cards.map((row, index) => {
          const invalid = Boolean(product && row.pin && row.pin.length !== product.digits)
          return <div key={row.id}>
            <div className="pin-entry"><input aria-label={'핀번호 ' + (index + 1)} aria-invalid={invalid} inputMode="numeric" autoComplete="off"
              placeholder={product ? product.digits + '자리 핀번호를 입력하세요' : '핀번호'} value={formatPin(row.pin, product?.digits)}
              onChange={(event) => { const pin = digitsOnly(event.target.value).slice(0, 18); setScenario(''); setCards(cards.map((entry) => entry.id === row.id ? { ...entry, pin } : entry)) }}/>
              {cards.length > 1 && <button type="button" className="icon-button remove" aria-label={index + 1 + '번째 핀 삭제'} onClick={() => setCards(cards.filter((entry) => entry.id !== row.id))}><Trash2 size={17}/></button>}
            </div>
            {invalid && <p className="error-text">{product.digits}자리 필요 · 현재 {row.pin.length}자리</p>}
          </div>
        })}</div>
        <button className="text-button add" type="button" disabled={cards.length >= 10} onClick={() => setCards([...cards, blankCard()])}><Plus size={17}/> 핀 추가 <small>{cards.length}/10</small></button>
      </section>
      <section className="panel form-panel">
        <h3><span className="form-icon"><CreditCard size={18}/></span> 입금 정보</h3>
        <BankPicker bank={bank} onPick={setBank}/>
        <div className="field-grid">
          <label>계좌번호<input inputMode="numeric" autoComplete="off" placeholder="숫자만 입력" value={form.account} onChange={(event) => setValue('account', digitsOnly(event.target.value).slice(0, 20))}/></label>
          <label>예금주<input maxLength={35} autoComplete="off" placeholder="계좌에 등록된 이름" value={form.name} onChange={(event) => setValue('name', event.target.value)}/></label>
        </div>
        <label className="field-block">휴대폰 번호<input autoComplete="off" placeholder="숫자만 입력 또는 예시 불러오기" maxLength={24} value={form.contact} onChange={(event) => setValue('contact', event.target.value)}/></label>
        <label className="checkbox"><input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)}/><span>[필수] 신청 처리와 알림을 위한 개인정보 이용에 동의합니다.</span></label>
        <p className="form-note">데모에서는 가상 정보를 사용해 주세요. 예금주는 모의 조회 결과와 대조하므로, 직접 입력한 계좌는 '예금주 불일치'로 보류될 수 있어요 · 오른쪽 예시를 쓰면 편해요. 처음 쓰는 연락처는 관리자 확인 뒤 입금돼요.</p>
      </section>
    </div>
    <aside className="apply-side">
      <section className="panel quote">
        <div className="quote-heading"><h3>입금 예정액</h3><Banknote size={20}/></div>
        <div className="total">{won(amounts.net)}</div>
        <dl><div><dt>입력 완료</dt><dd>{validCount}장</dd></div><div><dt>총 액면가</dt><dd>{won(validCount * (product?.face ?? 0))}</dd></div><div><dt>매입률</dt><dd>{product ? product.rate + '%' : '—'}</dd></div><div><dt>매입 금액</dt><dd>{won(amounts.gross)}</dd></div><div><dt>이체 수수료</dt><dd>{amounts.fee ? '− ' : ''}{won(amounts.fee)}</dd></div></dl>
        <p>실제 지급액은 확인된 상품권 잔액을 기준으로 계산해요. 1회 신청 한도는 액면 {won(perRequestLimit)}예요.</p>
        {overLimit && <p className="error-text">1회 신청 한도를 넘었어요 · 핀을 줄이거나 나누어 신청해 주세요.</p>}
        <button className="button primary full" disabled={busy || !product} type="submit">{busy ? '접수 중' : '매입 신청하기'} <ArrowRight size={18}/></button>
        {error && <p className="error-text" role="alert">{error}</p>}
      </section>
      <section className="panel examples">
        <h3><Sparkles size={17}/> 예시 핀으로 체험</h3>
        <p>결과를 고르면 가상 핀과 계좌가 입력돼요.</p>
        <div className="examples-grid">{SCENARIOS.map((entry) => <button type="button" key={entry.id} className={scenario === entry.id ? 'selected' : ''} aria-pressed={scenario === entry.id} disabled={!product} onClick={() => applyExample(entry.id)}>{entry.title}<ChevronRight size={13}/></button>)}</div>
        {selectedScenario && <p className="example-hint" role="status">{selectedScenario.hint}</p>}
      </section>
    </aside>
  </form>
}

function BankPicker({ bank, onPick }) {
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const matches = BANKS.filter((entry) => entry.includes(query.trim()))
  return <div className="bank-picker" onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false) }}>
    <label className="field-label" htmlFor="bank-input">은행</label>
    <div className="search-field"><Search size={17}/><input id="bank-input" placeholder="은행 이름 검색" value={open ? query : bank}
      autoComplete="off" onFocus={() => { setQuery(''); setOpen(true) }}
      onChange={(event) => { setQuery(event.target.value); onPick(''); setOpen(true) }}
      onKeyDown={(event) => { if (event.key === 'Escape') setOpen(false); if (event.key === 'Enter' && open) { event.preventDefault(); if (matches.length === 1) { onPick(matches[0]); setOpen(false) } } }}/></div>
    {open && <div className="bank-menu">{matches.length ? matches.map((entry) => <button key={entry} type="button" onClick={() => { onPick(entry); setOpen(false) }}>{entry}{entry === bank && <Check size={15}/>}</button>) : <p>검색 결과가 없습니다.</p>}</div>}
  </div>
}

export function PageHeading({ title, description, icon: Icon }) {
  return <header className="page-heading">{Icon && <span><Icon size={25}/></span>}<h1>{title}</h1><p>{description}</p></header>
}

export function Rates({ state }) {
  return <section className="public-page">
    <PageHeading title="매입 시세" description="상품권별 매입률과 신청당 이체 수수료를 확인하세요." icon={Banknote}/>
    <div className="rate-meta"><span><Clock3 size={16}/> 갱신 {dateTime(state.updated)}</span><span>시연용 가상 상품권 5종 · 제안 견적은 연동 방식이 확인된 3종 기준</span></div>
    <div className="rate-list">{state.products.map((entry) => <article key={entry.id} className="panel rate-card">
      <ProductMark color={entry.color}/><div><h3>{entry.name}</h3><p>{won(entry.face)} · {entry.digits}자리 핀</p></div>
      <div className="rate-value"><span>매입률</span><b>{entry.rate}%</b></div>
      <div className="rate-value"><span>매입 수수료율</span><b>{Number((100 - entry.rate).toFixed(2))}%</b></div>
      <div className="rate-value"><span>이체 수수료</span><b>{won(entry.fee)}</b></div>
      {entry.active ? <a className="button quiet" href={'#home?product=' + encodeURIComponent(entry.id)}>매입 신청 <ArrowRight size={15}/></a> : <span className="badge rejected"><i/>판매 중지</span>}
    </article>)}</div>
  </section>
}

function ActivityList({ state, compact = false }) {
  const items = state.items.filter((item) => !compact || item.status !== 'processing').slice(0, compact ? 4 : 24)
  return <div className="panel activity-list">
    {items.map((item) => <article key={item.id} className="activity-row">
      <ProductMark color={item.color}/>
      <div className="activity-name"><strong>{item.product}</strong><small>{item.nameMask} · {dateTime(item.created)}</small></div>
      <span className="activity-masks"><span>핀 ···· {item.pinEnds[0]}</span><span>계좌 ···· {item.accountEnd}</span></span>
      <strong className="activity-amount">{item.paid ? won(item.paid) : '—'}</strong>
      <Badge status={item.status}/>
    </article>)}
    {!items.length && <Empty title="최근 매입 건이 없습니다"/>}
  </div>
}
export function Activity({ state }) {
  return <section className="public-page"><PageHeading title="실시간 매입 현황" description="최근 신청과 입금 결과를 확인할 수 있어요." icon={Clock3}/><ActivityList state={state}/></section>
}

export function Lookup({ state }) {
  const [contact, setContact] = useState('')
  const [code, setCode] = useState('')
  const [sent, setSent] = useState(false)
  const [verified, setVerified] = useState('')
  const [selected, setSelected] = useState('')
  const [error, setError] = useState('')
  const matches = state.items.filter((item) => item.contactKey === verified)
  const item = matches.find((entry) => entry.id === selected) || matches[0]
  async function verify(event) {
    event.preventDefault()
    if (!sent || !/^\d{6}$/.test(code)) return setError('숫자 6자리 인증번호를 입력해 주세요.')
    setVerified(await contactKey(contact))
    setError('')
  }
  return <section className="public-page">
    <PageHeading title="신청 내역 조회" description="신청할 때 입력한 휴대폰 번호를 인증하고 처리 상태를 확인하세요." icon={Search}/>
    {!verified ? <form className="panel auth-panel" onSubmit={verify}>
      <h2>휴대폰 인증</h2>
      <label className="field-block">휴대폰 번호<div className="inline-input">
        <input autoComplete="off" value={contact} placeholder="신청에 사용한 번호" maxLength={24} onChange={(event) => { setContact(event.target.value); setSent(false); setCode(''); setError('') }}/>
        <button type="button" className="button secondary" onClick={() => { if (!validContact(contact)) return setError('신청할 때 사용한 휴대폰 번호를 입력해 주세요.'); setSent(true); setError('') }}>{sent ? '다시 받기' : '인증번호 받기'}</button>
      </div></label>
      <button className="text-button" type="button" onClick={() => { setContact(SAMPLE_CONTACT); setSent(false); setCode(''); setError('') }}>예시 연락처 사용</button>
      {sent && <label className="field-block">인증번호<input autoFocus autoComplete="off" inputMode="numeric" value={code} onChange={(event) => setCode(digitsOnly(event.target.value).slice(0, 6))} placeholder="데모에서는 아무 숫자 6자리"/></label>}
      {error && <p className="error-text" role="alert">{error}</p>}
      <button className="button primary full" disabled={!sent}>내역 조회 <ArrowRight size={16}/></button>
    </form> : <>
      <div className="section-heading compact"><div><h2>내 신청 {matches.length}건</h2></div><button className="button quiet" onClick={() => { setVerified(''); setSent(false); setCode(''); setSelected('') }}>다시 인증</button></div>
      {item ? <div className="lookup-layout">
        <div className="panel lookup-list">{matches.map((entry) => <button type="button" key={entry.id} className={item.id === entry.id ? 'selected' : ''} onClick={() => setSelected(entry.id)}>
          <span><strong>{entry.product}</strong><small>{entry.id} · {dateTime(entry.created)}</small></span><Badge status={entry.status}/>
        </button>)}</div>
        <div className="flow-main"><Receipt item={item}/><section className="panel flow-panel"><h3>처리 단계</h3><Timeline item={item}/><SafetySummary item={item}/></section><Alerts item={item}/></div>
      </div> : <div className="panel"><Empty title="신청 내역이 없습니다" body="신청할 때 사용한 번호를 확인해 주세요."/></div>}
    </>}
  </section>
}

const notices = [
  ['제안용 데모 체험 안내', '예시 핀을 고르면 신청부터 입금 결과까지 브라우저에서 체험할 수 있어요. 입력에는 가상 정보만 사용해 주세요.'],
  ['확인 필요 상태 안내', '발행사 충전 결과가 불확실하면 충전 기록을 대조합니다. 예금주가 일치하지 않을 때도 입금을 보류합니다.'],
]
const faq = [
  ['회원가입을 해야 하나요?', '가입 없이 상품권 핀, 입금 계좌, 휴대폰 번호로 신청할 수 있어요.'],
  ['입금 예정액과 지급액이 왜 다른가요?', '검증에서 잔액 일부만 확인되면 확인된 금액에 매입률을 적용하고, 신청당 이체 수수료를 한 번 빼요.'],
  ['이체 응답이 없으면 어떻게 되나요?', '같은 거래번호로 기존 이체 결과를 확인해요. 같은 금액이 중복 입금되지 않도록 조회만 진행해요.'],
  ['신청 상태는 어디에서 확인하나요?', '신청 내역 조회에서 신청할 때 입력한 휴대폰 번호를 인증하면 진행 내역을 볼 수 있어요.'],
]
export function Help() {
  const [chat, setChat] = useState(false)
  return <section className="public-page">
    <PageHeading title="고객센터" description="신청과 입금에 대해 궁금한 내용을 확인하세요." icon={Headphones}/>
    <div className="help-grid"><section className="panel help-panel"><h2>공지사항</h2>{notices.map(([question, answer]) => <details key={question}><summary>{question}<ChevronDown size={17}/></summary><p>{answer}</p></details>)}</section>
      <section className="panel help-panel"><h2>자주 묻는 질문</h2>{faq.map(([question, answer]) => <details key={question}><summary>{question}<ChevronDown size={17}/></summary><p>{answer}</p></details>)}</section></div>
    <div className="panel help-cta"><CircleHelp size={23}/><div><h3>도움이 더 필요하신가요?</h3><p>신청번호를 준비하면 상담이 빠르게 진행돼요.</p></div><button className="button primary" onClick={() => setChat(true)}>상담 연결 <ArrowRight size={16}/></button></div>
    {chat && <Modal title="상담 연결" onClose={() => setChat(false)}><p>제안용 데모에서는 상담 연결 화면을 미리 볼 수 있습니다.</p><a className="button secondary" href="#lookup" onClick={() => setChat(false)}>내 신청번호 확인 <ArrowUpRight size={16}/></a></Modal>}
  </section>
}
