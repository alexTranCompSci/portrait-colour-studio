// Store PNGs without additional compression. UTF-8 filenames, classic ZIP.
const crcTable=Uint32Array.from({length:256},(_,i)=>{
 for(let j=0;j<8;j++)i=i&1?0xedb88320^(i>>>1):i>>>1;return i;
});
async function archive(parts){
 const local=[],central=[],encoder=new TextEncoder();
 let offset=0,size=0;
 if(parts.length>65535)throw Error("Too many files.");
 function header(...fields){
  const bytes=new Uint8Array(fields.reduce((n,v)=>n+(Array.isArray(v)?4:2),0)),d=new DataView(bytes.buffer);
  let i=0;for(const f of fields)if(Array.isArray(f)){d.setUint32(i,f[0],true);i+=4}else{d.setUint16(i,f,true);i+=2}return bytes;
 }
 const now=new Date(),date=((now.getFullYear()-1980)<<9)|((now.getMonth()+1)<<5)|now.getDate();
 const time=(now.getHours()<<11)|(now.getMinutes()<<5)|(now.getSeconds()>>1);
 for(const item of parts){
  const name=encoder.encode(item.name),b=item.blob;
  let crc=-1;for(const byte of new Uint8Array(await b.arrayBuffer()))crc=(crc>>>8)^crcTable[(crc^byte)&255];
  const meta=[20,2048,0,time,date,[~crc],[b.size],[b.size],name.length,0];
  const lead=header([0x04034b50],...meta);
  const record=header([0x02014b50],20,...meta,0,0,0,[0],[offset]);
  local.push(lead,name,b);central.push(record,name);
  offset+=lead.length+name.length+b.size;size+=record.length+name.length;
  if(offset+size+22>0xffffffff)throw Error("Keep each batch below 4 GB.");
 }
 return new Blob([...local,...central,header([0x06054b50],0,0,parts.length,parts.length,[size],[offset],0)],{type:"application/zip"});
}
