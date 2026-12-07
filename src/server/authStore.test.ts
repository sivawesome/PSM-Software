import test from 'node:test';
import assert from 'node:assert/strict';
import { AuthManager } from './authStore';

test('AuthManager supports one-time first-run admin claim, login, logout, and password change', () => {
  const manager = new AuthManager();
  assert.equal(manager.getStatus().initialized, false);

  const claim = manager.claimFirstAdmin('admin', 'secret123', 'Temple Admin');
  assert.equal(claim.ok, true);
  assert.ok(claim.session?.token);
  assert.equal(manager.getStatus().initialized, true);

  // Second claim attempt must be rejected
  const secondClaim = manager.claimFirstAdmin('hacker', 'secret999');
  assert.equal(secondClaim.ok, false);

  // Wrong password rejected
  const badLogin = manager.login('admin', 'wrongpass');
  assert.equal(badLogin.ok, false);

  // Valid login succeeds
  const goodLogin = manager.login('admin', 'secret123');
  assert.equal(goodLogin.ok, true);
  const token = goodLogin.session!.token;
  assert.equal(manager.verifyToken(token)?.username, 'admin');

  // Change password works and invalidates old password
  const changed = manager.changePassword(token, 'secret123', 'newpass456');
  assert.equal(changed.ok, true);
  assert.equal(manager.login('admin', 'secret123').ok, false);
  assert.equal(manager.login('admin', 'newpass456').ok, true);

  // Logout revokes token
  manager.logout(token);
  assert.equal(manager.verifyToken(token), null);
});

test('AuthManager env ADMIN_PASSCODE overrides claim and authenticates admin', () => {
  const manager = new AuthManager({ envPasscode: 'env-only-pass' });
  assert.equal(manager.getStatus().initialized, true);
  assert.equal(manager.getStatus().envPasscodeActive, true);
  assert.equal(manager.claimFirstAdmin('admin', 'abc12345').ok, false);
  assert.equal(manager.login('admin', 'env-only-pass').ok, true);
  assert.equal(manager.login('admin', 'wrong').ok, false);
});

test('AuthManager allows admin to add and remove counter operators', () => {
  const manager = new AuthManager();
  const claim = manager.claimFirstAdmin('admin', 'admin123', 'Head Admin');
  const adminToken = claim.session!.token;

  const added = manager.addOperator(adminToken, 'counter1', 'pass1234', 'Counter Desk 1');
  assert.equal(added.ok, true);

  const opLogin = manager.login('counter1', 'pass1234');
  assert.equal(opLogin.ok, true);
  const opToken = opLogin.session!.token;

  // Non-admin operator cannot add users
  assert.equal(manager.addOperator(opToken, 'counter2', 'pass1234', 'Desk 2').ok, false);

  // Admin can remove counter1 and their active session is revoked
  const removed = manager.removeOperator(adminToken, 'counter1');
  assert.equal(removed.ok, true);
  assert.equal(manager.verifyToken(opToken), null);
});
