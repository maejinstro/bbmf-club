import { databaseConnection,rejectForeignWrites,validateRuntime } from './runtime.js';
describe('Production configuration',()=>{
  const valid=()=>({NODE_ENV:'production',JWT_SECRET:'a'.repeat(48),DB_HOST:'postgres',DB_PORT:'5432',DB_USERNAME:'club',DB_PASSWORD:'local-test-value',DB_DATABASE:'club_prod',FRONTEND_URL:'https://club.example',CORS_ORIGINS:'https://club.example',TRUST_PROXY_HOPS:'2'});
  it('accepts a complete same-origin HTTPS configuration',()=>expect(validateRuntime(valid())).toBeDefined());
  it.each(['DB_HOST','DB_PORT','DB_USERNAME','DB_PASSWORD','DB_DATABASE','FRONTEND_URL','CORS_ORIGINS'])('requires %s in production',key=>{
    const env:Record<string,string>=valid();delete env[key];expect(()=>validateRuntime(env)).toThrow();
  });
  it.each(['http://club.example','https://club.example/path','https://club.example#fragment'])('rejects invalid frontend %s',url=>expect(()=>validateRuntime({...valid(),FRONTEND_URL:url})).toThrow());
  it('rejects wildcard CORS',()=>expect(()=>validateRuntime({...valid(),CORS_ORIGINS:'*'})).toThrow());
  it('rejects a trusted proxy wildcard',()=>expect(()=>validateRuntime({...valid(),TRUST_PROXY_HOPS:'true'})).toThrow());
  it('verifies database certificates when TLS is enabled',()=>expect(databaseConnection({DB_SSL:'true'}).ssl).toEqual({rejectUnauthorized:true}));
  it('preserves local HTTP development',()=>expect(validateRuntime({JWT_SECRET:'x'.repeat(32)})).toBeDefined());
});
describe('Foreign-origin writes',()=>{
  function run(method:string,headers:Record<string,string>){
    const res:any={status:vi.fn().mockReturnThis(),json:vi.fn()};const next=vi.fn();
    rejectForeignWrites(['https://club.example'])({method,headers} as any,res,next);
    return {res,next};
  }
  it('rejects a foreign-site login even though login is unauthenticated',()=>{const {res,next}=run('POST',{origin:'https://foreign.example'});expect(res.status).toHaveBeenCalledWith(403);expect(next).not.toHaveBeenCalled();});
  it('allows writes from the configured frontend',()=>expect(run('PUT',{origin:'https://club.example'}).next).toHaveBeenCalled());
  it('allows non-browser clients without Origin',()=>expect(run('POST',{}).next).toHaveBeenCalled());
  it('rejects explicit cross-site requests without Origin',()=>expect(run('POST',{'sec-fetch-site':'cross-site'}).res.status).toHaveBeenCalledWith(403));
  it('permits CORS preflight',()=>expect(run('OPTIONS',{origin:'https://foreign.example'}).next).toHaveBeenCalled());
});
