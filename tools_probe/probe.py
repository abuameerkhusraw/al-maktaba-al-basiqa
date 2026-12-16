import re, urllib.request, urllib.parse, json, time
UA="Mozilla/5.0 (compatible; AlMaktabaAlBasiqa/1.0; +https://abuameerkhusraw.github.io/al-maktaba-al-basiqa/)"
def req(u,data=None,hdr=None):
    h={"User-Agent":UA}; h.update(hdr or {})
    try:
        r=urllib.request.urlopen(urllib.request.Request(u,data=data,headers=h),timeout=40)
        return r.status, r.read().decode("utf-8","replace")
    except Exception as e:
        return getattr(e,"code",None), str(e)
s,h=req("https://www.rekhta.org/ebooks/category/islamiyat/others?lang=ur")
for m in re.findall(r'<input[^>]+name="cblanguage"[^>]*>',h): print("LANGCB",m)
k=h.find('id="ddlPaging"'); print("DDL", h[k-200:k+300])
model=dict(LangId=3,NavigateUrl='ebooks/category/islamiyat/others',Category='islamiyat',Title='',Author='',Publisher='',RekhtaRating='',Language='',EditionYear='',Library='',PageIndex=2,ExecutionType='othersubcategory',SortBy='title',OrderBy='asc',Check='ApplyFilter')
s,p=req("https://www.rekhta.org/Home/EBookApplyFilter",urllib.parse.urlencode(model).encode(),{"Content-Type":"application/x-www-form-urlencoded; charset=UTF-8","X-Requested-With":"XMLHttpRequest"})
print("POST",s,len(p), re.findall(r'/ebooks/detail/[^"?]+',p)[:3])
s,h=req("https://www.rekhta.org/ebooks/category/sufism-mystic?lang=ur")
print("SUFI",s,len(h),len(re.findall(r'class="ebookCard"',h)))
k=h.find("var model"); print("SUFIMODEL",h[k:k+600])
print("SUFISUB", sorted(set(re.findall(r'/ebooks/category/sufism-mystic/[a-z0-9\-]+',h))))
time.sleep(2)
s,d=req("https://www.rekhta.org/ebooks/detail/aadabul-muashrat-maulana-ashraf-ali-thanvi-ebooks?lang=ur")
for key in ["مصنف","ناشر","زبان","موضوع","صفحات","سن اشاعت","Language","زمرہ"]:
    k=d.find(key)
    if k>0: print("DET",key, re.sub(r'\s+',' ',re.sub(r'<[^>]+>',' | ',d[k-100:k+400]))[:400])
