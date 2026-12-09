/* Compatibility facade. Project autosave is owned exclusively by projects/227. */
(function(){
"use strict";
window.rmCloudFirstSaveV330=function(){window.A_CEIL_CloudFirst?.schedule("legacy_request",600)};
window.A·CEILCloudFirstV330={
 syncNow:function(){return window.A_CEIL_CloudFirst?.syncNow("legacy_request")},
 schedule:function(ms){window.A_CEIL_CloudFirst?.schedule("legacy_request",ms)},
 status:function(){return window.A_CEIL_CloudFirst?.status()||{state:"idle",lastOk:0}}
};
})();
