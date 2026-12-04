import { Router } from 'express';
import { pool } from '../db/pool.js';
import { embedText, answerWithContext } from '../services/gemini.js';
const router=Router();
router.post('/',async(req,res,next)=>{
 try{
  const question=String(req.body?.question||'').trim();
  if(!question)return res.status(400).json({error:'Question is required'});
  const embedding=await embedText(question);
  const found=await pool.query(
   `SELECT c.content,c.timestamp_start,c.timestamp_end,m.name,
           1-(c.embedding <=> $1::vector) AS similarity
    FROM material_chunks c JOIN materials m ON m.id=c.material_id
    WHERE m.status='ready'
    ORDER BY c.embedding <=> $1::vector LIMIT 6`,
   [`[${embedding.join(',')}]`]
  );
  if(!found.rows.length)return res.json({answer:'I could not find relevant information yet. Upload a video or document and wait until its status is ready, then ask again.',sources:[]});
  const context=found.rows.map((r:any,i:number)=>`[${i+1}] Source: ${r.name}${r.timestamp_start!==null?` (${r.timestamp_start}s-${r.timestamp_end}s)`:''}\n${r.content}`).join('\n\n');
  const answer=await answerWithContext(question,context);
  res.json({answer,sources:found.rows.map((r:any)=>({materialName:r.name,chunkText:r.content,timestampStart:r.timestamp_start,timestampEnd:r.timestamp_end,similarity:Number(r.similarity)}))});
 }catch(e){next(e)}
});
export default router;
