export interface AppUser {
  name: string;
  role: 'admin' | 'user';
  email?: string;
  photoURL?: string;
}
