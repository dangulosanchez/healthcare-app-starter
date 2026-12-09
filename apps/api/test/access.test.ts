import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hasOrgPermission } from '@health/core';

test('organization roles have only their assigned capabilities', () => {
  assert.equal(hasOrgPermission(undefined, 'patients:read'), false);
  assert.equal(hasOrgPermission('administrator', 'audit:read'), true);
  assert.equal(hasOrgPermission('clinician', 'patients:write'), true);
  assert.equal(hasOrgPermission('clinician', 'audit:read'), false);
  assert.equal(hasOrgPermission('auditor', 'audit:read'), true);
  assert.equal(hasOrgPermission('auditor', 'patients:read'), false);
  assert.equal(hasOrgPermission('auditor', 'patients:write'), false);
});
