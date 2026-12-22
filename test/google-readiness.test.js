import test from 'node:test';
import assert from 'node:assert/strict';
import {checkClient,verify} from '../scripts/google-readiness.mjs';
test('Schedule release sign-in and multilingual pages pass offline checks',verify);
test('Customer Google client inventory rejects mismatches and credentials',()=>{
 const javascript_origins=['https://gestaltholic.com','https://www.gestaltholic.com'];
 const redirect_uris=javascript_origins.map(x=>x+'/api/auth/google/callback');
 checkClient({redirect_uris,javascript_origins});
 checkClient({redirect_uris});
 for(const values of [[],[redirect_uris[0]],redirect_uris.map(x=>x+'/'),[...redirect_uris,'http://localhost/']])
  assert.throws(()=>checkClient({redirect_uris:values}));
 assert.throws(()=>checkClient({redirect_uris,client_secret:'fixture'}));
 assert.throws(()=>checkClient({redirect_uris,javascript_origins:['https://example.com']}));
});
