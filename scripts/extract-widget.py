from html.parser import HTMLParser
from pathlib import Path
import json

class Widget(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=False)
        self.depth=0
        self.parts=[]
        self.result=""
    def handle_starttag(self,tag,attrs):
        classes=dict(attrs).get("class","")
        if not self.depth and "StcChatWidget" in classes and "__wrapper" in classes:
            self.depth=1
            self.parts=[self.get_starttag_text()]
        elif self.depth:
            self.parts.append(self.get_starttag_text())
            if tag not in {"area","base","br","col","embed","hr","img","input","link","meta","param","source","track","wbr"}:
                self.depth+=1
    def handle_endtag(self,tag):
        if self.depth:
            self.parts.append(f"</{tag}>")
            self.depth-=1
            if not self.depth:self.result="".join(self.parts)
    def handle_startendtag(self,tag,attrs):
        if self.depth:self.parts.append(self.get_starttag_text())
    def handle_data(self,data):
        if self.depth:self.parts.append(data)
    def handle_entityref(self,name):
        if self.depth:self.parts.append(f"&{name};")
    def handle_charref(self,name):
        if self.depth:self.parts.append(f"&#{name};")

for lang in ["en","ar"]:
    parser=Widget()
    parser.feed(json.loads(Path(f"reference/{lang}/ready.json").read_text(encoding="utf8"))["html"])
    assert parser.result and "<script" not in parser.result
    Path(f"reference/{lang}/widget.html").write_text(parser.result,encoding="utf8")
    print(lang,len(parser.result))
