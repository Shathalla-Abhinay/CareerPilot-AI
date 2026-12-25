require("dotenv").config();
const express=require("express"),helmet=require("helmet"),rateLimit=require("express-rate-limit"),path=require("path"),fs=require("fs");
const {analyzeWithRules,normalizeAnalysis}=require("./src/analyzer");
const {askGemini}=require("./src/gemini");
const app=express(),PORT=Number(process.env.PORT)||3000;
const dir=path.join(__dirname,"data"),file=path.join(dir,"applications.json");
fs.mkdirSync(dir,{recursive:true});if(!fs.existsSync(file))fs.writeFileSync(file,"[]");
app.use(helmet({contentSecurityPolicy:false}));app.use(express.json({limit:"1mb"}));app.use(express.static(path.join(__dirname,"public")));
app.use("/api/",rateLimit({windowMs:60000,limit:40,standardHeaders:true,legacyHeaders:false}));
const read=()=>{try{return JSON.parse(fs.readFileSync(file,"utf8"))}catch{return[]}};
const write=x=>fs.writeFileSync(file,JSON.stringify(x,null,2));
const clean=(v,n=12000)=>typeof v==="string"?v.trim().slice(0,n):"";
app.get("/api/health",(_,res)=>res.json({status:"ok",service:"CareerPilot AI",aiEnabled:Boolean(process.env.GEMINI_API_KEY)}));
app.post("/api/analyze",async(req,res)=>{
 const resume=clean(req.body.resume),jobDescription=clean(req.body.jobDescription);
 if(resume.length<40||jobDescription.length<40)return res.status(400).json({error:"Please enter at least 40 characters for both fields."});
 try{let result,source="Built-in analysis engine";
 if(process.env.GEMINI_API_KEY){try{result=await askGemini(resume,jobDescription);source="Gemini AI"}catch(e){console.error("Gemini fallback:",e.message);result=analyzeWithRules(resume,jobDescription);source="Built-in analysis engine (AI fallback)"}}
 else result=analyzeWithRules(resume,jobDescription);
 res.json({...normalizeAnalysis(result),source});
 }catch(e){console.error(e);res.status(500).json({error:"Could not analyze these details."})}
});
app.get("/api/applications",(_,res)=>res.json(read().sort((a,b)=>b.createdAt.localeCompare(a.createdAt))));
app.post("/api/applications",(req,res)=>{
 const company=clean(req.body.company,100),role=clean(req.body.role,100),status=clean(req.body.status,30)||"Applied",notes=clean(req.body.notes,1000);
 const allowed=["Interested","Applied","Assessment","Interview","Offer","Rejected"];
 if(!company||!role)return res.status(400).json({error:"Company and role are required."});
 if(!allowed.includes(status))return res.status(400).json({error:"Invalid status."});
 const rows=read(),item={id:require("crypto").randomUUID(),company,role,status,notes,createdAt:new Date().toISOString()};rows.push(item);write(rows);res.status(201).json(item);
});
app.patch("/api/applications/:id",(req,res)=>{
 const rows=read(),item=rows.find(x=>x.id===req.params.id),allowed=["Interested","Applied","Assessment","Interview","Offer","Rejected"];
 if(!item)return res.status(404).json({error:"Application not found."});
 if(req.body.status&&!allowed.includes(req.body.status))return res.status(400).json({error:"Invalid status."});
 if(req.body.status)item.status=req.body.status;if(req.body.notes!==undefined)item.notes=clean(req.body.notes,1000);write(rows);res.json(item);
});
app.delete("/api/applications/:id",(req,res)=>{const rows=read(),next=rows.filter(x=>x.id!==req.params.id);if(rows.length===next.length)return res.status(404).json({error:"Application not found."});write(next);res.status(204).end()});
app.get("*",(_,res)=>res.sendFile(path.join(__dirname,"public","index.html")));
if(require.main===module)app.listen(PORT,()=>console.log(`CareerPilot AI running at http://localhost:${PORT}`));
module.exports=app;
