/* Tempasto: Brücke zu Android (Benachrichtigungen, Speichern/Teilen, Bildschirm an) */
(function(){
  var C=window.Capacitor, X=window.capacitorExports;
  if(!C||!C.isNativePlatform||!C.isNativePlatform()||!X)return;
  var reg=X.registerPlugin, LN=reg('LocalNotifications'), FS=reg('Filesystem'), SH=reg('Share'), KA=reg('KeepAwake'), AP=reg('App'), LS=reg('LiveStep');
  var perm=null, tmr=null, last='';
  // Externe Links (PayPal, Shops) im Browser bzw. in der passenden App öffnen
  var wo=window.open;window.open=function(u,t,f){if(/^(https?:|mailto:)/i.test(String(u||''))){location.href=u;return null;}return wo.apply(window,arguments);};
  function b64(blob){return new Promise(function(res,rej){var r=new FileReader();r.onload=function(){res(String(r.result).split(',')[1]);};r.onerror=rej;r.readAsDataURL(blob);});}
  var permP=null, asked=false;
  // Erlaubnis bei jedem Abgleich neu prüfen (der Nutzer kann sie später in den Einstellungen erteilen); nachfragen nur einmal pro Sitzung
  function allowed(){
    if(permP)return permP;
    permP=(async function(){try{var p=await LN.checkPermissions();if(p.display==='granted')return true;if(asked)return false;asked=true;p=await LN.requestPermissions();return p.display==='granted';}catch(e){return false;}})();
    permP.then(function(){permP=null;},function(){permP=null;});
    return permP;
  }
  // Feste IDs je Ereignis: ein gerade klingelnder Wecker wird beim Neuplanen nicht weggeräumt
  function nid(key){var h=0;for(var i=0;i<key.length;i++)h=(h*31+key.charCodeAt(i))|0;return 1000+Math.abs(h)%2000000000;}
  var chain=Promise.resolve(), lastFn=null;
  async function sync(fn){
    var ev=[];try{ev=fn()||[];}catch(e){return;}
    var sig=JSON.stringify(ev);if(sig===last)return;
    var pend=[];try{pend=(await LN.getPending()).notifications||[];}catch(e){}
    if(!ev.length){try{if(pend.length)await LN.cancel({notifications:pend.map(function(n){return {id:n.id};})});}catch(e){}last=sig;return;}
    if(!(await allowed())){last='';return;}
    // Genaue Wecker nur anfordern, wenn erlaubt – sonst öffnet das Plugin bei jedem Planen ungefragt die Android-Einstellungen
    var ex=true;try{var st=await LN.checkExactNotificationSetting();ex=st.exact_alarm!=='denied';}catch(e){}
    var seen={},used={};
    var list=ev.slice().sort(function(a,b){return a.at-b.at;}).slice(0,40).map(function(e){
      var base=e.key||e.title||'x';seen[base]=(seen[base]||0)+1;var id=nid(base+(seen[base]>1?'#'+seen[base]:''));while(used[id])id++;used[id]=1;
      var s2=[e.at,e.title,e.body,ex?1:0,e.pid||''].join('|');
      var n={id:id,title:e.title,body:e.body,largeBody:e.body,schedule:{at:new Date(e.at),allowWhileIdle:true},channelId:e.sid?CA:CH,smallIcon:'ic_stat_tempasto',iconColor:'#C2281B',sound:e.sid?'wecker.ogg':'gong.wav',isExactNotification:ex,extra:{sig:s2}};
      if(e.sid){n.actionTypeId='step';n.extra.sid=e.sid;n.extra.pid=e.pid||'';}return n;});
    var want={};list.forEach(function(n){want[n.id]=n;});
    var keep={},drop=[];
    pend.forEach(function(p){var w=want[p.id];if(w&&p.extra&&p.extra.sig===w.extra.sig)keep[p.id]=1;else drop.push({id:p.id});});
    try{if(drop.length)await LN.cancel({notifications:drop});}catch(e){}
    var soon=Date.now()+3000,add=list.filter(function(n){return !keep[n.id]&&+n.schedule.at>soon;});
    try{if(add.length)await LN.schedule({notifications:add});last=sig;}catch(e){last='';}
  }
  // Dauer-Benachrichtigung mit Countdown zum nächsten Schritt
  var liveSig='';
  async function live(){var A=window.TEMPASTO_APP,info=null;try{info=A&&A.live&&A.live();}catch(e){}
    var sg=JSON.stringify(info);if(sg===liveSig)return;
    if(!info){liveSig=sg;try{await LS.hide();}catch(e){}return;}
    if(!(await allowed()))return;liveSig=sg;
    try{await LS.show({title:info.title,text:info.text,at:info.at||0,step:info.step||0,total:info.total||0,sub:info.sub||'',channel:T[9]});}catch(e){}}
  function plan(fn){lastFn=fn;clearTimeout(tmr);tmr=setTimeout(function(){chain=chain.then(function(){return sync(lastFn);}).then(live).catch(function(){});},800);}
  var LG=(document.documentElement.lang||'de').slice(0,2).toLowerCase();
  var T={de:['Plan teilen','Speichern oder teilen','Das hat nicht geklappt','Backplan','Erinnerungen an die Teigschritte','Erledigt','+10 Min','Wecker','Klingelt, wenn ein Teigschritt dran ist','Nächster Schritt'],
   en:['Share plan','Save or share','That didn’t work','Bake plan','Reminders for the dough steps','Done','+10 min','Alarm','Rings when a dough step is due','Next step'],
   it:['Condividi il piano','Salva o condividi','Non ha funzionato','Piano impasto','Promemoria per i passi dell’impasto','Fatto','+10 min','Sveglia','Suona quando tocca a un passo dell’impasto','Prossimo passo'],
   fr:['Partager le plan','Enregistrer ou partager','Ça n’a pas marché','Plan de pâte','Rappels pour les étapes de la pâte','Fait','+10 min','Réveil','Sonne quand une étape de la pâte arrive','Prochaine étape'],
   es:['Compartir el plan','Guardar o compartir','No ha funcionado','Plan de masa','Recordatorios de los pasos de la masa','Hecho','+10 min','Alarma','Suena cuando toca un paso de la masa','Siguiente paso']}[LG]||null;
  if(!T)T=['Plan teilen','Speichern oder teilen','Das hat nicht geklappt','Backplan','Erinnerungen an die Teigschritte','Erledigt','+10 Min','Wecker','Klingelt, wenn ein Teigschritt dran ist','Nächster Schritt'];
  var SB=reg('SystemBars'), bSig='';
  window.TEMPASTO_NATIVE={
    // Zeichen der Systemleisten: oben und unten getrennt, dunkler Grund = helle Zeichen
    // Vor Version 140 füllt die Webansicht die Leisten nicht. Dort liegt immer der dunkle Fenstergrund, also immer helle Zeichen.
    bars:function(o,u){if(+((navigator.userAgent.match(/Chrome\/(\d+)/)||[])[1]||999)<140)o=u=true;var g=o+'|'+u;if(g===bSig)return;bSig=g;try{Promise.resolve(SB.setStyle({bar:'StatusBar',style:o?'DARK':'LIGHT'})).catch(function(){});Promise.resolve(SB.setStyle({bar:'NavigationBar',style:u?'DARK':'LIGHT'})).catch(function(){});}catch(e){}},
    shareText:async function(t){if(!SH)return false;try{await SH.share({text:t,dialogTitle:T[0]});}catch(e){if(!/cancel/i.test((e&&e.message)||''))return false;}return true;},
    save:async function(name,blob){
      try{var r=await FS.writeFile({path:name,data:await b64(blob),directory:'CACHE'});
        await SH.share({title:name,files:[r.uri],dialogTitle:T[1]});}
      catch(e){if(!/cancel/i.test((e&&e.message)||'')){try{window.tpToast&&window.tpToast(T[2]);}catch(_){}}}
      return true;
    },
    plan:plan,
    // Genaue Wecker: ab Android 14 muss der Nutzer das selbst erlauben (Wecker und Erinnerungen)
    exactOk:async function(){try{await allowed();var r=await LN.checkExactNotificationSetting();return r.exact_alarm!=='denied';}catch(e){return true;}},
    exactAsk:function(){try{LN.changeExactNotificationSetting().then(function(){last='';if(window.TEMPASTO_APP)TEMPASTO_NATIVE.plan(TEMPASTO_APP.notifEvents);}).catch(function(){});}catch(e){}},
    wake:function(on){try{on?KA.keepAwake():KA.allowSleep();}catch(e){}}
  };
  var CH='tempasto-gong';
  LN.createChannel({id:CH,name:T[3],description:T[4],importance:5,visibility:1,vibration:true,sound:'gong.wav'}).catch(function(){});
  // Wecker für die Teigschritte: klingelt bis zu einer Minute, bis man ihn wegtippt
  var CA='tempasto-wecker';
  LN.createChannel({id:CA,name:T[7],description:T[8],importance:5,visibility:1,vibration:true,sound:'wecker.ogg'}).catch(function(){});
  LN.registerActionTypes({types:[{id:'step',actions:[{id:'done',title:T[5]},{id:'later',title:T[6]}]}]}).catch(function(){});
  window.addEventListener('load',function(){
    if(window.TEMPASTO_APP)TEMPASTO_NATIVE.plan(TEMPASTO_APP.notifEvents);
    if(!('speechSynthesis' in window)){var v=document.getElementById('ckVoice');if(v)v.hidden=true;}
  });
  // Zurück-Taste: erst Fenster schließen, dann Backmodus, dann zur Startseite
  // Tipp auf eine Erinnerung öffnet direkt den Backmodus
  // Tipp auf eine Erinnerung: warten, bis die App geladen ist (Kaltstart), dann ausführen
  LN.addListener('localNotificationActionPerformed',function(r){var sid=r&&r.notification&&r.notification.extra&&r.notification.extra.sid,pid=sid&&r.notification.extra.pid,n=0;
    (function go(){var A=window.TEMPASTO_APP;if(!A){if(n++<50)setTimeout(go,200);return;}
      setTimeout(function(){if(r&&r.actionId==='done'&&sid)A.stepDone(sid,pid);else if(r&&r.actionId==='later'&&sid)A.snooze(sid,pid);else A.openCook();LN.removeAllDeliveredNotifications().catch(function(){});},300);})();});
  // App offen: der Wecker in der App übernimmt, die Benachrichtigung soll nicht zusätzlich klingeln
  LN.addListener('localNotificationReceived',function(n){if(!document.hidden&&n&&n.extra&&n.extra.sid){LN.removeDeliveredNotificationsById({ids:[n.id]}).catch(function(){});}});
  AP.addListener('backButton',function(){var A=window.TEMPASTO_APP;try{if(A&&A.back())return;}catch(e){}AP.minimizeApp();});
  document.addEventListener('visibilitychange',function(){if(!document.hidden&&window.TEMPASTO_APP){LN.removeAllDeliveredNotifications().catch(function(){});last='';TEMPASTO_NATIVE.plan(TEMPASTO_APP.notifEvents);}});
})();
