// Retired experimental photo scanning endpoint. No paid provider calls.
export default {fetch(){return new Response(JSON.stringify({error:"AI Scan retired"}),{status:410,headers:{"Content-Type":"application/json","Cache-Control":"no-store"}})}};
