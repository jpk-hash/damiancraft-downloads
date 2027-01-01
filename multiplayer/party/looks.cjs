'use strict';
const options=require('./avatar-options.json');
function normalizeLook(value){const result={};for(const key of Object.keys(options.default))result[key]=options[key].some(o=>o.id===value?.[key])?value[key]:options.default[key];return result;}
module.exports={normalizeLook};
