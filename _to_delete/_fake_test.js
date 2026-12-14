const fs = require("fs"); const vm = require("vm");
const ids = {}; const mk = (id) => ids[id] ||= { id, value: "", textContent: "", innerHTML: "", className: "", dataset: {}, style: {}, srcdoc: "", checked: true,
  children: [], appendChild(c){ this.children.push(c); }, addEventListener(e, f){ (this.h ||= {})[e] = f; }, setAttribute(){}, querySelectorAll(){ return []; }, classList: { add(){}, remove(){} } };
const calls = [];
const item = { subject: { setAsync: (v, cb) => { calls.push(["subject", v]); cb({ status: "succeeded" }); } },
  body: { prependAsync: (v, o, cb) => { calls.push(["prepend", v.slice(0, 40)]); cb({ status: "succeeded" }); }, setSignatureAsync: (v, o, cb) => { calls.push(["signature", v.slice(0, 30)]); cb({ status: "succeeded" }); } },
  to: { getAsync: (cb) => cb({ status: "succeeded", value: [] }), setAsync: (v, cb) => { calls.push(["to", v]); cb({ status: "succeeded" }); } },
  cc: { getAsync: (cb) => cb({ status: "succeeded", value: [] }) }, bcc: { getAsync: (cb) => cb({ status: "succeeded", value: [] }) },
  from: { getAsync: (cb) => cb({ status: "succeeded", value: { emailAddress: "priya.sharma@contoso.com" } }) },
  getComposeTypeAsync: (cb) => cb({ status: "succeeded", value: { composeType: "newMail" } }),
  sessionData: { _d: {}, getAsync(k, cb){ cb({ status: "succeeded", value: this._d[k] }); }, setAsync(k, v, cb){ calls.push(["session", k, v]); this._d[k] = v; cb({ status: "succeeded" }); } },
  disableClientSignatureAsync: (cb) => cb({ status: "succeeded" }), notificationMessages: { replaceAsync: (a, b, cb) => cb({ status: "succeeded" }), removeAsync: (a, cb) => cb({ status: "succeeded" }) } };
const ready = [];
const ctx = { console, setTimeout, clearTimeout, Promise, JSON, String, Number, Array, Object,
  document: { getElementById: mk, createElement: () => mk("x" + Math.random()), createTextNode: (t) => ({ t }) },
  Office: { onReady: (f) => ready.push(f), actions: { associate(){} }, context: { mailbox: { item, userProfile: { emailAddress: "priya.sharma@contoso.com" } } },
    CoercionType: { Html: "html" }, MailboxEnums: { ItemNotificationMessageType: {} } },
  SG_TASKPANE: true,
  fetch: async (url, opts) => {
    const path = url.split("/api")[1];
    calls.push(["fetch", (opts && opts.method) || "GET", path, opts && opts.body ? JSON.parse(opts.body) : null]);
    const json = path === "/auth/config" ? { mode: "dev" }
      : path === "/occasions/compose" ? { subject: "Happy birthday, David!", message_html: "<!--sg:occasion--><table></table>", html: "x", fixes: [], warnings: [] }
      : path === "/addin/signature" ? { html: "<table>sig</table>", lock: { text: "sig", links: [] }, warnings: [] }
      : { ok: true };
    return { ok: true, status: 200, json: async () => json };
  } };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync("launchevent.js", "utf8"), ctx);
vm.runInContext(fs.readFileSync("taskpane.js", "utf8"), ctx);
mk("occTemplate").value = "7"; mk("occKind").value = "birthday"; mk("occPerson").value = "David";
vm.runInContext('occ.templates=[{id:7,name:"Bday",subject:"s",message:"m"}]; occ.schedule={id:3,recipients:"david.chen@contoso.com"}; occInsert();', ctx);
setTimeout(() => { calls.forEach((c) => console.log(JSON.stringify(c))); console.log("status:", mk("occStatus").textContent); }, 300);
