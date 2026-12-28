// Display only: never changes stored dates, timestamps or booking calculations.
(function(root){
  'use strict';
  if(root.CSKDates)return;
  const locale='en-MY',timeZone='Asia/Kuala_Lumpur';
  const numeric=new Intl.DateTimeFormat(locale,{timeZone,day:'2-digit',month:'2-digit',year:'numeric'});
  const clock=new Intl.DateTimeFormat(locale,{timeZone,hour:'numeric',minute:'2-digit',hour12:true});
  function instant(value){
    if(value===null||value===undefined||value==='')return null;
    if(typeof value?.toDate==='function')return instant(value.toDate());
    if(typeof value==='object'&&!(value instanceof Date)){
      const seconds=value.seconds??value._seconds;
      if(typeof seconds==='number')return instant(seconds*1000+(value.nanoseconds??value._nanoseconds??0)/1e6);
      return null;
    }
    if(value instanceof Date||typeof value==='number'){
      const date=new Date(value);return Number.isFinite(date.getTime())?date:null;
    }
    const text=String(value).trim(),civil=text.match(/^(\d{4})-(\d{2})-(\d{2})$/),display=text.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
    if(civil||display){
      const [year,month,day]=civil?civil.slice(1):[display[3],display[2],display[1]];
      const date=new Date(year+'-'+month+'-'+day+'T00:00:00+08:00');
      if(!Number.isFinite(date.getTime()))return null;
      const parts=Object.fromEntries(numeric.formatToParts(date).map(p=>[p.type,p.value]));
      return parts.year===year&&parts.month===month&&parts.day===day?date:null;
    }
    // Accept timezone-qualified instants, never guess a numeric month/day ordering.
    if(!/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}/.test(text))return null;
    const iso=text.replace(' ','T');
    const stamp=new Date(/(?:Z|[+-]\d{2}:?\d{2})$/i.test(iso)?iso:iso+'+08:00');
    return Number.isFinite(stamp.getTime())?stamp:null;
  }
  function parts(value){const date=instant(value);return date?Object.fromEntries(numeric.formatToParts(date).map(p=>[p.type,p.value])):null;}
  function format(value,fallback='—'){const p=parts(value);return p?p.day+'/'+p.month+'/'+p.year:fallback;}
  function dateTime(value,fallback='—'){const date=instant(value);return date?format(date)+' · '+clock.format(date).toUpperCase():fallback;}
  function weekday(value,{language=locale,width='long'}={}){const date=instant(value);return date?new Intl.DateTimeFormat(language,{timeZone,weekday:width}).format(date):'';}
  function addDays(value,days){
    const p=parts(value);if(!p||!Number.isInteger(days))return '';
    const date=new Date(Date.UTC(Number(p.year),Number(p.month)-1,Number(p.day)+days));
    return date.toISOString().slice(0,10);
  }
  function month(value){const m=String(value||'').match(/^(\d{4})-(0[1-9]|1[0-2])$/);return m?m[2]+'/'+m[1]:'';}
  root.CSKDates=Object.freeze({locale,timeZone,date:format,dateTime,weekday,addDays,month});
})(globalThis);
