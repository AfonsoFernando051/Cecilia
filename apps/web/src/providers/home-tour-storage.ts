const key = '@app:onboarding:home:v1';
let seenInMemory = false;

export function shouldShowHomeTour() {
  try {
    return !seenInMemory && localStorage.getItem(key) !== 'seen';
  } catch {
    return false;
  }
}

export function markHomeTourSeen() {
  try {
    localStorage.setItem(key, 'seen');
  } catch {
    seenInMemory = true;
  }
}
