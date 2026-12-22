// Throwaway, for roadmap steps 0.2 and 0.3. Google's token is sent to the test server once
// and never stored. The phone keeps only when and how it signed in.
const SERVER = "https://script.google.com/macros/s/AKfycbzjve0cTgJqkb9V9YXxyvzkA8fSxzzgBClhDidKN9za4foSXt49vR9XmkQu_UCFiyvzGw/exec";
const KEY = "sign-in-test";
const $ = (id) => document.getElementById(id);
const when = (ms) => new Date(ms).toLocaleString([], { dateStyle: "medium", timeStyle: "medium" });
const say = (text) => { $("status").textContent = text; };

const fromIcon = matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
const place = fromIcon ? "home screen icon" : "browser tab";
const METHODS = { fedcm: "A (built into the browser)", popup: "B (pop-up window)" };

function load() {
  try { return JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { return {}; }
}
function save(change) {
  state = { ...state, ...change };
  localStorage.setItem(KEY, JSON.stringify(state));
}
let state = load();
const method = state.method === "popup" ? "popup" : "fedcm";

function show() {
  const signedIn = state.signedIn;
  $("google").hidden = Boolean(signedIn);
  $("forget").hidden = !signedIn;
  $("switch").hidden = Boolean(signedIn);
  const lines = [`Sign-in method: ${METHODS[method]}`];
  if (signedIn) lines.push(`Signed in ${when(signedIn.at)}, from the ${signedIn.place}, method ${METHODS[signedIn.method]}`);
  for (const open of state.opens ?? []) lines.push(`Opened ${when(open.at)}, from the ${open.place}`);
  $("details").replaceChildren(...lines.map((text) => {
    const item = document.createElement("li");
    item.textContent = text;
    return item;
  }));
}

async function ask(action, args = {}) {
  const reply = await fetch(SERVER, {
    method: "POST",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify({ v: 1, action, args }),
    signal: AbortSignal.timeout(30000),
  });
  const body = await reply.json();
  if (!body.ok) throw new Error(body.error?.message ?? "The server refused.");
  return body.data;
}

async function onGoogleReply({ credential }) {
  say("Checking with the server…");
  try {
    await ask("signInTest", { idToken: credential });
    save({ signedIn: { at: Date.now(), place, method } });
    say("Signed in ✓");
    show();
  } catch (error) {
    say(`Sign-in failed: ${error.message}`);
  }
}

const loadGoogle = () => new Promise((resolve, reject) => {
  const script = document.createElement("script");
  script.src = "https://accounts.google.com/gsi/client";
  script.onload = resolve;
  script.onerror = () => reject(new Error("Google's sign-in did not load."));
  document.head.append(script);
});

async function start() {
  $("opened").textContent = `Opened from the ${place}.`;
  save({ opens: [{ at: Date.now(), place }, ...(state.opens ?? [])].slice(0, 6) });
  show();
  if (state.signedIn) return say("Still signed in ✓");
  say("Loading the Google button…");
  const [{ clientId }] = await Promise.all([ask("signInTestConfig"), loadGoogle()]);
  google.accounts.id.initialize({
    client_id: clientId,
    callback: onGoogleReply,
    ux_mode: "popup",
    use_fedcm_for_button: method === "fedcm",
  });
  google.accounts.id.renderButton($("google"), { theme: "outline", size: "large" });
  say("Not signed in. Tap the Google button.");
}

$("forget").addEventListener("click", () => {
  save({ signedIn: null });
  location.reload();
});
$("switch").addEventListener("click", () => {
  save({ method: method === "fedcm" ? "popup" : "fedcm" });
  location.reload();
});
start().catch((error) => say(`Problem: ${error.message}`));
