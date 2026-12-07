import requests, os, uuid, sys, time
from datetime import datetime, timedelta, timezone
BASE = [l.split('=',1)[1].strip() for l in open('/app/.env') if l.startswith('NEXT_PUBLIC_BASE_URL')][0] + '/api'
P=F=0
def chk(name, cond, extra=''):
    global P,F
    if cond: P+=1; print('PASS', name)
    else: F+=1; print('FAIL', name, extra)
def H(t): return {'Authorization': f'Bearer {t}'} if t else {}
def get(p, t=None, **params): return requests.get(BASE+p, headers=H(t), params=params, timeout=60)
def post(p, body, t=None): return requests.post(BASE+p, json=body, headers=H(t), timeout=60)
def rsx(): return uuid.uuid4().hex[:6]

sfx = rsx()
admin = post('/auth/login', {'username':'admin','password':'admin123'}).json()['token']
created_admins=[]; created_users=[]
def reg(name, un, kota, kec, kel):
    r = post('/auth/register', {'name':name,'username':un,'password':'rahasia123','kota':kota,'kecamatan':kec,'kelurahan':kel,'alamat':'Jl. Melati No. 5'})
    assert r.status_code==200, r.text
    j=r.json(); created_users.append(j['user']['id']); return j['token'], j['user']['id']
def add_member(t, name, dob, rel):
    r = post('/members', {'fullName':name,'gender':'Laki-laki','dob':dob,'relationship':rel}, t); assert r.status_code==200, r.text; return r.json()
def submit(t, mid, code, val_fn):
    q = get('/questionnaire/'+code).json()
    ans = {str(i['id']): val_fn(i['id']) for i in q['items']}
    r = post('/assessments', {'memberId':mid,'instrumentCode':code,'answers':ans}, t); assert r.status_code==200, r.text; return r.json()

now = datetime.now(timezone.utc)
# ---- Setup data
tA, uA = reg(f'TEST_Siti Aminah {sfx}', f'test_siti_{sfx}', 'Kabupaten Jember','Ajung','Ajung')
tB, uB = reg(f'TEST_Budi Santoso {sfx}', f'test_budi_{sfx}', 'Kabupaten Banyuwangi','Genteng','Genteng Kulon')
tC, uC = reg(f'TEST_Dewi Lestari {sfx}', f'test_dewi_{sfx}', 'Kabupaten Jember','Kaliwates','Mangli')
mA1 = add_member(tA, 'TEST_Siti Aminah', '1990-05-10', 'Diri Sendiri')
mA2 = add_member(tA, 'TEST_Rafi Anak', (now - timedelta(days=365*6+30)).strftime('%Y-%m-%d'), 'Anak')
mA3 = add_member(tA, 'TEST_Nadia Remaja', (now - timedelta(days=365*14+30)).strftime('%Y-%m-%d'), 'Anak')
mB1 = add_member(tB, 'TEST_Budi Santoso', '1985-03-03', 'Diri Sendiri')
mC1 = add_member(tC, 'TEST_Dewi Lestari', '1992-07-07', 'Diri Sendiri')
a_ids=[]
a_ids.append(submit(tA, mA1['id'], 'phq9', lambda i: 3 if i==9 else 2)['id'])
time.sleep(0.05)
a_ids.append(submit(tA, mA1['id'], 'ghq12', lambda i: 0)['id'])
a_ids.append(submit(tA, mA2['id'], 'sdq_parent', lambda i: 0)['id'])
a_ids.append(submit(tA, mA3['id'], 'sdq_self', lambda i: 2)['id'])
a_ids.append(submit(tB, mB1['id'], 'phq9', lambda i: 0)['id'])
a_ids.append(submit(tC, mC1['id'], 'ghq12', lambda i: 3)['id'])
print('setup done', sfx)

# ---- 1. basic report
r = get('/admin/report', admin); chk('1 report 200', r.status_code==200, r.text[:200])
d = r.json()
chk('1 shape', all(k in d for k in ['meta','summary','byInstrument','byRegion','items']))
s=d['summary']; items=d['items']
chk('1 total==len(items)', s['total']==len(items))
chk('1 sum byInstrument', sum(x['total'] for x in d['byInstrument'])==s['total'])
chk('1 sum byRegion', sum(x['total'] for x in d['byRegion'])==s['total'])
chk('1 N+A+Ab==total', s['Normal']+s['Ambang']+s['Abnormal']==s['total'])
chk('1 accounts distinct', s['accounts']==len({i['account']['id'] for i in items}))
chk('1 people distinct', s['people']==len({i['memberId'] for i in items}))
chk('1 sorted ASC', all(items[i]['createdAt']<=items[i+1]['createdAt'] for i in range(len(items)-1)))
chk('1 no 1..n', [i['no'] for i in items]==list(range(1,len(items)+1)))
chk('1 no answers key by default', all('answers' not in i or i['answers'] is None for i in items))
chk('1 no passwordHash', 'passwordHash' not in r.text)
expected_asp={'sdq':6,'phq9':2,'ghq12':3}
ok=True; bad=[]
for i in items:
    fam=i['family']
    if len(i['aspects'])!=expected_asp[fam]: ok=False; bad.append((fam,len(i['aspects'])))
    if fam=='sdq' and 'Total Kesulitan (E+C+H+P)' not in [a['aspect'] for a in i['aspects']]: ok=False
    if not isinstance(i['recommendations'], list) or 'relationship' not in i or not i.get('account'): ok=False
chk('1 aspects/recs/relationship/account', ok, bad)
r2 = get('/admin/report', admin, includeAnswers='1'); d2=r2.json()
exp={'sdq':25,'phq9':9,'ghq12':12}
ok=all(isinstance(i.get('answers'),list) and len(i['answers'])==exp[i['family']] and all(set(['no','text','value','label'])<=set(a) for a in i['answers']) for i in d2['items'])
chk('1 includeAnswers lengths', ok)
chk('1 meta.includeAnswers', d2['meta']['includeAnswers'] is True)

# ---- 2. date range
fut=(now+timedelta(days=30)).strftime('%Y-%m-%d')
chk('2 from=future ->0', get('/admin/report',admin,**{'from':fut}).json()['summary']['total']==0)
chk('2 to=2000 ->0', get('/admin/report',admin,to='2000-01-01').json()['summary']['total']==0)
y=(now-timedelta(days=1)).strftime('%Y-%m-%d'); tm=(now+timedelta(days=1)).strftime('%Y-%m-%d')
rr=get('/admin/report',admin,**{'from':y,'to':tm}).json()
ids={i['id'] for i in rr['items']}
chk('2 yesterday..tomorrow includes new', set(a_ids)<=ids)
chk('2 meta.period', rr['meta']['period']['from'] is not None and rr['meta']['period']['to'] is not None)
iso_from=(now-timedelta(hours=1)).strftime('%Y-%m-%dT%H:%M:%S.000Z'); iso_to=(now+timedelta(hours=1)).strftime('%Y-%m-%dT%H:%M:%S.000Z')
chk('2 ISO range', set(a_ids)<={i['id'] for i in get('/admin/report',admin,**{'from':iso_from,'to':iso_to}).json()['items']})
chk('2 assessments from=future', get('/admin/assessments',admin,**{'from':fut}).json()['total']==0)
chk('2 assessments to=2000', get('/admin/assessments',admin,to='2000-01-01').json()['total']==0)
chk('2 assessments range', get('/admin/assessments',admin,**{'from':y,'to':tm}).json()['total']>=6)
chk('2 accounts from=future', get('/admin/assessment-accounts',admin,**{'from':fut}).json()['total']==0)
chk('2 accounts to=2000', get('/admin/assessment-accounts',admin,to='2000-01-01').json()['total']==0)
chk('2 accounts range', get('/admin/assessment-accounts',admin,**{'from':y,'to':tm}).json()['total']>=3)

# ---- 3. family
fr = get('/admin/report/families', admin, q='Siti Aminah'); chk('3 families 200', fr.status_code==200)
fi = fr.json()['items']
mine=[x for x in fi if x['id']==uA]
chk('3 families finds holder w/ assessmentCount 4', len(mine)==1 and mine[0]['assessmentCount']==4, fi)
chk('3 q username', any(x['id']==uA for x in get('/admin/report/families', admin, q=f'test_siti_{sfx}').json()['items']))
chk('3 max 20', len(get('/admin/report/families', admin).json()['items'])<=20)
fam=get('/admin/report', admin, userId=uA).json()
chk('3 userId only account', len(fam['items'])==4 and all(i['account']['id']==uA for i in fam['items']))
chk('3 meta.family', fam['meta']['family'] and fam['meta']['family']['id']==uA)

# ---- 4. region
rk=get('/admin/report',admin,kota='Kabupaten Banyuwangi').json()
chk('4 kota', rk['items'] and all(i['kota']=='Kabupaten Banyuwangi' for i in rk['items']) and rk['meta']['region']['kota']=='Kabupaten Banyuwangi')
rc=get('/admin/report',admin,kecamatan='Kaliwates').json()
chk('4 kecamatan', rc['items'] and all(i['kecamatan']=='Kaliwates' for i in rc['items']) and rc['meta']['region']['kecamatan']=='Kaliwates')
rl=get('/admin/report',admin,kelurahan='Mangli').json()
chk('4 kelurahan', rl['items'] and all(i['kelurahan']=='Mangli' for i in rl['items']) and rl['meta']['region']['kelurahan']=='Mangli')

# ---- 5. filters
ri=get('/admin/report',admin,instrument='phq9').json()
chk('5 instrument', ri['items'] and all(i['instrumentCode']=='phq9' for i in ri['items']) and ri['meta']['instrument'])
for lv in ['Normal','Ambang','Abnormal']:
    x=get('/admin/report',admin,level=lv).json()
    chk('5 level '+lv, all(i['level']==lv for i in x['items']) and x['summary']['total']==len(x['items']))
rf=get('/admin/report',admin,redFlag='yes').json()
chk('5 redFlag yes', rf['items'] and all(i['redFlag'] for i in rf['items']))
rn=get('/admin/report',admin,redFlag='no').json()
chk('5 redFlag no', rn['items'] and all(not i['redFlag'] for i in rn['items']))

# ---- 6. RBAC
chk('6 user 403 report', get('/admin/report', tA).status_code==403)
chk('6 user 403 families', get('/admin/report/families', tA).status_code==403)
chk('6 no token 401 report', get('/admin/report').status_code==401)
chk('6 no token 401 families', get('/admin/report/families').status_code==401)
def mk_admin(role, **kw):
    un=f'test_adm_{role}_{sfx}'
    r=post('/admin/admins', {'name':f'TEST_Admin {role}','username':un,'password':'rahasia123','role':role, **kw}, admin)
    assert r.status_code==200, r.text
    created_admins.append(r.json().get('id') or r.json().get('admin',{}).get('id'))
    return post('/auth/login',{'username':un,'password':'rahasia123'}).json()['token']
tPA=mk_admin('admin_pa', scopeKota='Kabupaten Jember')
tKUA=mk_admin('admin_kua', scopeKecamatan='Ajung')
tMD=mk_admin('admin_mudin', scopeKelurahan='Ajung')
pa=get('/admin/report',tPA).json()
chk('6 pa only Jember', pa['items'] and all(i['kota']=='Kabupaten Jember' for i in pa['items']))
chk('6 pa scope label', pa['meta']['scope']=='Kota/Kab. Kabupaten Jember', pa['meta']['scope'])
pa2=get('/admin/report',tPA,kota='Kabupaten Banyuwangi').json()
chk('6 pa override kota', pa2['items'] and all(i['kota']=='Kabupaten Jember' for i in pa2['items']))
pa3=get('/admin/report',tPA,kecamatan='Ajung').json()
chk('6 pa narrow kec', pa3['items'] and all(i['kecamatan']=='Ajung' and i['kota']=='Kabupaten Jember' for i in pa3['items']))
pf=get('/admin/report/families',tPA).json()['items']
chk('6 pa families only Jember', pf and all(x['kota']=='Kabupaten Jember' for x in pf) and not any(x['id']==uB for x in pf))
chk('6 pa userId Banyuwangi -> 0', len(get('/admin/report',tPA,userId=uB).json()['items'])==0)
chk('6 pa userId Jember works', len(get('/admin/report',tPA,userId=uA).json()['items'])==4)
kua=get('/admin/report',tKUA).json()
chk('6 kua only Ajung', kua['items'] and all(i['kecamatan']=='Ajung' for i in kua['items']))
chk('6 kua scope label', kua['meta']['scope']=='Kecamatan Ajung', kua['meta']['scope'])
kua2=get('/admin/report',tKUA,kecamatan='Kaliwates').json()
chk('6 kua override', kua2['items'] and all(i['kecamatan']=='Ajung' for i in kua2['items']))
md=get('/admin/report',tMD).json()
chk('6 mudin only Ajung kel', md['items'] and all(i['kelurahan']=='Ajung' for i in md['items']))
chk('6 mudin scope label', md['meta']['scope']=='Kelurahan/Desa Ajung', md['meta']['scope'])
md2=get('/admin/report',tMD,kelurahan='Mangli').json()
chk('6 mudin override', md2['items'] and all(i['kelurahan']=='Ajung' for i in md2['items']))
chk('6 kua families Ajung', all(x['kecamatan']=='Ajung' for x in get('/admin/report/families',tKUA).json()['items']))
chk('6 mudin families', all(x['kelurahan']=='Ajung' for x in get('/admin/report/families',tMD).json()['items']))

# ---- 7. audit
al=get('/admin/audit-logs',admin)
chk('7 audit 200', al.status_code==200)
chk('7 audit has Unduh Laporan Asesmen', any(l['action']=='Unduh Laporan Asesmen' for l in al.json()))

# ---- 8. regression
for p in ['/admin/assessments','/admin/assessment-accounts','/admin/alerts','/admin/stats']:
    chk('8 super '+p, get(p,admin).status_code==200)
    for nm,t in [('pa',tPA),('kua',tKUA),('mudin',tMD)]:
        chk(f'8 {nm} {p}', get(p,t).status_code==200)
lst=get('/admin/assessments',admin,limit=100).json()
aid=a_ids[0]
chk('8 detail', get('/admin/assessments/'+aid,admin).status_code==200)
chk('8 pa detail out of scope 404', get('/admin/assessments/'+a_ids[4],tPA).status_code==404)
chk('8 pa assessments Jember only', all(i['kota']=='Kabupaten Jember' for i in get('/admin/assessments',tPA,limit=100,kota='Kabupaten Banyuwangi').json()['items']))
chk('8 kua assessments Ajung only', all(i['kecamatan']=='Ajung' for i in get('/admin/assessments',tKUA,limit=100).json()['items']))
chk('8 mudin accounts Ajung', all(i['account']['kelurahan']=='Ajung' for i in get('/admin/assessment-accounts',tMD).json()['items']))
chk('8 kua stats scope', get('/admin/stats',tKUA).json()['scope']['scopeKecamatan']=='Ajung')

print(f'\nRESULT {P} passed {F} failed')
# cleanup: admins created by me
for aid_ in created_admins:
    if aid_: requests.delete(BASE+'/admin/admins/'+aid_, headers=H(admin))
