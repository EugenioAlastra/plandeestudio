import xlrd, json, re, sys
b=xlrd.open_workbook(sys.argv[1]); s=b.sheet_by_index(0)
sem_names=['Primer','Segundo','Tercer','Cuarto','Quinto','Sexto','Séptimo','Octavo','Noveno','Décimo']
mods=[];opts=[];cur=None;mode=None
for r in range(s.nrows):
  row=[c.value for c in s.row(r)]; a=str(row[0]).strip()
  if a.startswith('MóDULO'):
    name=a.split('/')[2].strip().split(' Ordenanza')[0]
    cur={'name':name,'items':[]}; mods.append(cur); mode='mod'; continue
  if a.startswith('MATERIA GEN'): mode='opt'; continue
  m=re.match(r'^(.*)\((\d{5})\)\s*$',a)
  if not m: continue
  nm=re.sub(r'\s+',' ',m.group(1)).strip(); code=m.group(2)
  nota=row[4] if row[4]!='' else None; origen=row[5] or None
  it={'c':code,'n':nm,'t':row[1],'y':int(row[2]) if row[2]!='' else None,'p':row[3] or None}
  if mode=='mod':
    it['nota']=nota; it['o']=origen; cur['items'].append(it)
  else:
    it['pts']=float(row[7]) if row[7]!='' else None; it['nota']=nota; it['o']=origen; opts.append(it)
json.dump({'mods':mods,'opts':opts},open(sys.argv[2],'w'),ensure_ascii=False,separators=(',',':'))
ob=[i for m in mods for i in m['items']]
print(len(mods),len(ob),len(opts))
notas=[i['nota'] for i in ob+opts if i['nota'] is not None]
print(len(notas),sum(notas)/len(notas))
nr=[i['nota'] for i in ob+opts if i['nota'] is not None and i['o']!='Regularidad']
print(len(nr),sum(nr)/len(nr))
print([ (i['n'],i['nota']) for i in opts if i['nota']])
