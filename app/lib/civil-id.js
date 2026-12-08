/* Kuwait Civil ID: 12 digits = century (2 = 1900s, 3 = 2000s), birth date YYMMDD, serial, check digit.
   Shared by the browser forms and the server so both accept exactly the same numbers.
   ponytail: check digit uses the commonly published weights; if PACI data ever disagrees, relax to the date check. */
export function civilIdValid(value){
 const id=String(value||"").replace(/\s/g,"");if(!/^[23]\d{11}$/.test(id))return false;
 const month=Number(id.slice(3,5)),day=Number(id.slice(5,7));if(month<1||month>12||day<1||day>31)return false;
 const weights=[2,1,6,3,7,9,10,5,8,4,2],check=11-weights.reduce((sum,w,i)=>sum+w*Number(id[i]),0)%11;
 return check<10&&check===Number(id[11]);
}
