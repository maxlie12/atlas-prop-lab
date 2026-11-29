(function(){
"use strict";
const $=id=>document.getElementById(id);
const list=$("asset-list"), credits=$("credits"), budget=$("budget"), status=$("asset-status");
const el=(tag,text,cls)=>{const node=document.createElement(tag);if(text)node.textContent=text;if(cls)node.className=cls;return node;};
const allocated=[];
function update(){const raw=credits.value,amount=Number(raw);const valid=raw!==""&&Number.isSafeInteger(amount)&&amount>=0;
let total=0;for(const {asset,slot} of allocated){const share=valid?Math.floor(amount*(asset.weight/100)):0;total+=share;slot.textContent=valid?share+" point đề xuất":"Chưa nhập point";}
budget.textContent=valid?"Phân bổ "+total+" / "+amount+" point · dự phòng và làm tròn "+(amount-total)+" point":"Chưa nhập ngân sách hợp lệ.";}
fetch("downloads/meshy-asset-pack.json").then(r=>{if(!r.ok)throw Error("Không tải được danh sách");return r.json();}).then(pack=>{
for(const asset of pack.assets){const article=el("article","","panel asset-item");article.append(el("small",asset.group+" · Ưu tiên "+asset.priority),el("h3",asset.name),el("p",asset.goal));const slot=el("strong");allocated.push({asset,slot});article.append(slot,el("p",asset.review),el("p",asset.prompt,"asset-prompt"));
const btn=el("button","Sao chép prompt","button secondary");btn.type="button";btn.addEventListener("click",async()=>{try{await navigator.clipboard.writeText(asset.prompt);status.textContent="Đã sao chép: "+asset.name;}catch{status.textContent="Không thể sao chép tự động. Hãy chọn văn bản prompt để sao chép.";}});
article.append(btn,el("small","Chưa tạo model · concept only"));list.append(article);}
update();}).catch(()=>{status.textContent="Không tải được danh sách. Thử mở file JSON trực tiếp."});
credits.addEventListener("input",update);
})();