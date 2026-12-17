export class Aria {
  constructor({baseUrl, apiKey}) { this.baseUrl=baseUrl.replace(/\/$/,""); this.apiKey=apiKey; }
  async request(path, body, method="POST") {
    const res=await fetch(this.baseUrl+path,{method,headers:{"Content-Type":"application/json",Authorization:`Bearer ${this.apiKey}`},body:body?JSON.stringify(body):undefined});
    const data=await res.json(); if(!res.ok) throw new Error(data?.error?.message||res.status); return data;
  }
  chat(messages, opts={}) { return this.request("/v1/chat/completions",{model:"auto",messages,...opts}); }
  vision(prompt,imageBase64) { return this.request("/v1/vision",{model:"aria-agent",messages:[{role:"user",content:[{type:"text",text:prompt},{type:"image_url",image_url:{url:`data:image/jpeg;base64,${imageBase64}`}}]}]}); }
  embeddings(input) { return this.request("/v1/embeddings",{input}); }
  ragIngest(body) { return this.request("/v1/rag/ingest",body); }
  ragQuery(question) { return this.request("/v1/rag/query",{question}); }
  usage() { return this.request("/v1/usage",null,"GET"); }
}
