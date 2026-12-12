// Prepare the actual PNG file before the tap so iOS transient user activation is preserved.
export function makePhotoFile(blob,plan,FileClass=globalThis.File){
 if(!blob||!blob.size||blob.type!=='image/png'||!FileClass)throw Error('PNG не сформовано');
 return new FileClass([blob],'A-CEIL-'+plan.width+'x'+plan.height+'.png',{type:'image/png'});
}
export function canSharePhoto(file,nav=globalThis.navigator){try{return !!file&&typeof nav?.share==='function'&&typeof nav?.canShare==='function'&&nav.canShare({files:[file]});}catch{return false;}}
export function sharePhoto(file,nav=globalThis.navigator){if(!canSharePhoto(file,nav))return Promise.reject(new Error('Передавання файлів не підтримується'));return nav.share({files:[file]});}
