/**
 * Set on <html> before the landing markup is parsed (inline script in app/page.tsx) when
 * this browser holds a session, so the server-rendered landing stays hidden for members
 * while auth settles instead of flashing up before their feed. HomeGate removes it once
 * auth says the reader is signed out after all.
 */
export const HOME_SESSION_ATTR = "data-home-session"

/** The inline script: sets the attribute when a session token is stored. */
export const HOME_SESSION_SCRIPT = `try{if(localStorage.getItem("accessToken"))document.documentElement.setAttribute("${HOME_SESSION_ATTR}","")}catch(e){}`

/** Hides the landing wrapper while the attribute is set. */
export const HOME_SESSION_STYLE = `html[${HOME_SESSION_ATTR}] .home-landing{display:none}`
