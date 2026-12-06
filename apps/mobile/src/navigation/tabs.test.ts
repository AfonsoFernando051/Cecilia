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
      'ministry',
      'profile',
    ]);
  });

  it('leaves the library out while the catalog is not connected', () => {
    expect(visibleTabs({ ...features, catalog: false }).map((tab) => tab.name)).toEqual([
      'index',
      'events',
      'ministry',
      'profile',
    ]);
  });
});
