import { visibleTabs } from './tabs';

const features = {
  catalog: true,
  setlists: true,
  liturgy: true,
  downloads: true,
  plans: true,
  moderation: true,
};

describe('visibleTabs', () => {
  it('shows every tab when everything is connected', () => {
    expect(visibleTabs(features).map((tab) => tab.name)).toEqual([
      'index',
      'events',
      'songs',
      'playlists',
      'ministry',
      'profile',
    ]);
  });

  it('leaves out a tab whose area is not connected', () => {
    expect(visibleTabs({ ...features, catalog: false }).map((tab) => tab.name)).toEqual([
      'index',
      'events',
      'ministry',
      'profile',
    ]);
  });
});

describe('visibleTabs for platform administrators', () => {
  it('keeps the bar with six tabs: the users are reached from the profile', () => {
    expect(visibleTabs(features).map((tab) => tab.name)).toEqual([
      'index',
      'events',
      'songs',
      'playlists',
      'ministry',
      'profile',
    ]);
  });
});
