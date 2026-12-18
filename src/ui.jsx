import { useEffect, useRef } from 'react'
import { Check, CircleAlert, Clock3, Layers2, LockKeyhole, ShieldCheck, Ticket, X } from 'lucide-react'
import { STATUSES, STEPS, shortTime, won } from './model'

export function Brand({ admin = false }) {
  return <a className="brand" href={admin ? '#admin' : '#home'}><span className="brand-mark"><Ticket size={21} strokeWidth={2.5} /></span><span>핀여울{admin && <small>운영 콘솔</small>}</span></a>
}

export function Badge({ status }) {
  return <span className={'badge ' + status}><i />{STATUSES[status]}</span>
}

export function ProductMark({ color, size = 18 }) {
  return <span className={'product-mark ' + color}><Ticket size={size} strokeWidth={1.8} /></span>
}

export function Empty({ title, body }) {
  return <div className="empty"><Layers2 size={26} /><strong>{title}</strong>{body && <p>{body}</p>}</div>
}

export function Timeline({ item, admin = false }) {
  return <ol className="timeline" aria-label="처리 단계">
    {STEPS.map((label, step) => {
      const events = item.history.filter((entry) => entry.step === step)
      const last = events.at(-1)
      const tone = last?.tone ?? 'future'
      const running = item.status === 'processing' && step === item.step + 1 && !item.hold
      const Marker = tone === 'error' ? X : tone === 'warning' ? CircleAlert : tone === 'waiting' || running ? Clock3 : Check
      return <li key={label} className={'timeline-step ' + (running ? 'running' : tone)}>
        <span className="step-icon">{last || running ? <Marker size={14} /> : step + 1}</span>
        <div>
          <div className="step-title">{label}{running && <small> 진행 중</small>}</div>
          {events.map((entry, index) => <div className="step-event" key={index}>
            <p><strong>{entry.title}</strong> · {entry.detail}</p>
            {(admin || entry.ref?.startsWith('TX-')) && entry.ref && <code>{entry.ref}</code>}
          </div>)}
        </div>
        {last && <time>{shortTime(last.time)}</time>}
      </li>
    })}
  </ol>
}

export function Alerts({ item }) {
  return <section className="panel phone-panel">
    <div className="section-heading compact"><div><h3>휴대폰 알림 미리보기</h3><p>신청자에게 전달되는 안내입니다.</p></div></div>
    <div className="message-list" aria-live="polite">
      {item.alerts.map((message, index) => <article className="message" key={index}>
        <div><span className="message-mark"><Ticket size={14}/></span><b>핀여울</b><time>{shortTime(message.time)}</time></div>
        <strong>{message.title}</strong><p>{message.body}</p>
      </article>)}
    </div>
  </section>
}

function safeguards(item) {
  const lines = []
  const secured = item.charge?.result === 'confirmed'
  const ownerChecked = item.history.some((entry) => entry.step === 4 && entry.tone === 'success')
  const verifyFailed = item.history.some((entry) => entry.step === 2 && entry.tone === 'error')
  if (item.status === 'rejected') {
    if (item.history.some((entry) => entry.detail.includes('부분 잔액 반려'))) lines.push('잔액이 일부만 확인되어 운영 규칙대로 금액 확보 전에 멈췄습니다.')
    else if (item.history.some((entry) => entry.detail.includes('지급할 금액이 없어'))) lines.push('지급할 금액이 0원이라 금액 확보(충전) 전에 멈췄습니다.')
    else if (item.history.some((entry) => entry.detail.includes('수동 검증에서'))) lines.push('담당자 수동 검증 결과에 따라 금액 확보 전에 반려했습니다.')
    else if (verifyFailed) lines.push('검증에서 걸려 금액을 확보하지 않았으므로 입금하지 않았습니다.')
    if (item.charge?.result === 'unsecured') lines.push('발행사 기록에서 미충전을 확인한 뒤에만 반려했습니다.')
    lines.push('이용자에게 결과 알림을 바로 보냈습니다.')
    return lines
  }
  if (item.hold === 'issuer') return ['충전 결과를 모르는 상태라 자동 반려하지 않았습니다 · 정상 상품권 오인 방지', '다시 충전하지 않았습니다 · 충전 요청 ' + (item.charge?.requests ?? 1) + '회', '담당자가 발행사 거래 기록과 대조한 뒤 입금 또는 반려합니다.']
  if (item.hold === 'manual') return ['자동 검증을 쓸 수 없어 자동 처리를 멈췄습니다 · 금액 확보 전입니다.', '담당자가 발행사에서 직접 확인한 결과에 따라 처리를 이어 가거나 반려합니다.']
  if (item.hold === 'owner') return ['예금주 조회 결과와 입력한 이름이 달라 입금을 보류했습니다.', secured ? '확보한 금액은 이체하지 않고 보관 중입니다 · 담당자가 예금주를 확인한 결과에 따라 처리합니다.' : '아직 이체하지 않았습니다 · 담당자가 예금주를 확인한 결과에 따라 처리합니다.']
  if (item.hold === 'limit') return ['일일 이체 한도에 닿아 자동 입금을 멈췄습니다.', '확보한 금액은 그대로 두고 한도 확인 뒤 한 번만 이체합니다.']
  if (item.hold === 'risk') return ['첫 신청·반복·고액 신청은 자동 입금하지 않습니다.', '담당자 확인 결과에 따라 입금 또는 반려합니다.']
  if (item.hold === 'amount') return ['지급할 금액이 확인되지 않아 이체하지 않았습니다.']
  if (!item.paid) return lines
  if (secured) lines.push('금액 확보(발행사 충전)가 끝난 뒤에만 이체했습니다.')
  if (item.status === 'partial') lines.push('확인된 잔액만 매입했습니다 · 액면 전액을 보내지 않았습니다.')
  if (item.ownerConfirmed) lines.push('담당자가 정정한 예금주가 조회 결과와 일치한 뒤 입금했습니다.')
  else if (ownerChecked) lines.push('예금주 조회 결과와 입력한 이름이 일치한 뒤 입금했습니다.')
  if (item.riskConfirmed) lines.push('관리자 확인을 거친 뒤 입금했습니다.')
  if (item.scenarios.includes('transfer')) lines.push('이체 응답이 없어도 실패로 단정해 다시 보내지 않았습니다.', '같은 거래번호로 결과를 조회해 입금을 확인했습니다 · 이체 요청 ' + (item.transfer?.requests ?? 1) + '회')
  else if (item.transfer) lines.push('이체 요청은 ' + item.transfer.requests + '회 · 같은 핀은 두 번 접수되지 않습니다.')
  return lines
}

export function SafetySummary({ item }) {
  if (item.status === 'processing') return null
  const lines = safeguards(item)
  if (!lines.length) return null
  return <div className="safety-summary">
    <h4><ShieldCheck size={16}/> 이 건에서 작동한 안전장치</h4>
    <ul>{lines.map((line) => <li key={line}><Check size={14}/>{line}</li>)}</ul>
  </div>
}

const REVIEW_TITLES = {
  issuer: '충전 기록 확인 결과에 따라 입금 또는 반려돼요',
  owner: '예금주 확인 결과에 따라 입금 여부가 정해져요',
  risk: '담당자 확인 결과에 따라 입금 또는 반려돼요',
  limit: '이체 한도를 확인한 뒤 처리돼요',
  amount: '지급 금액을 확인한 뒤 처리돼요',
  manual: '담당자 검증 결과에 따라 처리돼요',
}
export function Receipt({ item }) {
  return <section aria-live="polite" className="receipt">
    <div className="receipt-top"><span className="receipt-icon"><ShieldCheck size={26}/></span><Badge status={item.status}/></div>
    <p>{item.id} · {item.product} {item.count}장</p>
    <h2>{item.paid ? won(item.paid) + ' 입금 확인' : item.status === 'rejected' ? '신청이 반려되었어요' : item.status === 'review' ? (REVIEW_TITLES[item.hold] ?? '확인 결과에 따라 처리돼요') : '신청을 처리하고 있어요'}</h2>
    <div><LockKeyhole size={13}/> {item.bank} ···· {item.accountEnd} · {item.nameMask}</div>
  </section>
}

export function Modal({ title, onClose, children, wide = false }) {
  const ref = useRef(null)
  const close = useRef(onClose)
  close.current = onClose
  useEffect(() => {
    const dialog = ref.current
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return <dialog ref={ref} className={wide ? 'modal wide' : 'modal'} onCancel={(event) => { event.preventDefault(); close.current() }} onClick={(event) => { if (event.target === event.currentTarget) close.current() }}>
    <div className="modal-inner">
      <header><h2>{title}</h2><button type="button" className="icon-button" aria-label="닫기" onClick={onClose}><X size={20}/></button></header>
      {children}
    </div>
  </dialog>
}
