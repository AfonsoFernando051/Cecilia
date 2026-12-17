import type { FirstStepsStore } from '@missa/app-core';

export const firstStepsStore: FirstStepsStore = {
  async read(userId) {
    return localStorage.getItem(`missa.first-steps.${userId}`);
  },
  async write(userId, value) {
    localStorage.setItem(`missa.first-steps.${userId}`, value);
  },
};
