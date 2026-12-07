'use client'

import { useState, useEffect, useMemo, useRef } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog'
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogAction } from '@/components/ui/alert-dialog'
import { Toaster } from '@/components/ui/sonner'
import { toast } from 'sonner'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar, Cell } from 'recharts'
import { Textarea } from '@/components/ui/textarea'
import { Brain, Users, Plus, LogOut, Heart, Activity, FileText, ClipboardList, AlertTriangle, Trash2, Pencil, ArrowLeft, Phone, TrendingUp, ShieldAlert, HeartPulse, Baby, User, LayoutDashboard, Bell, Settings, ListChecks, ScrollText, Save, ShieldCheck, RefreshCw, UserCog, KeyRound, Ban, CheckCircle2, BookUser, MessageSquare, Star, Bold, Italic, Underline, Heading2, Heading3, List, ListOrdered, Link2, Image as ImageIcon, Video, MapPin, BarChart3, Search, ChevronLeft, ChevronRight, ArrowRight, Eye, Download, FileSpreadsheet, CalendarRange, X, Loader2 } from 'lucide-react'
import { REGIONS, KOTA_LIST, kecamatanOf, kelurahanOf } from '@/lib/regions'
import { Checkbox } from '@/components/ui/checkbox'

const REL_OPTS = ['Diri Sendiri', 'Anak', 'Pasangan', 'Orang Tua', 'Saudara Kandung', 'Lainnya']
const ADMIN_ROLES = ['super_admin', 'admin_kua', 'admin_pa', 'admin_mudin']
function isAdminRole(role) { return ADMIN_ROLES.includes(role) }

function api(path, { method = 'GET', body, token } = {}) {
  const headers = { 'Content-Type': 'application/json' }
  if (token) headers['Authorization'] = `Bearer ${token}`
  return fetch(`/api${path}`, { method, headers, body: body ? JSON.stringify(body) : undefined }).then(async r => {
    const data = await r.json().catch(() => ({}))
    if (!r.ok) throw new Error(data.error || 'Terjadi kesalahan')
    return data
  })
}

function catLevel(cat) {
  if (!cat) return 'ok'
  const c = cat.toLowerCase()
  if (['normal', 'minimal'].some(x => c === x)) return 'ok'
  if (['ambang', 'ringan', 'sedang'].some(x => c === x)) return 'warn'
  return 'danger'
}
function CatBadge({ cat }) {
  const lvl = catLevel(cat)
  const cls = lvl === 'ok' ? 'bg-emerald-100 text-emerald-700 border-emerald-200'
    : lvl === 'warn' ? 'bg-amber-100 text-amber-700 border-amber-200'
    : 'bg-red-100 text-red-700 border-red-200'
  return <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${cls}`}>{cat}</span>
}
function ageIcon(age) {
  if (age <= 10) return <Baby className="h-5 w-5" />
  return <User className="h-5 w-5" />
}

export default function App() {
  const [token, setToken] = useState(null)
  const [user, setUser] = useState(null)
  const [booted, setBooted] = useState(false)
  const [view, setView] = useState('dashboard')

  const [members, setMembers] = useState([])
  const [activeMember, setActiveMember] = useState(null)
  const [questionnaire, setQuestionnaire] = useState(null)
  const [answers, setAnswers] = useState({})
  const [result, setResult] = useState(null)
  const [history, setHistory] = useState([])
  const [referrals, setReferrals] = useState([])
  const [emergencyOpen, setEmergencyOpen] = useState(false)
  const [feedbackOpen, setFeedbackOpen] = useState(false)
  const [showAuth, setShowAuth] = useState(false)
  const [loading, setLoading] = useState(false)

  const [authMode, setAuthMode] = useState('login')
  const [af, setAf] = useState({ name: '', username: '', password: '', kota: '', kecamatan: '', kelurahan: '', alamat: '' })

  const [memberDialog, setMemberDialog] = useState(false)
  const [editingMember, setEditingMember] = useState(null)
  const [mf, setMf] = useState({ fullName: '', gender: 'Laki-laki', dob: '', relationship: 'Anak' })

  useEffect(() => {
    const t = typeof window !== 'undefined' ? localStorage.getItem('siap_token') : null
    if (t) { setToken(t); api('/auth/me', { token: t }).then(d => { setUser(d.user); setBooted(true) }).catch(() => { localStorage.removeItem('siap_token'); setToken(null); setBooted(true) }) }
    else setBooted(true)
  }, [])

  useEffect(() => { if (token && user && !isAdminRole(user.role)) loadMembers() }, [token, user])

  function loadMembers() { api('/members', { token }).then(setMembers).catch(e => toast.error(e.message)) }

  async function handleAuth(e) {
    e.preventDefault()
    if (authMode === 'register' && (!af.kota || !af.kecamatan || !af.kelurahan || !af.alamat)) {
      toast.error('Lengkapi kota, kecamatan, kelurahan/desa, dan alamat')
      return
    }
    setLoading(true)
    try {
      const path = authMode === 'login' ? '/auth/login' : '/auth/register'
      const body = authMode === 'login' ? { username: af.username, password: af.password } : af
      const d = await api(path, { method: 'POST', body })
      localStorage.setItem('siap_token', d.token)
      setToken(d.token); setUser(d.user)
      toast.success(authMode === 'login' ? 'Berhasil masuk' : 'Akun berhasil dibuat')
    } catch (e) { toast.error(e.message) } finally { setLoading(false) }
  }

  function logout() { localStorage.removeItem('siap_token'); setToken(null); setUser(null); setView('dashboard'); setMembers([]) }

  function openAddMember() { setEditingMember(null); setMf({ fullName: '', gender: 'Laki-laki', dob: '', relationship: 'Anak' }); setMemberDialog(true) }
  function openEditMember(m) { setEditingMember(m); setMf({ fullName: m.fullName, gender: m.gender, dob: m.dob, relationship: m.relationship }); setMemberDialog(true) }

  async function saveMember(e) {
    e.preventDefault()
    try {
      if (editingMember) { await api(`/members/${editingMember.id}`, { method: 'PUT', body: mf, token }); toast.success('Profil diperbarui') }
      else { await api('/members', { method: 'POST', body: mf, token }); toast.success('Anggota keluarga ditambahkan') }
      setMemberDialog(false); loadMembers()
    } catch (e) { toast.error(e.message) }
  }

  async function deleteMember(m) {
    if (!confirm(`Hapus profil ${m.fullName}? Seluruh riwayat asesmennya juga akan dihapus.`)) return
    try { await api(`/members/${m.id}`, { method: 'DELETE', token }); toast.success('Profil dihapus'); loadMembers() } catch (e) { toast.error(e.message) }
  }

  function startAssessment(member) {
    setActiveMember(member)
    if (member.age < 4) { toast.error('Asesmen tersedia untuk usia 4 tahun ke atas.'); return }
    if (member.instruments.length === 1) loadQuestionnaire(member, member.instruments[0].code)
    else setView('select-instrument')
  }

  async function loadQuestionnaire(member, code) {
    try {
      setLoading(true)
      const q = await api(`/questionnaire/${code}`, { token })
      setQuestionnaire(q); setAnswers({}); setActiveMember(member); setView('assessment')
    } catch (e) { toast.error(e.message) } finally { setLoading(false) }
  }

  const answeredCount = questionnaire ? questionnaire.items.filter(i => answers[i.id] !== undefined).length : 0
  const totalItems = questionnaire ? questionnaire.items.length : 0
  const progressPct = totalItems ? Math.round((answeredCount / totalItems) * 100) : 0

  async function submitAssessment() {
    if (answeredCount < totalItems) { toast.error(`Masih ada ${totalItems - answeredCount} pernyataan belum dijawab`); return }
    try {
      setLoading(true)
      const d = await api('/assessments', { method: 'POST', body: { memberId: activeMember.id, instrumentCode: questionnaire.code, answers }, token })
      setResult(d); setView('result')
      if (d.result.suicideRisk) { await loadReferrals(); setEmergencyOpen(true) }
    } catch (e) { toast.error(e.message) } finally { setLoading(false) }
  }

  async function loadReferrals() { try { const r = await api('/referrals', { token }); setReferrals(r) } catch (e) {} }

  async function openHistory(member) {
    setActiveMember(member)
    try { const h = await api(`/assessments?memberId=${member.id}`, { token }); setHistory(h); setView('history') } catch (e) { toast.error(e.message) }
  }

  async function viewResult(assessmentId) {
    try { const d = await api(`/assessments/${assessmentId}`, { token }); setResult(d); setView('result') } catch (e) { toast.error(e.message) }
  }

  function printReport() {
    if (!result) return
    const r = result.result
    const rows = r.family === 'sdq'
      ? r.subDetail.map(s => `<tr><td>${s.name}</td><td style="text-align:center">${s.score}</td><td style="text-align:center">${s.category}</td></tr>`).join('') + `<tr style="font-weight:bold"><td>Total Kesulitan</td><td style="text-align:center">${r.totalDifficulties}</td><td style="text-align:center">${r.totalCategory}</td></tr>`
      : r.family === 'phq9' ? `<tr><td>Total Skor PHQ-9</td><td style="text-align:center">${r.total}/27</td><td style="text-align:center">${r.severity}</td></tr><tr><td>Item 9 (Ide melukai diri)</td><td style="text-align:center">${r.item9}</td><td></td></tr>`
      : `<tr><td>Total Skor GHQ-12</td><td style="text-align:center">${r.total}/36</td><td style="text-align:center">${r.overallCategory}</td></tr><tr><td>Distres Psikologis</td><td style="text-align:center">${r.distress}</td><td></td></tr><tr><td>Disfungsi Sosial</td><td style="text-align:center">${r.dysfunction}</td><td></td></tr>`
    const recs = r.recommendations.map(x => `<li>${x}</li>`).join('')
    const w = window.open('', '_blank')
    w.document.write(`<html><head><title>Laporan Asesmen - ${result.memberName}</title><style>body{font-family:Arial,sans-serif;padding:40px;color:#0f172a}h1{color:#0d9488}table{width:100%;border-collapse:collapse;margin:16px 0}td,th{border:1px solid #cbd5e1;padding:8px}th{background:#f1f5f9;text-align:left}.meta{color:#475569}.box{background:#f8fafc;border:1px solid #e2e8f0;padding:16px;border-radius:8px;margin-top:16px}</style></head><body><h1>Laporan Asesmen Kesehatan Psikologis</h1><p class="meta"><b>Nama:</b> ${result.memberName} &nbsp; | &nbsp; <b>Usia:</b> ${result.memberAge} th &nbsp; | &nbsp; <b>Instrumen:</b> ${result.instrumentName}<br/><b>Tanggal:</b> ${new Date(result.createdAt).toLocaleString('id-ID')}</p><h3>Hasil Skoring</h3><table><thead><tr><th>Aspek</th><th style="text-align:center">Skor</th><th style="text-align:center">Kategori</th></tr></thead><tbody>${rows}</tbody></table><div class="box"><h3>Rekomendasi</h3><ul>${recs}</ul></div><p style="margin-top:24px;font-size:12px;color:#64748b">Catatan: Hasil ini merupakan skrining awal, bukan diagnosis klinis. Untuk kepastian, konsultasikan dengan tenaga profesional.</p><script>window.onload=function(){window.print()}</script></body></html>`)
    w.document.close()
  }

  if (!booted) return <div className="min-h-screen flex items-center justify-center bg-slate-50"><Brain className="h-8 w-8 text-teal-600 animate-pulse" /></div>

  if (!token || !user) return showAuth
    ? <AuthScreen {...{ authMode, setAuthMode, af, setAf, handleAuth, loading }} onBack={() => setShowAuth(false)} />
    : <PublicSite onLogin={(mode) => { setAuthMode(mode || 'login'); setShowAuth(true) }} />

  if (isAdminRole(user.role)) return <AdminPanel user={user} token={token} logout={logout} />

  return (
    <div className="min-h-screen bg-slate-50">
      <Toaster position="top-center" richColors />
      <header className="bg-gradient-to-r from-teal-600 to-cyan-600 text-white shadow-md">
        <div className="container flex items-center justify-between py-4">
          <button onClick={() => setView('dashboard')} className="flex items-center gap-2">
            <div className="bg-white/20 rounded-lg p-2"><Brain className="h-6 w-6" /></div>
            <div className="text-left">
              <div className="font-bold text-lg leading-none">PHD</div>
              <div className="text-xs text-teal-50">Psychological Health Detector</div>
            </div>
          </button>
          <div className="flex items-center gap-3">
            <div className="text-right hidden sm:block"><div className="text-sm font-medium">{user.name}</div><div className="text-xs text-teal-50">@{user.username}</div></div>
            <Button variant="secondary" size="sm" onClick={() => setFeedbackOpen(true)}><MessageSquare className="h-4 w-4 mr-1" /> Feedback</Button>
            <Button variant="secondary" size="sm" onClick={logout}><LogOut className="h-4 w-4 mr-1" /> Keluar</Button>
          </div>
        </div>
      </header>

      <main className="container py-8">
        {view === 'dashboard' && <Dashboard {...{ user, members, openAddMember, openEditMember, deleteMember, startAssessment, openHistory }} />}
        {view === 'select-instrument' && <SelectInstrument {...{ activeMember, loadQuestionnaire, setView }} />}
        {view === 'assessment' && questionnaire && <Assessment {...{ questionnaire, activeMember, answers, setAnswers, answeredCount, totalItems, progressPct, submitAssessment, setView, loading }} />}
        {view === 'result' && result && <ResultView {...{ result, setView, printReport, openHistory }} />}
        {view === 'history' && <HistoryView {...{ activeMember, history, setView, viewResult, startAssessment }} />}
      </main>

      <MemberDialog {...{ memberDialog, setMemberDialog, mf, setMf, saveMember, editingMember }} />
      <EmergencyDialog {...{ emergencyOpen, setEmergencyOpen, referrals }} />
      <FeedbackDialog open={feedbackOpen} onClose={() => setFeedbackOpen(false)} token={token} />
    </div>
  )
}

const HERO_IMG = 'https://images.pexels.com/photos/7363322/pexels-photo-7363322.jpeg'
function PublicSite({ onLogin }) {
  const [articles, setArticles] = useState([])
  const [active, setActive] = useState(null)
  useEffect(() => { api('/articles').then(setArticles).catch(() => {}) }, [])
  async function open(a) { try { const full = await api(`/articles/${a.id}`); setActive(full); window.scrollTo(0, 0) } catch (e) { toast.error(e.message) } }
  return (
    <div className="min-h-screen bg-white">
      <Toaster position="top-center" richColors />
      <nav className="sticky top-0 z-20 bg-white/90 backdrop-blur border-b">
        <div className="container flex items-center justify-between py-3">
          <button onClick={() => setActive(null)} className="flex items-center gap-2">
            <div className="bg-teal-600 rounded-lg p-2"><Brain className="h-5 w-5 text-white" /></div>
            <div className="text-left"><div className="font-bold text-slate-800 leading-none">PHD</div><div className="text-[10px] text-slate-500">Psychological Health Detector</div></div>
          </button>
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" onClick={() => onLogin('login')}>Masuk</Button>
            <Button size="sm" className="bg-teal-600 hover:bg-teal-700" onClick={() => onLogin('register')}>Daftar</Button>
          </div>
        </div>
      </nav>

      {active ? <ArticleDetail article={active} onBack={() => setActive(null)} onLogin={onLogin} /> : (
        <>
          <section className="relative">
            <div className="absolute inset-0"><img src={HERO_IMG} alt="hero" className="w-full h-full object-cover" /><div className="absolute inset-0 bg-gradient-to-r from-teal-900/85 to-cyan-800/60" /></div>
            <div className="relative container py-24 md:py-32 text-white max-w-2xl">
              <h1 className="text-4xl md:text-5xl font-bold leading-tight">Deteksi Dini Kesehatan Mental Keluarga</h1>
              <p className="mt-4 text-teal-50 text-lg">Skrining otomatis SDQ, PHQ-9, dan GHQ-12 dengan hasil dan rekomendasi instan untuk setiap anggota keluarga.</p>
              <div className="mt-6 flex gap-3 flex-wrap">
                <Button className="bg-white text-teal-700 hover:bg-teal-50" onClick={() => onLogin('register')}>Mulai Sekarang</Button>
                <Button variant="outline" className="border-white text-white hover:bg-white/10 bg-transparent" onClick={() => onLogin('login')}>Masuk</Button>
              </div>
            </div>
          </section>

          <section className="container py-14">
            <div className="mb-6"><h2 className="text-2xl font-bold text-slate-800">Artikel &amp; Edukasi</h2><p className="text-slate-500">Wawasan seputar kesehatan mental untuk keluarga.</p></div>
            {articles.length === 0 ? <p className="text-slate-400">Belum ada artikel.</p> : (
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {articles.map(a => (
                  <Card key={a.id} className="overflow-hidden hover:shadow-lg transition cursor-pointer group" onClick={() => open(a)}>
                    {a.coverImage && <div className="h-44 overflow-hidden"><img src={a.coverImage} alt={a.title} className="w-full h-full object-cover group-hover:scale-105 transition" /></div>}
                    <CardContent className="py-4">
                      <div className="text-xs text-slate-400 mb-1">{new Date(a.createdAt).toLocaleDateString('id-ID')} • {a.author}</div>
                      <h3 className="font-bold text-slate-800 mb-1 line-clamp-2">{a.title}</h3>
                      <p className="text-sm text-slate-500 line-clamp-3">{a.excerpt}</p>
                      <span className="text-teal-600 text-sm font-medium mt-2 inline-block">Baca selengkapnya →</span>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </section>

          <footer className="bg-slate-900 text-slate-300 py-10 mt-6">
            <div className="container flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="flex items-center gap-2"><Brain className="h-5 w-5 text-teal-400" /><span className="font-bold text-white">PHD</span> — Psychological Health Detector</div>
              <div className="text-sm">Jika dalam keadaan darurat, hubungi Hotline SEJIWA/Kemenkes: <b className="text-white">119 ext 8</b></div>
            </div>
          </footer>
        </>
      )}
    </div>
  )
}

function ArticleDetail({ article, onBack, onLogin }) {
  return (
    <article className="container py-8 max-w-3xl">
      <Button variant="ghost" size="sm" onClick={onBack} className="mb-4"><ArrowLeft className="h-4 w-4 mr-1" /> Kembali ke Beranda</Button>
      {article.coverImage && <img src={article.coverImage} alt={article.title} className="w-full h-64 object-cover rounded-xl mb-6" />}
      <div className="text-sm text-slate-400 mb-2">{new Date(article.createdAt).toLocaleDateString('id-ID')} • {article.author}</div>
      <h1 className="text-3xl font-bold text-slate-800 mb-5">{article.title}</h1>
      <div className="article-content text-slate-700 leading-relaxed space-y-3" dangerouslySetInnerHTML={{ __html: article.content }} />
      <div className="mt-10 rounded-xl bg-teal-50 border border-teal-100 p-6 text-center">
        <h3 className="font-bold text-teal-800 text-lg">Ingin melakukan skrining kesehatan mental?</h3>
        <p className="text-teal-700 text-sm mt-1 mb-4">Buat akun gratis dan mulai asesmen untuk keluarga Anda.</p>
        <Button className="bg-teal-600 hover:bg-teal-700" onClick={() => onLogin('register')}>Mulai Asesmen</Button>
      </div>
    </article>
  )
}

function AuthScreen({ authMode, setAuthMode, af, setAf, handleAuth, loading, onBack }) {
  const [screen, setScreen] = useState('auth') // auth | forgot | reset
  const [fUser, setFUser] = useState('')
  const [demoToken, setDemoToken] = useState('')
  const [rToken, setRToken] = useState('')
  const [rPass, setRPass] = useState('')
  const [busy, setBusy] = useState(false)

  async function sendForgot(e) {
    e.preventDefault(); setBusy(true)
    try { const d = await api('/auth/forgot-password', { method: 'POST', body: { username: fUser } }); setDemoToken(d.token); setRToken(d.token); toast.success('Tautan reset dibuat') } catch (e) { toast.error(e.message) } finally { setBusy(false) }
  }
  async function doReset(e) {
    e.preventDefault(); setBusy(true)
    try { await api('/auth/reset-password', { method: 'POST', body: { token: rToken, newPassword: rPass } }); toast.success('Password berhasil direset. Silakan masuk.'); setScreen('auth'); setDemoToken(''); setRPass(''); setAuthMode('login') } catch (e) { toast.error(e.message) } finally { setBusy(false) }
  }

  return (
    <div className="min-h-screen flex bg-slate-50">
      <Toaster position="top-center" richColors />
      <div className="hidden lg:flex lg:w-1/2 min-h-screen flex-col justify-center bg-gradient-to-br from-teal-600 to-cyan-700 text-white p-12">
        <div className="bg-white/20 rounded-2xl p-3 w-fit mb-6"><Brain className="h-10 w-10" /></div>
        <h1 className="text-4xl font-bold leading-tight">Asesmen Kesehatan Psikologis Keluarga</h1>
        <p className="mt-4 text-teal-50 text-lg">Skrining kesehatan mental otomatis untuk seluruh anggota keluarga dengan instrumen tervalidasi.</p>
        <div className="mt-8 space-y-3">
          <Feature icon={<Baby className="h-5 w-5" />} title="SDQ" desc="Anak & remaja usia 4-18 tahun" />
          <Feature icon={<HeartPulse className="h-5 w-5" />} title="PHQ-9 & GHQ-12" desc="Skrining depresi & kesehatan mental dewasa" />
          <Feature icon={<ShieldAlert className="h-5 w-5" />} title="Deteksi Risiko" desc="Peringatan dini untuk kondisi berisiko tinggi" />
        </div>
      </div>
      <div className="flex-1 flex flex-col items-center justify-center p-6">
        {onBack && <button onClick={onBack} className="self-start mb-4 text-sm text-slate-500 hover:text-teal-600 flex items-center gap-1"><ArrowLeft className="h-4 w-4" /> Kembali ke Beranda</button>}
        <Card className="w-full max-w-md">
          {screen === 'auth' && (<>
            <CardHeader><CardTitle className="text-2xl">{authMode === 'login' ? 'Masuk' : 'Buat Akun'}</CardTitle><CardDescription>Kelola asesmen kesehatan mental keluarga Anda</CardDescription></CardHeader>
            <CardContent>
              <Tabs value={authMode} onValueChange={setAuthMode} className="mb-4">
                <TabsList className="grid grid-cols-2 w-full"><TabsTrigger value="login">Masuk</TabsTrigger><TabsTrigger value="register">Daftar</TabsTrigger></TabsList>
              </Tabs>
              <form onSubmit={handleAuth} className="space-y-4">
                {authMode === 'register' && (<div><Label>Nama Lengkap</Label><Input value={af.name} onChange={e => setAf({ ...af, name: e.target.value })} placeholder="Nama Anda" required /></div>)}
                <div><Label>Username</Label><Input value={af.username} onChange={e => setAf({ ...af, username: e.target.value })} placeholder="username_anda" required /></div>
                <div><Label>Password</Label><Input type="password" value={af.password} onChange={e => setAf({ ...af, password: e.target.value })} placeholder="********" required /></div>
                {authMode === 'register' && (<>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <Label>Kota / Kabupaten</Label>
                      <Select value={af.kota} onValueChange={v => setAf({ ...af, kota: v, kecamatan: '', kelurahan: '' })}>
                        <SelectTrigger><SelectValue placeholder="Pilih kota" /></SelectTrigger>
                        <SelectContent>{KOTA_LIST.map(k => <SelectItem key={k} value={k}>{k}</SelectItem>)}</SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label>Kecamatan</Label>
                      <Select value={af.kecamatan} onValueChange={v => setAf({ ...af, kecamatan: v, kelurahan: '' })} disabled={!af.kota}>
                        <SelectTrigger><SelectValue placeholder={af.kota ? 'Pilih kecamatan' : 'Pilih kota dulu'} /></SelectTrigger>
                        <SelectContent>{kecamatanOf(af.kota).map(k => <SelectItem key={k} value={k}>{k}</SelectItem>)}</SelectContent>
                      </Select>
                    </div>
                  </div>
                  <div>
                    <Label>Kelurahan / Desa</Label>
                    <Select value={af.kelurahan} onValueChange={v => setAf({ ...af, kelurahan: v })} disabled={!af.kecamatan}>
                      <SelectTrigger><SelectValue placeholder={af.kecamatan ? 'Pilih kelurahan/desa' : 'Pilih kecamatan dulu'} /></SelectTrigger>
                      <SelectContent>{kelurahanOf(af.kota, af.kecamatan).map(k => <SelectItem key={k} value={k}>{k}</SelectItem>)}</SelectContent>
                    </Select>
                  </div>
                  <div><Label>Alamat Lengkap</Label><Textarea value={af.alamat} onChange={e => setAf({ ...af, alamat: e.target.value })} placeholder="Nama jalan, nomor rumah, RT/RW" required /></div>
                </>)}
                <Button type="submit" className="w-full bg-teal-600 hover:bg-teal-700" disabled={loading}>{loading ? 'Memproses...' : (authMode === 'login' ? 'Masuk' : 'Daftar')}</Button>
                {loading && <p className="text-xs text-slate-500 text-center">Mohon tunggu, permintaan pertama bisa memerlukan 10-15 detik...</p>}
              </form>
              {authMode === 'login' && <button onClick={() => { setScreen('forgot'); setFUser(af.username) }} className="mt-3 text-sm text-teal-600 hover:underline w-full text-center">Lupa password?</button>}
            </CardContent>
          </>)}

          {screen === 'forgot' && (<>
            <CardHeader><CardTitle className="text-2xl flex items-center gap-2"><KeyRound className="h-6 w-6 text-teal-600" /> Lupa Password</CardTitle><CardDescription>Masukkan username akun Anda untuk mendapatkan tautan reset.</CardDescription></CardHeader>
            <CardContent>
              <form onSubmit={sendForgot} className="space-y-4">
                <div><Label>Username</Label><Input value={fUser} onChange={e => setFUser(e.target.value)} placeholder="username_anda" required /></div>
                <Button type="submit" className="w-full bg-teal-600 hover:bg-teal-700" disabled={busy}>{busy ? 'Memproses...' : 'Kirim Tautan Reset'}</Button>
              </form>
              {demoToken && (
                <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm">
                  <div className="font-semibold text-amber-800 flex items-center gap-1"><AlertTriangle className="h-4 w-4" /> Mode Demo (email disimulasikan)</div>
                  <p className="text-amber-700 mt-1">Pada sistem nyata, tautan ini dikirim ke email. Untuk demo, gunakan kode berikut:</p>
                  <code className="block mt-2 break-all bg-white border rounded px-2 py-1 text-xs">{demoToken}</code>
                  <Button className="w-full mt-3 bg-amber-600 hover:bg-amber-700" onClick={() => setScreen('reset')}>Lanjut Reset Password</Button>
                </div>
              )}
              <button onClick={() => setScreen('auth')} className="mt-3 text-sm text-slate-500 hover:underline w-full text-center">Kembali ke Masuk</button>
            </CardContent>
          </>)}

          {screen === 'reset' && (<>
            <CardHeader><CardTitle className="text-2xl flex items-center gap-2"><KeyRound className="h-6 w-6 text-teal-600" /> Reset Password</CardTitle><CardDescription>Masukkan kode token dan password baru Anda.</CardDescription></CardHeader>
            <CardContent>
              <form onSubmit={doReset} className="space-y-4">
                <div><Label>Kode Token</Label><Input value={rToken} onChange={e => setRToken(e.target.value)} required /></div>
                <div><Label>Password Baru</Label><Input type="password" value={rPass} onChange={e => setRPass(e.target.value)} placeholder="Min. 4 karakter" required /></div>
                <Button type="submit" className="w-full bg-teal-600 hover:bg-teal-700" disabled={busy}>{busy ? 'Memproses...' : 'Simpan Password Baru'}</Button>
              </form>
              <button onClick={() => setScreen('auth')} className="mt-3 text-sm text-slate-500 hover:underline w-full text-center">Kembali ke Masuk</button>
            </CardContent>
          </>)}
        </Card>
      </div>
    </div>
  )
}
function Feature({ icon, title, desc }) {
  return <div className="flex items-center gap-3"><div className="bg-white/20 rounded-lg p-2">{icon}</div><div><div className="font-semibold">{title}</div><div className="text-sm text-teal-50">{desc}</div></div></div>
}

function Dashboard({ user, members, openAddMember, openEditMember, deleteMember, startAssessment, openHistory }) {
  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div><h2 className="text-2xl font-bold text-slate-800">Selamat datang, {user.name}</h2><p className="text-slate-500">Kelola profil keluarga dan lakukan asesmen kesehatan mental.</p></div>
        <Button onClick={openAddMember} className="bg-teal-600 hover:bg-teal-700"><Plus className="h-4 w-4 mr-1" /> Tambah Anggota</Button>
      </div>
      {members.length === 0 ? (
        <Card className="border-dashed"><CardContent className="flex flex-col items-center justify-center py-16 text-center"><Users className="h-12 w-12 text-slate-300 mb-3" /><h3 className="font-semibold text-slate-700">Belum ada anggota keluarga</h3><p className="text-slate-500 text-sm mb-4">Tambahkan anggota keluarga untuk memulai asesmen.</p><Button onClick={openAddMember} className="bg-teal-600 hover:bg-teal-700"><Plus className="h-4 w-4 mr-1" /> Tambah Anggota</Button></CardContent></Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {members.map(m => (
            <Card key={m.id} className="overflow-hidden hover:shadow-md transition-shadow">
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div className="h-11 w-11 rounded-full bg-teal-100 text-teal-700 flex items-center justify-center font-bold">{m.fullName.charAt(0).toUpperCase()}</div>
                    <div><CardTitle className="text-base">{m.fullName}</CardTitle><CardDescription>{m.relationship} • {m.gender}</CardDescription></div>
                  </div>
                  <div className="flex gap-1"><button onClick={() => openEditMember(m)} className="text-slate-400 hover:text-teal-600 p-1"><Pencil className="h-4 w-4" /></button><button onClick={() => deleteMember(m)} className="text-slate-400 hover:text-red-600 p-1"><Trash2 className="h-4 w-4" /></button></div>
                </div>
              </CardHeader>
              <CardContent className="pb-3">
                <div className="flex items-center gap-2 text-sm text-slate-600 mb-2">{ageIcon(m.age)}<span className="font-medium">{m.age} tahun</span></div>
                {m.age < 4 ? (<Badge variant="outline" className="text-slate-500">Asesmen tersedia usia 4+ tahun</Badge>) : (
                  <div className="flex flex-wrap gap-1">{m.instruments.map(i => <Badge key={i.code} variant="outline" className="bg-cyan-50 text-cyan-700 border-cyan-200">{i.name.split(' ')[0].replace('-', '')}</Badge>)}</div>
                )}
              </CardContent>
              <CardFooter className="gap-2">
                <Button size="sm" className="flex-1 bg-teal-600 hover:bg-teal-700" disabled={m.age < 4} onClick={() => startAssessment(m)}><ClipboardList className="h-4 w-4 mr-1" /> Asesmen</Button>
                <Button size="sm" variant="outline" onClick={() => openHistory(m)}><TrendingUp className="h-4 w-4 mr-1" /> Riwayat</Button>
              </CardFooter>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}

function SelectInstrument({ activeMember, loadQuestionnaire, setView }) {
  return (
    <div className="max-w-2xl mx-auto">
      <Button variant="ghost" size="sm" onClick={() => setView('dashboard')} className="mb-4"><ArrowLeft className="h-4 w-4 mr-1" /> Kembali</Button>
      <h2 className="text-xl font-bold text-slate-800">Pilih Instrumen Asesmen</h2>
      <p className="text-slate-500 mb-6">Untuk {activeMember.fullName} ({activeMember.age} tahun). Silakan pilih kuesioner.</p>
      <div className="grid gap-4">
        {activeMember.instruments.map(i => (
          <Card key={i.code} className="cursor-pointer hover:shadow-md hover:border-teal-400 transition-all" onClick={() => loadQuestionnaire(activeMember, i.code)}>
            <CardContent className="flex items-center gap-4 py-5">
              <div className="bg-teal-100 text-teal-700 rounded-lg p-3">{i.code === 'phq9' ? <HeartPulse className="h-6 w-6" /> : <Activity className="h-6 w-6" />}</div>
              <div className="flex-1"><div className="font-semibold text-slate-800">{i.name}</div><div className="text-sm text-slate-500">{i.code === 'phq9' ? '9 pernyataan • Skrining tingkat keparahan depresi' : '12 pernyataan • Kesehatan mental umum & distres psikologis'}</div></div>
              <ArrowLeft className="h-5 w-5 text-slate-300 rotate-180" />
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}

function Assessment({ questionnaire, activeMember, answers, setAnswers, answeredCount, totalItems, progressPct, submitAssessment, setView, loading }) {
  return (
    <div className="max-w-3xl mx-auto">
      <Button variant="ghost" size="sm" onClick={() => setView('dashboard')} className="mb-4"><ArrowLeft className="h-4 w-4 mr-1" /> Batal</Button>
      <Card className="mb-4 sticky top-2 z-10">
        <CardContent className="py-4">
          <div className="flex items-center justify-between mb-2"><div><div className="font-bold text-slate-800">{questionnaire.name}</div><div className="text-sm text-slate-500">{activeMember.fullName} • {activeMember.age} tahun</div></div><div className="text-sm font-semibold text-teal-600">{answeredCount}/{totalItems}</div></div>
          <Progress value={progressPct} className="h-2" />
          <p className="text-xs text-slate-500 mt-2">{questionnaire.instruction}</p>
        </CardContent>
      </Card>
      <div className="space-y-3">
        {questionnaire.items.map((item, idx) => (
          <Card key={item.id} className={answers[item.id] !== undefined ? 'border-teal-200 bg-teal-50/30' : ''}>
            <CardContent className="py-4">
              <div className="flex gap-3 mb-3"><span className="flex-shrink-0 h-6 w-6 rounded-full bg-slate-200 text-slate-600 text-xs font-bold flex items-center justify-center">{idx + 1}</span><p className="text-slate-800 font-medium">{item.text}</p></div>
              <RadioGroup value={answers[item.id]?.toString()} onValueChange={v => setAnswers({ ...answers, [item.id]: Number(v) })} className="grid gap-2 sm:grid-cols-2 pl-9">
                {questionnaire.options.map(opt => (
                  <label key={opt.value} htmlFor={`q${item.id}-${opt.value}`} className={`flex items-center gap-2 rounded-md border px-3 py-2 cursor-pointer text-sm transition-colors ${answers[item.id] === opt.value ? 'border-teal-500 bg-teal-100/50 text-teal-800' : 'border-slate-200 hover:bg-slate-50'}`}>
                    <RadioGroupItem value={opt.value.toString()} id={`q${item.id}-${opt.value}`} />
                    <span>{opt.label}</span>
                  </label>
                ))}
              </RadioGroup>
            </CardContent>
          </Card>
        ))}
      </div>
      <div className="sticky bottom-4 mt-6">
        <Button onClick={submitAssessment} disabled={loading} className="w-full h-12 text-base bg-teal-600 hover:bg-teal-700 shadow-lg">{loading ? 'Menghitung...' : `Lihat Hasil (${answeredCount}/${totalItems})`}</Button>
      </div>
    </div>
  )
}

function ResultView({ result, setView, printReport, openHistory }) {
  const r = result.result
  const lvl = catLevel(r.overallCategory)
  const banner = lvl === 'ok' ? 'from-emerald-500 to-teal-600' : lvl === 'warn' ? 'from-amber-500 to-orange-500' : 'from-red-500 to-rose-600'
  return (
    <div className="max-w-3xl mx-auto">
      <Button variant="ghost" size="sm" onClick={() => setView('dashboard')} className="mb-4"><ArrowLeft className="h-4 w-4 mr-1" /> Dashboard</Button>
      <div className={`rounded-xl bg-gradient-to-r ${banner} text-white p-6 mb-5 shadow`}>
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div><div className="text-sm opacity-90">{result.instrumentName}</div><h2 className="text-2xl font-bold">{result.memberName} • {result.memberAge} th</h2><div className="text-sm opacity-90 mt-1">{new Date(result.createdAt).toLocaleString('id-ID')}</div></div>
          <div className="text-right"><div className="text-sm opacity-90">Kategori Hasil</div><div className="text-2xl font-bold">{r.overallCategory}</div></div>
        </div>
      </div>

      {r.suicideRisk && (<Card className="mb-5 border-red-300 bg-red-50"><CardContent className="py-4 flex gap-3"><ShieldAlert className="h-6 w-6 text-red-600 flex-shrink-0" /><div><div className="font-bold text-red-700">Peringatan Risiko Tinggi</div><p className="text-sm text-red-600">Terdeteksi indikasi pikiran menyakiti diri (PHQ-9 item 9). Mohon segera hubungi kontak darurat. Hotline SEJIWA/Kemenkes: <b>119 ext 8</b>.</p></div></CardContent></Card>)}

      <Card className="mb-5">
        <CardHeader><CardTitle className="text-lg flex items-center gap-2"><FileText className="h-5 w-5 text-teal-600" /> Rincian Skor</CardTitle></CardHeader>
        <CardContent>
          {r.family === 'sdq' && (
            <Table>
              <TableHeader><TableRow><TableHead>Aspek</TableHead><TableHead className="text-center">Skor</TableHead><TableHead className="text-center">Kategori</TableHead></TableRow></TableHeader>
              <TableBody>
                {r.subDetail.map(s => (<TableRow key={s.key}><TableCell>{s.name}</TableCell><TableCell className="text-center font-medium">{s.score}</TableCell><TableCell className="text-center"><CatBadge cat={s.category} /></TableCell></TableRow>))}
                <TableRow className="bg-slate-50 font-semibold"><TableCell>Total Kesulitan (E+C+H+P)</TableCell><TableCell className="text-center">{r.totalDifficulties} / 40</TableCell><TableCell className="text-center"><CatBadge cat={r.totalCategory} /></TableCell></TableRow>
              </TableBody>
            </Table>
          )}
          {r.family === 'phq9' && (
            <div className="space-y-3">
              <ScoreRow label="Total Skor PHQ-9" value={`${r.total} / 27`} badge={r.severity} />
              <ScoreRow label="Item 9 (Pikiran melukai diri)" value={r.item9} badge={r.item9 > 0 ? 'Perlu Perhatian' : 'Aman'} />
            </div>
          )}
          {r.family === 'ghq12' && (
            <div className="space-y-3">
              <ScoreRow label="Total Skor GHQ-12" value={`${r.total} / 36`} badge={r.overallCategory} />
              <ScoreRow label="Distres Psikologis" value={`${r.distress} / 18`} />
              <ScoreRow label="Disfungsi Sosial" value={`${r.dysfunction} / 18`} />
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="mb-5">
        <CardHeader><CardTitle className="text-lg flex items-center gap-2"><Heart className="h-5 w-5 text-teal-600" /> Rekomendasi</CardTitle></CardHeader>
        <CardContent><ul className="space-y-2">{r.recommendations.map((rec, i) => (<li key={i} className="flex gap-2 text-slate-700"><span className="text-teal-500 mt-1">•</span><span className="text-sm">{rec}</span></li>))}</ul>
          <p className="text-xs text-slate-400 mt-4">Hasil ini adalah skrining awal, bukan diagnosis klinis. Konsultasikan dengan tenaga profesional untuk kepastian.</p>
        </CardContent>
      </Card>

      <div className="flex gap-2 flex-wrap">
        <Button onClick={printReport} className="bg-teal-600 hover:bg-teal-700"><FileText className="h-4 w-4 mr-1" /> Unduh PDF</Button>
        <Button variant="outline" onClick={() => openHistory({ id: result.memberId, fullName: result.memberName, age: result.memberAge })}><TrendingUp className="h-4 w-4 mr-1" /> Lihat Riwayat</Button>
        <Button variant="outline" onClick={() => setView('dashboard')}>Selesai</Button>
      </div>
    </div>
  )
}
function ScoreRow({ label, value, badge }) {
  return <div className="flex items-center justify-between border-b pb-2"><span className="text-slate-600">{label}</span><div className="flex items-center gap-3"><span className="font-semibold text-slate-800">{value}</span>{badge && <CatBadge cat={badge} />}</div></div>
}

function HistoryView({ activeMember, history, setView, viewResult, startAssessment }) {
  const chartData = useMemo(() => [...history].reverse().map(h => ({ date: new Date(h.createdAt).toLocaleDateString('id-ID', { day: '2-digit', month: 'short' }), skor: h.result.trendScore })), [history])
  return (
    <div className="max-w-4xl mx-auto">
      <Button variant="ghost" size="sm" onClick={() => setView('dashboard')} className="mb-4"><ArrowLeft className="h-4 w-4 mr-1" /> Dashboard</Button>
      <div className="flex items-center justify-between mb-6 flex-wrap gap-3">
        <div><h2 className="text-2xl font-bold text-slate-800">Riwayat Asesmen</h2><p className="text-slate-500">{activeMember.fullName} • {activeMember.age} tahun</p></div>
        {activeMember.instruments && <Button className="bg-teal-600 hover:bg-teal-700" onClick={() => startAssessment(activeMember)}><Plus className="h-4 w-4 mr-1" /> Asesmen Baru</Button>}
      </div>
      {history.length === 0 ? (
        <Card className="border-dashed"><CardContent className="py-16 text-center text-slate-500"><ClipboardList className="h-10 w-10 mx-auto mb-2 text-slate-300" />Belum ada riwayat asesmen.</CardContent></Card>
      ) : (
        <>
          {chartData.length >= 2 && (
            <Card className="mb-5"><CardHeader><CardTitle className="text-lg flex items-center gap-2"><TrendingUp className="h-5 w-5 text-teal-600" /> Grafik Tren Skor</CardTitle></CardHeader>
              <CardContent><div style={{ width: '100%', height: 260 }}><ResponsiveContainer><LineChart data={chartData}><CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" /><XAxis dataKey="date" fontSize={12} /><YAxis fontSize={12} /><Tooltip /><Line type="monotone" dataKey="skor" stroke="#0d9488" strokeWidth={2} dot={{ r: 4 }} /></LineChart></ResponsiveContainer></div></CardContent>
            </Card>
          )}
          <Card>
            <CardHeader><CardTitle className="text-lg">Daftar Asesmen</CardTitle></CardHeader>
            <CardContent>
              <Table>
                <TableHeader><TableRow><TableHead>Tanggal</TableHead><TableHead>Instrumen</TableHead><TableHead className="text-center">Skor</TableHead><TableHead className="text-center">Kategori</TableHead><TableHead></TableHead></TableRow></TableHeader>
                <TableBody>
                  {history.map(h => (
                    <TableRow key={h.id}>
                      <TableCell className="text-sm">{new Date(h.createdAt).toLocaleDateString('id-ID')}</TableCell>
                      <TableCell className="text-sm">{h.instrumentName}{h.result.redFlag && <AlertTriangle className="inline h-4 w-4 text-red-500 ml-1" />}</TableCell>
                      <TableCell className="text-center font-medium">{h.result.trendScore}</TableCell>
                      <TableCell className="text-center"><CatBadge cat={h.result.overallCategory} /></TableCell>
                      <TableCell className="text-right"><Button size="sm" variant="outline" onClick={() => viewResult(h.id)}>Lihat</Button></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  )
}

function MemberDialog({ memberDialog, setMemberDialog, mf, setMf, saveMember, editingMember }) {
  return (
    <Dialog open={memberDialog} onOpenChange={setMemberDialog}>
      <DialogContent>
        <DialogHeader><DialogTitle>{editingMember ? 'Ubah Profil' : 'Tambah Anggota Keluarga'}</DialogTitle><DialogDescription>Usia akan dihitung otomatis dari tanggal lahir untuk menentukan kuesioner.</DialogDescription></DialogHeader>
        <form onSubmit={saveMember} className="space-y-4">
          <div><Label>Nama Lengkap</Label><Input value={mf.fullName} onChange={e => setMf({ ...mf, fullName: e.target.value })} required /></div>
          <div className="grid grid-cols-2 gap-3">
            <div><Label>Jenis Kelamin</Label>
              <Select value={mf.gender} onValueChange={v => setMf({ ...mf, gender: v })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="Laki-laki">Laki-laki</SelectItem><SelectItem value="Perempuan">Perempuan</SelectItem></SelectContent></Select>
            </div>
            <div><Label>Tanggal Lahir</Label><Input type="date" value={mf.dob} onChange={e => setMf({ ...mf, dob: e.target.value })} required /></div>
          </div>
          <div><Label>Hubungan Keluarga</Label>
            <Select value={mf.relationship} onValueChange={v => setMf({ ...mf, relationship: v })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{REL_OPTS.map(o => <SelectItem key={o} value={o}>{o}</SelectItem>)}</SelectContent></Select>
          </div>
          <DialogFooter><Button type="submit" className="bg-teal-600 hover:bg-teal-700">{editingMember ? 'Simpan Perubahan' : 'Tambah'}</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function EmergencyDialog({ emergencyOpen, setEmergencyOpen, referrals }) {
  return (
    <AlertDialog open={emergencyOpen} onOpenChange={setEmergencyOpen}>
      <AlertDialogContent className="border-red-300">
        <AlertDialogHeader>
          <div className="mx-auto bg-red-100 rounded-full p-3 mb-2"><ShieldAlert className="h-8 w-8 text-red-600" /></div>
          <AlertDialogTitle className="text-center text-red-700">Anda Tidak Sendirian</AlertDialogTitle>
          <AlertDialogDescription className="text-center">Jawaban Anda menunjukkan Anda mungkin sedang mengalami masa yang sangat berat. Mohon segera hubungi salah satu kontak berikut. Bantuan tersedia.</AlertDialogDescription>
        </AlertDialogHeader>
        <div className="space-y-2">
          {referrals.map(r => (
            <div key={r.id} className="flex items-center gap-3 rounded-lg border border-red-100 bg-red-50 p-3">
              <Phone className="h-5 w-5 text-red-600 flex-shrink-0" />
              <div className="flex-1"><div className="font-semibold text-slate-800">{r.name}</div><div className="text-xs text-slate-500">{r.note}</div></div>
              <div className="font-bold text-red-700">{r.contact}</div>
            </div>
          ))}
        </div>
        <AlertDialogFooter><AlertDialogAction className="w-full bg-red-600 hover:bg-red-700">Saya Mengerti</AlertDialogAction></AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

function FeedbackDialog({ open, onClose, token }) {
  const [message, setMessage] = useState('')
  const [rating, setRating] = useState(0)
  const [category, setCategory] = useState('Umum')
  const [list, setList] = useState([])
  const [busy, setBusy] = useState(false)
  const load = () => api('/feedback', { token }).then(setList).catch(() => {})
  useEffect(() => { if (open) load() }, [open])
  async function submit(e) {
    e.preventDefault()
    if (!message.trim()) { toast.error('Pesan wajib diisi'); return }
    setBusy(true)
    try { await api('/feedback', { method: 'POST', token, body: { message, rating: rating || null, category } }); toast.success('Terima kasih atas feedback Anda'); setMessage(''); setRating(0); load() } catch (e) { toast.error(e.message) } finally { setBusy(false) }
  }
  return (
    <Dialog open={open} onOpenChange={o => !o && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader><DialogTitle className="flex items-center gap-2"><MessageSquare className="h-5 w-5 text-teal-600" /> Kirim Feedback</DialogTitle><DialogDescription>Masukan Anda membantu kami meningkatkan layanan.</DialogDescription></DialogHeader>
        <form onSubmit={submit} className="space-y-3">
          <div><Label>Kategori</Label><Select value={category} onValueChange={setCategory}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{['Umum', 'Saran Fitur', 'Laporan Bug', 'Keluhan', 'Pujian'].map(o => <SelectItem key={o} value={o}>{o}</SelectItem>)}</SelectContent></Select></div>
          <div><Label>Rating</Label><div className="flex gap-1 mt-1">{[1, 2, 3, 4, 5].map(n => <button type="button" key={n} onClick={() => setRating(n)}><Star className={`h-6 w-6 ${n <= rating ? 'fill-amber-400 text-amber-400' : 'text-slate-300'}`} /></button>)}</div></div>
          <div><Label>Pesan</Label><Textarea value={message} onChange={e => setMessage(e.target.value)} rows={3} placeholder="Tulis masukan Anda..." /></div>
          <Button type="submit" disabled={busy} className="w-full bg-teal-600 hover:bg-teal-700">{busy ? 'Mengirim...' : 'Kirim Feedback'}</Button>
        </form>
        {list.length > 0 && (<div className="mt-2 max-h-52 overflow-auto space-y-2 border-t pt-3">
          <div className="text-sm font-semibold text-slate-600">Riwayat Feedback Anda</div>
          {list.map(f => (<div key={f.id} className="rounded border p-2 text-sm">
            <div className="flex justify-between items-center"><span className="text-xs text-slate-400">{f.category} • {new Date(f.createdAt).toLocaleDateString('id-ID')}</span><Badge variant="outline" className="text-[10px]">{f.status}</Badge></div>
            <p className="text-slate-700">{f.message}</p>
            {f.reply && <div className="mt-1 rounded bg-teal-50 p-2 text-teal-800 text-xs"><b>Balasan Admin:</b> {f.reply}</div>}
          </div>))}
        </div>)}
      </DialogContent>
    </Dialog>
  )
}

// ==================== ADMIN PANEL ====================
const ROLE_LABEL = { super_admin: 'Super Admin', admin_kua: 'Admin Mediator KUA', admin_pa: 'Admin Mediator PA', admin_mudin: 'Admin Mediator Mudin' }
const SEV_CLS = { Kritis: 'bg-red-600 text-white', Tinggi: 'bg-red-100 text-red-700 border-red-200', Sedang: 'bg-amber-100 text-amber-700 border-amber-200' }
const STATUS_CLS = { New: 'bg-red-100 text-red-700', 'Under Review': 'bg-amber-100 text-amber-700', Referred: 'bg-blue-100 text-blue-700', Resolved: 'bg-emerald-100 text-emerald-700' }
const SUB_NAMES_CLIENT = { E: 'Emosional (E)', C: 'Perilaku (C)', H: 'Hiperaktivitas (H)', P: 'Teman Sebaya (P)' }

function AdminPanel({ user, token, logout }) {
  const [tab, setTab] = useState('dashboard')
  const aapi = (path, opts = {}) => api(path, { ...opts, token })
  const isSuper = user.role === 'super_admin'
  const scopeText = user.role === 'admin_kua' ? `Kecamatan ${user.scopeKecamatan || '-'}` : user.role === 'admin_pa' ? `Kota ${user.scopeKota || '-'}` : user.role === 'admin_mudin' ? `Kelurahan/Desa ${user.scopeKelurahan || '-'}` : null
  return (
    <div className="min-h-screen bg-slate-50">
      <Toaster position="top-center" richColors />
      <header className="bg-slate-900 text-white shadow-md">
        <div className="container flex items-center justify-between py-4">
          <div className="flex items-center gap-2">
            <div className="bg-teal-500/20 rounded-lg p-2"><ShieldCheck className="h-6 w-6 text-teal-400" /></div>
            <div><div className="font-bold text-lg leading-none">PHD Admin</div><div className="text-xs text-slate-300">Psychological Health Detector</div></div>
          </div>
          <div className="flex items-center gap-3">
            <div className="text-right hidden sm:block"><div className="text-sm font-medium">{user.name}</div><Badge className="bg-teal-500/20 text-teal-300 border-0 text-[10px]">{ROLE_LABEL[user.role] || user.role}</Badge></div>
            <Button variant="secondary" size="sm" onClick={logout}><LogOut className="h-4 w-4 mr-1" /> Keluar</Button>
          </div>
        </div>
      </header>
      <div className="container py-6">
        {scopeText && (
          <div className="mb-4 flex items-center gap-2 rounded-lg border border-teal-200 bg-teal-50 px-4 py-2.5 text-sm text-teal-800">
            <MapPin className="h-4 w-4 text-teal-600" />
            <span>Anda melihat data khusus wilayah tugas: <span className="font-semibold">{scopeText}</span></span>
          </div>
        )}
        <Tabs value={tab} onValueChange={setTab}>
          <TabsList className="mb-6 flex-wrap h-auto">
            <TabsTrigger value="dashboard"><LayoutDashboard className="h-4 w-4 mr-1" /> Dashboard</TabsTrigger>
            <TabsTrigger value="results" data-testid="tab-all-results"><ClipboardList className="h-4 w-4 mr-1" /> Semua Hasil Asesmen</TabsTrigger>
            <TabsTrigger value="alerts"><Bell className="h-4 w-4 mr-1" /> Red Flag Alerts</TabsTrigger>
            {isSuper && <TabsTrigger value="admins"><ShieldCheck className="h-4 w-4 mr-1" /> Manajemen Admin</TabsTrigger>}
            {isSuper && <TabsTrigger value="kuesioner"><ListChecks className="h-4 w-4 mr-1" /> Master Kuesioner</TabsTrigger>}
            {isSuper && <TabsTrigger value="usia"><Settings className="h-4 w-4 mr-1" /> Aturan Usia</TabsTrigger>}
            {isSuper && <TabsTrigger value="users"><UserCog className="h-4 w-4 mr-1" /> Manajemen User</TabsTrigger>}
            {isSuper && <TabsTrigger value="rujukan"><BookUser className="h-4 w-4 mr-1" /> Rujukan</TabsTrigger>}
            {isSuper && <TabsTrigger value="artikel"><FileText className="h-4 w-4 mr-1" /> Artikel</TabsTrigger>}
            {isSuper && <TabsTrigger value="feedback"><MessageSquare className="h-4 w-4 mr-1" /> Feedback</TabsTrigger>}
            {isSuper && <TabsTrigger value="log"><ScrollText className="h-4 w-4 mr-1" /> Audit Log</TabsTrigger>}
          </TabsList>
          <TabsContent value="dashboard"><AdminDashboard aapi={aapi} isSuper={isSuper} /></TabsContent>
          <TabsContent value="results"><AdminResults aapi={aapi} isSuper={isSuper} me={user} /></TabsContent>
          <TabsContent value="alerts"><AdminAlerts aapi={aapi} isSuper={isSuper} /></TabsContent>
          {isSuper && <TabsContent value="admins"><AdminAdmins aapi={aapi} /></TabsContent>}
          {isSuper && <TabsContent value="kuesioner"><AdminInstruments aapi={aapi} /></TabsContent>}
          {isSuper && <TabsContent value="usia"><AdminAgeRules aapi={aapi} /></TabsContent>}
          {isSuper && <TabsContent value="users"><AdminUsers aapi={aapi} /></TabsContent>}
          {isSuper && <TabsContent value="rujukan"><AdminReferrals aapi={aapi} /></TabsContent>}
          {isSuper && <TabsContent value="artikel"><AdminArticles aapi={aapi} /></TabsContent>}
          {isSuper && <TabsContent value="feedback"><AdminFeedback aapi={aapi} /></TabsContent>}
          {isSuper && <TabsContent value="log"><AdminLogs aapi={aapi} /></TabsContent>}
        </Tabs>
      </div>
    </div>
  )
}

function StatCard({ icon, label, value, cls }) {
  return <Card><CardContent className="py-5 flex items-center gap-4"><div className={`rounded-lg p-3 ${cls}`}>{icon}</div><div><div className="text-2xl font-bold text-slate-800">{value}</div><div className="text-sm text-slate-500">{label}</div></div></CardContent></Card>
}

function AdminDashboard({ aapi, isSuper }) {
  const [stats, setStats] = useState(null)
  const [range, setRange] = useState('daily')
  const [kotaFilter, setKotaFilter] = useState('all')
  const [kecFilter, setKecFilter] = useState('all')
  const [kelFilter, setKelFilter] = useState('all')
  const [compareBy, setCompareBy] = useState('kota')
  useEffect(() => {
    let active = true
    const qs = `range=${range}&kota=${encodeURIComponent(kotaFilter)}&kecamatan=${encodeURIComponent(kecFilter)}&kelurahan=${encodeURIComponent(kelFilter)}`
    const load = () => aapi(`/admin/stats?${qs}`).then(d => { if (active) { setStats(d); if (d?.regionComparison?.field) setCompareBy(d.regionComparison.field) } }).catch(() => {})
    load(); const t = setInterval(load, 15000)
    return () => { active = false; clearInterval(t) }
  }, [range, kotaFilter, kecFilter, kelFilter])
  if (!stats) return <div className="text-slate-500">Memuat statistik...</div>
  const distData = [
    { name: 'Normal', value: stats.distribution.Normal, fill: '#10b981' },
    { name: 'Ambang', value: stats.distribution.Ambang, fill: '#f59e0b' },
    { name: 'Abnormal', value: stats.distribution.Abnormal, fill: '#ef4444' },
  ]
  const rc = stats.regionComparison || { field: null, byKota: [], byKecamatan: [], byKelurahan: [] }
  const compareData = (compareBy === 'kelurahan' ? rc.byKelurahan : compareBy === 'kecamatan' ? rc.byKecamatan : rc.byKota) || []
  const compareLabel = compareBy === 'kelurahan' ? 'per kelurahan/desa' : compareBy === 'kecamatan' ? 'per kecamatan' : 'per kota'
  const showCompare = !!rc.field
  return (
    <div className="space-y-6">
      {isSuper && (
        <Card className="border-teal-100">
          <CardContent className="py-4 flex flex-wrap items-center gap-3">
            <span className="text-sm font-medium text-slate-600 flex items-center gap-1"><MapPin className="h-4 w-4 text-teal-600" /> Filter Wilayah:</span>
            <Select value={kotaFilter} onValueChange={v => { setKotaFilter(v); setKecFilter('all'); setKelFilter('all') }}>
              <SelectTrigger className="w-48 h-9"><SelectValue placeholder="Semua Kota" /></SelectTrigger>
              <SelectContent><SelectItem value="all">Semua Kota / Kabupaten</SelectItem>{(stats.filters?.kotaList || []).map(k => <SelectItem key={k} value={k}>{k}</SelectItem>)}</SelectContent>
            </Select>
            <Select value={kecFilter} onValueChange={v => { setKecFilter(v); setKelFilter('all') }} disabled={kotaFilter === 'all'}>
              <SelectTrigger className="w-48 h-9"><SelectValue placeholder="Semua Kecamatan" /></SelectTrigger>
              <SelectContent><SelectItem value="all">Semua Kecamatan</SelectItem>{(stats.filters?.kecamatanList || []).map(k => <SelectItem key={k} value={k}>{k}</SelectItem>)}</SelectContent>
            </Select>
            <Select value={kelFilter} onValueChange={setKelFilter} disabled={kecFilter === 'all'}>
              <SelectTrigger className="w-48 h-9"><SelectValue placeholder="Semua Kelurahan/Desa" /></SelectTrigger>
              <SelectContent><SelectItem value="all">Semua Kelurahan/Desa</SelectItem>{(stats.filters?.kelurahanList || []).map(k => <SelectItem key={k} value={k}>{k}</SelectItem>)}</SelectContent>
            </Select>
            {(kotaFilter !== 'all' || kecFilter !== 'all' || kelFilter !== 'all') && <Button variant="ghost" size="sm" onClick={() => { setKotaFilter('all'); setKecFilter('all'); setKelFilter('all') }}>Reset</Button>}
          </CardContent>
        </Card>
      )}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard icon={<ClipboardList className="h-6 w-6 text-teal-600" />} label="Total Asesmen" value={stats.total} cls="bg-teal-100" />
        <StatCard icon={<ShieldAlert className="h-6 w-6 text-red-600" />} label="Alert Baru (belum ditangani)" value={stats.newAlerts} cls="bg-red-100" />
        <StatCard icon={<Users className="h-6 w-6 text-blue-600" />} label="User Terdaftar" value={stats.totalUsers} cls="bg-blue-100" />
        <StatCard icon={<Heart className="h-6 w-6 text-cyan-600" />} label="Anggota Keluarga" value={stats.totalMembers} cls="bg-cyan-100" />
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <Card><CardHeader><div className="flex items-center justify-between gap-2"><CardTitle className="text-base flex items-center gap-2"><TrendingUp className="h-5 w-5 text-teal-600" /> Tren Asesmen</CardTitle><Select value={range} onValueChange={setRange}><SelectTrigger className="w-32 h-8 text-xs"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="daily">Harian (14 hari)</SelectItem><SelectItem value="weekly">Mingguan (8 mgg)</SelectItem><SelectItem value="monthly">Bulanan (6 bln)</SelectItem></SelectContent></Select></div></CardHeader>
          <CardContent><div style={{ width: '100%', height: 240 }}><ResponsiveContainer><LineChart data={stats.trend}><CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" /><XAxis dataKey="date" fontSize={11} /><YAxis fontSize={11} allowDecimals={false} /><Tooltip /><Line type="monotone" dataKey="count" stroke="#0d9488" strokeWidth={2} dot={{ r: 3 }} /></LineChart></ResponsiveContainer></div></CardContent>
        </Card>
        <Card><CardHeader><CardTitle className="text-base flex items-center gap-2"><Activity className="h-5 w-5 text-teal-600" /> Distribusi Kategori Hasil</CardTitle></CardHeader>
          <CardContent><div style={{ width: '100%', height: 240 }}><ResponsiveContainer><BarChart data={distData}><CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" /><XAxis dataKey="name" fontSize={11} /><YAxis fontSize={11} allowDecimals={false} /><Tooltip /><Bar dataKey="value" radius={[6, 6, 0, 0]}>{distData.map((e, i) => <Cell key={i} fill={e.fill} />)}</Bar></BarChart></ResponsiveContainer></div></CardContent>
        </Card>
      </div>
      {showCompare && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <CardTitle className="text-base flex items-center gap-2"><BarChart3 className="h-5 w-5 text-teal-600" /> Perbandingan Antar Wilayah</CardTitle>
              {isSuper && (
                <Select value={compareBy} onValueChange={setCompareBy}>
                  <SelectTrigger className="w-44 h-8 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent><SelectItem value="kota">Antar Kota</SelectItem><SelectItem value="kecamatan">Antar Kecamatan</SelectItem><SelectItem value="kelurahan">Antar Kelurahan/Desa</SelectItem></SelectContent>
                </Select>
              )}
            </div>
            <CardDescription>Komposisi kategori hasil asesmen ({compareLabel}). Ditampilkan maksimal 10 wilayah dengan asesmen terbanyak.</CardDescription>
          </CardHeader>
          <CardContent>
            {compareData.length === 0 ? <div className="text-sm text-slate-400 py-8 text-center">Belum ada data wilayah.</div> : (
              <div style={{ width: '100%', height: Math.max(240, Math.min(compareData.length, 10) * 42) }}>
                <ResponsiveContainer>
                  <BarChart data={compareData.slice(0, 10)} layout="vertical" margin={{ left: 20 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis type="number" fontSize={11} allowDecimals={false} />
                    <YAxis type="category" dataKey="name" fontSize={11} width={120} />
                    <Tooltip />
                    <Bar dataKey="Normal" stackId="a" fill="#10b981" />
                    <Bar dataKey="Ambang" stackId="a" fill="#f59e0b" />
                    <Bar dataKey="Abnormal" stackId="a" fill="#ef4444" radius={[0, 6, 6, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>
      )}
      <Card><CardHeader><CardTitle className="text-base">Status Penanganan Alert</CardTitle></CardHeader>
        <CardContent className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {Object.entries(stats.alertStatus).map(([k, v]) => (<div key={k} className={`rounded-lg p-3 text-center ${STATUS_CLS[k]}`}><div className="text-2xl font-bold">{v}</div><div className="text-xs">{k}</div></div>))}
        </CardContent>
      </Card>
    </div>
  )
}

// ================= ADMIN: ALL ASSESSMENT RESULTS =================
const LEVEL_CHIP = { Normal: 'border-emerald-200 bg-emerald-50 text-emerald-700', Ambang: 'border-amber-200 bg-amber-50 text-amber-700', Abnormal: 'border-red-200 bg-red-50 text-red-700' }
function relText(rel) {
  if (!rel) return 'Hubungan tidak tercatat'
  if (rel === 'Diri Sendiri') return 'Pemegang akun sendiri'
  return `${rel} dari pemegang akun`
}
function RelBadge({ rel }) {
  const self = rel === 'Diri Sendiri'
  return <span data-testid="relationship-badge" className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${self ? 'border-teal-200 bg-teal-50 text-teal-700' : 'border-violet-200 bg-violet-50 text-violet-700'}`}>{self ? <User className="h-3 w-3" /> : <Users className="h-3 w-3" />}{rel || '-'}</span>
}
function fmtDate(d) { return d ? new Date(d).toLocaleString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '-' }
function Pager({ page, pages, total, unit, onPage }) {
  return (
    <div className="flex items-center justify-between gap-3 px-4 py-3 border-t text-sm text-slate-500 flex-wrap">
      <span data-testid="pager-info">Halaman {page} dari {pages} • {total} {unit}</span>
      <div className="flex gap-2">
        <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => onPage(page - 1)} data-testid="pager-prev"><ChevronLeft className="h-4 w-4" /> Sebelumnya</Button>
        <Button size="sm" variant="outline" disabled={page >= pages} onClick={() => onPage(page + 1)} data-testid="pager-next">Berikutnya <ChevronRight className="h-4 w-4" /></Button>
      </div>
    </div>
  )
}

function AdminResults({ aapi, isSuper, me }) {
  const [mode, setMode] = useState('list')
  const [reportOpen, setReportOpen] = useState(false)
  const [qInput, setQInput] = useState('')
  const [q, setQ] = useState('')
  const [level, setLevel] = useState('all')
  const [instrument, setInstrument] = useState('all')
  const [redFlag, setRedFlag] = useState('all')
  const [kota, setKota] = useState('all')
  const [kec, setKec] = useState('all')
  const [kel, setKel] = useState('all')
  const [page, setPage] = useState(1)
  const [data, setData] = useState(null)
  const [meta, setMeta] = useState(null)
  const [loading, setLoading] = useState(false)
  const [detail, setDetail] = useState(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const reqId = useRef(0)

  useEffect(() => { const t = setTimeout(() => { setQ(qInput.trim()); setPage(1) }, 400); return () => clearTimeout(t) }, [qInput])

  const baseQs = `level=${level}&instrument=${encodeURIComponent(instrument)}&redFlag=${redFlag}&q=${encodeURIComponent(q)}&kota=${encodeURIComponent(kota)}&kecamatan=${encodeURIComponent(kec)}&kelurahan=${encodeURIComponent(kel)}`
  async function load() {
    const my = ++reqId.current
    setLoading(true)
    try {
      if (mode === 'list') {
        const d = await aapi(`/admin/assessments?${baseQs}&page=${page}&limit=20`)
        if (my !== reqId.current) return
        setData(d); setMeta({ summary: d.summary, filters: d.filters, instruments: d.instruments })
      } else {
        const [acc, m] = await Promise.all([aapi(`/admin/assessment-accounts?${baseQs}&page=${page}&limit=10`), aapi(`/admin/assessments?${baseQs}&page=1&limit=1`)])
        if (my !== reqId.current) return
        setData(acc); setMeta({ summary: m.summary, filters: m.filters, instruments: m.instruments })
      }
    } catch (e) { toast.error(e.message) } finally { if (my === reqId.current) setLoading(false) }
  }
  useEffect(() => { load() }, [mode, baseQs, page])

  async function openDetail(id) {
    setDetailLoading(true)
    try { const d = await aapi(`/admin/assessments/${id}`); setDetail(d) } catch (e) { toast.error(e.message) } finally { setDetailLoading(false) }
  }
  function changeFilter(setter) { return v => { setter(v); setPage(1) } }
  function resetFilters() { setQInput(''); setQ(''); setLevel('all'); setInstrument('all'); setRedFlag('all'); setKota('all'); setKec('all'); setKel('all'); setPage(1) }
  const hasFilter = q || level !== 'all' || instrument !== 'all' || redFlag !== 'all' || kota !== 'all' || kec !== 'all' || kel !== 'all'
  const s = meta?.summary || { total: 0, Normal: 0, Ambang: 0, Abnormal: 0, redFlag: 0 }
  const items = data?.items || []

  const chips = [
    { key: 'all', label: 'Semua Hasil', value: s.total, cls: 'border-slate-200 bg-white text-slate-700', active: level === 'all' && redFlag === 'all', onClick: () => { setLevel('all'); setRedFlag('all'); setPage(1) } },
    { key: 'Normal', label: 'Normal', value: s.Normal, cls: LEVEL_CHIP.Normal, active: level === 'Normal', onClick: () => { setLevel('Normal'); setPage(1) } },
    { key: 'Ambang', label: 'Ambang / Ringan-Sedang', value: s.Ambang, cls: LEVEL_CHIP.Ambang, active: level === 'Ambang', onClick: () => { setLevel('Ambang'); setPage(1) } },
    { key: 'Abnormal', label: 'Abnormal / Berat', value: s.Abnormal, cls: LEVEL_CHIP.Abnormal, active: level === 'Abnormal', onClick: () => { setLevel('Abnormal'); setPage(1) } },
    { key: 'rf', label: 'Red Flag', value: s.redFlag, cls: 'border-red-300 bg-red-600 text-white', active: redFlag === 'yes', onClick: () => { setRedFlag(redFlag === 'yes' ? 'all' : 'yes'); setPage(1) } },
  ]

  return (
    <div className="space-y-4" data-testid="admin-all-results">
      <div className="flex items-start justify-between flex-wrap gap-3">
        <div>
          <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2"><ClipboardList className="h-5 w-5 text-teal-600" /> Seluruh Hasil Asesmen</h3>
          <p className="text-sm text-slate-500">Semua hasil asesmen (normal, ambang, abnormal & red flag) beserta hubungan orang yang diasesmen dengan pemegang akun.</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
        <Button onClick={() => setReportOpen(true)} className="bg-teal-600 hover:bg-teal-700" data-testid="open-report-btn"><Download className="h-4 w-4 mr-1.5" /> Unduh Laporan</Button>
        <div className="inline-flex rounded-lg border bg-white p-1 shadow-sm">
          <button data-testid="mode-list" onClick={() => { setMode('list'); setPage(1); setData(null) }} className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition ${mode === 'list' ? 'bg-teal-600 text-white shadow' : 'text-slate-600 hover:bg-slate-100'}`}><List className="h-4 w-4" /> Per Asesmen</button>
          <button data-testid="mode-accounts" onClick={() => { setMode('accounts'); setPage(1); setData(null) }} className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition ${mode === 'accounts' ? 'bg-teal-600 text-white shadow' : 'text-slate-600 hover:bg-slate-100'}`}><Users className="h-4 w-4" /> Per Akun Keluarga</button>
        </div>
        </div>
      </div>

      <div className="grid gap-3 grid-cols-2 md:grid-cols-5">
        {chips.map(c => (
          <button key={c.key} data-testid={`summary-chip-${c.key}`} onClick={c.onClick} className={`rounded-xl border px-4 py-3 text-left transition hover:shadow-md ${c.cls} ${c.active ? 'ring-2 ring-teal-500 ring-offset-1' : ''}`}>
            <div className="text-2xl font-bold">{c.value}</div>
            <div className="text-xs font-medium opacity-90">{c.label}</div>
          </button>
        ))}
      </div>

      <Card>
        <CardContent className="py-4 flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <Input data-testid="results-search" value={qInput} onChange={e => setQInput(e.target.value)} placeholder="Cari nama yang diasesmen, nama / username pemegang akun..." className="pl-9 h-9" />
          </div>
          <Select value={instrument} onValueChange={changeFilter(setInstrument)}>
            <SelectTrigger className="w-52 h-9" data-testid="filter-instrument"><SelectValue placeholder="Semua Instrumen" /></SelectTrigger>
            <SelectContent><SelectItem value="all">Semua Instrumen</SelectItem>{(meta?.instruments || []).map(i => <SelectItem key={i.code} value={i.code}>{i.name}</SelectItem>)}</SelectContent>
          </Select>
          <Select value={level} onValueChange={changeFilter(setLevel)}>
            <SelectTrigger className="w-40 h-9" data-testid="filter-level"><SelectValue /></SelectTrigger>
            <SelectContent><SelectItem value="all">Semua Kategori</SelectItem><SelectItem value="Normal">Normal</SelectItem><SelectItem value="Ambang">Ambang</SelectItem><SelectItem value="Abnormal">Abnormal</SelectItem></SelectContent>
          </Select>
          <Select value={redFlag} onValueChange={changeFilter(setRedFlag)}>
            <SelectTrigger className="w-40 h-9" data-testid="filter-redflag"><SelectValue /></SelectTrigger>
            <SelectContent><SelectItem value="all">Red Flag: Semua</SelectItem><SelectItem value="yes">Hanya Red Flag</SelectItem><SelectItem value="no">Tanpa Red Flag</SelectItem></SelectContent>
          </Select>
          {isSuper && (<>
            <Select value={kota} onValueChange={v => { setKota(v); setKec('all'); setKel('all'); setPage(1) }}>
              <SelectTrigger className="w-44 h-9"><SelectValue placeholder="Semua Kota" /></SelectTrigger>
              <SelectContent><SelectItem value="all">Semua Kota / Kab.</SelectItem>{(meta?.filters?.kotaList || []).map(k => <SelectItem key={k} value={k}>{k}</SelectItem>)}</SelectContent>
            </Select>
            <Select value={kec} onValueChange={v => { setKec(v); setKel('all'); setPage(1) }} disabled={kota === 'all'}>
              <SelectTrigger className="w-40 h-9"><SelectValue placeholder="Semua Kecamatan" /></SelectTrigger>
              <SelectContent><SelectItem value="all">Semua Kecamatan</SelectItem>{(meta?.filters?.kecamatanList || []).map(k => <SelectItem key={k} value={k}>{k}</SelectItem>)}</SelectContent>
            </Select>
            <Select value={kel} onValueChange={changeFilter(setKel)} disabled={kec === 'all'}>
              <SelectTrigger className="w-44 h-9"><SelectValue placeholder="Semua Kelurahan/Desa" /></SelectTrigger>
              <SelectContent><SelectItem value="all">Semua Kelurahan/Desa</SelectItem>{(meta?.filters?.kelurahanList || []).map(k => <SelectItem key={k} value={k}>{k}</SelectItem>)}</SelectContent>
            </Select>
          </>)}
          {hasFilter && <Button variant="ghost" size="sm" onClick={resetFilters} data-testid="filter-reset">Reset</Button>}
          <Button variant="outline" size="sm" onClick={load} title="Muat ulang"><RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /></Button>
        </CardContent>
      </Card>

      {mode === 'list' ? (
        <Card><CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table data-testid="results-table">
              <TableHeader><TableRow>
                <TableHead>Waktu</TableHead><TableHead>Orang yang Diasesmen</TableHead><TableHead>Hubungan</TableHead><TableHead>Pemegang Akun</TableHead><TableHead>Wilayah</TableHead><TableHead>Instrumen</TableHead><TableHead className="text-center">Skor</TableHead><TableHead className="text-center">Kategori</TableHead><TableHead className="text-center">Red Flag</TableHead><TableHead></TableHead>
              </TableRow></TableHeader>
              <TableBody>
                {!data ? (<TableRow><TableCell colSpan={10} className="text-center text-slate-400 py-10">Memuat data...</TableCell></TableRow>)
                  : items.length === 0 ? (<TableRow><TableCell colSpan={10} className="text-center text-slate-400 py-10">Belum ada hasil asesmen{hasFilter ? ' yang cocok dengan filter' : ''}.</TableCell></TableRow>)
                  : items.map(a => (
                    <TableRow key={a.id} data-testid="result-row" className={a.redFlag ? 'bg-red-50/30' : ''}>
                      <TableCell className="text-xs whitespace-nowrap text-slate-500">{fmtDate(a.createdAt)}</TableCell>
                      <TableCell><div className="text-sm font-medium text-slate-800">{a.memberName}</div><div className="text-xs text-slate-400">{a.memberAge} th • {a.memberGender || '-'}</div></TableCell>
                      <TableCell><RelBadge rel={a.relationship} /></TableCell>
                      <TableCell><div className="text-sm font-medium text-slate-700">{a.account?.name || '-'}</div><div className="text-xs text-slate-400">@{a.account?.username || '-'}</div></TableCell>
                      <TableCell className="text-sm">{a.kota || '-'}<div className="text-xs text-slate-400">{a.kecamatan || '-'}{a.kelurahan ? ` • ${a.kelurahan}` : ''}</div></TableCell>
                      <TableCell className="text-sm">{a.instrumentName}</TableCell>
                      <TableCell className="text-center text-sm font-semibold text-slate-700 whitespace-nowrap">{a.score ?? '-'}{a.scoreMax ? <span className="text-xs font-normal text-slate-400"> / {a.scoreMax}</span> : null}</TableCell>
                      <TableCell className="text-center"><CatBadge cat={a.overallCategory} /></TableCell>
                      <TableCell className="text-center">{a.redFlag ? (<div className="flex flex-col items-center gap-0.5"><span className="inline-flex items-center gap-1 rounded-full bg-red-600 text-white px-2 py-0.5 text-[10px] font-semibold"><AlertTriangle className="h-3 w-3" /> Ya</span>{a.alert?.status && <span className="text-[10px] text-slate-500">{a.alert.status}</span>}</div>) : <span className="text-xs text-slate-400">Tidak</span>}</TableCell>
                      <TableCell><Button size="sm" variant="outline" onClick={() => openDetail(a.id)} data-testid="result-detail-btn"><Eye className="h-4 w-4 mr-1" /> Detail</Button></TableCell>
                    </TableRow>
                  ))}
              </TableBody>
            </Table>
          </div>
          {data && data.total > 0 && <Pager page={data.page} pages={data.pages} total={data.total} unit="hasil" onPage={setPage} />}
        </CardContent></Card>
      ) : (
        <div className="space-y-4" data-testid="accounts-view">
          {!data ? <div className="text-slate-500 text-sm">Memuat data...</div>
            : items.length === 0 ? <Card><CardContent className="py-10 text-center text-slate-400">Belum ada akun dengan hasil asesmen{hasFilter ? ' yang cocok dengan filter' : ''}.</CardContent></Card>
            : items.map(acc => (
              <Card key={acc.account?.id} data-testid="account-card" className="overflow-hidden">
                <div className="bg-gradient-to-r from-slate-50 to-teal-50/60 border-b px-5 py-4 flex items-start justify-between gap-4 flex-wrap">
                  <div className="flex items-start gap-3">
                    <div className="rounded-full bg-teal-600 text-white h-11 w-11 flex items-center justify-center font-bold text-lg shrink-0">{(acc.account?.name || acc.account?.username || '?').charAt(0).toUpperCase()}</div>
                    <div>
                      <div className="text-xs uppercase tracking-wide text-teal-700 font-semibold">Pemegang Akun</div>
                      <div className="font-semibold text-slate-800">{acc.account?.name || '-'} <span className="text-sm font-normal text-slate-400">@{acc.account?.username || '-'}</span>{acc.account?.status === 'suspended' && <Badge variant="destructive" className="ml-2 text-[10px]">Ditangguhkan</Badge>}</div>
                      <div className="text-xs text-slate-500 flex items-center gap-1 mt-0.5"><MapPin className="h-3 w-3" />{[acc.account?.alamat, acc.account?.kelurahan, acc.account?.kecamatan, acc.account?.kota].filter(Boolean).join(', ') || '-'}</div>
                    </div>
                  </div>
                  <div className="flex gap-4 text-center">
                    <div><div className="text-lg font-bold text-slate-800">{acc.memberCount}</div><div className="text-[11px] text-slate-500">Anggota</div></div>
                    <div><div className="text-lg font-bold text-slate-800">{acc.assessmentCount}</div><div className="text-[11px] text-slate-500">Asesmen</div></div>
                    <div><div className={`text-lg font-bold ${acc.redFlagCount ? 'text-red-600' : 'text-slate-800'}`}>{acc.redFlagCount}</div><div className="text-[11px] text-slate-500">Red Flag</div></div>
                    <div className="hidden sm:block text-left"><div className="text-xs font-medium text-slate-700">{fmtDate(acc.lastAssessmentAt)}</div><div className="text-[11px] text-slate-500">Asesmen terakhir</div></div>
                  </div>
                </div>
                <CardContent className="p-0">
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader><TableRow><TableHead>Anggota Keluarga</TableHead><TableHead>Hubungan dengan Pemegang Akun</TableHead><TableHead className="text-center">Jumlah Asesmen</TableHead><TableHead>Hasil Terakhir</TableHead><TableHead></TableHead></TableRow></TableHeader>
                      <TableBody>
                        {(acc.members || []).length === 0 ? (<TableRow><TableCell colSpan={5} className="text-center text-slate-400 py-6 text-sm">Data anggota sudah dihapus oleh pemegang akun.</TableCell></TableRow>) : acc.members.map(m => (
                          <TableRow key={m.id} data-testid="account-member-row">
                            <TableCell><div className="flex items-center gap-2"><div className="rounded-full bg-slate-100 p-1.5 text-slate-500">{ageIcon(m.age)}</div><div><div className="text-sm font-medium text-slate-800">{m.fullName}</div><div className="text-xs text-slate-400">{m.age} th • {m.gender}</div></div></div></TableCell>
                            <TableCell><div className="flex flex-col gap-1 items-start"><RelBadge rel={m.relationship} /><span className="text-[11px] text-slate-400">{relText(m.relationship)}</span></div></TableCell>
                            <TableCell className="text-center text-sm">{m.assessmentCount}{m.redFlagCount > 0 && <span className="ml-1 text-xs text-red-600 font-medium">({m.redFlagCount} red flag)</span>}</TableCell>
                            <TableCell>{m.latest ? (<div className="flex items-center gap-2 flex-wrap"><CatBadge cat={m.latest.overallCategory} /><span className="text-xs text-slate-500">{m.latest.instrumentName} • {fmtDate(m.latest.createdAt)}</span></div>) : <span className="text-xs text-slate-400">Belum pernah asesmen</span>}</TableCell>
                            <TableCell className="text-right">{m.latest && <Button size="sm" variant="outline" onClick={() => openDetail(m.latest.id)}><Eye className="h-4 w-4 mr-1" /> Detail</Button>}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </CardContent>
              </Card>
            ))}
          {data && data.total > 0 && <Card><Pager page={data.page} pages={data.pages} total={data.total} unit="akun" onPage={setPage} /></Card>}
        </div>
      )}

      <AssessmentDetailDialog detail={detail} loading={detailLoading} onClose={() => setDetail(null)} onOpen={openDetail} />
      <ReportDialog open={reportOpen} onClose={() => setReportOpen(false)} aapi={aapi} me={me} instruments={meta?.instruments || []} />
    </div>
  )
}

// ================= REPORT DOWNLOAD (Excel / PDF) =================
const PERIOD_PRESETS = [
  { v: 'all', l: 'Semua waktu' }, { v: 'today', l: 'Hari ini' }, { v: '7d', l: '7 hari terakhir' }, { v: '30d', l: '30 hari terakhir' },
  { v: 'month', l: 'Bulan ini' }, { v: 'lastMonth', l: 'Bulan lalu' }, { v: 'year', l: 'Tahun ini' }, { v: 'custom', l: 'Pilih tanggal sendiri' },
]
function rangeFor(preset, fromDate, toDate) {
  const now = new Date()
  const sod = d => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x }
  const eod = d => { const x = new Date(d); x.setHours(23, 59, 59, 999); return x }
  const daysAgo = n => { const x = new Date(now); x.setDate(x.getDate() - n); return x }
  switch (preset) {
    case 'today': return [sod(now), eod(now)]
    case '7d': return [sod(daysAgo(6)), eod(now)]
    case '30d': return [sod(daysAgo(29)), eod(now)]
    case 'month': return [new Date(now.getFullYear(), now.getMonth(), 1), eod(now)]
    case 'lastMonth': return [new Date(now.getFullYear(), now.getMonth() - 1, 1), eod(new Date(now.getFullYear(), now.getMonth(), 0))]
    case 'year': return [new Date(now.getFullYear(), 0, 1), eod(now)]
    case 'custom': return [fromDate ? sod(new Date(`${fromDate}T00:00:00`)) : null, toDate ? eod(new Date(`${toDate}T00:00:00`)) : null]
    default: return [null, null]
  }
}
function kotaOfKecamatan(kec) { return KOTA_LIST.find(k => kecamatanOf(k).includes(kec)) || null }

function ReportDialog({ open, onClose, aapi, me, instruments }) {
  const role = me?.role
  const fixedKota = role === 'admin_pa' ? me?.scopeKota : role === 'admin_kua' ? kotaOfKecamatan(me?.scopeKecamatan) : null
  const fixedKec = role === 'admin_kua' ? me?.scopeKecamatan : null
  const fixedKel = role === 'admin_mudin' ? me?.scopeKelurahan : null
  const [preset, setPreset] = useState('all')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [scopeMode, setScopeMode] = useState('all') // all | region | family
  const [kota, setKota] = useState('all')
  const [kec, setKec] = useState('all')
  const [kel, setKel] = useState('all')
  const [family, setFamily] = useState(null)
  const [famQuery, setFamQuery] = useState('')
  const [famResults, setFamResults] = useState([])
  const [famLoading, setFamLoading] = useState(false)
  const [instrument, setInstrument] = useState('all')
  const [level, setLevel] = useState('all')
  const [redFlag, setRedFlag] = useState('all')
  const [sections, setSections] = useState({ summary: true, list: true, aspects: true, answers: true })
  const [count, setCount] = useState(null)
  const [busy, setBusy] = useState(null)

  const effKota = fixedKota || (kota !== 'all' ? kota : null)
  const effKec = fixedKec || (kec !== 'all' ? kec : null)
  const kecOptions = fixedKec || fixedKel ? [] : kecamatanOf(effKota)
  const kelOptions = fixedKel ? [] : kelurahanOf(effKota, effKec)
  const [from, to] = rangeFor(preset, fromDate, toDate)
  const invalidRange = preset === 'custom' && from && to && from > to

  const params = new URLSearchParams()
  if (from) params.set('from', from.toISOString())
  if (to) params.set('to', to.toISOString())
  if (scopeMode === 'region') {
    if (!fixedKota && kota !== 'all') params.set('kota', kota)
    if (!fixedKec && !fixedKel && kec !== 'all') params.set('kecamatan', kec)
    if (!fixedKel && kel !== 'all') params.set('kelurahan', kel)
  }
  if (scopeMode === 'family' && family) params.set('userId', family.id)
  if (instrument !== 'all') params.set('instrument', instrument)
  if (level !== 'all') params.set('level', level)
  if (redFlag !== 'all') params.set('redFlag', redFlag)
  const qs = params.toString()
  const needFamily = scopeMode === 'family' && !family

  useEffect(() => {
    if (!open || needFamily || invalidRange) { setCount(null); return }
    let alive = true
    const t = setTimeout(async () => {
      try { const d = await aapi(`/admin/assessments?${qs}&limit=1`); if (alive) setCount(d.total) } catch { if (alive) setCount(null) }
    }, 300)
    return () => { alive = false; clearTimeout(t) }
  }, [open, qs, needFamily, invalidRange])

  useEffect(() => {
    if (!open || scopeMode !== 'family') return
    let alive = true
    setFamLoading(true)
    const t = setTimeout(async () => {
      try { const d = await aapi(`/admin/report/families?q=${encodeURIComponent(famQuery.trim())}`); if (alive) setFamResults(d.items || []) } catch (e) { if (alive) setFamResults([]) } finally { if (alive) setFamLoading(false) }
    }, 300)
    return () => { alive = false; clearTimeout(t) }
  }, [open, scopeMode, famQuery])

  const anySection = Object.values(sections).some(Boolean)
  async function download(kind) {
    if (!anySection) { toast.error('Pilih minimal satu isi laporan'); return }
    if (needFamily) { toast.error('Pilih keluarga terlebih dahulu'); return }
    if (invalidRange) { toast.error('Tanggal mulai harus sebelum tanggal akhir'); return }
    setBusy(kind)
    try {
      const report = await aapi(`/admin/report?${qs}${sections.answers ? '&includeAnswers=1' : ''}`)
      if (!report?.items?.length) { toast.error('Tidak ada hasil asesmen untuk filter ini'); return }
      const gen = await import('@/lib/report')
      if (kind === 'excel') await gen.downloadExcel(report, sections)
      else await gen.downloadPdf(report, sections)
      toast.success(`Laporan ${kind === 'excel' ? 'Excel' : 'PDF'} berhasil diunduh (${report.items.length} hasil)`)
      if (report.meta?.truncated) toast.warning(`Data dibatasi ${report.meta.maxRows} hasil terbaru. Persempit filter untuk laporan lengkap.`)
    } catch (e) { toast.error(e.message || 'Gagal membuat laporan') } finally { setBusy(null) }
  }
  const scopeFixedText = role === 'admin_pa' ? `Kota/Kab. ${me?.scopeKota}` : role === 'admin_kua' ? `Kecamatan ${me?.scopeKecamatan}` : role === 'admin_mudin' ? `Kelurahan/Desa ${me?.scopeKelurahan}` : null
  const sectionDefs = [
    { k: 'summary', l: 'Ringkasan jumlah per kategori', d: 'Total, per instrumen & per wilayah' },
    { k: 'list', l: 'Daftar setiap hasil asesmen', d: 'Nama, hubungan, pemegang akun, wilayah, skor, kategori' },
    { k: 'aspects', l: 'Rincian skor per aspek', d: 'Aspek SDQ, item 9 PHQ-9, distres & disfungsi GHQ-12' },
    { k: 'answers', l: 'Jawaban setiap butir kuesioner', d: 'Laporan menjadi lebih panjang' },
  ]

  return (
    <Dialog open={open} onOpenChange={o => !o && onClose()}>
      <DialogContent className="max-w-2xl max-h-[92vh] overflow-y-auto" data-testid="report-dialog">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><Download className="h-5 w-5 text-teal-600" /> Unduh Laporan Asesmen</DialogTitle>
          <DialogDescription>Pilih periode, cakupan wilayah atau keluarga, lalu unduh sebagai Excel atau PDF.{scopeFixedText ? ` Data dibatasi pada wilayah Anda: ${scopeFixedText}.` : ''}</DialogDescription>
        </DialogHeader>
        <div className="space-y-5">
          <div>
            <Label className="flex items-center gap-1.5 mb-2"><CalendarRange className="h-4 w-4 text-teal-600" /> Rentang Waktu</Label>
            <div className="flex flex-wrap gap-1.5">
              {PERIOD_PRESETS.map(p => (
                <button key={p.v} data-testid={`period-${p.v}`} onClick={() => setPreset(p.v)} className={`rounded-full border px-3 py-1 text-xs font-medium transition ${preset === p.v ? 'border-teal-600 bg-teal-600 text-white' : 'bg-white text-slate-600 hover:border-teal-300'}`}>{p.l}</button>
              ))}
            </div>
            {preset === 'custom' && (
              <div className="grid grid-cols-2 gap-3 mt-3">
                <div><Label className="text-xs text-slate-500">Dari tanggal</Label><Input type="date" value={fromDate} onChange={e => setFromDate(e.target.value)} data-testid="report-from" className="h-9" /></div>
                <div><Label className="text-xs text-slate-500">Sampai tanggal</Label><Input type="date" value={toDate} onChange={e => setToDate(e.target.value)} data-testid="report-to" className="h-9" /></div>
              </div>
            )}
            {invalidRange && <p className="text-xs text-red-600 mt-1">Tanggal mulai harus sebelum tanggal akhir.</p>}
          </div>

          <div>
            <Label className="flex items-center gap-1.5 mb-2"><MapPin className="h-4 w-4 text-teal-600" /> Cakupan Laporan</Label>
            <div className="grid grid-cols-3 gap-2">
              {[{ v: 'all', l: scopeFixedText ? 'Seluruh wilayah saya' : 'Semua data', i: Users }, { v: 'region', l: 'Per Wilayah', i: MapPin }, { v: 'family', l: 'Per Keluarga', i: Heart }].map(o => (
                <button key={o.v} data-testid={`scope-${o.v}`} onClick={() => setScopeMode(o.v)} className={`flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-sm font-medium transition ${scopeMode === o.v ? 'border-teal-600 bg-teal-50 text-teal-700 ring-1 ring-teal-600' : 'bg-white text-slate-600 hover:border-teal-300'}`}><o.i className="h-4 w-4" /> {o.l}</button>
              ))}
            </div>
            {scopeMode === 'region' && (
              <div className="grid sm:grid-cols-3 gap-2 mt-3">
                {fixedKota || fixedKel ? <div className="rounded-md border bg-slate-50 px-3 py-2 text-sm text-slate-600 truncate">{fixedKel ? `Kel./Desa ${fixedKel}` : fixedKota}</div> : (
                  <Select value={kota} onValueChange={v => { setKota(v); setKec('all'); setKel('all') }}>
                    <SelectTrigger className="h-9" data-testid="report-kota"><SelectValue /></SelectTrigger>
                    <SelectContent><SelectItem value="all">Semua Kota/Kab.</SelectItem>{KOTA_LIST.map(k => <SelectItem key={k} value={k}>{k}</SelectItem>)}</SelectContent>
                  </Select>
                )}
                {!fixedKel && (fixedKec ? <div className="rounded-md border bg-slate-50 px-3 py-2 text-sm text-slate-600 truncate">Kec. {fixedKec}</div> : (
                  <Select value={kec} onValueChange={v => { setKec(v); setKel('all') }} disabled={!effKota}>
                    <SelectTrigger className="h-9" data-testid="report-kecamatan"><SelectValue placeholder="Semua Kecamatan" /></SelectTrigger>
                    <SelectContent><SelectItem value="all">Semua Kecamatan</SelectItem>{kecOptions.map(k => <SelectItem key={k} value={k}>{k}</SelectItem>)}</SelectContent>
                  </Select>
                ))}
                {!fixedKel && (
                  <Select value={kel} onValueChange={setKel} disabled={!effKec}>
                    <SelectTrigger className="h-9" data-testid="report-kelurahan"><SelectValue placeholder="Semua Kelurahan/Desa" /></SelectTrigger>
                    <SelectContent><SelectItem value="all">Semua Kelurahan/Desa</SelectItem>{kelOptions.map(k => <SelectItem key={k} value={k}>{k}</SelectItem>)}</SelectContent>
                  </Select>
                )}
              </div>
            )}
            {scopeMode === 'family' && (
              <div className="mt-3">
                {family ? (
                  <div className="flex items-center justify-between gap-2 rounded-lg border border-teal-200 bg-teal-50 px-3 py-2" data-testid="report-family-selected">
                    <div><div className="text-sm font-semibold text-teal-800">{family.name || '-'} <span className="font-normal text-teal-600">@{family.username}</span></div><div className="text-xs text-teal-700">{[family.alamat, family.kelurahan, family.kecamatan, family.kota].filter(Boolean).join(', ')} • {family.assessmentCount} asesmen</div></div>
                    <Button size="sm" variant="ghost" onClick={() => setFamily(null)}><X className="h-4 w-4" /></Button>
                  </div>
                ) : (
                  <div className="rounded-lg border">
                    <div className="relative border-b">
                      <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <Input value={famQuery} onChange={e => setFamQuery(e.target.value)} placeholder="Cari nama atau username pemegang akun..." className="pl-9 border-0 shadow-none focus-visible:ring-0" data-testid="report-family-search" />
                    </div>
                    <div className="max-h-52 overflow-y-auto">
                      {famLoading && famResults.length === 0 ? <div className="px-3 py-3 text-xs text-slate-400">Mencari...</div>
                        : famResults.length === 0 ? <div className="px-3 py-3 text-xs text-slate-400">Tidak ada keluarga dengan hasil asesmen.</div>
                        : famResults.map(f => (
                          <button key={f.id} onClick={() => setFamily(f)} data-testid="report-family-option" className="w-full text-left px-3 py-2 hover:bg-teal-50 border-b last:border-0">
                            <div className="text-sm font-medium text-slate-800">{f.name || '-'} <span className="text-xs font-normal text-slate-400">@{f.username}</span></div>
                            <div className="text-xs text-slate-500">{[f.kelurahan, f.kecamatan, f.kota].filter(Boolean).join(', ') || '-'} • {f.assessmentCount} asesmen</div>
                          </button>
                        ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          <div>
            <Label className="mb-2 block">Filter Tambahan <span className="font-normal text-slate-400">(opsional)</span></Label>
            <div className="grid sm:grid-cols-3 gap-2">
              <Select value={instrument} onValueChange={setInstrument}>
                <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                <SelectContent><SelectItem value="all">Semua Instrumen</SelectItem>{instruments.map(i => <SelectItem key={i.code} value={i.code}>{i.name}</SelectItem>)}</SelectContent>
              </Select>
              <Select value={level} onValueChange={setLevel}>
                <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                <SelectContent><SelectItem value="all">Semua Kategori</SelectItem><SelectItem value="Normal">Normal</SelectItem><SelectItem value="Ambang">Ambang</SelectItem><SelectItem value="Abnormal">Abnormal</SelectItem></SelectContent>
              </Select>
              <Select value={redFlag} onValueChange={setRedFlag}>
                <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                <SelectContent><SelectItem value="all">Red Flag: Semua</SelectItem><SelectItem value="yes">Hanya Red Flag</SelectItem><SelectItem value="no">Tanpa Red Flag</SelectItem></SelectContent>
              </Select>
            </div>
          </div>

          <div>
            <Label className="mb-2 block">Isi Laporan</Label>
            <div className="grid sm:grid-cols-2 gap-2">
              {sectionDefs.map(sd => (
                <label key={sd.k} className={`flex items-start gap-2.5 rounded-lg border p-3 cursor-pointer transition ${sections[sd.k] ? 'border-teal-300 bg-teal-50/50' : 'bg-white'}`}>
                  <Checkbox checked={sections[sd.k]} onCheckedChange={v => setSections(s => ({ ...s, [sd.k]: !!v }))} data-testid={`section-${sd.k}`} className="mt-0.5" />
                  <span><span className="block text-sm font-medium text-slate-700">{sd.l}</span><span className="block text-xs text-slate-500">{sd.d}</span></span>
                </label>
              ))}
            </div>
          </div>

          <div className="rounded-lg bg-slate-50 border px-4 py-3 text-sm flex items-center justify-between gap-2 flex-wrap" data-testid="report-preview">
            <span className="text-slate-600">{needFamily ? 'Pilih keluarga untuk melihat jumlah data.' : count == null ? 'Menghitung data...' : <><b className="text-slate-800">{count}</b> hasil asesmen akan masuk laporan</>}</span>
            <span className="text-xs text-slate-400">{PERIOD_PRESETS.find(p => p.v === preset)?.l}</span>
          </div>
        </div>
        <DialogFooter className="gap-2 sm:gap-2">
          <Button variant="outline" onClick={onClose}>Tutup</Button>
          <Button variant="outline" className="border-emerald-600 text-emerald-700 hover:bg-emerald-50" disabled={!!busy || count === 0 || needFamily} onClick={() => download('excel')} data-testid="download-excel-btn">{busy === 'excel' ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> : <FileSpreadsheet className="h-4 w-4 mr-1.5" />} Unduh Excel</Button>
          <Button className="bg-teal-600 hover:bg-teal-700" disabled={!!busy || count === 0 || needFamily} onClick={() => download('pdf')} data-testid="download-pdf-btn">{busy === 'pdf' ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> : <FileText className="h-4 w-4 mr-1.5" />} Unduh PDF</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}


function AssessmentDetailDialog({ detail, loading, onClose, onOpen }) {
  const [showAnswers, setShowAnswers] = useState(false)
  useEffect(() => { setShowAnswers(false) }, [detail?.id])
  const r = detail?.result
  const lvl = catLevel(detail?.overallCategory)
  const banner = lvl === 'ok' ? 'from-emerald-500 to-teal-600' : lvl === 'warn' ? 'from-amber-500 to-orange-500' : 'from-red-500 to-rose-600'
  const self = detail?.relationship === 'Diri Sendiri'
  return (
    <Dialog open={!!detail} onOpenChange={o => !o && onClose()}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto" data-testid="result-detail-dialog">
        <DialogHeader><DialogTitle>Detail Hasil Asesmen</DialogTitle><DialogDescription>Hasil skrining, hubungan dengan pemegang akun, dan data keluarga dalam akun.</DialogDescription></DialogHeader>
        {detail && (
          <div className={`space-y-5 ${loading ? 'opacity-60' : ''}`}>
            <div className={`rounded-xl bg-gradient-to-r ${banner} text-white p-5 shadow`}>
              <div className="flex items-center justify-between flex-wrap gap-3">
                <div><div className="text-sm opacity-90">{detail.instrumentName}</div><div className="text-xl font-bold">{detail.memberName} • {detail.memberAge} th</div><div className="text-xs opacity-90 mt-1">{fmtDate(detail.createdAt)}</div></div>
                <div className="text-right"><div className="text-xs opacity-90">Kategori Hasil</div><div className="text-xl font-bold">{detail.overallCategory}</div>{detail.score != null && <div className="text-xs opacity-90">{detail.scoreLabel}: {detail.score} / {detail.scoreMax}</div>}</div>
              </div>
            </div>

            {/* Relationship between assessed person and account holder */}
            <div data-testid="relationship-section">
              <div className="text-sm font-semibold text-slate-700 mb-2 flex items-center gap-2"><Users className="h-4 w-4 text-teal-600" /> Hubungan dengan Pemegang Akun</div>
              {self ? (
                <div className="rounded-xl border border-teal-200 bg-teal-50 p-4 text-sm">
                  <div className="font-semibold text-teal-800">{detail.account?.name} <span className="font-normal text-teal-600">@{detail.account?.username}</span></div>
                  <div className="text-teal-700">Asesmen ini dilakukan untuk <b>pemegang akun sendiri</b> (Diri Sendiri).</div>
                  <div className="text-xs text-teal-600 mt-1 flex items-center gap-1"><MapPin className="h-3 w-3" />{[detail.account?.alamat, detail.account?.kelurahan, detail.account?.kecamatan, detail.account?.kota].filter(Boolean).join(', ') || '-'}</div>
                </div>
              ) : (
                <div className="grid sm:grid-cols-[1fr_auto_1fr] items-stretch gap-3">
                  <div className="rounded-xl border bg-slate-50 p-4">
                    <div className="text-[11px] uppercase tracking-wide text-slate-500 font-semibold">Pemegang Akun</div>
                    <div className="font-semibold text-slate-800 mt-1">{detail.account?.name || '-'}</div>
                    <div className="text-xs text-slate-500">@{detail.account?.username || '-'}</div>
                    <div className="text-xs text-slate-500 mt-2 flex items-start gap-1"><MapPin className="h-3 w-3 mt-0.5 shrink-0" />{[detail.account?.alamat, detail.account?.kelurahan, detail.account?.kecamatan, detail.account?.kota].filter(Boolean).join(', ') || '-'}</div>
                  </div>
                  <div className="flex sm:flex-col items-center justify-center gap-1 text-violet-700">
                    <span className="text-xs font-semibold rounded-full bg-violet-100 px-3 py-1 whitespace-nowrap">{detail.relationship || 'Tidak tercatat'}</span>
                    <ArrowRight className="h-5 w-5 rotate-90 sm:rotate-0" />
                  </div>
                  <div className="rounded-xl border border-violet-200 bg-violet-50/50 p-4">
                    <div className="text-[11px] uppercase tracking-wide text-violet-600 font-semibold">Orang yang Diasesmen</div>
                    <div className="font-semibold text-slate-800 mt-1">{detail.member?.fullName || detail.memberName}</div>
                    <div className="text-xs text-slate-500">{detail.member?.age ?? detail.memberAge} th • {detail.member?.gender || detail.memberGender || '-'}{detail.member?.dob ? ` • lahir ${new Date(detail.member.dob).toLocaleDateString('id-ID')}` : ''}</div>
                    <div className="text-xs text-violet-700 mt-2">{relText(detail.relationship)} <b>{detail.account?.name}</b></div>
                  </div>
                </div>
              )}
            </div>

            {detail.alert && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm flex items-center justify-between gap-2 flex-wrap">
                <span className="flex items-center gap-2 text-red-700"><ShieldAlert className="h-4 w-4" /> Red Flag: <b>{detail.alert.type}</b> <span className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-semibold ${SEV_CLS[detail.alert.severity] || 'bg-slate-100'}`}>{detail.alert.severity}</span></span>
                <span className={`rounded-md px-2 py-0.5 text-xs font-medium ${STATUS_CLS[detail.alert.status] || ''}`}>Status: {detail.alert.status}</span>
              </div>
            )}

            {r && (
              <div>
                <div className="text-sm font-semibold text-slate-700 mb-2 flex items-center gap-2"><FileText className="h-4 w-4 text-teal-600" /> Rincian Skor</div>
                {r.family === 'sdq' && (
                  <Table>
                    <TableHeader><TableRow><TableHead>Aspek</TableHead><TableHead className="text-center">Skor</TableHead><TableHead className="text-center">Kategori</TableHead></TableRow></TableHeader>
                    <TableBody>
                      {(r.subDetail || []).map(x => (<TableRow key={x.key}><TableCell className="text-sm">{x.name}</TableCell><TableCell className="text-center font-medium">{x.score}</TableCell><TableCell className="text-center"><CatBadge cat={x.category} /></TableCell></TableRow>))}
                      <TableRow className="bg-slate-50 font-semibold"><TableCell className="text-sm">Total Kesulitan (E+C+H+P)</TableCell><TableCell className="text-center">{r.totalDifficulties} / 40</TableCell><TableCell className="text-center"><CatBadge cat={r.totalCategory} /></TableCell></TableRow>
                    </TableBody>
                  </Table>
                )}
                {r.family === 'phq9' && (<div className="space-y-3"><ScoreRow label="Total Skor PHQ-9" value={`${r.total} / 27`} badge={r.severity} /><ScoreRow label="Item 9 (Pikiran melukai diri)" value={r.item9} badge={r.item9 > 0 ? 'Perlu Perhatian' : 'Aman'} /></div>)}
                {r.family === 'ghq12' && (<div className="space-y-3"><ScoreRow label="Total Skor GHQ-12" value={`${r.total} / 36`} badge={r.overallCategory} /><ScoreRow label="Distres Psikologis" value={`${r.distress} / 18`} /><ScoreRow label="Disfungsi Sosial" value={`${r.dysfunction} / 18`} /></div>)}
                {(r.recommendations || []).length > 0 && (
                  <div className="mt-3 rounded-lg bg-slate-50 p-3"><div className="font-semibold text-sm mb-1">Rekomendasi Otomatis</div><ul className="list-disc pl-4 space-y-1 text-sm text-slate-600">{r.recommendations.map((x, i) => <li key={i}>{x}</li>)}</ul></div>
                )}
              </div>
            )}

            <div data-testid="family-section">
              <div className="text-sm font-semibold text-slate-700 mb-2 flex items-center gap-2"><Heart className="h-4 w-4 text-teal-600" /> Anggota Keluarga dalam Akun {detail.account?.name ? `"${detail.account.name}"` : ''}</div>
              <div className="rounded-lg border overflow-hidden">
                <Table>
                  <TableHeader><TableRow><TableHead>Nama</TableHead><TableHead>Hubungan</TableHead><TableHead className="text-center">Asesmen</TableHead><TableHead>Hasil Terakhir</TableHead><TableHead></TableHead></TableRow></TableHeader>
                  <TableBody>
                    {(detail.family || []).map(m => (
                      <TableRow key={m.id} className={m.isCurrent ? 'bg-teal-50/60' : ''}>
                        <TableCell className="text-sm"><span className="font-medium">{m.fullName}</span>{m.isCurrent && <span className="ml-1 text-[10px] text-teal-700 font-semibold">(sedang dilihat)</span>}<div className="text-xs text-slate-400">{m.age} th • {m.gender}</div></TableCell>
                        <TableCell><RelBadge rel={m.relationship} /></TableCell>
                        <TableCell className="text-center text-sm">{m.assessmentCount}</TableCell>
                        <TableCell>{m.latest ? <div className="flex items-center gap-2 flex-wrap"><CatBadge cat={m.latest.overallCategory} /><span className="text-[11px] text-slate-400">{fmtDate(m.latest.createdAt)}</span></div> : <span className="text-xs text-slate-400">Belum asesmen</span>}</TableCell>
                        <TableCell className="text-right">{m.latest && m.latest.id !== detail.id && <Button size="sm" variant="ghost" onClick={() => onOpen(m.latest.id)}>Lihat</Button>}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>

            {(detail.memberHistory || []).length > 1 && (
              <div>
                <div className="text-sm font-semibold text-slate-700 mb-2 flex items-center gap-2"><TrendingUp className="h-4 w-4 text-teal-600" /> Riwayat Asesmen {detail.memberName}</div>
                <div className="space-y-1.5">
                  {detail.memberHistory.map(h => (
                    <div key={h.id} className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-sm ${h.id === detail.id ? 'border-teal-300 bg-teal-50/60' : ''}`}>
                      <div><span className="font-medium">{h.instrumentName}</span><span className="text-xs text-slate-400 ml-2">{fmtDate(h.createdAt)}</span></div>
                      <div className="flex items-center gap-2"><span className="text-xs text-slate-500">{h.score ?? '-'} / {h.scoreMax ?? '-'}</span><CatBadge cat={h.overallCategory} />{h.id !== detail.id && <Button size="sm" variant="ghost" onClick={() => onOpen(h.id)}>Lihat</Button>}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {(detail.answerDetail || []).length > 0 && (
              <div>
                <Button variant="outline" size="sm" onClick={() => setShowAnswers(v => !v)} data-testid="toggle-answers"><ListChecks className="h-4 w-4 mr-1" /> {showAnswers ? 'Sembunyikan' : 'Tampilkan'} Jawaban Kuesioner ({detail.answerDetail.length} butir)</Button>
                {showAnswers && (
                  <ol className="mt-3 space-y-1.5">
                    {detail.answerDetail.map((x, i) => (
                      <li key={x.id} className="flex items-start justify-between gap-3 rounded-md border px-3 py-2 text-sm">
                        <span className="text-slate-600"><span className="text-slate-400 mr-1">{i + 1}.</span>{x.text}</span>
                        <span className="shrink-0 rounded bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">{x.label || '-'}{x.value != null ? ` (${x.value})` : ''}</span>
                      </li>
                    ))}
                  </ol>
                )}
              </div>
            )}
            <p className="text-xs text-slate-400">Hasil ini adalah skrining awal, bukan diagnosis klinis.</p>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}

function AdminAlerts({ aapi, isSuper }) {
  const [alerts, setAlerts] = useState([])
  const [filter, setFilter] = useState('all')
  const [kotaFilter, setKotaFilter] = useState('all')
  const [kecFilter, setKecFilter] = useState('all')
  const [kelFilter, setKelFilter] = useState('all')
  const [detail, setDetail] = useState(null)
  const load = () => aapi(`/admin/alerts?status=${filter}`).then(setAlerts).catch(e => toast.error(e.message))
  useEffect(() => { load(); const t = setInterval(load, 15000); return () => clearInterval(t) }, [filter])
  async function changeStatus(id, status) {
    try { await aapi(`/admin/alerts/${id}`, { method: 'PATCH', body: { status } }); toast.success('Status diperbarui'); load() } catch (e) { toast.error(e.message) }
  }
  async function openDetail(id) { try { const d = await aapi(`/admin/alerts/${id}`); setDetail(d) } catch (e) { toast.error(e.message) } }
  const kotaOpts = useMemo(() => Array.from(new Set(alerts.map(a => a.kota).filter(Boolean))).sort(), [alerts])
  const kecOpts = useMemo(() => Array.from(new Set(alerts.filter(a => kotaFilter === 'all' || a.kota === kotaFilter).map(a => a.kecamatan).filter(Boolean))).sort(), [alerts, kotaFilter])
  const kelOpts = useMemo(() => Array.from(new Set(alerts.filter(a => (kotaFilter === 'all' || a.kota === kotaFilter) && (kecFilter === 'all' || a.kecamatan === kecFilter)).map(a => a.kelurahan).filter(Boolean))).sort(), [alerts, kotaFilter, kecFilter])
  const shown = alerts.filter(a => (kotaFilter === 'all' || a.kota === kotaFilter) && (kecFilter === 'all' || a.kecamatan === kecFilter) && (kelFilter === 'all' || a.kelurahan === kelFilter))
  return (
    <div>
      <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
        <div><h3 className="text-lg font-bold text-slate-800 flex items-center gap-2"><ShieldAlert className="h-5 w-5 text-red-600" /> Red Flag Alert System</h3><p className="text-sm text-slate-500">Diperbarui otomatis tiap 15 detik.</p></div>
        <div className="flex items-center gap-2 flex-wrap">
          {isSuper && (<>
            <Select value={kotaFilter} onValueChange={v => { setKotaFilter(v); setKecFilter('all'); setKelFilter('all') }}><SelectTrigger className="w-40 h-9"><SelectValue placeholder="Semua Kota" /></SelectTrigger><SelectContent><SelectItem value="all">Semua Kota</SelectItem>{kotaOpts.map(k => <SelectItem key={k} value={k}>{k}</SelectItem>)}</SelectContent></Select>
            <Select value={kecFilter} onValueChange={v => { setKecFilter(v); setKelFilter('all') }}><SelectTrigger className="w-40 h-9"><SelectValue placeholder="Semua Kecamatan" /></SelectTrigger><SelectContent><SelectItem value="all">Semua Kecamatan</SelectItem>{kecOpts.map(k => <SelectItem key={k} value={k}>{k}</SelectItem>)}</SelectContent></Select>
            <Select value={kelFilter} onValueChange={setKelFilter}><SelectTrigger className="w-40 h-9"><SelectValue placeholder="Semua Kelurahan" /></SelectTrigger><SelectContent><SelectItem value="all">Semua Kelurahan/Desa</SelectItem>{kelOpts.map(k => <SelectItem key={k} value={k}>{k}</SelectItem>)}</SelectContent></Select>
          </>)}
          <Select value={filter} onValueChange={setFilter}><SelectTrigger className="w-40"><SelectValue /></SelectTrigger><SelectContent>{['all', 'New', 'Under Review', 'Referred', 'Resolved'].map(s => <SelectItem key={s} value={s}>{s === 'all' ? 'Semua Status' : s}</SelectItem>)}</SelectContent></Select>
          <Button variant="outline" size="sm" onClick={load}><RefreshCw className="h-4 w-4" /></Button>
        </div>
      </div>
      <Card><CardContent className="p-0">
        <Table>
          <TableHeader><TableRow><TableHead>Waktu</TableHead><TableHead>Pasien</TableHead><TableHead>Wilayah</TableHead><TableHead>Instrumen</TableHead><TableHead>Tipe Risiko</TableHead><TableHead className="text-center">Severity</TableHead><TableHead>Status</TableHead><TableHead></TableHead></TableRow></TableHeader>
          <TableBody>
            {shown.length === 0 ? (<TableRow><TableCell colSpan={8} className="text-center text-slate-400 py-8">Tidak ada alert.</TableCell></TableRow>) : shown.map(a => (
              <TableRow key={a.id} className={a.status === 'New' ? 'bg-red-50/40' : ''}>
                <TableCell className="text-xs whitespace-nowrap">{new Date(a.createdAt).toLocaleString('id-ID')}</TableCell>
                <TableCell className="text-sm font-medium">{a.memberName}<div className="text-xs text-slate-400">{a.memberAge} th • @{a.username}</div></TableCell>
                <TableCell className="text-sm">{a.kota || '-'}<div className="text-xs text-slate-400">{a.kecamatan || '-'}{a.kelurahan ? ` • ${a.kelurahan}` : ''}</div></TableCell>
                <TableCell className="text-sm">{a.instrumentName}</TableCell>
                <TableCell className="text-sm">{a.type}</TableCell>
                <TableCell className="text-center"><span className={`inline-flex rounded-full border px-2 py-0.5 text-xs font-semibold ${SEV_CLS[a.severity] || 'bg-slate-100'}`}>{a.severity}</span></TableCell>
                <TableCell><Select value={a.status} onValueChange={v => changeStatus(a.id, v)}><SelectTrigger className={`w-36 h-8 text-xs ${STATUS_CLS[a.status]}`}><SelectValue /></SelectTrigger><SelectContent>{['New', 'Under Review', 'Referred', 'Resolved'].map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent></Select></TableCell>
                <TableCell><Button size="sm" variant="outline" onClick={() => openDetail(a.id)}>Detail</Button></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent></Card>
      <Dialog open={!!detail} onOpenChange={o => !o && setDetail(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>Detail Alert</DialogTitle></DialogHeader>
          {detail && (<div className="space-y-2 text-sm">
            <div className="flex justify-between"><span className="text-slate-500">Pasien</span><span className="font-medium">{detail.memberName} ({detail.memberAge} th)</span></div>
            <div className="flex justify-between"><span className="text-slate-500">Username</span><span>@{detail.username}</span></div>
            <div className="flex justify-between"><span className="text-slate-500">Wilayah</span><span className="text-right">{detail.kota || '-'} / {detail.kecamatan || '-'}<br /><span className="text-xs text-slate-400">{detail.kelurahan || '-'}</span></span></div>
            <div className="flex justify-between"><span className="text-slate-500">Instrumen</span><span>{detail.instrumentName}</span></div>
            <div className="flex justify-between"><span className="text-slate-500">Tipe</span><span className="font-medium text-red-600">{detail.type}</span></div>
            <div className="flex justify-between"><span className="text-slate-500">Kategori Hasil</span><CatBadge cat={detail.category} /></div>
            {detail.assessment && (<div className="mt-3 rounded-lg bg-slate-50 p-3"><div className="font-semibold mb-1">Rekomendasi Otomatis</div><ul className="list-disc pl-4 space-y-1 text-slate-600">{detail.assessment.result.recommendations.map((r, i) => <li key={i}>{r}</li>)}</ul></div>)}
          </div>)}
        </DialogContent>
      </Dialog>
    </div>
  )
}

function NumPair({ label, arr, onChange }) {
  return <div className="flex items-center gap-2"><span className="text-sm text-slate-600 w-40">{label}</span><Input type="number" className="w-20 h-8" value={arr[0]} onChange={e => onChange([Number(e.target.value), arr[1]])} /><span className="text-slate-400">/</span><Input type="number" className="w-20 h-8" value={arr[1]} onChange={e => onChange([arr[0], Number(e.target.value)])} /></div>
}

function AdminInstruments({ aapi }) {
  const [list, setList] = useState([])
  const [code, setCode] = useState(null)
  const [inst, setInst] = useState(null)
  const [saving, setSaving] = useState(false)
  useEffect(() => { aapi('/admin/instruments').then(l => { setList(l); if (l[0]) selectInst(l[0].code) }).catch(e => toast.error(e.message)) }, [])
  function selectInst(c) { setCode(c); aapi(`/admin/instruments/${c}`).then(setInst).catch(e => toast.error(e.message)) }
  function upd(patch) { setInst(prev => ({ ...prev, ...patch })) }
  function updItem(idx, patch) { setInst(prev => ({ ...prev, items: prev.items.map((it, i) => i === idx ? { ...it, ...patch } : it) })) }
  async function save() {
    try { setSaving(true); await aapi(`/admin/instruments/${code}`, { method: 'PUT', body: inst }); toast.success('Kuesioner disimpan') } catch (e) { toast.error(e.message) } finally { setSaving(false) }
  }
  return (
    <div>
      <div className="flex items-center gap-3 mb-4 flex-wrap">
        <h3 className="text-lg font-bold text-slate-800">Master Kuesioner &amp; Skoring</h3>
        <Select value={code || ''} onValueChange={selectInst}><SelectTrigger className="w-72"><SelectValue placeholder="Pilih instrumen" /></SelectTrigger><SelectContent>{list.map(i => <SelectItem key={i.code} value={i.code}>{i.name}</SelectItem>)}</SelectContent></Select>
        {inst && <Button onClick={save} disabled={saving} className="bg-teal-600 hover:bg-teal-700 ml-auto"><Save className="h-4 w-4 mr-1" /> {saving ? 'Menyimpan...' : 'Simpan Perubahan'}</Button>}
      </div>
      {!inst ? <div className="text-slate-500">Memuat...</div> : (
        <div className="space-y-5">
          <Card><CardContent className="py-4 space-y-3">
            <div><Label>Nama Instrumen</Label><Input value={inst.name} onChange={e => upd({ name: e.target.value })} /></div>
            <div><Label>Instruksi</Label><Textarea value={inst.instruction} onChange={e => upd({ instruction: e.target.value })} /></div>
          </CardContent></Card>

          <Card><CardHeader><CardTitle className="text-base">Daftar Soal ({inst.items.length})</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              {inst.items.map((it, idx) => (
                <div key={it.id} className="flex items-start gap-2 border-b pb-2">
                  <span className="text-xs font-bold text-slate-400 w-6 pt-2">{it.id}</span>
                  <Textarea value={it.text} onChange={e => updItem(idx, { text: e.target.value })} className="flex-1 min-h-[38px]" rows={1} />
                  {inst.family === 'sdq' && (<><Select value={it.sub} onValueChange={v => updItem(idx, { sub: v })}><SelectTrigger className="w-20 h-9"><SelectValue /></SelectTrigger><SelectContent>{['E', 'C', 'H', 'P', 'Pr'].map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent></Select><label className="flex items-center gap-1 text-xs text-slate-500 pt-2 whitespace-nowrap"><input type="checkbox" checked={!!it.reversed} onChange={e => updItem(idx, { reversed: e.target.checked })} /> reversed</label></>)}
                  {inst.family === 'ghq12' && (<Select value={it.sub} onValueChange={v => updItem(idx, { sub: v })}><SelectTrigger className="w-24 h-9"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="D">Distres</SelectItem><SelectItem value="S">Sosial</SelectItem></SelectContent></Select>)}
                </div>
              ))}
            </CardContent>
          </Card>

          {inst.family === 'sdq' && (
            <Card><CardHeader><CardTitle className="text-base">Batas Skor (Cutoff) — [Normal maks / Ambang maks]</CardTitle></CardHeader>
              <CardContent className="space-y-2">
                {['E', 'C', 'H', 'P', 'total'].map(k => <NumPair key={k} label={k === 'total' ? 'Total Kesulitan' : SUB_NAMES_CLIENT[k]} arr={inst.cutoffs[k]} onChange={v => upd({ cutoffs: { ...inst.cutoffs, [k]: v } })} />)}
                <NumPair label="Prososial [Normal min / Ambang nilai]" arr={inst.cutoffs.prosocial} onChange={v => upd({ cutoffs: { ...inst.cutoffs, prosocial: v } })} />
              </CardContent>
            </Card>
          )}
          {inst.family === 'sdq' && (
            <Card><CardHeader><CardTitle className="text-base">Teks Rekomendasi</CardTitle></CardHeader>
              <CardContent className="space-y-3">{['Normal', 'Ambang', 'Abnormal'].map(k => <div key={k}><Label>{k}</Label><Textarea value={inst.recommendations[k]} onChange={e => upd({ recommendations: { ...inst.recommendations, [k]: e.target.value } })} /></div>)}</CardContent>
            </Card>
          )}
          {inst.family === 'phq9' && (
            <Card><CardHeader><CardTitle className="text-base">Batas Keparahan (Cutoff) &amp; Rekomendasi</CardTitle></CardHeader>
              <CardContent className="space-y-2">
                <div className="text-xs text-slate-500 mb-1 flex items-center gap-2">Item Red Flag (bunuh diri): No. <Input type="number" value={inst.suicideItem} onChange={e => upd({ suicideItem: Number(e.target.value) })} className="w-16 h-7" /></div>
                {inst.severityBands.map((b, i) => (
                  <div key={i} className="flex items-center gap-2 border-b pb-2">
                    <span className="text-xs text-slate-500 w-14">≤ skor</span>
                    <Input type="number" className="w-20 h-8" value={b.max} onChange={e => { const sb = [...inst.severityBands]; sb[i] = { ...b, max: Number(e.target.value) }; upd({ severityBands: sb }) }} />
                    <Input className="w-32 h-8" value={b.label} onChange={e => { const sb = [...inst.severityBands]; sb[i] = { ...b, label: e.target.value }; upd({ severityBands: sb }) }} />
                    <Textarea className="flex-1 min-h-[36px]" rows={1} value={b.rec} onChange={e => { const sb = [...inst.severityBands]; sb[i] = { ...b, rec: e.target.value }; upd({ severityBands: sb }) }} />
                  </div>
                ))}
                <div><Label>Kategori yang memicu Red Flag (pisahkan koma)</Label><Input value={(inst.redFlagSeverities || []).join(', ')} onChange={e => upd({ redFlagSeverities: e.target.value.split(',').map(s => s.trim()).filter(Boolean) })} /></div>
              </CardContent>
            </Card>
          )}
          {inst.family === 'ghq12' && (
            <Card><CardHeader><CardTitle className="text-base">Ambang &amp; Rekomendasi</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-center gap-2"><Label className="w-40">Ambang Skor Total</Label><Input type="number" className="w-24 h-8" value={inst.threshold} onChange={e => upd({ threshold: Number(e.target.value) })} /></div>
                <div><Label>Rekomendasi (Ada Masalah)</Label><Textarea value={inst.recommendations.problem} onChange={e => upd({ recommendations: { ...inst.recommendations, problem: e.target.value } })} /></div>
                <div><Label>Rekomendasi (Normal)</Label><Textarea value={inst.recommendations.normal} onChange={e => upd({ recommendations: { ...inst.recommendations, normal: e.target.value } })} /></div>
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </div>
  )
}

function AdminAgeRules({ aapi }) {
  const [rules, setRules] = useState(null)
  useEffect(() => { aapi('/admin/age-rules').then(d => setRules(d.rules)).catch(e => toast.error(e.message)) }, [])
  function updRule(i, patch) { setRules(rules.map((r, idx) => idx === i ? { ...r, ...patch } : r)) }
  function addRule() { setRules([...rules, { minAge: 0, maxAge: 0, codes: [], label: '' }]) }
  function delRule(i) { setRules(rules.filter((_, idx) => idx !== i)) }
  async function save() { try { await aapi('/admin/age-rules', { method: 'PUT', body: { rules } }); toast.success('Aturan usia disimpan') } catch (e) { toast.error(e.message) } }
  if (!rules) return <div className="text-slate-500">Memuat...</div>
  return (
    <div>
      <div className="flex items-center justify-between mb-4"><h3 className="text-lg font-bold text-slate-800">Aturan Routing Berdasarkan Usia</h3><div className="flex gap-2"><Button variant="outline" size="sm" onClick={addRule}><Plus className="h-4 w-4 mr-1" /> Aturan</Button><Button className="bg-teal-600 hover:bg-teal-700" size="sm" onClick={save}><Save className="h-4 w-4 mr-1" /> Simpan</Button></div></div>
      <Card><CardContent className="p-0"><Table>
        <TableHeader><TableRow><TableHead>Label</TableHead><TableHead>Usia Min</TableHead><TableHead>Usia Maks</TableHead><TableHead>Kode Instrumen (pisah koma)</TableHead><TableHead></TableHead></TableRow></TableHeader>
        <TableBody>{rules.map((r, i) => (
          <TableRow key={i}>
            <TableCell><Input className="h-8" value={r.label || ''} onChange={e => updRule(i, { label: e.target.value })} /></TableCell>
            <TableCell><Input type="number" className="h-8 w-20" value={r.minAge} onChange={e => updRule(i, { minAge: Number(e.target.value) })} /></TableCell>
            <TableCell><Input type="number" className="h-8 w-20" value={r.maxAge} onChange={e => updRule(i, { maxAge: Number(e.target.value) })} /></TableCell>
            <TableCell><Input className="h-8" value={(r.codes || []).join(', ')} onChange={e => updRule(i, { codes: e.target.value.split(',').map(s => s.trim()).filter(Boolean) })} /></TableCell>
            <TableCell><button onClick={() => delRule(i)} className="text-red-500"><Trash2 className="h-4 w-4" /></button></TableCell>
          </TableRow>))}</TableBody>
      </Table></CardContent></Card>
      <p className="text-xs text-slate-400 mt-2">Kode tersedia: sdq_parent, sdq_self, phq9, ghq12</p>
    </div>
  )
}

function AdminUsers({ aapi }) {
  const [users, setUsers] = useState([])
  const [resetTarget, setResetTarget] = useState(null)
  const [newPass, setNewPass] = useState('')
  const load = () => aapi('/admin/users').then(setUsers).catch(e => toast.error(e.message))
  useEffect(() => { load() }, [])
  async function toggleStatus(u) {
    const status = u.status === 'suspended' ? 'active' : 'suspended'
    try { await aapi(`/admin/users/${u.id}`, { method: 'PATCH', body: { status } }); toast.success(status === 'suspended' ? 'Akun ditangguhkan' : 'Akun diaktifkan'); load() } catch (e) { toast.error(e.message) }
  }
  async function doReset(e) {
    e.preventDefault()
    try { await aapi(`/admin/users/${resetTarget.id}/reset-password`, { method: 'POST', body: { newPassword: newPass } }); toast.success('Password direset'); setResetTarget(null); setNewPass('') } catch (e) { toast.error(e.message) }
  }
  return (
    <div>
      <h3 className="text-lg font-bold text-slate-800 mb-4 flex items-center gap-2"><UserCog className="h-5 w-5 text-teal-600" /> Manajemen User</h3>
      <Card><CardContent className="p-0"><Table>
        <TableHeader><TableRow><TableHead>Nama</TableHead><TableHead>Username</TableHead><TableHead>Wilayah</TableHead><TableHead className="text-center">Anggota</TableHead><TableHead className="text-center">Asesmen</TableHead><TableHead className="text-center">Status</TableHead><TableHead className="text-right">Aksi</TableHead></TableRow></TableHeader>
        <TableBody>{users.length === 0 ? (<TableRow><TableCell colSpan={7} className="text-center text-slate-400 py-8">Belum ada user terdaftar.</TableCell></TableRow>) : users.map(u => (
          <TableRow key={u.id} className={u.status === 'suspended' ? 'bg-red-50/40' : ''}>
            <TableCell className="font-medium">{u.name}</TableCell>
            <TableCell className="text-sm text-slate-500">@{u.username}</TableCell>
            <TableCell className="text-sm">{u.kota || '-'}<div className="text-xs text-slate-400">{u.kecamatan || '-'}{u.kelurahan ? ` • ${u.kelurahan}` : ''}</div></TableCell>
            <TableCell className="text-center">{u.memberCount}</TableCell>
            <TableCell className="text-center">{u.assessmentCount}</TableCell>
            <TableCell className="text-center"><span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ${u.status === 'suspended' ? 'bg-red-100 text-red-700' : 'bg-emerald-100 text-emerald-700'}`}>{u.status === 'suspended' ? 'Ditangguhkan' : 'Aktif'}</span></TableCell>
            <TableCell className="text-right space-x-1">
              <Button size="sm" variant="outline" onClick={() => setResetTarget(u)}><KeyRound className="h-3.5 w-3.5 mr-1" /> Reset</Button>
              {u.status === 'suspended'
                ? <Button size="sm" className="bg-emerald-600 hover:bg-emerald-700" onClick={() => toggleStatus(u)}><CheckCircle2 className="h-3.5 w-3.5 mr-1" /> Aktifkan</Button>
                : <Button size="sm" variant="destructive" onClick={() => toggleStatus(u)}><Ban className="h-3.5 w-3.5 mr-1" /> Suspend</Button>}
            </TableCell>
          </TableRow>))}</TableBody>
      </Table></CardContent></Card>
      <Dialog open={!!resetTarget} onOpenChange={o => { if (!o) { setResetTarget(null); setNewPass('') } }}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle>Reset Password</DialogTitle><DialogDescription>@{resetTarget?.username}</DialogDescription></DialogHeader>
          <form onSubmit={doReset} className="space-y-4">
            <div><Label>Password Baru</Label><Input type="text" value={newPass} onChange={e => setNewPass(e.target.value)} placeholder="Min. 4 karakter" required /></div>
            <DialogFooter><Button type="submit" className="bg-teal-600 hover:bg-teal-700">Simpan Password</Button></DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}

function AdminAdmins({ aapi }) {
  const [admins, setAdmins] = useState([])
  const [form, setForm] = useState({ name: '', username: '', password: '', role: 'admin_kua', kota: '', kecamatan: '', kelurahan: '' })
  const [saving, setSaving] = useState(false)
  const load = () => aapi('/admin/admins').then(setAdmins).catch(e => toast.error(e.message))
  useEffect(() => { load() }, [])
  function scopeValid() {
    if (form.role === 'admin_pa') return !!form.kota
    if (form.role === 'admin_kua') return !!form.kota && !!form.kecamatan
    if (form.role === 'admin_mudin') return !!form.kota && !!form.kecamatan && !!form.kelurahan
    return false
  }
  async function submit(e) {
    e.preventDefault()
    if (!scopeValid()) { toast.error('Lengkapi wilayah tugas admin'); return }
    setSaving(true)
    try {
      const body = { name: form.name, username: form.username, password: form.password, role: form.role }
      if (form.role === 'admin_kua') body.scopeKecamatan = form.kecamatan
      if (form.role === 'admin_pa') body.scopeKota = form.kota
      if (form.role === 'admin_mudin') body.scopeKelurahan = form.kelurahan
      await aapi('/admin/admins', { method: 'POST', body })
      toast.success('Akun admin dibuat')
      setForm({ name: '', username: '', password: '', role: 'admin_kua', kota: '', kecamatan: '', kelurahan: '' })
      load()
    } catch (e) { toast.error(e.message) } finally { setSaving(false) }
  }
  async function del(u) {
    if (u.role === 'super_admin') return
    try { await aapi(`/admin/admins/${u.id}`, { method: 'DELETE' }); toast.success('Akun admin dihapus'); load() } catch (e) { toast.error(e.message) }
  }
  const needKec = form.role === 'admin_kua' || form.role === 'admin_mudin'
  const needKel = form.role === 'admin_mudin'
  return (
    <div>
      <h3 className="text-lg font-bold text-slate-800 mb-4 flex items-center gap-2"><ShieldCheck className="h-5 w-5 text-teal-600" /> Manajemen Akun Admin</h3>
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <CardHeader><CardTitle className="text-base">Buat Admin Mediator</CardTitle><CardDescription>KUA per kecamatan, PA per kota, Mudin per kelurahan/desa.</CardDescription></CardHeader>
          <CardContent>
            <form onSubmit={submit} className="space-y-3">
              <div><Label>Nama</Label><Input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} required /></div>
              <div><Label>Username</Label><Input value={form.username} onChange={e => setForm({ ...form, username: e.target.value })} placeholder="username_admin" required /></div>
              <div><Label>Password</Label><Input type="text" value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} placeholder="Min. 4 karakter" required /></div>
              <div><Label>Peran</Label>
                <Select value={form.role} onValueChange={v => setForm({ ...form, role: v, kota: '', kecamatan: '', kelurahan: '' })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="admin_kua">Admin Mediator KUA (per Kecamatan)</SelectItem>
                    <SelectItem value="admin_pa">Admin Mediator PA (per Kota)</SelectItem>
                    <SelectItem value="admin_mudin">Admin Mediator Mudin (per Kelurahan/Desa)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div><Label>Kota / Kabupaten</Label>
                <Select value={form.kota} onValueChange={v => setForm({ ...form, kota: v, kecamatan: '', kelurahan: '' })}>
                  <SelectTrigger><SelectValue placeholder="Pilih kota" /></SelectTrigger>
                  <SelectContent>{KOTA_LIST.map(k => <SelectItem key={k} value={k}>{k}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              {needKec && (<div><Label>Kecamatan</Label>
                <Select value={form.kecamatan} onValueChange={v => setForm({ ...form, kecamatan: v, kelurahan: '' })} disabled={!form.kota}>
                  <SelectTrigger><SelectValue placeholder={form.kota ? 'Pilih kecamatan' : 'Pilih kota dulu'} /></SelectTrigger>
                  <SelectContent>{kecamatanOf(form.kota).map(k => <SelectItem key={k} value={k}>{k}</SelectItem>)}</SelectContent>
                </Select>
              </div>)}
              {needKel && (<div><Label>Kelurahan / Desa</Label>
                <Select value={form.kelurahan} onValueChange={v => setForm({ ...form, kelurahan: v })} disabled={!form.kecamatan}>
                  <SelectTrigger><SelectValue placeholder={form.kecamatan ? 'Pilih kelurahan/desa' : 'Pilih kecamatan dulu'} /></SelectTrigger>
                  <SelectContent>{kelurahanOf(form.kota, form.kecamatan).map(k => <SelectItem key={k} value={k}>{k}</SelectItem>)}</SelectContent>
                </Select>
              </div>)}
              <Button type="submit" className="w-full bg-teal-600 hover:bg-teal-700" disabled={saving}>{saving ? 'Menyimpan...' : 'Buat Akun Admin'}</Button>
            </form>
          </CardContent>
        </Card>
        <Card className="lg:col-span-2">
          <CardHeader><CardTitle className="text-base">Daftar Admin</CardTitle></CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader><TableRow><TableHead>Nama</TableHead><TableHead>Username</TableHead><TableHead>Peran</TableHead><TableHead>Wilayah Tugas</TableHead><TableHead className="text-right">Aksi</TableHead></TableRow></TableHeader>
              <TableBody>{admins.map(u => (
                <TableRow key={u.id}>
                  <TableCell className="font-medium">{u.name}</TableCell>
                  <TableCell className="text-sm text-slate-500">@{u.username}</TableCell>
                  <TableCell><Badge variant="outline" className="text-xs">{ROLE_LABEL[u.role] || u.role}</Badge></TableCell>
                  <TableCell className="text-sm">{u.role === 'admin_kua' ? `Kec. ${u.scopeKecamatan || '-'}` : u.role === 'admin_pa' ? `Kota ${u.scopeKota || '-'}` : u.role === 'admin_mudin' ? `Kel/Desa ${u.scopeKelurahan || '-'}` : 'Semua Wilayah'}</TableCell>
                  <TableCell className="text-right">{u.role === 'super_admin' ? <span className="text-xs text-slate-400">—</span> : <Button size="sm" variant="destructive" onClick={() => del(u)}><Trash2 className="h-3.5 w-3.5" /></Button>}</TableCell>
                </TableRow>))}</TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

function AdminReferrals({ aapi }) {
  const [refs, setRefs] = useState([])
  const [form, setForm] = useState({ name: '', type: 'Hotline', contact: '', note: '' })
  const load = () => aapi('/admin/referrals').then(setRefs).catch(e => toast.error(e.message))
  useEffect(() => { load() }, [])
  async function add(e) {
    e.preventDefault()
    if (!form.name || !form.contact) { toast.error('Nama dan kontak wajib diisi'); return }
    try { await aapi('/admin/referrals', { method: 'POST', body: form }); toast.success('Rujukan ditambahkan'); setForm({ name: '', type: 'Hotline', contact: '', note: '' }); load() } catch (e) { toast.error(e.message) }
  }
  async function del(id) { try { await aapi(`/admin/referrals/${id}`, { method: 'DELETE' }); toast.success('Rujukan dihapus'); load() } catch (e) { toast.error(e.message) } }
  return (
    <div>
      <h3 className="text-lg font-bold text-slate-800 mb-4 flex items-center gap-2"><BookUser className="h-5 w-5 text-teal-600" /> Direktori Rujukan &amp; Kontak Darurat</h3>
      <p className="text-sm text-slate-500 mb-4">Kontak berikut otomatis ditampilkan pada layar hasil pasien berisiko tinggi (mis. terdeteksi ide bunuh diri).</p>
      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="lg:col-span-1"><CardHeader><CardTitle className="text-base">Tambah Rujukan</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={add} className="space-y-3">
              <div><Label>Nama</Label><Input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="mis. RSJ / Psikolog" /></div>
              <div><Label>Jenis</Label>
                <Select value={form.type} onValueChange={v => setForm({ ...form, type: v })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{['Hotline Darurat', 'Hotline', 'Klinik', 'Psikolog', 'Psikiater', 'Rumah Sakit Jiwa (RSJ)', 'Lainnya'].map(o => <SelectItem key={o} value={o}>{o}</SelectItem>)}</SelectContent></Select>
              </div>
              <div><Label>Kontak</Label><Input value={form.contact} onChange={e => setForm({ ...form, contact: e.target.value })} placeholder="Telepon / alamat" /></div>
              <div><Label>Catatan</Label><Textarea value={form.note} onChange={e => setForm({ ...form, note: e.target.value })} rows={2} /></div>
              <Button type="submit" className="w-full bg-teal-600 hover:bg-teal-700"><Plus className="h-4 w-4 mr-1" /> Tambah</Button>
            </form>
          </CardContent>
        </Card>
        <div className="lg:col-span-2 space-y-2">
          {refs.length === 0 ? <Card><CardContent className="py-10 text-center text-slate-400">Belum ada rujukan.</CardContent></Card> : refs.map(r => (
            <Card key={r.id}><CardContent className="py-3 flex items-center gap-3">
              <div className="bg-red-100 text-red-600 rounded-lg p-2"><Phone className="h-5 w-5" /></div>
              <div className="flex-1"><div className="font-semibold text-slate-800">{r.name} <Badge variant="outline" className="ml-1 text-[10px]">{r.type}</Badge></div><div className="text-xs text-slate-500">{r.note}</div></div>
              <div className="font-bold text-slate-700">{r.contact}</div>
              <button onClick={() => del(r.id)} className="text-slate-400 hover:text-red-600 ml-2"><Trash2 className="h-4 w-4" /></button>
            </CardContent></Card>
          ))}
        </div>
      </div>
    </div>
  )
}

const FB_STATUS = ['Baru', 'Dibaca', 'Ditanggapi', 'Selesai']
const FB_STATUS_CLS = { Baru: 'bg-red-100 text-red-700', Dibaca: 'bg-amber-100 text-amber-700', Ditanggapi: 'bg-blue-100 text-blue-700', Selesai: 'bg-emerald-100 text-emerald-700' }
function AdminFeedback({ aapi }) {
  const [list, setList] = useState([])
  const [sel, setSel] = useState(null)
  const [reply, setReply] = useState('')
  const load = () => aapi('/admin/feedback').then(setList).catch(e => toast.error(e.message))
  useEffect(() => { load() }, [])
  async function changeStatus(f, status) { try { await aapi(`/admin/feedback/${f.id}`, { method: 'PATCH', body: { status } }); load() } catch (e) { toast.error(e.message) } }
  function openReply(f) { setSel(f); setReply(f.reply || '') }
  async function saveReply(e) { e.preventDefault(); try { await aapi(`/admin/feedback/${sel.id}`, { method: 'PATCH', body: { reply, status: 'Ditanggapi' } }); toast.success('Balasan terkirim'); setSel(null); setReply(''); load() } catch (e) { toast.error(e.message) } }
  async function del(id) { if (!confirm('Hapus feedback ini?')) return; try { await aapi(`/admin/feedback/${id}`, { method: 'DELETE' }); toast.success('Feedback dihapus'); load() } catch (e) { toast.error(e.message) } }
  return (
    <div>
      <h3 className="text-lg font-bold text-slate-800 mb-4 flex items-center gap-2"><MessageSquare className="h-5 w-5 text-teal-600" /> Manajemen Feedback User</h3>
      <Card><CardContent className="p-0"><Table>
        <TableHeader><TableRow><TableHead>Waktu</TableHead><TableHead>User</TableHead><TableHead>Kategori</TableHead><TableHead>Pesan</TableHead><TableHead className="text-center">Rating</TableHead><TableHead>Status</TableHead><TableHead className="text-right">Aksi</TableHead></TableRow></TableHeader>
        <TableBody>{list.length === 0 ? (<TableRow><TableCell colSpan={7} className="text-center text-slate-400 py-8">Belum ada feedback.</TableCell></TableRow>) : list.map(f => (
          <TableRow key={f.id} className={f.status === 'Baru' ? 'bg-red-50/40' : ''}>
            <TableCell className="text-xs whitespace-nowrap">{new Date(f.createdAt).toLocaleDateString('id-ID')}</TableCell>
            <TableCell className="text-sm">{f.name}<div className="text-xs text-slate-400">@{f.username}</div></TableCell>
            <TableCell className="text-sm">{f.category}</TableCell>
            <TableCell className="text-sm max-w-xs"><div className="line-clamp-2">{f.message}</div>{f.reply && <div className="text-xs text-teal-600 mt-1">✓ dibalas</div>}</TableCell>
            <TableCell className="text-center text-sm">{f.rating ? `${f.rating}★` : '-'}</TableCell>
            <TableCell><Select value={f.status} onValueChange={v => changeStatus(f, v)}><SelectTrigger className={`w-32 h-8 text-xs ${FB_STATUS_CLS[f.status]}`}><SelectValue /></SelectTrigger><SelectContent>{FB_STATUS.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent></Select></TableCell>
            <TableCell className="text-right space-x-1"><Button size="sm" variant="outline" onClick={() => openReply(f)}>Balas</Button><button onClick={() => del(f.id)} className="text-slate-400 hover:text-red-600 align-middle"><Trash2 className="h-4 w-4 inline" /></button></TableCell>
          </TableRow>))}</TableBody>
      </Table></CardContent></Card>
      <Dialog open={!!sel} onOpenChange={o => { if (!o) { setSel(null); setReply('') } }}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>Balas Feedback</DialogTitle><DialogDescription>{sel && `Dari @${sel.username} • ${sel.category}`}</DialogDescription></DialogHeader>
          {sel && <div className="rounded bg-slate-50 p-3 text-sm text-slate-700 mb-2">{sel.message}</div>}
          <form onSubmit={saveReply} className="space-y-3">
            <div><Label>Balasan</Label><Textarea value={reply} onChange={e => setReply(e.target.value)} rows={3} placeholder="Tulis balasan untuk user..." required /></div>
            <DialogFooter><Button type="submit" className="bg-teal-600 hover:bg-teal-700">Kirim Balasan</Button></DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}

function RichTextEditor({ value, onChange, onUpload }) {
  const ref = useRef(null)
  const fileRef = useRef(null)
  useEffect(() => { if (ref.current) ref.current.innerHTML = value || '' }, [])
  function emit() { if (ref.current) onChange(ref.current.innerHTML) }
  function exec(cmd, val = null) { ref.current?.focus(); document.execCommand(cmd, false, val); emit() }
  function block(tag) { ref.current?.focus(); document.execCommand('formatBlock', false, tag); emit() }
  function addLink() { const url = prompt('Masukkan URL tautan:'); if (url) exec('createLink', url) }
  async function handleFile(e) { const f = e.target.files?.[0]; e.target.value = ''; if (!f || !onUpload) return; toast.message('Mengunggah gambar...'); try { const url = await onUpload(f); if (url) exec('insertHTML', `<img src="${url}" style="max-width:100%;border-radius:12px;margin:12px 0" />`) } catch (err) { toast.error('Gagal mengunggah gambar') } }
  function addImage() { fileRef.current?.click() }
  function addVideo() { const url = prompt('Masukkan URL YouTube atau video:'); if (!url) return; const embed = url.includes('watch?v=') ? url.replace('watch?v=', 'embed/').split('&')[0] : (url.includes('youtu.be/') ? url.replace('youtu.be/', 'www.youtube.com/embed/') : url); exec('insertHTML', `<div style="position:relative;padding-bottom:56.25%;height:0;border-radius:12px;overflow:hidden;margin:12px 0"><iframe src="${embed}" style="position:absolute;top:0;left:0;width:100%;height:100%" frameborder="0" allowfullscreen></iframe></div><p></p>`) }
  const Btn = ({ onClick, title, children }) => <button type="button" title={title} onMouseDown={e => e.preventDefault()} onClick={onClick} className="h-8 w-8 flex items-center justify-center rounded hover:bg-slate-200 text-slate-600">{children}</button>
  return (
    <div className="border rounded-lg overflow-hidden">
      <div className="flex flex-wrap items-center gap-0.5 border-b bg-slate-50 p-1">
        <Btn title="Tebal" onClick={() => exec('bold')}><Bold className="h-4 w-4" /></Btn>
        <Btn title="Miring" onClick={() => exec('italic')}><Italic className="h-4 w-4" /></Btn>
        <Btn title="Garis bawah" onClick={() => exec('underline')}><Underline className="h-4 w-4" /></Btn>
        <div className="w-px h-5 bg-slate-300 mx-1" />
        <Btn title="Judul H2" onClick={() => block('H2')}><Heading2 className="h-4 w-4" /></Btn>
        <Btn title="Judul H3" onClick={() => block('H3')}><Heading3 className="h-4 w-4" /></Btn>
        <Btn title="Paragraf" onClick={() => block('P')}><span className="text-xs font-bold">P</span></Btn>
        <div className="w-px h-5 bg-slate-300 mx-1" />
        <Btn title="Daftar butir" onClick={() => exec('insertUnorderedList')}><List className="h-4 w-4" /></Btn>
        <Btn title="Daftar bernomor" onClick={() => exec('insertOrderedList')}><ListOrdered className="h-4 w-4" /></Btn>
        <div className="w-px h-5 bg-slate-300 mx-1" />
        <Btn title="Tautan" onClick={addLink}><Link2 className="h-4 w-4" /></Btn>
        <Btn title="Sisip gambar" onClick={addImage}><ImageIcon className="h-4 w-4" /></Btn>
        <Btn title="Sisip video" onClick={addVideo}><Video className="h-4 w-4" /></Btn>
      </div>
      <input ref={fileRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={handleFile} />
      <div ref={ref} contentEditable suppressContentEditableWarning onInput={emit} onBlur={emit} className="article-content min-h-[320px] max-h-[520px] overflow-auto p-4 focus:outline-none text-slate-700 leading-relaxed" />
    </div>
  )
}

function AdminArticles({ aapi }) {
  const [list, setList] = useState([])
  const [edit, setEdit] = useState(null)
  const coverRef = useRef(null)
  const load = () => aapi('/admin/articles').then(setList).catch(e => toast.error(e.message))
  useEffect(() => { load() }, [])
  function readAsDataURL(file) { return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(file) }) }
  async function uploadFile(file) { if (file.size > 5 * 1024 * 1024) { toast.error('Ukuran gambar maksimal 5MB'); throw new Error('too big') } const dataUrl = await readAsDataURL(file); const d = await aapi('/admin/upload', { method: 'POST', body: { dataUrl } }); return d.url }
  async function onCoverFile(e) { const f = e.target.files?.[0]; e.target.value = ''; if (!f) return; try { const url = await uploadFile(f); setEdit(prev => ({ ...prev, coverImage: url })); toast.success('Gambar sampul diunggah') } catch (err) {} }
  function openNew() { setEdit({ title: '', excerpt: '', coverImage: '', content: '', status: 'draft' }) }
  function insert(snippet) { setEdit(prev => ({ ...prev, content: (prev.content || '') + snippet })) }
  function addImage() { const url = prompt('Masukkan URL gambar:'); if (url) insert(`\n<img src="${url}" style="width:100%;border-radius:12px;margin:12px 0" />\n`) }
  function addVideo() { const url = prompt('Masukkan URL YouTube atau video (mis. https://www.youtube.com/watch?v=XXXX):'); if (url) { const embed = url.includes('watch?v=') ? url.replace('watch?v=', 'embed/').split('&')[0] : (url.includes('youtu.be/') ? url.replace('youtu.be/', 'www.youtube.com/embed/') : url); insert(`\n<div style="position:relative;padding-bottom:56.25%;height:0;border-radius:12px;overflow:hidden;margin:12px 0"><iframe src="${embed}" style="position:absolute;top:0;left:0;width:100%;height:100%" frameborder="0" allowfullscreen></iframe></div>\n`) } }
  async function save(e) {
    e.preventDefault()
    if (!edit.title || !edit.content) { toast.error('Judul dan konten wajib diisi'); return }
    try {
      if (edit.id) await aapi(`/admin/articles/${edit.id}`, { method: 'PUT', body: edit })
      else await aapi('/admin/articles', { method: 'POST', body: edit })
      toast.success('Artikel disimpan'); setEdit(null); load()
    } catch (e) { toast.error(e.message) }
  }
  async function del(id) { if (!confirm('Hapus artikel ini?')) return; try { await aapi(`/admin/articles/${id}`, { method: 'DELETE' }); toast.success('Artikel dihapus'); load() } catch (e) { toast.error(e.message) } }

  if (edit) return (
    <div className="max-w-4xl">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-bold text-slate-800">{edit.id ? 'Ubah Artikel' : 'Artikel Baru'}</h3>
        <div className="flex gap-2"><Button variant="outline" size="sm" onClick={() => setEdit(null)}>Batal</Button><Button size="sm" className="bg-teal-600 hover:bg-teal-700" onClick={save}><Save className="h-4 w-4 mr-1" /> Simpan</Button></div>
      </div>
      <div className="space-y-3 max-w-3xl">
        <div><Label>Judul</Label><Input value={edit.title} onChange={e => setEdit({ ...edit, title: e.target.value })} /></div>
        <div><Label>Gambar Sampul</Label><div className="flex gap-2"><Input value={edit.coverImage} onChange={e => setEdit({ ...edit, coverImage: e.target.value })} placeholder="Tempel URL atau unggah →" /><input ref={coverRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={onCoverFile} /><Button type="button" variant="outline" onClick={() => coverRef.current?.click()}><ImageIcon className="h-4 w-4 mr-1" /> Unggah</Button></div></div>
        {edit.coverImage && <img src={edit.coverImage} alt="cover" className="w-full h-40 object-cover rounded-lg" />}
        <div><Label>Ringkasan (excerpt)</Label><Textarea rows={2} value={edit.excerpt} onChange={e => setEdit({ ...edit, excerpt: e.target.value })} /></div>
        <div><Label>Konten</Label><RichTextEditor key={edit.id || 'new'} value={edit.content} onChange={html => setEdit(prev => ({ ...prev, content: html }))} onUpload={uploadFile} /></div>
        <div><Label>Status</Label><Select value={edit.status} onValueChange={v => setEdit({ ...edit, status: v })}><SelectTrigger className="w-40"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="draft">Draft</SelectItem><SelectItem value="published">Publikasikan</SelectItem></SelectContent></Select></div>
      </div>
    </div>
  )

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2"><FileText className="h-5 w-5 text-teal-600" /> Manajemen Artikel</h3>
        <Button className="bg-teal-600 hover:bg-teal-700" size="sm" onClick={openNew}><Plus className="h-4 w-4 mr-1" /> Artikel Baru</Button>
      </div>
      <Card><CardContent className="p-0"><Table>
        <TableHeader><TableRow><TableHead>Judul</TableHead><TableHead>Penulis</TableHead><TableHead className="text-center">Status</TableHead><TableHead>Tanggal</TableHead><TableHead className="text-right">Aksi</TableHead></TableRow></TableHeader>
        <TableBody>{list.length === 0 ? (<TableRow><TableCell colSpan={5} className="text-center text-slate-400 py-8">Belum ada artikel.</TableCell></TableRow>) : list.map(a => (
          <TableRow key={a.id}>
            <TableCell className="font-medium max-w-xs"><div className="line-clamp-1">{a.title}</div></TableCell>
            <TableCell className="text-sm text-slate-500">{a.author}</TableCell>
            <TableCell className="text-center"><span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ${a.status === 'published' ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>{a.status === 'published' ? 'Terbit' : 'Draft'}</span></TableCell>
            <TableCell className="text-sm">{new Date(a.createdAt).toLocaleDateString('id-ID')}</TableCell>
            <TableCell className="text-right space-x-1"><Button size="sm" variant="outline" onClick={() => setEdit({ ...a })}><Pencil className="h-3.5 w-3.5" /></Button><button onClick={() => del(a.id)} className="text-slate-400 hover:text-red-600 align-middle"><Trash2 className="h-4 w-4 inline" /></button></TableCell>
          </TableRow>))}</TableBody>
      </Table></CardContent></Card>
    </div>
  )
}

function AdminLogs({ aapi }) {
  const [logs, setLogs] = useState([])
  useEffect(() => { aapi('/admin/audit-logs').then(setLogs).catch(e => toast.error(e.message)) }, [])
  return (
    <div>
      <h3 className="text-lg font-bold text-slate-800 mb-4">Audit Trail / Log Aktivitas</h3>
      <Card><CardContent className="p-0"><Table>
        <TableHeader><TableRow><TableHead>Waktu</TableHead><TableHead>Aktor</TableHead><TableHead>Aksi</TableHead><TableHead>Detail</TableHead></TableRow></TableHeader>
        <TableBody>{logs.length === 0 ? (<TableRow><TableCell colSpan={4} className="text-center text-slate-400 py-8">Belum ada aktivitas.</TableCell></TableRow>) : logs.map(l => (
          <TableRow key={l.id}><TableCell className="text-xs whitespace-nowrap">{new Date(l.createdAt).toLocaleString('id-ID')}</TableCell><TableCell className="text-sm">{l.actorName} <span className="text-xs text-slate-400">({l.actorRole})</span></TableCell><TableCell className="text-sm font-medium">{l.action}</TableCell><TableCell className="text-sm text-slate-500">{l.detail}</TableCell></TableRow>))}</TableBody>
      </Table></CardContent></Card>
    </div>
  )
}
