import re, urllib.request, sys
UA="Mozilla/5.0 (compatible; AlMaktabaAlBasiqa/1.0; +https://abuameerkhusraw.github.io/al-maktaba-al-basiqa/)"
def get(u):
    try:
        r=urllib.request.urlopen(urllib.request.Request(u,headers={"User-Agent":UA}),timeout=40)
        return r.status, r.read().decode("utf-8","replace")
    except Exception as e:
        return getattr(e,"code",None), str(e)
s,h=get("https://www.rekhta.org/ebooks/category/islamiyat/others?lang=ur")
print("STATUS",s,len(h))
print("detail links", len(set(re.findall(r'/ebooks/detail/[^"?#]+',h))))
for m in re.finditer(r'(?i)(ajax|pageindex|pagenumber|page=|\$\.(get|post)|fetch\(|url\s*:)[^\n]{0,200}',h):
    print("JS:",m.group(0)[:220])
for m in re.findall(r'<script[^>]+src="([^"]+)"',h): print("SRC",m)
i=h.find("p6e")
# print around pagination
k=h.find("Go to")
print(h[k-3000:k+500] if k>0 else "no goto")
s2,h2=get("https://www.rekhta.org/ebooks/detail/aadabul-muashrat-maulana-ashraf-ali-thanvi-ebooks?lang=ur")
print("DETAIL",s2,len(h2))
for m in re.findall(r'<script type="application/ld\+json">(.*?)</script>',h2,re.S): print("LD",m[:1500])
for m in re.findall(r'<meta[^>]+(?:property|name)="(?:og:[a-z]+|description|author)"[^>]*>',h2): print("META",m)
