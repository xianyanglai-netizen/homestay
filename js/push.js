// 不开 app 也会弹的通知：把这台设备的「通知地址」存到云端，cloudflare/worker.js 到时间就发过来。
// 这是公钥，可以公开；要发通知还需要另一把只存在 Cloudflare 的密钥。
export const PUSH_KEY = 'BCBU3pQDHZjc-yCYoigjvjunKIPiD5NE5TJs8VdS09rIk81FdmhlR7qzdC_bghXeeLzHDav8-L59bPMk63Q1PdA';
const bytes = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const manager = async () => (await globalThis.navigator?.serviceWorker?.getRegistration?.())?.pushManager;
const idOf = (store) => `push-${store.deviceId}`;

/** 登记这台设备。已经登记过、没有变动就什么都不做。test：请小程序发一个测试通知。做不到就回传 false */
export async function turnOn(store, { lead, lang }, test) {
  const pm = await manager();
  if (!pm) return false;
  const key = bytes(PUSH_KEY);
  let sub = await pm.getSubscription();
  const same = sub?.options?.applicationServerKey && String(new Uint8Array(sub.options.applicationServerKey)) === String(key);
  if (sub && !same) { await sub.unsubscribe(); sub = null; }
  sub ||= await pm.subscribe({ userVisibleOnly: true, applicationServerKey: key });
  const { endpoint, keys } = sub.toJSON(), data = { sub: { endpoint, keys }, lead, lang }, old = store.find(idOf(store));
  if (test || !old || old.sub?.endpoint !== endpoint || old.sub.keys?.auth !== keys.auth || old.lead !== lead || old.lang !== lang) {
    await store.save([{ type: 'settings', id: idOf(store), data: { ...data, test: test ? Date.now() : undefined } }]);
  }
  return true;
}
/** 关掉。tell：还登录着，也把云端的地址清掉 */
export async function turnOff(store, tell) {
  await (await (await manager())?.getSubscription())?.unsubscribe();
  if (tell && store.find(idOf(store))?.sub) await store.save([{ type: 'settings', id: idOf(store), data: { sub: null, test: undefined } }]);
}
