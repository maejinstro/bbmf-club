import type { RequestHandler } from 'express';

export function validateRuntime(env:Record<string,any>) {
  if(typeof env.JWT_SECRET!=='string'||env.JWT_SECRET.trim().length<32)throw new Error('JWT_SECRET absent ou trop court.');
  if(env.NODE_ENV==='production'){
    if(/REMPLACER|CHANGE_ME|test-secret/i.test(env.JWT_SECRET))throw new Error('JWT_SECRET de production invalide.');
    for(const key of ['DB_HOST','DB_PORT','DB_USERNAME','DB_PASSWORD','DB_DATABASE','FRONTEND_URL','CORS_ORIGINS'])
      if(!env[key])throw new Error(`${key} requis en production.`);
    const front=new URL(env.FRONTEND_URL);
    if(front.protocol!=='https:'||front.username||front.password||front.pathname!=='/'||front.search||front.hash)throw new Error('FRONTEND_URL doit être une origine HTTPS.');
    for(const origin of String(env.CORS_ORIGINS).split(',')){
      const parsed=new URL(origin.trim());
      if(parsed.protocol!=='https:'||parsed.origin!==origin.trim())throw new Error('CORS_ORIGINS doit contenir des origines HTTPS exactes.');
    }
    if(!String(env.CORS_ORIGINS).split(',').map(x=>x.trim()).includes(front.origin))throw new Error('FRONTEND_URL doit figurer dans CORS_ORIGINS.');
  }
  const port=Number(env.DB_PORT||5432);
  if(!Number.isInteger(port)||port<1||port>65535)throw new Error('DB_PORT invalide.');
  if(env.DB_SSL!==undefined&&!['true','false'].includes(String(env.DB_SSL)))throw new Error('DB_SSL doit valoir true ou false.');
  const hops=Number(env.TRUST_PROXY_HOPS??0);
  if(!Number.isInteger(hops)||hops<0||hops>10)throw new Error('TRUST_PROXY_HOPS invalide.');
  return env;
}

export function databaseConnection(env:Record<string,any>) {
  return {
    host:env.DB_HOST||'localhost',port:Number(env.DB_PORT||5432),
    username:env.DB_USERNAME||env.DB_USER||'postgres',password:env.DB_PASSWORD||'',
    database:env.DB_DATABASE||env.DB_NAME||'My_first_db',
    ssl:env.DB_SSL==='true'?{rejectUnauthorized:true,...(env.DB_SSL_CA?{ca:String(env.DB_SSL_CA).replace(/\\n/g,'\n')}:{})}:false,
  };
}

// CORS only controls browser access to responses; reject foreign-origin writes
// explicitly, including login/refresh/logout which use the session cookie.
export function rejectForeignWrites(origins:string[]):RequestHandler {
  return (req,res,next)=>{
    if(['GET','HEAD','OPTIONS'].includes(req.method))return next();
    const origin=req.headers.origin;
    if(origin && !origins.includes(origin)) {res.status(403).json({statusCode:403,message:'Origine non autorisée.'});return;}
    if(req.headers['sec-fetch-site']==='cross-site'&&!origin){res.status(403).json({statusCode:403,message:'Requête intersite refusée.'});return;}
    next();
  };
}
