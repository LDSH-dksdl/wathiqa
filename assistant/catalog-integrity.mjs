// R17 review delta. Public search bytes only, no private reference positions.
export const PUBLIC_CATALOG_SHA256='99a6a3cbaca0afb3030863e458a8c8d3e39f31d928b4c51a1a46f24abb5ff8f7';
export async function verifyPublicCatalog(bytes, cryptoImpl=globalThis.crypto){
 if(!(bytes instanceof ArrayBuffer)&&!ArrayBuffer.isView(bytes))throw Error('catalog bytes required');
 if(!cryptoImpl?.subtle||!bytes.byteLength||bytes.byteLength>1024*1024)throw Error('catalog verification unavailable');
 const digest=await cryptoImpl.subtle.digest('SHA-256',bytes);
 const hex=Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('');
 if(hex!==PUBLIC_CATALOG_SHA256)throw Error('catalog integrity mismatch');
 return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
}
