import { renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useDownloads } from '../downloads/downloads';
import { useActiveMinistry } from '../ministries/active-ministry';
import { usePreferences } from '../preferences/preferences';
import { useApi } from './services';

describe('providers', () => {
  it.each([
    ['useApi', useApi, 'AppCoreProvider ausente'],
    ['useDownloads', useDownloads, 'DownloadsProvider ausente'],
    ['usePreferences', usePreferences, 'PreferencesProvider ausente'],
    ['useActiveMinistry', useActiveMinistry, /Provider ausente/],
  ])('%s fails loudly outside its provider', (_name, hook, message) => {
    expect(() => renderHook(() => hook())).toThrow(message);
  });
});
