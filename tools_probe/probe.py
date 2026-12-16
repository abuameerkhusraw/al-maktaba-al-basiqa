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
k=h.find("PageIndex: index")
print("BODY", h[k-1500:k+1500])
for m in re.findall(r'<input[^>]+id="hf[a-z]+"[^>]*>',h): print("HF",m)
