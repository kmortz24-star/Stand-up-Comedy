import test from "node:test";
import assert from "node:assert/strict";
import {createHandler} from "./worker.mjs";
const token="test-only-random-token-123456789";
const env={ACCESS_TOKEN:token,YOUSTREAM_MANIFEST_URL:"https://youstream.up.railway.app/fake-test-profile/manifest.json"};
const base="https://test.invalid/"+token+"/";
const movies=Array.from({length:120},(_,i)=>"tt"+String(1000000+i));
const series=["tmdb:4787"];
const calls=[];
const fetcher=async url=>{
  calls.push(url);
  if(url.includes("youstream-allowlist.json")) return Response.json({version:1,movie:movies,series});
  return Response.json({streams:[{ytId:"testVideo01",name:"In app"},{externalUrl:"https://www.youtube.com/watch?v=testVideo01",name:"External"}]});
};
const handler=createHandler(fetcher);
test("manifest only advertises catalog IDs",async()=>{
  const r=await handler(new Request(base+"manifest.json"),env),m=await r.json();
  assert.equal(r.status,200);assert.equal(m.idPrefixes.length,121);
  assert.ok(m.idPrefixes.includes(movies[0]));assert.ok(!m.idPrefixes.includes("tt"));
});
test("unrelated movie and prefix lookalike never query YouStream",async()=>{
  const before=calls.length;
  for(const id of ["tt0133093",movies[0]+"9"]){
    const r=await handler(new Request(base+"stream/movie/"+id+".json"),env);
    assert.deepEqual(await r.json(),{streams:[]});
  }
  assert.equal(calls.length,before);
});
test("known special forwards original playback options",async()=>{
  const r=await handler(new Request(base+"stream/movie/"+movies[0]+".json"),env);
  const result=await r.json();assert.equal(result.streams[0].ytId,"testVideo01");
  assert.equal(result.streams[1].externalUrl,"https://www.youtube.com/watch?v=testVideo01");
});
test("series require exact approved series ID and episode",async()=>{
  const good=await handler(new Request(base+"stream/series/tmdb%3A4787%3A11%3A19.json"),env);
  assert.equal((await good.json()).streams.length,2);
  const before=calls.length;
  const bad=await handler(new Request(base+"stream/series/tmdb%3A47870%3A1%3A1.json"),env);
  assert.deepEqual(await bad.json(),{streams:[]});assert.equal(calls.length,before);
});
test("invalid access token blocks all requests",async()=>{
  const before=calls.length;
  const r=await handler(new Request("https://test.invalid/wrong/manifest.json"),env);
  assert.equal(r.status,404);assert.equal(calls.length,before);
});
