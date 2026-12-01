import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createECDH, randomBytes } from 'node:crypto';
import { gerarChaves, prepararPush } from '../push.ts';

test('a biblioteca real cria as chaves e criptografa o aviso', () => {
  const aparelho = createECDH('prime256v1');
  const inscricao = {
    endpoint: 'https://fcm.googleapis.com/fcm/send/teste',
    keys: { p256dh: aparelho.generateKeys('base64url'), auth: randomBytes(16).toString('base64url') },
  };
  const r = prepararPush(inscricao, 'Pagar os funcionários', gerarChaves(), 'https://exemplo.com') as any;
  assert.equal(r.method, 'POST');
  assert.equal(r.endpoint, inscricao.endpoint);
  assert.match(r.headers.Authorization, /^vapid t=/);
  assert.equal(r.headers['Content-Encoding'], 'aes128gcm');
  assert.ok(Buffer.isBuffer(r.body) && !r.body.includes('Pagar'));
});
