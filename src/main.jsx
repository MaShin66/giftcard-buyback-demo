import React, { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { ArrowLeft, FlaskConical, LogOut, RotateCcw, ShieldCheck } from 'lucide-react'
import { ADMIN_NAV, Dashboard, Login, Logs, OrderDetail, Orders, Products, Reports } from './admin'
import { Activity, Help, Home, Lookup, Rates } from './public'
import { Brand, Modal } from './ui'
import { KEY, log, reset, snapshot, store, tick } from './model'
import './style.css'

const PUBLIC_NAV = [
  ['home', '매입 신청'], ['rates', '매입 시세'], ['activity', '매입 현황'], ['lookup', '신청 내역 조회'], ['help', '고객센터'],
]
const getRoute = () => window.location.hash.slice(1) || 'home'

function App() {
  const [route, setRoute] = useState(getRoute)
  const [state, setState] = useState(snapshot)
  const [error, setError] = useState('')
  const [signedIn, setSignedIn] = useState(() => sessionStorage.getItem(KEY + '-admin') === 'yes')
  const [currentId, setCurrentId] = useState(() => sessionStorage.getItem(KEY + '-current'))
  const [resetOpen, setResetOpen] = useState(false)
  const [resetting, setResetting] = useState(false)
  const [resetError, setResetError] = useState('')
  const [path, rawQuery] = route.split('?')
  const admin = path.split('/')[0] === 'admin'

  async function update(task) {
    const latest = await store(task)
    setState(latest)
  }
  useEffect(() => {
    function onHash() {
      setRoute(getRoute())
      window.scrollTo(0, 0)
    }
    function onStore(event) { if (event.key === KEY) setState(snapshot()) }
    function handle(problem) { setError(problem.message) }
    update().catch(handle)
    const timer = setInterval(() => {
      if (snapshot()?.items.some((item) => item.nextAt !== null && item.nextAt <= Date.now())) {
        update((latest) => tick(latest, Date.now())).catch(handle)
      }
    }, 250)
    window.addEventListener('hashchange', onHash)
    window.addEventListener('storage', onStore)
    return () => { clearInterval(timer); window.removeEventListener('hashchange', onHash); window.removeEventListener('storage', onStore) }
  }, [])

  function setCurrent(id) {
    setCurrentId(id)
    if (id) sessionStorage.setItem(KEY + '-current', id)
    else sessionStorage.removeItem(KEY + '-current')
  }
  async function signIn() {
    await update((latest) => log(latest, '2단계 인증 로그인', '운영 콘솔'))
    sessionStorage.setItem(KEY + '-admin', 'yes')
    setSignedIn(true)
  }
  async function signOut() {
    sessionStorage.removeItem(KEY + '-admin')
    setSignedIn(false)
    try { await update((latest) => log(latest, '로그아웃', '운영 콘솔')) }
    catch (problem) { setError(problem.message) }
  }
  async function onReset() {
    setResetting(true)
    setResetError('')
    try {
      setState(await reset())
      setCurrent(null)
      sessionStorage.removeItem(KEY + '-admin')
      setSignedIn(false)
      setResetOpen(false)
      window.location.hash = 'home'
      setError('')
    } catch (problem) { setResetError(problem.message) }
    finally { setResetting(false) }
  }

  let content
  if (!state) content = <div className="loading" role="status">{error || '데모 데이터를 준비하고 있습니다.'}</div>
  else if (admin) {
    if (!signedIn) content = <Login onLogin={signIn}/>
    else if (path === 'admin/orders') content = <Orders key={route} state={state} query={new URLSearchParams(rawQuery)}/>
    else if (path.startsWith('admin/order/')) content = <OrderDetail key={path} state={state} update={update} id={path.split('/')[2]}/>
    else if (path === 'admin/products') content = <Products state={state} update={update}/>
    else if (path === 'admin/reports') content = <Reports state={state} update={update}/>
    else if (path === 'admin/logs') content = <Logs state={state}/>
    else content = <Dashboard state={state}/>
  } else if (path === 'rates') content = <Rates state={state}/>
  else if (path === 'activity') content = <Activity state={state}/>
  else if (path === 'lookup') content = <Lookup state={state}/>
  else if (path === 'help') content = <Help/>
  else content = <Home state={state} update={update} currentId={currentId} setCurrentId={setCurrent} preset={new URLSearchParams(rawQuery).get('product')}/>

  return <>
    <div className={'demo-banner' + (admin ? ' admin-banner' : '')}><FlaskConical size={13}/> 제안용 데모 · 실제 매입·입금이 일어나지 않습니다</div>
    <header className={'site-header' + (admin ? ' admin-header' : '')}><div className="site-header-inner">
      <Brand admin={admin}/>
      {!admin && <nav className="public-nav" aria-label="이용자 메뉴">{PUBLIC_NAV.map(([value, name]) => <a key={value} href={'#' + value} className={path === value ? 'selected' : ''} aria-current={path === value ? 'page' : undefined}>{name}</a>)}</nav>}
      <div className="header-actions">{admin ? <>
        <a className="button quiet small" href="#home"><ArrowLeft size={15}/> 이용자 화면</a>
        {signedIn && <button className="button quiet small" onClick={signOut}><LogOut size={15}/> 로그아웃</button>}
      </> : <a className="button quiet small" href="#admin"><ShieldCheck size={16}/> 관리자</a>}</div>
    </div></header>
    {error && state && <div className="site-error" role="alert">{error}</div>}
    {admin && signedIn ? <div className="admin-shell">
      <aside className="admin-sidebar"><nav aria-label="관리자 메뉴">{ADMIN_NAV.map(({ path: value, label, icon: Icon }) => {
        const selected = path === value || (value === 'admin/orders' && path.startsWith('admin/order/'))
        return <a key={value} href={'#' + value} className={selected ? 'selected' : ''} aria-current={selected ? 'page' : undefined}><Icon size={18}/>{label}</a>
      })}</nav><div className="sidebar-account"><span>OP</span><div><b>데모 운영자</b><small>2단계 인증 완료</small></div></div></aside>
      <main className="admin-main">{content}</main>
    </div> : <main className={admin ? 'login-main' : 'site-container'}>{content}</main>}
    <footer className={admin ? 'site-footer admin-footer' : 'site-footer'}><div><Brand admin={admin}/><span>가상 상품권 매입 서비스</span><button className="text-button reset-button" onClick={() => { setResetError(''); setResetOpen(true) }}><RotateCcw size={14}/> 데모 초기화</button></div></footer>
    {resetOpen && <Modal title="데모 초기화" onClose={() => { if (!resetting) setResetOpen(false) }}><p>이 브라우저에서 만든 신청, 시세 변경, 작업 기록이 삭제되고 처음 제공된 예시 데이터로 돌아갑니다.</p>{resetError && <p className="error-text" role="alert">{resetError}</p>}<div className="modal-actions"><button className="button quiet" onClick={() => setResetOpen(false)} disabled={resetting}>취소</button><button className="button primary" onClick={onReset} disabled={resetting}>초기화</button></div></Modal>}
  </>
}

createRoot(document.getElementById('root')).render(<App/>)
