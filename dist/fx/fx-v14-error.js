// Record the actual loading/parsing error without replacing a ready faceplate.
window._sfReportError=(error)=>{try{frameElement?._sfFail?.(error)}catch{}};
window.addEventListener("error",e=>window._sfReportError(e.message?e.message+" @ "+(e.filename||"panel")+":"+e.lineno:"Failed to load "+(e.target?.src||"panel resource")),true);
