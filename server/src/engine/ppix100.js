exports.calculatePPIX = function(history) { let s=0; for(const h of history) s+=h.price; return s / history.length; };
