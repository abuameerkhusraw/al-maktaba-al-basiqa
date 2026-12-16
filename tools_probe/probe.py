import re, urllib.request, urllib.parse, json
UA="Mozilla/5.0 (compatible; AlMaktabaAlBasiqa/1.0; +https://abuameerkhusraw.github.io/al-maktaba-al-basiqa/)"
def req(u,data=None,hdr=None):
    h={"User-Agent":UA}; h.update(hdr or {})
    try:
        r=urllib.request.urlopen(urllib.request.Request(u,data=data,headers=h),timeout=40)
        return r.status, r.read().decode("utf-8","replace")
    except Exception as e:
        return getattr(e,"code",None), str(e)
s,h=req("https://www.rekhta.org/ebooks/category/islamiyat/others?lang=ur")
k=h.find("function AjaxHit(")
print("FUNC", h[k:k+3500])
k=h.find('class="pgnNPT"'); 
# one book card html
k=h.find('/ebooks/detail/')
print("CARD", h[k-1500:k+1200])
s,h=req("https://www.rekhta.org/ebooks?lang=ur")
cats=sorted(set(re.findall(r'/ebooks/category/([a-z0-9\-]+)',h)))
print("CATS", cats)
s,h=req("https://www.rekhta.org/ebooks/category?lang=ur")
print("CATPAGE",s, sorted(set(re.findall(r'/ebooks/category/([a-z0-9\-/]+)[^>]*>([^<]{0,60})',h)))[:200])
