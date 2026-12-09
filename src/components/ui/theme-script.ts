/** localStorage 里记深浅色和背景光晕的键 */
export const THEME_KEY = "qq-theme";
export const AURORA_KEY = "qq-aurora";

/**
 * 放在 <head> 里的内联脚本：页面画出来之前先把用户选过的深浅色、光晕开关写到 <html> 上，首屏不闪。
 * 读不到 localStorage（隐私模式等）就跟系统走。
 */
export const THEME_INIT_SCRIPT = `try{var d=document.documentElement,t=localStorage.getItem("${THEME_KEY}");if(t==="dark"||t==="light")d.dataset.theme=t;if(localStorage.getItem("${AURORA_KEY}")==="off")d.dataset.aurora="off"}catch(e){}`;
