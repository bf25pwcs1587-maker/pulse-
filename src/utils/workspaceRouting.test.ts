import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getWorkspaceDocumentTitle,
  getWorkspacePath,
  resolveWorkspaceFromUrl,
} from './workspaceRouting';

test('resolveWorkspaceFromUrl defaults to PulseCare OPD software at / and separates Assignment 2 & 3 routes', () => {
  assert.equal(resolveWorkspaceFromUrl('/'), 'pulsecare');
  assert.equal(resolveWorkspaceFromUrl('/pulsecare'), 'pulsecare');
  assert.equal(resolveWorkspaceFromUrl('/assignment-2'), 'assignment2');
  assert.equal(resolveWorkspaceFromUrl('/assignment-2/'), 'assignment2');
  assert.equal(resolveWorkspaceFromUrl('/assignment-3'), 'assignment3');
  assert.equal(resolveWorkspaceFromUrl('/', '?workspace=assignment-2'), 'assignment2');
  assert.equal(resolveWorkspaceFromUrl('/', '?workspace=assignment-3'), 'assignment3');
  assert.equal(resolveWorkspaceFromUrl('/unknown-path'), 'pulsecare');
});

test('getWorkspacePath and getWorkspaceDocumentTitle map each standalone app cleanly', () => {
  assert.equal(getWorkspacePath('pulsecare'), '/');
  assert.equal(getWorkspacePath('assignment2'), '/assignment-2');
  assert.equal(getWorkspacePath('assignment3'), '/assignment-3');

  assert.equal(
    getWorkspaceDocumentTitle('pulsecare', 'PulseCare OPD'),
    'PulseCare OPD — Outpatient Clinic Portal'
  );
  assert.match(getWorkspaceDocumentTitle('assignment2', 'PulseCare OPD'), /^Assignment #2/);
  assert.match(getWorkspaceDocumentTitle('assignment3', 'PulseCare OPD'), /^Assignment #3/);
});
