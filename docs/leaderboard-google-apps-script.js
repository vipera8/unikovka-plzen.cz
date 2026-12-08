const ADMIN_PASSWORD_PROPERTY = 'ADMIN_PASSWORD';
const LEAD_NOTIFICATION_EMAIL = 'info@unikovka-plzen.cz';
const PUBLIC_FROM_EMAIL = 'info@unikovka-plzen.cz';
const PUBLIC_EMAIL_NAME = 'Únikovka Plzeň';
const SPREADSHEET_ID = '16i2AtR6o3C6cMnXaDelDcynyQmpq7id1TtSc_bSj72E';
const GOOGLE_REVIEW_URL = 'https://g.page/r/CThaNwiGz76cEBM/review';
const FACEBOOK_REVIEW_URL = 'https://www.facebook.com/profile.php?id=61591459980333&sk=reviews';
const FINISHED_TEAM_ADMIN_VISIBLE_MS = 2 * 60 * 60 * 1000;
const SHEETS = {
  leaderboard: 'Leaderboard', teams: 'Teams', events: 'Events',
  accessCodes: 'AccessCodes', leads: 'Leads', vouchers: 'Vouchers', secrets: 'StationSecrets',
  secretImages: 'SecretImages'
};
const HEADERS = {
  accessCodes: ['accessCode','customerName','email','phone','orderType','variant','status','createdAt','assignedAt','notes','teamId','teamName','startedAt','lastUsedAt','reviewEmailSentAt','activeDeviceId','activeDeviceAt','createdAtCz','assignedAtCz','startedAtCz','lastUsedAtCz','reviewEmailSentAtCz','activeDeviceAtCz','gameStatus','currentStation','stationTitle','updatedAtCz','finishTimeCz'],
  leads: ['time','type','name','email','phone','payload','status','amountKc','confirmedEmailSentAt','paidEmailSentAt','voucherCode','voucherValidUntil','accessCode','accessCodeCreatedAt','trafficSource','trafficMedium','trafficCampaign','trafficTerm','trafficContent','gclid','gbraid','wbraid','referrer','landingPage','pageUrl'],
  vouchers: ['voucherCode','status','buyerName','buyerEmail','phone','amountKc','variant','createdAt','paidAt','validUntil','leadRow','usedAt','notes','accessCode'],
  secrets: ['stationId','title','unlockCode','hintsJson','solutionJson'],
  secretImages: ['fileName','driveFileId','mimeType','notes'],
  teams: ['id','team','accessCode','variant','currentStation','stationTitle','startTime','updatedAt','finished','finishTime','hints','solutions','wrong','wrongTotal','completed','lastPos','startTimeCz','updatedAtCz','finishTimeCz'],
  events: ['time','timeCz','teamId','team','accessCode','variant','type','eventName','station','stationTitle','hint','value','detail'],
  leaderboard: ['id','team','total','totalTimeCz','hints','solutions','title','date','dateCz','variant','accessCode']
};

function onOpen(){ SpreadsheetApp.getUi().createMenu('Hrava Plzen').addItem('Pripravit tabulky','setupSheets').addItem('Nastavit rozbalovaci status a ceny','setupLeadDropdowns').addItem('Zpracovat zaplacene objednavky','processPaidLeadsManual').addItem('Opravit voucher vybraneho radku','repairSelectedVoucherRow').addItem('Obnovit prehled pristupovych kodu','refreshAccessCodeOverview').addItem('Obnovit citelne casy zebricku','refreshLeaderboardTimes').addItem('Vygenerovat voucherovy kod','generateVoucherManual').addItem('Nainstalovat automaticke e-maily','installLeadStatusTrigger').addItem('Vygenerovat 10 kodu - delsi varianta','generateTenLongCodes').addItem('Vygenerovat 10 kodu - kratka varianta','generateTenShortCodes').addToUi(); }
function setupSheets(){ Object.keys(SHEETS).forEach(k=>getSheet_(SHEETS[k], HEADERS[k])); setupLeadDropdowns_(); setupAccessCodeDropdowns_(); }
function setupAccessCodeDropdowns_(){
  const sh=getSheet_(SHEETS.accessCodes, HEADERS.accessCodes);
  const headers=sh.getRange(1,1,1,sh.getLastColumn()).getValues()[0].map(String);
  const statusCol=headers.indexOf('gameStatus')+1;
  const orderTypeCol=headers.indexOf('orderType')+1;
  [statusCol,orderTypeCol].filter(c=>c>0).forEach(c=>{
    sh.getRange(2,c,Math.max(sh.getMaxRows()-1,1),1).clearDataValidations();
  });
}
function refreshAccessCodeOverview(){
  setupSheets();
  const sh=getSheet_(SHEETS.accessCodes, HEADERS.accessCodes);
  const vals=sh.getDataRange().getValues();
  if(vals.length<2) return;
  const headers=vals[0].map(String);
  const teamRows=rows_(SHEETS.teams).filter(t=>String(t.accessCode||'').trim()).sort((a,b)=>String(b.updatedAt||'').localeCompare(String(a.updatedAt||'')));
  const latestByCode={};
  teamRows.forEach(t=>{
    const code=normalize_(t.accessCode);
    if(code && !latestByCode[code]) latestByCode[code]=t;
  });
  for(let r=1;r<vals.length;r++){
    const row={};
    headers.forEach((h,i)=>row[h]=vals[r][i]);
    const code=normalize_(row.accessCode);
    if(!code) continue;
    const team=latestByCode[code];
    const values=accessCodeTimeValues_({
      createdAt:row.createdAt,
      orderType:cleanAccessCodeOrderType_(row.orderType,row.variant),
      assignedAt:row.assignedAt,
      startedAt:team ? (row.startedAt || team.startTime || '') : row.startedAt,
      lastUsedAt:row.lastUsedAt,
      reviewEmailSentAt:row.reviewEmailSentAt,
      activeDeviceAt:row.activeDeviceAt,
      teamId:team ? String(team.id||'') : String(row.teamId||''),
      teamName:team ? String(team.team||'') : String(row.teamName||''),
      currentStation:team ? Number(team.currentStation||'') || '' : String(row.currentStation||''),
      stationTitle:team ? String(team.stationTitle||'') : String(row.stationTitle||''),
      updatedAtCz:team ? (String(team.updatedAtCz||'') || formatDateTimeCz_(team.updatedAt)) : String(row.updatedAtCz||''),
      finishTimeCz:team ? (String(team.finishTimeCz||'') || formatDateTimeCz_(team.finishTime)) : String(row.finishTimeCz||''),
      gameStatus:team ? accessCodeStatusFromTeam_(team) : (String(row.startedAt||'').trim() ? 'hraje se' : (String(row.lastUsedAt||'').trim() ? 'kod pouzit' : 'nepouzity'))
    });
    Object.keys(values).forEach(k=>{
      const c=headers.indexOf(k);
      if(c>=0) sh.getRange(r+1,c+1).setValue(values[k]);
    });
  }
  SpreadsheetApp.flush();
  try{ SpreadsheetApp.getUi().alert('Prehled kodu byl obnoven.'); }catch(e){}
}
const LEAD_STATUS_OPTIONS = ['nové','čeká na platbu','potvrzeno','zaplaceno','odesláno','čeká na odpověď','zrušeno','vyřízeno'];
const LEAD_AMOUNT_OPTIONS = ['500','750','1000','1200','1500','1600','1900'];
const FINANCIAL_VOUCHER_AMOUNTS = ['500','750','1000'];
function setupLeadStatusValidation(){ setupLeadDropdowns_(); }
function setupLeadDropdowns(){ setupLeadDropdowns_(); }
function setupLeadDropdowns_(){
  const sh=getSheet_(SHEETS.leads, HEADERS.leads);
  arrangeLeadAmountColumn_(sh);
  const headers=sh.getRange(1,1,1,Math.max(sh.getLastColumn(),1)).getValues()[0].map(String);
  const rows=Math.max(sh.getMaxRows()-1,999);
  if(sh.getMaxRows()<rows+1) sh.insertRowsAfter(sh.getMaxRows(), rows+1-sh.getMaxRows());
  setLeadDropdown_(sh,headers,'status',LEAD_STATUS_OPTIONS,rows);
  setLeadDropdown_(sh,headers,'amountKc',LEAD_AMOUNT_OPTIONS,rows);
}
function arrangeLeadAmountColumn_(sh){
  const headers=sh.getRange(1,1,1,Math.max(sh.getLastColumn(),1)).getValues()[0].map(String);
  const statusCol=headers.indexOf('status')+1;
  const amountCol=headers.indexOf('amountKc')+1;
  if(statusCol>0 && amountCol>0 && amountCol!==statusCol+1) sh.moveColumns(sh.getRange(1,amountCol,sh.getMaxRows(),1), statusCol+1);
}
function setLeadDropdown_(sh,headers,columnName,options,rows){
  const col=headers.indexOf(columnName)+1;
  if(col<1) return;
  const range=sh.getRange(2,col,rows,1);
  range.clearDataValidations();
  const rule=SpreadsheetApp.newDataValidation().requireValueInList(options,true).setAllowInvalid(false).build();
  range.setDataValidation(rule);
  SpreadsheetApp.flush();
}
function processPaidLeadsManual(){
  setupSheets();
  const sh=getSheet_(SHEETS.leads, HEADERS.leads);
  const headers=sh.getRange(1,1,1,sh.getLastColumn()).getValues()[0].map(String);
  const lastRow=sh.getLastRow();
  let processed=0, skipped=0;
  const errors=[];
  for(let row=2; row<=lastRow; row++){
    const values=sh.getRange(row,1,1,headers.length).getValues()[0];
    const item={}; headers.forEach((h,i)=>item[h]=values[i]);
    if(normalizeLeadStatus_(item.status)!=='paid' || String(item.paidEmailSentAt||'').trim()){
      skipped++;
      continue;
    }
    try{
      handleLeadStatusRow_(sh,row,headers);
      const paidCol=headers.indexOf('paidEmailSentAt')+1;
      const paidValue=paidCol>0 ? String(sh.getRange(row,paidCol).getValue()||'').trim() : '';
      if(paidValue) processed++; else errors.push('Radek '+row+': objednavka nebyla zpracovana, zkontrolujte type a email.');
    }catch(err){
      errors.push('Radek '+row+': '+(err && err.message ? err.message : String(err)));
    }
  }
  SpreadsheetApp.flush();
  const message='Zpracovano: '+processed+'\nPreskoceno: '+skipped+(errors.length?'\n\nChyby:\n'+errors.join('\n'):'');
  try{ SpreadsheetApp.getUi().alert(message); }catch(e){ Logger.log(message); }
}
function repairVoucherRows(){
  try{ SpreadsheetApp.getUi().alert('Hromadna oprava voucheru je vypnuta. Oznacte konkretni radek v Leads a pouzijte: Opravit voucher vybraneho radku.'); }catch(e){}
  return;
  setupSheets();
  const sh=getSheet_(SHEETS.leads, HEADERS.leads);
  const headers=sh.getRange(1,1,1,sh.getLastColumn()).getValues()[0].map(String);
  const lastRow=sh.getLastRow();
  let repaired=0, skipped=0;
  const errors=[];
  for(let row=2; row<=lastRow; row++){
    const values=sh.getRange(row,1,1,headers.length).getValues()[0];
    const item={}; headers.forEach((h,i)=>item[h]=values[i]);
    const type=String(item.type||'').trim().toLowerCase();
    const status=normalizeLeadStatus_(item.status);
    if(type!=='poukaz' || status!=='paid'){
      skipped++;
      continue;
    }
    try{
      const p=parseJson_(item.payload,{});
      const before=JSON.stringify({
        voucherCode:String(item.voucherCode||'').trim(),
        voucherValidUntil:formatVoucherDate_(item.voucherValidUntil),
        accessCode:String(item.accessCode||'').trim()
      });
      const accessCode=isFinancialVoucher_(p) ? '' : (String(item.accessCode||'').trim() || ensureVoucherAccessCode_(item,p,row));
      const voucher=ensureVoucherForLead_(item,p,row,accessCode,{trustLead:true});
      if(!String(item.voucherCode||'').trim()) setLeadCell_(sh,row,headers,'voucherCode',voucher.code);
      if(!String(item.voucherValidUntil||'').trim()) setLeadCell_(sh,row,headers,'voucherValidUntil',voucher.validUntil);
      if(isFinancialVoucher_(p)){
        setLeadCell_(sh,row,headers,'accessCode','');
        setLeadCell_(sh,row,headers,'accessCodeCreatedAt','');
      }else{
        if(!String(item.accessCode||'').trim()) setLeadCell_(sh,row,headers,'accessCode',voucher.accessCode || accessCode);
        if(!String(item.accessCodeCreatedAt||'').trim()) setLeadCell_(sh,row,headers,'accessCodeCreatedAt',new Date().toISOString());
      }
      const after=JSON.stringify({voucherCode:voucher.code,voucherValidUntil:voucher.validUntil,accessCode:voucher.accessCode || accessCode});
      if(before!==after || !voucher.foundExisting) repaired++; else skipped++;
    }catch(err){
      errors.push('Radek '+row+': '+(err && err.message ? err.message : String(err)));
    }
  }
  SpreadsheetApp.flush();
  const message='Opraveno voucheru: '+repaired+'\nPreskoceno: '+skipped+(errors.length?'\n\nChyby:\n'+errors.join('\n'):'' );
  try{ SpreadsheetApp.getUi().alert(message); }catch(e){ Logger.log(message); }
}
function repairSelectedVoucherRow(){
  setupSheets();
  const active=SpreadsheetApp.getActiveRange();
  if(!active) return SpreadsheetApp.getUi().alert('Nejdrive oznacte radek objednavky v zalozce Leads.');
  const leads=getSheet_(SHEETS.leads, HEADERS.leads);
  if(active.getSheet().getName()!==SHEETS.leads || active.getRow()<2) return SpreadsheetApp.getUi().alert('Oznacte jeden radek v zalozce Leads.');
  const row=active.getRow();
  const headers=leads.getRange(1,1,1,leads.getLastColumn()).getValues()[0].map(String);
  const values=leads.getRange(row,1,1,headers.length).getValues()[0];
  const item={}; headers.forEach((h,i)=>item[h]=values[i]);
  const type=String(item.type||'').trim().toLowerCase();
  if(type!=='poukaz') return SpreadsheetApp.getUi().alert('Vybrany radek neni objednavka poukazu.');
  const p=parseJson_(item.payload,{});
  const financial=isFinancialVoucher_(p);
  let accessCode=String(item.accessCode||'').trim();
  let regeneratedAccessCode=false;
  if(financial) accessCode='';
  if(accessCode && accessCodeUsedOutsideLeadRow_(accessCode,row,String(item.email||''))){
    accessCode='';
    regeneratedAccessCode=true;
    setLeadCell_(leads,row,headers,'accessCode','');
  }
  if(!financial && !accessCode){
    const codeItem=Object.assign({},item,{accessCode:''});
    accessCode=ensureVoucherAccessCode_(codeItem,p,row);
  }
  let voucherCode=String(item.voucherCode||'').trim();
  if(!voucherCode){
    voucherCode=createVoucherCode_();
    setLeadCell_(leads,row,headers,'voucherCode',voucherCode);
  }
  let validUntil=formatVoucherDate_(item.voucherValidUntil);
  if(!validUntil){
    validUntil=voucherValidUntilFromLead_(item);
    setLeadCell_(leads,row,headers,'voucherValidUntil',validUntil);
  }
  if(financial){
    setLeadCell_(leads,row,headers,'accessCode','');
    setLeadCell_(leads,row,headers,'accessCodeCreatedAt','');
  }else{
    if(!String(item.accessCode||'').trim() || regeneratedAccessCode) setLeadCell_(leads,row,headers,'accessCode',accessCode);
    if(!String(item.accessCodeCreatedAt||'').trim() || regeneratedAccessCode) setLeadCell_(leads,row,headers,'accessCodeCreatedAt',new Date().toISOString());
  }
  upsertVoucherRowFromLead_(row,item,p,voucherCode,validUntil,accessCode);
  SpreadsheetApp.flush();
  SpreadsheetApp.getUi().alert('Voucher pro vybrany radek byl doplnen/opraven podle hodnot v Leads:\n'+voucherCode+'\nPlatnost: '+validUntil+(regeneratedAccessCode?'\n\nDuplicitni pristupovy kod byl nahrazen novym kodem:\n'+accessCode:''));
}
function upsertVoucherRowFromLead_(leadRow,item,p,voucherCode,validUntil,accessCode){
  const sh=getSheet_(SHEETS.vouchers, HEADERS.vouchers);
  const headers=sh.getRange(1,1,1,sh.getLastColumn()).getValues()[0].map(String);
  const leadCol=headers.indexOf('leadRow');
  const codeCol=headers.indexOf('voucherCode');
  const emailCol=headers.indexOf('buyerEmail');
  const buyerName=String(item.name||p['Jméno objednatele']||p['Jméno a příjmení']||p['Jméno']||'');
  const buyerEmail=String(item.email||'');
  const phone=String(item.phone||p['Telefon']||'');
  const amount=String(item.amountKc||inferLeadAmountKc_('poukaz',p)||'');
  const variant=isFinancialVoucher_(p) ? 'Finanční poukaz – '+amountLabel_(amount) : String(p['Varianta hry']||p['Varianta']||p['Typ poukazu']||'');
  let targetRow=-1;
  if(sh.getLastRow()>1){
    const vals=sh.getRange(2,1,sh.getLastRow()-1,headers.length).getValues();
    for(let i=0;i<vals.length;i++){
      const sameCode=voucherCode && codeCol>=0 && normalize_(vals[i][codeCol])===normalize_(voucherCode);
      const sameLead=leadCol>=0 && String(vals[i][leadCol])===String(leadRow);
      const sameBuyer=!buyerEmail || emailCol<0 || normalize_(vals[i][emailCol])===normalize_(buyerEmail);
      if(sameCode || (sameLead && sameBuyer)){ targetRow=i+2; break; }
    }
  }
  const paidAt=czDateTime_();
  const rowItem={
    voucherCode,
    status:'zaplaceno',
    buyerName,
    buyerEmail,
    phone,
    amountKc:amount,
    variant,
    createdAt:paidAt,
    paidAt,
    validUntil,
    leadRow,
    usedAt:'',
    notes:'',
    accessCode
  };
  const rowValues=headers.map(h=>rowItem[h]!==undefined?rowItem[h]:'');
  if(targetRow>0) sh.getRange(targetRow,1,1,rowValues.length).setValues([rowValues]);
  else sh.appendRow(rowValues);
}
function refreshLeaderboardTimes(){
  setupSheets();
  const sh=getSheet_(SHEETS.leaderboard, HEADERS.leaderboard);
  const headers=sh.getRange(1,1,1,sh.getLastColumn()).getValues()[0].map(String);
  const totalCol=headers.indexOf('total')+1;
  const totalTimeCol=headers.indexOf('totalTimeCz')+1;
  if(totalCol<1 || totalTimeCol<1) return;
  const lastRow=sh.getLastRow();
  if(lastRow<2) return;
  const totals=sh.getRange(2,totalCol,lastRow-1,1).getValues();
  const values=totals.map(row=>[durationTimeCz_(row[0])]);
  sh.getRange(2,totalTimeCol,values.length,1).setValues(values);
  SpreadsheetApp.flush();
  try{ SpreadsheetApp.getUi().alert('Citelne casy zebricku byly obnoveny.'); }catch(e){}
}
function generateTenFreeCodes(){ generateTenLongCodes(); }
function generateTenLongCodes(){ setupSheets(); const codes=createAccessCodes_({count:10,status:'active',orderType:'delsi varianta',variant:'long'}); SpreadsheetApp.getUi().alert('Vygenerovane kody pro delsi variantu:\n'+codes.join('\n')); }
function generateTenShortCodes(){ setupSheets(); const codes=createAccessCodes_({count:10,status:'active',orderType:'kratka varianta',variant:'short'}); SpreadsheetApp.getUi().alert('Vygenerovane kody pro kratkou variantu:\n'+codes.join('\n')); }
function generateVoucherManual(){ setupSheets(); const code=createVoucherCode_(); const sh=getSheet_(SHEETS.vouchers, HEADERS.vouchers); const headers=sh.getRange(1,1,1,sh.getLastColumn()).getValues()[0].map(String); const item={voucherCode:code,status:'vytvořen',createdAt:czDateTime_()}; sh.appendRow(headers.map(h=>item[h]!==undefined?item[h]:'')); SpreadsheetApp.getUi().alert('Vygenerovaný voucherový kód:\n'+code); }
function createVoucherCode_(){
  const existing=new Set();
  addExistingCodes_(existing, SHEETS.vouchers, HEADERS.vouchers, 'voucherCode');
  addExistingCodes_(existing, SHEETS.leads, HEADERS.leads, 'voucherCode');
  let code;
  do { code='HP-V-'+Utilities.getUuid().replace(/-/g,'').slice(0,8).toUpperCase(); } while(existing.has(normalize_(code)));
  return code;
}
function addExistingCodes_(target,sheetName,headersFallback,columnName){
  const sh=getSheet_(sheetName, headersFallback);
  const lastRow=sh.getLastRow();
  if(lastRow<2) return;
  const headers=sh.getRange(1,1,1,sh.getLastColumn()).getValues()[0].map(String);
  const col=headers.indexOf(columnName)+1;
  if(col<1) return;
  sh.getRange(2,col,lastRow-1,1).getValues().flat().forEach(v=>{
    const code=normalize_(v);
    if(code) target.add(code);
  });
}
function addExistingAccessCodes_(target){
  addExistingCodes_(target, SHEETS.accessCodes, HEADERS.accessCodes, 'accessCode');
  addExistingCodes_(target, SHEETS.leads, HEADERS.leads, 'accessCode');
  addExistingCodes_(target, SHEETS.vouchers, HEADERS.vouchers, 'accessCode');
}
function accessCodeUsedOutsideLeadRow_(code,currentLeadRow,currentEmail){
  const wanted=normalize_(code);
  if(!wanted) return false;
  const email=normalize_(currentEmail);
  const leads=getSheet_(SHEETS.leads, HEADERS.leads);
  if(leads.getLastRow()>1){
    const headers=leads.getRange(1,1,1,leads.getLastColumn()).getValues()[0].map(String);
    const accessCol=headers.indexOf('accessCode');
    if(accessCol>=0){
      const vals=leads.getRange(2,1,leads.getLastRow()-1,headers.length).getValues();
      for(let i=0;i<vals.length;i++){
        if(i+2===Number(currentLeadRow)) continue;
        if(normalize_(vals[i][accessCol])===wanted) return true;
      }
    }
  }
  const vouchers=getSheet_(SHEETS.vouchers, HEADERS.vouchers);
  if(vouchers.getLastRow()>1){
    const headers=vouchers.getRange(1,1,1,vouchers.getLastColumn()).getValues()[0].map(String);
    const accessCol=headers.indexOf('accessCode');
    const leadCol=headers.indexOf('leadRow');
    const emailCol=headers.indexOf('buyerEmail');
    if(accessCol>=0){
      const vals=vouchers.getRange(2,1,vouchers.getLastRow()-1,headers.length).getValues();
      for(let i=0;i<vals.length;i++){
        if(normalize_(vals[i][accessCol])!==wanted) continue;
        const sameLead=leadCol>=0 && String(vals[i][leadCol])===String(currentLeadRow);
        const sameEmail=email && emailCol>=0 && normalize_(vals[i][emailCol])===email;
        if(!sameLead && !sameEmail) return true;
      }
    }
  }
  return false;
}
function ensureVoucherForLead_(item,p,row,accessCode,options){
  const trustLead=!!(options && options.trustLead);
  const financial=isFinancialVoucher_(p);
  if(financial) accessCode='';
  const sh=getSheet_(SHEETS.vouchers, HEADERS.vouchers);
  const values=sh.getLastRow()>1 ? sh.getDataRange().getValues() : [HEADERS.vouchers];
  const headers=values[0].map(String);
  const leadCol=headers.indexOf('leadRow');
  const codeCol=headers.indexOf('voucherCode');
  const validCol=headers.indexOf('validUntil');
  const accessCol=headers.indexOf('accessCode');
  const statusCol=headers.indexOf('status');
  const paidAtCol=headers.indexOf('paidAt');
  let code=String(item.voucherCode||'').trim();
  let validUntil=formatVoucherDate_(item.voucherValidUntil);
  let existingRow=-1;
  let existingByCodeRow=-1;
  if(leadCol>=0 || (code && codeCol>=0)){
    for(let i=1;i<values.length;i++){
      const sameLead=leadCol>=0 && String(values[i][leadCol])===String(row);
      const sameCode=code && codeCol>=0 && normalize_(values[i][codeCol])===normalize_(code);
      if(sameLead && existingRow<0) existingRow=i+1;
      if(sameCode && existingByCodeRow<0) existingByCodeRow=i+1;
    }
  }
  existingRow=existingRow>0 ? existingRow : existingByCodeRow;
  let existingAccess='';
  if(existingRow>0){
    const existing=values[existingRow-1];
    existingAccess=accessCol>=0 ? String(existing[accessCol]||'') : '';
    const existingCode=codeCol>=0 ? String(existing[codeCol]||'') : String(existing[0]||'');
    const existingValid=validCol>=0 ? formatVoucherDate_(existing[validCol]) : '';
    if(!code || !trustLead) code=existingCode || code;
    if(!validUntil || !trustLead) validUntil=existingValid || validUntil;
  }
  if(!code) code=createVoucherCode_();
  const paidAt=czDateTime_();
  if(!validUntil) validUntil=voucherValidUntilFromLead_(item);
  const buyerName=String(item.name||p['Jméno objednatele']||p['Jméno a příjmení']||p['Jméno']||'');
  const buyerEmail=String(item.email||'');
  const phone=String(item.phone||p['Telefon']||'');
  const amount=String(item.amountKc||inferLeadAmountKc_('poukaz',p)||'');
  const variant=financial ? 'Finanční poukaz – '+amountLabel_(amount) : String(p['Varianta hry']||p['Varianta']||p['Typ poukazu']||'');
  const rowItem={voucherCode:code,status:'zaplaceno',buyerName,buyerEmail,phone,amountKc:amount,variant,createdAt:paidAt,paidAt,validUntil,leadRow:row,usedAt:'',notes:'',accessCode:accessCode||''};
  if(existingRow>0){
    if(codeCol>=0) sh.getRange(existingRow,codeCol+1).setValue(code);
    if(validCol>=0) sh.getRange(existingRow,validCol+1).setValue(validUntil);
    if(accessCol>=0 && (accessCode || financial)) sh.getRange(existingRow,accessCol+1).setValue(accessCode);
    if(statusCol>=0) sh.getRange(existingRow,statusCol+1).setValue('zaplaceno');
    if(paidAtCol>=0 && !String(sh.getRange(existingRow,paidAtCol+1).getValue()||'').trim()) sh.getRange(existingRow,paidAtCol+1).setValue(paidAt);
    return {code, validUntil, accessCode:financial ? '' : (accessCode||existingAccess||''), foundExisting:true};
  }
  sh.appendRow(headers.map(h=>rowItem[h]!==undefined?rowItem[h]:''));
  return {code, validUntil, accessCode:accessCode||'', foundExisting:false};
}
function voucherValidUntil_(){
  const parts=Utilities.formatDate(new Date(), 'Europe/Prague', 'yyyy-MM-dd').split('-').map(Number);
  const d=new Date(parts[0]+1, parts[1]-1, parts[2]);
  return Utilities.formatDate(d, 'Europe/Prague', 'dd.MM.yyyy');
}
function voucherValidUntilFromLead_(item){
  const paidAt=String(item.paidEmailSentAt||'').trim();
  const base=paidAt ? new Date(paidAt) : new Date();
  if(!isNaN(base)){
    const parts=Utilities.formatDate(base, 'Europe/Prague', 'yyyy-MM-dd').split('-').map(Number);
    const d=new Date(parts[0]+1, parts[1]-1, parts[2]);
    return Utilities.formatDate(d, 'Europe/Prague', 'dd.MM.yyyy');
  }
  return voucherValidUntil_();
}
function formatVoucherDate_(value){
  if(!value) return '';
  if(Object.prototype.toString.call(value)==='[object Date]' && !isNaN(value)){
    return Utilities.formatDate(value, 'Europe/Prague', 'dd.MM.yyyy');
  }
  const s=String(value).trim();
  const cz=s.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/);
  if(cz) return ('0'+cz[1]).slice(-2)+'.'+('0'+cz[2]).slice(-2)+'.'+cz[3];
  const d=new Date(s);
  if(!isNaN(d)) return Utilities.formatDate(d, 'Europe/Prague', 'dd.MM.yyyy');
  return s;
}
function ensureLeadAccessCode_(item,p,row,sourceLabel){
  if(String(item.accessCode||'').trim()) return String(item.accessCode).trim();
  const variant=leadVariant_(p,item);
  const name=String(item.name||p['Jméno a příjmení']||p['Jméno objednatele']||p['Jméno']||'');
  const email=String(item.email||p['E-mail']||'');
  const phone=String(item.phone||p['Telefon']||'');
  const source=sourceLabel || 'Rezervace';
  const codes=createAccessCodes_({
    count:1,
    status:'active',
    orderType:source+' - '+variantLabel_(variant),
    variant,
    customerName:name,
    email,
    phone,
    notes:source+' z Leads, řádek '+row
  });
  return codes[0] || '';
}
function ensureReservationAccessCode_(item,p,row){ return ensureLeadAccessCode_(item,p,row,'Rezervace'); }
function ensureVoucherAccessCode_(item,p,row){ return ensureLeadAccessCode_(item,p,row,'Dárkový poukaz'); }
function leadVariant_(p,item){
  const text=String(p['Varianta hry']||p['Varianta']||p['Typ poukazu']||item?.variant||item?.orderType||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  return text.indexOf('krat')>=0 || text.indexOf('short')>=0 ? 'short' : 'long';
}
function voucherType_(p){
  return String(p && p['Typ poukazu'] || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim();
}
function isFinancialVoucher_(p){ return voucherType_(p).indexOf('financni castku')>=0; }
function financialVoucherAmountKc_(p){
  const raw=String(p && p['Hodnota poukazu'] || '').replace(/\s/g,'').replace(/Kč/gi,'');
  return FINANCIAL_VOUCHER_AMOUNTS.indexOf(raw)>=0 ? raw : '';
}
function validateVoucherPayload_(p){
  const type=voucherType_(p);
  if(type.indexOf('celou hru')>=0){
    if(!String(p['Varianta hry']||'').trim() || !String(p['Počet hráčů']||'').trim()) return {ok:false,error:'missing_voucher_game_fields'};
    return {ok:true};
  }
  if(isFinancialVoucher_(p)) return financialVoucherAmountKc_(p) ? {ok:true} : {ok:false,error:'invalid_voucher_amount'};
  return {ok:false,error:'invalid_voucher_type'};
}
function installLeadStatusTrigger(){ ScriptApp.getProjectTriggers().filter(t=>t.getHandlerFunction()==='leadStatusOnEdit_').forEach(t=>t && ScriptApp.deleteTrigger(t)); ScriptApp.newTrigger('leadStatusOnEdit_').forSpreadsheet(workbook_()).onEdit().create(); }

function doGet(e){
  const a=String(e.parameter.action||'list');
  if(a==='validateAccessCode') return validateAccessCode_(e);
  if(a==='deviceStatus') return deviceStatus_(e);
  if(a==='checkStationCode') return checkStationCode_(e);
  if(a==='hint') return hint_(e);
  if(a==='solution') return solution_(e);
  if(a==='lead') return saveLead_(e);
  if(a==='generateCodes') return requireAdmin_(e,()=>json_({ok:true,codes:createAccessCodes_(e.parameter)},e));
  if(a==='listCodes') return requireAdmin_(e,()=>json_({ok:true,codes:rows_(SHEETS.accessCodes)},e));
  if(a==='state') return saveTeamState_(e);
  if(a==='event') return saveEvent_(e);
  if(a==='restore') return restoreTeamByCode_(e);
  if(a==='admin') return requireAdmin_(e,()=>json_(adminData_(),e));
  if(a==='adminStation') return requireAdmin_(e,()=>json_(adminStationData_(e),e));
  if(a==='add') return addLeaderboard_(e);
  return json_({rows:leaderboardRows_(e.parameter.variant)},e);
}

function adminPassword_(){ return String(PropertiesService.getScriptProperties().getProperty(ADMIN_PASSWORD_PROPERTY) || ''); }
function requireAdmin_(e,fn){ if(!adminPassword_() || String(e.parameter.adminPassword||'')!==adminPassword_()) return json_({ok:false,error:'unauthorized'},e); return fn(); }
function normalize_(v){ return String(v||'').trim().toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\s+/g,''); }
function parseJson_(v,f){ try{return JSON.parse(String(v||''));}catch(e){return f;} }
function mediaTypeFromName_(name){ const ext=String(name||'').split('.').pop().toLowerCase(); if(ext==='jpg'||ext==='jpeg') return 'image/jpeg'; if(ext==='png') return 'image/png'; if(ext==='webp') return 'image/webp'; return 'application/octet-stream'; }
function czDateTime_(){ return Utilities.formatDate(new Date(), 'Europe/Prague', 'dd.MM.yyyy HH:mm:ss'); }
function formatDateTimeCz_(value){
  if(!value) return '';
  const n=Number(value);
  const d=isNaN(n) ? new Date(String(value)) : new Date(n);
  if(isNaN(d.getTime())) return '';
  return Utilities.formatDate(d, 'Europe/Prague', 'dd.MM.yyyy HH:mm:ss');
}
function durationTimeCz_(value){
  const ms=Number(value||0);
  if(!ms || isNaN(ms) || ms<0) return '';
  const seconds=Math.round(ms/1000);
  const h=Math.floor(seconds/3600);
  const m=Math.floor((seconds%3600)/60);
  const s=seconds%60;
  return h+':'+String(m).padStart(2,'0')+':'+String(s).padStart(2,'0');
}
function accessCodeTimeValues_(values){
  const out=Object.assign({}, values || {});
  const pairs={createdAt:'createdAtCz',assignedAt:'assignedAtCz',startedAt:'startedAtCz',lastUsedAt:'lastUsedAtCz',reviewEmailSentAt:'reviewEmailSentAtCz',activeDeviceAt:'activeDeviceAtCz'};
  Object.keys(pairs).forEach(k=>{
    if(Object.prototype.hasOwnProperty.call(out,k)) out[pairs[k]]=formatDateTimeCz_(out[k]);
  });
  return out;
}
function accessCodeStatusFromTeam_(team){
  if(!team) return '';
  return String(team.finished||'0')==='1' || team.finished===true ? 'dohrano' : 'hraje se';
}
function cleanAccessCodeOrderType_(orderType, variant){
  const v=String(variant||'').toLowerCase();
  const text=String(orderType||'');
  const source=/voucher|poukaz/i.test(text) ? 'darkovy poukaz - ' : (/rezerv/i.test(text) ? 'rezervace - ' : '');
  if(v==='short') return source+'kratka varianta';
  if(v==='long') return source+'delsi varianta';
  return text;
}

function stationSecret_(id){ return rows_(SHEETS.secrets).find(r=>Number(r.stationId)===Number(id)); }
function secretImage_(name){ const target=String(name||'').trim(); if(!target) return null; return rows_(SHEETS.secretImages).find(r=>String(r.fileName||'').trim()===target) || null; }
function secretImageDataUrl_(name){
  const rec=secretImage_(name);
  const fileId=String(rec && rec.driveFileId || '').trim();
  if(!fileId) return '';
  try{
    const blob=DriveApp.getFileById(fileId).getBlob();
    const mime=String(rec.mimeType||'').trim() || blob.getContentType() || mediaTypeFromName_(name);
    return 'data:'+mime+';base64,'+Utilities.base64Encode(blob.getBytes());
  }catch(err){
    return '';
  }
}
function withSecretImages_(value){
  if(!value || typeof value!=='object') return value;
  if(Array.isArray(value)) return value.map(withSecretImages_);
  const out={};
  Object.keys(value).forEach(k=>out[k]=withSecretImages_(value[k]));
  if(out.image && !out.imageDataUrl){
    const dataUrl=secretImageDataUrl_(out.image);
    if(dataUrl) out.imageDataUrl=dataUrl;
  }
  return out;
}
function accessCodeRecord_(code){ const target=normalize_(code); return rows_(SHEETS.accessCodes).find(r=>normalize_(r.accessCode)===target) || null; }
function variantFromCode_(code, orderType){ const c=normalize_(code).replace(/[^A-Z0-9]/g,''); const order=String(orderType||'').toLowerCase(); if(c.indexOf('GZK')===0 || order.indexOf('krat')>=0 || order.indexOf('krát')>=0 || order.indexOf('short')>=0) return 'short'; return 'long'; }
function variantFromParam_(p){ const v=String(p.variant||p.gameVariant||'').toLowerCase(); if(v==='short' || v==='kratka' || v==='krátká') return 'short'; if(v==='long' || v==='delsi' || v==='delší') return 'long'; return variantFromCode_(p.accessCode||p.code||'', p.orderType||''); }
function variantPrefix_(variant){ return variant==='short' ? 'K' : 'D'; }
function variantLabel_(variant){ return variant==='short' ? 'kratka varianta' : 'delsi varianta'; }
function touchAccessCode_(code, values){ const sh=getSheet_(SHEETS.accessCodes,HEADERS.accessCodes); const vals=sh.getDataRange().getValues(); const headers=vals[0].map(String); const target=normalize_(code); const enriched=accessCodeTimeValues_(values); for(let r=1;r<vals.length;r++){ if(normalize_(vals[r][0])===target){ Object.keys(enriched).forEach(k=>{ const c=headers.indexOf(k); if(c>=0) sh.getRange(r+1,c+1).setValue(enriched[k]); }); return; } } }
function deviceId_(e){ return String(e.parameter.deviceId||'').trim(); }
function accessCodeDeviceConflict_(rec, deviceId){ const active=String(rec && rec.activeDeviceId || '').trim(); return !!(deviceId && active && active!==deviceId); }
function ensureActiveDevice_(accessCode, e){
  const rec=accessCodeRecord_(accessCode);
  if(!rec) return {ok:false,error:'invalid_access_code'};
  const deviceId=deviceId_(e);
  if(accessCodeDeviceConflict_(rec, deviceId)) return {ok:false,error:'device_in_use',canTakeover:true};
  if(deviceId) touchAccessCode_(accessCode,{activeDeviceId:deviceId,activeDeviceAt:new Date().toISOString()});
  return {ok:true,rec};
}

function validateAccessCode_(e){
  const code=normalize_(e.parameter.accessCode||e.parameter.code||'');
  const rec=accessCodeRecord_(code);
  if(!rec || String(rec.status||'').toLowerCase()!=='active') return json_({ok:false,error:'invalid_code'},e);
  const variant=String(rec.variant||'') || variantFromCode_(code, rec.orderType||'');
  const deviceId=deviceId_(e), takeover=String(e.parameter.takeover||'')==='1';
  if(accessCodeDeviceConflict_(rec, deviceId) && !takeover) return json_({ok:false,error:'device_in_use',canTakeover:true,accessCode:code,variant},e);
  const touch={lastUsedAt:new Date().toISOString(),variant};
  if(!String(rec.startedAt||'').trim()) touch.gameStatus='kod pouzit';
  if(deviceId){ touch.activeDeviceId=deviceId; touch.activeDeviceAt=new Date().toISOString(); }
  touchAccessCode_(code,touch);
  return json_({ok:true,accessCode:code,variant,customerName:String(rec.customerName||''),email:String(rec.email||''),orderType:String(rec.orderType||'')},e);
}
function deviceStatus_(e){
  const code=normalize_(e.parameter.accessCode||e.parameter.code||'');
  const rec=accessCodeRecord_(code);
  if(!rec) return json_({ok:false,error:'invalid_access_code'},e);
  const deviceId=deviceId_(e);
  if(accessCodeDeviceConflict_(rec, deviceId)) return json_({ok:false,error:'device_in_use',canTakeover:true},e);
  if(deviceId) touchAccessCode_(code,{activeDeviceId:deviceId,activeDeviceAt:new Date().toISOString(),lastUsedAt:new Date().toISOString()});
  return json_({ok:true},e);
}
function checkStationCode_(e){
  const accessCode=normalize_(e.parameter.accessCode||'');
  const device=ensureActiveDevice_(accessCode,e);
  if(!device.ok) return json_(device,e);
  const station=Number(e.parameter.station||e.parameter.stationId||0);
  const value=normalize_(e.parameter.value||e.parameter.code||'');
  const secret=stationSecret_(station);
  if(!secret) return json_({ok:false,error:'invalid_station'},e);
  const expected=normalize_(secret.unlockCode||'');
  return json_({ok:!!expected && value===expected,station},e);
}
function hint_(e){
  const accessCode=normalize_(e.parameter.accessCode||'');
  const device=ensureActiveDevice_(accessCode,e);
  if(!device.ok) return json_(device,e);
  const station=Number(e.parameter.station||e.parameter.stationId||0), num=Math.max(1,Number(e.parameter.num||1));
  const secret=stationSecret_(station), hints=withSecretImages_(parseJson_(secret && secret.hintsJson,[]));
  if(!hints[num-1]) return json_({ok:false,error:'missing_hint'},e);
  return json_({ok:true,station,num,hint:hints[num-1],hintCount:hints.length},e);
}
function solution_(e){
  const accessCode=normalize_(e.parameter.accessCode||'');
  const device=ensureActiveDevice_(accessCode,e);
  if(!device.ok) return json_(device,e);
  const station=Number(e.parameter.station||e.parameter.stationId||0), secret=stationSecret_(station);
  if(!secret) return json_({ok:false,error:'invalid_station'},e);
  return json_({ok:true,station,solution:withSecretImages_(parseJson_(secret.solutionJson,''))},e);
}
function adminStationData_(e){
  const station=Number(e.parameter.station||e.parameter.stationId||0), secret=stationSecret_(station);
  if(!secret) return {ok:false,error:'invalid_station'};
  return {
    ok:true,
    station,
    hints:withSecretImages_(parseJson_(secret.hintsJson,[])),
    solution:withSecretImages_(parseJson_(secret.solutionJson,''))
  };
}
function saveLead_(e){
  const sh=getSheet_(SHEETS.leads,HEADERS.leads); const headers=sh.getRange(1,1,1,sh.getLastColumn()).getValues()[0].map(String); const payloadText=String(e.parameter.payload||'{}'); const p=parseJson_(payloadText,{});
  const tracking=leadTracking_(e);
  const spamCheck=leadSpamCheck_(e,p,payloadText);
  if(!spamCheck.ok) return json_({ok:false,error:spamCheck.error||'spam'},e);
  const type=String(e.parameter.type||'kontakt'); const name=String(p['Jméno a příjmení']||p['Jméno objednatele']||p['Kontaktní osoba']||p['Jméno']||p['Název firmy']||'');
  if(type==='poukaz'){
    const voucherCheck=validateVoucherPayload_(p);
    if(!voucherCheck.ok) return json_({ok:false,error:voucherCheck.error},e);
  }
  const email=String(p['E-mail']||''), phone=String(p['Telefon']||'');
  const amountKc=inferLeadAmountKc_(type,p);
  const initialStatus=type==='poukaz' ? 'čeká na platbu' : 'nové';
  const item={time:czDateTime_(),type,name,email,phone,payload:payloadText,status:initialStatus,amountKc,confirmedEmailSentAt:type==='poukaz'?new Date().toISOString():'',paidEmailSentAt:'',voucherCode:'',voucherValidUntil:'',accessCode:'',accessCodeCreatedAt:'',...tracking}; sh.appendRow(headers.map(h=>item[h]!==undefined?item[h]:''));
  if(LEAD_NOTIFICATION_EMAIL && LEAD_NOTIFICATION_EMAIL.indexOf('@')>-1) sendPublicEmail_({to:LEAD_NOTIFICATION_EMAIL,subject:'Únikovka Plzeň - '+type,body:leadInternalNotificationBody_(type,p,item)});
  if(email && email.indexOf('@')>-1) sendPublicEmail_({to:email,subject:leadCustomerSubject_(type),body:leadCustomerBody_(type,name,p,item)});
  return json_({ok:true},e);
}
function leadTracking_(e){
  const param=e && e.parameter ? e.parameter : {};
  const t=parseJson_(String(param.tracking||'{}'),{});
  return {
    trafficSource:String(t.source||inferTrafficSource_(t)).slice(0,250),
    trafficMedium:String(t.medium||'').slice(0,250),
    trafficCampaign:String(t.campaign||'').slice(0,250),
    trafficTerm:String(t.term||'').slice(0,250),
    trafficContent:String(t.content||'').slice(0,250),
    gclid:String(t.gclid||'').slice(0,500),
    gbraid:String(t.gbraid||'').slice(0,500),
    wbraid:String(t.wbraid||'').slice(0,500),
    referrer:String(t.referrer||'').slice(0,1000),
    landingPage:String(t.landingPage||'').slice(0,1000),
    pageUrl:String(t.pageUrl||param.page||'').slice(0,1000)
  };
}
function inferTrafficSource_(t){
  if(t.gclid || t.gbraid || t.wbraid) return 'google_ads';
  if(t.utm_source) return String(t.utm_source).toLowerCase();
  const ref=String(t.referrer||'').toLowerCase();
  if(!ref) return 'direct';
  if(ref.indexOf('google.')>-1) return 'google_organic';
  if(ref.indexOf('seznam.')>-1) return 'seznam';
  if(ref.indexOf('facebook.')>-1 || ref.indexOf('fb.')>-1) return 'facebook';
  if(ref.indexOf('instagram.')>-1) return 'instagram';
  const m=ref.match(/^https?:\/\/([^\/]+)/);
  return m && m[1] ? m[1].replace(/^www\./,'') : 'referral';
}
function leadSpamCheck_(e,p,payloadText){
  const param=e && e.parameter ? e.parameter : {};
  if(String(param.website||param.homepage||p.website||p.homepage||'').trim()) return {ok:false,error:'spam_honeypot'};
  const startedAt=Number(param.formStartedAt||0);
  const age=Number(param.formAgeMs||0);
  if(startedAt && age && age<1800) return {ok:false,error:'spam_too_fast'};
  const type=String(param.type||'kontakt');
  const email=String(p['E-mail']||'').trim();
  const phone=String(p['Telefon']||'').trim();
  if(['rezervace','poukaz','firma','kontakt'].indexOf(type)>=0 && email.indexOf('@')<0 && !phone) return {ok:false,error:'missing_contact'};
  const links=String(payloadText||'').match(/https?:\/\//gi);
  if(links && links.length>2) return {ok:false,error:'spam_links'};
  return {ok:true};
}
function leadCustomerSubject_(type){
  if(type==='rezervace') return 'Grollova zlatá stopa - přijali jsme vaši rezervaci';
  if(type==='poukaz') return 'Dárkový poukaz Grollova zlatá stopa - platební údaje';
  if(type==='firma') return 'Grollova zlatá stopa - přijali jsme firemní poptávku';
  return 'Únikovka Plzeň - přijali jsme vaši zprávu';
}
function leadCustomerBody_(type,name,p,item){
  const hello=name ? 'Dobrý den, '+name+',' : 'Dobrý den,';
  const footer='\n\nÚnikovka Plzeň\nGrollova zlatá stopa\nE-mail: info@unikovka-plzen.cz\nTelefon: 737 256 827\n\nToto je automatické potvrzení přijetí formuláře.';
  if(type==='rezervace'){
    return hello+'\n\nDěkujeme za rezervaci hry Grollova zlatá stopa.\n\nVaši poptávku jsme přijali. Nejdříve ověříme požadovaný termín a poté vám pošleme potvrzení s platebními údaji a dalšími informacemi ke startu hry.\n\nShrnutí rezervace:\n'+leadPayloadLines_(p)+footer;
  }
  if(type==='poukaz'){
    return voucherPaymentBody_(name,p,item);
  }
  if(type==='firma'){
    return hello+'\n\nDěkujeme za firemní poptávku ke hře Grollova zlatá stopa.\n\nPoptávku jsme přijali a ozveme se vám s návrhem dalšího postupu a vhodného termínu.\n\nShrnutí poptávky:\n'+leadPayloadLines_(p)+footer;
  }
  return hello+'\n\nDěkujeme za zprávu. Přijali jsme ji a brzy se vám ozveme.\n\nShrnutí zprávy:\n'+leadPayloadLines_(p)+footer;
}
function leadPayloadLines_(p){
  return Object.keys(p).filter(k=>String(p[k]||'').trim()).map(k=>'- '+k+': '+p[k]).join('\n');
}
function leadInternalNotificationBody_(type,p,item){
  const lines=['Nová zpráva z webu Únikovka Plzeň','', 'Typ: '+type, 'Stav: '+String(item.status||''), 'Částka: '+(amountLabel_(item.amountKc)||'nevyplněno'), ''];
  const details=Object.keys(p).filter(k=>String(p[k]||'').trim()).map(k=>k+': '+p[k]).join('\n');
  return lines.join('\n')+details;
}
function inferLeadAmountKc_(type,p){
  if(type!=='poukaz') return '';
  if(isFinancialVoucher_(p)) return financialVoucherAmountKc_(p);
  const variantText=String(p['Varianta hry']||p['Varianta']||p['Typ poukazu']||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  const playersText=String(p['Počet hráčů']||p['Pocet hracu']||p['Počet osob']||'');
  const match=playersText.match(/\d+/);
  const players=match ? Number(match[0]) : 0;
  if(!players) return '';
  const isShort=variantText.indexOf('krat')>=0;
  const isLong=variantText.indexOf('dels')>=0 || variantText.indexOf('del')>=0 || !isShort;
  if(isShort) return players===2 ? '1200' : '1600';
  if(isLong) return players===2 ? '1500' : '1900';
  return '';
}
function voucherPaymentBody_(name,p,item){
  const hello=name ? 'Dobrý den, '+name+',' : 'Dobrý den,';
  const amount=amountLabel_(item && item.amountKc);
  const paymentLines=amount ? ['Částka k úhradě:',amount,''] : ['Částku k úhradě vám ještě potvrdíme podle zvolené varianty a počtu hráčů.',''];
  return [hello,'','děkujeme za objednávku dárkového poukazu na hru Grollova zlatá stopa.','', 'Shrnutí objednávky:', leadPayloadLines_(p),''].concat(paymentLines).concat(['Platbu prosím zašlete na účet:','1025666081/5500','','Do zprávy pro příjemce uveďte:',leadPaymentIdentifier_(name,p,item),'',voucherPaymentDeadlineLine_(),'','Po přijetí platby vystavíme elektronický poukaz s unikátním číslem voucheru. Platnost poukazu je 12 měsíců od zaplacení.','','Děkujeme.','','Únikovka Plzeň','Grollova zlatá stopa','info@unikovka-plzen.cz','737 256 827']).join('\n');
}
function leadPaymentIdentifier_(name,p,item){
  const who=String(name||p['Jméno objednatele']||p['Jméno a příjmení']||item?.name||item?.email||'objednávka').trim();
  return 'Dárkový poukaz - '+who;
}
function createAccessCodes_(p){
  const sh=getSheet_(SHEETS.accessCodes,HEADERS.accessCodes); const headers=sh.getRange(1,1,1,sh.getLastColumn()).getValues()[0].map(String); const count=Math.max(1,Math.min(100,Number(p.count||1))); const existing=new Set(); addExistingAccessCodes_(existing); const out=[], batch=[], now=new Date().toISOString(); const variant=variantFromParam_(p); const prefix=variantPrefix_(variant);
  while(out.length<count){ const code='GZ-'+prefix+'-'+Utilities.getUuid().replace(/-/g,'').slice(0,8).toUpperCase(); if(existing.has(normalize_(code))) continue; existing.add(normalize_(code)); out.push(code); const assignedAt=String(p.customerName||p.email||p.phone||'')?now:''; const item=accessCodeTimeValues_({accessCode:code,customerName:String(p.customerName||''),email:String(p.email||''),phone:String(p.phone||''),orderType:String(p.orderType||variantLabel_(variant)),variant,status:String(p.status||'active'),createdAt:now,assignedAt,notes:String(p.notes||''),teamId:'',teamName:'',startedAt:'',lastUsedAt:'',reviewEmailSentAt:'',gameStatus:'nepouzity',currentStation:'',stationTitle:'',updatedAtCz:'',finishTimeCz:''}); batch.push(headers.map(h=>item[h]!==undefined?item[h]:'')); }
  sh.getRange(sh.getLastRow()+1,1,batch.length,headers.length).setValues(batch); return out;
}
function saveTeamState_(e){
  const id=String(e.parameter.id||''); if(!id) return json_({ok:false,error:'missing id'},e); const sh=getSheet_(SHEETS.teams,HEADERS.teams); const headers=sh.getRange(1,1,1,sh.getLastColumn()).getValues()[0].map(String); const accessCode=normalize_(e.parameter.accessCode||''); let row=findRowById_(sh,id);
  const device=ensureActiveDevice_(accessCode,e);
  if(!device.ok) return json_(device,e);
  const startTime=String(e.parameter.startTime||''), updatedAt=String(e.parameter.updatedAt||new Date().toISOString()), finishTime=String(e.parameter.finishTime||''); const variant=variantFromParam_(e.parameter);
  const item={id,team:String(e.parameter.team||''),accessCode,variant,currentStation:Number(e.parameter.currentStation||1),stationTitle:String(e.parameter.stationTitle||''),startTime,updatedAt,finished:String(e.parameter.finished||'0'),finishTime,hints:String(e.parameter.hints||'{}'),solutions:String(e.parameter.solutions||'{}'),wrong:String(e.parameter.wrong||'{}'),wrongTotal:Number(e.parameter.wrongTotal||0),completed:String(e.parameter.completed||'[]'),lastPos:String(e.parameter.lastPos||''),startTimeCz:formatDateTimeCz_(startTime),updatedAtCz:formatDateTimeCz_(updatedAt),finishTimeCz:formatDateTimeCz_(finishTime)};
  if(row<0 && accessCode) row=findLatestTeamRowByAccessCode_(sh,headers,accessCode);
  const values=headers.map(h=>item[h]!==undefined?item[h]:'');
  if(row>0) sh.getRange(row,1,1,values.length).setValues([values]); else sh.appendRow(values);
  if(accessCode) touchAccessCode_(accessCode,{teamId:id,teamName:String(e.parameter.team||''),startedAt:String(e.parameter.startTime||''),lastUsedAt:new Date().toISOString(),variant,gameStatus:accessCodeStatusFromTeam_(item),currentStation:item.currentStation,stationTitle:item.stationTitle,updatedAtCz:item.updatedAtCz,finishTimeCz:item.finishTimeCz});
  if(String(e.parameter.finished||'0')==='1' && finishTime) sendReviewEmailIfNeeded_(accessCode, String(e.parameter.team||''), variant);
  return json_({ok:true},e);
}
function saveEvent_(e){
  const sh=getSheet_(SHEETS.events,HEADERS.events);
  const accessCode=normalize_(e.parameter.accessCode||'');
  const device=ensureActiveDevice_(accessCode,e);
  if(!device.ok) return json_(device,e);
  const time=String(e.parameter.time||new Date().toISOString());
  const item={time,timeCz:formatDateTimeCz_(time),teamId:String(e.parameter.teamId||''),team:String(e.parameter.team||''),accessCode,variant:variantFromParam_(e.parameter),type:String(e.parameter.type||''),eventName:String(e.parameter.eventName||''),station:Number(e.parameter.station||1),stationTitle:String(e.parameter.stationTitle||''),hint:String(e.parameter.hint||''),value:String(e.parameter.value||''),detail:String(e.parameter.detail||'{}')};
  const headers=sh.getRange(1,1,1,sh.getLastColumn()).getValues()[0].map(String);
  if(isDuplicateRecentEvent_(sh,headers,item)) return json_({ok:true,duplicate:true},e);
  sh.appendRow(headers.map(h=>item[h]!==undefined?item[h]:''));
  return json_({ok:true},e);
}
function isDuplicateRecentEvent_(sh,headers,item){
  const last=sh.getLastRow();
  if(last<2) return false;
  const start=Math.max(2,last-25);
  const values=sh.getRange(start,1,last-start+1,headers.length).getValues();
  const idx={};
  headers.forEach((h,i)=>idx[h]=i);
  const itemTime=Date.parse(item.time)||0;
  for(let i=values.length-1;i>=0;i--){
    const row=values[i];
    const rowTime=Date.parse(String(row[idx.time]||''))||0;
    if(itemTime && rowTime && Math.abs(itemTime-rowTime)>2200) continue;
    if(normalize_(row[idx.accessCode])!==normalize_(item.accessCode)) continue;
    if(String(row[idx.teamId]||'')!==String(item.teamId||'')) continue;
    if(String(row[idx.type]||'')!==String(item.type||'')) continue;
    if(Number(row[idx.station]||0)!==Number(item.station||0)) continue;
    if(String(row[idx.hint]||'')!==String(item.hint||'')) continue;
    if(String(row[idx.value]||'')!==String(item.value||'')) continue;
    return true;
  }
  return false;
}
function addLeaderboard_(e){ const id=String(e.parameter.id||''); if(!id) return json_({ok:false,error:'missing id'},e); const sh=getSheet_(SHEETS.leaderboard,HEADERS.leaderboard); const headers=sh.getRange(1,1,1,sh.getLastColumn()).getValues()[0].map(String); const date=String(e.parameter.date||new Date().toISOString()); const total=Number(e.parameter.total||0); const item={id,team:String(e.parameter.team||'Bez nazvu'),total,totalTimeCz:durationTimeCz_(total),hints:Number(e.parameter.hints||0),solutions:Number(e.parameter.solutions||0),title:String(e.parameter.title||''),date,dateCz:formatDateTimeCz_(date),variant:variantFromParam_(e.parameter),accessCode:normalize_(e.parameter.accessCode||'')}; const row=leaderboardExistingRow_(sh,headers,item); const values=headers.map(h=>item[h]!==undefined?item[h]:''); if(row>0) sh.getRange(row,1,1,values.length).setValues([values]); else sh.appendRow(values); return json_({ok:true},e); }
function restoreTeamByCode_(e){ const code=normalize_(e.parameter.accessCode||''); if(!accessCodeRecord_(code)) return json_({team:null},e); const rows=rows_(SHEETS.teams).filter(r=>normalize_(r.accessCode)===code).sort((a,b)=>teamRowRank_(b)-teamRowRank_(a)); return json_({team:rows[0]||null},e); }
function adminData_(){ const allTeams=rows_(SHEETS.teams).sort((a,b)=>String(b.updatedAt).localeCompare(String(a.updatedAt))); const teams=adminVisibleTeams_(allTeams); const visibleIds={}, visibleCodes={}; teams.forEach(t=>{ visibleIds[String(t.id||'')]=true; if(t.accessCode) visibleCodes[normalize_(t.accessCode)]=true; }); const events=rows_(SHEETS.events).filter(e=>!e.teamId || visibleIds[String(e.teamId||'')] || visibleCodes[normalize_(e.accessCode)]).slice(-200); return {ok:true,teams,events,leaderboard:leaderboardRows_(),accessCodes:rows_(SHEETS.accessCodes),leads:rows_(SHEETS.leads).slice(-100)}; }
function adminVisibleTeams_(teams){ const latestByCode={}; teams.forEach(t=>{ const key=normalize_(t.accessCode)||String(t.id||''); const current=latestByCode[key]; if(!current || teamRowRank_(t)>teamRowRank_(current)) latestByCode[key]=t; }); const cutoff=Date.now()-FINISHED_TEAM_ADMIN_VISIBLE_MS; return Object.keys(latestByCode).map(k=>latestByCode[k]).filter(t=>{ const finished=teamFinished_(t); if(!finished) return true; const finish=Number(t.finishTime||0); return !finish || finish>=cutoff; }); }
function teamFinished_(team){ return String(team.finished||'0')==='1' || team.finished===true; }
function teamRowRank_(team){ const finishedBonus=teamFinished_(team) ? 999999999999999 : 0; const time=Number(team.finishTime||0)||Date.parse(team.updatedAt||'')||Date.parse(team.startTime||'')||0; return finishedBonus+time; }
function findLatestTeamRowByAccessCode_(sh,headers,accessCode){ if(sh.getLastRow()<2) return -1; const codeCol=headers.indexOf('accessCode'); if(codeCol<0) return -1; const vals=sh.getRange(2,1,sh.getLastRow()-1,headers.length).getValues(); let bestRow=-1,bestRank=-1; for(let i=0;i<vals.length;i++){ if(normalize_(vals[i][codeCol])!==accessCode) continue; const item={}; headers.forEach((h,c)=>item[h]=vals[i][c]); const rank=teamRowRank_(item); if(rank>bestRank){ bestRank=rank; bestRow=i+2; } } return bestRow; }
function leaderboardExistingRow_(sh,headers,item){ const byId=findRowById_(sh,item.id); if(byId>0) return byId; if(sh.getLastRow()<2) return -1; const vals=sh.getRange(2,1,sh.getLastRow()-1,headers.length).getValues(); const codeCol=headers.indexOf('accessCode'), teamCol=headers.indexOf('team'), totalCol=headers.indexOf('total'), dateCol=headers.indexOf('date'), variantCol=headers.indexOf('variant'); for(let i=0;i<vals.length;i++){ const row=vals[i]; if(item.accessCode && codeCol>=0 && normalize_(row[codeCol])===item.accessCode) return i+2; const sameTeam=teamCol>=0 && normalize_(row[teamCol])===normalize_(item.team); const sameTotal=totalCol>=0 && Number(row[totalCol]||0)===Number(item.total||0); const sameDate=dateCol>=0 && String(row[dateCol]||'')===String(item.date||''); const sameVariant=variantCol<0 || normalize_(row[variantCol]||'long')===normalize_(item.variant||'long'); if(sameTeam && sameTotal && sameDate && sameVariant) return i+2; } return -1; }
function leaderboardRows_(wantedVariant){ const wanted=String(wantedVariant||'').toLowerCase(); return rows_(SHEETS.leaderboard).filter(r=>r.id).map(r=>({id:String(r.id),team:String(r.team||'Bez nazvu'),total:Number(r.total||0),totalTimeCz:String(r.totalTimeCz||durationTimeCz_(r.total)),hints:Number(r.hints||0),solutions:Number(r.solutions||0),title:String(r.title||''),date:String(r.date||''),dateCz:String(r.dateCz||''),variant:String(r.variant||'long')})).filter(r=>!wanted || r.variant===wanted).sort((a,b)=>a.total-b.total).slice(0,50); }
function sendReviewEmailIfNeeded_(accessCode, teamName, variant){
  if(!accessCode) return;
  const rec=accessCodeRecord_(accessCode);
  if(!rec || String(rec.reviewEmailSentAt||'').trim()) return;
  const email=String(rec.email||'').trim();
  if(email.indexOf('@')<0) return;
  const team=teamName || String(rec.teamName||'');
  try{
    sendPublicEmail_({to:email,subject:'Děkujeme za hru Grollova zlatá stopa',body:reviewEmailBody_(team, variant)});
    touchAccessCode_(accessCode,{reviewEmailSentAt:new Date().toISOString()});
  }catch(err){}
}
function reviewEmailBody_(teamName, variant){
  const teamLine=teamName ? 'Týme '+teamName+',' : 'Dobrý den,';
  const variantText=variant==='short' ? 'krátkou variantu' : 'delší variantu';
  return [
    teamLine,
    '',
    'děkujeme, že jste se vydali po Grollově zlaté stopě a zahráli si '+variantText+' v historickém srdci Plzně.',
    '',
    'Doufáme, že jste si odnesli hezký zážitek, trochu napětí, radost z luštění a pár chvil, na které budete vzpomínat.',
    '',
    'Pokud se vám hra líbila, moc nám pomůže krátká pozitivní recenze. První hodnocení jsou pro novou únikovku opravdu důležitá a pomůžou dalším hráčům rozhodnout se, jestli se po Grollově stopě vydají také.',
    '',
    'Nejvíc nám pomůže recenze na Googlu:',
    GOOGLE_REVIEW_URL,
    '',
    'Hodnocení můžete přidat také na Facebooku:',
    FACEBOOK_REVIEW_URL,
    '',
    'Pokud nám chcete napsat připomínku, nápad na vylepšení nebo se během hry něco nepovedlo, napište nám prosím přímo na info@unikovka-plzen.cz. Každou zpětnou vazbu čteme a pomáhá nám hru dál ladit.',
    '',
    'Děkujeme za vaši odvahu, čas a chuť hrát. Budeme se těšit třeba u další hry.',
    '',
    'Únikovka Plzeň',
    'Grollova zlatá stopa',
    'info@unikovka-plzen.cz',
    '737 256 827'
  ].join('\n');
}
function leadStatusOnEdit_(e){
  const range=e && e.range;
  if(!range) return;
  const sh=range.getSheet();
  if(sh.getName()!==SHEETS.leads || range.getRow()<2) return;
  const headers=sh.getRange(1,1,1,sh.getLastColumn()).getValues()[0].map(String);
  const statusCol=headers.indexOf('status')+1;
  if(range.getColumn()!==statusCol) return;
  handleLeadStatusRow_(sh, range.getRow(), headers);
}
function handleLeadStatusRow_(sh, row, headers){
  const lock=LockService.getScriptLock();
  lock.waitLock(15000);
  try{
    const values=sh.getRange(row,1,1,headers.length).getValues()[0];
    const item={}; headers.forEach((h,i)=>item[h]=values[i]);
    const status=normalizeLeadStatus_(item.status);
    const type=String(item.type||'').trim().toLowerCase();
    const email=String(item.email||'').trim();
    if(email.indexOf('@')<0) return;
    const p=parseJson_(item.payload,{});
    const name=String(item.name||p['Jméno a příjmení']||p['Jméno objednatele']||p['Kontaktní osoba']||p['Jméno']||'');
    if(status==='confirmed' && !String(item.confirmedEmailSentAt||'').trim()){
      sendPublicEmail_({to:email,subject:confirmedSubject_(type),body:confirmedBody_(type,name,p,item)});
      setLeadCell_(sh,row,headers,'confirmedEmailSentAt',new Date().toISOString());
    }
    if(status==='paid' && !String(item.paidEmailSentAt||'').trim()){
      const accessCode=type==='rezervace' ? ensureReservationAccessCode_(item,p,row) : (type==='poukaz' && !isFinancialVoucher_(p) ? ensureVoucherAccessCode_(item,p,row) : '');
      const voucher=type==='poukaz' ? ensureVoucherForLead_(item,p,row,accessCode) : {code:'',validUntil:'',accessCode:''};
      if(type==='poukaz'){
        setLeadCell_(sh,row,headers,'voucherCode',voucher.code);
        setLeadCell_(sh,row,headers,'voucherValidUntil',voucher.validUntil);
        setLeadCell_(sh,row,headers,'accessCode',accessCode);
        setLeadCell_(sh,row,headers,'accessCodeCreatedAt',accessCode ? new Date().toISOString() : '');
      }
      if(type==='rezervace'){
        setLeadCell_(sh,row,headers,'accessCode',accessCode);
        setLeadCell_(sh,row,headers,'accessCodeCreatedAt',new Date().toISOString());
      }
      sendPublicEmail_({to:email,subject:paidSubject_(type),body:paidBody_(type,name,p,item,voucher.code,accessCode)});
      setLeadCell_(sh,row,headers,'paidEmailSentAt',new Date().toISOString());
    }
  }finally{
    lock.releaseLock();
  }
}
function normalizeLeadStatus_(status){
  const s=String(status||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim();
  if(['potvrzeno','termin potvrzen','termín potvrzen','potvrzeny termin','potvrzený termín','confirmed'].indexOf(s)>=0) return 'confirmed';
  if(['ceka na platbu','čeká na platbu','waiting payment','awaiting payment'].indexOf(s)>=0) return 'waiting_payment';
  if(['zaplaceno','platba prijata','platba přijata','paid'].indexOf(s)>=0) return 'paid';
  return s;
}
function setLeadCell_(sh,row,headers,name,value){ const col=headers.indexOf(name)+1; if(col>0) sh.getRange(row,col).setValue(value); }
function confirmedSubject_(type){ if(type==='poukaz') return 'Dárkový poukaz Grollova zlatá stopa - platební údaje'; if(type==='firma') return 'Grollova zlatá stopa - potvrzení poptávky'; return 'Potvrzení rezervace hry Grollova zlatá stopa'; }
function confirmedBody_(type,name,p,item){
  const hello=name ? 'Dobrý den, '+name+',' : 'Dobrý den,';
  const payment=paymentLines_(item);
  if(type==='poukaz') return [hello,'','děkujeme za objednávku dárkového poukazu na hru Grollova zlatá stopa.','',summaryLines_(p),'',payment,'Platbu prosím zašlete na účet:','1025666081/5500','','Do zprávy pro příjemce uveďte:',leadPaymentIdentifier_(name,p,item),'',voucherPaymentDeadlineLine_(),'','Po přijetí platby vám zašleme elektronický dárkový poukaz.','','Platnost poukazu je 12 měsíců od zaplacení.','','Děkujeme.','','Únikovka Plzeň','Grollova zlatá stopa','info@unikovka-plzen.cz','737 256 827'].flat().filter(v=>v!==null).join('\n');
  return [hello,'','potvrzujeme rezervaci hry Grollova zlatá stopa.','',summaryLines_(p),'',payment,'Platbu prosím zašlete na účet:','1025666081/5500','','Do zprávy pro příjemce uveďte:','Grollova stopa - '+(name || 'rezervace'),'',reservationPaymentDeadlineLine_(),'','Po přijetí platby vám pošleme organizační informace ke hře. Přístupový kód do hry neposíláme předem, aby se hra nespouštěla mimo start. Dostanete ho při převzetí herního batohu.','','Děkujeme a těšíme se na vás.','','Únikovka Plzeň','Grollova zlatá stopa','info@unikovka-plzen.cz','737 256 827'].flat().filter(v=>v!==null).join('\n');
}
function paidSubject_(type){ if(type==='poukaz') return 'Dárkový poukaz Grollova zlatá stopa - platba přijata'; return 'Platba přijata - Grollova zlatá stopa'; }
function paidBody_(type,name,p,item,voucherCode,accessCode){
  const hello=name ? 'Dobrý den, '+name+',' : 'Dobrý den,';
  if(type==='poukaz') return [hello,'','děkujeme, platbu za dárkový poukaz jsme přijali.','','Poukaz připravíme a pošleme vám samostatně.','','Obdarovaný si termín hry vybere později přes web nebo e-mailem na info@unikovka-plzen.cz.','','Děkujeme.','','Únikovka Plzeň','Grollova zlatá stopa','info@unikovka-plzen.cz','737 256 827'].join('\n');
  return [hello,'','děkujeme, platbu jsme přijali.','','Vaše rezervace hry Grollova zlatá stopa je potvrzená.','','Místo startu:','Hlavní vlakové nádraží Plzeň, hlavní hala, u sochy Železničáře.','','Doporučujeme mít nabitý telefon, mobilní data a ideálně powerbanku. Hra běží jako webová aplikace, není potřeba nic instalovat.','','Vezměte si prosím také papír a tužku na případné poznámky během luštění.','','Přístupový kód do hry bude připravený u herního batohu a dostanete ho až na startu.','','Těšíme se na vás a přejeme skvělou hru.','','Únikovka Plzeň','Grollova zlatá stopa','info@unikovka-plzen.cz','737 256 827'].join('\n');
}
function paymentLines_(item){ const label=amountLabel_(item && item.amountKc); return label ? ['Částka k úhradě:',label,''] : []; }
function reservationPaymentDeadlineLine_(){ return 'Rezervaci pro vás do přijetí platby držíme předběžně. Platbu prosím uhraďte do 24 hodin od doručení tohoto e-mailu. Pokud rezervujete termín na dnešek nebo zítřek, uhraďte ji prosím co nejdříve, ideálně do 2 hodin. Pokud platba včas nedorazí, termín může být uvolněn pro další zájemce.'; }
function voucherPaymentDeadlineLine_(){ return 'Platbu prosím uhraďte do 7 dnů od doručení tohoto e-mailu. Po přijetí platby vystavíme a zašleme elektronický dárkový poukaz.'; }
function amountLabel_(value){ const raw=String(value||'').replace(/\s/g,'').replace(/Kč/gi,''); const n=Number(raw); if(!n) return ''; return String(n).replace(/\B(?=(\d{3})+(?!\d))/g,' ')+' Kč'; }
function summaryLines_(p){ return Object.keys(p).filter(k=>String(p[k]||'').trim()).map(k=>k+': '+p[k]).join('\n'); }
function rows_(name){ const sh=workbook_().getSheetByName(name); if(!sh||sh.getLastRow()<2) return []; const vals=sh.getDataRange().getValues(), headers=vals[0].map(String); return vals.slice(1).map(row=>{ const o={}; headers.forEach((h,i)=>o[h]=row[i]); return o; }); }
function workbook_(){ return SpreadsheetApp.openById(SPREADSHEET_ID); }
function getSheet_(name,headers){ const ss=workbook_(); let sh=ss.getSheetByName(name); if(!sh) sh=ss.insertSheet(name); if(sh.getLastRow()===0) sh.appendRow(headers); ensureHeaders_(sh,headers); return sh; }
function ensureHeaders_(sh,required){ const current=sh.getRange(1,1,1,Math.max(sh.getLastColumn(),1)).getValues()[0].map(String); const missing=required.filter(h=>current.indexOf(h)===-1); if(missing.length) sh.getRange(1,current.length+1,1,missing.length).setValues([missing]); }
function findRowById_(sh,id){ if(sh.getLastRow()<2) return -1; const vals=sh.getRange(2,1,sh.getLastRow()-1,1).getValues(); for(let i=0;i<vals.length;i++){ if(String(vals[i][0])===id) return i+2; } return -1; }
function sendPublicEmail_(message){
  const options=Object.assign({}, message);
  delete options.to;
  delete options.subject;
  delete options.body;
  options.name=PUBLIC_EMAIL_NAME;
  options.replyTo=PUBLIC_FROM_EMAIL;
  try{
    if(GmailApp.getAliases().indexOf(PUBLIC_FROM_EMAIL)!==-1) options.from=PUBLIC_FROM_EMAIL;
  }catch(err){}
  GmailApp.sendEmail(message.to, message.subject, message.body || '', options);
}

function json_(data,e){ const text=JSON.stringify(data), cb=e&&e.parameter&&e.parameter.callback; if(cb) return ContentService.createTextOutput(`${cb}(${text});`).setMimeType(ContentService.MimeType.JAVASCRIPT); return ContentService.createTextOutput(text).setMimeType(ContentService.MimeType.JSON); }




function authorizeGmailAlias_(){
  GmailApp.getAliases();
}

function authorizeGmailAlias(){
  GmailApp.getAliases();
}
