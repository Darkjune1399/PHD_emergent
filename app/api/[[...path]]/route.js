import { MongoClient } from 'mongodb'
import { v4 as uuidv4 } from 'uuid'
import { NextResponse } from 'next/server'
import crypto from 'crypto'

// ================= MongoDB connection =================
let client
let db
let seeded = false
let connectPromise = null
let seedPromise = null
// Promise-based so concurrent cold-start requests share one connection + one seed run
async function connectToMongo() {
  if (!db) {
    if (!connectPromise) {
      connectPromise = (async () => {
        const c = new MongoClient(process.env.MONGO_URL)
        await c.connect()
        client = c
        db = c.db(process.env.DB_NAME)
      })().catch(e => { connectPromise = null; throw e })
    }
    await connectPromise
  }
  if (!seeded) {
    if (!seedPromise) seedPromise = ensureSeed(db).then(() => { seeded = true }).catch(e => { seedPromise = null; throw e })
    await seedPromise
  }
  return db
}

function handleCORS(response) {
  response.headers.set('Access-Control-Allow-Origin', process.env.CORS_ORIGINS || '*')
  response.headers.set('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS, PATCH')
  response.headers.set('Access-Control-Allow-Headers', 'Content-Type, Authorization')
  response.headers.set('Access-Control-Allow-Credentials', 'true')
  return response
}
export async function OPTIONS() { return handleCORS(new NextResponse(null, { status: 200 })) }

const JWT_SECRET = process.env.JWT_SECRET || 'psikologi-asesmen-secret-2025'
const ADMIN_ROLES = ['super_admin', 'admin_kua', 'admin_pa', 'admin_mudin']
const SCOPED_ADMIN_ROLES = ['admin_kua', 'admin_pa', 'admin_mudin']

// ================= Auth helpers =================
function hashPassword(pw) {
  const salt = crypto.randomBytes(16).toString('hex')
  const hash = crypto.pbkdf2Sync(pw, salt, 100000, 64, 'sha512').toString('hex')
  return `${salt}:${hash}`
}
function verifyPassword(pw, stored) {
  if (!stored || !stored.includes(':')) return false
  const [salt, hash] = stored.split(':')
  const h = crypto.pbkdf2Sync(pw, salt, 100000, 64, 'sha512').toString('hex')
  try { return crypto.timingSafeEqual(Buffer.from(h), Buffer.from(hash)) } catch (e) { return false }
}
function signToken(payload) {
  const body = { ...payload, exp: Date.now() + 7 * 24 * 60 * 60 * 1000 }
  const data = Buffer.from(JSON.stringify(body)).toString('base64url')
  const sig = crypto.createHmac('sha256', JWT_SECRET).update(data).digest('base64url')
  return `${data}.${sig}`
}
function verifyToken(token) {
  try {
    const [data, sig] = token.split('.')
    const expected = crypto.createHmac('sha256', JWT_SECRET).update(data).digest('base64url')
    if (sig !== expected) return null
    const payload = JSON.parse(Buffer.from(data, 'base64url').toString())
    if (payload.exp && Date.now() > payload.exp) return null
    return payload
  } catch (e) { return null }
}
async function getUserFromRequest(request, db) {
  const auth = request.headers.get('authorization') || ''
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : null
  if (!token) return null
  const payload = verifyToken(token)
  if (!payload) return null
  const user = await db.collection('users').findOne({ id: payload.id })
  if (!user) return null
  const { _id, passwordHash, ...safe } = user
  return safe
}
function isAdmin(user) { return user && ADMIN_ROLES.includes(user.role) }
function isSuperAdmin(user) { return user && user.role === 'super_admin' }
// Region scope for asesmen/alert (denormalized kota/kecamatan/kelurahan)
function scopeFilterFor(user) {
  if (user.role === 'admin_kua' && user.scopeKecamatan) return { kecamatan: user.scopeKecamatan }
  if (user.role === 'admin_pa' && user.scopeKota) return { kota: user.scopeKota }
  if (user.role === 'admin_mudin' && user.scopeKelurahan) return { kelurahan: user.scopeKelurahan }
  return {}
}
// Region scope applied on the users collection
function userScopeFilterFor(user) {
  if (user.role === 'admin_kua' && user.scopeKecamatan) return { kecamatan: user.scopeKecamatan }
  if (user.role === 'admin_pa' && user.scopeKota) return { kota: user.scopeKota }
  if (user.role === 'admin_mudin' && user.scopeKelurahan) return { kelurahan: user.scopeKelurahan }
  return {}
}
// Group a set of assessments by a region field into comparison rows
function groupRegion(assessments, field) {
  const map = {}
  for (const a of assessments) {
    const key = (a[field] || 'Tidak diketahui')
    if (!map[key]) map[key] = { name: key, total: 0, Normal: 0, Ambang: 0, Abnormal: 0 }
    map[key].total++
    map[key][levelOf(a.result?.overallCategory)]++
  }
  return Object.values(map).sort((x, y) => y.total - x.total)
}

function calcAge(dob) {
  const b = new Date(dob); const now = new Date()
  let age = now.getFullYear() - b.getFullYear()
  const m = now.getMonth() - b.getMonth()
  if (m < 0 || (m === 0 && now.getDate() < b.getDate())) age--
  return age
}
async function audit(db, actor, action, detail) {
  await db.collection('audit_logs').insertOne({ id: uuidv4(), actorId: actor?.id, actorName: actor?.name, actorRole: actor?.role, action, detail, createdAt: new Date() })
}

// ================= DEFAULT SEED DATA =================
const SDQ_OPTIONS = [{ label: 'Tidak Benar', value: 0 }, { label: 'Agak Benar', value: 1 }, { label: 'Benar', value: 2 }]
const GHQ_OPTIONS = [{ label: 'Lebih baik dari biasanya', value: 0 }, { label: 'Sama seperti biasanya', value: 1 }, { label: 'Kurang dari biasanya', value: 2 }, { label: 'Jauh berkurang dari biasanya', value: 3 }]
const PHQ_OPTIONS = [{ label: 'Tidak Pernah', value: 0 }, { label: 'Beberapa hari', value: 1 }, { label: 'Lebih dari separuh waktu', value: 2 }, { label: 'Hampir setiap hari', value: 3 }]

const SDQ_DEF = [
  { id: 1, sub: 'Pr', rev: false, parent: 'Peka terhadap perasaan orang lain', self: 'Saya berusaha bersikap baik kepada orang lain, saya peduli dengan perasaan mereka' },
  { id: 2, sub: 'H', rev: false, parent: 'Gelisah, terlalu aktif, tidak dapat diam untuk waktu lama', self: 'Saya gelisah, saya tidak dapat diam untuk waktu lama' },
  { id: 3, sub: 'E', rev: false, parent: 'Sering mengeluh sakit kepala, sakit perut atau mual', self: 'Saya sering merasa sakit kepala, sakit perut atau mual' },
  { id: 4, sub: 'Pr', rev: false, parent: 'Kalau memiliki mainan/makanan/pensil, biasanya mau berbagi dengan anak lain', self: 'Saya biasanya berbagi dengan orang lain (makanan, permainan, pulpen, dll)' },
  { id: 5, sub: 'C', rev: false, parent: 'Sering marah meledak-ledak atau mudah hilang kesabaran', self: 'Saya menjadi sangat marah dan sering tidak dapat mengendalikan kemarahan saya' },
  { id: 6, sub: 'P', rev: false, parent: 'Cenderung menyendiri, lebih suka bermain sendiri', self: 'Saya lebih suka menyendiri daripada bersama orang seusia saya' },
  { id: 7, sub: 'C', rev: true, parent: 'Umumnya bertingkah laku baik, melakukan apa yang disuruh orang dewasa', self: 'Saya biasanya melakukan apa yang diperintahkan' },
  { id: 8, sub: 'E', rev: false, parent: 'Banyak kekhawatiran atau sering tampak khawatir', self: 'Saya banyak merasa cemas atau khawatir' },
  { id: 9, sub: 'Pr', rev: false, parent: 'Suka menolong jika seseorang terluka, kecewa atau merasa sakit', self: 'Saya selalu siap menolong jika ada orang yang terluka, kecewa atau merasa sakit' },
  { id: 10, sub: 'H', rev: false, parent: 'Terus bergerak dengan resah atau menggeliat-geliat', self: 'Saya terus menerus gelisah atau menggeliat' },
  { id: 11, sub: 'P', rev: true, parent: 'Mempunyai paling sedikit satu orang teman baik', self: 'Saya mempunyai satu atau lebih teman baik' },
  { id: 12, sub: 'C', rev: false, parent: 'Sering berkelahi dengan anak lain atau mengintimidasi mereka', self: 'Saya sering bertengkar dengan orang lain, saya dapat memaksa orang lain melakukan keinginan saya' },
  { id: 13, sub: 'E', rev: false, parent: 'Sering merasa tidak bahagia, sedih atau menangis', self: 'Saya sering merasa tidak bahagia, sedih atau menangis' },
  { id: 14, sub: 'P', rev: true, parent: 'Pada umumnya disukai oleh anak-anak lain', self: 'Orang lain seusia saya pada umumnya menyukai saya' },
  { id: 15, sub: 'H', rev: false, parent: 'Mudah teralih perhatiannya, sulit memusatkan perhatian', self: 'Perhatian saya mudah teralih, saya sulit memusatkan perhatian' },
  { id: 16, sub: 'E', rev: false, parent: 'Gugup di situasi baru, mudah kehilangan rasa percaya diri', self: 'Saya merasa gugup dalam situasi baru, saya mudah kehilangan rasa percaya diri' },
  { id: 17, sub: 'Pr', rev: false, parent: 'Bersikap baik terhadap anak-anak yang lebih muda', self: 'Saya bersikap baik pada anak-anak yang lebih muda' },
  { id: 18, sub: 'C', rev: false, parent: 'Sering berbohong atau berbuat curang', self: 'Saya sering dituduh berbohong atau berbuat curang' },
  { id: 19, sub: 'P', rev: false, parent: 'Diganggu, digertak atau diintimidasi oleh anak lain', self: 'Saya diganggu atau dipermainkan oleh orang lain seusia saya' },
  { id: 20, sub: 'Pr', rev: false, parent: 'Sering menawarkan diri membantu orang lain (orang tua, guru, anak lain)', self: 'Saya sering menawarkan diri membantu orang lain (orang tua, guru, anak-anak)' },
  { id: 21, sub: 'H', rev: true, parent: 'Dapat berpikir/mempertimbangkan sebelum bertindak', self: 'Saya berpikir terlebih dahulu tentang akibatnya sebelum berbuat sesuatu' },
  { id: 22, sub: 'C', rev: false, parent: 'Mencuri dari rumah, sekolah atau tempat lain', self: 'Saya mengambil barang yang bukan milik saya dari rumah, sekolah atau tempat lain' },
  { id: 23, sub: 'P', rev: false, parent: 'Lebih mudah berhubungan dengan orang dewasa daripada dengan anak lain', self: 'Saya lebih mudah berhubungan dengan orang dewasa daripada dengan orang seusia saya' },
  { id: 24, sub: 'E', rev: false, parent: 'Banyak yang ditakuti, mudah menjadi takut', self: 'Saya banyak merasa takut, saya mudah menjadi takut' },
  { id: 25, sub: 'H', rev: true, parent: 'Memiliki perhatian yang baik, mampu menyelesaikan tugas hingga selesai', self: 'Saya menyelesaikan pekerjaan yang sedang saya lakukan, saya punya perhatian yang baik' },
]
const GHQ_DEF = [
  { id: 1, sub: 'S', text: 'Mampu memusatkan perhatian terhadap apa yang Anda kerjakan?' },
  { id: 2, sub: 'D', text: 'Kehilangan banyak waktu tidur karena rasa cemas/khawatir?' },
  { id: 3, sub: 'S', text: 'Merasa berperan dalam berbagai kegiatan?' },
  { id: 4, sub: 'S', text: 'Merasa mampu mengambil keputusan terhadap berbagai hal?' },
  { id: 5, sub: 'D', text: 'Merasa selalu berada di bawah tekanan?' },
  { id: 6, sub: 'D', text: 'Merasa tidak dapat mengatasi kesulitan/masalah?' },
  { id: 7, sub: 'S', text: 'Mampu menikmati kegiatan sehari-hari?' },
  { id: 8, sub: 'S', text: 'Mampu menghadapi masalah yang Anda alami?' },
  { id: 9, sub: 'D', text: 'Merasa tidak bahagia dan tertekan/depresi?' },
  { id: 10, sub: 'D', text: 'Kehilangan kepercayaan diri?' },
  { id: 11, sub: 'D', text: 'Berpikir bahwa diri Anda tidak berharga/berguna?' },
  { id: 12, sub: 'S', text: 'Merasa cukup bahagia dengan keadaan sekarang?' },
]
const PHQ_DEF = [
  { id: 1, text: 'Kurang berminat atau bergairah dalam melakukan apapun' },
  { id: 2, text: 'Merasa murung, sedih, atau putus asa' },
  { id: 3, text: 'Sulit tidur/mudah terbangun, atau terlalu banyak tidur' },
  { id: 4, text: 'Merasa lelah atau kurang bertenaga' },
  { id: 5, text: 'Kurang nafsu makan atau terlalu banyak makan' },
  { id: 6, text: 'Kurang percaya diri, merasa gagal atau mengecewakan diri/keluarga' },
  { id: 7, text: 'Sulit berkonsentrasi (mis. membaca koran atau menonton TV)' },
  { id: 8, text: 'Bergerak/berbicara sangat lambat sehingga diperhatikan orang lain; atau sebaliknya resah/gelisah sehingga lebih sering bergerak dari biasanya' },
  { id: 9, text: 'Merasa lebih baik mati atau ingin melukai diri sendiri dengan cara apapun' },
]
const SUB_NAMES = { E: 'Gejala Emosional', C: 'Masalah Perilaku', H: 'Hiperaktivitas/Inatensi', P: 'Masalah Teman Sebaya', Pr: 'Perilaku Prososial' }

function sdqDoc(code, variant, cutoffs) {
  return {
    code, family: 'sdq', name: code === 'sdq_parent' ? 'SDQ - Laporan Orang Tua/Guru' : 'SDQ - Laporan Diri (Remaja)',
    instruction: 'Untuk setiap pernyataan, pilih jawaban yang paling menggambarkan kondisi dalam 6 bulan terakhir.',
    options: SDQ_OPTIONS,
    items: SDQ_DEF.map(i => ({ id: i.id, text: i[variant], sub: i.sub, reversed: i.rev })),
    cutoffs,
    recommendations: {
      Normal: 'Secara umum kondisi berada dalam batas normal. Pertahankan komunikasi hangat dan pola pengasuhan yang positif.',
      Ambang: 'Total Skor Kesulitan berada pada kategori AMBANG (borderline). Disarankan pemantauan lebih lanjut dan mempertimbangkan konsultasi dengan psikolog/konselor sekolah.',
      Abnormal: 'Total Skor Kesulitan berada pada kategori ABNORMAL. Sangat disarankan untuk berkonsultasi dengan psikolog atau tenaga kesehatan jiwa profesional.',
    },
  }
}
function defaultInstruments() {
  return [
    sdqDoc('sdq_parent', 'parent', { E: [3, 4], C: [2, 3], H: [5, 6], P: [3, 4], total: [13, 15], prosocial: [6, 5] }),
    sdqDoc('sdq_self', 'self', { E: [5, 6], C: [3, 4], H: [5, 6], P: [3, 5], total: [15, 19], prosocial: [6, 5] }),
    {
      code: 'phq9', family: 'phq9', name: 'PHQ-9 (Skrining Depresi)',
      instruction: 'Selama 2 minggu terakhir, seberapa sering Anda terganggu oleh masalah berikut?',
      options: PHQ_OPTIONS, items: PHQ_DEF.map(i => ({ id: i.id, text: i.text })),
      suicideItem: 9,
      severityBands: [
        { max: 4, label: 'Minimal', rec: 'Gejala depresi minimal/tidak ada. Pertahankan gaya hidup sehat, tidur cukup, dan aktivitas fisik teratur.' },
        { max: 9, label: 'Ringan', rec: 'Depresi ringan. Disarankan self-care & pemantauan; pertimbangkan konsultasi bila gejala menetap lebih dari 2 minggu.' },
        { max: 14, label: 'Sedang', rec: 'Depresi sedang. Disarankan berkonsultasi dengan psikolog/dokter untuk penanganan lebih lanjut.' },
        { max: 19, label: 'Sedang-Berat', rec: 'Depresi sedang-berat. Sangat disarankan segera berkonsultasi dengan profesional kesehatan jiwa.' },
        { max: 27, label: 'Berat', rec: 'Depresi berat. Diperlukan penanganan profesional segera.' },
      ],
      redFlagSeverities: ['Berat'],
    },
    {
      code: 'ghq12', family: 'ghq12', name: 'GHQ-12 (Kesehatan Mental Umum)',
      instruction: 'Bagaimana kondisi Anda akhir-akhir ini? Pilih jawaban yang paling sesuai.',
      options: GHQ_OPTIONS, items: GHQ_DEF.map(i => ({ id: i.id, text: i.text, sub: i.sub })),
      threshold: 18,
      recommendations: {
        problem: 'Skor total >= ambang mengindikasikan adanya distres psikologis. Disarankan menerapkan teknik manajemen stres dan berkonsultasi dengan tenaga profesional.',
        normal: 'Skor total di bawah ambang. Tidak ditemukan indikasi masalah psikopatologis yang signifikan. Tetap jaga kesehatan mental Anda.',
      },
    },
  ]
}
function defaultAgeRules() {
  return { id: 'default', rules: [
    { minAge: 4, maxAge: 10, codes: ['sdq_parent'], label: 'Anak (4-10 th)' },
    { minAge: 11, maxAge: 18, codes: ['sdq_self'], label: 'Remaja (11-18 th)' },
    { minAge: 19, maxAge: 200, codes: ['phq9', 'ghq12'], label: 'Dewasa (>18 th)' },
  ] }
}
function slugify(s) {
  return (s || 'artikel').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) + '-' + Math.random().toString(36).slice(2, 7)
}
function defaultArticles() {
  const now = Date.now()
  return [
    {
      id: uuidv4(), slug: slugify('Mengenali Tanda Awal Gangguan Kesehatan Mental'),
      title: 'Mengenali Tanda Awal Gangguan Kesehatan Mental', status: 'published', author: 'Tim PHD',
      coverImage: 'https://images.pexels.com/photos/6136085/pexels-photo-6136085.jpeg',
      excerpt: 'Deteksi dini adalah kunci. Kenali perubahan emosi, perilaku, dan pola tidur yang bisa menjadi sinyal awal.',
      content: '<p>Kesehatan mental sama pentingnya dengan kesehatan fisik. Mengenali tanda awal dapat membantu penanganan lebih cepat dan efektif.</p><h3>Tanda yang perlu diperhatikan</h3><ul><li>Perubahan suasana hati yang drastis</li><li>Menarik diri dari lingkungan sosial</li><li>Gangguan tidur atau nafsu makan</li><li>Sulit berkonsentrasi</li></ul><img src="https://images.unsplash.com/photo-1604881991720-f91add269bed" alt="dukungan" style="width:100%;border-radius:12px;margin:16px 0" /><p>Jika Anda atau anggota keluarga mengalami tanda-tanda ini, lakukan skrining awal melalui PHD dan konsultasikan dengan profesional.</p>',
      createdAt: new Date(now - 86400000 * 3), updatedAt: new Date(now - 86400000 * 3),
    },
    {
      id: uuidv4(), slug: slugify('Menjaga Kesehatan Mental Keluarga'),
      title: 'Tips Menjaga Kesehatan Mental Keluarga', status: 'published', author: 'Tim PHD',
      coverImage: 'https://images.pexels.com/photos/5336933/pexels-photo-5336933.jpeg',
      excerpt: 'Keluarga yang sehat secara mental dibangun dari komunikasi hangat dan kebiasaan positif setiap hari.',
      content: '<p>Membangun keluarga yang sehat secara mental memerlukan konsistensi. Berikut beberapa kebiasaan yang bisa diterapkan:</p><ol><li>Luangkan waktu berkualitas bersama</li><li>Dengarkan tanpa menghakimi</li><li>Jaga rutinitas tidur dan aktivitas fisik</li></ol><p>Video singkat berikut menjelaskan pentingnya dukungan keluarga:</p><div style="position:relative;padding-bottom:56.25%;height:0;border-radius:12px;overflow:hidden;margin:16px 0"><iframe src="https://www.youtube.com/embed/DxIDKZHW3-E" style="position:absolute;top:0;left:0;width:100%;height:100%" frameborder="0" allowfullscreen></iframe></div>',
      createdAt: new Date(now - 86400000 * 1), updatedAt: new Date(now - 86400000 * 1),
    },
    {
      id: uuidv4(), slug: slugify('Kapan Harus ke Psikolog'),
      title: 'Kapan Sebaiknya Berkonsultasi dengan Psikolog?', status: 'published', author: 'Tim PHD',
      coverImage: 'https://images.pexels.com/photos/7176139/pexels-photo-7176139.jpeg',
      excerpt: 'Tidak perlu menunggu parah. Kenali kondisi yang menandakan Anda sebaiknya mencari bantuan profesional.',
      content: '<p>Berkonsultasi dengan psikolog bukan tanda kelemahan, melainkan langkah bijak menjaga diri. Pertimbangkan konsultasi bila:</p><ul><li>Gejala berlangsung lebih dari 2 minggu</li><li>Mengganggu aktivitas sehari-hari</li><li>Muncul pikiran untuk menyakiti diri</li></ul><img src="https://images.unsplash.com/photo-1477332552946-cfb384aeaf1c" alt="tenang" style="width:100%;border-radius:12px;margin:16px 0" /><p>PHD menyediakan skrining awal dan rekomendasi rujukan untuk membantu Anda mengambil keputusan.</p>',
      createdAt: new Date(now), updatedAt: new Date(now),
    },
  ]
}
async function ensureSeed(db) {
  const admin = await db.collection('users').findOne({ role: 'super_admin' })
  if (!admin) {
    await db.collection('users').insertOne({ id: uuidv4(), name: 'Super Admin', username: 'admin', passwordHash: hashPassword('admin123'), role: 'super_admin', status: 'active', createdAt: new Date() })
  } else if (!admin.username) {
    await db.collection('users').updateOne({ id: admin.id }, { $set: { username: 'admin' } })
  }
  const instCount = await db.collection('instruments').countDocuments()
  if (instCount === 0) await db.collection('instruments').insertMany(defaultInstruments())
  const ar = await db.collection('age_rules').findOne({ id: 'default' })
  if (!ar) await db.collection('age_rules').insertOne(defaultAgeRules())
  const artCount = await db.collection('articles').countDocuments()
  if (artCount === 0) await db.collection('articles').insertMany(defaultArticles())
  const refCount = await db.collection('referrals').countDocuments()
  if (refCount === 0) await db.collection('referrals').insertMany([
    { id: uuidv4(), name: 'Hotline SEJIWA (Kemenkes)', type: 'Hotline Darurat', contact: '119 ext 8', note: 'Konseling & pencegahan bunuh diri 24 jam' },
    { id: uuidv4(), name: 'LISA Suicide Prevention Helpline', type: 'Hotline', contact: '021-9696-9293', note: 'Dukungan krisis' },
  ])
}

async function getInstrument(db, code) {
  const doc = await db.collection('instruments').findOne({ code })
  if (!doc) return null
  const { _id, ...rest } = doc
  return rest
}
function publicQuestionnaire(inst) {
  return { code: inst.code, family: inst.family, name: inst.name, instruction: inst.instruction, options: inst.options, items: inst.items.map(i => ({ id: i.id, text: i.text })) }
}
async function instrumentsForAge(db, age) {
  const ar = await db.collection('age_rules').findOne({ id: 'default' })
  const rules = ar?.rules || []
  const match = rules.find(r => age >= r.minAge && age <= r.maxAge)
  if (!match) return []
  const out = []
  for (const code of match.codes) {
    const inst = await db.collection('instruments').findOne({ code })
    if (inst) out.push({ code, name: inst.name })
  }
  return out
}

// ================= SCORING (config-driven) =================
function catScale(score, normalMax, ambangMax) { if (score <= normalMax) return 'Normal'; if (score <= ambangMax) return 'Ambang'; return 'Abnormal' }
function catProsocial(score, normalMin, ambangVal) { if (score >= normalMin) return 'Normal'; if (score === ambangVal) return 'Ambang'; return 'Abnormal' }

function computeScore(inst, answers) {
  if (inst.family === 'sdq') {
    const maxVal = Math.max(...inst.options.map(o => o.value))
    const subs = { E: 0, C: 0, H: 0, P: 0, Pr: 0 }
    for (const item of inst.items) { const v = Number(answers[item.id] ?? 0); subs[item.sub] += item.reversed ? (maxVal - v) : v }
    const total = subs.E + subs.C + subs.H + subs.P
    const c = inst.cutoffs
    const categories = {
      E: catScale(subs.E, c.E[0], c.E[1]), C: catScale(subs.C, c.C[0], c.C[1]),
      H: catScale(subs.H, c.H[0], c.H[1]), P: catScale(subs.P, c.P[0], c.P[1]),
      Pr: catProsocial(subs.Pr, c.prosocial[0], c.prosocial[1]),
    }
    const totalCategory = catScale(total, c.total[0], c.total[1])
    const redFlag = totalCategory === 'Abnormal' || ['E', 'C', 'H', 'P'].some(k => categories[k] === 'Abnormal')
    const recs = [inst.recommendations[totalCategory]]
    const flagged = ['E', 'C', 'H', 'P', 'Pr'].filter(k => categories[k] !== 'Normal')
    if (flagged.length) recs.push('Aspek yang perlu perhatian: ' + flagged.map(k => `${SUB_NAMES[k]} (${categories[k]})`).join(', ') + '.')
    const subDetail = ['E', 'C', 'H', 'P', 'Pr'].map(k => ({ key: k, name: SUB_NAMES[k], score: subs[k], category: categories[k] }))
    return { family: 'sdq', subscales: subs, categories, subDetail, totalDifficulties: total, totalCategory, overallCategory: totalCategory, trendScore: total, trendMax: 40, trendLabel: 'Total Kesulitan', redFlag, suicideRisk: false, recommendations: recs }
  }
  if (inst.family === 'phq9') {
    let total = 0
    for (const item of inst.items) total += Number(answers[item.id] ?? 0)
    const item9 = Number(answers[inst.suicideItem] ?? 0)
    const band = inst.severityBands.find(b => total <= b.max) || inst.severityBands[inst.severityBands.length - 1]
    const severity = band.label
    const suicideRisk = item9 > 0
    const redFlag = suicideRisk || (inst.redFlagSeverities || []).includes(severity)
    const recs = [band.rec]
    if (suicideRisk) recs.unshift('PERHATIAN: Terdapat laporan pikiran untuk lebih baik mati atau menyakiti diri sendiri. Segera hubungi kontak darurat/profesional. Hotline SEJIWA / Kemenkes: 119 ext 8.')
    return { family: 'phq9', total, item9, severity, overallCategory: severity, trendScore: total, trendMax: 27, trendLabel: 'Skor PHQ-9', redFlag, suicideRisk, recommendations: recs }
  }
  if (inst.family === 'ghq12') {
    let total = 0, distress = 0, dysfunction = 0
    for (const item of inst.items) { const v = Number(answers[item.id] ?? 0); total += v; if (item.sub === 'D') distress += v; else dysfunction += v }
    const problem = total >= inst.threshold
    const overallCategory = problem ? 'Indikasi Masalah Psikologis' : 'Normal'
    const recs = [problem ? inst.recommendations.problem : inst.recommendations.normal]
    return { family: 'ghq12', total, distress, dysfunction, overallCategory, trendScore: total, trendMax: 36, trendLabel: 'Skor GHQ-12', redFlag: problem, suicideRisk: false, recommendations: recs }
  }
  return null
}
function alertTypeFor(result) {
  if (result.suicideRisk) return { type: 'Ide Bunuh Diri / Melukai Diri', severity: 'Kritis' }
  if (result.family === 'phq9') return { type: 'Depresi Berat (PHQ-9)', severity: 'Tinggi' }
  if (result.family === 'sdq') return { type: 'SDQ Abnormal', severity: 'Tinggi' }
  if (result.family === 'ghq12') return { type: 'Distres Psikologis (GHQ-12)', severity: 'Sedang' }
  return { type: 'Risiko Tinggi', severity: 'Tinggi' }
}
function levelOf(cat) {
  const c = (cat || '').toLowerCase()
  if (['normal', 'minimal'].includes(c)) return 'Normal'
  if (['ambang', 'ringan', 'sedang'].includes(c)) return 'Ambang'
  return 'Abnormal'
}

// ================= ADMIN: ALL ASSESSMENT RESULTS helpers =================
function escRe(s) { return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') }
function safeUser(u) { if (!u) return null; const { _id, passwordHash, ...rest } = u; return rest }
// Build Mongo filter for assessments from query params (region scope is ENFORCED for scoped admins)
async function buildAssessmentFilter(db, user, url) {
  const filter = {}
  // Region narrowing: everyone may narrow; scoped admins' own scope always overrides (cannot escape region)
  const qKota = url.searchParams.get('kota'); const qKec = url.searchParams.get('kecamatan'); const qKel = url.searchParams.get('kelurahan')
  if (qKota && qKota !== 'all') filter.kota = qKota
  if (qKec && qKec !== 'all') filter.kecamatan = qKec
  if (qKel && qKel !== 'all') filter.kelurahan = qKel
  Object.assign(filter, scopeFilterFor(user))
  // Date range (ISO strings or YYYY-MM-DD)
  const from = url.searchParams.get('from'); const to = url.searchParams.get('to')
  const range = {}
  if (from && !isNaN(new Date(from).getTime())) range.$gte = new Date(from)
  if (to && !isNaN(new Date(to).getTime())) range.$lte = new Date(to)
  if (Object.keys(range).length) filter.createdAt = range
  // Per family (account holder)
  const uid = url.searchParams.get('userId')
  if (uid && uid !== 'all') filter.userId = uid
  const inst = url.searchParams.get('instrument')
  if (inst && inst !== 'all') filter.instrumentCode = inst
  const rf = url.searchParams.get('redFlag')
  if (rf === 'yes') filter['result.redFlag'] = true
  if (rf === 'no') filter['result.redFlag'] = { $ne: true }
  const q = (url.searchParams.get('q') || '').trim()
  if (q) {
    const re = new RegExp(escRe(q), 'i')
    const holders = await db.collection('users').find({ $or: [{ name: re }, { username: re }] }).project({ id: 1 }).toArray()
    filter.$or = [{ memberName: re }, { username: re }, { userId: { $in: holders.map(h => h.id) } }]
  }
  return filter
}
function briefAssessment(a) {
  return { id: a.id, instrumentCode: a.instrumentCode, instrumentName: a.instrumentName, overallCategory: a.result?.overallCategory || null, level: levelOf(a.result?.overallCategory), score: a.result?.trendScore ?? null, scoreMax: a.result?.trendMax ?? null, redFlag: !!a.result?.redFlag, suicideRisk: !!a.result?.suicideRisk, createdAt: a.createdAt }
}
// Join assessments with account holder (users), assessed person (members) and alert status
async function enrichAssessments(db, list) {
  if (!list.length) return []
  const userIds = [...new Set(list.map(a => a.userId))]
  const memberIds = [...new Set(list.map(a => a.memberId))]
  const [users, members, alerts] = await Promise.all([
    db.collection('users').find({ id: { $in: userIds } }).project({ _id: 0, passwordHash: 0 }).toArray(),
    db.collection('members').find({ id: { $in: memberIds } }).project({ _id: 0 }).toArray(),
    db.collection('alerts').find({ assessmentId: { $in: list.map(a => a.id) } }).project({ _id: 0, id: 1, assessmentId: 1, status: 1, severity: 1, type: 1 }).toArray(),
  ])
  const uMap = Object.fromEntries(users.map(u => [u.id, u]))
  const mMap = Object.fromEntries(members.map(m => [m.id, m]))
  const aMap = Object.fromEntries(alerts.map(al => [al.assessmentId, al]))
  return list.map(a => {
    const u = uMap[a.userId]; const m = mMap[a.memberId]; const al = aMap[a.id]
    return {
      ...briefAssessment(a),
      family: a.family, scoreLabel: a.result?.trendLabel || null,
      memberId: a.memberId, memberName: m?.fullName || a.memberName, memberAge: a.memberAge, memberGender: m?.gender || a.memberGender || null,
      relationship: m?.relationship || null,
      kota: a.kota || null, kecamatan: a.kecamatan || null, kelurahan: a.kelurahan || null,
      account: u ? { id: u.id, name: u.name, username: u.username, alamat: u.alamat || null, kota: u.kota || null, kecamatan: u.kecamatan || null, kelurahan: u.kelurahan || null, status: u.status || 'active' } : { id: a.userId, name: null, username: a.username || null },
      alert: al ? { id: al.id, status: al.status, severity: al.severity, type: al.type } : null,
    }
  })
}
async function assessmentFilterLists(db, user, url) {
  if (!isSuperAdmin(user)) return { kotaList: [], kecamatanList: [], kelurahanList: [] }
  const qKota = url.searchParams.get('kota'); const qKec = url.searchParams.get('kecamatan')
  const kotaList = (await db.collection('assessments').distinct('kota', { kota: { $nin: [null, ''] } })).sort()
  const kecF = { kecamatan: { $nin: [null, ''] } }; if (qKota && qKota !== 'all') kecF.kota = qKota
  const kecamatanList = (await db.collection('assessments').distinct('kecamatan', kecF)).sort()
  const kelF = { kelurahan: { $nin: [null, ''] } }; if (qKota && qKota !== 'all') kelF.kota = qKota; if (qKec && qKec !== 'all') kelF.kecamatan = qKec
  const kelurahanList = (await db.collection('assessments').distinct('kelurahan', kelF)).sort()
  return { kotaList, kecamatanList, kelurahanList }
}
function pageParams(url, defLimit) {
  const page = Math.max(1, parseInt(url.searchParams.get('page') || '1', 10) || 1)
  const limit = Math.min(100, Math.max(1, parseInt(url.searchParams.get('limit') || String(defLimit), 10) || defLimit))
  return { page, limit }
}

// ================= REPORT helpers =================
const REPORT_MAX_ROWS = 5000
// Per-aspect score breakdown for any instrument family
function aspectsOf(r) {
  if (!r) return []
  if (r.family === 'sdq') {
    return [
      ...(r.subDetail || []).map(s => ({ aspect: s.name, score: s.score, max: 10, category: s.category })),
      { aspect: 'Total Kesulitan (E+C+H+P)', score: r.totalDifficulties, max: 40, category: r.totalCategory },
    ]
  }
  if (r.family === 'phq9') {
    return [
      { aspect: 'Total Skor PHQ-9', score: r.total, max: 27, category: r.severity },
      { aspect: 'Item 9 (Pikiran melukai diri)', score: r.item9, max: 3, category: r.item9 > 0 ? 'Perlu Perhatian' : 'Aman' },
    ]
  }
  if (r.family === 'ghq12') {
    return [
      { aspect: 'Total Skor GHQ-12', score: r.total, max: 36, category: r.overallCategory },
      { aspect: 'Distres Psikologis', score: r.distress, max: 18, category: null },
      { aspect: 'Disfungsi Sosial', score: r.dysfunction, max: 18, category: null },
    ]
  }
  return []
}
function answerDetailOf(inst, answers) {
  if (!inst) return []
  const ans = answers || {}
  return inst.items.map((it, idx) => {
    const v = ans[it.id] ?? ans[String(it.id)]
    const opt = (inst.options || []).find(o => Number(o.value) === Number(v))
    return { no: idx + 1, id: it.id, text: it.text, value: v ?? null, label: opt?.label || null }
  })
}
function scopeLabelFor(user) {
  if (user.role === 'admin_pa') return `Kota/Kab. ${user.scopeKota || '-'}`
  if (user.role === 'admin_kua') return `Kecamatan ${user.scopeKecamatan || '-'}`
  if (user.role === 'admin_mudin') return `Kelurahan/Desa ${user.scopeKelurahan || '-'}`
  return 'Seluruh wilayah'
}
function buildTrend(assessments, range) {
  const now = new Date()
  if (range === 'monthly') {
    const buckets = {}
    for (let i = 5; i >= 0; i--) { const d = new Date(now.getFullYear(), now.getMonth() - i, 1); buckets[d.toISOString().slice(0, 7)] = 0 }
    assessments.forEach(a => { const key = new Date(a.createdAt).toISOString().slice(0, 7); if (key in buckets) buckets[key]++ })
    return Object.entries(buckets).map(([k, count]) => ({ date: k, count }))
  }
  if (range === 'weekly') {
    const weekStart = (d) => { const x = new Date(d); const day = (x.getDay() + 6) % 7; x.setDate(x.getDate() - day); x.setHours(0, 0, 0, 0); return x }
    const buckets = {}
    for (let i = 7; i >= 0; i--) { const ws = weekStart(now); ws.setDate(ws.getDate() - i * 7); buckets[ws.toISOString().slice(0, 10)] = 0 }
    assessments.forEach(a => { const key = weekStart(new Date(a.createdAt)).toISOString().slice(0, 10); if (key in buckets) buckets[key]++ })
    return Object.entries(buckets).map(([k, count]) => ({ date: k.slice(5), count }))
  }
  const days = {}
  for (let i = 13; i >= 0; i--) { const d = new Date(); d.setDate(d.getDate() - i); days[d.toISOString().slice(0, 10)] = 0 }
  assessments.forEach(a => { const key = new Date(a.createdAt).toISOString().slice(0, 10); if (key in days) days[key]++ })
  return Object.entries(days).map(([date, count]) => ({ date: date.slice(5), count }))
}

// ================= ROUTER =================
async function handleRoute(request, { params }) {
  const { path = [] } = await params
  const route = `/${path.join('/')}`
  const method = request.method
  try {
    const db = await connectToMongo()
    if (route === '/' && method === 'GET') return handleCORS(NextResponse.json({ message: 'PHD (Psychological Health Detector) API aktif' }))

    // ---------- AUTH ----------
    if (route === '/auth/register' && method === 'POST') {
      const { name, username, password, kota, kecamatan, kelurahan, alamat } = await request.json()
      if (!name || !username || !password) return handleCORS(NextResponse.json({ error: 'Nama, username, dan password wajib diisi' }, { status: 400 }))
      if (!kota || !kecamatan || !kelurahan || !alamat) return handleCORS(NextResponse.json({ error: 'Kota, kecamatan, kelurahan/desa, dan alamat wajib diisi' }, { status: 400 }))
      const existing = await db.collection('users').findOne({ username: username.toLowerCase() })
      if (existing) return handleCORS(NextResponse.json({ error: 'Username sudah digunakan' }, { status: 400 }))
      const u = { id: uuidv4(), name, username: username.toLowerCase(), passwordHash: hashPassword(password), role: 'user', status: 'active', kota: String(kota).trim(), kecamatan: String(kecamatan).trim(), kelurahan: String(kelurahan).trim(), alamat: String(alamat).trim(), createdAt: new Date() }
      await db.collection('users').insertOne(u)
      const token = signToken({ id: u.id, role: u.role })
      return handleCORS(NextResponse.json({ token, user: { id: u.id, name: u.name, username: u.username, role: u.role, kota: u.kota, kecamatan: u.kecamatan, kelurahan: u.kelurahan, alamat: u.alamat } }))
    }
    if (route === '/auth/login' && method === 'POST') {
      const { username, password } = await request.json()
      const u = await db.collection('users').findOne({ username: (username || '').toLowerCase() })
      if (!u || !verifyPassword(password, u.passwordHash)) return handleCORS(NextResponse.json({ error: 'Username atau password salah' }, { status: 401 }))
      if (u.status === 'suspended') return handleCORS(NextResponse.json({ error: 'Akun Anda ditangguhkan' }, { status: 403 }))
      const token = signToken({ id: u.id, role: u.role })
      return handleCORS(NextResponse.json({ token, user: { id: u.id, name: u.name, username: u.username, role: u.role, kota: u.kota || null, kecamatan: u.kecamatan || null, kelurahan: u.kelurahan || null, scopeKota: u.scopeKota || null, scopeKecamatan: u.scopeKecamatan || null, scopeKelurahan: u.scopeKelurahan || null } }))
    }
    if (route === '/auth/me' && method === 'GET') {
      const user = await getUserFromRequest(request, db)
      if (!user) return handleCORS(NextResponse.json({ error: 'Unauthorized' }, { status: 401 }))
      return handleCORS(NextResponse.json({ user }))
    }

    if (route === '/auth/forgot-password' && method === 'POST') {
      const { username } = await request.json()
      const u = await db.collection('users').findOne({ username: (username || '').toLowerCase() })
      if (!u) return handleCORS(NextResponse.json({ error: 'Username tidak terdaftar' }, { status: 404 }))
      const token = crypto.randomBytes(24).toString('hex')
      await db.collection('password_resets').insertOne({ token, userId: u.id, expiresAt: Date.now() + 60 * 60 * 1000, createdAt: new Date() })
      // NOTE: Pengiriman notifikasi di-MOCK untuk mode demo — token dikembalikan langsung.
      return handleCORS(NextResponse.json({ ok: true, demo: true, token }))
    }
    if (route === '/auth/reset-password' && method === 'POST') {
      const { token, newPassword } = await request.json()
      if (!token || !newPassword || newPassword.length < 4) return handleCORS(NextResponse.json({ error: 'Token & password (min 4 karakter) wajib diisi' }, { status: 400 }))
      const rec = await db.collection('password_resets').findOne({ token })
      if (!rec || rec.expiresAt < Date.now()) return handleCORS(NextResponse.json({ error: 'Token tidak valid atau kedaluwarsa' }, { status: 400 }))
      await db.collection('users').updateOne({ id: rec.userId }, { $set: { passwordHash: hashPassword(newPassword) } })
      await db.collection('password_resets').deleteOne({ token })
      return handleCORS(NextResponse.json({ ok: true }))
    }

    // ---------- MEMBERS ----------
    if (route === '/members' && method === 'GET') {
      const user = await getUserFromRequest(request, db)
      if (!user) return handleCORS(NextResponse.json({ error: 'Unauthorized' }, { status: 401 }))
      const members = await db.collection('members').find({ userId: user.id }).sort({ createdAt: 1 }).toArray()
      const out = []
      for (const m of members) { const { _id, ...rest } = m; const age = calcAge(rest.dob); out.push({ ...rest, age, instruments: await instrumentsForAge(db, age) }) }
      return handleCORS(NextResponse.json(out))
    }
    if (route === '/members' && method === 'POST') {
      const user = await getUserFromRequest(request, db)
      if (!user) return handleCORS(NextResponse.json({ error: 'Unauthorized' }, { status: 401 }))
      const { fullName, gender, dob, relationship } = await request.json()
      if (!fullName || !gender || !dob || !relationship) return handleCORS(NextResponse.json({ error: 'Semua field wajib diisi' }, { status: 400 }))
      const member = { id: uuidv4(), userId: user.id, fullName, gender, dob, relationship, createdAt: new Date() }
      await db.collection('members').insertOne(member)
      const { _id, ...m } = member; const age = calcAge(m.dob)
      return handleCORS(NextResponse.json({ ...m, age, instruments: await instrumentsForAge(db, age) }))
    }
    if (route.startsWith('/members/') && method === 'PUT') {
      const user = await getUserFromRequest(request, db)
      if (!user) return handleCORS(NextResponse.json({ error: 'Unauthorized' }, { status: 401 }))
      const id = path[1]; const body = await request.json(); const update = {}
      for (const k of ['fullName', 'gender', 'dob', 'relationship']) if (body[k] !== undefined) update[k] = body[k]
      await db.collection('members').updateOne({ id, userId: user.id }, { $set: update })
      const m = await db.collection('members').findOne({ id, userId: user.id })
      if (!m) return handleCORS(NextResponse.json({ error: 'Anggota tidak ditemukan' }, { status: 404 }))
      const { _id, ...rest } = m; const age = calcAge(rest.dob)
      return handleCORS(NextResponse.json({ ...rest, age, instruments: await instrumentsForAge(db, age) }))
    }
    if (route.startsWith('/members/') && method === 'DELETE') {
      const user = await getUserFromRequest(request, db)
      if (!user) return handleCORS(NextResponse.json({ error: 'Unauthorized' }, { status: 401 }))
      const id = path[1]
      await db.collection('members').deleteOne({ id, userId: user.id })
      await db.collection('assessments').deleteMany({ memberId: id, userId: user.id })
      return handleCORS(NextResponse.json({ ok: true }))
    }

    // ---------- QUESTIONNAIRE ----------
    if (route.startsWith('/questionnaire/') && method === 'GET') {
      const inst = await getInstrument(db, path[1])
      if (!inst) return handleCORS(NextResponse.json({ error: 'Kuesioner tidak ditemukan' }, { status: 404 }))
      return handleCORS(NextResponse.json(publicQuestionnaire(inst)))
    }

    // ---------- ASSESSMENTS ----------
    if (route === '/assessments' && method === 'POST') {
      const user = await getUserFromRequest(request, db)
      if (!user) return handleCORS(NextResponse.json({ error: 'Unauthorized' }, { status: 401 }))
      const { memberId, instrumentCode, answers } = await request.json()
      const member = await db.collection('members').findOne({ id: memberId, userId: user.id })
      if (!member) return handleCORS(NextResponse.json({ error: 'Anggota tidak ditemukan' }, { status: 404 }))
      const age = calcAge(member.dob)
      const inst = await getInstrument(db, instrumentCode)
      if (!inst) return handleCORS(NextResponse.json({ error: 'Kuesioner tidak valid' }, { status: 400 }))
      const result = computeScore(inst, answers)
      const assessment = { id: uuidv4(), userId: user.id, username: user.username, kota: user.kota || null, kecamatan: user.kecamatan || null, kelurahan: user.kelurahan || null, memberId, memberName: member.fullName, memberAge: age, memberGender: member.gender, instrumentCode, instrumentName: inst.name, family: inst.family, answers, result, createdAt: new Date() }
      await db.collection('assessments').insertOne(assessment)
      if (result.redFlag) {
        const { type, severity } = alertTypeFor(result)
        await db.collection('alerts').insertOne({ id: uuidv4(), assessmentId: assessment.id, userId: user.id, username: user.username, kota: user.kota || null, kecamatan: user.kecamatan || null, kelurahan: user.kelurahan || null, memberName: member.fullName, memberAge: age, instrumentCode, instrumentName: inst.name, type, severity, category: result.overallCategory, status: 'New', createdAt: new Date() })
      }
      const { _id, ...clean } = assessment
      return handleCORS(NextResponse.json(clean))
    }
    if (route === '/assessments' && method === 'GET') {
      const user = await getUserFromRequest(request, db)
      if (!user) return handleCORS(NextResponse.json({ error: 'Unauthorized' }, { status: 401 }))
      const url = new URL(request.url); const memberId = url.searchParams.get('memberId')
      const filter = { userId: user.id }; if (memberId) filter.memberId = memberId
      const list = await db.collection('assessments').find(filter).sort({ createdAt: -1 }).toArray()
      return handleCORS(NextResponse.json(list.map(({ _id, ...a }) => a)))
    }
    if (route.startsWith('/assessments/') && method === 'GET') {
      const user = await getUserFromRequest(request, db)
      if (!user) return handleCORS(NextResponse.json({ error: 'Unauthorized' }, { status: 401 }))
      const a = await db.collection('assessments').findOne({ id: path[1], userId: user.id })
      if (!a) return handleCORS(NextResponse.json({ error: 'Tidak ditemukan' }, { status: 404 }))
      const { _id, ...clean } = a
      return handleCORS(NextResponse.json(clean))
    }

    if (route === '/referrals' && method === 'GET') {
      const list = await db.collection('referrals').find({}).toArray()
      return handleCORS(NextResponse.json(list.map(({ _id, ...r }) => r)))
    }

    // ---------- ARTICLES (public) ----------
    if (route === '/articles' && method === 'GET') {
      const list = await db.collection('articles').find({ status: 'published' }).sort({ createdAt: -1 }).toArray()
      return handleCORS(NextResponse.json(list.map(({ _id, content, ...a }) => a)))
    }
    if (route.startsWith('/articles/') && method === 'GET') {
      const key = path[1]
      const a = await db.collection('articles').findOne({ status: 'published', $or: [{ id: key }, { slug: key }] })
      if (!a) return handleCORS(NextResponse.json({ error: 'Artikel tidak ditemukan' }, { status: 404 }))
      const { _id, ...clean } = a
      return handleCORS(NextResponse.json(clean))
    }

    // ---------- IMAGES (public serve) ----------
    if (route.startsWith('/images/') && method === 'GET') {
      const img = await db.collection('images').findOne({ id: path[1] })
      if (!img) return handleCORS(NextResponse.json({ error: 'Gambar tidak ditemukan' }, { status: 404 }))
      const buf = Buffer.from(img.data, 'base64')
      return new NextResponse(buf, { status: 200, headers: { 'Content-Type': img.contentType || 'image/jpeg', 'Cache-Control': 'public, max-age=31536000, immutable' } })
    }

    // ---------- FEEDBACK (user) ----------
    if (route === '/feedback' && method === 'POST') {
      const user = await getUserFromRequest(request, db)
      if (!user) return handleCORS(NextResponse.json({ error: 'Unauthorized' }, { status: 401 }))
      const { message, rating, category } = await request.json()
      if (!message || !message.trim()) return handleCORS(NextResponse.json({ error: 'Pesan feedback wajib diisi' }, { status: 400 }))
      const fb = { id: uuidv4(), userId: user.id, username: user.username, name: user.name, message: message.trim(), rating: rating || null, category: category || 'Umum', status: 'Baru', reply: '', createdAt: new Date() }
      await db.collection('feedback').insertOne(fb)
      const { _id, ...clean } = fb
      return handleCORS(NextResponse.json(clean))
    }
    if (route === '/feedback' && method === 'GET') {
      const user = await getUserFromRequest(request, db)
      if (!user) return handleCORS(NextResponse.json({ error: 'Unauthorized' }, { status: 401 }))
      const list = await db.collection('feedback').find({ userId: user.id }).sort({ createdAt: -1 }).toArray()
      return handleCORS(NextResponse.json(list.map(({ _id, ...f }) => f)))
    }

    // =================== ADMIN ===================
    if (route.startsWith('/admin/')) {
      const user = await getUserFromRequest(request, db)
      if (!user) return handleCORS(NextResponse.json({ error: 'Unauthorized' }, { status: 401 }))
      if (!isAdmin(user)) return handleCORS(NextResponse.json({ error: 'Akses ditolak (bukan admin)' }, { status: 403 }))

      // Scoped admins (KUA/PA) may ONLY access dashboard stats & red flag alerts
      const scopedAllowed = route === '/admin/stats' || route === '/admin/alerts' || route.startsWith('/admin/alerts/') || route === '/admin/assessments' || route.startsWith('/admin/assessments/') || route === '/admin/assessment-accounts' || route === '/admin/report' || route === '/admin/report/families'
      if (!isSuperAdmin(user) && !scopedAllowed) return handleCORS(NextResponse.json({ error: 'Akses ditolak (di luar wilayah tugas Anda)' }, { status: 403 }))

      if (route === '/admin/stats' && method === 'GET') {
        const url = new URL(request.url); const range = url.searchParams.get('range') || 'daily'
        const qKota = url.searchParams.get('kota'); const qKec = url.searchParams.get('kecamatan'); const qKel = url.searchParams.get('kelurahan')
        // Base region filter: enforced scope for scoped admins, manual for super_admin
        const regionFilter = { ...scopeFilterFor(user) }
        const userRegionFilter = { ...userScopeFilterFor(user) }
        if (isSuperAdmin(user)) {
          if (qKota && qKota !== 'all') { regionFilter.kota = qKota; userRegionFilter.kota = qKota }
          if (qKec && qKec !== 'all') { regionFilter.kecamatan = qKec; userRegionFilter.kecamatan = qKec }
          if (qKel && qKel !== 'all') { regionFilter.kelurahan = qKel; userRegionFilter.kelurahan = qKel }
        }
        const assessments = await db.collection('assessments').find(regionFilter).toArray()
        const total = assessments.length
        const dist = { Normal: 0, Ambang: 0, Abnormal: 0 }
        assessments.forEach(a => { dist[levelOf(a.result?.overallCategory)]++ })
        const trend = buildTrend(assessments, range)
        const alerts = await db.collection('alerts').find(regionFilter).toArray()
        const alertStatus = { New: 0, 'Under Review': 0, Referred: 0, Resolved: 0 }
        alerts.forEach(a => { if (a.status in alertStatus) alertStatus[a.status]++ })
        const totalUsers = await db.collection('users').countDocuments({ role: 'user', ...userRegionFilter })
        let memberFilter = {}
        if (Object.keys(userRegionFilter).length) {
          const scopedUsers = await db.collection('users').find({ role: 'user', ...userRegionFilter }).project({ id: 1 }).toArray()
          memberFilter = { userId: { $in: scopedUsers.map(u => u.id) } }
        }
        const totalMembers = await db.collection('members').countDocuments(memberFilter)
        const newFeedback = isSuperAdmin(user) ? await db.collection('feedback').countDocuments({ status: 'Baru' }) : 0
        // Region comparison tailored to role
        let regionField = null, byKota = [], byKecamatan = [], byKelurahan = []
        if (isSuperAdmin(user)) {
          byKota = groupRegion(assessments, 'kota'); byKecamatan = groupRegion(assessments, 'kecamatan'); byKelurahan = groupRegion(assessments, 'kelurahan')
          regionField = (qKec && qKec !== 'all') ? 'kelurahan' : (qKota && qKota !== 'all') ? 'kecamatan' : 'kota'
        } else if (user.role === 'admin_pa') { regionField = 'kecamatan'; byKecamatan = groupRegion(assessments, 'kecamatan'); byKelurahan = groupRegion(assessments, 'kelurahan') }
        else if (user.role === 'admin_kua') { regionField = 'kelurahan'; byKelurahan = groupRegion(assessments, 'kelurahan') }
        else if (user.role === 'admin_mudin') { regionField = null }
        // Filter option lists (super_admin only), cascading by current selection
        let kotaList = [], kecamatanList = [], kelurahanList = []
        if (isSuperAdmin(user)) {
          kotaList = (await db.collection('users').distinct('kota', { role: 'user', kota: { $nin: [null, ''] } })).sort()
          const kecFilter = { role: 'user', kecamatan: { $nin: [null, ''] } }
          if (qKota && qKota !== 'all') kecFilter.kota = qKota
          kecamatanList = (await db.collection('users').distinct('kecamatan', kecFilter)).sort()
          const kelFilter = { role: 'user', kelurahan: { $nin: [null, ''] } }
          if (qKota && qKota !== 'all') kelFilter.kota = qKota
          if (qKec && qKec !== 'all') kelFilter.kecamatan = qKec
          kelurahanList = (await db.collection('users').distinct('kelurahan', kelFilter)).sort()
        }
        const scope = { role: user.role, scopeKota: user.scopeKota || null, scopeKecamatan: user.scopeKecamatan || null, scopeKelurahan: user.scopeKelurahan || null }
        return handleCORS(NextResponse.json({ total, distribution: dist, trend, alertStatus, newAlerts: alertStatus['New'], totalUsers, totalMembers, newFeedback, scope, regionComparison: { field: regionField, byKota, byKecamatan, byKelurahan }, filters: { kotaList, kecamatanList, kelurahanList } }))
      }

      if (route === '/admin/alerts' && method === 'GET') {
        const url = new URL(request.url); const status = url.searchParams.get('status')
        const qKota = url.searchParams.get('kota'); const qKec = url.searchParams.get('kecamatan'); const qKel = url.searchParams.get('kelurahan')
        const filter = { ...scopeFilterFor(user) }
        if (isSuperAdmin(user)) {
          if (qKota && qKota !== 'all') filter.kota = qKota
          if (qKec && qKec !== 'all') filter.kecamatan = qKec
          if (qKel && qKel !== 'all') filter.kelurahan = qKel
        }
        if (status && status !== 'all') filter.status = status
        const list = await db.collection('alerts').find(filter).sort({ createdAt: -1 }).toArray()
        return handleCORS(NextResponse.json(list.map(({ _id, ...a }) => a)))
      }
      if (route.startsWith('/admin/alerts/') && method === 'PATCH') {
        const id = path[2]; const { status, note } = await request.json()
        const valid = ['New', 'Under Review', 'Referred', 'Resolved']
        if (!valid.includes(status)) return handleCORS(NextResponse.json({ error: 'Status tidak valid' }, { status: 400 }))
        await db.collection('alerts').updateOne({ id }, { $set: { status, note: note || '', updatedAt: new Date(), handledBy: user.name } })
        await audit(db, user, 'Ubah Status Alert', `Alert ${id} -> ${status}`)
        const a = await db.collection('alerts').findOne({ id })
        const { _id, ...clean } = a
        return handleCORS(NextResponse.json(clean))
      }
      if (route.startsWith('/admin/alerts/') && method === 'GET') {
        const a = await db.collection('alerts').findOne({ id: path[2] })
        if (!a) return handleCORS(NextResponse.json({ error: 'Tidak ditemukan' }, { status: 404 }))
        const assessment = await db.collection('assessments').findOne({ id: a.assessmentId })
        const { _id, ...ca } = a
        return handleCORS(NextResponse.json({ ...ca, assessment: assessment ? (({ _id, ...r }) => r)(assessment) : null }))
      }

      // ---------- ALL ASSESSMENT RESULTS (super_admin: all regions, scoped admins: own region) ----------
      if (route === '/admin/assessments' && method === 'GET') {
        const url = new URL(request.url)
        const filter = await buildAssessmentFilter(db, user, url)
        const level = url.searchParams.get('level')
        const { page, limit } = pageParams(url, 20)
        const all = await db.collection('assessments').find(filter).project({ _id: 0, answers: 0 }).sort({ createdAt: -1 }).toArray()
        const summary = { total: all.length, Normal: 0, Ambang: 0, Abnormal: 0, redFlag: 0 }
        all.forEach(a => { summary[levelOf(a.result?.overallCategory)]++; if (a.result?.redFlag) summary.redFlag++ })
        const filtered = level && level !== 'all' ? all.filter(a => levelOf(a.result?.overallCategory) === level) : all
        const total = filtered.length
        const pages = Math.max(1, Math.ceil(total / limit))
        const items = await enrichAssessments(db, filtered.slice((page - 1) * limit, page * limit))
        const instruments = (await db.collection('instruments').find({}).project({ _id: 0, code: 1, name: 1 }).toArray())
        const filters = await assessmentFilterLists(db, user, url)
        return handleCORS(NextResponse.json({ items, total, page, pages, limit, summary, filters, instruments }))
      }
      if (route.startsWith('/admin/assessments/') && method === 'GET') {
        const a = await db.collection('assessments').findOne({ id: path[2], ...scopeFilterFor(user) })
        if (!a) return handleCORS(NextResponse.json({ error: 'Hasil asesmen tidak ditemukan' }, { status: 404 }))
        const [enriched] = await enrichAssessments(db, [a])
        const holder = safeUser(await db.collection('users').findOne({ id: a.userId }))
        const familyMembers = await db.collection('members').find({ userId: a.userId }).project({ _id: 0 }).sort({ createdAt: 1 }).toArray()
        const famAssess = await db.collection('assessments').find({ userId: a.userId }).project({ _id: 0, answers: 0 }).sort({ createdAt: -1 }).toArray()
        const family = familyMembers.map(m => {
          const list = famAssess.filter(x => x.memberId === m.id)
          return { id: m.id, fullName: m.fullName, gender: m.gender, dob: m.dob, age: calcAge(m.dob), relationship: m.relationship, isCurrent: m.id === a.memberId, assessmentCount: list.length, redFlagCount: list.filter(x => x.result?.redFlag).length, latest: list[0] ? briefAssessment(list[0]) : null }
        })
        const memberHistory = famAssess.filter(x => x.memberId === a.memberId).map(briefAssessment)
        const inst = await getInstrument(db, a.instrumentCode)
        const answers = a.answers || {}
        const answerDetail = inst ? inst.items.map(it => {
          const v = answers[it.id] ?? answers[String(it.id)]
          const opt = (inst.options || []).find(o => Number(o.value) === Number(v))
          return { id: it.id, text: it.text, value: v ?? null, label: opt?.label || null }
        }) : []
        const member = familyMembers.find(m => m.id === a.memberId) || null
        return handleCORS(NextResponse.json({
          ...enriched, result: a.result, answerDetail,
          account: holder ? { id: holder.id, name: holder.name, username: holder.username, alamat: holder.alamat || null, kota: holder.kota || null, kecamatan: holder.kecamatan || null, kelurahan: holder.kelurahan || null, status: holder.status || 'active', createdAt: holder.createdAt } : enriched.account,
          member: member ? { id: member.id, fullName: member.fullName, gender: member.gender, dob: member.dob, age: calcAge(member.dob), relationship: member.relationship } : null,
          family, memberHistory,
        }))
      }
      // ---------- REPORT (download data for Excel/PDF; region-scoped for scoped admins) ----------
      if (route === '/admin/report/families' && method === 'GET') {
        const url = new URL(request.url)
        const q = (url.searchParams.get('q') || '').trim()
        const filter = { ...scopeFilterFor(user) }
        const rows = await db.collection('assessments').aggregate([
          { $match: filter },
          { $group: { _id: '$userId', count: { $sum: 1 }, last: { $max: '$createdAt' } } },
          { $sort: { last: -1 } },
        ]).toArray()
        const users = await db.collection('users').find({ id: { $in: rows.map(r => r._id) } }).project({ _id: 0, id: 1, name: 1, username: 1, kota: 1, kecamatan: 1, kelurahan: 1, alamat: 1 }).toArray()
        const uMap = Object.fromEntries(users.map(u => [u.id, u]))
        const re = q ? new RegExp(escRe(q), 'i') : null
        const items = rows.map(r => ({ ...(uMap[r._id] || { id: r._id, name: null, username: null }), assessmentCount: r.count, lastAssessmentAt: r.last }))
          .filter(x => !re || re.test(x.name || '') || re.test(x.username || ''))
          .slice(0, 20)
        return handleCORS(NextResponse.json({ items }))
      }
      if (route === '/admin/report' && method === 'GET') {
        const url = new URL(request.url)
        const filter = await buildAssessmentFilter(db, user, url)
        const level = url.searchParams.get('level')
        const includeAnswers = url.searchParams.get('includeAnswers') === '1'
        const projection = includeAnswers ? { _id: 0 } : { _id: 0, answers: 0 }
        let all = await db.collection('assessments').find(filter).project(projection).sort({ createdAt: 1 }).toArray()
        if (level && level !== 'all') all = all.filter(a => levelOf(a.result?.overallCategory) === level)
        const totalMatched = all.length
        const truncated = all.length > REPORT_MAX_ROWS
        if (truncated) all = all.slice(all.length - REPORT_MAX_ROWS)
        const enriched = await enrichAssessments(db, all)
        const instCache = {}
        if (includeAnswers) for (const code of [...new Set(all.map(a => a.instrumentCode))]) instCache[code] = await getInstrument(db, code)
        const items = enriched.map((e, i) => ({
          ...e, no: i + 1,
          aspects: aspectsOf(all[i].result),
          recommendations: all[i].result?.recommendations || [],
          answers: includeAnswers ? answerDetailOf(instCache[all[i].instrumentCode], all[i].answers) : undefined,
        }))
        // Summary
        const blank = () => ({ total: 0, Normal: 0, Ambang: 0, Abnormal: 0, redFlag: 0 })
        const summary = { ...blank(), accounts: new Set(items.map(x => x.account?.id)).size, people: new Set(items.map(x => x.memberId)).size }
        const byInst = {}; const byRegion = {}
        for (const x of items) {
          const lv = x.level
          summary.total++; summary[lv]++; if (x.redFlag) summary.redFlag++
          const ik = x.instrumentCode; byInst[ik] = byInst[ik] || { code: ik, name: x.instrumentName, ...blank() }
          byInst[ik].total++; byInst[ik][lv]++; if (x.redFlag) byInst[ik].redFlag++
          const rk = `${x.kota || '-'}|${x.kecamatan || '-'}|${x.kelurahan || '-'}`
          byRegion[rk] = byRegion[rk] || { kota: x.kota || '-', kecamatan: x.kecamatan || '-', kelurahan: x.kelurahan || '-', ...blank() }
          byRegion[rk].total++; byRegion[rk][lv]++; if (x.redFlag) byRegion[rk].redFlag++
        }
        const uid = url.searchParams.get('userId')
        let family = null
        if (uid && uid !== 'all') { const fu = await db.collection('users').findOne({ id: uid }); if (fu) family = { id: fu.id, name: fu.name, username: fu.username, alamat: fu.alamat || null, kota: fu.kota || null, kecamatan: fu.kecamatan || null, kelurahan: fu.kelurahan || null } }
        const instDoc = url.searchParams.get('instrument') && url.searchParams.get('instrument') !== 'all' ? await db.collection('instruments').findOne({ code: url.searchParams.get('instrument') }) : null
        const meta = {
          generatedAt: new Date(), generatedBy: { name: user.name, username: user.username, role: user.role },
          scope: scopeLabelFor(user),
          period: { from: filter.createdAt?.$gte || null, to: filter.createdAt?.$lte || null },
          region: { kota: filter.kota || null, kecamatan: filter.kecamatan || null, kelurahan: filter.kelurahan || null },
          family, instrument: instDoc ? instDoc.name : null, level: level && level !== 'all' ? level : null,
          redFlag: url.searchParams.get('redFlag') || 'all', includeAnswers, totalMatched, truncated, maxRows: REPORT_MAX_ROWS,
        }
        await audit(db, user, 'Unduh Laporan Asesmen', `${items.length} hasil • ${meta.scope}${family ? ` • keluarga ${family.name}` : ''}`)
        return handleCORS(NextResponse.json({
          meta, summary,
          byInstrument: Object.values(byInst).sort((a, b) => b.total - a.total),
          byRegion: Object.values(byRegion).sort((a, b) => a.kota.localeCompare(b.kota) || a.kecamatan.localeCompare(b.kecamatan) || a.kelurahan.localeCompare(b.kelurahan)),
          items,
        }))
      }

      if (route === '/admin/assessment-accounts' && method === 'GET') {
        const url = new URL(request.url)
        const filter = await buildAssessmentFilter(db, user, url)
        const level = url.searchParams.get('level')
        const { page, limit } = pageParams(url, 10)
        let all = await db.collection('assessments').find(filter).project({ _id: 0, answers: 0 }).sort({ createdAt: -1 }).toArray()
        if (level && level !== 'all') all = all.filter(a => levelOf(a.result?.overallCategory) === level)
        const orderedIds = []; const seen = new Set()
        for (const a of all) if (!seen.has(a.userId)) { seen.add(a.userId); orderedIds.push(a.userId) }
        const total = orderedIds.length
        const pages = Math.max(1, Math.ceil(total / limit))
        const pageIds = orderedIds.slice((page - 1) * limit, page * limit)
        const [users, members, accAssess] = await Promise.all([
          db.collection('users').find({ id: { $in: pageIds } }).project({ _id: 0, passwordHash: 0 }).toArray(),
          db.collection('members').find({ userId: { $in: pageIds } }).project({ _id: 0 }).sort({ createdAt: 1 }).toArray(),
          db.collection('assessments').find({ userId: { $in: pageIds }, ...scopeFilterFor(user) }).project({ _id: 0, answers: 0 }).sort({ createdAt: -1 }).toArray(),
        ])
        const uMap = Object.fromEntries(users.map(u => [u.id, u]))
        const items = pageIds.map(uid => {
          const u = uMap[uid]; const accList = accAssess.filter(x => x.userId === uid)
          const mem = members.filter(m => m.userId === uid).map(m => {
            const list = accList.filter(x => x.memberId === m.id)
            return { id: m.id, fullName: m.fullName, gender: m.gender, age: calcAge(m.dob), relationship: m.relationship, assessmentCount: list.length, redFlagCount: list.filter(x => x.result?.redFlag).length, latest: list[0] ? briefAssessment(list[0]) : null }
          })
          const fallback = accList[0] || all.find(x => x.userId === uid)
          return {
            account: u ? { id: u.id, name: u.name, username: u.username, alamat: u.alamat || null, kota: u.kota || null, kecamatan: u.kecamatan || null, kelurahan: u.kelurahan || null, status: u.status || 'active' } : { id: uid, name: null, username: fallback?.username || null, kota: fallback?.kota || null, kecamatan: fallback?.kecamatan || null, kelurahan: fallback?.kelurahan || null },
            memberCount: mem.length, assessmentCount: accList.length, redFlagCount: accList.filter(x => x.result?.redFlag).length, lastAssessmentAt: accList[0]?.createdAt || null,
            members: mem,
          }
        })
        return handleCORS(NextResponse.json({ items, total, page, pages, limit }))
      }

      if (route === '/admin/instruments' && method === 'GET') {
        const list = await db.collection('instruments').find({}).toArray()
        return handleCORS(NextResponse.json(list.map(({ _id, ...i }) => i)))
      }
      if (route.startsWith('/admin/instruments/') && method === 'GET') {
        const inst = await getInstrument(db, path[2])
        if (!inst) return handleCORS(NextResponse.json({ error: 'Tidak ditemukan' }, { status: 404 }))
        return handleCORS(NextResponse.json(inst))
      }
      if (route.startsWith('/admin/instruments/') && method === 'PUT') {
        const code = path[2]; const body = await request.json()
        const allowed = {}
        for (const k of ['name', 'instruction', 'items', 'options', 'cutoffs', 'recommendations', 'severityBands', 'redFlagSeverities', 'threshold', 'suicideItem']) if (body[k] !== undefined) allowed[k] = body[k]
        await db.collection('instruments').updateOne({ code }, { $set: allowed })
        await audit(db, user, 'Ubah Master Kuesioner', `Instrumen ${code} diperbarui`)
        const inst = await getInstrument(db, code)
        return handleCORS(NextResponse.json(inst))
      }

      if (route === '/admin/age-rules' && method === 'GET') {
        const ar = await db.collection('age_rules').findOne({ id: 'default' })
        const { _id, ...clean } = ar
        return handleCORS(NextResponse.json(clean))
      }
      if (route === '/admin/age-rules' && method === 'PUT') {
        const { rules } = await request.json()
        await db.collection('age_rules').updateOne({ id: 'default' }, { $set: { rules } })
        await audit(db, user, 'Ubah Aturan Usia', `${rules?.length || 0} aturan`)
        const ar = await db.collection('age_rules').findOne({ id: 'default' })
        const { _id, ...clean } = ar
        return handleCORS(NextResponse.json(clean))
      }

      if (route === '/admin/audit-logs' && method === 'GET') {
        const list = await db.collection('audit_logs').find({}).sort({ createdAt: -1 }).limit(50).toArray()
        return handleCORS(NextResponse.json(list.map(({ _id, ...l }) => l)))
      }

      if (route === '/admin/referrals' && method === 'GET') {
        const list = await db.collection('referrals').find({}).toArray()
        return handleCORS(NextResponse.json(list.map(({ _id, ...r }) => r)))
      }
      if (route === '/admin/referrals' && method === 'POST') {
        const { name, type, contact, note } = await request.json()
        const doc = { id: uuidv4(), name, type, contact, note }
        await db.collection('referrals').insertOne(doc)
        await audit(db, user, 'Tambah Rujukan', name)
        return handleCORS(NextResponse.json(doc))
      }
      if (route.startsWith('/admin/referrals/') && method === 'DELETE') {
        await db.collection('referrals').deleteOne({ id: path[2] })
        await audit(db, user, 'Hapus Rujukan', path[2])
        return handleCORS(NextResponse.json({ ok: true }))
      }

      // ---- Admin account management (super_admin only) ----
      if (route === '/admin/admins' && method === 'GET') {
        const admins = await db.collection('users').find({ role: { $in: ADMIN_ROLES } }).sort({ createdAt: 1 }).toArray()
        return handleCORS(NextResponse.json(admins.map(({ _id, passwordHash, ...a }) => ({ ...a, status: a.status || 'active' }))))
      }
      if (route === '/admin/admins' && method === 'POST') {
        const { name, username, password, role, scopeKota, scopeKecamatan, scopeKelurahan } = await request.json()
        if (!name || !username || !password) return handleCORS(NextResponse.json({ error: 'Nama, username, dan password wajib diisi' }, { status: 400 }))
        if (!SCOPED_ADMIN_ROLES.includes(role)) return handleCORS(NextResponse.json({ error: 'Peran admin tidak valid (pilih admin_kua, admin_pa, atau admin_mudin)' }, { status: 400 }))
        if (role === 'admin_kua' && !scopeKecamatan) return handleCORS(NextResponse.json({ error: 'Admin KUA wajib memiliki wilayah kecamatan' }, { status: 400 }))
        if (role === 'admin_pa' && !scopeKota) return handleCORS(NextResponse.json({ error: 'Admin PA wajib memiliki wilayah kota' }, { status: 400 }))
        if (role === 'admin_mudin' && !scopeKelurahan) return handleCORS(NextResponse.json({ error: 'Admin Mudin wajib memiliki wilayah kelurahan/desa' }, { status: 400 }))
        const existing = await db.collection('users').findOne({ username: username.toLowerCase() })
        if (existing) return handleCORS(NextResponse.json({ error: 'Username sudah digunakan' }, { status: 400 }))
        const doc = { id: uuidv4(), name, username: username.toLowerCase(), passwordHash: hashPassword(password), role, status: 'active', scopeKota: role === 'admin_pa' ? String(scopeKota).trim() : null, scopeKecamatan: role === 'admin_kua' ? String(scopeKecamatan).trim() : null, scopeKelurahan: role === 'admin_mudin' ? String(scopeKelurahan).trim() : null, createdAt: new Date() }
        await db.collection('users').insertOne(doc)
        await audit(db, user, 'Buat Akun Admin', `${username} (${role})`)
        const { _id, passwordHash, ...clean } = doc
        return handleCORS(NextResponse.json(clean))
      }
      if (route.startsWith('/admin/admins/') && method === 'DELETE') {
        const id = path[2]
        const target = await db.collection('users').findOne({ id })
        if (!target) return handleCORS(NextResponse.json({ error: 'Admin tidak ditemukan' }, { status: 404 }))
        if (target.role === 'super_admin') return handleCORS(NextResponse.json({ error: 'Super admin tidak dapat dihapus' }, { status: 400 }))
        await db.collection('users').deleteOne({ id })
        await audit(db, user, 'Hapus Akun Admin', `${target.username}`)
        return handleCORS(NextResponse.json({ ok: true }))
      }

      // ---- User Management ----
      if (route === '/admin/users' && method === 'GET') {
        const users = await db.collection('users').find({ role: 'user' }).sort({ createdAt: -1 }).toArray()
        const out = []
        for (const u of users) {
          const { _id, passwordHash, ...safe } = u
          const memberCount = await db.collection('members').countDocuments({ userId: u.id })
          const assessmentCount = await db.collection('assessments').countDocuments({ userId: u.id })
          out.push({ ...safe, status: safe.status || 'active', memberCount, assessmentCount })
        }
        return handleCORS(NextResponse.json(out))
      }
      if (route.startsWith('/admin/users/') && path[3] === 'reset-password' && method === 'POST') {
        const id = path[2]; const { newPassword } = await request.json()
        if (!newPassword || newPassword.length < 4) return handleCORS(NextResponse.json({ error: 'Password minimal 4 karakter' }, { status: 400 }))
        const target = await db.collection('users').findOne({ id })
        if (!target) return handleCORS(NextResponse.json({ error: 'User tidak ditemukan' }, { status: 404 }))
        await db.collection('users').updateOne({ id }, { $set: { passwordHash: hashPassword(newPassword) } })
        await audit(db, user, 'Reset Password User', `${target.username}`)
        return handleCORS(NextResponse.json({ ok: true }))
      }
      if (route.startsWith('/admin/users/') && method === 'PATCH') {
        const id = path[2]; const { status } = await request.json()
        if (!['active', 'suspended'].includes(status)) return handleCORS(NextResponse.json({ error: 'Status tidak valid' }, { status: 400 }))
        const target = await db.collection('users').findOne({ id })
        if (!target) return handleCORS(NextResponse.json({ error: 'User tidak ditemukan' }, { status: 404 }))
        await db.collection('users').updateOne({ id }, { $set: { status } })
        await audit(db, user, status === 'suspended' ? 'Suspend Akun User' : 'Aktifkan Akun User', `${target.username}`)
        const u = await db.collection('users').findOne({ id })
        const { _id, passwordHash, ...safe } = u
        return handleCORS(NextResponse.json(safe))
      }

      // ---- Feedback management ----
      if (route === '/admin/feedback' && method === 'GET') {
        const list = await db.collection('feedback').find({}).sort({ createdAt: -1 }).toArray()
        return handleCORS(NextResponse.json(list.map(({ _id, ...f }) => f)))
      }
      if (route.startsWith('/admin/feedback/') && method === 'PATCH') {
        const id = path[2]; const { status, reply } = await request.json()
        const upd = { updatedAt: new Date() }
        if (status) upd.status = status
        if (reply !== undefined) upd.reply = reply
        await db.collection('feedback').updateOne({ id }, { $set: upd })
        await audit(db, user, 'Kelola Feedback', `Feedback ${id} -> ${status || 'balasan diperbarui'}`)
        const f = await db.collection('feedback').findOne({ id })
        if (!f) return handleCORS(NextResponse.json({ error: 'Tidak ditemukan' }, { status: 404 }))
        const { _id, ...clean } = f
        return handleCORS(NextResponse.json(clean))
      }
      if (route.startsWith('/admin/feedback/') && method === 'DELETE') {
        await db.collection('feedback').deleteOne({ id: path[2] })
        return handleCORS(NextResponse.json({ ok: true }))
      }

      // ---- Articles management ----
      if (route === '/admin/articles' && method === 'GET') {
        const list = await db.collection('articles').find({}).sort({ createdAt: -1 }).toArray()
        return handleCORS(NextResponse.json(list.map(({ _id, ...a }) => a)))
      }
      if (route === '/admin/articles' && method === 'POST') {
        const { title, excerpt, coverImage, content, status } = await request.json()
        if (!title || !content) return handleCORS(NextResponse.json({ error: 'Judul dan konten wajib diisi' }, { status: 400 }))
        const doc = { id: uuidv4(), slug: slugify(title), title, excerpt: excerpt || '', coverImage: coverImage || '', content, status: status || 'draft', author: user.name, createdAt: new Date(), updatedAt: new Date() }
        await db.collection('articles').insertOne(doc)
        await audit(db, user, 'Buat Artikel', title)
        const { _id, ...clean } = doc
        return handleCORS(NextResponse.json(clean))
      }
      if (route.startsWith('/admin/articles/') && method === 'PUT') {
        const id = path[2]; const body = await request.json()
        const upd = { updatedAt: new Date() }
        for (const k of ['title', 'excerpt', 'coverImage', 'content', 'status']) if (body[k] !== undefined) upd[k] = body[k]
        await db.collection('articles').updateOne({ id }, { $set: upd })
        await audit(db, user, 'Ubah Artikel', body.title || id)
        const a = await db.collection('articles').findOne({ id })
        if (!a) return handleCORS(NextResponse.json({ error: 'Tidak ditemukan' }, { status: 404 }))
        const { _id, ...clean } = a
        return handleCORS(NextResponse.json(clean))
      }
      if (route.startsWith('/admin/articles/') && method === 'DELETE') {
        await db.collection('articles').deleteOne({ id: path[2] })
        await audit(db, user, 'Hapus Artikel', path[2])
        return handleCORS(NextResponse.json({ ok: true }))
      }

      // ---- Image upload (stored in MongoDB as base64) ----
      if (route === '/admin/upload' && method === 'POST') {
        const { dataUrl } = await request.json()
        const m = /^data:(.+?);base64,(.*)$/.exec(dataUrl || '')
        if (!m) return handleCORS(NextResponse.json({ error: 'Format gambar tidak valid' }, { status: 400 }))
        const contentType = m[1]; const data = m[2]
        if (!contentType.startsWith('image/')) return handleCORS(NextResponse.json({ error: 'File harus berupa gambar' }, { status: 400 }))
        if (data.length > 8 * 1024 * 1024) return handleCORS(NextResponse.json({ error: 'Ukuran gambar terlalu besar (maks ~5MB)' }, { status: 400 }))
        const id = uuidv4()
        await db.collection('images').insertOne({ id, contentType, data, createdAt: new Date() })
        return handleCORS(NextResponse.json({ id, url: `/api/images/${id}` }))
      }
    }

    return handleCORS(NextResponse.json({ error: `Route ${route} not found` }, { status: 404 }))
  } catch (error) {
    console.error('API Error:', error)
    return handleCORS(NextResponse.json({ error: 'Internal server error', detail: String(error) }, { status: 500 }))
  }
}

export const GET = handleRoute
export const POST = handleRoute
export const PUT = handleRoute
export const DELETE = handleRoute
export const PATCH = handleRoute
