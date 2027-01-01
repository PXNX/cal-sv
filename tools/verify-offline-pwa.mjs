const baseUrl = "http://127.0.0.1:3000";
const sharedPath = "/share/offline-demo-token-abcdefghijklmnopqrstuvwxyz";

const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

async function createTarget(url) {
  const response = await fetch(
    `http://127.0.0.1:9222/json/new?${encodeURIComponent(url)}`,
    { method: "PUT" }
  );
  if (!response.ok)
    throw new Error(`Could not create browser target: ${response.status}`);
  return response.json();
}

function connect(url) {
  return new Promise((resolve, reject) => {
    const socket = new WebSocket(url);
    const pending = new Map();
    let sequence = 0;
    socket.addEventListener("open", () =>
      resolve({
        send(method, params = {}) {
          const id = ++sequence;
          socket.send(JSON.stringify({ id, method, params }));
          return new Promise((resolveCommand, rejectCommand) =>
            pending.set(id, { resolve: resolveCommand, reject: rejectCommand })
          );
        },
        close() {
          socket.close();
        },
      })
    );
    socket.addEventListener("message", event => {
      const message = JSON.parse(event.data);
      const request = pending.get(message.id);
      if (!request) return;
      pending.delete(message.id);
      if (message.error) request.reject(new Error(message.error.message));
      else request.resolve(message.result);
    });
    socket.addEventListener("error", () =>
      reject(new Error("Could not connect to the browser debugging session"))
    );
  });
}

async function evaluate(cdp, expression) {
  const result = await cdp.send("Runtime.evaluate", {
    expression,
    awaitPromise: true,
    returnByValue: true,
  });
  return result.result.value;
}

async function navigateAndInspect(cdp, url) {
  const result = await cdp.send("Page.navigate", { url });
  await delay(1800);
  const state = await evaluate(
    cdp,
    `JSON.stringify({ path: location.pathname, hasRoot: Boolean(document.getElementById('root')), title: document.title })`
  );
  return { navigationError: result.errorText ?? null, ...JSON.parse(state) };
}

const target = await createTarget(`${baseUrl}/`);
const cdp = await connect(target.webSocketDebuggerUrl);

try {
  await cdp.send("Page.enable");
  await cdp.send("Network.enable");
  await navigateAndInspect(cdp, `${baseUrl}/`);
  await evaluate(cdp, "navigator.serviceWorker.ready.then(() => 'ready')");
  await navigateAndInspect(cdp, `${baseUrl}/`);

  const controller = await evaluate(
    cdp,
    "Boolean(navigator.serviceWorker.controller)"
  );
  if (!controller)
    throw new Error("Service worker did not take control after reload");

  await cdp.send("Network.emulateNetworkConditions", {
    offline: true,
    latency: 0,
    downloadThroughput: 0,
    uploadThroughput: 0,
    connectionType: "none",
  });

  const owner = await navigateAndInspect(cdp, `${baseUrl}/`);
  const shared = await navigateAndInspect(cdp, `${baseUrl}${sharedPath}`);
  if (
    owner.navigationError ||
    shared.navigationError ||
    !owner.hasRoot ||
    !shared.hasRoot
  ) {
    throw new Error(
      `Offline shell verification failed: ${JSON.stringify({ owner, shared })}`
    );
  }

  console.log(
    JSON.stringify(
      { serviceWorkerControlled: controller, owner, shared },
      null,
      2
    )
  );
} finally {
  await cdp
    .send("Network.emulateNetworkConditions", {
      offline: false,
      latency: 0,
      downloadThroughput: -1,
      uploadThroughput: -1,
      connectionType: "none",
    })
    .catch(() => undefined);
  cdp.close();
}
