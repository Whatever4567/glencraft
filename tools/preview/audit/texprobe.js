(function(){var L=window.__texLog={a:{},seq:0};
function wrap(site,obj,k,v){var key=site+':'+k,cur=v,curKey=key,rec=L.a[key]=L.a[key]||{site:site,k:k,bytes:(''+v).length,reads:0,overBy:null,overSeq:null,firstRead:null};
 Object.defineProperty(obj,k,{configurable:true,enumerable:true,get:function(){if(curKey){var r=L.a[curKey];r.reads++;if(r.firstRead==null){r.firstRead=L.seq++;try{r.st=(new Error).stack.split('\n').slice(2,4).join(' | ').slice(0,200)}catch(e){}}}return cur;},
 set:function(nv){if(curKey){var r=L.a[curKey];if(r.overBy==null){r.overBy=(nv&&nv.__site)||'rt';r.overSeq=L.seq++;r.readBeforeOver=r.reads>0;try{r.ost=(new Error).stack.split('\n').slice(2,4).join(' | ').slice(0,200)}catch(e){}}}curKey=null;cur=nv;}});}
window.__texW=function(site,obj){for(var k in obj){var v=obj[k];if(typeof v==='string'&&v.length>=200&&v.indexOf('data:')===0)wrap(site,obj,k,v);}return obj;};
window.__texA=function(site,T,src){for(var k in src){var v=src[k];if(typeof v==='string'&&v.length>=200&&v.indexOf('data:')===0){var d=Object.getOwnPropertyDescriptor(T,k);if(d&&d.set){T[k]={__site:site};}/* mark overwrite */ wrap(site,T,k,v);}else T[k]=v;}return T;};
})();
