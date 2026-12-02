import test from 'node:test';
import assert from 'node:assert/strict';
import {randomToken,tokenHash,sessionCookie,verifyPassword} from './owner-crypto.mjs';
import {totpAt,matchingStep} from './owner-totp.mjs';
import {sessionIdentity} from './owner-session.mjs';
import {ownerAuthRoute} from './owner-auth-routes.mjs';
test('RFC 6238 SHA1 vector reduced to six digits',async()=>{
 const secret='GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';
 assert.equal(await totpAt(secret,1),'287082');
 assert.equal(await matchingStep(secret,'287082',59000),1);
 assert.equal(await matchingStep(secret,'invalid',59000),null);
});
test('session tokens and cookie flags',async()=>{
 const a=randomToken(),b=randomToken();
 assert.match(a,/^[a-f0-9]{64}$/);assert.notEqual(a,b);
 assert.match(await tokenHash(a),/^[a-f0-9]{64}$/);
 assert.match(sessionCookie(a),/Secure; HttpOnly; SameSite=Strict/);
 assert.throws(()=>sessionCookie('invalid'));
});
test('malformed credential configuration fails closed',async()=>{
 assert.equal(await verifyPassword('test','invalid','invalid'),false);
});
test('missing session configuration denies access',async()=>{
 assert.equal(await sessionIdentity(new Request('https://admin.example.com/'),{}),null);
});
test('authentication endpoint rejects disabled mode and cross-origin requests',async()=>{
 const url='https://admin.example.com/api/owner/login';
 assert.equal((await ownerAuthRoute(new Request(url,{method:'POST'}),{})).status,403);
 const env={CMS_OWNER_AUTH_MODE:'independent',CMS_DB:{},CMS_ADMIN_ORIGIN:'https://admin.example.com'};
 assert.equal((await ownerAuthRoute(new Request(url,{method:'POST',headers:{origin:'https://other.example.com'}}),env)).status,403);
 assert.equal((await ownerAuthRoute(new Request(url),env)).status,405);
});

test('expired or missing database session is denied',async()=>{
 const token=randomToken();
 const request=new Request('https://admin.example.com/',{headers:{cookie:'__Host-pharmosia_owner='+token}});
 const env={CMS_OWNER_AUTH_MODE:'independent',CMS_ADMIN_ORIGIN:'https://admin.example.com',CMS_DB:{prepare(){return {bind(){return {first:async()=>null}}}}}};
 assert.equal(await sessionIdentity(request,env),null);
});
test('HTTP authentication requests are denied',async()=>{
 const url='http://admin.example.com/api/owner/login';
 assert.equal((await ownerAuthRoute(new Request(url,{method:'POST'}),{CMS_OWNER_AUTH_MODE:'independent',CMS_DB:{},CMS_ADMIN_ORIGIN:'http://admin.example.com'})).status,403);
});

test('session rejects expired timestamps even if database returns a row',async()=>{
 const token=randomToken(),now=Math.floor(Date.now()/1000);
 const request=new Request('https://admin.example.com/',{headers:{cookie:'__Host-pharmosia_owner='+token}});
 const env={CMS_OWNER_AUTH_MODE:'independent',CMS_ADMIN_ORIGIN:'https://admin.example.com',CMS_DB:{prepare(){return {bind(){return {first:async()=>({created_at:now-3601,expires_at:now-1,verified_at:now-3601})}}}}}};
 assert.equal(await sessionIdentity(request,env),null);
});
test('failed database revocation cannot report successful logout',async()=>{
 const token=randomToken(),url='https://admin.example.com/api/owner/logout';
 const env={CMS_OWNER_AUTH_MODE:'independent',CMS_ADMIN_ORIGIN:'https://admin.example.com',CMS_DB:{prepare(){return {bind(){return {run:async()=>({success:false})}}}}}};
 const response=await ownerAuthRoute(new Request(url,{method:'POST',headers:{origin:'https://admin.example.com',cookie:'__Host-pharmosia_owner='+token}}),env);
 assert.equal(response.status,503);
 assert.equal(response.headers.get('set-cookie'),null);
});
