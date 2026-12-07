async function createCustomerDocumentPdf(data) {
  const serviceNames = {
    'Cuci Semua Seat (Tanpa Buka Seat)':'All-seat cleaning (seats in place)',
    'Cuci Semua Seat (Buka Seat)':'All-seat cleaning (seats removed)',
    'Cuci Semua Seat':'All-seat cleaning',
    'Leather Seat Cleaning (Tanpa Buka Seat)':'Leather seat cleaning (seats in place)',
    'Leather Seat Cleaning (Buka Seat)':'Leather seat cleaning (seats removed)',
    'Cuci Satu Seat Sahaja (Tanpa Buka Seat)':'Single-seat cleaning (seat in place)',
    'Cuci Satu Seat Sahaja (Buka Seat)':'Single-seat cleaning (seat removed)',
    'Cuci Bumbung Kereta':'Vehicle headliner cleaning',
    'Cuci Carpet Lantai':'Floor carpet cleaning',
    'Cuci Carpet Lantai (Satu Bahagian Sahaja)':'Floor carpet cleaning (one section)',
    'Cuci Carpet Kaki':'Floor mat cleaning',
    'Cuci Dashboard & Console Tengah':'Dashboard and centre console cleaning',
    'Cuci Door Panel':'Door panel cleaning',
    'Cuci Seat Belt':'Seat belt cleaning',
    'Cuci Boot Belakang':'Boot cleaning',
    'Cuci Frame Body Kereta':'Vehicle body frame cleaning',
    'Interior Wax':'Interior waxing',
    'Odor Treatment':'Odour treatment',
    'Sanitize Dalaman Kereta':'Vehicle interior sanitisation',
    'Steam Cleaning (For Deep Cleaning)':'Steam cleaning (deep clean)',
    'Baby Car Seat':'Baby car seat cleaning',
    'Stroller':'Pushchair cleaning',
    'Cuci Seat':'Seat cleaning',
    'Cuci 1 Seat':'Single-seat cleaning',
    'Spot Cleaning':'Spot cleaning',
    'Cuci Bumbung':'Headliner cleaning',
    'Carpet Lantai':'Floor carpet cleaning',
    'Carpet Kaki':'Floor mat cleaning',
    'Dashboard':'Dashboard cleaning',
    'Door Panel':'Door panel cleaning',
    'Frame Body':'Body frame cleaning',
    'Sanitize':'Sanitisation',
    'Full Interior Detailing':'Full interior detailing'
  };
  const serviceName = name => serviceNames[String(name || '').trim()] || String(name || 'Service not specified').replace(/\bOdor\b/g,'Odour').replace(/\bSanitize\b/g,'Sanitise');
  const { PDFDocument, StandardFonts, rgb } = PDFLib;
  const pdf = await PDFDocument.create();
  const page = pdf.addPage([595.28, 841.89]);
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const navy = rgb(23/255,36/255,56/255);
  const gold = rgb(156/255,128/255,74/255);
  const muted = rgb(100/255,116/255,139/255);
  const border = rgb(225/255,229/255,235/255);
  const white = rgb(1,1,1);
  const safe = value => String(value ?? '').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^\x20-\x7E\xA0-\xFF]/g,'?');
  const bitmapText=[];
  const draw = (value,x,y,size=10,font=regular,color=navy) => {
    const original=String(value??'');
    if(/[^\x20-\x7E\xA0-\xFF]/.test(original.normalize('NFKD').replace(/[\u0300-\u036f]/g,''))){bitmapText.push({original,x,y,size,font,color});return;}
    page.drawText(safe(original),{x,y,size,font,color});
  };
  const money = value => 'RM' + (Number(value)||0).toLocaleString('en-MY',{minimumFractionDigits:2,maximumFractionDigits:2});
  const date = value => value ? String(value).slice(0,10).split('-').reverse().join('-') : '-';
  const validity = value => { const d=new Date(String(value||'').slice(0,10)+'T00:00:00');if(Number.isNaN(d.getTime()))return '-';d.setDate(d.getDate()+7);return [String(d.getDate()).padStart(2,'0'),String(d.getMonth()+1).padStart(2,'0'),d.getFullYear()].join('-'); };
  const right = (value,y,x=550,size=10,font=bold,color=navy) => draw(value,x-font.widthOfTextAtSize(safe(value),size),y,size,font,color);
  const line = (y,x=44,w=507) => page.drawLine({start:{x,y},end:{x:x+w,y},thickness:0.8,color:border});
  const wrap = (value,maxWidth,size=10,font=regular) => {
    const words=String(value??'').split(/\s+/), lines=[];let current='';
    for(const word of words){const trial=current?current+' '+word:word;if(font.widthOfTextAtSize(safe(trial),size)>maxWidth&&current){lines.push(current);current=word;}else current=trial;}
    if(current)lines.push(current);return lines.length?lines:['-'];
  };
  const bytes = uri => Uint8Array.from(atob(uri.split(',')[1]),char=>char.charCodeAt(0));

  page.drawRectangle({x:0,y:684,width:595.28,height:158,color:navy});
  page.drawRectangle({x:0,y:680,width:595.28,height:4,color:gold});
  if(data.logo){try{const logo=await pdf.embedJpg(bytes(data.logo));page.drawRectangle({x:43,y:757,width:55,height:55,color:white});page.drawImage(logo,{x:46,y:760,width:49,height:49});}catch{}}
  draw('Cuci Seat Kereta',110,788,19,bold,white);
  draw('PAKAR HYGIENE DALAMAN KERETA',110,770,8,regular,white);
  draw('Northern Hope Enterprise (00374641-A)',44,737,10,bold,white);
  draw('Blok D-00-01, Pangsapuri Mawar, Jln KP 4/4, Taman Kota Perdana',44,720,8,regular,white);
  draw('43300 Seri Kembangan, Selangor  |  017-699 3876  |  cuciseatkereta.com',44,705,8,regular,white);

  draw(data.title,44,637,23,bold,navy);
  draw('No. '+data.reference,44,618,10,bold,gold);
  right('Date: '+date(data.date),638,550,10,regular,muted);
  line(601);
  draw('CUSTOMER',44,581,9,bold,muted);draw('VEHICLE',305,581,9,bold,muted);
  wrap(data.name,235,12,bold).slice(0,2).forEach((s,i)=>draw(s,44,562-i*15,12,bold));
  wrap(data.car,235,12,bold).slice(0,2).forEach((s,i)=>draw(s,305,562-i*15,12,bold));
  draw(data.phone||'-',44,528,9,regular,muted);draw(data.plate||'-',305,528,9,regular,muted);
  line(508);
  draw('SERVICE DETAILS',44,488,10,bold,navy);
  let y=466;
  const services=data.services.length?data.services:[{name:'Service not specified',price:data.total}];
  services.forEach((service,index)=>{
    const lines=wrap((index+1)+'. '+serviceName(service.name),385,10);
    lines.forEach((s,i)=>draw(s,44,y-i*14,10,regular));
    right(Number(service.price)>0?money(service.price):'Included',y);
    y-=Math.max(1,lines.length)*14+8;
  });
  y-=12;line(y+12);
  const rows=[['Service total',money(data.total)]];
  if(data.type==='deposit'){
    rows.push(['Deposit requested',money(data.depositRequested)],['Received up to this payment',money(data.paid)],['Balance after this payment',money(data.balance)]);
  } else if(data.type==='invoice') rows.push(['Payments received',money(data.paid)]);
  rows.forEach(([label,value])=>{draw(label,44,y,10,regular,muted);right(value,y);y-=20;});
  y-=23;
  page.drawRectangle({x:44,y:y-15,width:507,height:41,color:rgb(245/255,246/255,249/255),borderColor:border,borderWidth:1});
  const totalLabel=data.type==='quotation'?'QUOTED TOTAL':data.type==='invoice'?'BALANCE DUE':data.type==='deposit'?'DEPOSIT RECEIVED':'TOTAL RECEIVED';
  const totalValue=data.type==='quotation'?data.total:data.type==='invoice'?data.balance:data.type==='deposit'?data.depositAmount:data.paid;
  draw(totalLabel,57,y+1,11,bold);right(money(totalValue),y-1,538,17,bold);
  y-=52;
  if(data.type==='deposit'){
    draw('PAYMENT ACKNOWLEDGEMENT',44,y,10,bold);y-=19;
    draw(date(data.depositDate)+'  |  '+(data.depositMethod||'Method not recorded'),44,y,9,regular,muted);
    right(money(data.depositAmount),y);y-=19;
    draw((data.confirmed?'Confirmed appointment: ':'Requested appointment: ')+date(data.bookingDate)+'  '+(data.bookingTime||'Time to be agreed'),44,y,9);y-=25;
  } else if(data.type==='receipt'&&data.payments.length){
    draw('PAYMENT RECORD',44,y,10,bold);y-=19;
    data.payments.slice(0,8).forEach(p=>{draw(date(p.date)+'  |  '+(p.method||'Method not recorded'),44,y,9,regular,muted);right(money(p.amount),y);y-=17;});
    if(data.paidInFull){draw('Paid in full',44,y-4,9,bold,rgb(33/255,134/255,109/255));y-=18;}
  }
  if(data.type==='invoice'){
    y-=4;line(y+12);draw('PAYMENT DETAILS',44,y,10,bold,gold);y-=17;
    draw('Bank: '+data.bank.bank,44,y,9);y-=15;draw('Account name: '+data.bank.name,44,y,9);y-=15;draw('Account no.: '+data.bank.account,44,y,9);
    if(data.qr){try{const qr=await pdf.embedPng(bytes(data.qr));page.drawImage(qr,{x:454,y:y-8,width:77,height:77});}catch{}}
  }
  if(data.type==='quotation') { draw('Valid until '+validity(data.date)+'. Price subject to vehicle inspection.',44,y-13,9,regular,muted); y-=28; }
  if(data.type==='deposit') { draw(data.confirmed?'Deposit received; booking confirmed subject to the agreed schedule.':'Deposit received; booking awaits confirmation and capacity checks.',44,y-10,9,regular,muted); y-=26; }
  if(data.type==='invoice') { draw('Please quote the invoice reference when making payment.',44,y-23,9,regular,muted); y-=34; }
  if(data.type==='receipt') { draw('This receipt acknowledges cleared payments recorded above.',44,y-13,9,regular,muted); y-=28; }
  line(87);draw('Thank you for choosing Cuci Seat Kereta.',44,66,10,bold);
  draw('Digitally generated document. No signature is required. Please retain for your records.',44,50,8,regular,muted);
  for(const item of bitmapText){
    const scale=3,canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
    ctx.font=`${item.font===bold?'700':'400'} ${item.size*scale}px Arial, sans-serif`;
    canvas.width=Math.ceil(ctx.measureText(item.original).width)+6;
    canvas.height=Math.ceil(item.size*scale*1.5);
    ctx.font=`${item.font===bold?'700':'400'} ${item.size*scale}px Arial, sans-serif`;
    ctx.fillStyle=`rgb(${Math.round(item.color.red*255)},${Math.round(item.color.green*255)},${Math.round(item.color.blue*255)})`;
    ctx.textBaseline='alphabetic';ctx.fillText(item.original,2,item.size*scale);
    const image=await pdf.embedPng(bytes(canvas.toDataURL('image/png')));
    page.drawImage(image,{x:item.x,y:item.y-item.size*.12,width:canvas.width/scale,height:canvas.height/scale});
  }
  return new Blob([await pdf.save()],{type:'application/pdf'});
}
