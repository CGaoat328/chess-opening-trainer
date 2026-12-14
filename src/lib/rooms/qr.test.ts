import {describe,it,expect} from 'vitest';
import {createHash} from 'node:crypto';
import {inviteMatrix,qrPath} from './qr';
const fixture='http://192.168.1.20:4180/rooms#transport=lan&room=12345678-1234-4123-8123-123456789abc&token=87654321-4321-4321-8321-cba987654321';
// Independently generated reference matrices (Python qrcode, version 10-L,
// byte mode, no optimization, explicit mask), not runtime dependencies.
const hashes=['f760f2816c2f5aa980a6f5be4c6446690fea36d3fe22902da8a0631195903f5d','1862a2a828309800d79496c0c681fbad45a6ec83a4793e27d06a6fd119a40156','e671bb1961b14c818e0554a614509e5eb5196ab82d11c23f7efe9b03302eba84','e929ec39e3e262f58115942e8770ac76ec7b8683dd9dfe668e33c53bb6acf38d','547ec0eb459c0b101631b62495e9f60ef78d373b78e6edf1e7eb6599dae95c69','d1fd13321baeb4008d717d3ca6337511af7d563b76c0874904a6ab49d91a9dd9','791f03933aeac3863f93f02d89d2d6b0b1093e1e12e77ebc860d443636272ec4','9d611e28d857e369a0d75de7fd7db8e1cdee7e661f1b0874134053e34f04f3da'];
describe('local invitation QR',()=>{
 it('matches all eight independent reference masks',()=>{for(let mask=0;mask<8;mask++){const m=inviteMatrix(fixture,mask),hash=createHash('sha256').update(m.map(row=>row.map(v=>v?'1':'0').join('')).join('')).digest('hex');expect(hash).toBe(hashes[mask]);}});
 it('selects a valid mask and rejects oversized or non-ASCII input',()=>{const m=inviteMatrix(fixture);expect(m).toHaveLength(57);expect(qrPath(m)).toMatch(/^M4 4h7v1h-7z/);expect(()=>inviteMatrix('x'.repeat(272))).toThrow();expect(()=>inviteMatrix('é')).toThrow();expect(inviteMatrix('x'.repeat(271))).toHaveLength(57);});
});
