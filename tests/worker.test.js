import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dueNow, message, encrypt, vapid, b64, unb64, run } from '../cloudflare/worker.js';
import { PUSH_KEY } from '../js/push.js';

const at = (s) => Date.parse(`${s}:00+08:00`), T = { inTime: '15:00', outTime: '12:00' }, D = '2027-01-05';
const bk = (id, checkIn, checkOut, status, created = 0) => ({ id, roomId: 'r1', checkIn, checkOut, status, created });

test('推送：每件事整天只发一次，时间对', () => {
  const list = [bk('in', D, '2027-01-07', 'booked'), bk('out', '2027-01-02', D, 'staying'), bk('x', D, '2027-01-07', 'cancelled'), bk('done', '2027-01-02', D, 'done'), bk('old', '2027-01-04', '2027-01-07', 'booked')];
  for (const [lead, a, b] of [['60', '11:00', '14:00'], ['0', '12:00', '15:00'], ['120', '10:00', '13:00']]) {
    const got = [];
    for (let m = 0; m < 1440; m += 5) for (const x of dueNow(list, at(`${D}T00:00`) + m * 6e4, T, lead)) got.push(`${x.b.id} ${String(m / 60 | 0).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`);
    assert.deepEqual(got, [`out ${a}`, `in ${b}`]);
  }
});
test('推送：时间不是 5 的倍数、半夜、提醒时间过了才加的订单', () => {
  const hits = (list, times, lead) => { const got = []; for (let m = 0; m < 1440; m += 5) if (dueNow(list, at(`${D}T00:00`) + m * 6e4, times, lead).length) got.push(m); return got; };
  assert.deepEqual(hits([bk('a', D, '2027-01-06', 'booked')], { ...T, inTime: '14:32' }, '0'), [875]);
  assert.deepEqual(hits([bk('a', D, '2027-01-06', 'booked')], { ...T, inTime: '00:30' }, '60'), [0]);
  assert.deepEqual(hits([bk('a', D, '2027-01-06', 'booked', at(`${D}T14:31`))], T, '60'), [875]);
  assert.deepEqual(hits([bk('a', D, '2027-01-06', 'booked', at(`${D}T16:00`))], T, '60'), [840]);
});
test('推送的文字：写时间和房间', () => {
  const x = (kind, time, id) => ({ kind, time, b: { id, roomId: 'r1', guestId: 'g' } });
  assert.deepEqual(message([x('in', '15:00', 'b1')], () => 'A1', 'zh'), { title: '下午3:00入住：A1', body: '按一下看订单', hash: '#/booking/b1' });
  assert.equal(message([x('out', '12:00', 'b1')], () => 'A1', 'en').title, 'Check-out 12:00 pm: A1');
  assert.deepEqual(message([x('out', '12:00', 'b1'), x('in', '15:00', 'b2')], () => 'A1', 'zh'), { title: '今天有 2 件入住或退房', body: '中午12:00退房：A1\n下午3:00入住：A1', hash: '#/' });
});
test('加密：和 RFC 8291 附录的标准答案一模一样', async () => {
  const pub = unb64('BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8'), x = b64(pub.slice(1, 33)), y = b64(pub.slice(33)), EC = { name: 'ECDH', namedCurve: 'P-256' };
  const pair = { publicKey: await crypto.subtle.importKey('raw', pub, EC, true, []), privateKey: await crypto.subtle.importKey('jwk', { kty: 'EC', crv: 'P-256', x, y, d: 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw' }, EC, true, ['deriveBits']) };
  const out = await encrypt('When I grow up, I want to be a watermelon', { p256dh: 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4', auth: 'BTBZMqHH6r4Tts7J_aSIgg' }, pair, unb64('DGv6ra1nlYgDCS1FRnbzlw'));
  assert.equal(b64(out), 'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN');
});
test('签名：用公钥验得过，app 和小程序用同一把公钥', async () => {
  const k = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']), pub = b64(await crypto.subtle.exportKey('raw', k.publicKey));
  const [, jwt] = (await vapid('https://push.example/abc', (await crypto.subtle.exportKey('jwk', k.privateKey)).d, pub, 1e12)).match(/^vapid t=(.+), k=/), [h, p, s] = jwt.split('.');
  assert.ok(await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, k.publicKey, unb64(s), new TextEncoder().encode(`${h}.${p}`)));
  const claim = JSON.parse(Buffer.from(p, 'base64url')); assert.equal(claim.aud, 'https://push.example'); assert.ok(claim.exp - 1e9 <= 86400);
  const code = readFileSync(new URL('../cloudflare/worker.js', import.meta.url), 'utf8'), config = readFileSync(new URL('../config.js', import.meta.url), 'utf8');
  assert.ok(code.includes(`VAPID_PUBLIC = '${PUSH_KEY}'`)); assert.ok(code.includes(`API_KEY = '${config.match(/apiKey: "([^"]+)"/)[1]}'`));
});
test('密码没设好会直接说是哪一个', async () => { await assert.rejects(run({ FB_EMAIL: 'a', FB_PASSWORD: 'b' }, 0), /VAPID_KEY/); });
