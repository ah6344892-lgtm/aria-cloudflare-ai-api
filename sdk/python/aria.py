import requests
class Aria:
    def __init__(self, base_url, api_key):
        self.base_url=base_url.rstrip("/"); self.headers={"Authorization":f"Bearer {api_key}","Content-Type":"application/json"}
    def _post(self,path,body):
        r=requests.post(self.base_url+path,json=body,headers=self.headers,timeout=90); r.raise_for_status(); return r.json()
    def chat(self,messages,**opts): return self._post("/v1/chat/completions",{"model":"auto","messages":messages,**opts})
    def embeddings(self,input): return self._post("/v1/embeddings",{"input":input})
    def rag_ingest(self,**body): return self._post("/v1/rag/ingest",body)
    def rag_query(self,question): return self._post("/v1/rag/query",{"question":question})
    def usage(self):
        r=requests.get(self.base_url+"/v1/usage",headers=self.headers,timeout=30); r.raise_for_status(); return r.json()
