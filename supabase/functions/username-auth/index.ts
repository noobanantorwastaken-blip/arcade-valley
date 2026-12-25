import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS","Content-Type":"application/json"};
const respond=(status:number,body:Record<string,unknown>)=>new Response(JSON.stringify(body),{status,headers:cors});
Deno.serve(async(req:Request)=>{if(req.method==="OPTIONS")return new Response("ok",{headers:cors});if(req.method!=="POST")return respond(405,{error:"Method not allowed."});try{
const {action,username,password}=await req.json();if(typeof username!=="string"||typeof password!=="string")return respond(400,{error:"Enter a username and password."});
const clean=username.trim().toLowerCase();if(!/^[a-z0-9_]{3,24}$/.test(clean))return respond(400,{error:"Username must be 3–24 characters using letters, numbers or underscores."});if(password.length<8||password.length>128)return respond(400,{error:"Password must be between 8 and 128 characters."});
const url=Deno.env.get("SUPABASE_URL"),anon=Deno.env.get("SUPABASE_ANON_KEY"),service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");if(!url||!anon||!service)return respond(500,{error:"Authentication service is not configured."});
const alias=clean+"@accounts.pixazy.invalid",admin=createClient(url,service,{auth:{persistSession:false,autoRefreshToken:false}});
if(action==="signup"){const {error}=await admin.auth.admin.createUser({email:alias,password,email_confirm:true,user_metadata:{username:clean,display_name:username.trim()}});if(error)return respond(400,{error:"Could not create this account. Try another username or log in."})}else if(action!=="login")return respond(400,{error:"Unknown account action."});
const client=createClient(url,anon,{auth:{persistSession:false,autoRefreshToken:false}}),{data,error}=await client.auth.signInWithPassword({email:alias,password});if(error||!data.session)return respond(401,{error:"Username or password is incorrect."});
return respond(200,{access_token:data.session.access_token,refresh_token:data.session.refresh_token});
}catch{return respond(400,{error:"The request could not be processed."})}});
