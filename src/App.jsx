import { useEffect, useMemo, useState } from 'react'
import { HashRouter, Link, NavLink, Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Camera, Check, CircleUserRound, Grid2X2, Laptop, Menu, Mic2, Search, SlidersHorizontal, Star, Sun, X } from 'lucide-react'
import { DemoProvider, useDemo } from './context/DemoContext'
import { ownershipTypeLabel } from './data/demoState'
import { AdminDataPage, AdminLayout, AdminLoginPage, AdminOverview, RequireAdmin } from './features/AdminPages'
import { BoothOperations } from './features/BoothOperations'
import { BookingPage, ListingPage, RegistrationPage, StudentDashboard } from './features/StudentPages'
import './App.css'
import './features/Features.css'

const peso = (value) => `₱${Number(value).toLocaleString('en-PH')}`

function Logo() {
  return <Link className="logo" to="/" aria-label="CTRL + RENT home"><img className="school-seal" src="./batangas-state-university-seal.png" alt="Batangas State University seal"/><span className="logo-wordmark">CTRL<span className="logo-mark">+</span>RENT</span></Link>
}

function Navbar() {
  const [open, setOpen] = useState(false)
  useEffect(() => setOpen(false), [])
  return (
    <header className="navbar">
      <Logo />
      <nav className={open ? 'navlinks open' : 'navlinks'}>
        <NavLink to="/">Home</NavLink>
        <NavLink to="/browse">Browse Equipment</NavLink>
        <NavLink to="/how-it-works">How It Works</NavLink>
        <NavLink to="/list-equipment">List Your Gear</NavLink>
        <NavLink to="/dashboard">My Account</NavLink>
        <NavLink to="/register">Register</NavLink>
        <NavLink to="/admin/login">Booth Operations</NavLink>
      </nav>
      <div className="nav-actions">
        <Link className="login-link" to="/dashboard"><CircleUserRound size={18}/> Account</Link>
        <Link className="button lime" to="/browse">Browse gear <ArrowRight size={16}/></Link>
      </div>
      <button className="menu-button" onClick={() => setOpen(!open)} aria-label="Toggle menu">{open ? <X/> : <Menu/>}</button>
    </header>
  )
}

function Footer() {
  return (
    <footer>
      <div className="footer-brand"><Logo/><p>A campus gear rental proposal. Good equipment. Better projects.</p></div>
      <div><b>Explore</b><Link to="/browse">Browse gear</Link><Link to="/how-it-works">How it works</Link><Link to="/list-equipment">List equipment</Link></div>
      <div><b>Categories</b><Link to="/browse">Cameras</Link><Link to="/browse">Laptops</Link><Link to="/browse">Audio</Link></div>
      <div><b>Campus booth</b><Link to="/admin">Booth operations</Link><Link to="/register">Student registration</Link><span>Student Center, Ground Floor</span><span>Mon–Sat · 9AM–6PM</span></div>
      <div className="footer-bottom">© 2026 CTRL + RENT · Academic business proposal · Demo data only</div>
    </footer>
  )
}

function Status({ value = 'Available' }) {
  const statusClass = value.toLowerCase().replace(/[^a-z0-9]+/g, '-')
  return <span className={`status state-${statusClass}`}><i/> {value}</span>
}

function ProductCard({ item, compact = false }) {
  return (
    <article className={compact ? 'product-card compact' : 'product-card'}>
      <Link className="product-image" to={`/product/${item.id}`}>
        <img src={item.image} alt={item.name} onError={(e) => { e.currentTarget.src = 'https://images.unsplash.com/photo-1492691527719-9d1e07e534b4?auto=format&fit=crop&w=900&q=80' }}/>
        <Status value={item.currentStatus || (item.availability ? 'Available' : 'Temporarily Unavailable')}/>
        <span className="source-label image-source-label">{ownershipTypeLabel(item.ownershipType ?? item.source)}</span>
      </Link>
      <div className="product-info">
        <div className="product-meta"><span>{item.category}</span><span>{item.equipmentCode}</span></div>
        <h3><Link to={`/product/${item.id}`}>{item.name}</Link></h3>
        <p className="owner">by {item.owner.name} · <Star size={12} fill="currentColor"/> {item.rating}</p>
        <div className="product-bottom"><strong>{peso(item.pricePerDay)}<small>/day</small></strong><Link className="icon-link" to={`/product/${item.id}`} aria-label={`View ${item.name}`}><ArrowRight size={18}/></Link></div>
      </div>
    </article>
  )
}

function ScrollTop() {
  const location = window.location.hash
  useEffect(() => { window.scrollTo({ top: 0, behavior: 'smooth' }) }, [location])
  return null
}

function Home({ equipment }) {
  const [search, setSearch] = useState('')
  const navigate = useNavigate()
  const submit = (e) => { e.prevent?.(); navigate(`/browse?q=${encodeURIComponent(search)}`) }
  const featured = equipment.filter(i => i.featured).slice(0, 6)
  return (
    <>
      <main>
        <section className="hero-section">
          <div className="hero-copy">
            <div className="eyebrow"><span/> Campus equipment exchange · Pilot concept</div>
            <h1>Big projects.<br/><em>No big purchases.</em></h1>
            <p>Rent cameras, laptops and studio gear from campus peers, staff, and CTRL + RENT. Keep your budget for the work that matters.</p>
            <div className="hero-actions"><Link className="button lime" to="/browse">Explore equipment <ArrowRight size={17}/></Link><Link className="text-link" to="/how-it-works">How it works <ArrowRight size={16}/></Link></div>
          </div>
          <div className="hero-board">
            <div className="hero-label label-a">CRT–04 <span>Mirrorless kit</span></div>
            <img className="hero-camera" src="https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=900&q=85" alt="Mirrorless camera"/>
            <img className="hero-laptop" src="https://images.unsplash.com/photo-1496181133206-80ce9b88a853?auto=format&fit=crop&w=800&q=85" alt="Editing laptop"/>
            <div className="hero-label label-b"><i/> Available <strong>₱600<small>/day</small></strong></div>
            <div className="hero-mic"><Mic2/><span>Audio kit</span></div>
          </div>
        </section>

        <form className="quick-search" onSubmit={submit}>
          <Search size={20}/>
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search cameras, laptops, microphones..."/>
          <button type="submit">Search gear</button>
        </form>
        <div className="category-strip">
          {['Cameras','Laptops','Audio','Lighting','Accessories'].map((cat, i) => (
            <Link key={cat} to={`/browse?category=${cat}`}><span>{i === 0 ? <Camera/> : i === 1 ? <Laptop/> : i === 2 ? <Mic2/> : i === 3 ? <Sun/> : <Grid2X2/>}</span>{cat}<ArrowRight size={15}/></Link>
          ))}
        </div>

        <section className="section featured">
          <div className="section-heading"><div><div className="eyebrow">On the shelf</div><h2>Ready for checkout.</h2></div><Link className="text-link" to="/browse">View all equipment <ArrowRight size={16}/></Link></div>
          <div className="featured-grid">{featured.map(item => <ProductCard key={item.id} item={item}/>)}</div>
        </section>

        <section className="process-section">
          <div className="section-heading"><div><div className="eyebrow">The handoff</div><h2>From browse to booth.</h2></div></div>
          <div className="process-grid">
            {[['01','Find your gear','Browse equipment owned by verified students.'],['02','Reserve your dates','Choose a pickup and return window.'],['03','Meet at the booth','Inspect, document and pick up.'],['04','Return. Project complete.','Bring it back and close the rental.']].map(([num,title,text]) => <div className="process-step" key={num}><span>{num}</span><h3>{title}</h3><p>{text}</p></div>)}
          </div>
        </section>

        <section className="booth-section">
          <div className="booth-visual">
            <div className="booth-sign">CTRL + RENT<br/><span>CAMPUS EQUIPMENT BOOTH</span></div>
            <div className="booth-shelf"><b>CAMERAS</b><span/><span/><span/></div>
            <div className="booth-counter"><div className="scanner">SCAN<br/>+</div></div>
          </div>
          <div className="booth-copy"><div className="eyebrow">Not just a drop-off form</div><h2>Your rental,<br/>grounded in real life.</h2><p>The campus booth gives every handoff a clear, secure checkpoint.</p><ul><li><Check/> Equipment inspection</li><li><Check/> QR-based tracking</li><li><Check/> Return verification</li><li><Check/> Payment coordination</li></ul></div>
        </section>

        <section className="rent-cta"><div><span>Unused gear. Untapped income.</span><h2>Have equipment<br/>collecting dust?</h2></div><div><p>Help another student finish their project while your gear earns its keep.</p><Link className="button lime" to="/list-equipment">List your equipment <ArrowRight size={17}/></Link></div></section>
      </main>
    </>
  )
}

function Browse({ equipment }) {
  const params = new URLSearchParams(window.location.hash.split('?')[1] || '')
  const [query, setQuery] = useState(params.get('q') || '')
  const [category, setCategory] = useState(params.get('category') || 'All')
  const [price, setPrice] = useState('Any')
  const [availability, setAvailability] = useState('All')
  const [sort, setSort] = useState('Popularity')
  const [filtersOpen, setFiltersOpen] = useState(false)
  const all = equipment
  const filtered = useMemo(() => {
    let result = all.filter(item =>
      (!query || `${item.name} ${item.category} ${item.brand}`.toLowerCase().includes(query.toLowerCase())) &&
      (category === 'All' || item.category === category) &&
      (availability === 'All' || (availability === 'Available' ? item.currentStatus !== 'Temporarily Unavailable' : item.currentStatus === 'Temporarily Unavailable')) &&
      (price === 'Any' || (price === 'Under ₱200' ? item.pricePerDay < 200 : price === '₱200–₱400' ? item.pricePerDay >= 200 && item.pricePerDay <= 400 : item.pricePerDay > 400))
    )
    if (sort === 'Price: low to high') result = [...result].sort((a,b) => a.pricePerDay - b.pricePerDay)
    if (sort === 'Price: high to low') result = [...result].sort((a,b) => b.pricePerDay - a.pricePerDay)
    if (sort === 'Newest') result = [...result].reverse()
    return result
  }, [all, query, category, availability, price, sort])
  const clear = () => { setQuery(''); setCategory('All'); setPrice('Any'); setAvailability('All'); setSort('Popularity') }
  return (
    <main className="browse-page">
      <section className="browse-header"><div className="eyebrow">Equipment catalog · {equipment.length} demo items</div><h1>Find your next piece of gear.</h1><p>Everything you need for your next project, available within your campus community.</p></section>
      <div className="browse-layout">
        <aside className={filtersOpen ? 'filters open' : 'filters'}>
          <div className="filter-title"><b>Filters</b><button onClick={clear}>Clear all</button></div>
          <label>Search<input value={query} onChange={e => setQuery(e.target.value)} placeholder="Name or brand"/></label>
          <label>Category<select value={category} onChange={e => setCategory(e.target.value)}><option>All</option>{['Cameras','Laptops','Audio','Lighting','Accessories'].map(c => <option key={c}>{c}</option>)}</select></label>
          <label>Price range<select value={price} onChange={e => setPrice(e.target.value)}>{['Any','Under ₱200','₱200–₱400','Over ₱400'].map(p => <option key={p}>{p}</option>)}</select></label>
          <label>Availability<select value={availability} onChange={e => setAvailability(e.target.value)}>{['All','Available','Booked'].map(a => <option key={a}>{a}</option>)}</select></label>
        </aside>
        <section className="catalog">
          <div className="catalog-toolbar"><button className="filter-toggle" onClick={() => setFiltersOpen(!filtersOpen)}><SlidersHorizontal size={17}/> Filters</button><span>{filtered.length} items</span><label>Sort by <select value={sort} onChange={e => setSort(e.target.value)}>{['Popularity','Newest','Price: low to high','Price: high to low'].map(s => <option key={s}>{s}</option>)}</select></label></div>
          {filtered.length ? <div className="catalog-grid">{filtered.map(item => <ProductCard key={item.id} item={item}/>)}</div> : <div className="empty-state"><Search/><h3>No gear found</h3><p>Try another search or clear the filters.</p><button className="button lime" onClick={clear}>Clear filters</button></div>}
        </section>
      </div>
    </main>
  )
}

function ProductDetails({ equipment }) {
  const { id } = useParams()
  const navigate = useNavigate()
  const item = equipment.find(i => i.id === id)
  const [days, setDays] = useState(1)
  if (!item) return <NotFound/>
  return (
    <main className="detail-page">
      <div className="breadcrumbs"><button onClick={() => navigate(-1)}><ArrowLeft size={16}/> Back</button><span>/</span><Link to="/browse">Equipment</Link><span>/</span><b>{item.equipmentCode}</b></div>
      <div className="detail-layout">
        <div className="detail-image"><img src={item.image} alt={item.name} onError={(e) => { e.currentTarget.src = 'https://images.unsplash.com/photo-1492691527719-9d1e07e534b4?auto=format&fit=crop&w=900&q=80' }}/><Status value={item.currentStatus || 'Available'}/></div>
        <div className="detail-info"><div className="product-meta"><span>{item.category}</span><span>{item.equipmentCode}</span></div><span className="source-label">{ownershipTypeLabel(item.ownershipType ?? item.source)}</span><h1>{item.name}</h1><div className="detail-price"><strong>{peso(item.pricePerDay)}</strong><span>/ day</span></div><p className="detail-description">{item.description}</p>
          <div className="specs"><h3>Specs & condition</h3>{Object.entries(item.specifications).map(([k,v]) => <div key={k}><span>{k}</span><b>{v}</b></div>)}</div>
          <div className="owner-card"><div className="avatar">{(item.ownerName || item.owner.name).split(' ').map(n => n[0]).join('')}</div><div><span>Equipment owner · {ownershipTypeLabel(item.ownershipType ?? item.source)}</span><b>{item.ownerName || item.owner.name}</b><small><Star size={12} fill="currentColor"/> {item.rating} reliability rating</small></div></div>
          <div className="duration-row"><div><span>Rental duration</span><div className="stepper"><button onClick={() => setDays(Math.max(1, days-1))}>−</button><b>{days} day{days > 1 ? 's' : ''}</b><button onClick={() => setDays(days+1)}>+</button></div></div><div className="estimated"><span>Estimated total</span><strong>{peso(item.pricePerDay * days)}</strong></div></div>
          <Link className="button lime reserve" to={`/booking/${item.id}`}>Reserve equipment <ArrowRight size={17}/></Link>
        </div>
      </div>
    </main>
  )
}

function Booking({ equipment }) {
  const { id } = useParams()
  const navigate = useNavigate()
  const custom = JSON.parse(localStorage.getItem('ctrl-rent-custom') || '[]')
  const item = [...equipment, ...custom].find(i => i.id === id)
  const today = new Date().toISOString().slice(0,10)
  const [step,setStep] = useState(1)
  const [start,setStart] = useState(today)
  const [end,setEnd] = useState(today)
  const [form,setForm] = useState({name:'',email:'',studentId:'',phone:''})
  const [verified,setVerified] = useState(false)
  const [code,setCode] = useState('')
  if (!item) return <NotFound/>
  const ms = Math.max(0, new Date(end) - new Date(start))
  const days = ms ? Math.ceil(ms / 86400000) + 1 : 1
  const subtotal = item.pricePerDay * days
  const deposit = 500
  const validDates = end >= start
  const confirm = () => {
    if (!verified) return
    const ref = `CTR-${Math.random().toString(36).slice(2,8).toUpperCase()}`
    const record = {ref, item:item.name, dates:`${start} – ${end}`, status:'Pending Approval', total:subtotal + deposit}
    const records = JSON.parse(localStorage.getItem('ctrl-rent-reservations') || '[]')
    localStorage.setItem('ctrl-rent-reservations', JSON.stringify([record,...records]))
    setStep(4)
  }
  if (step === 4) return (
    <main className="booking-page">
      <section className="confirmation">
        <div className="success-check"><Check/></div><div className="eyebrow">Reservation submitted</div><h1>Your gear is one step closer.</h1><p>Status: <b>Pending Approval</b></p>
        <div className="confirmation-grid"><div className="confirmation-info"><span>Booking reference</span><strong>CTR-{Math.random().toString(36).slice(2,8).toUpperCase()}</strong><hr/><span>Equipment</span><b>{item.name}</b><span>Rental window</span><b>{start} – {end}</b><span>Pickup location</span><b>CTRL + RENT Campus Booth</b></div><div className="qr-card"><div className="qr"><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/></div><span>Fictional equipment QR</span></div></div>
        <div className="pickup-note"><b>Pickup instructions</b><p>Bring a valid student ID and your booking reference. The booth will inspect the equipment and complete the handoff with you.</p></div>
        <button className="button lime" onClick={() => navigate('/dashboard')}>View my reservations <ArrowRight size={17}/></button>
      </section>
    </main>
  )
  return (
    <main className="booking-page">
      <div className="booking-heading"><button onClick={() => navigate(-1)}><ArrowLeft size={16}/> Back</button><div className="progress">{[1,2,3].map(n => <div key={n} className={step >= n ? 'active' : ''}><span>{n < step ? <Check size={14}/> : n}</span><b>{['Dates','Review','Verify'][n-1]}</b></div>)}</div></div>
      <div className="booking-layout">
        <section className="booking-panel">
          {step === 1 && <>
            <div className="eyebrow">Step 01 · Rental dates</div><h1>When do you need it?</h1><div className="date-grid"><label>Start date<input type="date" min={today} value={start} onChange={e => setStart(e.target.value)}/></label><label>Return date<input type="date" min={start} value={end} onChange={e => setEnd(e.target.value)}/></label></div>{!validDates && <p className="form-error">Return date must be after the start date.</p>}<div className="availability-note"><Check/> {days} day{days > 1 ? 's' : ''} selected · Dates look available in the demo inventory</div><button className="button lime" disabled={!validDates} onClick={() => setStep(2)}>Review booking <ArrowRight size={17}/></button>
          </>}
          {step === 2 && <>
            <div className="eyebrow">Step 02 · Review</div><h1>Check the handoff.</h1><div className="review-info"><b>{item.name}</b><span>{start} → {end}</span><span>{days} rental day{days > 1 ? 's' : ''}</span></div><div className="cost-breakdown"><div><span>{peso(item.pricePerDay)} × {days} day{days > 1 ? 's' : ''}</span><b>{peso(subtotal)}</b></div><div><span>Refundable security deposit <small>Sample policy</small></span><b>{peso(deposit)}</b></div><div className="total"><span>Estimated total</span><b>{peso(subtotal + deposit)}</b></div></div><div className="booking-nav"><button className="text-link" onClick={() => setStep(1)}><ArrowLeft size={16}/> Back</button><button className="button lime" onClick={() => setStep(3)}>Renter information <ArrowRight size={17}/></button></div>
          </>}
          {step === 3 && <>
            <div className="eyebrow">Step 03 · Renter information</div><h1>One quick check.</h1><div className="form-grid"><label>Student name<input value={form.name} onChange={e => setForm({...form,name:e.target.value})} placeholder="Juan Dela Cruz"/></label><label>Institutional email<input type="email" value={form.email} onChange={e => setForm({...form,email:e.target.value})} placeholder="juan@university.edu"/></label><label>Student ID <small>Demo only</small><input value={form.studentId} onChange={e => setForm({...form,studentId:e.target.value})} placeholder="2026-00001"/></label><label>Contact number<input value={form.phone} onChange={e => setForm({...form,phone:e.target.value})} placeholder="09XX XXX XXXX"/></label></div>
            {verified ? <div className="verified"><Check/> Institutional email verified · demo</div> : <div className="verify-box"><b>Simulated verification</b><p>Use demo code <strong>123456</strong></p><div><input maxLength={6} value={code} onChange={e => setCode(e.target.value)} placeholder="Enter code"/><button className="button dark" disabled={code !== '123456'} onClick={() => setVerified(true)}>Verify account</button></div></div>}
            <div className="booking-nav"><button className="text-link" onClick={() => setStep(2)}><ArrowLeft size={16}/> Back</button><button className="button lime" disabled={!verified || !form.name || !form.email} onClick={confirm}>Confirm reservation <Check size={17}/></button></div>
          </>}
        </section>
        <aside className="booking-summary"><img src={item.image} alt={item.name}/><div className="product-meta"><span>{item.category}</span><span>{item.equipmentCode}</span></div><h3>{item.name}</h3><div className="summary-owner"><span>Owner</span><b>{item.owner.name}</b><Star size={12} fill="currentColor"/> {item.rating}</div><div className="summary-line"><span>Daily rate</span><b>{peso(item.pricePerDay)}</b></div><div className="summary-line"><span>Deposit · sample</span><b>{peso(deposit)}</b></div></aside>
      </div>
    </main>
  )
}

function HowItWorks() {
  return (
    <main className="how-page">
      <section className="how-header"><div className="eyebrow">A simple, accountable handoff</div><h1>Get your project done.<br/>Share the tools behind it.</h1><p>CTRL + RENT keeps the rental process clear for students with gear and students who need it.</p></section>
      <section className="audience-tabs"><div><span>01</span><h2>For renters</h2><ol>{['Browse available equipment','Choose your rental dates','Submit a reservation','Verify your student account','Meet at the campus booth','Inspect and receive the gear','Return it on time'].map((x,i)=><li key={x}><b>{i+1}</b>{x}</li>)}</ol></div><div><span>02</span><h2>For owners</h2><ol>{['Create a listing','Upload equipment photos','Set a daily rental rate','Receive reservation requests','Prepare the equipment','Complete booth handoff','Receive payment after return'].map((x,i)=><li key={x}><b>{i+1}</b>{x}</li>)}</ol></div></section>
      <section className="trust-section"><div><div className="eyebrow">Trust by design</div><h2>Good systems make<br/>good handoffs easier.</h2></div><div className="trust-grid">{[['01','Institutional verification','A simulated student check helps keep campus exchanges connected to real accounts.'],['02','Rental agreements','Clear terms document the dates, payment and condition expectations.'],['03','Condition reports','Both sides record visible condition during booth inspection.'],['04','QR tracking','Fictional reservation codes connect gear to a specific handoff.']].map(([n,t,p]) => <article key={n}><span>{n}</span><h3>{t}</h3><p>{p}</p></article>)}</div></section>
    </main>
  )
}

function ListEquipment({ equipment, setEquipment }) {
  const [form,setForm] = useState({name:'',category:'Cameras',brand:'',description:'',price:'',condition:'Excellent',specifications:'',availability:true})
  const [preview,setPreview] = useState('')
  const [done,setDone] = useState(false)
  const updateImage = (e) => { const file = e.target.files[0]; if(file) setPreview(URL.createObjectURL(file)) }
  const submit = (e) => {
    e.preventDefault()
    const item = {id:`custom-${Date.now()}`,name:form.name,category:form.category,brand:form.brand,pricePerDay:Number(form.price),description:form.description,specifications:{Details:form.specifications || 'Provided by owner'},condition:form.condition,availability:form.availability,owner:{name:'Demo Student'},equipmentCode:`NEW-${String(Date.now()).slice(-4)}`,image:preview || 'https://images.unsplash.com/photo-1492691527719-9d1e07e534b4?auto=format&fit=crop&w=900&q=80',rating:5,featured:false}
    const custom = JSON.parse(localStorage.getItem('ctrl-rent-custom') || '[]')
    localStorage.setItem('ctrl-rent-custom',JSON.stringify([...custom,item]))
    setDone(true)
  }
  return (
    <main className="list-page">
      <section className="list-header"><div><div className="eyebrow">For student equipment owners</div><h1>Your gear deserves<br/>to get out more.</h1><p>Let other students put your unused equipment to good use while you earn extra income.</p></div><div className="list-stat"><span>Potential to earn</span><strong>₱2,400+</strong><small>Example: 6× ₱400 rental days</small></div></section>
      {done ? <section className="listing-success"><div className="success-check"><Check/></div><h2>Listing added to the demo catalog.</h2><p>This listing is demonstration data and has not been published online.</p><div><Link className="button lime" to="/browse">View marketplace</Link><button className="text-link" onClick={() => {setDone(false);setForm({name:'',category:'Cameras',brand:'',description:'',price:'',condition:'Excellent',specifications:'',availability:true});setPreview('')}}>Add another listing</button></div></section> :
      <form className="listing-form" onSubmit={submit}>
        <section><div className="form-section-title"><span>01</span><h2>Equipment basics</h2></div><div className="form-grid"><label>Equipment name<input required value={form.name} onChange={e=>setForm({...form,name:e.target.value})} placeholder="e.g. Canon EOS 250D"/></label><label>Category<select value={form.category} onChange={e=>setForm({...form,category:e.target.value})}>{['Cameras','Laptops','Audio','Lighting','Accessories'].map(x=><option key={x}>{x}</option>)}</select></label><label>Brand<input required value={form.brand} onChange={e=>setForm({...form,brand:e.target.value})} placeholder="e.g. Canon"/></label><label>Daily rental price<div className="peso-input"><span>₱</span><input required type="number" min="1" value={form.price} onChange={e=>setForm({...form,price:e.target.value})} placeholder="450"/></div></label></div></section>
        <section><div className="form-section-title"><span>02</span><h2>Details & condition</h2></div><label>Description<textarea required value={form.description} onChange={e=>setForm({...form,description:e.target.value})} placeholder="What can other students use this equipment for?"/></label><div className="form-grid"><label>Equipment condition<select value={form.condition} onChange={e=>setForm({...form,condition:e.target.value})}><option>Excellent</option><option>Good</option><option>Fair</option></select></label><label>Availability<select value={form.availability ? 'Available' : 'Unavailable'} onChange={e=>setForm({...form,availability:e.target.value === 'Available'})}><option>Available</option><option>Unavailable</option></select></label></div><label>Specifications<textarea value={form.specifications} onChange={e=>setForm({...form,specifications:e.target.value})} placeholder="Sensor, battery life, included accessories..."/></label></section>
        <section><div className="form-section-title"><span>03</span><h2>Equipment photo</h2></div><label className="upload-zone">{preview ? <img src={preview} alt="Listing preview"/> : <><Camera/><b>Choose a photo</b><span>Local preview only · no upload to a server</span></>}<input type="file" accept="image/*" onChange={updateImage}/></label><p className="demo-note">This submission is demonstration data and will only be saved in this browser.</p></section>
        <button className="button lime submit-listing" type="submit">Add demo listing <ArrowRight size={17}/></button>
      </form>}
    </main>
  )
}

function Dashboard({ equipment }) {
  const [tab,setTab] = useState('Overview')
  const [selected,setSelected] = useState(null)
  const [scan,setScan] = useState(false)
  const savedReservations = JSON.parse(localStorage.getItem('ctrl-rent-reservations') || '[]')
  const reservations = savedReservations.length ? savedReservations : [
    {ref:'CTR-7K2M9P',item:'Canon EOS 250D',dates:'Nov 28 – Nov 30',status:'Ready for Pickup',total:1850},
    {ref:'CTR-4B8N3L',item:'Rode VideoMic GO II',dates:'Nov 18 – Nov 19',status:'Returned',total:860},
  ]
  const custom = JSON.parse(localStorage.getItem('ctrl-rent-custom') || '[]')
  const listings = [...equipment.filter(i => i.owner.name === 'Marco Santos' || i.owner.name === 'Ari Mendoza'),...custom].slice(0,5)
  const [listingState,setListingState] = useState(listings)
  const tabs = ['Overview','My Reservations','My Listings','Transaction History','Account Settings']
  const toggleListing = (id) => setListingState(prev => prev.map(i => i.id === id ? {...i,availability:!i.availability} : i))
  return (
    <main className="dashboard">
      <aside className="dash-sidebar"><div className="dash-profile"><div className="avatar">JD</div><div><b>Juan Dela Cruz</b><span>Verified student · Demo</span></div></div><nav>{tabs.map(t => <button key={t} className={tab === t ? 'active' : ''} onClick={()=>{setTab(t);setSelected(null)}}>{t}</button>)}</nav><Link to="/browse" className="text-link">Browse new gear <ArrowRight size={15}/></Link></aside>
      <section className="dash-content">
        {tab === 'Overview' && <>
          <div className="dash-heading"><div><div className="eyebrow">Student account</div><h1>Good to see you, Juan.</h1></div><span>Nov 27, 2026</span></div>
          <div className="stats-grid"><article><span>Active rentals</span><strong>1</strong><small>Due Nov 30</small></article><article><span>Pending</span><strong>{reservations.filter(r=>r.status==='Pending Approval').length || 1}</strong><small>Awaiting approval</small></article><article><span>Listed gear</span><strong>{listingState.length}</strong><small>Across 3 categories</small></article><article><span>Sample earnings</span><strong>₱4,680</strong><small>Lifetime rental income</small></article></div>
          <div className="dash-panels"><section><div className="panel-heading"><h2>Recent activity</h2><button onClick={()=>setTab('My Reservations')}>View all</button></div>{reservations.map(r => <button className="activity-row" key={r.ref} onClick={()=>{setSelected(r);setTab('My Reservations')}}><div className="activity-icon"><Camera/></div><div><b>{r.item}</b><span>{r.dates}</span></div><span className={`status-pill ${r.status==='Returned'?'returned':''}`}>{r.status}</span></button>)}</section><section><div className="panel-heading"><h2>Equipment checklist</h2></div><div className="checklist"><label><input type="checkbox" defaultChecked/> Inspect equipment at booth</label><label><input type="checkbox"/> Capture return condition</label><label><input type="checkbox"/> Keep rental agreement</label></div></section></div>
        </>}
        {tab === 'My Reservations' && <>
          <div className="dash-heading"><div><div className="eyebrow">Booking records</div><h1>My reservations</h1></div></div>
          {selected && <div className="reservation-detail"><button className="text-link" onClick={()=>setSelected(null)}><ArrowLeft size={15}/> Back to list</button><div className="reservation-detail-grid"><div><span>Reservation</span><h2>{selected.ref}</h2><b>{selected.item}</b><p>{selected.dates}</p><span className="status-pill">{selected.status}</span></div><div className="qr-card"><div className="qr"><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/></div><button className="button dark" onClick={()=>setScan(true)}>{scan ? 'Scan verified ✓' : 'Simulate QR scan'}</button></div></div></div>}
          {!selected && <div className="reservation-table"><div className="table-head"><span>Equipment</span><span>Reference</span><span>Dates</span><span>Status</span><span>Total</span></div>{reservations.map(r => <button className="table-row" key={r.ref} onClick={()=>setSelected(r)}><b>{r.item}</b><span>{r.ref}</span><span>{r.dates}</span><span className="status-pill">{r.status}</span><b>{peso(r.total)}</b></button>)}</div>}
        </>}
        {tab === 'My Listings' && <>
          <div className="dash-heading"><div><div className="eyebrow">Owner tools</div><h1>My listings</h1></div><Link className="button lime" to="/list-equipment">Add listing</Link></div>
          <div className="listing-table">{listingState.map(item => <article key={item.id}><img src={item.image} alt={item.name}/><div><b>{item.name}</b><span>{item.equipmentCode}</span></div><strong>{peso(item.pricePerDay)}<small>/day</small></strong><button className={item.availability?'toggle on':'toggle'} onClick={()=>toggleListing(item.id)}><i/></button><button className="remove" onClick={()=>setListingState(prev=>prev.filter(i=>i.id!==item.id))}>Remove</button></article>)}</div>
        </>}
        {tab === 'Transaction History' && <><div className="dash-heading"><div><div className="eyebrow">Payments</div><h1>Transaction history</h1></div></div><div className="empty-state"><span className="empty-icon">₱</span><h3>Three demo transactions</h3><p>All sample records are stored locally for this prototype.</p></div></>}
        {tab === 'Account Settings' && <><div className="dash-heading"><div><div className="eyebrow">Profile</div><h1>Account settings</h1></div></div><form className="settings-form" onSubmit={(e)=>e.preventDefault()}><label>Display name<input defaultValue="Juan Dela Cruz"/></label><label>Institutional email<input defaultValue="juan@university.edu"/></label><button className="button lime" type="submit">Save demo settings</button></form></>}
      </section>
    </main>
  )
}

function NotFound() {
  return <main className="not-found"><span>404</span><h1>This gear left the booth.</h1><p>The page you're looking for doesn't exist in this demo.</p><Link className="button lime" to="/browse">Back to equipment</Link></main>
}

function AppContent() {
  const { state, storageError } = useDemo()
  const location = useLocation()
  const isAdminRoute = location.pathname.startsWith('/admin')
  const equipment = state.equipment
  useEffect(() => { document.title = 'CTRL + RENT · Campus Equipment Exchange' }, [])
  return (
    <>
      {!isAdminRoute && <div className="demo-mode-banner">DEMO MODE · Local simulation only — no real authentication, payments, or custody records</div>}
      {storageError && <p className="storage-warning" role="alert">{storageError}</p>}
      <ScrollTop/>
      {!isAdminRoute && <Navbar/>}
      <Routes>
        <Route path="/" element={<Home equipment={equipment}/>}/>
        <Route path="/browse" element={<Browse equipment={equipment}/>}/>
        <Route path="/product/:id" element={<ProductDetails equipment={equipment}/>}/>
        <Route path="/booking/:id" element={<BookingPage/>}/>
        <Route path="/how-it-works" element={<HowItWorks/>}/>
        <Route path="/list-equipment" element={<ListingPage/>}/>
        <Route path="/dashboard" element={<StudentDashboard/>}/>
        <Route path="/register" element={<RegistrationPage/>}/>
        <Route path="/admin/login" element={<AdminLoginPage/>}/>
        <Route element={<RequireAdmin/>}>
          <Route path="/admin" element={<AdminLayout/>}>
            <Route index element={<AdminOverview/>}/>
            <Route path="booth" element={<BoothOperations key="booth"/>}/>
            <Route path="scanner" element={<BoothOperations key="scanner" initialTab="QR Scanner"/>}/>
            <Route path=":page" element={<AdminDataPage/>}/>
          </Route>
        </Route>
        <Route path="*" element={<NotFound/>}/>
      </Routes>
      {!isAdminRoute && <Footer/>}
    </>
  )
}

function App() {
  return (
    <HashRouter>
      <DemoProvider>
        <AppContent/>
      </DemoProvider>
    </HashRouter>
  )
}

export default App
