export interface User {
  readonly id: string;
  readonly displayName: string;
  readonly email: string;
  readonly isModerator: boolean;
}

export interface Ministry {
  readonly id: string;
  readonly name: string;
  readonly community: string;
}
