// R17 review delta. Public search bytes only, no private reference positions.
export const PUBLIC_CATALOG_SHA256='0ea2bc5857395ab228bf137dee71da84dc7c1ef2934f8a2992913d42f3e17454';
export async function verifyPublicCatalog(bytes, cryptoImpl=globalThis.crypto){
 if(!(bytes instanceof ArrayBuffer)&&!ArrayBuffer.isView(bytes))throw Error('catalog bytes required');
 if(!cryptoImpl?.subtle||!bytes.byteLength||bytes.byteLength>1024*1024)throw Error('catalog verification unavailable');
 const digest=await cryptoImpl.subtle.digest('SHA-256',bytes);
 const hex=Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('');
 if(hex!==PUBLIC_CATALOG_SHA256)throw Error('catalog integrity mismatch');
 return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
}
