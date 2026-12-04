import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import fs from 'node:fs';
import path from 'node:path';
import materialsRouter from './routes/materials.js';
import chatRouter from './routes/chat.js';

const app=express();
const port=Number(process.env.PORT||4000);
const uploadDir=path.resolve(process.env.UPLOAD_DIR||'./uploads');
fs.mkdirSync(uploadDir,{recursive:true});
app.use(cors({origin:process.env.FRONTEND_ORIGIN||'http://localhost:3000'}));
app.use(express.json({limit:'2mb'}));
app.get('/health',(_req,res)=>res.json({ok:true,service:'learnflow-api'}));
app.use('/api/materials',materialsRouter);
app.use('/api/chat',chatRouter);
app.use((err:any,_req:express.Request,res:express.Response,_next:express.NextFunction)=>{
 console.error(err);res.status(500).json({error:err.message||'Internal server error'});
});
app.listen(port,()=>console.log(`LearnFlow API listening on http://localhost:${port}`));
