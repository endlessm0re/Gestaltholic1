const form=document.querySelector('#newsForm');
const photo=form.elements.photo;
const statusBox=document.querySelector('#newsStatus');
photo.onchange=()=>{
 for(const input of form.querySelectorAll('[name$="Alt"]')){
  input.required=!!photo.files.length;
  input.parentElement.hidden=!input.required;
 }
};
photo.onchange();
async function jpeg(file){
 if(file.size>5000000||!['image/jpeg','image/png','image/webp'].includes(file.type))throw Error();
 const img=await createImageBitmap(file);
 const canvas=document.createElement('canvas');
 const scale=Math.min(1,1280/Math.max(img.width,img.height));
 canvas.width=Math.max(1,Math.round(img.width*scale));
 canvas.height=Math.max(1,Math.round(img.height*scale));
 const ctx=canvas.getContext('2d');
 ctx.fillStyle='white';
 ctx.fillRect(0,0,canvas.width,canvas.height);
 ctx.drawImage(img,0,0,canvas.width,canvas.height);
 img.close();
 return canvas.toDataURL('image/jpeg',.8).split(',')[1];
}
let busy=false;
async function save(button,id){
 if(busy||!confirm(form.dataset.confirm+' '+(id?button.closest('article').querySelector('h3').textContent:form.elements.kaTitle.value)))return;
 busy=true;
 button.disabled=true;
 try{
  const data=id?{id}:Object.fromEntries(new FormData(form));
  if(!id)data.photo=photo.files.length?await jpeg(photo.files[0]):'';
  const res=await fetch('/admin/news/'+(id?'remove':'publish'),{method:'POST',redirect:'error',headers:{'Content-Type':'application/json','X-News':'1'},body:JSON.stringify(data)});
  if(res.status!==(id?204:201))throw Error();
  location.reload();
 }catch{
  busy=false;
  button.disabled=false;
  statusBox.textContent=form.dataset.error;
  button.after(statusBox);
 }
}
form.onsubmit=event=>{event.preventDefault();save(form.querySelector('button'));};
for(const button of document.querySelectorAll('[data-remove]'))button.onclick=()=>save(button,button.dataset.remove);
